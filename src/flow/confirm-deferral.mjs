/* Deferred critical confirmation (DESIGN.md §9.2).
 *
 * PF1 rolls the confirmation inline with the attack. With the setting on, the rolled confirmation
 * is discarded before anyone sees it and only its formula is kept; the card shows a Roll button in
 * the confirmation cell, and the click rolls it, runs the explosion chain, writes it into
 * `system.rolls`, and only then offers the GM's Critical Effect / Resolve Fumble button.
 */

import { MODULE_ID } from "../const.mjs";
import { gmRequest } from "../integrations/socket.mjs";
import { suppressionEnabled, FUMBLE_CONFIRM, CRIT_INPUTS, CRIT_INPUTS_FLAG } from "../integrations/pf1-pipeline.mjs";
import { animateRolls, EXPLOSION_CAP } from "./explosion.mjs";
import { offerAttackButton } from "./attack-offer.mjs";
import { confirmAnchor, matchLittleHelper } from "../chat/inline-roll.mjs";

const SETTING = "deferCritConfirm";
const FLAG = "confirmations";
const EXPLOSION_FLAG = "explosions";
const EXPLOSION_ROLLS_FLAG = "explosionRolls";
const DSN_TARGET = "pf1.components.ActionUse.prototype.handleDiceSoNice";

/** Set on a ChatAttack whose confirmation was taken back: `{ formula, critRange, fumble }`. */
const PENDING = Symbol(`${MODULE_ID}.pendingConfirm`);

/** `${messageId}:${index}` while a click is being handled, so a double click rolls once. */
const IN_FLIGHT = new Set();

/** message id -> tail of that card's confirmation writes (§9.2, "One write at a time"). */
const QUEUES = new Map();

export function registerConfirmSettings() {
  game.settings.register(MODULE_ID, SETTING, {
    name: "Defer critical confirmation",
    hint:
      "Critical threats and natural 1s get a Roll button on the attack card instead of rolling " +
      "their confirmation at once. Shift-click toggles the roll dialog.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    requiresReload: true,
  });
}

/** Off when PF1 confirms by armor as DR: there is no confirmation roll to defer. */
export function deferralEnabled() {
  try {
    return game.settings.get(MODULE_ID, SETTING) === true && game.settings.get("pf1", "critConfirm") === true;
  } catch {
    return false;
  }
}

/** Whether this attack's confirmation is waiting for its button. */
export const isDeferred = (chatAttack) => !!chatAttack?.[PENDING];

// --- action time ------------------------------------------------------------

/* A natural 1's confirmation becomes a normal one for the card only now, after PF1's critical damage
 * and "on a critical hit" notes, which it must not bring. */
function showFumbleConfirmations(actionUse) {
  for (const chatAttack of actionUse?.shared?.chatAttacks ?? []) {
    if (chatAttack[FUMBLE_CONFIRM] && chatAttack.critConfirm) chatAttack.hasCritConfirm = true;
  }
}

/* Runs on pf1.action.prepared, after every addAttack wrapper (ckl-roll-bonuses' Snake Sidewind
 * swaps the confirmation there), so the formula kept is the one that would have been shown. */
function deferConfirmations(actionUse) {
  for (const chatAttack of actionUse?.shared?.chatAttacks ?? []) {
    if (chatAttack[PENDING]) continue;
    const confirm = chatAttack.critConfirm;
    if (!chatAttack.hasCritConfirm || !confirm || confirm.armorAsDR) continue;

    chatAttack[PENDING] = {
      formula: confirm.formula,
      critRange: confirm.options?.critical ?? actionUse.shared?.action?.critRange ?? 20,
      fumble: !!chatAttack.attack?.isNat1,
    };
    // hasCritConfirm stays true: it is what draws the critical column and the confirmation cell.
    chatAttack.critConfirm = null;
  }
}

/* PF1 pushes `critConfirm` into the DSN pool whenever hasCritConfirm is set, null or not.
 * Hidden for the duration of the throw; crit damage, if rolled, still animates. */
async function withoutPendingDice(wrapped, ...args) {
  const hidden = (this.shared?.chatAttacks ?? []).filter((ca) => ca[PENDING] && ca.hasCritConfirm);
  for (const ca of hidden) ca.hasCritConfirm = false;
  try {
    return await wrapped(...args);
  } finally {
    for (const ca of hidden) ca.hasCritConfirm = true;
  }
}

/* Indexed by position in `shared.chatAttacks`, which is the order PF1 writes
 * `system.rolls.attacks` in. Folded flags: see setChatFlag in astora-mod/scripts/chat-data.mjs. */
function recordOnCard(actionUse) {
  const messageData = actionUse?.shared?.messageData;
  if (!messageData) return;

  const confirmations = {};
  const critInputs = {};
  for (const [index, chatAttack] of (actionUse.shared.chatAttacks ?? []).entries()) {
    if (chatAttack[PENDING]) confirmations[index] = { ...chatAttack[PENDING] };
    if (chatAttack[CRIT_INPUTS]) critInputs[index] = chatAttack[CRIT_INPUTS];
  }
  const flags = { [FLAG]: confirmations, [CRIT_INPUTS_FLAG]: critInputs };
  const written = Object.entries(flags).filter(([, value]) => Object.keys(value).length);
  if (!written.length) return;

  for (const key of Object.keys(messageData)) {
    if (!key.startsWith("flags.")) continue;
    const dotted = messageData[key];
    delete messageData[key];
    foundry.utils.setProperty(messageData, key, dotted);
  }
  for (const [key, value] of written) foundry.utils.setProperty(messageData, `flags.${MODULE_ID}.${key}`, value);
}

// --- the card ---------------------------------------------------------------

const getRecords = (message) => message?.getFlag(MODULE_ID, FLAG) ?? null;

function cardActor(message) {
  const uuid = message?.system?.actor;
  return (uuid ? fromUuidSync(uuid) : null) ?? ChatMessage.getSpeakerActor(message?.speaker);
}

/** The attacker's owners and the GM; the same audience as an `ownerOf` card button. */
function canRoll(message) {
  if (game.user.isGM) return true;
  return !!cardActor(message)?.testUserPermission?.(game.user, "OWNER");
}

/* PF1's confirmation cell, or one made beside the attack roll when the card was posted without a
 * threat (a reroll made it one). The same split astora-mod's roll amendments draw. */
function confirmCell(attack) {
  const existing = attack.querySelector("tr.attack td.roll.critical");
  if (existing) return existing;

  const normal = attack.querySelector("tr.attack td.roll.normal");
  if (!normal) return null;
  normal.colSpan = 2;
  const cell = document.createElement("td");
  cell.colSpan = 2;
  cell.className = "roll critical ce-confirm-made";
  normal.after(cell);
  return cell;
}

/** A made cell has no header above it, so it carries its own label. */
function fill(cell, content) {
  if (!cell.classList.contains("ce-confirm-made")) return cell.replaceChildren(content);
  const label = document.createElement("span");
  label.className = "ce-confirm-label";
  label.textContent = "Confirm";
  cell.replaceChildren(label, " ", content);
}

function decorateConfirmations(message, root) {
  const records = getRecords(message);
  if (!records) return;

  const label = _loc("PF1.Critical.Confirm");

  for (const [index, record] of Object.entries(records)) {
    if (!record) continue;
    const attack = root.querySelector(`.chat-attack[data-index="${index}"]`);
    const cell = attack ? confirmCell(attack) : null;
    if (!cell || cell.dataset.ceConfirm) continue;
    cell.dataset.ceConfirm = "1";

    // Empty at template time: PF1 renders `{{atk.critConfirm.flavor}}` off a null confirmation.
    const header = attack.querySelector("th.attack-flavor.crit-confirm");
    if (header && !header.textContent.trim()) header.textContent = label;

    if (record.rolled) {
      const roll = message.systemRolls?.attacks?.[index]?.critConfirm;
      if (roll instanceof Roll) fill(cell, matchLittleHelper(confirmAnchor(roll), roll, attack));
      continue;
    }

    if (!canRoll(message)) {
      const waiting = document.createElement("span");
      waiting.className = "ce-confirm-waiting";
      waiting.textContent = "Pending";
      fill(cell, waiting);
      continue;
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ce-confirm-btn";
    btn.dataset.tooltip = "Shift-click: toggle the roll dialog";
    btn.append(
      Object.assign(document.createElement("i"), { className: "fa-solid fa-dice-d20" }),
      document.createTextNode(" Roll")
    );
    btn.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      rollConfirmation(message, Number(index), { event }).catch((err) => {
        console.error(`${MODULE_ID} | rolling the confirmation failed:`, err);
        ui.notifications.error(`${MODULE_ID}: the confirmation roll failed – see the console.`);
      });
    });
    fill(cell, btn);
  }
}

// --- the click --------------------------------------------------------------

/** The part of a kept formula after its d20. Needs the roll data: without it "@" values become 0. */
function tailOf(formula, rollData) {
  const { RollPF } = pf1.dice;
  return RollPF.getFormula(RollPF.parse(formula, rollData).slice(1));
}

/**
 * A confirmation from the kept formula.
 * @param {object} settings
 * @param {string|number|null} settings.d20  the d20's replacement: a number is a fixed result
 * @param {string} settings.bonus
 */
function buildRoll(record, rollData, { d20 = null, bonus = "" } = {}) {
  const { D20RollPF } = pf1.dice;
  const fixed = Number.isNumeric(d20) ? Number(d20) : null;
  const head = d20 && fixed === null ? d20 : D20RollPF.STANDARD_ROLL;
  const formula = [head, tailOf(record.formula, rollData), bonus ? `+ ${bonus}` : ""].filter(Boolean).join(" ");
  return new D20RollPF(formula, rollData, {
    critical: record.critRange,
    flavor: _loc("PF1.Critical.Confirm"),
    ...(fixed === null ? {} : { staticRoll: fixed }),
  });
}

/* Only one button: Take 10 / Take 20 are not allowed on an attack roll. The message mode select is
 * dropped because the result lands on the attack card and takes that card's visibility. */
async function askSettings({ d20, bonus }, message, title) {
  const speaker = message.speaker;
  const alias = speaker?.alias ?? cardActor(message)?.name;

  const result = await pf1.dice.dialog.prompt({
    title: alias ? `${alias}: ${title}` : title,
    speaker,
    bonus,
    rollTermFormula: d20,
    noDC: true,
    onRender: (app) => app.element.querySelector('[name="messageMode"]')?.closest(".form-group")?.remove(),
    dialogOptions: {
      buttons: [{
        action: "normal",
        default: true,
        icon: "fa-solid fa-dice-d20",
        label: _loc("PF1.Roll.Label"),
        callback: (_event, button) => new foundry.applications.ux.FormDataExtended(button.form).object,
      }],
    },
  });
  if (!result) return null;
  return { d20: String(result.d20 ?? "").trim() || null, bonus: String(result.bonus ?? "").trim() };
}

/**
 * Fired before each roll the card's button makes (the confirmation and each explosion), with
 * `(actor, options, context)`. A listener may set `options.dice` to replace the d20, as in PF1's
 * own roll hooks; astora-mod's Lucky / Unlucky does. A die set here
 * is spent on that one roll and does not prefill the next explosion.
 * `context`: `{ message, index, explosion, fumble }`, `explosion` 0 for the confirmation itself.
 */
export const PRE_ROLL_HOOK = "pf1CriticalEffects.preRollConfirmation";
/** Fired after each of those rolls is evaluated, with `(actor, roll, context)`. Not on a cancel. */
export const ROLL_HOOK = "pf1CriticalEffects.rollConfirmation";

/**
 * One confirmation: optional prompt, evaluate, animate.
 * @returns {Promise<{ roll: Roll, settings: object }|null>} null when the prompt was cancelled
 */
async function rollOnce(message, record, rollData, { settings, skip, title, visibility, actor, context }) {
  const carried = settings.d20 ?? null;
  const options = { dice: carried };
  Hooks.callAll(PRE_ROLL_HOOK, actor, options, context);

  let used = { d20: options.dice || null, bonus: settings.bonus ?? "" };
  if (!skip) {
    used = await askSettings(used, message, title);
    if (!used) return null;
  }

  const roll = buildRoll(record, rollData, used);
  await roll.evaluate();
  await animateRolls([roll], visibility);
  Hooks.callAll(ROLL_HOOK, actor, roll, context);

  // A die from the hook is spent on this one roll.
  const hookDice = options.dice && options.dice !== carried ? String(options.dice) : null;
  return { roll, settings: { ...used, d20: hookDice && String(used.d20) === hookDice ? carried : used.d20 } };
}

/**
 * Roll a deferred confirmation from its card, then its explosions, each with its own prompt.
 *
 * @param {ChatMessage} message  the attack card
 * @param {number} index         the attack on that card
 * @param {object} [opts]
 * @param {Event} [opts.event]   the click; Shift toggles the dialog
 * @param {boolean} [opts.skipDialog]  overrides the setting and the event
 * @returns {Promise<Roll|null>} the confirmation; null when cancelled or already rolled
 */
export async function rollConfirmation(message, index, { event = null, skipDialog: skip = null } = {}) {
  const key = `${message?.id}:${index}`;
  if (!message || IN_FLIGHT.has(key)) return null;

  const record = getRecords(message)?.[index];
  if (!record || record.rolled) return null;

  IN_FLIGHT.add(key);
  try {
    const actor = cardActor(message);
    const rollData = actor?.getRollData?.() ?? {};
    const flavor = _loc("PF1.Critical.Confirm");
    const visibility = { whisper: message.whisper?.length ? message.whisper : null, blind: message.blind };
    const opts = { skip: skip ?? pf1.utils.internal.getSkipDialog("skipActionDialogs", event?.shiftKey === true), visibility, actor };
    const context = (explosion) => ({ message, index, explosion, fumble: !!record.fumble });

    const first = await rollOnce(message, record, rollData, {
      ...opts, settings: {}, title: flavor, context: context(0),
    });
    if (!first) return null;

    // §9.2, "Explosions": count = confirmations that threatened. A cancelled prompt ends the chain.
    let explosions = 0;
    const chain = [];
    if (!record.fumble && suppressionEnabled()) {
      let last = first;
      while (last?.roll.isCrit && explosions < EXPLOSION_CAP) {
        explosions++;
        last = await rollOnce(message, record, rollData, {
          ...opts,
          settings: last.settings,
          title: `${flavor} (Explosion ${explosions})`,
          context: context(explosions),
        });
        if (last) chain.push(last.roll);
      }
      if (explosions >= EXPLOSION_CAP) {
        ui.notifications.warn(`${MODULE_ID}: the confirmation explosion hit its ${EXPLOSION_CAP}-iteration cap.`);
      }
    }

    await store(message, index, first.roll, explosions, chain);
    await offerAttackButton(message, { kind: record.fumble ? "fumble" : "crit", attackIndex: index });
    return first.roll;
  } finally {
    IN_FLIGHT.delete(key);
  }
}

function enqueue(message, mutate) {
  const prev = QUEUES.get(message.id) ?? Promise.resolve();
  const next = prev.then(mutate, mutate);
  QUEUES.set(message.id, next);
  next.finally(() => {
    if (QUEUES.get(message.id) === next) QUEUES.delete(message.id);
  }).catch(() => {});
  return next;
}

async function write(message, updates) {
  if (message.isOwner) await message.update(updates);
  else await gmRequest("updateDocument", { uuid: message.uuid, updates });
}

/* JSON round trip rather than deepClone: see storeCritDamage in pf1-pipeline.mjs. */
function store(message, index, roll, explosions, chain) {
  return enqueue(message, async () => {
    const rolls = JSON.parse(JSON.stringify(message.toObject().system?.rolls ?? {}));
    const attack = rolls.attacks?.[index];
    if (!attack) {
      console.error(`${MODULE_ID} | no attack ${index} on ${message.id} to store the confirmation on`);
      return;
    }
    attack.critConfirm = roll.toJSON();

    const updates = {
      "system.rolls": rolls,
      [`flags.${MODULE_ID}.${FLAG}.${index}.rolled`]: true,
    };
    if (explosions) updates[`flags.${MODULE_ID}.${EXPLOSION_FLAG}.${index}`] = explosions;
    if (chain.length) updates[`flags.${MODULE_ID}.${EXPLOSION_ROLLS_FLAG}.${index}`] = chain.map((r) => r.toJSON());
    await write(message, updates);
  });
}

/**
 * Put a Roll button on an attack whose threat or natural 1 appeared after the card posted (a
 * reroll through astora-mod's roll amendments). Replaces any earlier confirmation at that index,
 * rolled or not: a threat that lapsed and came back confirms afresh (§9.2, "Rerolled attacks").
 *
 * @param {ChatMessage} message
 * @param {number} index
 * @param {object} record
 * @param {string} record.formula   the confirmation formula, plain d20 first
 * @param {number} record.critRange
 * @param {boolean} [record.fumble] a natural 1's confirmation: no explosions, offers Resolve Fumble
 * @returns {Promise<boolean>} false when deferral is off and the caller should roll it itself
 */
export async function deferConfirmation(message, index, { formula, critRange, fumble = false } = {}) {
  if (!message || !formula || !deferralEnabled()) return false;
  await enqueue(message, () => write(message, {
    [`flags.${MODULE_ID}.${FLAG}.${index}`]: {
      formula,
      critRange: Number(critRange) || 20,
      fumble: !!fumble,
      rolled: false,
      reroll: true,
    },
    [`flags.${MODULE_ID}.${EXPLOSION_FLAG}.${index}`]: _del,
    [`flags.${MODULE_ID}.${EXPLOSION_ROLLS_FLAG}.${index}`]: _del,
  }));
  return true;
}

/**
 * Take back a confirmation when its attack no longer threatens or fumbles (a reroll through
 * astora-mod's roll amendments, via `attacks.withdraw`). An unrolled one always goes. A rolled
 * one goes only if a reroll made it; the card's own stays, for roll amendments to strike.
 */
export function dropPendingConfirmation(message, index, { fumble } = {}) {
  const record = getRecords(message)?.[index];
  if (!record || (record.rolled && !record.reroll)) return;
  if (fumble !== undefined && !!record.fumble !== fumble) return;
  const updates = { [`flags.${MODULE_ID}.${FLAG}.${index}`]: _del };
  if (record.rolled) {
    updates[`flags.${MODULE_ID}.${EXPLOSION_FLAG}.${index}`] = _del;
    updates[`flags.${MODULE_ID}.${EXPLOSION_ROLLS_FLAG}.${index}`] = _del;
  }
  return enqueue(message, () => write(message, updates));
}

// --- registration -----------------------------------------------------------

export function registerConfirmDeferral() {
  Hooks.on("pf1.action.prepared", (actionUse) => {
    try {
      showFumbleConfirmations(actionUse);
      if (deferralEnabled()) deferConfirmations(actionUse);
    } catch (err) {
      console.error(`${MODULE_ID} | deferring the confirmation failed:`, err);
    }
  });

  Hooks.on("pf1.action.message.configure", (actionUse) => {
    try {
      recordOnCard(actionUse);
    } catch (err) {
      console.error(`${MODULE_ID} | recording the deferred rolls failed:`, err);
    }
  });

  if (typeof libWrapper === "undefined") {
    console.error(`${MODULE_ID} | lib-wrapper is not available; deferred confirmations would animate a null roll`);
  } else {
    libWrapper.register(MODULE_ID, DSN_TARGET, withoutPendingDice, "WRAPPER");
  }

  // Unconditional: cards posted while the setting was on keep their buttons after it goes off.
  Hooks.on("renderChatMessageHTML", (message, root) => {
    try {
      decorateConfirmations(message, root);
    } catch (err) {
      console.error(`${MODULE_ID} | drawing the deferred confirmation failed:`, err);
    }
  });
}

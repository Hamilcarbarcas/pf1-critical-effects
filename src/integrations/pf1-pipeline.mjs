/* PF1's attack roll and critical damage, changed in three places (DESIGN.md §9).
 *
 *   addDamage({ critical: true })   skipped while "Defer critical damage" is on; its inputs are kept
 *   addAttack({ critical: true })   rolls a plain d20, whatever replaced the attack's own
 *   addAttack on a natural 1        asks PF1 for a confirmation, which it only makes for threats
 *
 * ── Why suppression rather than hiding ──────────────────────────────────────
 * PF1 puts the confirmation and the critical damage into one Dice So Nice throw
 * (ActionUse#handleDiceSoNice). Hiding only the display would still tumble the damage dice across
 * every screen before anyone chose critical damage.
 *
 * ── Why this is safe ────────────────────────────────────────────────────────
 * A skipped call leaves `chatAttack.critDamage.rolls` empty, which is how PF1 represents an attack
 * without critical damage: every reader of it checks the length.
 *
 * ── Wrap types ──────────────────────────────────────────────────────────────
 * addDamage is MIXED because skipping means not chaining; addAttack always chains, so WRAPPER.
 * ckl-roll-bonuses wraps addAttack too, and both have to run.
 */

import { MODULE_ID } from "../const.mjs";
import { isFumbleAttack } from "../flow/fumble-attack.mjs";

/** Set on a ChatAttack whose confirmation comes from a natural 1. Separate from `hasCritConfirm`,
 *  which would make PF1 roll critical damage and add "on a critical hit" notes. */
export const FUMBLE_CONFIRM = Symbol(`${MODULE_ID}.fumbleConfirm`);

/** Set on a ChatAttack that rolls critical damage: what PF1 rolls it with. */
export const CRIT_INPUTS = Symbol(`${MODULE_ID}.critInputs`);

/** Called with (chatAttack, kept) when the inputs are kept. Another module adds what its own damage
 *  hooks need to `kept.rollData` or `kept.shared`; plain data only, it is stored on the card. */
export const KEEP_HOOK = "pf1CriticalEffects.keepCritInputs";

/** The card's copy of those inputs, by attack index. */
export const CRIT_INPUTS_FLAG = "critInputs";

const SETTING = "suppressCritDamage";
const DAMAGE_TARGET = "pf1.components.ChatAttack.prototype.addDamage";
const ATTACK_TARGET = "pf1.components.ChatAttack.prototype.addAttack";

export const suppressionEnabled = () => {
  try {
    return game.settings.get(MODULE_ID, SETTING) === true;
  } catch {
    return false; // setting not registered yet
  }
};

export function registerPipelineSettings() {
  game.settings.register(MODULE_ID, SETTING, {
    name: "Defer critical damage",
    hint:
      "Roll critical damage later, only if it's chosen over a critical effect. " +
      "The confirmation still rolls normally.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    requiresReload: true,
  });
}

export function registerPipeline() {
  if (typeof libWrapper === "undefined") {
    console.error(`${MODULE_ID} | lib-wrapper is not available; critical damage cannot be deferred`);
    return;
  }

  libWrapper.register(MODULE_ID, DAMAGE_TARGET, addDamageWrap, "MIXED");
  libWrapper.register(MODULE_ID, ATTACK_TARGET, addAttackWrap, "WRAPPER");
}

/**
 * House rule: a replaced d20 (`20`, `2d20kh`) pays for the attack it was spent on, not for its
 * confirmation. PF1 takes both from `shared.config.dice`, which also serves the rest of a full
 * attack, so it is put back afterwards.
 *
 * @this {pf1.components.ChatAttack}
 */
async function addAttackWrap(wrapped, options = {}) {
  if (options.critical === true) {
    const { config } = this.shared;
    const dice = config.dice;
    config.dice = undefined;
    try {
      return await wrapped(options);
    } finally {
      config.dice = dice;
    }
  }

  options.extraParts ??= []; // PF1 adds the attack's own parts to this array
  const result = await wrapped(options);

  try {
    await confirmFumble(this, options);
  } catch (err) {
    console.error(`${MODULE_ID} | fumble confirmation failed:`, err);
  }
  return result;
}

/* A natural 1's confirmation, made by PF1 with the bonuses it gives any other. Not rolled when PF1
 * confirms by armor as DR, nor for a fumble's own redirected attack. */
async function confirmFumble(chatAttack, { bonus, extraParts, conditionalParts }) {
  if (!chatAttack.attack?.isNat1 || isFumbleAttack(chatAttack)) return;
  if (chatAttack.rollData?.pf1ManualRollsPreview) return; // pf1-manual-rolls counting the dice to ask for
  if (!game.settings.get("pf1", "critConfirm")) return;

  await chatAttack.addAttack({ bonus, extraParts, conditionalParts, critical: true });
  chatAttack[FUMBLE_CONFIRM] = true;
}

/** @this {pf1.components.ChatAttack} */
async function addDamageWrap(wrapped, options = {}) {
  // Base damage is untouched.
  if (options.critical !== true) return wrapped(options);

  const { rollData, shared } = this;
  const conditional = shared.conditionalPartsCommon?.enhancement ?? [];
  // PF1 adds an attack to `chatAttacks` once its rolls are done, so this one is next.
  const ammo = shared.attacks?.[shared.chatAttacks?.length ?? 0]?.ammo?.id;
  const kept = (this[CRIT_INPUTS] = {
    critMult: rollData.critMult, // PF1 resets this for each attack of a full attack
    itemSize: rollData.item?.size ?? null,
    rollData: rollDataOfUse(rollData, this.action),
    shared: { conditionals: [...(shared.conditionals ?? [])], ...(ammo ? { attacks: [{ ammo: { id: ammo } }] } : {}) },
    enhancement: (shared.overrides.enhancement ?? shared.baseline.enhancement ?? 0) + conditional.reduce((a, b) => a + b, 0),
    extraParts: [...(options.extraParts ?? [])],
    conditionalParts: plainParts(options.conditionalParts),
  });
  Hooks.callAll(KEEP_HOOK, this, kept);
  if (!suppressionEnabled()) return wrapped(options);
}

/**
 * What this use added to the action's roll data or changed in it: caster level, size, Str multiplier,
 * attack number, values other modules' formulas read. Changes inside PF1's own objects are not seen.
 */
function rollDataOfUse(rollData, action) {
  const plain = action.getRollData();
  const kept = {};
  for (const [key, value] of Object.entries(rollData)) {
    const changed = key in plain ? isScalar(value) && value !== plain[key] : value !== undefined;
    if (changed && isStorable(value)) kept[key] = value;
  }
  return foundry.utils.deepClone(kept);
}

const isScalar = (value) => value === null || ["number", "string", "boolean"].includes(typeof value);

function isStorable(value) {
  if (isScalar(value)) return true;
  if (Array.isArray(value)) return value.every(isStorable);
  if (typeof value !== "object" || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return false;
  return Object.values(value).every((v) => v === undefined || isStorable(v));
}

/** The damage half of PF1's conditional parts, storable: `[formula, types, isExtra]` with the types
 *  as an array, because a flag cannot hold a Set. */
function plainParts(conditionalParts = {}) {
  const plain = {};
  for (const key of ["damage.normal", "damage.crit"]) {
    const parts = conditionalParts[key];
    // Dotted keys would be expanded into an object on update.
    if (parts?.length) plain[key.slice("damage.".length)] = parts.map(([formula, types, isExtra]) => [formula, [...(types ?? [])], !!isExtra]);
  }
  return plain;
}

const damageParts = ({ normal, crit } = {}) => ({
  ...(normal ? { "damage.normal": normal } : {}),
  ...(crit ? { "damage.crit": crit } : {}),
});

/**
 * The part of an action use's shared data that `Action#rollDamage` reads, for a damage roll made
 * without one. PF1 throws without it.
 *
 * @param {pf1.models.components.Action} action
 * @param {number} [enhancement]  defaults to the action's own
 * @param {object} [kept]         more of it: what other modules' damage hooks read
 */
export const plainShared = (action, enhancement = action?.enhancementBonus ?? 0, kept = {}) => ({
  conditionals: [],
  attacks: [],
  chatAttacks: [],
  config: {},
  ...kept,
  overrides: {},
  baseline: { enhancement },
  conditionalPartsCommon: {},
});

/**
 * The critical multiplier of one attack on a card: the one PF1 rolled it with, else the
 * action's own. Not `system.config.critMult`, which holds the last attack's.
 * At least 2: PF1 writes 1 for a broken weapon and rolls its critical as x2.
 *
 * @param {ChatMessage|null} message
 * @param {number} index
 * @param {pf1.models.components.Action|null} action
 * @returns {number}
 */
export function critMultOf(message, index, action) {
  const kept = message?.getFlag(MODULE_ID, CRIT_INPUTS_FLAG)?.[index]?.critMult;
  const own = action?.item?.system?.isBroken ? 2 : action?.ability?.critMult;
  return Math.max(2, kept ?? own ?? 2);
}

// --- re-injection -----------------------------------------------------------

/**
 * Roll the critical damage that was deferred, now that it has been chosen.
 *
 * Rolled with the inputs kept when PF1's own call was skipped, so Power Attack, the dialog's damage
 * bonus, ticked conditional modifiers and the fired ammunition count. A card without them (posted before they were kept,
 * or a threat a reroll made) uses the action's own values.
 *
 * The rolls are stored where PF1 stores its own, `system.rolls.attacks[i].critDamage`: the card's
 * Apply button builds typed damage instances from there, for DR and energy resistance.
 *
 * @param {ChatMessage} message  the attack card
 * @param {object} [opts]
 * @param {number} [opts.attackIndex]  which attack on the card crit
 * @returns {Promise<{ total: number, formula: string, rolls: object[] }|null>}
 */
export async function rollDeferredCritDamage(message, { attackIndex = 0 } = {}) {
  const action = resolveAction(message);
  if (!action) {
    ui.notifications.warn(`${MODULE_ID}: could not find the action behind this card to roll critical damage.`);
    return null;
  }

  const kept = message.getFlag(MODULE_ID, CRIT_INPUTS_FLAG)?.[attackIndex] ?? {};

  // PF1 rolls the critical pass (critMult - 1) times, incrementing critCount each pass; the
  // multiplier is "the normal hit plus this many extra instances", not a multiplication.
  const rollData = Object.assign(action.getRollData(), foundry.utils.deepClone(kept.rollData ?? {}));
  rollData.critCount = 0;
  if (kept.itemSize != null && rollData.item) rollData.item.size = kept.itemSize;

  const rolls = [];
  const repeats = critMultOf(message, attackIndex, action) - 1;

  for (let i = 0; i < repeats; i++) {
    rollData.critCount++;
    rolls.push(...(await action.rollDamage({
      data: rollData,
      critical: true,
      extraParts: [...(kept.extraParts ?? [])],
      conditionalParts: damageParts(kept.conditionalParts),
      shared: plainShared(action, kept.enhancement, foundry.utils.deepClone(kept.shared ?? {})),
    })));
  }

  if (!rolls.length) return null;

  if (game.dice3d) {
    const pool = new foundry.dice.terms.PoolTerm();
    pool.rolls.push(...rolls);
    await game.dice3d.showForRoll(pool, game.user, true);
  }

  const serialised = rolls.map((r) => r.toJSON());
  await storeCritDamage(message, attackIndex, serialised);

  return {
    // PF1's critical column is the WHOLE critical total — the base damage plus the extra passes,
    // not the extra passes alone (ChatAttack#addDamage). Reporting the same number here keeps the
    // dialog and the card from quoting two different figures for one hit.
    total: criticalTotal(message, attackIndex),
    extra: rolls.reduce((sum, r) => sum + (r.total ?? 0), 0),
    formula: rolls.map((r) => r.formula).join(" + "),
    rolls: serialised,
  };
}

/**
 * The full critical damage for an attack, composed the way PF1 composes it.
 *
 * Read back off the message rather than from the rolls in hand, so this is the same computation
 * whether it runs right after the roll or at render time on another client.
 */
export function criticalTotal(message, attackIndex = 0) {
  const attack = message?.systemRolls?.attacks?.[attackIndex];
  if (!attack?.critDamage?.length) return null;

  const sum = (list) => (list ?? []).reduce((total, roll) => total + (roll?.total ?? 0), 0);
  const total = sum(attack.damage) + sum(attack.critDamage);

  // PF1's minimum damage rule: a hit never lands for less than 1.
  return Math.max(1, total);
}

/**
 * The attack's **normal** damage total — the number every critical-effect save is DC'd against
 * (§6, "The save, and the two branches").
 *
 * Deliberately reads `attack.damage` and nothing else. With suppression on, the critical half has
 * not been rolled when the save DC is derived, so "the card's damage total" would happen to be the
 * right number — and would silently become the wrong one the moment suppression was switched off
 * or this ran a moment later in the flow. Naming the normal parts makes the DC mean the same thing
 * in every configuration.
 *
 * **Pre-reduction, by design.** This is what was rolled, not what a target ended up taking: damage
 * reduction is per-target and is not known until someone presses an apply button, which is after
 * the save needs its number. §6 records the trade.
 *
 * @returns {number|null} null when the attack has no damage rolled at all — an attack that missed,
 *   or a card that never carried damage — where there is no DC to derive and the GM is asked.
 */
export function normalDamageTotal(message, attackIndex = 0) {
  const rolls = message?.systemRolls?.attacks?.[attackIndex]?.damage;
  if (!rolls?.length) return null;
  return Math.max(1, rolls.reduce((total, roll) => total + (roll?.total ?? 0), 0));
}

/**
 * Put the rolled crit damage where PF1 would have put it.
 *
 * `system.rolls` is a plain ObjectField holding an array, so the whole `rolls` object is read,
 * mutated and written back — a dotted path into an array index is not something Foundry's update
 * semantics handle predictably.
 */
async function storeCritDamage(message, attackIndex, serialised) {
  /* Round-tripped through JSON rather than `deepClone`d, deliberately. PF1's `_initRollObject`
   * walks `system.rolls` at prepare time and replaces every serialised roll with a live `Roll`
   * **in place** (chat-message.mjs:58-77), and `deepClone` passes class instances through by
   * reference — so a plain clone would write live Rolls back into the field. JSON forces each one
   * through its own `toJSON()`, which is precisely the stored form PF1 wrote in the first place. */
  const rolls = JSON.parse(JSON.stringify(message.toObject().system?.rolls ?? {}));
  rolls.attacks ??= [];

  const attack = rolls.attacks[attackIndex];
  if (!attack) {
    // The index came from the attack that threatened; if it is gone the card has been rewritten
    // underneath us, and guessing which attack to credit would be worse than not crediting one.
    console.error(`${MODULE_ID} | no attack ${attackIndex} on ${message.id} to store critical damage on`);
    return;
  }

  attack.critDamage = serialised;
  await message.update({ "system.rolls": rolls });
}

/** Walk a chat card back to the live action that produced it. */
function resolveAction(message) {
  const actorUuid = message?.system?.actor;
  const actor = (actorUuid ? fromUuidSync(actorUuid) : null) ?? ChatMessage.getSpeakerActor(message?.speaker);
  const item = actor?.items?.get(message?.system?.item?.id);
  return item?.actions?.get(message?.system?.action?.id) ?? item?.defaultAction ?? null;
}

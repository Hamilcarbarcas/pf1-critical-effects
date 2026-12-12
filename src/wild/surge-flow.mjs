/* Wild surge draws (WILD-SURGE.md, phases 2 and 3).
 *
 *   1. start   – three ways in, one function behind them (`startSurgeDraw`):
 *                  the Wild Surge quick action (the GM picks table and routing),
 *                  a spell attack's fumble (fumble-flow.mjs, Spell Fumble table),
 *                  a spell attack's crit (spell-crit.mjs, Spell Critical table).
 *   2. draw    – a targeted 1d100 roll request; the caster's player clicks to roll it.
 *   3. result  – picked up from rollComplete whenever it lands. The chain is expanded then: any
 *                further d100s and sub-rolls are rolled GM-side, shown together as one throw, and
 *                the whole tree is recorded onto the spell's attack card, or onto a card of its own
 *                when there isn't one.
 *   4. luck    – on a fumble table, the caster's owner may spend a luck point to reroll the first
 *                d100, and must take the new result (the rules: spells interact with luck as
 *                attacks do).
 *
 * Only the first die is the player's. A chain is rare (1.2 results on average) and every extra
 * die as its own request would mean a click per die for a result the player can't influence.
 *
 * The same shape as the fumble draw (fumble-flow.mjs): the link between 2 and 3 is a flag on the
 * request card, not memory, so a GM reload in between loses nothing.
 *
 * Who a result lands on (§3): the four crit/fumble tables route their Wild Surge draws themselves;
 * a draw straight on the Wild Surge table routes as the GM chose, by trigger (§4).
 */

import { MODULE_ID } from "../const.mjs";
import * as catalog from "../catalog/catalog.mjs";
import { SURGE_TABLES, SURGE_SPELL_DC } from "../catalog/schema.mjs";
import { addButtons, updateButtons, registerButtonType, BUTTON_USED_HOOK } from "../chat/card-buttons.mjs";
import { postSurgeDraw, totalFromResult, SURGE_DRAW_FLAG } from "../integrations/roll-requests.mjs";
import { gmRequest } from "../integrations/socket.mjs";
import { displayName } from "../integrations/token-randomizer.mjs";
import { showDice } from "../resolve/dice.mjs";
import { canOfferLuck, partyActor, spendOneLuck } from "../flow/luck.mjs";
import { attachExecution, attackerRollData, hasMechanics, resolveExecution } from "../flow/execution.mjs";
import { offerApplyButtons } from "../flow/effect-apply.mjs";
import { expandSurge, DIRECT_ROUTINGS } from "./surge-chain.mjs";
import {
  createSurgeResultCard, addSurgeResult, replaceSurgeResult, getSurgeResults, luckMount,
  nodeScope, partyFor, clearResultMechanics,
} from "./surge-card.mjs";

const i18n = (key, data) => (data ? game.i18n.format(`CRITICAL_EFFECTS.Surge.${key}`, data) : game.i18n.localize(`CRITICAL_EFFECTS.Surge.${key}`));

const LUCK_TYPE = "surge-luck-reroll";

/** Set on the card by a player's luck reroll, for the GM to pick up. */
const REROLL_FLAG = "surgeReroll";

/** Tables whose first die luck may reroll: the fumbles, as with a weapon fumble. */
const LUCK_TABLES = new Set(["spellFumble", "counterspellFumble"]);

/** Consumables that cast a spell when used, so their attack is a spell attack. */
const SPELL_CONSUMABLES = new Set(["scroll", "wand", "staff"]);

/** pf1-magic-equipment's staves (its DESIGN §16): equipment marked as a staff, its spell actions marked too. */
const MAGIC_EQUIPMENT = "pf1-magic-equipment";

/**
 * Whether an attack made with this item is a spell attack (WILD-SURGE.md §4): a spell, an SLA (PF1
 * keeps those as spells in a spell-like spellbook, so they are the same test, Q10), or a scroll,
 * wand or staff casting one. A pf1-magic-equipment staff casts only from its spell actions, so with
 * the action given its quarterstaff attack is a weapon attack.
 */
export function isSpellItem(item, action = null) {
  if (!item) return false;
  if (item.type === "spell") return true;
  const flags = item.flags?.[MAGIC_EQUIPMENT];
  if (flags?.staff === true) {
    if (!action) return true;
    const mark = (action.flags ?? action.data?.flags)?.[MAGIC_EQUIPMENT]?.staff;
    return !!mark && typeof mark === "object";
  }
  return item.type === "consumable" && SPELL_CONSUMABLES.has(item.system?.subType);
}

/** Who, by uuid and sanitized name (DESIGN.md §10), captured when the draw posts. */
export function party(token) {
  if (!token) return null;
  return { tokenUuid: token.uuid ?? null, tokenId: token.id ?? null, actorId: token.actor?.id ?? null, name: displayName(token) ?? "–" };
}

function speakerFor(token) {
  const actor = token?.actor ?? null;
  if (!token && !actor) return null;
  return { ...ChatMessage.getSpeaker({ actor, token }), alias: displayName(token) ?? i18n("ResultLabel") };
}

/** The GM's first target that isn't the caster, or null. */
export function surgeTarget(caster) {
  return [...(game.user.targets ?? [])].map((t) => t.document).find((d) => d && d.id !== caster?.id) ?? null;
}

const finite = (n) => (n === null || n === undefined || n === "" || !Number.isFinite(Number(n)) ? null : Number(n));

/**
 * The triggering spell, as a surge's mechanics need it: its level (`@sl` in a damage formula), caster
 * level (`@cl`), and save DC (a save authored `dc: "spell"`). Read from the live action that
 * fumbled or crit, so it is the DC that cast would have had. Any part may be null.
 *
 * @param {ItemAction|null} action
 * @param {Item|null} [item]
 * @returns {object|null} { name, uuid, level, cl, dc }
 */
export function spellContext(action, item = action?.item ?? null) {
  if (!item) return null;
  let rollData = {};
  try {
    rollData = action?.getRollData?.() ?? item.getRollData?.() ?? {};
  } catch (err) {
    console.error(`${MODULE_ID} | could not read the spell's roll data:`, err);
  }
  let dc = null;
  try {
    if (action?.getDC) dc = action.getDC(rollData);
  } catch (err) {
    console.error(`${MODULE_ID} | could not read the spell's DC:`, err);
  }
  return {
    name: item.name ?? null,
    uuid: item.uuid ?? null,
    level: finite(rollData.sl ?? item.system?.level),
    cl: finite(rollData.cl ?? item.system?.cl),
    dc: finite(dc),
  };
}

// --- 1. start ---------------------------------------------------------------------

/**
 * Post the caster's first d100. The single implementation behind every way in. Returns the request
 * card, or null when nothing could be posted (having said why).
 *
 * @param {object} opts
 * @param {TokenDocument} opts.caster            whose player rolls
 * @param {TokenDocument|null} [opts.target]     who a target-routed result lands on
 * @param {string} opts.tableKey                 one of SURGE_TABLES
 * @param {string} [opts.routing]                for a draw straight on the Wild Surge table only
 * @param {string|null} [opts.sourceMessageId]   the spell's attack card to record onto; null gives
 *                                               the result a card of its own
 * @param {object|null} [opts.spell]             the triggering spell (`spellContext`), for mechanics
 * @param {string|null} [opts.origin]            what set it off: "wildMagic" for a zone or a wild magic
 *                                               buff's check, which Influence Wild Magic lets the caster
 *                                               roll twice
 * @param {string|null} [opts.resolution]        "instead" of the spell or in "addition" to it; null when
 *                                               there is no spell (§5.5)
 */
export async function startSurgeDraw({ caster, target = null, tableKey, routing = "caster", sourceMessageId = null, spell = null, origin = null, resolution = null }) {
  if (!caster) {
    ui.notifications.warn(i18n("NoSelection"));
    return null;
  }
  const resultTable = catalog.surgeResultTable(tableKey);
  if (!resultTable) {
    ui.notifications.error(`${MODULE_ID}: no "${tableKey}" wild surge table.`);
    return null;
  }

  const request = await postSurgeDraw({
    token: caster,
    resultTable,
    flavor: i18n("DrawFlavor", { table: i18n(`Table.${tableKey}`) }),
    draw: {
      tableKey,
      // Only a draw that starts on the Wild Surge table uses it; the other four route themselves.
      routing,
      caster: party(caster),
      target: party(target),
      speaker: speakerFor(caster),
      sourceMessageId,
      spell,
      origin,
      resolution,
    },
  });
  if (!request) ui.notifications.warn(`${MODULE_ID}: could not post the wild surge.`);
  return request;
}

async function promptSurge({ caster, target, tableKey = "wildSurge", routing = "caster" }) {
  const keys = SURGE_TABLES.filter((k) => catalog.getSurgeTable(k));
  if (!keys.length) {
    ui.notifications.error(`${MODULE_ID}: no wild surge tables are loaded.`);
    return null;
  }
  const esc = foundry.utils.escapeHTML;
  const tableOptions = keys
    .map((k) => `<option value="${k}"${k === tableKey ? " selected" : ""}>${esc(i18n(`Table.${k}`))}</option>`)
    .join("");
  const routingOptions = DIRECT_ROUTINGS
    .map((r) => `<option value="${r}"${r === routing ? " selected" : ""}>${esc(i18n(`Routing.${r}`))}</option>`)
    .join("");

  const content = `
    <div class="ce-dialog ce-surge-dialog">
      <div class="form-group"><label>${esc(i18n("Caster"))}</label><span>${esc(caster.name)}</span></div>
      <div class="form-group"><label>${esc(i18n("Target"))}</label><span>${esc(target?.name ?? i18n("None"))}</span></div>
      <div class="form-group"><label>${esc(i18n("PickTable"))}</label><select name="tableKey">${tableOptions}</select></div>
      <div class="form-group"><label>${esc(i18n("RoutingLabel"))}</label><select name="routing">${routingOptions}</select></div>
      <p class="hint">${esc(i18n("RoutingHint"))}</p>
      <div class="form-group"><label>${esc(i18n("SpellLabel"))}</label>
        <div class="form-fields">
          <input type="number" name="sl" min="0" max="9" step="1" placeholder="${esc(i18n("SpellLevel"))}">
          <input type="number" name="cl" min="1" step="1" placeholder="${esc(i18n("SpellCL"))}">
          <input type="number" name="dc" min="1" step="1" placeholder="${esc(i18n("SpellDC"))}">
        </div>
      </div>
      <p class="hint">${esc(i18n("SpellHint"))}</p>
    </div>`;

  return foundry.applications.api.DialogV2.prompt({
    window: { title: i18n("DialogTitle") },
    content,
    ok: {
      label: i18n("Draw"),
      callback: (_event, button) => {
        const f = button.form.elements;
        const spell = { name: null, uuid: null, level: finite(f.sl.value), cl: finite(f.cl.value), dc: finite(f.dc.value) };
        return {
          tableKey: f.tableKey.value,
          routing: f.routing.value,
          spell: spell.level == null && spell.cl == null && spell.dc == null ? null : spell,
        };
      },
    },
    rejectClose: false,
  });
}

/**
 * The quick action: ask for the table and post the caster's d100.
 *
 * @param {object} [opts]
 * @param {TokenDocument|null} [opts.caster]   defaults to the canvas selection
 * @param {TokenDocument|null} [opts.target]   defaults to the GM's first target that isn't the caster
 * @param {string} [opts.tableKey]             table to open the prompt on
 * @param {string} [opts.routing]              routing to open the prompt on
 */
export async function promptSurgeDraw({ caster = null, target = null, tableKey = "wildSurge", routing = "caster" } = {}) {
  caster ??= canvas.tokens?.controlled?.[0]?.document ?? null;
  if (!caster) {
    ui.notifications.warn(i18n("NoSelection"));
    return null;
  }
  target ??= surgeTarget(caster);

  const choice = await promptSurge({ caster: party(caster), target: party(target), tableKey, routing });
  if (!choice) return null;
  return startSurgeDraw({ caster, target, tableKey: choice.tableKey, routing: choice.routing, spell: choice.spell });
}

// --- 3. record the result ---------------------------------------------------------

async function rollFormula(formula) {
  const roll = await new Roll(formula).evaluate();
  return { total: roll.total, roll };
}

/**
 * Expand a draw from its first total and record it: onto the spell's attack card when the draw has
 * one, else onto a card of its own. Exported for the console.
 *
 * @param {object} draw    { tableKey, routing, caster, target, speaker, sourceMessageId? }
 * @param {number} total   the first d100
 * @param {object} [opts]
 * @param {ChatMessage} [opts.replace]       a luck reroll: the card holding the result to replace
 * @param {object} [opts.replacing]          that result
 * @returns {Promise<ChatMessage|null>} the card the result is on
 */
export async function recordSurge(draw, total, { replace = null, replacing = null, choseFrom = null } = {}) {
  const { nodes, rolls } = await expandSurge({
    tableKey: draw.tableKey,
    total,
    routing: draw.routing,
    lookup: catalog.drawSurge,
    pickDef: catalog.getSurgePick,
    roll: rollFormula,
  });
  await showDice(rolls);
  await resolveMechanics(nodes, draw);

  const result = {
    version: 2,
    id: foundry.utils.randomID(),
    tableKey: draw.tableKey,
    routing: draw.routing,
    caster: draw.caster ?? null,
    target: draw.target ?? null,
    speaker: draw.speaker ?? null,
    sourceMessageId: draw.sourceMessageId ?? null,
    spell: draw.spell ?? null,
    rerolledFrom: replacing ? replacing.nodes?.[0]?.total ?? null : null,
    choseFrom,
    // The trigger's default, unless a result says the spell doesn't take effect (§5.5). The GM can
    // flip it on the card; a reroll starts from the trigger's default again.
    resolution: nodes.some((n) => catalog.getSurgeEntry(n.entryId)?.resolution === "instead") ? "instead" : draw.resolution ?? null,
    baseResolution: draw.resolution ?? null,
    nodes,
  };

  let card = null;
  if (replace && replacing) {
    if (await replaceSurgeResult(replace, replacing.id, result)) card = replace;
  } else if (draw.sourceMessageId) {
    card = game.messages.get(draw.sourceMessageId) ?? null;
    if (card) await addSurgeResult(card, result);
    else console.error(`${MODULE_ID} | wild surge resolved but its attack card ${draw.sourceMessageId} is gone; giving it a card of its own`);
  }
  card ??= await createSurgeResultCard({ result, speaker: draw.speaker ?? null });
  if (card) await attachMechanics(card, result);

  // A reroll is spent once: the new result has to be taken.
  if (card && !replacing) await offerLuck(card, result);
  return card;
}

// --- mechanics (WILD-SURGE.md phase 4) -------------------------------------------------

/** Whether an entry's damage depends on the triggering spell's level (`sl`) or caster level (`cl`). */
const usesSpell = (entry, key) =>
  JSON.stringify([entry.damage ?? [], entry.onFail?.damage ?? []]).includes(`@${key}`);

/**
 * Give each result node its mechanics: rolled damage, the save at its DC, and who it lands on.
 * GM-side, once, when the surge lands, so the card shows the same numbers to everyone (§7.6).
 *
 * The roll data is the caster's, plus the triggering spell's level and caster level as `@sl` and
 * `@cl`. An entry that needs a number the draw doesn't have (a quick action with the spell fields
 * left blank) keeps its prose and says what was missing, rather than rolling 0d6.
 */
async function resolveMechanics(nodes, draw) {
  const spell = draw.spell ?? {};
  const rollData = { ...attackerRollData(draw.caster?.actorId), sl: spell.level ?? 0, cl: spell.cl ?? 0 };

  for (const node of nodes) {
    if (node.chained || !node.entryId) continue;
    const entry = catalog.getSurgeEntry(node.entryId);
    if (!hasMechanics(entry)) continue;

    const missing = [
      usesSpell(entry, "sl") && spell.level == null ? i18n("SpellLevel") : null,
      usesSpell(entry, "cl") && spell.cl == null ? i18n("SpellCL") : null,
    ].filter(Boolean);
    if (missing.length) {
      node.mechanicsNote = i18n("NeedsSpell", { what: missing.join(", ") });
      continue;
    }

    const save = entry.save?.dc === SURGE_SPELL_DC ? { ...entry.save, dc: spell.dc ?? null } : entry.save;
    const execution = await resolveExecution({ ...entry, save }, { rollData });
    if (!execution) continue;
    if (save && save.dc == null) {
      execution.save = { type: save.type, dc: null };
      node.mechanicsNote = i18n("NeedsSpell", { what: i18n("SpellDC") });
    }
    // An area effect lands on whoever is selected; anything else on one party.
    execution.recipient = entry.area ? "selection" : null;
    node.execution = execution;
    node.applyTo = node.recipient ?? entry.recipient ?? "caster";
  }
}

/** Put each node's save and apply buttons on the card the result now lives on. */
async function attachMechanics(card, result) {
  for (const node of result.nodes) {
    const execution = node.execution;
    if (!execution) continue;
    const scope = nodeScope(result.id, node.index);
    try {
      if (execution.recipient === "selection") {
        // Several creatures: no one save to embed. The DC is printed; damage rows hit the selection.
        await offerApplyButtons(card, { execution, scope, sourceActorId: result.caster?.actorId ?? null });
      } else {
        const party = partyFor(result, node) ?? {};
        await attachExecution(card, execution, {
          scope,
          target: { actorId: party.actorId ?? null, tokenId: party.tokenId ?? null },
          sourceActorId: result.caster?.actorId ?? null,
        });
      }
    } catch (err) {
      console.error(`${MODULE_ID} | attaching the wild surge's mechanics failed:`, err);
    }
  }
}

/* Fires on the GM's client for every roll on any request card; we claim only cards we stamped. */
async function completeDraw({ messageId, result }) {
  if (!game.user.isGM) return;
  const request = game.messages.get(messageId);
  const draw = request?.getFlag(MODULE_ID, SURGE_DRAW_FLAG);
  if (!draw) return;

  const total = totalFromResult(result);
  if (total == null) return;
  if (!catalog.drawSurge(draw.tableKey, total)) {
    ui.notifications.warn(`${MODULE_ID}: d100 rolled ${total}, which the "${draw.tableKey}" table does not cover.`);
    return;
  }

  // Resolved: don't act on a re-roll of the same card.
  await request.unsetFlag(MODULE_ID, SURGE_DRAW_FLAG);
  if (rollsTwice(draw)) return offerChoice(request, draw, total);
  await recordSurge(draw, total);
}

// --- roll twice, choose one (Influence Wild Magic, Q12) -----------------------------------

const CHOOSE_TYPE = "surge-choose";
/** On the request card while the caster chooses: the draw and both totals. */
const CHOOSING_FLAG = "surgeChoosing";
/** Set by a player's choice, for the GM to pick up (the luck reroll's pattern). */
const CHOICE_FLAG = "surgeChoice";

/**
 * Whether the caster rolls this surge twice: a wild magic surge (a zone, or a wild magic buff's
 * check), and an active buff on the caster with "roll twice, choose one" set in its Wild Magic
 * section. Influence Wild Magic's text scopes it to wild magic: "fails a caster level check to cast a
 * spell normally in an area of wild magic".
 */
function rollsTwice(draw) {
  if (draw.origin !== "wildMagic") return false;
  const actor = partyActor(draw.caster ?? {});
  return (actor?.items ?? []).some((i) => i.type === "buff" && i.isActive && i.getFlag(MODULE_ID, "wildMagic")?.choose);
}

/** GM: roll the second d100, and give the caster's owner a button per result. */
async function offerChoice(request, draw, first) {
  const roll = await new Roll("1d100").evaluate();
  await showDice([roll]);
  const totals = [first, roll.total];
  await request.setFlag(MODULE_ID, CHOOSING_FLAG, { draw, totals });

  const owner = partyActor(draw.caster ?? {});
  await addButtons(request, totals.map((total, index) => ({
    type: CHOOSE_TYPE,
    label: i18n("Choose", { total, name: catalog.drawSurge(draw.tableKey, total)?.name ?? "?" }),
    icon: "fa-solid fa-hand-pointer",
    // The caster's choice; the GM always sees it too, for an NPC or an absent player.
    ...(owner ? { ownerOf: owner.id } : { gmOnly: true }),
    data: { index },
  })));
}

/** The clicker's side: the GM records at once, a player hands the choice to the GM. */
async function choose(descriptor, { message }) {
  const payload = { index: descriptor.data?.index, by: game.user.id };
  if (game.user.isGM) await applyChoice(message, payload);
  else await gmRequest("updateDocument", { uuid: message.uuid, updates: { [`flags.${MODULE_ID}.${CHOICE_FLAG}`]: payload } });
}

/** GM: record the chosen total, and take both buttons down. */
async function applyChoice(message, { index }) {
  const choosing = message.getFlag(MODULE_ID, CHOOSING_FLAG);
  if (!choosing || !Number.isInteger(index) || choosing.totals[index] == null) return;
  // Taken first, so a second click racing this one finds nothing to choose.
  await message.unsetFlag(MODULE_ID, CHOOSING_FLAG);
  if (message.getFlag(MODULE_ID, CHOICE_FLAG)) await message.unsetFlag(MODULE_ID, CHOICE_FLAG);
  await updateButtons(message, (list) => list.filter((d) => d.type !== CHOOSE_TYPE));
  await recordSurge(choosing.draw, choosing.totals[index], { choseFrom: choosing.totals });
}

// --- 4. luck ----------------------------------------------------------------------

async function offerLuck(message, result) {
  if (!LUCK_TABLES.has(result.tableKey)) return;
  const actor = partyActor(result.caster ?? {});
  if (!canOfferLuck(actor)) return;

  await addButtons(message, [{
    type: LUCK_TYPE,
    label: i18n("Luck"),
    icon: "fa-solid fa-clover",
    ownerOf: actor.id,
    mount: luckMount(result.id),
    data: { resultId: result.id, tokenUuid: result.caster?.tokenUuid ?? null, actorId: actor.id },
  }]);
}

/**
 * The reroll, on the clicker's client: spend the point, roll the d100, hand the total to the GM as a
 * flag on the card (as the weapon fumble's reroll does), whose `updateChatMessage` hook does the rest.
 */
async function spendLuck(descriptor, { message }) {
  const source = await spendOneLuck(partyActor(descriptor.data));
  if (!source) return;

  const roll = await new Roll("1d100").evaluate();
  await showDice([roll]);

  const payload = { resultId: descriptor.data?.resultId, total: roll.total, source: source.label ?? source.key, by: game.user.id };
  if (game.user.isGM) await applyReroll(message, payload);
  else await gmRequest("updateDocument", { uuid: message.uuid, updates: { [`flags.${MODULE_ID}.${REROLL_FLAG}`]: payload } });
}

/** GM-side: replace the rerolled result with a fresh expansion of the new total. */
async function applyReroll(message, { resultId, total }) {
  if (message.getFlag(MODULE_ID, REROLL_FLAG)) await message.unsetFlag(MODULE_ID, REROLL_FLAG);
  const old = getSurgeResults(message).find((r) => r.id === resultId);
  if (!old || !Number.isInteger(total)) return;

  // The offer goes whatever happens next: one reroll per result. So do the old result's buttons and saves.
  await updateButtons(message, (list) => list.filter((d) => !(d.type === LUCK_TYPE && d.data?.resultId === resultId)));
  await clearResultMechanics(message, old);

  if (!catalog.drawSurge(old.tableKey, total)) {
    ui.notifications.warn(`${MODULE_ID}: d100 rolled ${total}, which the "${old.tableKey}" table does not cover.`);
    return;
  }
  await recordSurge({ ...old, resolution: old.baseResolution ?? null }, total, { replace: message, replacing: old });
}

// --- registration -----------------------------------------------------------------

export function registerSurgeFlow() {
  Hooks.on("pf1RollRequests.rollComplete", async (payload) => {
    try {
      await completeDraw(payload);
    } catch (err) {
      console.error(`${MODULE_ID} | recording the wild surge failed:`, err);
    }
  });

  registerButtonType(LUCK_TYPE, spendLuck);
  registerButtonType(CHOOSE_TYPE, choose);

  // A player's choice between two rolled surges arrives as a flag on the request card.
  Hooks.on("updateChatMessage", (message, changed) => {
    if (!game.users.activeGM?.isSelf) return;
    const payload = foundry.utils.getProperty(changed, `flags.${MODULE_ID}.${CHOICE_FLAG}`);
    if (!payload) return;
    applyChoice(message, payload).catch((err) => console.error(`${MODULE_ID} | recording the chosen surge failed:`, err));
  });

  // Anything used on a surge result ends its luck offer: what it did cannot be rerolled away.
  Hooks.on(BUTTON_USED_HOOK, (descriptor, message) => {
    if (!game.user.isGM || !message || descriptor?.type === LUCK_TYPE) return;
    const match = String(descriptor?.mount ?? "").match(/ce-surge-n-([A-Za-z0-9]+)-\d+/);
    if (!match) return;
    updateButtons(message, (list) => list.filter((d) => !(d.type === LUCK_TYPE && d.data?.resultId === match[1]))).catch((err) => {
      console.error(`${MODULE_ID} | withdrawing the wild surge luck reroll failed:`, err);
    });
  });

  // A player's reroll arrives as a flag on the card. One GM acts on it.
  Hooks.on("updateChatMessage", (message, changed) => {
    if (!game.users.activeGM?.isSelf) return;
    const payload = foundry.utils.getProperty(changed, `flags.${MODULE_ID}.${REROLL_FLAG}`);
    if (!payload) return;
    applyReroll(message, payload).catch((err) => {
      console.error(`${MODULE_ID} | the wild surge luck reroll failed:`, err);
    });
  });
}

export function registerSurgeQuickAction() {
  if (!game.pf1RollRequests) return;
  game.pf1RollRequests.registerQuickAction({
    key: "critical-effects-wild-surge",
    label: "CRITICAL_EFFECTS.Surge.QuickAction",
    icon: "fa-hurricane",
    // The caster is the canvas selection, as with the fumble quick action, and for the same reasons.
    callback: () => promptSurgeDraw(),
  });
}

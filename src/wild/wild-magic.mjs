/* Wild magic on cast (WILD-SURGE.md §4 "Wild magic zone", §4.1, phase 5).
 *
 * Two kinds of source, one mechanism:
 *
 *   zone   a Scene Region behavior, "Wild Magic". A whole plane is a region over the whole scene.
 *   buff   a buff carrying the same settings (flags.pf1-critical-effects.wildMagic), set on its
 *          sheet: "every spell you cast for 1 minute surges" (Spell Fumble 100 and kin), "your next
 *          attack spells roll on Spell Critical" (Spell Critical 89).
 *
 * Each has a mode: **always** (every cast surges) or **check** (a caster level check, DC 15 + the
 * spell's level + the source's DC bonus, Q1 and the Planar Traits rule; failing it surges).
 *
 * The flow, on any spell, spell-like ability, or magic item activation:
 *
 *   1. caster's client   pf1PostActionUse: gather the sources around the caster, and stamp what
 *                        they call for on the action's card.
 *   2. GM's client       updateChatMessage: an "always" source gets a Roll Wild Surge button; a
 *                        "check" source gets the caster level check embedded on the card (a
 *                        pf1-roll-requests embed, rolled by the caster's player, NPCs auto-rolled).
 *   3. GM's client       rollComplete on that embed: a failed check gets the button. A result
 *                        amended later (luck, a reroll) moves the button with it.
 *
 * Never the surge itself, and never a blocked spell: the card posts and the spell resolves as PF1
 * resolves it. Whether the surge comes in addition to it (the default, Q11) or instead of it is the
 * source's `resolution`, and "instead" marks the spell's card rather than stopping it (§5.5).
 */

import { MODULE_ID } from "../const.mjs";
import { onAttackCard } from "../integrations/sequential-attacks.mjs";
import { embedAvailable } from "../flow/save-request.mjs";
import { party, spellContext } from "./surge-flow.mjs";
import { offerSurge, withdrawOffer, hasOffer } from "./surge-offer.mjs";

export const BEHAVIOR_TYPE = `${MODULE_ID}.wildMagic`;
export const WILD_FLAG = "wildMagic";
export const WILD_MODES = ["check", "always"];
const SLOT = "ce-wild-magic";
const BLOCK_CLASS = "ce-wild-magic";
const OFFER_KEY = "wild-magic";
const BASE_DC = 15;

const i18n = (key, data) => (data ? game.i18n.format(`CRITICAL_EFFECTS.WildMagic.${key}`, data) : game.i18n.localize(`CRITICAL_EFFECTS.WildMagic.${key}`));

/** Consumables that are magic items being activated. */
const MAGIC_CONSUMABLES = new Set(["scroll", "wand", "staff", "potion", "rod"]);
/** Action types that are a weapon being swung or shot, not an item being activated. */
const WEAPON_ACTIONS = new Set(["mwak", "rwak", "twak", "mcman", "rcman"]);

/**
 * What kind of magic this use is, or null for none: `spell` (a spell or SLA, Q10), or `item`
 * (a scroll, wand, staff, potion, or rod, or any other item with a caster level whose action isn't
 * a weapon attack). A magic sword's swing is not an activation.
 */
export function magicKind(item, action) {
  if (!item) return null;
  if (item.type === "spell") return "spell";
  if (item.type === "consumable" && MAGIC_CONSUMABLES.has(item.system?.subType)) return "item";
  const actionType = action?.actionType ?? action?.data?.actionType ?? null;
  if (Number(item.system?.cl) > 0 && !WEAPON_ACTIONS.has(actionType)) return "item";
  return null;
}

// --- sources ------------------------------------------------------------------------

/** A source's settings with defaults filled in, or null when it calls for nothing. */
function normalize(raw, name) {
  if (!raw || !WILD_MODES.includes(raw.mode)) return null;
  return {
    name,
    mode: raw.mode,
    dcBonus: Number(raw.dcBonus) || 0,
    table: raw.table || "wildSurge",
    attackOnly: !!raw.attackOnly,
    items: raw.items !== false,
    // Q11's ruling is the default: in addition to the spell.
    resolution: raw.resolution === "instead" ? "instead" : "addition",
  };
}

/** The regions a token stands in. v13 tracks them on the token; the polygon test is a fallback. */
function regionsOf(token) {
  if (token?.regions) return [...token.regions];
  const scene = token?.parent;
  if (!scene) return [];
  const { width = 1, height = 1 } = token;
  const size = scene.grid?.size ?? 100;
  const point = { x: token.x + (width * size) / 2, y: token.y + (height * size) / 2, elevation: token.elevation ?? 0 };
  return scene.regions.filter((r) => r.testPoint?.(point));
}

/** Every wild magic source on a caster: zones it stands in and buffs it has active. */
export function sourcesFor(token, actor = token?.actor) {
  const sources = [];
  for (const region of regionsOf(token)) {
    for (const behavior of region.behaviors ?? []) {
      if (behavior.type !== BEHAVIOR_TYPE || behavior.disabled) continue;
      const source = normalize(behavior.system, region.name || i18n("Zone"));
      if (source) sources.push({ ...source, kind: "zone" });
    }
  }
  for (const item of actor?.items ?? []) {
    if (item.type !== "buff" || !item.isActive) continue;
    const source = normalize(item.getFlag(MODULE_ID, WILD_FLAG), item.name);
    if (source) sources.push({ ...source, kind: "buff", items: false });
  }
  return sources;
}

/**
 * What the sources call for on this use, or null for nothing. One surge per use at most: an
 * "always" source wins over a check, and among checks the hardest DC stands.
 */
export function callFor(sources, { kind, isAttack, spellLevel }) {
  const live = sources.filter((s) => (kind === "item" ? s.items : true) && (!s.attackOnly || isAttack));
  if (!live.length) return null;
  const always = live.filter((s) => s.mode === "always");
  if (always.length) {
    return { mode: "always", dc: null, table: always[0].table, resolution: always[0].resolution, sources: always.map((s) => s.name) };
  }
  const best = live.reduce((a, b) => (b.dcBonus > a.dcBonus ? b : a));
  return {
    mode: "check",
    dc: BASE_DC + (Number(spellLevel) || 0) + best.dcBonus,
    table: best.table,
    resolution: best.resolution,
    sources: live.map((s) => s.name),
  };
}

// --- 1. the cast ------------------------------------------------------------------------

/* Action uses already checked. A spell split over several sequential-attack cards (a multi-ray
 * spell, one card per ray) is still one cast, so it is checked once, on its first card. */
const checked = new WeakSet();

async function onCast(actionUse, message) {
  if (!message?.isOwner || !actionUse || checked.has(actionUse)) return;
  const item = actionUse?.shared?.item ?? actionUse?.item;
  const action = actionUse?.shared?.action ?? actionUse?.action;
  const kind = magicKind(item, action);
  if (!kind) return;
  if (message.getFlag(MODULE_ID, WILD_FLAG)) return; // a sequential attack's later card, say

  const token = actionUse.shared?.token?.document ?? actionUse.shared?.token ?? item.actor?.getActiveTokens?.(false, true)?.[0] ?? null;
  if (!token) return;

  const spell = spellContext(action, item);
  const call = callFor(sourcesFor(token, item.actor), {
    kind,
    isAttack: !!action?.hasAttack,
    spellLevel: spell?.level,
  });
  checked.add(actionUse);
  if (!call) return;

  await message.setFlag(MODULE_ID, WILD_FLAG, {
    state: "pending",
    ...call,
    kind,
    // An item's check is d20 + its own caster level; a spell's is the caster's, from its book.
    itemCl: kind === "item" ? spell?.cl ?? null : null,
    caster: party(token),
    spell,
    check: null,
  });
}

// --- 2. GM: the check, or the offer -----------------------------------------------------

async function process(message) {
  const state = message.getFlag(MODULE_ID, WILD_FLAG);
  if (state?.state !== "pending") return;

  if (state.mode === "always") {
    await message.setFlag(MODULE_ID, WILD_FLAG, { ...state, state: "offered" });
    await offer(message, state);
    return;
  }

  const token = state.caster?.tokenId ? canvas.scene?.tokens?.get(state.caster.tokenId) : null;
  if (!embedAvailable() || !token) {
    // Nothing to roll it with: the DC is printed and the GM decides, with the button there to use.
    await message.setFlag(MODULE_ID, WILD_FLAG, { ...state, state: "manual" });
    await offer(message, state);
    return;
  }

  const roll = state.kind === "item"
    ? { type: "dice", key: `1d20 + ${Number(state.itemCl) || 0}` }
    : { type: "spellcasting", key: "cl" };
  await message.setFlag(MODULE_ID, WILD_FLAG, { ...state, state: "checking" });
  await game.pf1RollRequests.embed(message, {
    slot: SLOT,
    ...roll,
    dc: state.dc,
    mode: "targeted",
    targetedActors: [{ id: token.id }],
    showDC: true,
    showResults: true,
    controls: false,
    autoRoll: !token.actor?.hasPlayerOwner,
  });
}

function offer(message, state) {
  return offerSurge(message, {
    caster: state.caster,
    tableKey: state.table,
    routing: "caster",
    spell: state.spell,
    mount: `.${BLOCK_CLASS} .ce-wild-magic-buttons`,
    key: OFFER_KEY,
    origin: "wildMagic",
    resolution: state.resolution ?? "addition",
  });
}

// --- 3. GM: the result ---------------------------------------------------------------------

async function settle(message, total) {
  const state = message.getFlag(MODULE_ID, WILD_FLAG);
  if (!state || state.mode !== "check" || !Number.isFinite(total)) return;
  const passed = total >= state.dc;
  await message.setFlag(MODULE_ID, WILD_FLAG, { ...state, state: "rolled", check: { total, passed } });
  if (!passed && !hasOffer(message, OFFER_KEY)) await offer(message, state);
  if (passed) await withdrawOffer(message, OFFER_KEY);
}

// --- the card -------------------------------------------------------------------------------

function el(tag, className, text = null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function renderBlock(message, root) {
  const state = message.getFlag(MODULE_ID, WILD_FLAG);
  if (!state || root.querySelector(`.${BLOCK_CLASS}`)) return;

  const block = el("div", BLOCK_CLASS);
  const head = el("div", "ce-wild-magic-head");
  head.append(el("i", "fa-solid fa-hurricane"), document.createTextNode(` ${i18n("Title", { sources: state.sources.join(", ") })}`));
  block.append(head);

  if (state.mode === "always") {
    block.append(el("div", "ce-wild-magic-line", i18n(`Always.${state.resolution ?? "addition"}`)));
  } else {
    block.append(el("div", "ce-wild-magic-line", i18n("Check", { dc: state.dc })));
    const slot = el("div", "ce-wild-magic-slot");
    block.append(slot);
    if (state.check) {
      block.append(el("div", `ce-wild-magic-line ${state.check.passed ? "is-passed" : "is-failed"}`,
        state.check.passed ? i18n("Passed", { total: state.check.total }) : i18n(`Failed.${state.resolution ?? "addition"}`, { total: state.check.total })));
    }
    if (embedAvailable() && game.pf1RollRequests.getEmbed(message, SLOT)) {
      game.pf1RollRequests.renderEmbed(message, { slot: SLOT, into: slot }).catch((err) => {
        console.error(`${MODULE_ID} | could not draw the wild magic check:`, err);
      });
    }
  }
  block.append(el("div", "ce-wild-magic-buttons"));
  (root.querySelector(".chat-card") ?? root.querySelector(".message-content") ?? root).appendChild(block);
}

// --- the region behavior --------------------------------------------------------------------

function registerBehavior() {
  const { StringField, NumberField, BooleanField } = foundry.data.fields;
  CONFIG.RegionBehavior.dataModels[BEHAVIOR_TYPE] = class WildMagicRegionBehaviorType
    extends foundry.data.regionBehaviors.RegionBehaviorType {
    static LOCALIZATION_PREFIXES = ["CRITICAL_EFFECTS.WildMagic.Behavior"];
    static defineSchema() {
      return {
        mode: new StringField({ required: true, initial: "check", choices: {
          check: "CRITICAL_EFFECTS.WildMagic.Behavior.ModeCheck",
          always: "CRITICAL_EFFECTS.WildMagic.Behavior.ModeAlways",
        } }),
        dcBonus: new NumberField({ required: true, integer: true, initial: 0 }),
        items: new BooleanField({ initial: true }),
        resolution: new StringField({ required: true, initial: "addition", choices: {
          addition: "CRITICAL_EFFECTS.Surge.Resolution.addition",
          instead: "CRITICAL_EFFECTS.Surge.Resolution.instead",
        } }),
      };
    }
  };
  CONFIG.RegionBehavior.typeIcons[BEHAVIOR_TYPE] = "fa-solid fa-hurricane";
}

// --- registration ----------------------------------------------------------------------------

/** At init: the behavior type has to exist before scenes load. */
export function registerWildMagicBehavior() {
  registerBehavior();
}

/** Register before card-buttons: the offer mounts inside the block this draws. */
export function registerWildMagic() {
  onAttackCard(async (actionUse, message) => {
    try {
      await onCast(actionUse, message);
    } catch (err) {
      console.error(`${MODULE_ID} | checking for wild magic failed:`, err);
    }
  });

  Hooks.on("updateChatMessage", (message, changed) => {
    if (!game.users.activeGM?.isSelf) return;
    const state = foundry.utils.getProperty(changed, `flags.${MODULE_ID}.${WILD_FLAG}`);
    if (state?.state !== "pending") return;
    process(message).catch((err) => console.error(`${MODULE_ID} | the wild magic check failed:`, err));
  });

  Hooks.on("pf1RollRequests.rollComplete", ({ messageId, slot, result }) => {
    if (slot !== SLOT || !game.users.activeGM?.isSelf) return;
    const message = game.messages.get(messageId);
    if (message) settle(message, result?.total).catch((err) => console.error(`${MODULE_ID} | recording the wild magic check failed:`, err));
  });

  Hooks.on("pf1RollRequests.resultAmended", ({ messageId, slot, result }) => {
    if (slot !== SLOT || !game.users.activeGM?.isSelf) return;
    const message = game.messages.get(messageId);
    if (message) settle(message, result?.total).catch((err) => console.error(`${MODULE_ID} | re-checking the amended wild magic check failed:`, err));
  });

  Hooks.on("renderChatMessageHTML", (message, html) => {
    const root = html instanceof HTMLElement ? html : html?.[0];
    if (!root) return;
    try {
      renderBlock(message, root);
    } catch (err) {
      console.error(`${MODULE_ID} | drawing the wild magic block failed:`, err);
    }
  });
}

export const wildMagicApi = { sourcesFor, callFor, magicKind, BEHAVIOR_TYPE };

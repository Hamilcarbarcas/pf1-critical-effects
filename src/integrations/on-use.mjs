/**
 * pf1-critical-effects – On Use: what a buff's action does once it has been used (DESIGN.md §8.3).
 *
 * Buffs only. Config is per action, stored on the parent item keyed by action id:
 * `flags.pf1-critical-effects.onUse.<actionId>`.
 *
 *   { effect: "healCheck" }
 *   { effect: "save", save: "fort", dc: "10", onSuccess: "", onFailure: "replace",
 *     replaceWith: { uuid, name } }
 *   { effect: "check", skill: "heal", dc: "20", onSuccess: "end", onFailure: "" }
 *
 * `healCheck` is dedicated healing's treatment check and nothing else. `check` is a plain skill
 * check, posted as a roll request so anyone at the table can make it (a healer, usually) and aid
 * it, with the same outcomes as a save.
 *
 * `dc` is a formula against the item's roll data; blank reads the DC the buff was delivered at
 * (astora-mod's delivery stamp). Outcomes: "" nothing, "end" switch this buff off, "replace"
 * switch it off and put `replaceWith` on in its place.
 *
 * Ending a buff stamps `flags.pf1-critical-effects.endedBy` ({ effect, skill?, save?, passed }) in
 * the same write, so whatever reacts to the buff leaving can tell how it left. Weapon Stuck reads
 * it: a Heal check takes the weapon out without the damage a pull deals.
 */

import { MODULE_ID } from "../const.mjs";
import { requestHealCheck } from "./dedicated-healing.mjs";
import { endBuff, offerEnd, registerEndBuffButton } from "./end-buff.mjs";
import { gmRequest } from "./socket.mjs";
import { saveTagRollOptions } from "../common/sheet/save-against.mjs";
import { onUseFinished } from "../common/action/use-finished.mjs";

export const FLAG_KEY = "onUse";

export const SAVES = ["fort", "ref", "will"];

const DEFAULTS = Object.freeze({
  effect: "",
  save: "fort",
  saveTags: [], // Save Against ids, via Roll Requests' save provider
  skill: "heal",
  dc: "",
  onSuccess: "",
  onFailure: "",
  replaceWith: null,
});

/**
 * @param {Item} item
 * @param {string} actionId
 * @returns {typeof DEFAULTS}
 */
export function getConfig(item, actionId) {
  const raw = item?.flags?.[MODULE_ID]?.[FLAG_KEY]?.[actionId] ?? {};
  return { ...DEFAULTS, ...raw };
}

/**
 * Merge a patch into one action's config. Clearing the effect drops the entry entirely.
 *
 * @param {Item} item
 * @param {string} actionId
 * @param {object} patch
 */
export async function setConfig(item, actionId, patch) {
  const path = `flags.${MODULE_ID}.${FLAG_KEY}`;
  const next = { ...getConfig(item, actionId), ...patch };
  if (!next.effect) return item.update({ [`${path}.${actionId}`]: _del });
  return item.update({ [`${path}.${actionId}`]: next });
}

/** A skill's name by its full id ("knowledge.arcana"), from the world's skill compendiums. */
export function skillLabel(id) {
  const skill = pf1.utils.packs.skills?.[id];
  return (skill?.grouping ? skill.fullName : skill?.label) ?? id;
}

/** Stamped DC from astora-mod's buff delivery, when there is one. */
function deliveredDC(item) {
  const info = item.flags?.["astora-mod"]?.sourceInfo ?? item.getRollData?.()?.sourceInfo ?? {};
  const dc = Number(info.saveDC);
  return Number.isFinite(dc) ? dc : null;
}

async function resolveDC(item, formula) {
  const text = String(formula ?? "").trim();
  if (!text) return deliveredDC(item);
  if (/^-?\d+$/.test(text)) return Number(text);
  const roll = await pf1.dice.RollPF.safeRoll(text, item.getRollData());
  return Number.isFinite(roll?.total) ? roll.total : null;
}

const esc = (s) => foundry.utils.escapeHTML(String(s ?? ""));

/**
 * Put the replacement buff on the actor, active, then switch this one off. Created first so a
 * missing replacement never costs the original.
 */
async function replaceBuff(actor, item, ref, endedBy = null) {
  const source = ref?.uuid ? await fromUuid(ref.uuid) : null;
  const name = source?.name ?? ref?.name;
  if (!name) {
    ui.notifications.warn(`${item.name}: no replacement buff configured.`);
    return;
  }

  const confirmed = await foundry.applications.api.DialogV2.confirm({
    window: { title: game.i18n.localize("CRITICAL_EFFECTS.OnUse.ReplaceTitle") },
    content: `<p>${game.i18n.format("CRITICAL_EFFECTS.OnUse.ReplacePrompt", { from: esc(item.name), to: esc(name) })}</p>`,
  });
  if (!confirmed) return;

  const existing = actor.items.find((i) => i.type === "buff" && i.name === name);
  if (existing) {
    if (!existing.isActive) await existing.setActive(true);
  } else if (source?.documentName === "Item") {
    const data = source.pack ? game.items.fromCompendium(source, { clearFolder: true }) : source.toObject();
    delete data._id;
    data.system.active = true;
    await actor.createEmbeddedDocuments("Item", [data]);
  } else {
    ui.notifications.warn(`${item.name}: replacement buff "${name}" could not be found.`);
    return;
  }
  await endBuff(item, endedBy);
}

async function runSave(actor, item, cfg) {
  const dc = await resolveDC(item, cfg.dc);
  if (!Number.isFinite(dc)) {
    ui.notifications.warn(`${item.name}: no save DC set or stamped on this buff – no save rolled.`);
    return;
  }

  // Unowned actors are GM auto-rolls: no dialog.
  const { roll } = (await actor.system.rollSave(cfg.save, {
    dc,
    skipDialog: !actor.hasPlayerOwner,
    ...saveTagRollOptions(cfg.save, cfg.saveTags),
  })) ?? {};
  if (!roll) return;

  const passed = roll.isSuccess ?? roll.total >= dc;
  await applyOutcome(actor, item, cfg, passed, { effect: "save", save: cfg.save, passed });
}

async function applyOutcome(actor, item, cfg, passed, endedBy) {
  const outcome = passed ? cfg.onSuccess : cfg.onFailure;
  if (outcome === "end") {
    const key = passed ? "CRITICAL_EFFECTS.OnUse.EndOnSuccess" : "CRITICAL_EFFECTS.OnUse.EndOnFailure";
    await offerEnd(actor, [item], {
      content: `<p>${game.i18n.format(key, { item: esc(item.name), actor: esc(actor.name) })}</p>`,
      label: game.i18n.format("CRITICAL_EFFECTS.OnUse.EndButton", { item: item.name }),
      endedBy,
    });
  }
  else if (outcome === "replace") await replaceBuff(actor, item, cfg.replaceWith, endedBy);
}

/**
 * A skill check, as a roll request: no actor is named, so whoever is treating the buff's bearer
 * rolls it, and aid is offered. createRequest is GM-gated, so a player routes it through the
 * module's GM query, the same way dedicated healing's treatment check does.
 */
async function runCheck(actor, item, cfg) {
  const dc = await resolveDC(item, cfg.dc);
  if (!Number.isFinite(dc)) {
    ui.notifications.warn(`${item.name}: no check DC set or stamped on this buff – no check rolled.`);
    return;
  }
  const skill = cfg.skill || "heal";
  const label = skillLabel(skill);
  const request = {
    type: "skill",
    key: skill,
    dc,
    mode: "single",
    awaitResult: true,
    includeAid: true,
    flavor: `${label} check for ${item.name} on ${actor.name} (DC ${dc})`,
    showDC: true,
    showResults: false,
  };
  const result = game.user.isGM
    ? await game.pf1RollRequests.createRequest(request)
    : await gmRequest("createRollRequest", request);
  // null = card deleted before anyone rolled; nothing happens either way.
  if (!result) return;
  await applyOutcome(actor, item, cfg, !!result.passed, { effect: "check", skill, passed: !!result.passed });
}

async function onUse(actionUse) {
  const item = actionUse?.item;
  const actor = actionUse?.actor ?? item?.actor;
  const actionId = actionUse?.action?.id;
  if (item?.type !== "buff" || !actor || !actionId) return;

  const cfg = getConfig(item, actionId);
  if (cfg.effect === "healCheck") await requestHealCheck(actor, item);
  else if (cfg.effect === "save") await runSave(actor, item, cfg);
  else if (cfg.effect === "check") await runCheck(actor, item, cfg);
}

/** Drop entries for actions removed from the item. */
function onPreUpdateItem(item, changed) {
  const stored = item.flags?.[MODULE_ID]?.[FLAG_KEY];
  if (!stored) return;
  for (const [id, value] of Object.entries(changed.system?.actions ?? {})) {
    if (!(value instanceof foundry.data.operators.ForcedDeletion) || !(id in stored)) continue;
    foundry.utils.setProperty(changed, `flags.${MODULE_ID}.${FLAG_KEY}.${id}`, _del);
  }
}

export function registerOnUse() {
  registerEndBuffButton();
  onUseFinished(`${MODULE_ID}.on-use`, onUse);
  Hooks.on("preUpdateItem", onPreUpdateItem);
}

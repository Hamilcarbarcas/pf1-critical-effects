/* The wild surge triggers that ride on rolls other modules make (WILD-SURGE.md §4, phase 5).
 *
 *   UMD          a Use Magic Device roll request with a DC, failed by 10 or more: offer a surge on
 *                the request card (Q2: straight to the Wild Surge table).
 *   Item broken  a magic item's hit points reach 0: a GM-only card naming it, with the offer.
 *   Concentration a concentration roll request with a DC, failed: offer the Will save (DC 10 + the
 *                spell's level + the margin). Its request card then offers the surge on a failed
 *                save, or "cast anyway" (the spell AND a surge) on a passed one.
 *
 * All three watch for a DC they can read. PF1's own sheet rolls carry none, so a skill or
 * concentration check rolled from the sheet can't drive anything; one asked for through
 * pf1-roll-requests with a DC can. Every one of them ends in an offer, never a surge (surge-offer.mjs).
 */

import { MODULE_ID } from "../const.mjs";
import { addButtons, registerButtonType, removeButton } from "../chat/card-buttons.mjs";
import { party } from "./surge-flow.mjs";
import { offerSurge } from "./surge-offer.mjs";

const i18n = (key, data) => (data ? game.i18n.format(`CRITICAL_EFFECTS.Triggers.${key}`, data) : game.i18n.localize(`CRITICAL_EFFECTS.Triggers.${key}`));

const WILL_TYPE = "surge-concentration-save";
/** Set on a concentration Will save's request card, for its result to be read back. */
const CONC_FLAG = "surgeConcentration";

const UMD_FAIL_BY = 10;

/** A result's token: on this scene by id, else the actor's first active token. */
function tokenFor(result) {
  const onScene = result?.tokenId ? canvas.scene?.tokens?.get(result.tokenId) : null;
  if (onScene) return onScene;
  const actor = result?.actorId ? game.actors.get(result.actorId) : null;
  return actor?.getActiveTokens?.(false, true)?.[0]?.document ?? null;
}

// --- UMD ---------------------------------------------------------------------------------------

async function onUmd(message, { result, flags, slot }) {
  const dc = Number(flags?.dc);
  const total = result?.total;
  if (!Number.isFinite(dc) || !Number.isFinite(total) || total > dc - UMD_FAIL_BY) return;
  const token = tokenFor(result);
  if (!token) return;
  await offerSurge(message, {
    caster: party(token),
    tableKey: "wildSurge",
    routing: "caster",
    record: false,
    label: i18n("UmdOffer", { name: party(token).name }),
    // The activation failed: whatever the item would have done, it didn't.
    resolution: "instead",
    key: `umd-${slot ?? "card"}-${result.tokenId ?? result.actorId}`,
  });
}

// --- concentration -------------------------------------------------------------------------------

async function onConcentration(message, { result, flags }) {
  const dc = Number(flags?.dc);
  const total = result?.total;
  if (!Number.isFinite(dc) || !Number.isFinite(total) || total >= dc) return;
  const token = tokenFor(result);
  if (!token) return;
  await addButtons(message, [{
    type: WILL_TYPE,
    label: i18n("ConcentrationOffer", { name: party(token).name }),
    icon: "fa-solid fa-hurricane",
    gmOnly: true,
    data: { caster: party(token), margin: dc - total },
  }]);
}

async function askSpellLevel() {
  return foundry.applications.api.DialogV2.prompt({
    window: { title: i18n("ConcentrationTitle") },
    content: `<div class="ce-dialog"><p>${foundry.utils.escapeHTML(i18n("ConcentrationPrompt"))}</p>
      <input type="number" name="sl" min="0" max="9" step="1" value="1" autofocus></div>`,
    ok: { label: i18n("ConcentrationPost"), callback: (_e, button) => Number(button.form.elements.sl.value) },
    rejectClose: false,
  }).catch(() => null);
}

/** GM: post the Will save. Its card carries the context its result needs. */
async function postWillSave(descriptor, { message }) {
  const { caster, margin } = descriptor.data ?? {};
  const token = caster?.tokenId ? canvas.scene?.tokens?.get(caster.tokenId) : null;
  if (!token) {
    ui.notifications.warn(i18n("NoToken", { name: caster?.name ?? "?" }));
    return;
  }
  const sl = await askSpellLevel();
  if (sl == null || !Number.isFinite(sl)) return;

  const request = await game.pf1RollRequests?.createRequest?.({
    type: "save",
    key: "will",
    dc: 10 + sl + (Number(margin) || 0),
    mode: "targeted",
    targetedActors: [{ id: token.id }],
    flavor: i18n("ConcentrationFlavor"),
    autoRoll: !token.actor?.hasPlayerOwner,
  });
  if (!request) return;
  await request.setFlag(MODULE_ID, CONC_FLAG, { caster, spellLevel: sl });
  await removeButton(message, descriptor.id);
}

async function onWillSave(message, { result, flags }) {
  const context = message.getFlag(MODULE_ID, CONC_FLAG);
  if (!context) return;
  const dc = Number(flags?.dc);
  if (!Number.isFinite(dc) || !Number.isFinite(result?.total)) return;
  const failed = result.total < dc;
  await offerSurge(message, {
    caster: context.caster,
    tableKey: "wildSurge",
    routing: "caster",
    spell: { name: null, uuid: null, level: context.spellLevel, cl: null, dc: null },
    record: false,
    // A failed save surges; a passed one may cast anyway, and surges with the spell.
    label: i18n(failed ? "WillFailedOffer" : "WillPassedOffer"),
    // Failed: the spell is lost and surges instead. Passed and pressing through: the spell and a surge.
    resolution: failed ? "instead" : "addition",
    key: "concentration",
  });
}

// --- magic items destroyed ------------------------------------------------------------------------

const isMagic = (item) => Number(item?.system?.cl) > 0 || !!item?.system?.aura?.school;

/* On the updating client: was it still standing? The answer rides the update's options to the GM. */
function preUpdateItem(item, changed, options) {
  const next = foundry.utils.getProperty(changed, "system.hp.value");
  if (next === undefined || !isMagic(item)) return;
  options.ceWasIntact = Number(item.system?.hp?.value) > 0;
}

async function onItemUpdate(item, changed, options) {
  if (!options?.ceWasIntact) return;
  const next = foundry.utils.getProperty(changed, "system.hp.value");
  if (!(Number(next) <= 0)) return;

  const actor = item.actor;
  const token = actor?.getActiveTokens?.(false, true)?.[0]?.document ?? null;
  const holder = token ? party(token) : null;
  const card = await ChatMessage.create({
    content: `<div class="chat-card ce-surge-card"><header class="ce-fumble-card-header"><span>${foundry.utils.escapeHTML(
      i18n("ItemDestroyed", { item: item.name, holder: holder?.name ?? actor?.name ?? "?" }))}</span></header></div>`,
    whisper: ChatMessage.getWhisperRecipients("GM"),
  });
  if (!card) return;
  if (!holder) {
    ui.notifications.warn(i18n("NoToken", { name: actor?.name ?? item.name }));
    return;
  }
  await offerSurge(card, { caster: holder, tableKey: "wildSurge", routing: "caster", record: false, key: "item" });
}

// --- registration -----------------------------------------------------------------------------------

export function registerSurgeTriggers() {
  Hooks.on("pf1RollRequests.rollComplete", (payload) => {
    if (!game.users.activeGM?.isSelf) return;
    const message = game.messages.get(payload?.messageId);
    if (!message) return;
    const { type, key } = payload.flags?.request ?? {};
    const run = (fn, what) => fn(message, payload).catch((err) => console.error(`${MODULE_ID} | ${what} failed:`, err));
    if (type === "skill" && key === "umd") run(onUmd, "the UMD surge check");
    else if (type === "spellcasting" && key === "concentration") run(onConcentration, "the concentration surge check");
    else if (type === "save" && key === "will" && message.getFlag(MODULE_ID, CONC_FLAG)) run(onWillSave, "the concentration Will save");
  });

  registerButtonType(WILL_TYPE, postWillSave);

  Hooks.on("preUpdateItem", preUpdateItem);
  Hooks.on("updateItem", (item, changed, options) => {
    if (!game.users.activeGM?.isSelf) return;
    onItemUpdate(item, changed, options).catch((err) => console.error(`${MODULE_ID} | the broken item surge failed:`, err));
  });
}

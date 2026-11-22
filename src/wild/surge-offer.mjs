/* The offer of a wild surge (WILD-SURGE.md phase 5).
 *
 * Every automatic trigger ends the same way: something happened that the rules say *may* surge (a
 * failed zone check, a UMD check failed by 10, a magic item destroyed, a failed concentration
 * save), and the GM gets a button to roll it. Never the surge itself: the table adjudicates, and a
 * rolled result can still be changed (luck, a ruling, the wrong person rolling) after the card
 * posts. One click starts the same draw the quick action does, with the trigger's caster, table,
 * routing, and spell already filled in.
 */

import { MODULE_ID } from "../const.mjs";
import { addButtons, registerButtonType, removeButton, updateButtons } from "../chat/card-buttons.mjs";
import { startSurgeDraw } from "./surge-flow.mjs";

export const OFFER_TYPE = "surge-offer";

const i18n = (key, data) => (data ? game.i18n.format(`CRITICAL_EFFECTS.Surge.${key}`, data) : game.i18n.localize(`CRITICAL_EFFECTS.Surge.${key}`));

/** A recorded party's token: on this scene by id, else by uuid wherever it is. */
function tokenOf(party) {
  if (!party) return null;
  return (party.tokenId ? canvas.scene?.tokens?.get(party.tokenId) : null) ?? (party.tokenUuid ? fromUuidSync(party.tokenUuid) : null);
}

/**
 * Put a "Roll Wild Surge" button on a card.
 *
 * @param {ChatMessage} message
 * @param {object} opts
 * @param {object} opts.caster          a party (surge-flow `party`): whose d100 it is
 * @param {object|null} [opts.target]
 * @param {string} [opts.tableKey]
 * @param {string} [opts.routing]
 * @param {object|null} [opts.spell]    the triggering spell, when there was one
 * @param {boolean} [opts.record]       record the surge on this card (true) or on a card of its own
 * @param {string|null} [opts.mount]    where the button goes; the card's button area by default
 * @param {string} [opts.label]
 * @param {string} [opts.key]           identifies the offer, so a trigger can withdraw its own
 * @param {string|null} [opts.origin]   what set it off (surge-flow `startSurgeDraw`)
 * @param {string|null} [opts.resolution] "instead" of the spell or in "addition" (surge-flow `startSurgeDraw`)
 */
export async function offerSurge(message, {
  caster, target = null, tableKey = "wildSurge", routing = "caster", spell = null,
  record = true, mount = null, label = null, key = null, origin = null, resolution = null,
} = {}) {
  if (!message || !caster) return;
  await addButtons(message, [{
    type: OFFER_TYPE,
    label: label ?? i18n("Offer"),
    icon: "fa-solid fa-hurricane",
    gmOnly: true,
    ...(mount ? { mount } : {}),
    data: { caster, target, tableKey, routing, spell, record, key, origin, resolution },
  }]);
}

/** Take back an offer nobody has clicked, by the key it was made with. */
export async function withdrawOffer(message, key) {
  if (!message || !key) return;
  await updateButtons(message, (list) => list.filter((d) => !(d.type === OFFER_TYPE && d.data?.key === key)));
}

/** Whether a card still carries an unclicked offer with this key. */
export const hasOffer = (message, key) =>
  (message?.getFlag(MODULE_ID, "cardButtons") ?? []).some((d) => d.type === OFFER_TYPE && d.data?.key === key);

async function takeOffer(descriptor, { message }) {
  const data = descriptor.data ?? {};
  const caster = tokenOf(data.caster);
  if (!caster) {
    ui.notifications.warn(i18n("OfferNoCaster", { name: data.caster?.name ?? "?" }));
    return;
  }
  const request = await startSurgeDraw({
    caster,
    target: tokenOf(data.target),
    tableKey: data.tableKey ?? "wildSurge",
    routing: data.routing ?? "caster",
    spell: data.spell ?? null,
    sourceMessageId: data.record ? message.id : null,
    origin: data.origin ?? null,
    resolution: data.resolution ?? null,
  });
  // Handed off: a second click would post a second surge.
  if (request) await removeButton(message, descriptor.id);
}

export function registerSurgeOffer() {
  registerButtonType(OFFER_TYPE, takeOffer);
}

import { MODULE_ID } from "../const.mjs";
import { addButtons, registerButtonType } from "../chat/card-buttons.mjs";

/* A buff that a roll or a heal would end is ended from a button, never by the roll itself: a hero
 * point, a missed rule or a ruling can still change what happened. */

const TYPE = "end-buffs";

const itemsOf = (descriptor) => (descriptor.uuids ?? []).map((uuid) => fromUuidSync(uuid)).filter((i) => i?.actor);

/** Switch a buff off, recording how. autoDelete then deletes it with the stamp still on it. */
export const endBuff = (item, endedBy = null) =>
  item.update({ "system.active": false, ...(endedBy ? { [`flags.${MODULE_ID}.endedBy`]: endedBy } : {}) });

/**
 * Post a card offering to switch buffs off, for the bearer's owners and the GM.
 *
 * @param {Actor} actor
 * @param {Item[]} items
 * @param {object} options
 * @param {string} options.content
 * @param {string} options.label
 * @param {object} [options.endedBy]  stamped on each buff as it ends
 * @param {object} [options.speaker]
 */
export async function offerEnd(actor, items, { content, label, endedBy = null, speaker }) {
  const message = await ChatMessage.create({ content, speaker: speaker ?? ChatMessage.getSpeaker({ actor }) });
  await addButtons(message, [
    { type: TYPE, label, icon: "fa-solid fa-power-off", ownerOf: actor.uuid, uuids: items.map((i) => i.uuid), endedBy },
  ]);
}

export function registerEndBuffButton() {
  registerButtonType(
    TYPE,
    async (descriptor, { event }) => {
      const button = event?.currentTarget;
      for (const item of itemsOf(descriptor)) if (item.isActive) await endBuff(item, descriptor.endedBy);
      if (button) button.disabled = true;
    },
    // Spent while the buffs are off; one switched back on by hand can be ended again.
    { decorate: (button, descriptor) => { button.disabled = !itemsOf(descriptor).some((i) => i.isActive); } }
  );
}

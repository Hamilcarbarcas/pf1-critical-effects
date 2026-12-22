/* Descriptor-driven buttons on chat cards.
 *
 * Same shape as astora-mod's action-buttons: buttons live in message FLAGS, not in stored HTML,
 * so they survive a reload and render identically for every client. Nothing evaluates a stored
 * string — a descriptor names a registered type and the handler for that type does the work.
 */

import { MODULE_ID } from "../const.mjs";
import { gmRequest } from "../integrations/socket.mjs";
import { cardRoot } from "./card-root.mjs";

const BUTTONS_FLAG = "cardButtons";
const DEFAULT_ICON = "fa-solid fa-burst";

/** type -> handler(descriptor, { message, event }) */
const HANDLERS = new Map();

/* type -> decorate(button, descriptor, { message })
 *
 * Optional, and called at RENDER rather than when the descriptor is stored. A button may need to
 * say something about the world that is only true right now — the crit trigger marks its button
 * when the target is designated immune to critical hits — and a descriptor is a frozen record of
 * the moment the card posted. Deciding at render keeps the answer live for every viewer, and keeps
 * this file from having to know what any of it means. */
const DECORATORS = new Map();

/* message id -> tail of that message's pending flag writes.
 *
 * Both addButtons and removeButton are read-modify-write on one array, and independent features
 * attach to the SAME card from the SAME hook: `pf1.action.finished` invokes its callbacks
 * synchronously without awaiting them, so two features' getFlag reads both complete before either
 * setFlag lands and the later write silently discards the earlier button. Serialising per message
 * makes each mutation read what the previous one wrote. */
const QUEUES = new Map();

function enqueue(message, mutate) {
  const key = message.id;
  const prev = QUEUES.get(key) ?? Promise.resolve();
  // Errors are contained so one failed write can't poison every later write to the same card.
  const next = prev.then(mutate, mutate).catch((err) => {
    console.error(`${MODULE_ID} | card-buttons: updating ${key} failed:`, err);
  });
  QUEUES.set(key, next);
  next.finally(() => {
    if (QUEUES.get(key) === next) QUEUES.delete(key);
  });
  return next;
}

/**
 * @param {string} type
 * @param {Function} handler        what a click does: (descriptor, { message, event })
 * @param {object} [options]
 * @param {Function} [options.decorate]  optional per-render pass over the built element:
 *                                       (button, descriptor, { message }) => void. Synchronous —
 *                                       it runs inside the render hook, so it may only read state
 *                                       that is already in memory.
 */
export function registerButtonType(type, handler, { decorate } = {}) {
  if (HANDLERS.has(type)) console.error(`${MODULE_ID} | card-buttons: type "${type}" re-registered`);
  HANDLERS.set(type, handler);
  if (decorate) DECORATORS.set(type, decorate);
}

/**
 * Attach buttons to a message.
 * @param {ChatMessage} message
 * @param {object[]} descriptors  { id?, type, label, icon?, gmOnly?, ownerOf?, mount?, data? }
 *   `mount` is a CSS selector for the element the button belongs in — see the render hook.
 *   `gmOnly` and `ownerOf` are the audience; see {@link canSee}.
 */
export async function addButtons(message, descriptors) {
  if (!message || !descriptors?.length) return;
  const stamped = descriptors.map((d) => ({ id: d.id ?? foundry.utils.randomID(), ...d }));
  // Read inside the queued turn, so it sees any button another feature just added to this card.
  return enqueue(message, async () => {
    const existing = message.getFlag(MODULE_ID, BUTTONS_FLAG) ?? [];
    await message.setFlag(MODULE_ID, BUTTONS_FLAG, [...existing, ...stamped]);
  });
}

/**
 * Rewrite a message's whole button list, queued like addButtons. `mutate` gets a copy of the
 * current list and returns the new one (or nothing, to leave it as it is). A client that can't
 * write the card asks the GM, which is what lets a player's after-the-fact reroll change the
 * buttons on a card they don't own.
 * @param {ChatMessage} message
 * @param {(descriptors: object[]) => object[]|void} mutate
 */
export async function updateButtons(message, mutate) {
  if (!message) return;
  return enqueue(message, async () => {
    const existing = message.getFlag(MODULE_ID, BUTTONS_FLAG) ?? [];
    const next = mutate(existing.map((d) => foundry.utils.deepClone(d)));
    if (!Array.isArray(next)) return;
    if (message.isOwner) await message.setFlag(MODULE_ID, BUTTONS_FLAG, next);
    else await gmRequest("updateDocument", { uuid: message.uuid, updates: { [`flags.${MODULE_ID}.${BUTTONS_FLAG}`]: next } });
  });
}

export async function removeButton(message, id) {
  if (!message) return;
  return enqueue(message, async () => {
    const existing = message.getFlag(MODULE_ID, BUTTONS_FLAG);
    if (!Array.isArray(existing)) return;
    await message.setFlag(MODULE_ID, BUTTONS_FLAG, existing.filter((d) => d.id !== id));
  });
}

/**
 * Whether this client draws a given button.
 *
 * Two audiences, and a button may name either:
 *
 * - `gmOnly` — the GM, and only the GM. What creating an item on someone else's actor requires.
 * - `ownerOf: <actorId>` — whoever owns that actor, **plus the GM always**. This is how an option
 *   that belongs to a player reaches them without a dialog having to find a live client at one
 *   instant: the button is drawn per viewer, at render, from data already on the card. An absent
 *   owner finds it waiting when they log in; several owners all see it and the first click wins; an
 *   actor with no player owner is a monster, and only the GM was ever going to act for it.
 *
 * The GM is included unconditionally rather than by permission test, because `testUserPermission`
 * answers true for a GM on every document — asking it would make "owner" mean "everyone".
 *
 * @param {object} descriptor
 * @returns {boolean}
 */
export function canSee(descriptor) {
  if (descriptor?.gmOnly && !game.user.isGM) return false;

  const ownerOf = descriptor?.ownerOf;
  if (ownerOf && !game.user.isGM) {
    const actor = game.actors.get(ownerOf) ?? fromUuidSync(ownerOf);
    if (!actor?.testUserPermission?.(game.user, "OWNER")) return false;
  }
  return true;
}

async function dispatch(descriptor, ctx) {
  const handler = HANDLERS.get(descriptor?.type);
  if (!handler) {
    console.error(`${MODULE_ID} | card-buttons: no handler for type "${descriptor?.type}"`);
    ui.notifications.warn(`${MODULE_ID}: nothing registered to handle "${descriptor?.type}".`);
    return;
  }
  try {
    await handler(descriptor, ctx);
  } catch (err) {
    console.error(`${MODULE_ID} | card-buttons: handler "${descriptor.type}" threw:`, err);
    ui.notifications.error(`${MODULE_ID}: that button failed — see the console.`);
    return;
  }
  /* Told to anyone who cares that a button on this card has been used — the fumble flow withdraws
   * its luck reroll then, since what a used button did cannot be rerolled away. */
  Hooks.callAll(BUTTON_USED_HOOK, descriptor, ctx.message);
}

/** Fired after a card button's handler completes: (descriptor, message). */
export const BUTTON_USED_HOOK = "pf1CriticalEffects.cardButtonUsed";

export function registerCardButtons() {
  Hooks.on("renderChatMessageHTML", (message, root) => {
    const flag = message.getFlag(MODULE_ID, BUTTONS_FLAG);
    if (!Array.isArray(flag) || !flag.length) return;

    // A container of our own at the end of the card. PF1's `.card-buttons` is one per attack, and only
    // there when the attack has a save or a template.
    const footer = () => {
      const card = cardRoot(root);
      let box = card.querySelector(":scope > .ce-card-buttons");
      if (!box) {
        box = document.createElement("div");
        box.className = "ce-card-buttons";
        card.append(box);
      }
      return box;
    };

    for (const descriptor of flag) {
      if (!canSee(descriptor)) continue;

      const id = descriptor?.id ?? "";
      if (id && root.querySelector(`.ce-card-btn[data-ce-id="${id}"]`)) continue; // already injected

      /* Where the button goes. A descriptor may name its own container, which is what lets the
       * execution block (§7.6) put an Apply button *inside* the branch it belongs to rather than in
       * PF1's footer — with two branches on a card, "the card's button area" is no longer a place
       * that says which mechanics a click would apply.
       *
       * This is why `registerCardMutation` is registered before `registerCardButtons`
       * (critical-effects.mjs): the block that emits these mounts has to have drawn by the time we
       * look for them. A mount that still isn't there is skipped rather than falling back to the
       * footer — a button whose branch heading failed to render is a button nobody can read. */
      let container;
      if (!descriptor.mount) container = footer();
      else {
        container = root.querySelector(descriptor.mount);
        if (!container) {
          console.error(`${MODULE_ID} | card-buttons: no "${descriptor.mount}" on ${message.id} to mount "${descriptor.label}" in`);
          continue;
        }
      }

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ce-card-btn";
      if (id) btn.dataset.ceId = id;

      // Built from DOM nodes so a label can never inject markup.
      const icon = document.createElement("i");
      icon.className = descriptor.icon || DEFAULT_ICON;
      btn.append(icon, document.createTextNode(` ${descriptor.label || "Resolve"}`));

      btn.addEventListener("click", (event) => dispatch(descriptor, { message, event }));

      /* Decoration is cosmetic by construction, so a decorator that throws costs the marking and
       * nothing else — the button is still appended below, and still works. */
      const decorate = DECORATORS.get(descriptor?.type);
      if (decorate) {
        try {
          decorate(btn, descriptor, { message });
        } catch (err) {
          console.error(`${MODULE_ID} | card-buttons: decorating "${descriptor.type}" failed:`, err);
        }
      }

      container.appendChild(btn);
    }
  });
}

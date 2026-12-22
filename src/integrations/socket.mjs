/* GM requests
 *
 * Generic dispatch for operations that require GM permissions. All callers (GM or player) use
 * `game.criticalEffects.gmRequest(fn, args)`: a GM runs the handler itself, a player asks the
 * active GM through a user query and gets the result back.
 *
 * Deliberately independent of astora-mod's `gmProxy` (DESIGN.md §0). Dedicated healing (§8) and
 * writing a resolution back onto an attack card both need a GM channel, and neither may stop working
 * when astora-mod is absent.
 *
 * Handlers are GENERIC PRIMITIVES ONLY, with no per-feature entry points. A new feature that needs
 * GM privileges composes the primitives below; if it genuinely cannot, that is a signal the
 * primitive set is missing something general, not that it needs its own handler.
 */

import { MODULE_ID } from "../const.mjs";

const QUERY = `${MODULE_ID}.gm`;

const GM_HANDLERS = {
  /** Update any document by uuid. Covers setting flags on a chat card from a player click,
   *  which is the phase-1 need.
   *  args: { uuid, updates }
   *  returns: { ok: boolean } */
  updateDocument: async ({ uuid, updates }) => {
    const doc = await fromUuid(uuid);
    if (!doc) {
      console.error(`${MODULE_ID} | updateDocument: no document at "${uuid}"`);
      return { ok: false };
    }
    await doc.update(updates);
    return { ok: true };
  },

  /** Create a chat message GM-side.
   *  args: { data }
   *  returns: { id } | null */
  createChatMessage: async ({ data }) => {
    const created = await ChatMessage.create(data);
    return created ? { id: created.id } : null;
  },

  /** Create a pf1 roll request on behalf of any client — `createRequest` is GM-gated and
   *  returns undefined for a non-GM caller.
   *  args: createRequest options (see pf1-roll-requests api.md)
   *  returns: with `awaitResult`, the result's plain data, or null; else { messageId } | null, as
   *  the ChatMessage itself is not serialisable. */
  createRollRequest: async (args) => {
    const out = await game.pf1RollRequests?.createRequest(args);
    if (!out) return null;
    return args.awaitResult ? { total: out.total ?? null, passed: !!out.passed } : { messageId: out.id };
  },
};

/**
 * Register a feature-owned GM handler.
 *
 * The primitives above stay generic on purpose. Some operations genuinely cannot be composed from
 * them safely, though — anything that has to validate, mutate and record as ONE transaction, where
 * splitting it into two `updateDocument` calls driven from a player's client would let half of it
 * land. Such a handler lives with its feature rather than in this file, so this one remains a
 * mechanism rather than a catalogue of endpoints.
 */
export function registerHandler(name, handler) {
  if (GM_HANDLERS[name]) {
    console.error(`${MODULE_ID} | gmRequest: handler "${name}" is already registered`);
    return;
  }
  GM_HANDLERS[name] = handler;
}

async function runHandler(fn, args) {
  const handler = GM_HANDLERS[fn];
  if (!handler) {
    console.error(`${MODULE_ID} | gmRequest: unknown handler "${fn}"`);
    return null;
  }
  return (await handler(args)) ?? null;
}

/**
 * Call a GM handler from any client. Null when no GM is connected or the handler failed.
 *
 * No timeout: `createRollRequest` with `awaitResult` waits for a player to roll.
 */
export async function gmRequest(fn, args) {
  if (game.user.isGM) return runHandler(fn, args);

  const gm = game.users.activeGM;
  if (!gm) {
    ui.notifications.warn(`${MODULE_ID}: a GM has to be connected for that.`);
    return null;
  }
  try {
    return await gm.query(QUERY, { fn, args });
  } catch (err) {
    console.error(`${MODULE_ID} | gmRequest: "${fn}" failed:`, err);
    return null;
  }
}

/** At init, so a request made during another client's load finds it. */
export function registerGmQuery() {
  CONFIG.queries[QUERY] = ({ fn, args } = {}) => (game.user.isGM ? runHandler(fn, args) : null);
}

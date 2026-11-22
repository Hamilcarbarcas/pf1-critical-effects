/* Expanding a wild surge draw into the results it produces (WILD-SURGE.md §2.3, §2.4, §3).
 *
 * Pure in the sense of DESIGN.md §2: no `game.*`, no chat, no dialogs. The table lookup and the dice
 * are handed in, so the same code runs from the flow, the console, or a Node test with a seeded
 * roller.
 *
 * A draw is a tree. An entry with a `chain` makes more draws instead of being an effect ("roll
 * twice on the Wild Surge table"), and those may chain again; every leaf is one result. The tree is
 * returned flat, in the order it was drawn, each node naming its parent and depth, because that is
 * the order the card reads in.
 *
 * No depth cap (decided 2026-11-18): the tables' chains average 0.18 and 0.10 further draws per
 * draw, so every expansion ends, and `surges-to-tables` refuses a table that could not.
 *
 * Routing (§3). A Wild Surge table result has a polarity, and who it lands on depends on how it was
 * reached:
 *   - drawn by a chain on a crit or fumble table: that table's routing (SURGE_ROUTING)
 *   - drawn directly: the routing the caller passes (the trigger decides; WILD-SURGE.md §4)
 * Neutral always lands on the caster. Results on the other four tables say in their own text who
 * they affect, so they carry no recipient.
 */

import { SURGE_ROUTING, SURGE_CHAIN_SELF } from "../catalog/schema.mjs";

export const RECIPIENT_CASTER = "caster";
export const RECIPIENT_TARGET = "target";

/**
 * Routings a direct Wild Surge table draw may use:
 *   caster    everything on the caster (concentration, zones, broken items, scroll mishaps, UMD)
 *   fumble    negative on the caster, positive on the target (a dispel's natural 1)
 *   critical  positive on the caster, negative on the target (a dispel's natural 20)
 */
export const DIRECT_ROUTINGS = ["caster", "fumble", "critical"];

/** Who a Wild Surge result with this polarity lands on, under this routing. */
export function recipientFor(polarity, routing) {
  if (!polarity || polarity === "neutral") return RECIPIENT_CASTER;
  if (routing === "fumble") return polarity === "negative" ? RECIPIENT_CASTER : RECIPIENT_TARGET;
  if (routing === "critical") return polarity === "positive" ? RECIPIENT_CASTER : RECIPIENT_TARGET;
  return RECIPIENT_CASTER;
}

/**
 * Expand one draw.
 *
 * @param {object} opts
 * @param {string} opts.tableKey                   the table the first die was rolled on
 * @param {number} opts.total                      the first die (rolled by the player, elsewhere)
 * @param {string} [opts.routing]                  for a draw that starts on the Wild Surge table
 * @param {(table: string, total: number) => object|null} opts.lookup   catalog.drawSurge
 * @param {(key: string) => object|null} opts.pickDef                   catalog.getSurgePick
 * @param {(formula: string) => Promise<{ total: number, roll?: object }>} opts.roll
 *        every further die: chain draws and picks. `roll` is kept for the dice animation.
 * @returns {Promise<{ nodes: object[], rolls: object[] }>}
 */
export async function expandSurge({ tableKey, total, routing = "caster", lookup, pickDef, roll }) {
  const nodes = [];
  const rolls = [];

  const rollOne = async (formula) => {
    const result = await roll(formula);
    if (result?.roll) rolls.push(result.roll);
    return result?.total;
  };

  const visit = async (table, value, depth, parent, routingHere) => {
    const entry = lookup(table, value);
    const node = {
      index: nodes.length,
      parent,
      depth,
      table,
      total: value,
      entryId: entry?.id ?? null,
      name: entry?.name ?? null,
      text: entry?.text ?? null,
      note: entry?.note ?? null,
      polarity: entry?.polarity ?? null,
      chained: !!entry?.chain?.length,
      recipient: null,
      picks: [],
    };
    if (table === "wildSurge" && entry && !node.chained) node.recipient = recipientFor(node.polarity, routingHere);
    nodes.push(node);

    for (const key of entry?.pick ?? []) {
      const def = pickDef(key);
      if (!def) continue;
      const rolled = await rollOne(def.formula);
      const face = def.faces?.find(({ range: [min, max] }) => rolled >= min && rolled <= max);
      node.picks.push({ key, label: def.label, formula: def.formula, total: rolled, text: face?.text ?? null });
    }

    // A chain's draws on the Wild Surge table route by the table the chain sits on.
    const childRouting = SURGE_ROUTING[table] ?? routingHere;
    for (const step of entry?.chain ?? []) {
      const next = step.table === SURGE_CHAIN_SELF ? table : step.table;
      for (let i = 0; i < step.count; i++) {
        await visit(next, await rollOne("1d100"), depth + 1, node.index, childRouting);
      }
    }
  };

  await visit(tableKey, total, 0, null, SURGE_ROUTING[tableKey] ?? routing);
  return { nodes, rolls };
}

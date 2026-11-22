#!/usr/bin/env node
/* surges-to-tables – data/surge-pool.json -> data/surges.json
 *
 * The wild surge counterpart of `fumbles-to-tables` (WILD-SURGE.md §2). Simpler still: the pool
 * already states every entry's range on every table, numbered as the WA article numbers them, so
 * there is no placement to do. This checks the pool and lays the tables out.
 *
 * Checks, each fatal:
 *   - every table covers 1-100 exactly once (a hole is a roll that resolves to nothing, an overlap
 *     a roll that resolves to two things)
 *   - every Wild Surge table entry has a polarity, since the crit and fumble tables route by it
 *   - chains name real tables and picks name real picks
 *   - **no chain can run forever.** A table's chain rows make some number of further draws on the
 *     same table; if the average per draw reached 1 the expansion would never be sure to end
 *     (§2.3). The tables chain into each other too, so a cycle between two tables is refused as
 *     well. The real tables sit at 0.18 and 0.10, and the Wild Surge table never chains.
 *
 * Usage:  node tools/surges-to-tables.mjs [--write]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SURGE_TABLES, SURGE_ROWS, SURGE_POLARITIES, SURGE_CHAIN_SELF, validateSurgeChain, validateSurgePickDef } from "../src/catalog/schema.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const POOL = path.join(ROOT, "data", "surge-pool.json");
const OUT = path.join(ROOT, "data", "surges.json");

const pool = JSON.parse(fs.readFileSync(POOL, "utf8"));
const problems = [];

const picks = pool.picks ?? {};
for (const [key, pick] of Object.entries(picks)) problems.push(...validateSurgePickDef(pick, `pick "${key}"`));

const ids = new Set();
for (const entry of pool.entries) {
  const where = `surge pool "${entry.id ?? "?"}"`;
  if (!entry.id || !entry.name) problems.push(`${where}: missing \`id\` or \`name\``);
  if (ids.has(entry.id)) problems.push(`${where}: duplicate id`);
  ids.add(entry.id);
  if (!entry.tables || !Object.keys(entry.tables).length) problems.push(`${where}: no \`tables\`, so it can never be drawn`);
  for (const [table, r] of Object.entries(entry.tables ?? {})) {
    if (!SURGE_TABLES.includes(table)) problems.push(`${where}: unknown table "${table}"`);
    if (!Array.isArray(r) || r.length !== 2 || !Number.isInteger(r[0]) || !Number.isInteger(r[1]) || r[1] < r[0] || r[0] < 1 || r[1] > SURGE_ROWS) {
      problems.push(`${where}: bad range on "${table}"`);
    }
  }
  if (entry.tables?.wildSurge && !SURGE_POLARITIES.includes(entry.polarity)) problems.push(`${where}: Wild Surge entry needs a polarity`);
  if (entry.polarity != null && !SURGE_POLARITIES.includes(entry.polarity)) problems.push(`${where}: unknown polarity "${entry.polarity}"`);
  problems.push(...validateSurgeChain(entry.chain, where));
  for (const key of entry.pick ?? []) if (!(key in picks)) problems.push(`${where}: unknown pick "${key}"`);
}

/* Lay out the tables and check coverage. */
const tables = {};
for (const table of SURGE_TABLES) {
  const rows = pool.entries
    .filter((e) => Array.isArray(e.tables?.[table]))
    .map((e) => ({ range: [...e.tables[table]], id: e.id }))
    .sort((a, b) => a.range[0] - b.range[0]);
  const hits = new Array(SURGE_ROWS + 1).fill(0);
  for (const { range: [min, max] } of rows) for (let f = min; f <= max; f++) hits[f]++;
  const holes = [];
  const overlaps = [];
  for (let f = 1; f <= SURGE_ROWS; f++) {
    if (!hits[f]) holes.push(f);
    if (hits[f] > 1) overlaps.push(f);
  }
  if (holes.length) problems.push(`table "${table}": nothing on face(s) ${holes.join(", ")}`);
  if (overlaps.length) problems.push(`table "${table}": more than one entry on face(s) ${overlaps.join(", ")}`);
  tables[table] = rows;
}

/* Chains must end. */
const meanSelfDraws = {};
const edges = Object.fromEntries(SURGE_TABLES.map((t) => [t, new Set()]));
for (const entry of pool.entries) {
  for (const [table, [min, max]] of Object.entries(entry.tables ?? {})) {
    for (const step of entry.chain ?? []) {
      if (step.table === SURGE_CHAIN_SELF) {
        meanSelfDraws[table] = (meanSelfDraws[table] ?? 0) + ((max - min + 1) / SURGE_ROWS) * step.count;
      } else if (edges[table]) edges[table].add(step.table);
    }
  }
}
for (const [table, mean] of Object.entries(meanSelfDraws)) {
  if (mean >= 1) problems.push(`table "${table}": chain rows average ${mean.toFixed(2)} further draws, so a chain might never end`);
}
const cycle = (() => {
  const state = {};
  const visit = (t, trail) => {
    if (state[t] === "open") return [...trail, t];
    if (state[t] === "done") return null;
    state[t] = "open";
    for (const next of edges[t] ?? []) {
      const found = visit(next, [...trail, t]);
      if (found) return found;
    }
    state[t] = "done";
    return null;
  };
  for (const t of SURGE_TABLES) {
    const found = visit(t, []);
    if (found) return found;
  }
  return null;
})();
if (cycle) problems.push(`tables chain into each other in a loop: ${cycle.join(" -> ")}`);

const output = {
  version: 1,
  _generated: "GENERATED by tools/surges-to-tables.mjs from data/surge-pool.json, do not hand-edit.",
  _shape:
    `One d${SURGE_ROWS} table per key, numbered as the WA article numbers it. Rows are peers. ` +
    "Entries are shared: one id can appear in several tables. `picks` holds the sub-roll definitions entries name in `pick`.",
  picks,
  entries: pool.entries.map(({ tables: _t, ...e }) => ({ text: null, ...e })).sort((a, b) => a.id.localeCompare(b.id)),
  tables,
};

console.error(`pool    : ${pool.entries.length} entries`);
for (const table of SURGE_TABLES) {
  const mean = meanSelfDraws[table];
  console.error(`  ${table.padEnd(22)} ${tables[table].length} rows${mean ? `, chains average ${mean.toFixed(2)} further draws` : ""}`);
}

if (problems.length) {
  console.error(`\n${problems.length} problem(s), nothing written:`);
  for (const problem of problems) console.error(`  ! ${problem}`);
  process.exit(1);
}

if (process.argv.includes("--write")) {
  fs.writeFileSync(OUT, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.error(`\nwrote ${path.relative(ROOT, OUT)}`);
} else {
  console.error("\n(dry run, pass --write to regenerate data/surges.json)");
}

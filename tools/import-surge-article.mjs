#!/usr/bin/env node
/* import-surge-article – content/wild-surge-article.bbcode -> data/surge-pool.json (ONE-TIME)
 *
 * Builds the first surge pool out of the World Anvil article (WILD-SURGE.md §0, phase 1). Once the
 * pool exists it is THE source and is edited by hand; this tool refuses to overwrite it without
 * --force, because a re-import would throw away every mechanic attached since.
 *
 * What the article doesn't carry is authored here:
 *   - NAMES: a short name per row (the roll result shows it), keyed `<table>:<first face>`.
 *   - polarity for the Wild Surge table, read from content/surge-polarity-draft.md (reviewed
 *     2026-11-18).
 *   - PICKS: the sub-rolls an entry embeds (§2.4), keyed the same way as NAMES.
 * Chains (§2.3) are recognized from the text and must come to exactly 16.
 *
 * Rows whose text is identical in several tables become one entry carrying both ranges.
 *
 * Usage:  node tools/import-surge-article.mjs [--write] [--force]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SURGE_TABLES, SURGE_CHAIN_SELF } from "../src/catalog/schema.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARTICLE = path.join(ROOT, "content", "wild-surge-article.bbcode");
const POLARITY = path.join(ROOT, "content", "surge-polarity-draft.md");
const OUT = path.join(ROOT, "data", "surge-pool.json");

const HEADINGS = {
  "Spell Fumble": "spellFumble",
  "Spell Critical": "spellCritical",
  "Counterspell Fumble": "counterspellFumble",
  "Counterspell Critical": "counterspellCritical",
  "Wild Surge": "wildSurge",
};
const PREFIX = { spellFumble: "sf", spellCritical: "sc", counterspellFumble: "cf", counterspellCritical: "cc", wildSurge: "ws" };

/* `<table>:<first face>` -> name. A shared row is named once, under the first table that lists it. */
const NAMES = {
  "spellFumble:1": "Random Spell", "spellFumble:21": "Wild Surge", "spellFumble:41": "Double Wild Surge",
  "spellFumble:46": "Fumble and Surge", "spellFumble:51": "Spell Rebounds", "spellFumble:56": "Strikes an Ally",
  "spellFumble:61": "Reroll Twice", "spellFumble:66": "Backlash", "spellFumble:71": "Spell Burned Out",
  "spellFumble:76": "Inverted Spell", "spellFumble:78": "Body Swap", "spellFumble:79": "Wall of Force",
  "spellFumble:80": "Hostile Monster", "spellFumble:81": "Displaced Spell", "spellFumble:82": "Cascading Displacement",
  "spellFumble:83": "Reroll Three Times", "spellFumble:84": "Butterfly Swarm", "spellFumble:85": "Private Time Stop",
  "spellFumble:86": "Misdirected Wish", "spellFumble:87": "Rat Form", "spellFumble:88": "Fleeting Revelation",
  "spellFumble:89": "Shared Pain", "spellFumble:90": "Ability Damage", "spellFumble:91": "Total Ability Damage",
  "spellFumble:92": "Hostile Mouse", "spellFumble:93": "Hostile Rhinoceros", "spellFumble:94": "Hostile Elephant",
  "spellFumble:95": "Hostile Hydra", "spellFumble:96": "Ethereal Slip", "spellFumble:97": "Spell Magnet",
  "spellFumble:98": "Spell Lightning Rod", "spellFumble:99": "Self-Dispel", "spellFumble:100": "Unstable Casting",

  "spellCritical:1": "Random Spell", "spellCritical:21": "Wild Surge", "spellCritical:41": "Double Wild Surge",
  "spellCritical:46": "Critical and Surge", "spellCritical:51": "Random Metamagic", "spellCritical:61": "Magic Missile Volley",
  "spellCritical:66": "Irresistible", "spellCritical:70": "Irresistible and Maximized", "spellCritical:72": "Healing Rebound",
  "spellCritical:74": "Fast Healing", "spellCritical:76": "Recovered Slot", "spellCritical:78": "Lightning Arcs",
  "spellCritical:80": "Bestowed Curse", "spellCritical:81": "Baby Form", "spellCritical:82": "Infatuation",
  "spellCritical:83": "Planar Swap", "spellCritical:84": "Loyal Summon", "spellCritical:85": "Minor Item",
  "spellCritical:86": "Medium Item", "spellCritical:87": "Major Item", "spellCritical:88": "Echoing Spell",
  "spellCritical:89": "Critical Streak", "spellCritical:91": "Bonus Spell", "spellCritical:92": "Psychic Feedback",
  "spellCritical:93": "Animal Form", "spellCritical:94": "Animal Mind", "spellCritical:95": "Rat Form",
  "spellCritical:96": "Pain Transfer", "spellCritical:97": "Friendly Mouse", "spellCritical:98": "Friendly Rhinoceros",
  "spellCritical:99": "Friendly Elephant", "spellCritical:100": "Friendly Hydra",

  "counterspellFumble:1": "Wild Surge", "counterspellFumble:26": "Violent Collapse", "counterspellFumble:36": "Double Wild Surge",
  "counterspellFumble:41": "Roll Twice", "counterspellFumble:46": "Spell Duplicated", "counterspellFumble:51": "Staggered",
  "counterspellFumble:56": "Arcane Flash", "counterspellFumble:61": "Energized Caster", "counterspellFumble:69": "Backlash Stun",
  "counterspellFumble:72": "Lost Slot", "counterspellFumble:74": "Fractured Casting", "counterspellFumble:76": "Warded Target",
  "counterspellFumble:78": "Clinging Magic", "counterspellFumble:80": "School Lockout", "counterspellFumble:82": "Brief Instability",
  "counterspellFumble:84": "Shoved", "counterspellFumble:85": "Silenced", "counterspellFumble:86": "Slowed",
  "counterspellFumble:87": "Shaken Focus", "counterspellFumble:88": "Empowered Caster", "counterspellFumble:89": "Spell Immunity",
  "counterspellFumble:90": "Heated Metal", "counterspellFumble:91": "Feedback Loop", "counterspellFumble:92": "Lasting School Lockout",
  "counterspellFumble:96": "Drawn Harm", "counterspellFumble:97": "Drained Blessings", "counterspellFumble:98": "Counter Lost",
  "counterspellFumble:99": "Energy Line", "counterspellFumble:100": "Counter Burst",

  "counterspellCritical:1": "Wild Surge", "counterspellCritical:26": "Stolen Spell", "counterspellCritical:46": "Violent Collapse",
  "counterspellCritical:56": "Double Wild Surge", "counterspellCritical:66": "Captured Spell", "counterspellCritical:71": "Recovered Slot",
  "counterspellCritical:76": "Dispel Target", "counterspellCritical:78": "Shove Target", "counterspellCritical:79": "Spell Learned",
  "counterspellCritical:80": "Fractured Casting", "counterspellCritical:81": "Silence Target", "counterspellCritical:82": "Slow Target",
  "counterspellCritical:83": "Rattled Caster", "counterspellCritical:84": "Empowered", "counterspellCritical:85": "Warded",
  "counterspellCritical:86": "Heated Metal", "counterspellCritical:87": "Clinging Magic", "counterspellCritical:88": "Feedback Loop",
  "counterspellCritical:89": "Dispersed Energy", "counterspellCritical:90": "Unstable Target", "counterspellCritical:91": "Arcane Flash",
  "counterspellCritical:92": "Spell Magnet", "counterspellCritical:93": "Spell Lightning Rod", "counterspellCritical:94": "Stolen Blessings",
  "counterspellCritical:95": "Spell Burst", "counterspellCritical:96": "Hijacked Casting", "counterspellCritical:97": "Echo Counter",
  "counterspellCritical:98": "Stolen Momentum", "counterspellCritical:99": "Free Counter", "counterspellCritical:100": "Shared Vigor",

  ...Object.fromEntries([
    "Shared Vulnerability", "Vulnerability", "Shared Fragility", "Fragility", "Angry Modron",
    "Astral Detour", "Potted Plant", "Bubble Speech", "Burning Touch", "Shouting",
    "Sudden Phobia", "Mass Invisibility", "Mass Improved Invisibility", "Height Change", "Alcohol Immunity",
    "Hair Loss", "Daylight", "Butterflies and Petals", "Random Flight", "Misfortune",
    "Pink Hair", "Clay Tomb", "Iron Fists", "Narrator", "Brief Beast Speech",
    "Beast Speech", "Cursed Touch", "Flatulence", "Foes Healed", "Grass Growth",
    "Shifting Gravity", "Spontaneous Reincarnation", "Foes Gathered", "Allies Polymorphed", "Random Poison",
    "Spells Lost", "Truth Bound", "Lie Bound", "Silenced", "Random Polymorph",
    "Petrified", "Random Swap", "Name Blindness", "Golden Words", "Lycanthropic Frenzy",
    "Wild Magic Zone", "Dead Magic Zone", "Planar Swap", "Withering", "Great Withering",
    "Ghost", "Wild Die", "Wandering Monster", "Heavy Rain", "Skin Color",
    "Lead Touch", "Random Spell", "Damage Immunity", "DR 15", "Truesight",
    "Weakened Spell", "Weakened Spells", "Potent Spell", "Potent Spells", "DR 10",
    "DR 5", "Reincarnation Pact", "Quickened Moment", "Quickened Minute", "Maximized Spell",
    "Fortune", "Exploding Double", "Corpse Talk", "Healing Burst", "Goo Spray",
    "Frozen Time", "Foes Polymorphed", "Potion Rain", "Spell Immunity", "Statue Decoy",
    "Loyal Beast", "Revelation", "Surge of Might", "Stoneskin", "Enlarge Ally",
    "Gem Spray", "Restored Slots", "Lightning Arcs", "Teleport", "Time Freeze",
    "Life Drain", "Golden Touch", "Minor Enchantment", "Medium Enchantment", "Major Enchantment",
    "Shared Immunity", "Blinding Images", "Gravity Well", "Chaotic Energy", "Incorporeal",
  ].map((name, i) => [`wildSurge:${i + 1}`, name])),
};

const range = (min, max, text) => ({ range: [min, max], text });
const PICK_DEFS = {
  damageType: {
    formula: "1d8", label: "Damage type",
    faces: ["Slashing", "Piercing", "Bludgeoning", "Fire", "Cold", "Electricity", "Acid", "Sonic"].map((t, i) => range(i + 1, i + 1, t)),
  },
  heightChange: {
    formula: "1d8", label: "Height",
    faces: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => range(n, n, `${n % 2 ? "Shrink" : "Grow"} ${n} inch${n > 1 ? "es" : ""}`)),
  },
  polymorphForm: {
    formula: "1d10", label: "Form",
    faces: ["Gorilla", "Deer", "Bear", "Mouse", "Fish", "Chicken", "Hawk", "Dire Bear", "Adult Red Dragon", "Stone statue of yourself"]
      .map((t, i) => range(i + 1, i + 1, t)),
  },
  summonLevel: { formula: "1d6 + 3", label: "Summon monster list level" },
  goo: {
    formula: "1d10", label: "Goo",
    faces: [range(1, 2, "Honey"), range(3, 4, "Alchemist's fire"), range(5, 6, "Aboleth mucus"), range(7, 8, "Black pudding"),
      range(9, 9, "Positive energy"), range(10, 10, "Negative energy")],
  },
  hydraHeads: { formula: "1d8 + 4", label: "Hydra heads" },
  hydraType: { formula: "1d4", label: "Hydra type", faces: [range(1, 2, "Normal"), range(3, 3, "Cryohydra"), range(4, 4, "Pyrohydra")] },
  slotLevel: { formula: "1d10", label: "Slot level (or lower)" },
  itemCategory: {
    formula: "1d6", label: "Item",
    faces: ["Weapon", "Armor", "Wand", "Wondrous item", "Ring", "Specific cursed item"].map((t, i) => range(i + 1, i + 1, t)),
  },
  animalForm: {
    formula: "1d10", label: "Animal",
    faces: [range(1, 1, "Gorilla"), range(2, 2, "Deer"), range(3, 3, "Bear"), range(4, 4, "Mouse"), range(5, 5, "Eagle"),
      range(6, 6, "Fish"), range(7, 10, "Chicken")],
  },
};
const PICKS = {
  "wildSurge:1": ["damageType"], "wildSurge:2": ["damageType"], "wildSurge:58": ["damageType"], "wildSurge:96": ["damageType"],
  "wildSurge:14": ["heightChange"], "wildSurge:40": ["polymorphForm"], "wildSurge:53": ["summonLevel"], "wildSurge:75": ["goo"],
  "spellFumble:95": ["hydraHeads", "hydraType"], "spellCritical:100": ["hydraHeads", "hydraType"],
  "spellCritical:76": ["slotLevel"],
  "spellCritical:85": ["itemCategory"], "spellCritical:86": ["itemCategory"], "spellCritical:87": ["itemCategory"],
  "spellCritical:93": ["animalForm"], "spellCritical:94": ["animalForm"],
};

const CHAINS = [
  [/^Roll on the Wild Surge table\b/, [{ table: "wildSurge", count: 1 }]],
  [/^Roll twice on the Wild Surge table\b/i, [{ table: "wildSurge", count: 2 }]],
  [/^Roll again on this table, and once on the Wild Surge table\b/i, [{ table: SURGE_CHAIN_SELF, count: 1 }, { table: "wildSurge", count: 1 }]],
  [/^(?:Re)?roll twice on this table\b/i, [{ table: SURGE_CHAIN_SELF, count: 2 }]],
  [/^(?:Re)?roll three times on this table\b/i, [{ table: SURGE_CHAIN_SELF, count: 3 }]],
];

const POLARITY_TAGS = { "+": "positive", "-": "negative", "0": "neutral" };

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const problems = [];
const article = fs.readFileSync(ARTICLE, "utf8");

/* Polarity: `| n | effect | tag | note |` rows. */
const polarity = new Map();
for (const line of fs.readFileSync(POLARITY, "utf8").split("\n")) {
  const m = line.match(/^\|\s*(\d+)\s*\|[^|]*\|\s*([+0-])\s*\|/);
  if (m) polarity.set(Number(m[1]), POLARITY_TAGS[m[2]]);
}
if (polarity.size !== 100) problems.push(`polarity draft: found ${polarity.size} rows, expected 100`);

const byText = new Map();
const tableRe = /\[h3\]([^[]*?)\[\/h3\]\[\/center\]\s*\[table\]([\s\S]*?)\[\/table\]/g;
const rowRe = /\[center\](\d+)(?:-(\d+))?\[\/center\]\[\/td\]\[td:93\]([\s\S]*?)\[\/td\]/g;
const seenTables = [];

for (const [, heading, body] of article.matchAll(tableRe)) {
  const table = HEADINGS[heading.trim()];
  if (!table) continue;
  seenTables.push(table);
  for (const [, a, b, raw] of body.matchAll(rowRe)) {
    const min = Number(a);
    const max = b ? Number(b) : min;
    const text = raw.trim();
    const key = `${table}:${min}`;
    let entry = byText.get(text);
    if (!entry) {
      const name = NAMES[key];
      if (!name) problems.push(`no name for ${key}`);
      entry = { id: `${PREFIX[table]}-${slug(name ?? key)}`, name, tables: {}, text: `<p>${escapeHtml(text)}</p>`, _key: key };
      const chain = CHAINS.find(([re]) => re.test(text))?.[1];
      if (chain) entry.chain = chain;
      byText.set(text, entry);
    } else if (NAMES[key]) {
      problems.push(`${key} repeats ${entry._key}'s text, so its own name "${NAMES[key]}" is unused`);
    }
    entry.tables[table] = [min, max];
    if (table === "wildSurge") entry.polarity = polarity.get(min) ?? null;
    if (PICKS[key]) entry.pick = PICKS[key];
  }
}

for (const table of SURGE_TABLES) if (!seenTables.includes(table)) problems.push(`table "${table}" not found in the article`);

const entries = [...byText.values()];
const ids = new Set();
for (const entry of entries) {
  if (ids.has(entry.id)) problems.push(`duplicate id "${entry.id}"`);
  ids.add(entry.id);
}
const usedNames = new Set(entries.map((e) => e._key));
for (const key of Object.keys(NAMES)) if (!usedNames.has(key)) problems.push(`NAMES has "${key}", which is no row's first face`);
for (const key of Object.keys(PICKS)) {
  if (!entries.some((e) => Object.entries(e.tables).some(([t, [min]]) => `${t}:${min}` === key))) problems.push(`PICKS has "${key}", which is no row`);
}

const chained = entries.reduce((n, e) => n + (e.chain ? Object.keys(e.tables).length : 0), 0);
if (chained !== 16) problems.push(`recognized ${chained} chain rows, expected 16`);

const pool = {
  version: 1,
  _source: "THE source for wild surge content (WILD-SURGE.md). data/surges.json is generated from this file by tools/surges-to-tables.mjs and must not be hand-edited. First built by tools/import-surge-article.mjs from content/wild-surge-article.bbcode on 2026-11-18.",
  _tags: "`tables` gives an entry's face range on each d100 table it sits on, numbered as the WA article numbers them; a range is [min, max], inclusive. Rows are peers: the die picks which surge, not how bad. `polarity` (positive | negative | neutral, from the point of view of whoever the surge lands on) is required on every Wild Surge table entry, because the crit and fumble tables route their Wild Surge draws by it.",
  _content: "An entry is COMPLETE with `id`, `name`, and its ranges. `text` is its prose (HTML, enriched on the card). `chain` lists the extra draws it makes instead of being an effect: [{ table: self | <table>, count }]. `pick` names sub-rolls from `picks`, rolled when the result lands and shown with it. Mechanics use the fumble channels: `buffs`, `conditions`, `damage`, `save` as { type, dc } with `onFail`.",
  picks: PICK_DEFS,
  entries: entries.map(({ _key, ...e }) => e),
};

const counts = Object.fromEntries(SURGE_TABLES.map((t) => [t, entries.filter((e) => e.tables[t]).length]));
console.error(`entries : ${entries.length} (${entries.filter((e) => Object.keys(e.tables).length > 1).length} shared)`);
for (const t of SURGE_TABLES) console.error(`  ${t.padEnd(22)} ${counts[t]} rows`);
console.error(`chains  : ${chained} rows`);
console.error(`picks   : ${entries.filter((e) => e.pick).length} entries`);

if (problems.length) {
  console.error(`\n${problems.length} problem(s), nothing written:`);
  for (const p of problems) console.error(`  ! ${p}`);
  process.exit(1);
}

if (!process.argv.includes("--write")) {
  console.error("\n(dry run, pass --write to create data/surge-pool.json)");
} else if (fs.existsSync(OUT) && !process.argv.includes("--force")) {
  console.error(`\n${path.relative(ROOT, OUT)} already exists and is the hand-edited source now. Pass --force to overwrite it.`);
  process.exit(1);
} else {
  fs.writeFileSync(OUT, JSON.stringify(pool, null, 2) + "\n", "utf8");
  console.error(`\nwrote ${path.relative(ROOT, OUT)}`);
}

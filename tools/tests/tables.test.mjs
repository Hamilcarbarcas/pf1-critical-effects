/**
 * The shipped tables and the rules that read them: hit location, Critical Power, and what every row names.
 *
 *   node --test tools/tests/tables.test.mjs
 */

import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const ID = "pf1-critical-effects";
const errors = [];
console.error = (...args) => errors.push(args.join(" "));
globalThis.foundry = { utils: { fetchJsonWithTimeout: async (path) => JSON.parse(readFileSync(new URL(path.replace(`modules/${ID}/`, ""), root), "utf8")) } };

const catalog = await import("../../src/catalog/catalog.mjs");
const { computeGrade, explainGrade, explosionStep } = await import("../../src/resolve/power.mjs");
const { locationBands, locationFor, anatomyFor, limbConfigFor } = await import("../../src/resolve/location.mjs");
const { gridCells } = await import("../../src/catalog/schema.mjs");
const loaded = await catalog.loadCatalogs();

test("the shipped catalogs pass their own checks", () => {
  assert.deepEqual(loaded.problems, []);
  assert.deepEqual(errors, []);
});

test("every damage type and body part has 12 rows, and 13 or more adds the save", () => {
  for (const { damageType, anatomy, location } of gridCells()) {
    const where = `${damageType}/${anatomy}/${location}`;
    for (let total = 1; total <= 12; total++) {
      const found = catalog.effectFor(damageType, anatomy, location, total);
      assert.ok(found?.entry, `${where} row ${total}`);
      assert.equal(found.row, total, where);
      assert.equal(found.save, null, where);
    }
    assert.equal(catalog.effectFor(damageType, anatomy, location, 0).entry, null, `${where}: 0 is no effect`);
    assert.equal(catalog.effectFor(damageType, anatomy, location, -3).entry, null, where);
    const deadly = catalog.effectFor(damageType, anatomy, location, 16);
    assert.equal(deadly.entry, catalog.effectFor(damageType, anatomy, location, 12).entry, where);
    assert.deepEqual(deadly.save, { type: "fort", dc: 16 }, where);
  }
});

test("every face of the d20 fumble tables and the d100 surge tables has a result", () => {
  assert.deepEqual(catalog.fumbleTableKeys().sort(), ["bows", "crossbows", "melee", "natural", "thrown", "unarmed"]);
  for (const key of catalog.fumbleTableKeys()) for (let face = 1; face <= 20; face++) assert.ok(catalog.drawFumble(key, face), `${key} ${face}`);
  assert.equal(catalog.surgeTableKeys().length, 5);
  for (const key of catalog.surgeTableKeys()) for (let face = 1; face <= 100; face++) assert.ok(catalog.drawSurge(key, face), `${key} ${face}`);
});

test("every buff a result delivers is in the module's own pack", () => {
  const packed = new Set();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(new URL(`${entry.name}/`, dir));
      else packed.add(/^name: (['"]?)(.*)\1\r?$/m.exec(readFileSync(new URL(entry.name, dir), "utf8"))?.[2].replaceAll("''", "'").toLowerCase());
    }
  };
  walk(new URL("packs-source/effect-buffs/", root));
  const wanted = new Set();
  const read = (value, key) => {
    if (key === "buffs") for (const name of value ?? []) wanted.add(name);
    else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) read(v, k);
  };
  for (const file of ["effects", "fumbles", "surges", "lethal"]) read(JSON.parse(readFileSync(new URL(`data/${file}.json`, root), "utf8")));
  assert.ok(wanted.size > 5, `only ${wanted.size} buffs named`);
  assert.deepEqual([...wanted].filter((name) => !packed.has(name.trim().toLowerCase())), []);
});

test("hit location: the limb band is shared evenly by what the creature has", () => {
  const bands = (anatomy, limbConfig) => locationBands({ anatomy, limbConfig }).map(({ range, label }) => `${range} ${label}`);
  const at = (anatomy, limbConfig, total) => locationFor({ anatomy, limbConfig, total }).slot;
  assert.deepEqual([1, 6, 7, 12, 13, 18, 19, 20].map((n) => at("humanoid", {}, n)), ["leg", "leg", "arm", "arm", "torso", "torso", "head", "head"]);
  for (const [limbs, wide] of [[["leg", "arm", "wing", "tail"], 3], [["leg", "wing", "tail"], 4], [["leg", "tail"], 6], [["leg"], 12]]) {
    const rows = locationBands({ anatomy: "beast", limbConfig: { beastLimbs: limbs } });
    assert.deepEqual(rows.slice(0, -2).map(({ min, max }) => max - min + 1), limbs.map(() => wide), limbs.join());
    assert.deepEqual(rows.slice(-2).map(({ range }) => range), ["13-18", "19-20"]);
  }
  assert.deepEqual(bands("beast", { beastLimbs: [] }), ["1-18 Torso", "19-20 Head"]);
  assert.deepEqual(bands("aberrant", { appendages: ["Tentacle", ""] }), ["1-6 Tentacle", "7-12 Appendage", "13-18 Torso", "19-20 Head"]);
  assert.equal(at("aberrant", { appendages: ["Tentacle"] }, 3), "appendage");
});

test("a creature's own flags win over its type", () => {
  const creature = (types, flags = {}) => ({ getFlag: (_id, key) => flags[key], system: { traits: { creatureTypes: { standard: new Set(types) } } } });
  assert.equal(anatomyFor(creature(["humanoid"])), "humanoid");
  assert.equal(anatomyFor(creature(["animal"])), "beast");
  assert.equal(anatomyFor(creature(["animal"], { anatomy: "aberrant" })), "aberrant");
  assert.deepEqual(limbConfigFor(creature(["animal"], { beastLimbs: ["tail", "leg"] })).beastLimbs, ["leg", "tail"]);
  assert.deepEqual(limbConfigFor(creature(["animal"], { beastLimbs: [] })).beastLimbs, [], "all unticked stays unticked");
});

test("Critical Power: the README's worked example", () => {
  const result = computeGrade({ critMult: 2, weaponClass: "light", attackerSize: 5, targetSize: 4, critImmunity: 2 });
  assert.equal(result.formula, "1d4");
  assert.equal(result.flat, -1);
  const { base, grade, tiers, flats } = explainGrade(result);
  assert.deepEqual([base, grade], ["Solid", "Glancing"]);
  assert.deepEqual(tiers.map(({ text }) => text), ["light weapon −1"]);
  assert.deepEqual(flats.map(({ text }) => text), ["size +1", "crit immunity −2"]);
});

test("Critical Power: past the last grade, each step is +1", () => {
  const top = computeGrade({ critMult: 4, weaponClass: "twoHanded", explosionTiers: 2 });
  assert.deepEqual([top.grade, top.flat], ["devastating", 2]);
});

test("a confirmation explodes only on a threat", () => {
  assert.equal(explosionStep(19, 19).threatened, true);
  assert.equal(explosionStep(18, 19).threatened, false);
});

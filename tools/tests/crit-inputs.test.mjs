/**
 * What a deferred critical is rolled with: the attack's own inputs, from the card.
 *
 *   node tools/tests/crit-inputs.test.mjs
 */

import assert from "node:assert/strict";

const settings = { "pf1-critical-effects.suppressCritDamage": true, "pf1.critConfirm": true };
const hooks = {};
const wraps = {};
globalThis.Hooks = {
  on: (name, fn) => (hooks[name] ??= []).push(fn),
  once: () => {},
  callAll: (name, ...args) => (hooks[name] ?? []).forEach((fn) => fn(...args)),
};
globalThis.libWrapper = { register: (_id, path, fn) => (wraps[path.split(".").at(-1)] = fn) };
globalThis.game = { settings: { get: (m, k) => settings[`${m}.${k}`], register() {} }, i18n: { localize: (k) => k } };
globalThis.ui = { notifications: { warn: (m) => { throw new Error(m); } } };
globalThis.foundry = {
  applications: { api: { ApplicationV2: class {}, DialogV2: class {}, HandlebarsApplicationMixin: (B) => class extends B {} } },
  utils: { deepClone: structuredClone, randomID: () => "x" },
};
globalThis.CONFIG = {};

const { registerPipeline, rollDeferredCritDamage, CRIT_INPUTS, CRIT_INPUTS_FLAG } =
  await import("../../src/integrations/pf1-pipeline.mjs");
registerPipeline();

const calls = [];
const action = {
  id: "act",
  enhancementBonus: 1,
  ability: { critMult: 3 },
  item: { system: {} },
  getRollData: () => ({ cl: 5, size: 4, attributes: { hp: 1 }, item: { size: 4, big: true }, powerAttackBonus: 0 }),
  rollDamage: async (options) => {
    calls.push(options);
    return [{ total: 7, formula: "7", toJSON: () => ({ total: 7 }) }];
  },
};

// The second attack of a full attack, with ammunition, a ticked conditional, and changed roll data.
const shared = {
  conditionals: ["merciful"],
  attacks: [{ ammo: { id: "plain" } }, { ammo: { id: "flaming" } }],
  chatAttacks: [{}],
  overrides: {}, baseline: { enhancement: 2 }, conditionalPartsCommon: { enhancement: [1] },
};
const chatAttack = {
  action,
  shared,
  rollData: {
    ...action.getRollData(), item: { size: 5 }, attributes: { hp: 99 },
    cl: 7, critMult: 3, ablMult: 1.5, attackCount: 1,
    astoraSpellComponentFormula: "8d6", conditionals: { a: { b: 2 } },
    actor: new (class Actor {})(), tags: { list: new Set(["x"]) }, fn: () => {},
  },
};
hooks["pf1CriticalEffects.keepCritInputs"] = [(_attack, kept) => (kept.shared.extra = { mine: true })];

let rolledNow = 0;
await wraps.addDamage.call(chatAttack, () => rolledNow++, {
  critical: true,
  extraParts: ["4[Power Attack]"],
  conditionalParts: { "damage.crit": [["1d6", new Set(["fire"]), false]] },
});
assert.equal(rolledNow, 0, "deferred");

const kept = JSON.parse(JSON.stringify(chatAttack[CRIT_INPUTS]));
assert.deepEqual(kept, structuredClone(chatAttack[CRIT_INPUTS]), "storable as is");
assert.deepEqual(kept.rollData, {
  cl: 7, critMult: 3, ablMult: 1.5, attackCount: 1,
  astoraSpellComponentFormula: "8d6", conditionals: { a: { b: 2 } },
}, "added and changed values only; documents, Sets and functions stay out");

const source = { system: { rolls: { attacks: [{ damage: [{ total: 5 }] }, { damage: [{ total: 5 }] }] } } };
const message = {
  id: "m",
  system: { actor: "Actor.a", item: { id: "i" }, action: { id: "act" } },
  getFlag: (_m, key) => (key === CRIT_INPUTS_FLAG ? { 1: kept } : null),
  toObject: () => structuredClone(source),
  update: async (data) => Object.assign(source.system, { rolls: data["system.rolls"] }),
  get systemRolls() { return source.system.rolls; },
};
globalThis.fromUuidSync = () => ({ items: new Map([["i", { actions: new Map([["act", action]]) }]]) });

const result = await rollDeferredCritDamage(message, { attackIndex: 1 });
assert.equal(calls.length, 2, "x3: two extra rolls");
assert.equal(result.total, 5 + 14);
const [first] = calls;
assert.equal(first.data.cl, 7);
assert.equal(first.data.astoraSpellComponentFormula, "8d6");
assert.equal(first.data.item.size, 5);
assert.equal(first.data.attributes.hp, 1, "PF1's own data is read fresh");
assert.deepEqual(first.shared.conditionals, ["merciful"]);
assert.equal(first.shared.attacks[first.shared.chatAttacks.length].ammo.id, "flaming", "found where the attack's own roll finds it");
assert.deepEqual(first.shared.extra, { mine: true });
assert.equal(first.shared.baseline.enhancement, 3);
assert.deepEqual(first.extraParts, ["4[Power Attack]"]);
assert.deepEqual(first.conditionalParts, { "damage.crit": [["1d6", ["fire"], false]] });

// A card without kept inputs still rolls, with the action's own values.
calls.length = 0;
await rollDeferredCritDamage({ ...message, systemRolls: source.system.rolls, getFlag: () => null }, { attackIndex: 0 });
assert.equal(calls.length, 2);
assert.deepEqual(calls[0].shared.conditionals, []);
assert.equal(calls[0].data.cl, 5);

console.log("crit-inputs: ok");

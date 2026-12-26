// A buff ends from the card's button, not from the roll (src/integrations/end-buff.mjs).
// Run from the module root:  node tests/end-buff.test.mjs
import assert from "node:assert/strict";

const on = {};
globalThis.Hooks = { on: (n, f) => (on[n] ??= []).push(f), once() {}, callAll() {} };
globalThis.foundry = { utils: { deepClone: structuredClone, randomID: () => "id", escapeHTML: (s) => s }, applications: { api: {} } };
globalThis.CONFIG = { queries: {} };
globalThis.HTMLElement = Object; // the v13 line checks for it
globalThis.game = { user: { isGM: true }, actors: { get: () => null } };
globalThis.ui = { notifications: { warn: assert.fail, error: assert.fail } };
let flag;
globalThis.ChatMessage = {
  getSpeaker: () => ({}),
  create: async () => ({ id: "m", getFlag: () => flag, setFlag: async (_s, _k, v) => { flag = v; } }),
};
const { offerEnd, registerEndBuffButton } = await import("../src/integrations/end-buff.mjs");
const { registerCardButtons } = await import("../src/chat/card-buttons.mjs");
registerEndBuffButton();
registerCardButtons();

const item = {
  uuid: "Actor.a.Item.i", isActive: true, actor: { uuid: "Actor.a" }, updates: [],
  update: async (u) => { item.updates.push(u); item.isActive = false; },
};
globalThis.fromUuidSync = (u) => (u === item.uuid ? item : null);
await offerEnd({ uuid: "Actor.a" }, [item], { content: "", label: "End", endedBy: { effect: "save", passed: true } });
assert.equal(item.updates.length, 0, "nothing ends before the click");
assert.equal(flag[0].ownerOf, "Actor.a");

const element = () => ({
  dataset: {}, children: [], handlers: {},
  append(...c) { this.children.push(...c); }, appendChild(c) { this.children.push(c); },
  addEventListener(n, f) { this.handlers[n] = f; }, querySelector() { return null; },
});
globalThis.document = { createElement: element, createTextNode: (t) => t };
const draw = () => {
  const root = element();
  for (const f of on.renderChatMessageHTML) f({ id: "m", getFlag: () => flag }, root);
  const first = root.children[0];
  return first.handlers.click ? first : first.children[0]; // in a row of its own on v14
};
const button = draw();
assert.equal(button.disabled, false);
await button.handlers.click({ currentTarget: button });
await new Promise((r) => setTimeout(r, 5));
assert.equal(item.updates[0]["system.active"], false);
assert.deepEqual(item.updates[0]["flags.pf1-critical-effects.endedBy"], { effect: "save", passed: true });
assert.equal(draw().disabled, true, "spent while the buff is off");
item.isActive = true;
assert.equal(draw().disabled, false, "offered again once it is back on");
console.log("6 passed");

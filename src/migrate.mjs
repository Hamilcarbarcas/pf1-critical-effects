/* Brings data stored by the Foundry v13 version up to date: the skill of an On Use check, which PF1
 * v12 names differently ("hea" is "heal"). Safe to run twice: a new id is not in the table. */

import { MODULE_ID } from "./const.mjs";
import { FLAG_KEY as ON_USE } from "./integrations/on-use.mjs";

const MIGRATED_SETTING = "skillIdsMigrated";

/** PF1 v11 skill id -> v12 full id. */
const SKILL_IDS = {
  acr: "acrobatics", apr: "appraise", art: "artistry", blf: "bluff", clm: "climb", crf: "craft",
  dip: "diplomacy", dev: "disableDevice", dis: "disguise", esc: "escapeArtist", fly: "fly",
  han: "handleAnimal", hea: "heal", int: "intimidate", kar: "knowledge.arcana",
  kdu: "knowledge.dungeoneering", ken: "knowledge.engineering", kge: "knowledge.geography",
  khi: "knowledge.history", klo: "knowledge.local", kna: "knowledge.nature", kno: "knowledge.nobility",
  kpl: "knowledge.planes", kre: "knowledge.religion", lin: "linguistics", lor: "lore", per: "perception",
  prf: "perform", pro: "profession", rid: "ride", sen: "senseMotive", slt: "sleightOfHand",
  spl: "spellcraft", ste: "stealth", sur: "survival", swm: "swim", umd: "useMagicDevice",
};

/** One item's update, or null when nothing on it uses an old id. */
function itemUpdate(item) {
  const update = {};
  for (const [actionId, cfg] of Object.entries(item._source.flags?.[MODULE_ID]?.[ON_USE] ?? {})) {
    const id = Object.hasOwn(SKILL_IDS, cfg?.skill ?? "") ? SKILL_IDS[cfg.skill] : null;
    if (id && id !== cfg.skill) update[`flags.${MODULE_ID}.${ON_USE}.${actionId}.skill`] = id;
  }
  return Object.keys(update).length ? { _id: item.id, ...update } : null;
}

/**
 * Update stored skill ids in the world, and optionally in unlocked compendiums.
 *
 * @param {object} [options]
 * @param {boolean} [options.dryRun=true]  only report what would change
 * @param {boolean} [options.packs=false]  include every unlocked Item and Actor compendium
 * @returns {Promise<object[]>} one row per changed document
 */
export async function migrate({ dryRun = true, packs = false } = {}) {
  if (!game.user.isGM) return [];
  const rows = [];

  const run = async (label, items, commit) => {
    const updates = [...items].map(itemUpdate).filter(Boolean);
    if (!updates.length) return;
    if (!dryRun) await commit(updates);
    rows.push({ document: label, items: updates.length });
  };
  const onActor = (label, actor, items = actor.items) =>
    run(label, items, (updates) => actor.updateEmbeddedDocuments("Item", updates));

  await run("World items", game.items, (updates) => Item.implementation.updateDocuments(updates));
  for (const actor of game.actors) await onActor(`Actor: ${actor.name}`, actor);
  for (const scene of game.scenes) {
    for (const token of scene.tokens) {
      if (token.actorLink || !token.actor) continue;
      // Only the items the token stores itself; the rest are the world actor's.
      const own = new Set((token.delta?._source.items ?? []).map((i) => i._id));
      await onActor(`Token: ${token.name} (${scene.name})`, token.actor, token.actor.items.filter((i) => own.has(i.id)));
    }
  }

  if (packs) {
    for (const pack of game.packs) {
      if (pack.locked || !["Item", "Actor"].includes(pack.documentName)) continue;
      const docs = await pack.getDocuments();
      if (pack.documentName === "Item") {
        await run(`Compendium: ${pack.collection}`, docs, (updates) =>
          Item.implementation.updateDocuments(updates, { pack: pack.collection }));
      } else {
        for (const actor of docs) await onActor(`Compendium: ${pack.collection} / ${actor.name}`, actor);
      }
    }
  }

  if (rows.length) console.table(rows);
  return rows;
}

export function registerMigrationSetting() {
  game.settings.register(MODULE_ID, MIGRATED_SETTING, { scope: "world", config: false, type: Boolean, default: false });
}

/** Migrate this world the first time the active GM loads it, after PF1's own migration. */
export async function migrateWorldOnce() {
  if (!game.users.activeGM?.isSelf || game.settings.get(MODULE_ID, MIGRATED_SETTING)) return;
  if (pf1.migrations.check().need) {
    await new Promise((resolve) => {
      const id = Hooks.on("pf1.migration.finished", ({ scope } = {}) => {
        if (scope !== "world") return;
        Hooks.off("pf1.migration.finished", id);
        resolve();
      });
    });
  }
  const rows = await migrate({ dryRun: false });
  await game.settings.set(MODULE_ID, MIGRATED_SETTING, true);
  if (rows.length) console.log(`${MODULE_ID} | updated skill ids in ${rows.length} documents`);
}

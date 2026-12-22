/**
 * pf1-critical-effects – the On Use section on a buff action's Misc tab (DESIGN.md §8.3).
 */

import { MODULE_ID } from "../const.mjs";
import { SAVES, getConfig, setConfig, skillLabel } from "../integrations/on-use.mjs";
import { makeCollapsible } from "../common/sheet/collapse.mjs";
import { registerSheetSection } from "../common/sheet/inject.mjs";
import { buildSaveAgainstRow } from "../common/sheet/save-against.mjs";

const TEMPLATE = `modules/${MODULE_ID}/src/apps/on-use-section.hbs`;

const L = (key) => game.i18n.localize(`CRITICAL_EFFECTS.OnUse.${key}`);
const saveLabel = (id) => _loc(pf1.config.savingThrows[id]?.label ?? id);

/** Every skill the world's compendiums give a check, by name. Knowledge always names its field. */
function skillChoices(keep) {
  const ids = Object.entries(pf1.utils.packs.skills ?? {})
    .filter(([id, skill]) => id === keep || (!skill.extra && id !== "knowledge"))
    .map(([id]) => id);
  if (!ids.includes(keep)) ids.push(keep);
  return Object.fromEntries(ids.map((id) => [id, skillLabel(id)]).sort((a, b) => a[1].localeCompare(b[1], game.i18n.lang)));
}

function badgeFor(cfg) {
  if (cfg.effect === "healCheck") return L("EffectHealCheck");
  if (cfg.effect === "save") return saveLabel(cfg.save);
  if (cfg.effect === "check") return skillLabel(cfg.skill);
  return null;
}

async function renderSection(app) {
  const cfg = getConfig(app.item, app.action.id);
  const ref = cfg.replaceWith;
  const doc = ref?.uuid ? fromUuidSync(ref.uuid) : null;
  if (cfg.effect === "check") await pf1.utils.packs.generateSkillCache();

  return foundry.applications.handlebars.renderTemplate(TEMPLATE, {
    cfg,
    effects: { "": L("EffectNone"), healCheck: L("EffectHealCheck"), save: L("EffectSave"), check: L("EffectCheck") },
    saves: Object.fromEntries(SAVES.map((id) => [id, saveLabel(id)])),
    skills: cfg.effect === "check" ? skillChoices(cfg.skill) : {},
    outcomes: { "": L("OutcomeNone"), end: L("OutcomeEnd"), replace: L("OutcomeReplace") },
    isHealCheck: cfg.effect === "healCheck",
    isSave: cfg.effect === "save",
    isCheck: cfg.effect === "check",
    hasOutcomes: cfg.effect === "save" || cfg.effect === "check",
    needsReplacement: cfg.onSuccess === "replace" || cfg.onFailure === "replace",
    replaceWith: ref ? { uuid: ref.uuid, name: doc?.name ?? ref.name, img: doc?.img ?? null, missing: !!ref.uuid && !doc } : null,
  });
}

function activateSection(app, section, { editable }) {
  const { item, action } = app;
  const cfg = getConfig(item, action.id);

  wire(item, action.id, section, editable);

  // Save Against under the save picker, when Roll Requests has a save provider.
  if (cfg.effect === "save") {
    const against = buildSaveAgainstRow({
      save: cfg.save,
      tags: cfg.saveTags,
      label: L("SaveAgainst"),
      title: `${L("SaveAgainst")}: ${item.name}`,
      editable,
      onChange: (ids) => setConfig(item, action.id, { saveTags: ids }),
    });
    if (against) section.querySelector('[data-field="save"]')?.closest(".form-group")?.after(against);
  }

  makeCollapsible(app, section, {
    key: "on-use",
    marker: "ce-ou",
    configured: !!cfg.effect,
    badge: badgeFor(cfg),
    niche: true,
  });
}

function wire(item, actionId, section, editable) {
  for (const input of section.querySelectorAll(".ce-ou-input")) {
    input.addEventListener("change", () => {
      const field = input.dataset.field;
      if (!field) return;
      setConfig(item, actionId, { [field]: input.value.trim() });
    });
  }

  section.querySelector(".ce-ou-replace-link")?.addEventListener("click", async (event) => {
    event.preventDefault();
    (await fromUuid(event.currentTarget.dataset.uuid))?.sheet?.render({ force: true });
  });

  if (!editable) return;

  section.querySelector(".ce-ou-clear")?.addEventListener("click", (event) => {
    event.preventDefault();
    setConfig(item, actionId, { replaceWith: null });
  });

  const zone = section.querySelector("[data-ce-ou-drop]");
  zone?.addEventListener("dragover", (event) => event.preventDefault());
  zone?.addEventListener("drop", async (event) => {
    const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
    if (data?.type !== "Item") return;
    event.preventDefault();
    event.stopPropagation();
    const doc = await fromUuid(data.uuid);
    if (doc?.type !== "buff") {
      ui.notifications.warn(L("DropNotBuff"));
      return;
    }
    await setConfig(item, actionId, { replaceWith: { uuid: doc.uuid, name: doc.name } });
  });
}

export function registerOnUseSection() {
  registerSheetSection({
    id: `${MODULE_ID}.on-use`,
    host: "action",
    part: "misc",
    when: (app) => app.item?.type === "buff" && !!app.action?.id,
    render: renderSection,
    activate: activateSection,
  });
}

/**
 * pf1-critical-effects – the Wild Magic section on a buff's Advanced tab (WILD-SURGE.md §4.1).
 *
 * A buff set here is a wild magic source on whoever has it active, read by wild/wild-magic.mjs on
 * every spell they cast: "every spell surges" (mode always), or a caster level check to avoid it.
 */

import { MODULE_ID } from "../const.mjs";
import { SURGE_TABLES } from "../catalog/schema.mjs";
import { makeCollapsible } from "../common/sheet/collapse.mjs";
import { registerSheetSection } from "../common/sheet/inject.mjs";
import { WILD_FLAG } from "../wild/wild-magic.mjs";

const TEMPLATE = `modules/${MODULE_ID}/src/apps/wild-magic-section.hbs`;

const L = (key) => game.i18n.localize(`CRITICAL_EFFECTS.WildMagic.Section.${key}`);

function getConfig(item) {
  const raw = item.getFlag(MODULE_ID, WILD_FLAG) ?? {};
  return {
    mode: raw.mode ?? "",
    dcBonus: Number(raw.dcBonus) || 0,
    table: raw.table || "wildSurge",
    attackOnly: !!raw.attackOnly,
    choose: !!raw.choose,
    resolution: raw.resolution === "instead" ? "instead" : "addition",
  };
}

async function setConfig(item, patch) {
  const next = { ...getConfig(item), ...patch };
  // Off is no flag at all, so a buff that was set and cleared reads exactly like one never set.
  if (!next.mode && !next.choose) return item.unsetFlag(MODULE_ID, WILD_FLAG);
  return item.setFlag(MODULE_ID, WILD_FLAG, next);
}

function readInput(el) {
  if (el.type === "checkbox") return el.checked;
  if (el.type === "number") return parseInt(el.value) || 0;
  return el.value;
}

function renderSection(app) {
  const cfg = getConfig(app.item);
  return foundry.applications.handlebars.renderTemplate(TEMPLATE, {
    cfg,
    active: !!cfg.mode,
    isCheck: cfg.mode === "check",
    modes: { "": L("ModeNone"), check: L("ModeCheck"), always: L("ModeAlways") },
    resolutions: {
      addition: game.i18n.localize("CRITICAL_EFFECTS.Surge.Resolution.addition"),
      instead: game.i18n.localize("CRITICAL_EFFECTS.Surge.Resolution.instead"),
    },
    tables: Object.fromEntries(SURGE_TABLES.map((k) => [k, game.i18n.localize(`CRITICAL_EFFECTS.Surge.Table.${k}`)])),
  });
}

function activateSection(app, section) {
  const { item } = app;
  const cfg = getConfig(item);

  for (const input of section.querySelectorAll(".ce-wm-input")) {
    input.addEventListener("change", () => {
      const field = input.dataset.field;
      if (field) setConfig(item, { [field]: readInput(input) }).catch((err) => console.error(`${MODULE_ID} | wild magic section failed`, err));
    });
  }

  makeCollapsible(app, section, {
    key: "wild-magic",
    header: ".ce-wm-header",
    body: ".ce-wm-body",
    configured: !!cfg.mode || cfg.choose,
    badge: cfg.mode ? (cfg.mode === "always" ? L("ModeAlways") : L("ModeCheck")) : cfg.choose ? L("ChooseBadge") : null,
    niche: true,
  });
}

export function registerWildMagicSection() {
  registerSheetSection({
    id: `${MODULE_ID}.wild-magic`,
    host: "item",
    part: "advanced",
    when: (app) => app.item?.type === "buff",
    render: renderSection,
    activate: activateSection,
  });
}

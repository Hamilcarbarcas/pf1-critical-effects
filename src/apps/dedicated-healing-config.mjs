/**
 * pf1-critical-effects — the Dedicated Healing section on a buff's Advanced tab.
 *
 * Replaces the PF1 dictionary flags this feature used to be configured through (`dhDC`,
 * `dhRequired`, `dhReceived`, `dhCheckSuccess`). Those were fine while the only way to set the
 * numbers was to type them into the Advanced tab's flag table by hand; now that the feature has
 * its own UI, the config lives in this module's own flag and the built-in flags are free again.
 *
 * Buffs only. The cure step deactivates the item (`system.active = false`), which is a buff-only
 * field — an injury modelled as a feat would need a different answer for what "cured" does.
 */

import { MODULE_ID } from "../const.mjs";
import { getConfig, isTreated, setConfig } from "../integrations/dedicated-healing.mjs";
import { homebrewEnabled } from "../settings.mjs";
import { makeCollapsible } from "../common/sheet/collapse.mjs";
import { registerSheetSection } from "../common/sheet/inject.mjs";

const TEMPLATE = `modules/${MODULE_ID}/src/apps/dedicated-healing-section.hbs`;

/**
 * Read a value out of one of the section's inputs.
 *
 * @param {HTMLElement} el
 * @returns {number|boolean}
 */
function readInput(el) {
  if (el.type === "checkbox") return el.checked;
  if (el.type === "text") return el.value.trim();
  return Math.max(0, parseInt(el.value) || 0);
}

const isConfigured = (cfg) => cfg.clearOnHeal || cfg.required > 0;

function renderSection(app) {
  const cfg = getConfig(app.item);
  const configured = isConfigured(cfg);

  // Only an authored DC gates anything, so only then is there a treated mark to show or clear.
  const gated = cfg.dc > 0;

  // A clear-on-heal wound with no DC has no running total and no gate, so the status row would
  // be an empty control. One with a DC still needs its treated mark shown and resettable.
  const showStatus = configured && (cfg.clearOnHeal ? gated : true);

  return foundry.applications.handlebars.renderTemplate(TEMPLATE, {
    ...cfg,
    configured,
    showStatus,
    gated,
    ready: isTreated(cfg),
  });
}

/* Each field writes straight to the flag: the section's inputs have no names, so the sheet's own
 * form never carries them. */
function activateSection(app, el, { editable }) {
  const { item } = app;

  for (const input of el.querySelectorAll(".ce-dh-input")) {
    input.addEventListener("change", async () => {
      const field = input.dataset.field;
      if (!field) return;
      const patch = { [field]: readInput(input) };

      // Turning the feature off clears the runtime state with it, so re-enabling later doesn't
      // resume from a stale total.
      if (field === "required" && !patch.required) {
        patch.received = 0;
        patch.treated = false;
      }
      await setConfig(item, patch);
    });
  }

  if (editable) {
    el.querySelector(".ce-dh-reset")?.addEventListener("click", async (event) => {
      event.preventDefault();
      await setConfig(item, { received: 0, treated: false });
    });
  }

  const cfg = getConfig(item);
  const configured = isConfigured(cfg);
  makeCollapsible(app, el, {
    key: "dedicated-healing",
    header: ".ce-dh-header",
    body: ".ce-dh-body",
    configured,
    badge: !configured
      ? null
      : cfg.clearOnHeal
        ? game.i18n.localize("CRITICAL_EFFECTS.DedicatedHealing.Field.OnHealBadge")
        : `${cfg.received}/${cfg.required}`,
    niche: true,
  });
}

export function registerDedicatedHealingConfig() {
  registerSheetSection({
    id: `${MODULE_ID}.dedicated-healing`,
    host: "item",
    part: "advanced",
    anchor: ".script-calls",
    // With the house rule off, this is where new obligations would be created, so it goes away. An
    // item that is already configured keeps it: the allocation dialog still honours its numbers, and
    // a GM turning the rule off mid-campaign has to be able to see and reset what is outstanding.
    when: (app) => app.item?.type === "buff" && (homebrewEnabled() || isConfigured(getConfig(app.item))),
    render: renderSection,
    activate: activateSection,
  });
}

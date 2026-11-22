/* A spell attack's critical (WILD-SURGE.md §4, phase 3).
 *
 * The rules: "Spell criticals do not roll critical dice, and rather experience a critical Wild Surge
 * effect, if chosen." The choice is the same one a weapon crit offers (DESIGN.md §7.2's Trigger
 * stage), with Wild Surge in place of Critical Effect: forgo the critical damage for a surge, take
 * the damage, or (the GM allowing) both.
 *
 * Nothing after that choice needs the crit dialog. Its Location, Power and Result stages pick an
 * effect from the weapon tables, and a surge has none of them, so the choice is a plain prompt and
 * each answer goes straight to the code that already does it: the deferred critical damage
 * (pf1-pipeline.mjs, §9) and the surge draw (surge-flow.mjs). The weapon resolution stays one click
 * away for the odd spell that should use it.
 */

import { MODULE_ID } from "../const.mjs";
import { rollDeferredCritDamage, suppressionEnabled } from "../integrations/pf1-pipeline.mjs";
import { spellContext, startSurgeDraw } from "./surge-flow.mjs";

const i18n = (key) => game.i18n.localize(`CRITICAL_EFFECTS.Surge.SpellCrit.${key}`);

/** The spell crit's button: label and icon, shared by the action-time trigger and §7.8's late offer. */
export const spellCritButton = () => ({ label: i18n("Button"), icon: "fa-solid fa-hurricane" });

async function promptChoice() {
  const esc = foundry.utils.escapeHTML;
  return foundry.applications.api.DialogV2.wait({
    window: { title: i18n("Title") },
    content: `<div class="ce-dialog"><p>${esc(i18n("Prompt"))}</p></div>`,
    buttons: [
      { action: "surge", label: i18n("Surge"), icon: "fa-solid fa-hurricane", default: true },
      { action: "damage", label: i18n("Damage"), icon: "fa-solid fa-burst" },
      { action: "both", label: i18n("Both") },
      { action: "weapon", label: i18n("Weapon") },
    ],
    rejectClose: false,
  }).catch(() => null);
}

/** The caster's token: the card's speaker on this scene, else any active token of the actor. */
function casterToken(message, actor) {
  const id = message?.speaker?.token;
  const onScene = id ? canvas.scene?.tokens?.get(id) : null;
  return onScene ?? actor?.getActiveTokens(false, true)?.[0] ?? null;
}

/**
 * Resolve a spell attack's critical from its attack card.
 *
 * @param {object} opts
 * @param {ChatMessage} opts.message        the attack card
 * @param {Actor|null} opts.actor           the caster
 * @param {ItemAction|null} [opts.action]   the spell's action, for its level, caster level, and DC
 * @param {TokenDocument|null} opts.target  the recorded target, or the GM's; optional
 * @param {number} [opts.attackIndex]       which attack on the card crit
 * @param {Function} opts.weaponResolution  opens the weapon crit dialog instead
 */
export async function resolveSpellCrit({ message, actor, action = null, target = null, attackIndex = 0, weaponResolution }) {
  const choice = await promptChoice();
  if (!choice) return;
  if (choice === "weapon") return weaponResolution();

  // Damage first, as the crit dialog does: the surge's request waits on a player, the damage doesn't.
  if ((choice === "damage" || choice === "both") && suppressionEnabled()) {
    await rollDeferredCritDamage(message, { attackIndex });
  }
  if (choice === "damage") return;

  const caster = casterToken(message, actor);
  if (!caster) {
    ui.notifications.warn(`${MODULE_ID}: ${i18n("NoCaster")}`);
    return;
  }
  await startSurgeDraw({
    caster,
    target: target && target.id !== caster.id ? target : null,
    tableKey: "spellCritical",
    sourceMessageId: message.id,
    spell: spellContext(action),
    // The hit stands; the surge takes the place of the critical damage, not of the spell (§5.5).
    resolution: "addition",
  });
}

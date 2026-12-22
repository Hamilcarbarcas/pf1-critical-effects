/* pf1-critical-effects — entry point.
 *
 * Wiring and API surface only; the work lives in the layers below (DESIGN.md §2):
 *
 *   chat / flow   UI, buttons, roll requests, card mutation   (GM-side, async)
 *   apps          the crit resolution dialog's template
 *   resolve       pure functions: context -> grade + location   (phase 2)
 *   flow          the resolution, its trigger, and the buttons it leaves behind
 *   catalog       JSON pool: query(...) -> entries
 *   integrations  roll-requests, dedicated healing, PF1 pipeline
 */

import { MODULE_ID } from "./const.mjs";
import * as catalog from "./catalog/catalog.mjs";
import { registerGmQuery, gmRequest } from "./integrations/socket.mjs";
import { registerCardButtons, addButtons, removeButton, registerButtonType } from "./chat/card-buttons.mjs";
import { registerCardMutation } from "./chat/card-mutate.mjs";
import {
  registerFumbleFlow,
  registerFumbleQuickAction,
  promptFumbleDraw,
  inferAttackType,
} from "./flow/fumble-flow.mjs";
import { registerFumbleSpecials } from "./flow/fumble-special.mjs";
import * as power from "./resolve/power.mjs";
import * as location from "./resolve/location.mjs";
import { buildContext, weaponClassFor } from "./resolve/context.mjs";
import { startCritResolution, CritResolution } from "./flow/crit-dialog.mjs";
import { registerExplosion } from "./flow/explosion.mjs";
import * as stages from "./flow/stages.mjs";
import { registerLethal, registerLethalQuickAction, promptLethalDraw, postLethalDraw, offerLethalButton, couldBeLethal } from "./flow/lethal.mjs";
import { registerResolverQuickAction, openResolver } from "./flow/resolver-app.mjs";
import { registerEffectApply, buffDelivery } from "./flow/effect-apply.mjs";
import { registerWeaponStuck, releaseWeapon, blowDamage, pullOut, letGo, strengthCheck, PULL_DC } from "./flow/weapon-stuck.mjs";
import { resolveExecution, attachExecution, hasMechanics } from "./flow/execution.mjs";
import {
  registerDedicatedHealing,
  requestHealCheck,
  registerProvider,
  unregisterProvider,
  getConfig as getDedicatedHealingConfig,
  setConfig as setDedicatedHealingConfig,
} from "./integrations/dedicated-healing.mjs";
import { registerDedicatedHealingConfig } from "./apps/dedicated-healing-config.mjs";
import { registerOnUse } from "./integrations/on-use.mjs";
import { registerOnUseSection } from "./apps/on-use-section.mjs";
import {
  registerHealingBlock,
  wouldBlock,
  refusesMagical,
  refusesNatural,
  classify as classifyHealing,
  FLAGS as HEALING_BLOCK_FLAGS,
  SUPPRESSED_KEY,
  EXEMPT_KEY,
} from "./integrations/healing-block.mjs";
import { registerPipeline, registerPipelineSettings, suppressionEnabled, rollDeferredCritDamage } from "./integrations/pf1-pipeline.mjs";
import { registerHomebrewSetting, homebrewEnabled, registerBuffLookupSetting } from "./settings.mjs";
import { registerCritTrigger } from "./flow/crit-trigger.mjs";
import { offerAttackButton, withdrawAttackButton } from "./flow/attack-offer.mjs";
import { registerConfirmSettings, registerConfirmDeferral, rollConfirmation, deferConfirmation, deferralEnabled } from "./flow/confirm-deferral.mjs";
import { registerSurgeCard } from "./wild/surge-card.mjs";
import { registerSurgeFlow, registerSurgeQuickAction, promptSurgeDraw, recordSurge, startSurgeDraw, isSpellItem } from "./wild/surge-flow.mjs";
import { expandSurge, recipientFor } from "./wild/surge-chain.mjs";
import { registerWildMagic, registerWildMagicBehavior, wildMagicApi } from "./wild/wild-magic.mjs";
import { registerWildMagicSection } from "./apps/wild-magic-section.mjs";
import { registerSurgeOffer } from "./wild/surge-offer.mjs";
import { registerSurgeTriggers } from "./wild/surge-triggers.mjs";
import { migrate, migrateWorldOnce, registerMigrationSetting } from "./migrate.mjs";
import { keepIds } from "./common/migration/keep-ids.mjs";

export { MODULE_ID };

// Our On Use settings name actions by id: PF1 v12 must keep the ids when it converts v11 data.
Hooks.once("init", keepIds);

Hooks.once("init", () => {
  // Settings and the libWrapper registration must both exist before any action is used.
  registerHomebrewSetting();
  registerBuffLookupSetting();
  registerPipelineSettings();
  registerConfirmSettings();
  registerMigrationSetting();
  registerPipeline();
  registerGmQuery();

  // Hooks that must exist before any action is used. The catalog is not loaded yet — every
  // consumer below reaches it lazily, at click time.
  /* Order matters between these two, and only these two. A button descriptor may name the element
   * it belongs in (§7.6) — the Apply button for a save's failed branch belongs inside that branch,
   * not in PF1's footer — and `registerCardButtons` resolves that selector against the rendered
   * card. So the block that emits those mounts has to have drawn first, which means its hook has to
   * be registered first. */
  registerCardMutation();
  registerSurgeCard(); // a result renderer too, so before the buttons
  registerWildMagic(); // draws the block its surge offer mounts in, so before the buttons too
  registerCardButtons();
  registerFumbleFlow();
  registerConfirmDeferral();
  registerFumbleSpecials();
  registerLethal();
  registerEffectApply();
  registerWeaponStuck();
  /* Before dedicated healing, and that order is load-bearing (§8.2): a heal that suppression
   * refuses must not reach the allocation dialog. The suppression marker on the options makes the
   * precedence hold regardless, but a listener that runs first never has to rely on it. */
  registerHealingBlock();
  registerDedicatedHealing();
  registerDedicatedHealingConfig();
  registerOnUse();
  registerOnUseSection();
  registerCritTrigger();
  registerExplosion();
  registerSurgeFlow();
  registerSurgeOffer();
  registerSurgeTriggers();
  registerWildMagicSection();
  // A region behavior type has to exist before any scene's regions are read.
  registerWildMagicBehavior();

  // Integration surface, published at init rather than with the rest of the API at ready.
  // `game.criticalEffects` does not exist until ready, and ready hooks run in module load
  // order — pf1-bleed-effects sorts ahead of this module and would find nothing to register
  // its Deep Bleed provider against. Same functions, earlier.
  const mod = game.modules.get(MODULE_ID);
  mod.api ??= {};
  mod.api.dedicatedHealing = {
    requestHealCheck,
    registerProvider,
    unregisterProvider,
    getConfig: getDedicatedHealingConfig,
    setConfig: setDedicatedHealingConfig,
    // Whether the house rule is switched on for this world. Consumers must check this before
    // creating a *new* obligation — pf1-bleed-effects gates Deep Bleed on it. Registration and
    // allocation stay available regardless, so anything already in progress can still be paid off.
    enabled: homebrewEnabled,
  };

  /* Healing suppression (§8.2). Published at init for the same reason as dedicated healing above:
   * pf1-bleed-effects and astora-mod's rest engine both ask it questions, and both sort ahead of
   * this module. `wouldBlock` is the one every caller wants — it classifies the application and
   * answers in one step, and asking it outright is order-independent in a way that looking for
   * `SUPPRESSED_KEY` on a shared hook is not. */
  mod.api.healingBlock = {
    wouldBlock,
    refusesMagical,
    refusesNatural,
    classify: classifyHealing,
    FLAGS: HEALING_BLOCK_FLAGS,
    SUPPRESSED_KEY,
    // Set on applyDamage options to pass one heal through untouched, overruling every block.
    EXEMPT_KEY,
  };
});

Hooks.once("ready", async () => {
  // loadCatalogs reports its own structural problems; the counts it returns are for callers that
  // want them, not for a banner.
  await catalog.loadCatalogs();

  if (!game.pf1RollRequests) {
    // Declared as a hard requirement, so this means it is installed but inactive.
    ui.notifications.warn(`${MODULE_ID}: pf1-roll-requests is not active — resolutions cannot post their dice.`);
  } else {
    registerResolverQuickAction();
    registerLethalQuickAction();
    registerFumbleQuickAction();
    registerSurgeQuickAction();
  }

  game.criticalEffects = {
    // catalog
    catalog,
    lint: catalog.lint,

    // resolve layer — pure, console-testable, no UI (§5)
    resolve: {
      buildContext,
      weaponClassFor,
      ...power,
      ...location,
    },

    // crit resolution (§7.2) — a GM-only dialog; state is in memory on the instance
    crit: {
      start: startCritResolution,
      Resolution: CritResolution,
      stages,
    },

    /* The mechanical half of an effect (§6): the PF1 conditions an entry inflicts (native, no
     * dependency), its buff (delivered through astora-mod when that module is there to deliver
     * it), its own damage instance, and the Fortitude save that splits the first three into a
     * saved and a failed branch. `resolveExecution` decides all of it; `attachExecution` puts the
     * save and the buttons on a card. */
    effects: { resolveExecution, attachExecution, hasMechanics, buffDelivery },

    /* Weapon Stuck (§8.1). `releaseWeapon` is the console door for "it came out somehow" — the
     * same path the card buttons take, so the removal damage fires from it too. `pullOut`,
     * `letGo`, `strengthCheck` and `PULL_DC` are what the buffs' own action scripts call. */
    weaponStuck: { release: releaseWeapon, blowDamage, pullOut, letGo, strengthCheck, PULL_DC },

    // PF1 pipeline (§9) — deferring critical damage until it is chosen
    pipeline: { suppressionEnabled, rollDeferredCritDamage },

    // deferred confirmations (§9.2) – the card's Roll button, callable by message and attack index
    confirmations: { roll: rollConfirmation, defer: deferConfirmation, enabled: deferralEnabled },

    // dedicated healing (§8), migrated from astora-mod. The injury buffs' `use` script call
    // invokes requestHealCheck through this. Same object as `module.api.dedicatedHealing`,
    // which integrators should prefer — it exists from init.
    dedicatedHealing: game.modules.get(MODULE_ID).api.dedicatedHealing,

    // healing suppression (§8.2) — the noHealing / noMagicalHealing / noNaturalHealing boolean
    // flags. Same object as `module.api.healingBlock`, which integrators should prefer.
    healingBlock: game.modules.get(MODULE_ID).api.healingBlock,

    // standalone manual resolver (§7.5) — the same resolve path, driven by hand
    openResolver,

    // lethal draws (§7.4) — flavour only, mechanically inert
    lethal: {
      prompt: promptLethalDraw,
      post: postLethalDraw,
      draw: catalog.drawLethal,
      forType: catalog.lethalFor,
      offerButton: offerLethalButton,
      couldBeLethal,
    },

    // chat cards
    cards: { addButtons, removeButton, registerButtonType },

    // the crit / fumble button on an attack card whose d20 changed after it posted (§7.8)
    attacks: { offer: offerAttackButton, withdraw: withdrawAttackButton },

    // fumbles
    fumbles: {
      table: catalog.getFumbleTable,
      entry: catalog.getFumbleEntry,
      draw: catalog.drawFumble,
      inferAttackType,
      // What the quick action does: pick a table and post a draw for the selected token (or one
      // passed in), with no attack card behind it.
      prompt: promptFumbleDraw,
    },

    // wild surges (WILD-SURGE.md): the quick action's prompt, recording a draw from a known first
    // total, and the pure chain expander with its routing rule
    surges: {
      table: catalog.getSurgeTable,
      entry: catalog.getSurgeEntry,
      draw: catalog.drawSurge,
      prompt: promptSurgeDraw,
      start: startSurgeDraw,
      // wild magic sources (zones and buffs) and what a cast among them calls for
      wildMagic: wildMagicApi,
      record: recordSurge,
      isSpell: isSpellItem,
      expand: expandSurge,
      recipientFor,
    },

    // GM requests: generic primitives only (§0)
    gmRequest,

    // one-off update of data from the Foundry v13 version; the world runs it by itself, once
    migrate,
  };

  migrateWorldOnce().catch((err) => console.error(`${MODULE_ID} | updating stored skill ids failed:`, err));

  // No startup banner: a healthy load logs nothing. Real faults still surface — the catalog
  // reports structural problems from loadCatalogs(), and `game.criticalEffects.lint()` reports
  // content coverage on demand.
});

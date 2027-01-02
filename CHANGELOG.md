# Changelog

<!--
  Release process: before tagging v<x.y.z>, rename the "Unreleased" heading
  below to "## [<x.y.z>] - <YYYY-MM-DD>". The release workflow extracts the
  section whose heading matches the pushed tag and uses it as the GitHub
  release body. If no matching section exists, the release fails.
-->

## [Unreleased]

**Needs Foundry v14 and PF1 v12.2.** The first time a GM opens the world, skill checks in buff
actions' On Use sections switch to PF1's new skill names; the README has the call for compendiums.

### Changed
- **Telegraphed Moves ends with combat through astora-mod,** no longer through pf1-automatic-triggers. Copies already on actors keep the old setting. Untested in Foundry.

### Changed: nothing ends without a click
- **On Use saves and checks offer to end the buff** with a button on a card, instead of ending it as soon as the roll lands. Untested in Foundry.
- **Clears on Any Healing offers to close the wound** the same way. Untested in Foundry.

### Changed for Foundry v14 and PF1 v12
- **Settings on individual actions survive the update from PF1 v11.** Have this module on the first
  time the world loads on v12.
- **A natural 1's confirmation is PF1's own roll,** with the same bonuses as a critical's. With PF1's
  *Critical Confirmation Rolls* setting off, none is rolled; **Resolve Fumble** still appears.
- **The confirmation's dialog is PF1's new roll dialog,** with one Roll button.
- **Two GMs online no longer both answer a player's request,** and a request made with no GM online
  says so instead of waiting forever.
- **Buttons sit at the end of the attack card,** not in the first attack's box.
- **A magic item destroyed in any way offers its surge,** also when its hit points are changed from
  the item's own sheet.
- **Lethal Blow** opens on the damage type of the attack.
- With pf1-sequential-attacks, a spell cast as several cards is still checked for wild magic once.

### Fixed
- **The four fumble results that deliver a buff have their buffs:** *Strained Shoulder*, *Bruising
  Attack*, *Telegraphed Moves* and *Horrific Facial Scar*. Before, the GM got an error naming the
  missing one.
- **Sapped drains Constitution** instead of dealing its damage to hit points (needs astora-mod).
- **The Healing Allocation dialog has its layout back:** the incoming total stands out, the table lines up, and wounds that can't take healing are dimmed.
- **`game.criticalEffects.lint()` no longer lists other modules' conditions,** or PF1 v12's new Climb, as unknown.
- **Five broken-bone buffs now heal as their text says.** Shattered Leg (DC 15, 30 healing) and
  Shattered Neck (DC 25, 80 healing) were set up with the numbers of the broken versions. The text of
  Shattered Foot (20 healing), Broken Ankle (DC 10, 10 healing), and Broken Knee (DC 10, 15 healing)
  now matches their settings. Buffs already on actors keep their old numbers.
- **Deferred critical damage rolls with what the attack had.** Fired magic ammunition, bonuses that
  depend on the conditionals ticked in the dialog, roll data added during the attack, and abilities
  lent to the weapon for that attack were left out when critical damage was rolled from the card.
  Attacks made before the update still roll without them.

### Added
- **Change a critical's target.** Select a token and click **Use Selected Token** in the first window
  of the critical effect dialog. Untested in Foundry.
- **`pf1CriticalEffects.keepCritInputs`,** a hook for modules whose damage bonuses exist only during
  the attack. See the README.
- **Save Against on On Use saves.** A buff action's On Use saving throw can say what it is against
  (poison, disease, ...), so bonuses against it apply. Needs PF1 Roll Requests and a module that
  provides the categories (astora-mod).
- **Staves from PF1 Magic Equipment cast spells.** A spell cast from one of its staves is a spell
  attack for wild surges, as one from a scroll or wand is; the staff's quarterstaff attack keeps the
  weapon tables.
- **Weapon Stuck can be dealt with from the buffs.** *Weapon Lodged* now has **Pull Weapon Free**
  (a move action, DC 10 Strength) and **Let Go** (a free action), so the attacker can keep trying
  after the card's free attempt. *Weapon Stuck* gains **Remove with Heal** (1 minute, DC 20 Heal,
  as a roll request anyone can roll, with aid), which takes the weapon out without dealing the
  attack's damage again.
- **Weapon Lodged does what its text says.** Attacking with the lodged weapon asks first (**Attack
  Anyway** / **Cancel**). A bull rush, drag or reposition against the victim gets advantage (`2d20kh`
  in the d20 field) and, with astora-mod, doesn't provoke. The rule letting the attacker oppose a
  removal with a Strength check is gone from the text.
- **On Use: Skill Check.** A buff action can post a skill check as a roll request, with the same
  On Success / On Failure outcomes as a save. When an On Use outcome ends a buff, it records how
  (`flags.pf1-critical-effects.endedBy`).
- **Wild surges, by hand.** A new **Wild Surge** quick action draws from the setting's five wild
  surge tables for the selected caster. The caster's player rolls the d100, any follow-up rolls the
  result calls for are rolled when it lands, and the whole surge posts as one card saying who each
  result lands on, with a GM **Swap** button to send one to the other side. Results are prose only
  for now.
- **Surges instead of the spell, or in addition.** Every surge from a spell says which, from the
  trigger (spell crits and fumbles: in addition; a failed concentration save or UMD check: instead),
  the zone or buff's own setting, or the result itself ("the spell does not take effect"). A surge
  instead of the spell marks the spell's card with a banner and dims its rows and buttons; the GM can
  flip it.
- **Wild magic zones and surge triggers.** A **Wild Magic** Scene Region behavior: spells and
  magic item activations inside get a caster level check embedded on their card (or surge on every
  cast), and a failure offers the GM **Roll Wild Surge**; the surge comes in addition to the spell.
  Buffs can do the same for their owner (a **Wild Magic** section on the Advanced tab), and can let
  the caster roll a wild magic surge twice and keep one (Influence Wild Magic). Roll requests also offer a surge on a Use Magic
  Device check failed by 10, and on a failed concentration check (after its Will save); a destroyed
  magic item whispers the GM an offer.
- **Wild surge results that apply.** 22 surge results that are plain damage, conditions, or a save
  now roll their damage and offer **Apply** and the save, aimed at whoever the result lands on (area
  results apply to the selected tokens). Damage by spell level and "DC as the spell" use the
  triggering spell; the Wild Surge quick action has optional spell level, caster level, and DC fields.
- **Spell attacks surge.** A spell attack's fumble and critical now use the wild surge tables.
  **Resolve Fumble** on a spell opens on **Spell (Wild Surge)**, and a spell's critical button,
  now **Spell Critical**, offers **Wild Surge**, **Critical Damage**, or **Both**. The surge goes
  on the attack card. A spell fumble surge can be rerolled with luck, like a weapon fumble.
- **On Use for buff actions.** A new **On Use** section on a buff action's **Misc** tab says what
  the action does after it is used: ask for the buff's Dedicated Healing **Heal Check**, or roll a
  **Saving Throw** (Fortitude, Reflex, or Will; DC from a formula or the DC the buff was delivered
  at) that can end the buff or replace it with another buff on a success or a failure. Replacing
  asks first. Actors nobody plays roll without the save dialog.
- **Roll the confirmation yourself.** New world setting **Defer critical confirmation**, on by
  default: a critical threat or a natural 1 puts a **Roll** button in the attack card's
  confirmation cell for the attacker's owner or the GM, instead of rolling at once. The roll
  dialog follows PF1's *Skip Action Prompts* setting, and Shift-click reverses it. Every
  confirmation bonus from the attack still applies, each explosion opens its own roll prefilled
  with the last one's settings, and the Critical Effect / Resolve Fumble buttons appear once the
  confirmation is on the card. An attack rerolled into a threat or natural 1 (astora-mod's roll
  amendments) gets the same Roll button, through the new `confirmations.defer`. Once rolled, the
  confirmation is drawn the same as the attack roll beside it, Little Helper's style included.
- **See every explosion roll.** Click the **Critical Explosion ×N** bar on an attack card to open a
  list of each re-roll after the first confirmation, threats marked. Cards rolled before this
  update keep the plain bar.
- **Buttons follow a rerolled attack.** `game.criticalEffects.attacks.offer(message, { kind,
  attackIndex })` and `.withdraw(...)` add or take back the Critical Effect / Resolve Fumble button
  on an attack card after it posted, built from the card's stored metadata. astora-mod's roll
  amendments call them when a reroll creates or removes a threat or a natural 1. Button writes go
  through the new queued `cards.updateButtons`, which asks the GM when the caller can't write the
  card.
- **The fumble tables are written.** All six tables — melee, thrown, bows, crossbows, unarmed and
  natural — are full: 34 results, from Prone and Off Balance to Snapped String and Ally Struck.
  Every one is moderate at worst. Lucky Miss takes three faces of every table, so 15% of fumbles
  come to nothing.
- **Fumbles that act on the attack itself.** *Ally Struck* and *Wrong Target* re-attack a random
  eligible creature with the same weapon: a real attack that can crit but not fumble, and spends no
  ammunition. The GM marks who is eligible; melee attacks pre-check whoever is in reach. *Damage
  Self* and *Like Hitting a Wall* roll the attack's damage (or its minimum) onto the result as
  nonlethal damage. *Weapon Takes Damage*, *Weapon Broken* and *Weapon Stuck* act on the weapon
  that fumbled.
- **Spend luck to reroll a fumble.** With astora-mod, the fumbler's player gets a *Spend Luck:
  Reroll* button on the result. The new result replaces the old one and must be kept, and the offer
  goes once anything on the result has been used.
- **Fumble saves name their own type and DC** — *Overcommitted Throw* is a Reflex save at DC 10 —
  and live in their own slot, so a crit and a fumble on the same full attack each keep their save.
- **Fumble buffs can land on the defender**, and with ckl-roll-bonuses a delivered buff's target is
  set for you: *Telegraphed Moves* targets the fumbler, *Bruising Attack* the attack that fumbled.
- **Effects can stop a creature recovering hit points.** A poison, curse or disease carries one of
  three boolean flags on its Advanced tab — `noHealing`, `noMagicalHealing` or `noNaturalHealing` —
  and healing of that kind is turned away rather than absorbed. Nothing needs configuring beyond
  typing the flag, and switching the buff off restores healing immediately.
  - **Magical or natural is PF1's own distinction**, read off the source: spells and potions are
    magical, and a feature is magical if its ability type is spell-like or supernatural, natural if
    extraordinary. So a magic-only block stops a cure spell while leaving a troll's regeneration
    alone, and a natural-only block does the reverse.
  - **Healing whose source cannot be identified is refused**, by any block. A bare
    `applyDamage(-10)` from a macro says nothing about what it is, and a curse should not have
    exceptions because a macro was terse — pass the source item to classify it.
  - **Hit points only.** Nonlethal damage, ability damage and temporary hit points still recover
    normally, including the nonlethal half of a cure spell under the system's Dual Heal setting.
  - **One heal can be let through** with `applyDamage(-10, { ignoreHealingBlock: true })`, without
    switching the effect off.
  - **Blocked healing never becomes dedicated healing.** A wound cannot absorb hit points that were
    never going to arrive, and a "clears on any healing" wound is not closed by a cure spell that
    did nothing.
  - **A hand-typed hit point total is never blocked** — a GM correcting a number is bookkeeping, not
    treatment, and it is the deliberate way to overrule the effect.
  - **Rest is gated by astora-mod**, which asks this module the same question from its own rest
    engine and prints the reason on the rest summary instead of "0 hp".
  - **pf1-bleed-effects agrees with it**: healing no longer stops bleeding when the healing was
    refused, and a time jump's preview leaves refused healing out of the walk, so the hit points and
    the death round it shows are the ones that will actually happen.
- **Creatures can be designated immune to critical hits**, and every surface that opens a
  resolution says so. The designation is entered in **pf1-defense-manager** — a **Critical
  Immunity** entry in an item's Granted Defenses, on an undead's racial traits or a fortification
  enchantment — which also grants the precision-damage immunity that comes with it in the same
  clause. Here it draws a marking in three places: a red edge and a shield on the **Critical
  Effect** button on the attack card, a banner in the resolution dialog naming what grants the
  immunity, and a line under the target dropdown in the standalone resolver. **None of them
  blocks anything.** The button still opens a full resolution, the grade is untouched, and
  overruling a published creature's immunity stays a GM ruling rather than a fight with the UI.
  Distinct from `flags.pf1-critical-effects.critImmunity`, which is still the numeric dial that
  softens a resolution actually under way. With pf1-defense-manager absent, nothing is marked and
  nothing else changes.
- **The catalogue is written.** All **756 rows** of the effect grid are filled — 63 tables, no
  placeholders — from a pool of 211 effects imported from the authoring spreadsheet, plus the full
  47-row 13+ addendum. Every entry carries flavour text; the mechanics render from its channels.
- **13+ results can inherit row 12.** An entry may carry `inherits: "row12"` and a `transform`
  instead of its own mechanics, and resolves at fold-in against whichever wound sits in row 12 of
  the table it lands on. *"As 12, bleed and DC doubled"* is a derivation rather than a description,
  and it derives from something different in each of the eighteen cells one **Mortal Blow** covers.
  The transform vocabulary is six operations: multiply the bleed, multiply the save DC, scale the
  buff's healing threshold with it, add damage, add conditions, replace the buff. `effects.json`
  still ships one fully merged entry per cell, so the runtime chases nothing.
- **Weapon Stuck delivers itself** (§8.1). The eleven wounds that leave the steel in now put the
  whole situation on the table instead of a `note` and a GM's memory. **Weapon Stuck** goes on the
  victim always — −2 to attack, and the wound it pairs with will not close while it is there. Where
  the attack was a melee one, **Tethered** joins it (`entangled`, and linked as a child of Weapon
  Stuck so it leaves with it) and **Weapon Lodged** goes on the attacker. A thrown dagger and a
  crossbow bolt are unheld by construction — the split is read off the action, `mwak` against
  everything else, because a thrown dagger is still a `light` weapon and only the action knows it
  left the hand.
- **The blow is dealt again when the weapon comes out, in the types it was dealt in.** A flaming
  spear that did 7 physical and 3 fire posts 7 physical and 3 fire — PF1 keeps `damage` and
  `critDamage` as separate arrays, so "not including critical damage" needs no filtering, and each
  roll's own types come along. Stored as totals rather than formulas and replayed rather than
  re-rolled: the wound deals *the damage it dealt*. One `deleteItem` hook covers every route — either
  side pulling it free, or a GM removing the buff by hand — and correctly stays silent on the one
  exit that leaves the weapon where it is.
- **Card buttons can be addressed to an actor's owners.** `ownerOf` beside `gmOnly`, filtered per
  viewer at render. Weapon Lodged's free first attempt and its *Let Go* are the first users: an
  option that belongs to a player reaches them without a dialog having to find a live client at one
  instant, and an absent owner finds it waiting at login.
- **`transform.addBuffs`** — a seventh transform operation, and the only additive one for buffs: it
  appends to whatever the 13+ row resolved to and skips a name already there. `transform.buffs`
  replaces, which one mortal row spanning four cells cannot use — the buff underneath differs in
  each, and that difference is the point. *Kebabed* needed to say "and the weapon stays in it" once,
  for arm, leg, tail and wing alike.
- **`setHP`** — "reduced to −1 hit points", resolved against live hit points when it is applied
  rather than rolled in advance, so it lands where the entry says regardless of what else arrived
  first. Damage could not express this: a formula for *current hp + 1* is computed before the
  attack's own damage and misses by exactly that much.
- **`negativeLevels`** — energy drain, through pf1-improved-energy-drain.
- **Ability damage and drain**, through Nevela's Automation Suite's registered damage types. No new
  channel: they are genuine damage types and ride the ordinary `damage` array.
- **`burning`** is usable as a condition. It is not a system condition — pf1-bleed-effects registers
  it — so it lives in `COMPANION_CONDITIONS`, apart from the mirror of PF1's own registry.
- **`node tools/verify.mjs`** runs the runtime validators over the generated files, so a mistake in
  a generator has somewhere to show up.
- **A wound can simply close.** *Clears on Any Healing* on the buff sheet's Dedicated Healing
  section is the mode with no threshold: the buff absorbs nothing and switches itself off the moment
  its bearer's hit points go up. A scald or a bout of dizziness shouldn't soak up a cure spell, but
  shouldn't survive one either, and a `required: 1` threshold was the closest the section could get —
  a dialog asking the healer to type a number to close something that costs nothing to close.
  What counts as healing is pf1-bleed-effects' line exactly: cure spells, potions, channelled
  energy and the Apply Healing button all count; typing into the hit point field does not. Healing
  a *threshold* wound soaked up doesn't either, since it never became hit points. The **Heal check
  DC** still applies when one is authored, so the same checkbox covers *"any healing soothes this"*
  and *"set it first, then healing knits it"*. **Held Open By** still applies too — the steel has to
  come out before the wound will close. An actor carrying only these heals completely normally, with
  no dialog; when one opens for something else they're listed in it, marked *clears on healing* and
  taking no input, so the healer can see what pouring everything into a broken arm will leave behind.
- **A wound can be held open.** *Held Open By* on the buff sheet's Dedicated Healing section names
  another buff on the same actor; while that buff is active this one absorbs no healing at all. It
  is the first step of Weapon Stuck (DESIGN.md §8.1) — a wound with steel still in it does not
  close — and it is deliberately general: the blocker is any named buff, not that feature.
  The allocation dialog already lists blocked wounds greyed and unallocatable, so the behaviour is
  visible rather than a silently missing row. It **fails open**: a blocker that has been renamed,
  deleted or switched off lets the healing through, because a wound left unclosable by a
  bookkeeping slip is worse than one that closes a round early.
- **62 more buffs carry their mechanics.** The bleed and dedicated-healing columns of
  `content/BUFFS.md` are now on the items they describe — `flags.pf1-bleed-effects.bleed` in active
  mode (the buff outlives the bleed's own condition, so dedicated healing is what ends it) and
  `flags.pf1-critical-effects.dedicatedHealing`. Nine of them — the wounds the catalogue delivers
  alongside *Weapon Stuck* — are **held open by** it, so the steel has to come out before the wound
  will take healing. Prose and Changes are still per-buff hand work; this is only the two fields
  that were the same shape every time.
- **22 buffs supply the condition their brief names** — staggered, nauseated, sickened, fatigued,
  exhausted, confused, blind, deaf, paralyzed, unconscious, dazed and flat-footed — in
  `system.conditions`, so they hold for exactly as long as the buff and lift when it clears. This is
  the buff-lifetime half of the pair: an entry's own `conditions` are the ones with a duration of
  their own, and several effects carry both (*Muscle Lock* stuns on the hit and stays staggered
  until healed). *Shattered Eye Socket* is deliberately **not** blinded: its brief says one eye, and
  the catalogue already draws that distinction — a failed save escalates it to *Permanently Blinded
  (One Eye)*, which is a different buff from *Permanently Blinded*.

### Fixed
- **Deferred critical damage counts everything the attack had.** Power Attack, Deadly Aim, the damage
  bonus typed in the attack dialog, and conditional modifiers ticked there were left out.
- **The right multiplier on a full attack.** A ×3 or ×4 weapon could deal ×2 damage when the last
  attack of the full attack wasn't a threat.
- **Secondary natural attacks count as secondary** in a critical's Power roll.
- **A player's treatment checks work.** A Heal check started by a player (dedicated healing, or an On
  Use skill check) was ignored even when it passed.
- **The free attempt to pull a lodged weapon is used up when it fails.** The card button could be
  clicked again until it succeeded.
- **The victim pulling the weapon out clears the attacker's side too.** It used to leave *Weapon
  Lodged* on the attacker. Any removal of *Weapon Stuck* (a pull, a Heal check, or the GM deleting
  it) now clears *Weapon Lodged*. The victim's **Pull Weapon Out** costs a move action, where it
  used to cost nothing, and a failed attempt still costs the action.
- **Letting go unequips the weapon.**
- **Luck works on deferred confirmations.** A Lucky or Unlucky buff now applies to a confirmation
  rolled from the card's Roll button and is used up by it (it used to stay on and do nothing). Each
  roll the button makes fires `pf1CriticalEffects.preRollConfirmation` (listeners may set
  `options.dice`) and `pf1CriticalEffects.rollConfirmation`; a die set by a listener is not carried
  into the explosion prompts.
- **The bone buffs' actions work again.** *Set Bone* asks for the Heal check, and *Use Arm*, *Use
  Foot*, *Use Hand* and *Use Leg* roll the Fortitude save that turns the break into its Shattered
  buff on a failure. Both had been calling compendium macros that were no longer in the pack; they
  are now On Use settings on the actions. The bone buffs also skip the action dialog again
  (astora-mod's Attack Dialog, *Always skip*), and the escalation now finds the **Shattered** buff
  by its link instead of looking for a "Fractured" one that never existed. Bone buffs already on
  an actor keep the dead script calls and gain nothing: re-apply them from the *Critical Effect
  Buffs* pack.
- ***Shattered Neck* and *Shattered Skull* apply their effects when switched on.** Their toggle
  macro still checked for the old "Fractured" names.
- **Rerolling one of two natural 1s no longer takes away the Resolve Fumble button.** The crit and
  fumble buttons now track which attacks they cover and go only when the last one does.
- **The Critical Explosion bar sits under the attack it belongs to**, as intended, instead of
  above the attack's table.
- **Adding or changing an entry in a sheet section no longer jumps the sheet back to the top of
  the tab.** Sections from the shared sheet kit now restore the scroll position once they have
  drawn.

- **A fumble result names its die and table properly.** The header read "melee d12: 7" — a leftover
  from the old d12 tables — and now reads "Melee d20: 7".
- **Critical effects work on the second and later attacks of a sequential full attack.** With
  pf1-sequential-attacks, each attack posts its own card, but the Critical Effect button landed on
  the last card and pointed at the wrong attack. Confirming then failed with "no attack 1 … to store
  critical damage on". Each card now gets its own Critical Effect, Resolve Fumble and Lethal Blow
  buttons and its own explosion count, as soon as it posts, so you can resolve a critical mid-sequence.
  Requires the pf1-sequential-attacks version that fires `pf1SequentialAttacks.postCard`.
- **Injuries with no Heal check DC now absorb dedicated healing straight away.** A threshold wound
  authored with `dc: 0` was treated as *waive the roll, but still require somebody to use the buff*,
  so it sat inert — no allocation dialog, no absorption — until a GM used it by hand. Since every
  injury in the shipped catalogue is authored that way, that was all of them. The Heal check DC is
  now the only thing that gates treatment, in both modes: no DC, no gate. A wound **with** a DC is
  unchanged, and still has to be treated before it will take anything. On the buff sheet the
  *Treated* mark now appears only when a DC is set, and the *Awaiting treatment* status it used to
  show alongside `dc: 0` is gone with the step it described. Inactive buffs, which were incidentally
  kept out of the dialog by their untreated mark, are now skipped outright.
- ***Held Open By* never blocked anything.** `getConfig` rebuilt the config field by field and was
  not extended with `blockedBy`, so the value a GM typed was written to the flag and then dropped on
  every read: nothing was ever marked blocked, and the field re-rendered empty as though it had not
  saved. The stored data was intact throughout — `setFlag` merges — so existing buffs start working
  without being re-configured.
- **A failed save that kills no longer applies anything else.** `onFail` inherits every channel it
  does not name (§6), so *Cleaved Forehead* delivered its buff on the branch where the victim is
  dead — and it was not only buffs: *Bisected* inherited its ability damage and its `setHP`,
  *Consuming Void* its negative levels. Nineteen entries were clearing their conditions for the
  death branch and silently keeping the rest. They now clear all of it. **`Soul Rend` is untouched**
  — death in the *base* branch is a statement, not an oversight, and *Become Undead* is the entry.
- **The validator warns when a death branch inherits.** The rule above only holds while someone
  remembers it, and the entries that inherit row 12 do not read as though they carry anything at all
  — *Carbonized* has no mechanics in the pool and picked up a buff from the row it landed on, which
  is a leak no reading of the pool file would have shown. Caught at fold-in instead.
- **A bleed on the card says how much it bleeds.** The condition row read *Bleed* whether the wound
  was a `1d6` scratch or `2d4` Con with a deep threshold behind it, which is the one condition where
  the name is not the whole of what it does — and the one an entry may carry twice, where two
  identical rows told the GM nothing. It now reads **Bleed** *(3d6)*, *(4d6 deep)*, *(1d4 Con)*.
- **`buff-manifest.mjs` read the healing threshold in only one word order.** It matched `heal N`
  but not `N heal`, so *Broken Toes* and *Dislocated Knee* — whose briefs say *(DC 10, 5 heal)* —
  showed no threshold at all in the DH column and would have shipped unhealable.
- **Applying a configured bleed no longer asks the GM to configure it.** pf1-bleed-effects prompts
  for an amount whenever the bleed condition turns on with nothing stored against it — correct for a
  GM ticking the box on the token HUD, wrong for an entry that already knows it bleeds `4d6`. The
  marker was going on first and the amount a line later, so the prompt fired in the gap. The bleed
  is now registered first and `BleedAPI.apply` raises its own marker, which is also the only order
  that can carry a duration: PF1's `setConditions` drops a condition whose effect already exists
  rather than updating it, so a timed bleed has to be written to the effect directly.

### Changed
- **Thrown attacks pre-select the thrown fumble table exactly.** The pre-selection reads PF1's own
  thrown action type rather than guessing from the weapon group, so a thrown dagger or javelin opens
  on the thrown table and a sling on the bow table.
- **The Power line shows its working.** The readout used to end with *"from solid"* — the grade the
  multiplier bought, and not one word about what moved it off that. It now reads
  **Solid (×2) → Glancing (light weapon −1)**, and where the total carries a flat modifier, a second
  row names every point of it: *size +1, crit immunity −2, GM +1*. Same two rows in the standalone
  resolver, where they double as a check on the dropdowns above them. `power.explainGrade()` builds
  them from a `computeGrade` result and nothing else, so the account cannot drift from the
  arithmetic; **critical immunity is its own input** to `computeGrade` now rather than being
  subtracted from `extraFlat` by the caller, because a target's toughness attributed to the GM's
  modifier box is worse than not naming it. Tier shifts that *cancel* are shown too — a light weapon
  and a confirming threat are two facts about the critical, not none.
- The Power stage's modifier field is labelled **Modifier (total ±n)**. The parenthetical was
  already the whole flat modifier while the box holds only the GM's own, so unlabelled it read as a
  description of the box and disagreed with it.
- **The compound-fracture family delivers the broken bones it always meant.** *Compound Fracture:
  Finger* and *: Hand* each carried a private buff of their own name, while the Foot, Rib and Back
  rows of the same family delivered *Broken Foot / Rib / Back*. A compound fracture of a finger is
  a broken finger that broke the skin, and the skin is the `1d6` bleed the entry already carries —
  the two private buffs were a near-duplicate of a built one. They now deliver **Broken Finger**
  and **Broken Hand**, and the blanks are gone from the pack.
- ***Compound Fracture: Wing* is **Shattered Wing***, joining the Shattered Arm/Hand/Rib/Leg family
  it belongs to rather than a family it shares no buff with. The wing is not a limb that fractures
  through skin; it breaks in several places at once, and the text says so.
- **An effect can deliver more than one buff.** `buff` is now **`buffs`**, an array, for the same
  reason `conditions` always was one: the content genuinely delivers several. Thirteen entries pair
  a wound with *Weapon Stuck* — the steel is still in the victim, which is a second buff with its
  own lifetime, not a footnote on the first — and while the field was singular those thirteen
  carried the second as an adjudication `note`. The catalogue was describing an effect it could not
  perform. The card now draws a header per buff and the Apply button delivers them in order.
  `onFail.buffs` and `transform.buffs` follow. A singular `buff` anywhere is a hard error naming
  its replacement, as `journal` was in v5; no data in the repo used it outside generated files.
- **Death is expressible.** A failed save-or-die now carries the `dead` condition like any other
  outcome, applied by the same Apply button and never on its own. Fifteen entries end in death, and
  a card that resolved the save, drew both branches and then went quiet on the only outcome that
  mattered was stopping one step short. See DESIGN.md §6 — the previous rule was the opposite.
- **Two bleeds on one entry are legal.** A bleed's magnitude never touches its Active Effect —
  pf1-bleed-effects keeps a list of instances and groups them by kind when they tick — so
  *4d6 deep bleed, 2d4 con bleed* is one wound bleeding two ways. Every other condition is still
  one-per-entry, and still reported when doubled.
- **Dedicated-healing thresholds are derived from the dice**: 5 hit points per die of hit-point
  bleed, 10 per die of ability bleed. That is what lets the 13+ doubling scale the formula and the
  threshold together instead of silently undercharging a doubled wound.
- **Fifteen debuffs that were functional copies are one debuff each.** Where two wounds differed
  only in the prose on the buff, they now deliver the same one, and the entries keep their own
  bleed and save to carry the difference in severity: *Pierced Calf* → **Pierced Leg**, *Severed
  Tendons* → **Pierced Knee**, *Nicked Femoral* and *Severed Femoral* → **Cut Femoral**, *Hamstring*
  and *Clipped Foot* → **Injured Foot**, *Sliced Calf* and *Cleaved Ankle* → **Injured Leg**,
  *Severed Quads* → **Debilitated Leg**, *Pinned Arm* → **Pierced Muscle**, *Cut Brachial* and
  *Skewered Arm* → **Cut Deltoids**, *Cleaved Finger* → **Sliced Tendons**, *Cleaved Hand* →
  **Sliced Muscle**. Every one of these is the success branch; the failed branches are untouched,
  so a cleaved hand that fails its save still severs. The retired buffs are gone from the pack.
- ***Punctured Knee* is *Pierced Heel***, delivering **Nicked Achilles**. The wound it described was
  the Achilles wound one rank up, differing only in where the prose put the point, and it keeps its
  own `2d6` deep bleed to sit above the *Nicked Achilles* row rather than duplicate it.
- ***Cleaved Forehead*'s bleed moved onto the buff**, so the `7d6` runs as long as the buff does —
  which is as long as the weapon is in the skull — instead of being a one-shot the entry hung on
  the card beside it. The entry now carries the save and the death branch and nothing else.
- ***Weapon Stuck* is on the eleven wounds that pin a weapon, and no others.** *Cleaved Forehead*
  was authored with it in the spreadsheet and lost it at import — steel lodged in a skull, with
  nothing saying so — and it is back. Going the other way, *Skewering Blow*, *Arm Skewered* and
  *Severed Femoral* carried it and now do not: a weapon that goes all the way through and out the
  far side is not a weapon left in the wound, whatever the import read. The eleven are *Lodging
  Blow*, *Lodged Weapon*, *Pinned Arm*, *Pinned Leg*, *Pinned Tail*, *Pierced Knee*, *Pierced Wing
  Base*, *Punctured Cheekbone*, *Cleaved Forehead*, *Impaled Gut* and *Impaled Stomach*.
- **Every *Kebabed* cell leaves the weapon in.** The 13+ piercing rows are where the spreadsheet put
  *Weapon Stuck* on this family, and now the mechanics agree: all seven cells carry it, rather than
  the two that happened to inherit it from an arm and a leg while the tail and wing — whose sheet
  rows say *weapon stuck* in as many words — silently did not.
- ***Severed Finger* is *Severed Fingers***, following the pack rename. *Cleaved Finger*'s failed
  branch was the only reference and now points at the surviving buff.
- The **Dedicated Healing** section is hidden on buffs that don't use it. Tick it under **Optional Sections** on the Advanced tab to show it (shared sheet kit 1.8.0).

### Added
- **Effects execute on the card.** A resolved critical (or fumble) now shows what it did and offers
  to do it, rather than naming a buff in a button label: the buff as an expandable header in the
  system's own buff colouring with a link to the compendium item, each condition with its icon and
  authored duration, and the Apply button beneath them.
- **Effects can deal damage of their own.** A new `damage` channel on a catalog entry — one or more
  `{ formula, type }` parts, rolled on Confirm against the attacker's roll data, animated with the
  rest of the resolution's dice. It renders as PF1's own damage table, headed *Effect Damage*, with
  the dice breakdown and the full/half apply buttons. It is a separate instance from the weapon's
  critical damage, usually of a different type, and never touches the card's Critical column.
  Applying it goes through PF1's typed damage path, so damage reduction and energy resistance see
  the real types — and Little Helper's untargeted-apply confirmation still fires.
- **Effects can call for a Fortitude save.** `save` on an entry is a DC *multiplier* — 1 or 2 —
  because the DC is always the same thing: the attack's pre-reduction, non-critical damage. A save
  splits the effect into two branches (`onFail`, overriding the base channels one at a time), and
  the card offers an embedded save request plus **both** apply buttons. Neither button is gated on
  what the save rolled, so a luck point or a GM's call on an NPC still decides the outcome; the roll
  is recorded above them. A resolution with no attack behind it prompts for the DC.
- **Delivered buffs are stamped with that DC** as `saveDC`, reachable from the buff's own scripts
  and formulas as `@sourceInfo.saveDC` / `@dFlags.<tag>.saveDC`, so an injury can DC its own
  recovery check against the blow that caused it.

### Changed
- **Rolled condition durations now show their dice.** A condition authored as *deafened 1d4 minutes*
  threw its die silently; it now animates like every other roll this module makes. All of one Apply
  press's durations are rolled first and shown as a single throw, and the conditions land as the
  dice settle — two conditions on one effect are one animation, not two with a condition applied
  between them. A duration written as a plain number produces no roll and no animation.
- **New setting: Look for effect buffs outside this module** (world, **off** by default). An
  effect's buff header is drawn from this module's own *Critical Effect Buffs* pack, and a buff that
  isn't in there is now reported to the GM rather than silently omitted. Turn the setting on to fall
  back to searching every item compendium by name, which is what a GM keeping their own copies
  elsewhere wants. Off by default because a same-named buff from an unrelated module is as likely as
  a copy of yours, and a header describing the wrong buff is worse than a header that fails to
  appear. Affects the card's header only — delivery still follows astora-mod's configured sources.
- **Catalog schema v6** (`effects.json`), **fumbles v4**. Adds `damage`, `save` and `onFail`; every
  v5 entry is a valid v6 entry and nothing needed migrating. A bad row in any of the three is
  reported and dropped rather than costing the entry, as conditions always have been.
- `game.criticalEffects.effects.offerApplyButton` is replaced by `resolveExecution` /
  `attachExecution` / `hasMechanics`. The old call could not express two branches or roll damage.
- The embedded save needs pf1-roll-requests' *embedded requests* API. An older copy is not an error:
  the save renders as a printed DC and everything else on the card works unchanged.

### Fixed
- **The Dedicated Healing section's hint text is legible again.** The *Healing Required* and *Heal
  Check DC* hints (and the section's intro note) inherited a near-white colour on the buff sheet's
  beige Advanced tab. PF1's V1 item sheets style neither `.hint` nor `.notes`, and core's rule for
  them sits in a cascade layer that any unlayered module rule outranks, so the module now sets the
  colour explicitly — the same token the section's progress line already used.

### Changed
- **The effect pool is populated — 196 entries filling all 756 rows of the grid, and all 47 mortal
  cells.** Names, ranks, damage types and slots are settled; prose, conditions and buffs are
  placeholders to be refined entry by entry. Every one of the 63 tables has an effect on every row
  and no table falls back to a placeholder. 492 of the 756 rows are an exact rank match; the rest
  are the drift-fill the generator is built for, concentrated in the tables that are written one
  effect per severity band rather than three — beast **tail** and **wing**, aberrant
  **appendage**, and all 24 energy `general` tables.
- **The mortal (13+) grid is keyed by damage type.** `mortal.byPart` was 13 cells keyed anatomy ×
  location and damage-type agnostic, on the reasoning that "past row 12 a torn-off arm is a
  torn-off arm whether a sword or a mace did it". Writing the content disproved it: a mace, a spear
  and an axe end an arm as **Critical Internal Bleeding**, **Kebabed** and **Vorpal Cut**, and every
  single cell of the draft had three claimants. `byPart` is now `[damageType][anatomy][location]` —
  39 cells instead of 13, all 47 of the grid written. The `byDamageType` half is unchanged and
  still drops anatomy, because burned to ash is burned to ash whichever creature it was.
  - `content/mortal.md`'s body-part table gains a damage type in its first cell —
    `Bludgeoning · Humanoid · Head`. The parser takes it in any punctuation.
- **The effect catalog is now self-contained — the journal packs are gone.** An entry carries its
  own prose in a `text` field rather than a UUID pointing at a compendium journal, and the two
  shipped packs (**Critical Effects** journals, **Critical Tables** roll tables) have been removed
  from the module. The prose is a paragraph and it belongs on the chat card next to the result,
  where it is actually read — a compendium round-trip, a drift-lint, an import tool and a UUID in
  every entry bought a click-through and a second place for the content to be wrong.
  - Effect prose now goes through PF1's **enricher**, so `@Bleed[2d6;deep=20]`, `@Condition[stunned]`
    and `@Damage[1d6]` written into an entry render as the clickable buttons those modules already
    provide. That is the manual path, kept deliberately alongside the automated one below.
  - The chat card shows the effect's name, its conditions, its description and its GM note in that
    order — what mechanically happened, then what it reads like, then what has to be ruled on.
  - `tools/tables-to-json.mjs`, which transcribed the shipped RollTables into JSON, is deleted; the
    pools have been the source of truth since phase 9.
- **The effect pool is empty.** Every shipped journal and effect was a placeholder, so there was
  nothing worth migrating to the new shape and the content track restarts against it. The mortal
  worksheet (`content/mortal.md`, the 13+ addendum) is unaffected and its 21 rows remain. Fumble
  and lethal entries keep their names and tags; only their journal links are gone.
- **One Apply button instead of the apply-buff button.** It now covers both of an entry's
  mechanical channels — conditions and buff — because the GM's decision is "did this land", not
  "did the buff half of this land". Conditions are applied *before* buff delivery opens its
  Refresh/Overwrite prompt, so cancelling that prompt no longer costs you the conditions the
  critical inflicted. The fumble flow offers the same button, which it previously had no way to.
- `game.criticalEffects.lint()` reports **condition drift** in place of journal drift: conditions
  the content uses that PF1 doesn't know, conditions PF1 has that the module's static list lacks, a
  usage count per condition, and any entry configuring bleed damage while pf1-bleed-effects is
  absent.

### Added
- **`conditions` on an effect, fumble or lethal entry** — the PF1 statuses a wound imposes, applied
  natively and with real durations. Previously these existed only as prose for a GM to read and
  apply by hand.
  - An **array**, because the content is full of pairs: *dazed 1 round and deafened 1d4 minutes*,
    *stunned 1 round and fatigued*.
  - A duration is `{ value, units, end? }`. `value` may be a **dice formula**, rolled when the
    condition lands. `units` is turn/round/minute/hour/day. `end` is `turnStart` (PF1's default),
    `turnEnd` or `initiative` — so *"until the end of your next turn"* is expressible, and is
    distinct from one round despite being the same six seconds.
  - This is PF1's own mechanism, not a buff standing in for one: the duration goes onto the
    condition's Active Effect, PF1 expires it against world time and **deletes** it, and a GM can
    right-click the condition on the character sheet to read or change the rounds remaining in the
    system's own dialog. No item on the sheet, nothing to track by hand.
  - Omitting the duration means the condition stays until something takes it off.
- **Bleed configuration on a `bleed` condition** — `{ formula, ability?, mode?, deep? }`, driving
  [pf1-bleed-effects](https://github.com/Hamilcarbarcas/pf1-bleed-effects). Hit point bleed, ability
  damage or drain, and optionally a *deep* wound that closes only after a threshold of dedicated
  healing (needs **Astora Homebrew rules** on in both modules).
  - **Omitting the block is a real answer**, not an unfinished one: it is the inert vanilla marker,
    which is also exactly what a world without pf1-bleed-effects gets. Neither is reported as an
    error at the table.
  - The condition is set before the bleed API is called, so the sheet shows one bleed condition
    rather than two — and it is the one carrying the duration. A timed bleed therefore ends
    properly: the effect expires, PF1 deletes it, and the module clears its stored bleeds.
- **"Astora Homebrew rules" setting** (world scope, off by default) — one switch for everything in
  this module that changes how other rules work. Currently that means dedicated healing; anything
  non-RAW added later joins it there. pf1-bleed-effects carries the identically-named setting for
  its own house rules, and the two are read together: its Deep Bleed rule is built on this
  module's dedicated healing, so a deep bleed is only inflicted when both switches are on, and
  turning on only one warns the GM instead of silently downgrading every deep bleed.
  - Deliberately **not** a master switch over the module. Nearly all of this is an interpretation
    of critical hits rather than a rule out of the book; the switch covers the parts a table
    running closer to RAW would want gone. **Defer critical damage** stays an independent setting
    — it rewires PF1's attack pipeline and needs a reload, which deserves to be found and reasoned
    about on its own rather than buried under something broader.
  - **Off stops new obligations, not existing ones.** The Dedicated Healing section is hidden on
    unconfigured buffs so no new threshold can be set, but a buff that already carries one keeps
    its section and its allocation dialog. Switching a house rule off must not strand a character
    mid-recovery with a wound the rules can no longer close.
  - `api.dedicatedHealing.enabled()` reports the switch, so other modules can check before
    creating a new obligation. Registration and allocation stay available regardless.
- **Dedicated Healing section on the buff sheet's Advanced tab** — a collapsible menu for the
  healing required, the Heal check DC, and (once configured) the progress so far with a reset
  control. Replaces typing the numbers into the PF1 dictionary-flag table by hand. Buffs only:
  clearing a condition deactivates the item, which is a buff-only field.
- **Provider API for dedicated healing.** Anything that can absorb dedicated healing is now a
  *participant* — a name, a threshold, a running total, and an `allocate` callback — and buffs are
  simply the built-in provider. `registerProvider(id, enumerate)` lets another module put
  something that isn't an item into the same allocation dialog; pf1-bleed-effects' Deep Bleed rule
  is the reference consumer. Enumerators must be synchronous, because the heal is suppressed from
  a sync hook.
  - Published on `game.modules.get("pf1-critical-effects").api.dedicatedHealing` at **init**, not
    only on `game.criticalEffects` at ready — ready hooks run in module load order, and
    pf1-bleed-effects sorts ahead of this module.
  - **Blocked participants.** A participant may report `blocked: true` with a short
    `blockedReason`, for a wound that exists but cannot absorb healing *yet* — an arrow still in
    it. It is listed in the allocation dialog, greyed and sorted last, with the reason where its
    input would be, rather than being quietly omitted: healing that vanishes with no explanation
    reads as a bug. Blocked participants are never allocated to, and an actor whose wounds are
    *all* blocked heals normally with no dialog at all. Additive and backwards-compatible —
    providers that don't set the field behave exactly as before. pf1-bleed-effects' healing-blocked
    deep bleeds are the first consumer.
- **pf1-bleed-effects added as a recommended module.** A great deal of the critical and fumble
  content inflicts ongoing bleed ("2d6 bleed", "a Heal check cannot stop it"), which that module
  turns into automated per-round damage rather than prose to track by hand.

### Changed
- **`requestBoneSetting` is now `requestHealCheck`.** The old name dated from when this only
  applied to broken bones. No alias — the sole caller is the *Dedicated Healing Use* compendium
  macro, which buffs invoke by compendium reference, so updating it there fixes actor-held copies
  too.
- **Dedicated healing config moved off the PF1 dictionary flags** onto this module's own flag
  (`flags.pf1-critical-effects.dedicatedHealing`). Built-in PF1 flags suited a feature whose only
  interface was the Advanced tab's flag table; now that it has a UI of its own, they're free again.
  The `useFortSave` flag on the injury buffs is unrelated and stays.

### Migration
- **`dhDC` / `dhRequired` / `dhReceived` / `dhCheckSuccess` are no longer read.** The compendium
  buffs ship migrated, but a buff **already on an actor** carrying only the old flags is inert:
  re-apply it from the *Critical Effect Buffs* pack, or fill in the new Advanced-tab section by
  hand. Any healing already banked against an old-flag injury is not carried over.
- **Fumble quick action** in pf1-roll-requests, a second way into the fumble flow for a fumble with
  no attack card behind it — a house rule, a hazard, an attack rolled before the module was
  watching. It asks the same table question and posts the same player-rolled `1d20` draw the
  **Resolve Fumble** button does; only the entry point differs.
  - The fumbler is the **selected token**, not roll-requests' actor prompt. That prompt lists
    assigned PCs and player-owned linked NPCs only, so the creature that most often fumbles is not
    in it, and what it returns is an actor id that then has to be guessed back into one of the
    actor's tokens. Nothing selected is answered with a notice rather than a guess.
  - A draw with no attack card **posts a card of its own** when the roll lands, carrying the
    fumbler's name — the same answer the standalone resolver gives a hand-driven crit, and the same
    renderer paints the result into both. Created only once there is a result to put in it, so an
    abandoned or unmapped draw leaves nothing behind.
- **Anatomy is a catalog dimension** (`effects.json` v3). Effect tables are now keyed
  `damageType → anatomy → location` rather than `damageType → location`: a beast's foreleg and a
  humanoid's weapon hand no longer share twelve rows. (The location half of that key has since
  become weapon-damage-only — see Changed.)
- **Mortal effects.** A `mortal[anatomy][location]` entry, read *on top of* row 12 at the 13+
  clamp and damage-type agnostic. Optional — absent, 13+ stays "row 12 plus the Fort save".
- **Tagged effect pool** (`data/pool.json`), now the source of truth for effect content;
  `data/effects.json` becomes generated build output. Each effect carries a `rank` (1-12 severity
  score), anatomy-qualified `slots` (`humanoid/arm`, `*/torso`) and `damageTypes`, and
  `tools/pool-to-tables.mjs` works out which of the roll tables it lands in. One effect tagged
  across several damage types and body parts covers many rows, so saturating the grid takes a few
  hundred effects rather than one per row. Runtime is unchanged — the engine still indexes a
  stored 12-row table and never queries the pool.
- **Nearest-fit placement with a drift cap.** Rank is a severity score, not a row address: a
  candidate is seated at the free row nearest its rank, within ±1 (`--drift n`). That flex is what
  stops the pool needing an exact peg for every hole — an effect written as a 6 for bludgeoning
  also serves a slashing table that needs a 7. The cap is what stops a rank-8 wound landing on row
  12 and counting as filled; out-of-range rows stay placeholders. `pins` override placement for
  authorial decisions.
- **Coverage report** (`content/COVERAGE.md`, via `tools/pool-report.mjs`) — the content work
  queue for all three tracks. Band-gaps in tables that already have content are listed
  closest-to-done first and kept separate from wholly untouched tables, plus untriaged (rankless)
  and untagged entries, fumble counts per attack type, and lethal counts per damage type.
- **Fumble pool** (`data/fumble-pool.json`), the same tag-and-generate treatment as effects;
  `data/fumbles.json` becomes generated output (`tools/fumbles-to-tables.mjs`). The only tag is
  `attackTypes` — there is **no rank**, because a fumble table's rows are unordered peers rather
  than a severity ladder, so the die picks which fumble and not how bad it is. A short table gets
  placeholders rather than repeats: with peers a repeat silently doubles that outcome's odds.
- **Severity bands** (`SEVERITY_BANDS`) as authoring structure — 1-3 minor, 4-6 moderate,
  7-9 severe, 10-12 grave. Still not a runtime layer: the power total indexes straight into the
  row and nothing in the resolution path reads a band.
- **Module scaffold.** The content-only compendium module gains code: an entry point, a
  stylesheet, localization, declared relationships (`pf1`, requiring `lib-wrapper` and
  `pf1-roll-requests`, recommending `astora-mod`), and two new empty packs — `effect-buffs`
  (Item) and `macros` (Macro) — for mechanics to grow into.
- **Own GM socket** (`module.pf1-critical-effects`), carrying generic primitives only:
  `updateDocument`, `createChatMessage`, and `createRollRequest`. Independent of astora-mod, so
  nothing here stops working when that module is absent.
- **Catalog layer.** `data/effects.json` (the critical effect pool) and `data/fumbles.json` (the
  fumble tables) are loaded and indexed once at `ready`, then queried synchronously. Entries
  without mechanical outcomes are first-class: the flow resolves, names, and journal-links them
  and stops.
- **Validation and lint.** Structural validation refuses unusable rows without failing the load.
  `game.criticalEffects.lint()` reports dead journal links, journals no entry points at, thin
  buckets, unregistered outcome types, and outcome coverage as a progress metric.
- **Fumble path, end to end.** A natural 1 forces a confirmation roll and puts a GM-only
  **Resolve Fumble** button on the attack card. The button picks an attack type
  (pre-selected from the weapon) and posts a targeted `1d20` roll request — the table is *not*
  printed onto the card, so the nineteen fumbles that didn't happen stay unspoiled, but the result
  still reads as the entry's name; the **player** clicks to roll it. Whenever that roll lands, the
  drawn effect is written
  back onto the attack card as a journal link — completed from a global hook, so an open-ended
  wait or a GM reload doesn't lose the pending draw.
- **Fumble tables** transcribed from the shipped RollTables into `data/fumbles.json` by
  `tools/tables-to-json.mjs`. The three tables each carried their own duplicate copy of every
  journal; these collapse into 19 distinct effects that the tables reference by id.
- **Draft `natural` fumble table**, hand-authored — no such RollTable ships in the pack. It
  reuses the entries that do not presuppose a held weapon. See `_naturalNote` in
  `data/fumbles.json`.

- **Resolve layer** (`src/resolve/`) — the critical-effect maths, pure and synchronous, with no
  UI and no world mutation, so it is testable from the console and shared by the automated flow
  and the manual resolver.
  - `power.mjs` — the Glancing→Devastating grade ladder, base grade from crit multiplier, size
    shift, the ±1 weapon-class modifier, one step of the confirmation explosion, and
    `computeGrade()` which stacks every shift and reports an auditable breakdown. Shifts past
    either end of the ladder convert to a flat ±1 per step, computed once on the summed shift so
    that up-one-down-one is a no-op.
  - `location.mjs` + `data/anatomy.json` — the three d12 location tables as data, per-creature-type
    anatomy defaults, and the beast fallback chain (a row naming a limb the target lacks walks to
    the next candidate, terminating at the torso). Chosen locations are recorded as chosen rather
    than rolled.
  - `context.mjs` — reads the world once into a frozen object that everything downstream reads
    from, including the "sole natural attack" derivation.
- Anatomy data is validated on load on the same terms as the other catalogs.
- **Critical resolution dialog** — one GM-only ApplicationV2 per resolution
  (`flow/crit-dialog.mjs` + `apps/crit-dialog.hbs`), advancing through the stage sequence. The
  machinery is the GM's business, so it does not go in chat; what lands in chat is the dice the
  players roll, and the finished result written back onto the attack card.
  - State is **in memory** on the GM's client. A reload or a closed window abandons the
    resolution — re-open it from the attack card's button. That is the deliberate trade: the
    alternative is persisting every intermediate step to the world to make a few clicks
    recoverable.
  - The stage sequence (`flow/stages.mjs`) is **data**, not control flow, and the only branch is
    the trigger: picking damage alone ends the resolution there, so the three stages after it are
    simply absent rather than skipped through.
  - Each stage lets the GM correct what the automation inferred instead of forcing a restart:
    creature type and damage type at **Location**, an absolute grade dropdown and a free-text
    modifier at **Power**, and a dropdown of all fourteen rows at **Result**.
  - **Confirm Result** is the commit, and it is the only thing that writes: the effect goes onto
    the attack card, deferred critical damage is rolled *then* rather than when it was chosen, the
    roll-request cards come down, and the dialog closes. Cancelling takes the cards with it, since
    an abandoned resolution kills the process.
- **Location and Power are rolled by the attacking player**, as targeted pf1-roll-requests cards
  carrying the relevant table (`showTable`), so the player sees the chart and their row
  highlighted rather than a bare number. The dialog shows what it is waiting for and can cancel.
  - The **location table is resolved for the target** before it is sent: rows run through the beast
    fallback chain, so a wolf's card reads "Left Leg" where a naga's reads "Torso" for the same
    face, and adjacent rows that land in the same place are merged into one band.
  - The **Power request carries the effect table itself**, as the fourteen outcomes a total can
    produce: "no effect", the twelve rows for that damage type and body part, and the save-or-die
    at 13+. The same list is the GM's override dropdown, so an index into it means the same thing
    in both places.
  - **Choose Location** posts the same chart as a `selectFromTable` card, so a called shot is the
    player's pick rather than the GM's. The pick arrives as an index, which is why the resolved
    location rides along on each row.
  - Request cards **stay up for the whole resolution** rather than vanishing when their number
    arrives, so the table can still see what was rolled and against what while the GM works.
  - The power roll's flat modifier goes into the **formula** (`2d6+1`), not added afterwards, so
    the number the player rolls is the number the table reads.
  - A resolution with no attacker token — the standalone resolver, typically — rolls in the dialog
    instead of dead-ending.
- Features can register their own GM socket handlers (`registerHandler`), so the socket keeps only
  generic primitives of its own.
- **Standalone resolver** (`flow/resolver-app.mjs`) — an ApplicationV2 with manual inputs for
  target, crit multiplier, damage type, weapon class, size and anatomy, showing a live preview of
  the Critical Power those inputs buy. It runs the *same* resolve path as the automated flow and
  hands off to the same resolution dialog, so it is a different way in rather than a second
  implementation. Available as a **Critical Effect** quick action in pf1-roll-requests, and as
  `game.criticalEffects.openResolver()`.
- **Lethal draws** (`flow/lethal.mjs`, `data/lethal.json`) — flavour-only narration for a hit
  already determined to kill. Available as a **Lethal Blow** quick action for any kill, including
  ones with no attack card behind them, and as a GM-only button on an attack card whose damage
  could plausibly have downed a target. That gate only decides whether to *surface* the button:
  damage isn't applied at render time, DR may eat some of it, and "kills" isn't `hp <= 0`, so it
  is a prediction and never blocks a GM who wants the draw anyway.
- Lethal entries were transcribed from the `… - Lethal` **journal folders**, not the RollTables —
  the three `Lethal - …` tables that ship in the pack are empty. Bludgeoning currently has no
  entries; a draw against an empty bucket reports that rather than failing.

- **Outcome framework** (`outcomes/registry.mjs`) — typed descriptors resolved through a registry
  keyed by `type`; nothing ever evaluates a stored string, so outcomes survive serialisation onto
  a chat card and render identically for every client.
  - Each descriptor is **isolated**: one failing handler logs, reports itself in the card summary,
    and lets the rest of the array apply. An effect whose back end is missing degrades to what a
    journal-only entry would have given you, never a broken resolution.
  - An outcome of an **unregistered type** is a reported no-op, never a thrown error, so a
    half-migrated catalog still runs.
  - **Undo** is recorded as serialisable data rather than an in-memory closure, so a misfire can
    still be reverted after a reload. Reversal runs newest-first.
- **Built-in handlers** (`outcomes/handlers.mjs`): `buff` (pull from a pack, create on the target,
  activate), `condition` (PF1 status ids — undo will not cure a condition the target already had),
  `note` (no automation; a GM adjudication line), and `delegate` (apply another entry's outcomes —
  the downgrade primitive `save.onSuccess` is expressed with, guarded against cycles).
- **Apply / Undo in the resolution dialog**, shown only when the drawn entry actually carries
  mechanics. An entry without them renders identically and simply has no button.

- **Dedicated healing migrated in from astora-mod** (`integrations/dedicated-healing.mjs`) — the
  house rule where treated conditions absorb healing before it reaches hit points. Its only
  consumers were critical-effect buffs, so it belongs here; after this migration a broken-bone
  effect works with astora-mod absent entirely. The socket channel moved with its listener, the
  Heal-check roll request now routes through this module's own GM socket, and the entry point is
  `game.criticalEffects.dedicatedHealing.requestBoneSetting(actor, item)`.
- **Bone buffs and their macros migrated**: 19 Broken/Shattered buffs into `effect-buffs` and 4
  script-call macros into `macros`, with all 61 script-call UUIDs, 7 cross-buff `@UUID` links, and
  the macro's compendium lookup retargeted. The packs are now self-contained — nothing in them
  references astora-mod.
- astora-mod's rest manager tags GM-applied healing with a `healDelegate` option (was
  `astoraHealDelegate`) so the allocation dialog opens for whoever submitted the rest. The old key
  is still honoured.

- **Automated critical flow.** A critical *threat* on an attack puts a GM-only **Critical Effect**
  button on the card, which opens a resolution built from the live action — the same dialog,
  resolve layer and outcome framework the manual resolver has been driving since phase 4. A threat
  is the whole gate; the confirmation is displayed but never interpreted. A natural 1 is explicitly
  not a threat — it is an automatic miss, and the fumble path fabricates a confirmation roll on one
  — so a fumble and a critical can never both be offered for the same attack.
- Card buttons are written through a per-message queue. Foundry invokes hook callbacks without
  awaiting them, so two features attaching to the same card from the same hook both read the flag
  before either wrote it, and the later write discarded the earlier button.
- **Deferred critical damage** (`integrations/pf1-pipeline.mjs`, off by default — see the
  **Defer critical damage** setting). With it on, PF1's critical-damage pass is skipped so the card
  shows base damage and a threat; critical damage is rolled fresh only if it is chosen over an
  effect, and animated at that moment through the same Dice So Nice API PF1 uses. The confirmation
  roll is untouched and still animates.
  - The damage lands in **PF1's own critical column**, not a block of our own. Suppression leaves
    that cell rendered but blank, so it is filled rather than added — and the rolls are written
    into `system.rolls.attacks[i].critDamage` in PF1's serialised form, which is what makes the
    card's **Apply** button work: PF1 rebuilds per-type damage instances from those rolls to
    compute DR and energy resistance. A total painted into the DOM alone would apply as an untyped
    lump.
  - The total shown is the whole critical (base plus the extra passes), the way PF1 composes it,
    so the dialog and the card never quote two different figures for one hit.
  - When no critical damage is ever rolled, the column's apply anchors are **removed** rather than
    left inert — their `data-value` is empty, so a click only logged a warning.
  - Implemented as a libWrapper **MIXED** wrapper on `ChatAttack.prototype.addDamage`. Not an
    OVERRIDE, since ckl-roll-bonuses works in this neighbourhood; not a WRAPPER either, because
    WRAPPER is a contract that the wrapper always chains and suppression is precisely a decision
    not to. MIXED still sorts ahead of any OVERRIDE. Verified that no other installed module wraps
    that method.
  - Suppression leaves `critDamage.rolls` empty, which every consumer in the system already guards
    against with a length check, so nothing else changes.
- The lethal-draw button is now offered on attack cards automatically, alongside the crit trigger.
- **The finished resolution is written onto the attack card** — the location, the row it landed
  on, the drawn effect as a journal link, and the save if there is one. Same role the fumble result block plays,
  so chat still tells the whole story without the machinery being in it.

- **A d20 override does not carry into a confirmation roll.** PF1's attack dialog can replace the
  d20 with any formula — `20` for an auto-hit, `2d20kh` for a re-roll effect — held in
  `rollData.d20`. The critical confirmation is rolled through the same path with the same roll
  data, so it inherited the override and a `20` confirmed every critical automatically. Both
  confirmation paths now force a plain `1d20`: an override buys the attack it was spent on, not a
  free confirmation as well.
  - The **fumble** side rebuilds its forced confirmation with the d20 term replaced and every
    bonus term kept, flavour and order intact, so the breakdown still reads like the attack's.
  - The **critical** side is a libWrapper **WRAPPER** on `ChatAttack.prototype.addAttack` that
    strips `rollData.d20` for the `critical: true` pass only, restoring it in a `finally` — the
    same roll data drives the remaining attacks of a full attack, each of which should still get
    the override on its own attack roll. WRAPPER because it always chains, and because
    ckl-roll-bonuses registers a WRAPPER on that same method.

- **Effects are tables, not a pool.** The shipped content was already authored as one 1d12
  RollTable per damage type × body part, so the Critical Power total now indexes straight into a
  row — 1 the mildest outcome for that location, 12 the worst. The severity bands, the weighted
  pool and `query()`/`draw()` are gone; `catalog.effectFor()` is the whole lookup.
  - `tools/effect-tables-to-json.mjs` transcribes the tables into `data/effects.json`. **Twelve
    rows is an invariant**, enforced by the validator rather than assumed: the resolution clamps
    and indexes without checking for a hole, so a short table fails at load instead of silently
    producing nothing at the table. A row covering a range fills every index in it, which is also
    how a deliberate repeat is expressed.
  - Slots with no content yet (wings, tails, appendages) get full tables of marked placeholders,
    so the invariant holds everywhere and `lint()` can report coverage per table — `s/wing 0/12`
    rather than one unactionable percentage. Currently **144 of 252 rows written**.
  - The shipped tables are **alphabetical**, having been auto-generated from folder contents. They
    need reordering by severity for the mechanic to mean anything; emitting to JSON makes that a
    text edit rather than twelve drags per table in the Foundry UI.
- **No severity layer.** `resolve/severity.mjs` is gone with the bands it computed: the effect
  table's twelve rows *are* the severity ladder, so a second scale could only disagree with the
  first. Critical immunity survives the change as a penalty to the Critical Power total — rows
  shrugged off — folded into the modifier so it appears in the grade breakdown rather than
  silently moving the answer.
- **The grade override is solved for, not nudged.** `power.tiersToReach()` converts the GM's
  absolute pick ("make this devastating") into the shift the model works in, forcing the summed
  shift to the target's own index. The dropdown therefore lands on the grade it names every time,
  and absorbs whatever overflow the automatic calculation had — once the GM has named a grade,
  "you shifted two past devastating" is no longer a fact about the result.
- **Player agency stayed with the dice.** Luck-point spending was built — an offer card, a source
  picker, a player→GM dispatch, a `requiresLuck` stage marker — and then removed: astora-mod's
  luck menu already exists, and a second place to spend a point that lives only inside a crit
  resolution bought less than it cost. `computeGrade`'s luck inputs became the generic
  `extraTiers` / `extraFlat` behind the Power stage's own controls, and the called shot that a
  spend used to buy is simply a button. astora-mod remains recommended, now for buff automation.
- **The dialog carries its own dark/amber styling** rather than the system's parchment, matching
  the other astora-family windows. Every colour is stated rather than inherited, so the window
  does not change character with the client's theme.
- **The confirmation explosion moved out of the dialog** (`flow/explosion.mjs`) and happens with
  the attack roll, gated on **Defer critical damage**. Each confirmation that is itself a threat
  rolls another; the count is reported on the attack card as **Critical Explosion ×N** and read
  back by the resolution as grade shifts.
  - It fires on attacks and nothing else *by construction*: it reads `chatAttack.critConfirm`,
    which only exists inside the action-use attack pipeline, so skill checks, saves and ability
    checks can never reach it. PF1 already excludes combat maneuvers from crit confirmation.
  - A natural 1 never explodes — the fumble path fabricates a confirmation on one, and a fumble is
    not a threat.
  - The re-roll reuses the confirmation's own formula, so it inherits every bonus that applied to
    it *and* the already-stripped d20 override, rather than re-deriving both.
  - Runs on `pf1PostActionUse` rather than as a wrapper, so the extra dice land after the
    confirmation that caused them instead of before it. Capped at 10 iterations.

- **The per-part breakdown comes back too.** The critical column's total is only the header; PF1
  lists one row per damage part under it, with the roll and its damage type. Suppression left the
  critical half of every row blank, and those cells are now filled from the deferred rolls.
  - Paired positionally, exactly as PF1's `finalize()` does it — crit roll *a* into row *a*,
    not grouped by critical pass.
  - The critical pass rolls `critMult - 1` times **and** adds the action's `critParts`, so it can
    produce more rolls than there are normal rows. PF1 sizes its row list to the longer of the two;
    a suppressed card was built to the shorter one, so the extra rows are appended with an empty
    normal side — the shape PF1 would have rendered.
  - The roll cell is built with `roll.toAnchor()`, the same call PF1 makes, so the expandable dice
    breakdown behaves identically. The damage type goes through PF1's own partial rather than being
    copied from the normal side, because `critParts` can introduce a type the normal parts lack.
  - The rows are found by walking down from the `<th data-damage-type="critical">` header rather
    than by shape. "Every `<tr>` made of `<td>`s" also catches `<tr class="attack">` — the attack
    roll and its confirmation sit in one *above* the damage header — which made row 0 the wrong
    row and left the real ones untouched.
  - The critical cells are taken as the row's second **half**, not as indexes 2 and 3. Little
    Helper's "Meld Damage & Type" merges each roll+type pair into one `colspan="2"` cell and
    deletes the second, so a melded row has two cells and index 2 finds nothing. The split is safe
    either way — the template emits the same number of cells on both sides, so the row is
    symmetric by construction and a pairwise transform keeps it that way — and it is
    order-independent: melded before we run, we fill one cell; melded after, we fill two and the
    meld collapses them like any other pair.
  - A melded cell takes the normal side's own classes with `normal` read as `critical`, and its
    anchor takes whatever classes decorated the normal one. Mirroring rather than hardcoding means
    the two halves keep matching without this module knowing which other module did what.
  - Appended overflow rows are cloned from the row above rather than built, so they inherit the
    real cell count, colspans and melding instead of a guess at them.

### Fixed
- **The manual resolver could not open at all** — `Template part "form" must render a single HTML
  element`. Its template had two roots, the body `<div>` and the submit `<footer>`, and
  ApplicationV2 requires exactly one per part. The footer is now its own part on core's generic
  footer template. The input `change` listener moved from `_onRender` to `_onFirstRender` as well:
  it is bound to the persistent frame element and re-renders the app, so per-render binding stacked
  one listener per re-render.
- **"Compound Fracture" collapsed eight distinct journals into one catalog entry.** Entry ids are
  slugged names and the pack ships eight separate Compound Fracture journals — the arm and leg
  versions differ materially (1d6 bleed / DC 10 vs 1d8 bleed / DC 15), so every table pointed at
  the bludgeoning-arm journal and seven were orphaned. Split into `compound-arm-fracture` and
  `compound-leg-fracture`, each carrying its own journal. The fold-in tool now refuses any name
  used for two different effects, so this class of collapse cannot recur silently.
- **Deferred critical damage never reached the attack card**, which kept reading `0` after a
  resolution. PF1's `AttackDamage#total` initialises to **0**, not to nothing, so a suppressed
  critical column renders the literal text `0` — and the injection's guard skipped any cell whose
  total looked non-blank, which was all of them. It now compares the rendered total against what
  `system.rolls` actually holds, so `0` is recognised as the placeholder it is.
  - The headless check that should have caught this passed the template a bare `{}` for
    `critDamage`, so `{{total}}` rendered blank and the suite asserted the wrong contract. The
    fixture now mirrors the real class field for field, and a second suite executes the injection
    against a DOM rather than only inspecting the markup it targets.
  - A column with nothing rolled yet now reads `—` and drops its apply buttons, rather than
    offering a click that applies zero damage.
- **Crit damage is written back as plain data.** PF1 replaces the serialised rolls in
  `system.rolls` with live `Roll` instances in place at prepare time, and `deepClone` passes class
  instances through by reference; the write-back now round-trips through JSON so each roll goes
  back in the form PF1 stored it.
- `.dedicated-healing-form` lost its selector during the migration from astora-mod, leaving an
  orphaned `padding` block; the dialog had no padding rule at all.
- **The confirmation explosion never looked at PF1's confirmation roll.** The dialog stage rolled
  a *fresh* d20 and tested that, so the real confirmation was ignored entirely and the dialog's own
  new die could "explode" about one time in twenty — a confirmation of 7 still advanced.
- The crit resolution dialog crashed on open, twice: it assigned `this.id` and `this.state`, both
  of which ApplicationV2 defines as getter-only. Its own fields are now `resolutionId` and `crit`.
  ApplicationV2 reserves ten names — `classList`, `element`, `form`, `hasFrame`, `id`, `minimized`,
  `rendered`, `state`, `title`, `window` — and a subclass that assigns to any of them throws on
  construction. Overriding `title` with a getter, which this dialog does, remains fine.

### Changed
- **Only bludgeoning, piercing and slashing roll a hit location** (`effects.json` v4). Fire, cold,
  electricity, acid, sonic, force, positive and negative energy arrive as a wash rather than as a
  blow, so there is nothing for a location roll to mean and no called shot to make. They keep the
  *anatomy* axis — burning a humanoid is not burning an ooze — and drop the location one, collapsing
  thirteen tables each into one per anatomy under the pseudo-slot `general`. The grid goes from 130
  tables / 1,560 rows to **63 tables / 756 rows**.
  - **`mortal` splits into two halves keyed by different axes**, because the axis that
    distinguishes a death is not the same on both sides of the grid.
    `mortal.byPart[anatomy][location]` covers the weapon types and ignores which of the three did
    it — a torn-off arm is a torn-off arm whether a sword or a mace did it — while
    `mortal.byDamageType[damageType]` covers the rest and ignores anatomy, because burned to ash and
    blasted apart are plainly not one result and a mortal fire result is the same story for a
    humanoid and a beast. 13 entries plus 8, and `mortalCells()` enumerates both so nothing has to
    reconstruct the rule. `mortalFor` now takes the damage type as its first argument.
  - `LOCALIZED_DAMAGE_TYPES` names the three, and `slotFor(damageType, location)` is the single
    place that decision is made: a non-localized type answers `general` whatever location it is
    handed, so `effectFor("fire", "beast", "wing", 7)` is a lookup that ignores an axis rather than
    a mistake. `general` is deliberately absent from `SLOTS` — no location table can produce it and
    nothing in the resolve layer knows it exists.
  - **The dialog's Location stage narrows rather than disappearing.** It is the only place the
    creature type and the damage type are chosen and the tables are keyed by both, so for those
    seven it presents itself as **Target**: the two selects stay, the limb layout and location chart
    go, and the two location buttons become one **Continue**. With no damage type picked yet neither
    path is offered — an unset type must not silently take the non-localized one. The readout gained
    a **Damage** line, since for those seven it is the only thing that says which table a result
    came from.
  - **Content:** pool effects for the energy types are tagged `<anatomy>/general` (or `*/general`).
    An effect whose damage tags select nothing — a fire tag with only body-part slots, or the
    reverse — is reported by `pool-to-tables.mjs` without failing the build. `content/mortal.md`
    becomes two tables, told apart by each row's first cell so they can sit anywhere in the file.
    Nothing was lost in the change: every energy table in the pool was empty.
- **`force` is a damage type the module keeps tables for**, and follows the energy types in every
  respect: no hit location, one table per anatomy, its own mortal row. It had been excluded
  alongside `untyped`, `precision` and `nonlethal` on the grounds that those describe how damage is
  dealt rather than what it does to a body, which is not true of force.
- **The Critical Effect quick action takes its source from the canvas selection** rather than
  roll-requests' actor prompt, for the same reasons the new Fumble action does: the prompt cannot
  offer a monster or an unlinked token, and it answers with an actor where a roll request needs a
  token. The selected token seeds the source; with nothing selected the source starts blank and the
  resolver's own dropdown still offers every token on the scene, which a source-less resolution has
  always supported. The target is unaffected — its dropdown already opens on the targeted token.
- **Hit location is a d20, and the beast and aberrant tables are now generated per creature**
  (`anatomy.json` v2). The band layout is the same for every anatomy — **1-12 limbs, 13-18 torso,
  19-20 head** — and the limb band is divided between the body parts that creature actually has.
  Twelve faces is the whole point of the die: it splits evenly by 1, 2, 3 **and** 4, so every layout
  comes out even with no remainder rule and no fallback chain.
  - **Beast** gains checkboxes for **Legs / Arms / Wings / Tail** at the dialog's Location stage.
    The band splits evenly between whatever is ticked: 3 faces apiece for four, 4 for three, 6 for
    two, all 12 for one.
  - **Aberrant** gains up to **four appendage types, each with a name you can type in**. The name is
    descriptive only — every appendage reads the same `appendage` effect table however it is
    labelled — so a card can say "Tentacle" at no content cost. Blank names read as "Appendage".
  - **A creature with no limbs ticked** folds the limb band into the torso and reads
    `1-18 Torso, 19-20 Head`, which is what an ooze wanted all along.
  - The layout is **saved onto the target actor as it is edited**, so a creature is described once
    rather than once per critical. Writes go to the world actor even when the crit was against an
    unlinked token, so every token of that creature picks it up.
  - The dialog lists the resulting bands live under the controls, so a change's effect on the odds
    is visible before anything is rolled against it.
  - Previously the three tables were written out in full and a creature that lacked a limb fell
    through a chain of candidates to something it did have. That left the odds at the mercy of the
    fallback: a wolf and a dragon read the same rows, and the wolf's missing wings quietly became
    extra legs.
- **The standalone resolver wears the resolution dialog's theme.** Both windows now carry a shared
  `ce-window` class holding the dark-panel/amber scheme, so the resolver no longer opens as a
  system-parchment form that hands off to a dark dialog. Its submit button moved out of core's
  generic footer part into the body for the same reason — the footer's button is core-styled.
- **A resolution with no attack card behind it now posts a card of its own.** Previously `record()`
  returned early when there was no source message, so a hand-driven resolution's result existed
  nowhere but the GM's dialog — which closes on Confirm. It now creates a card carrying the two
  facts the attack card would have supplied (source → target, and the Critical Power grade and
  roll), and the effect goes onto it through the same `critResult` flag an attack card gets. The
  existing render hook draws it, so the result block looks identical on both, and the Apply-buff
  button attaches by the same route.
- **The resolver has a source, and its rolls go out as roll requests again.** The actor picked in
  the quick action's prompt is now the *source* — whose player is asked to roll the hit location
  and the Critical Power — rather than the target. It previously became the target, which left the
  resolution with no attacker at all: `attackerToken` was always null, so every roll fell through
  to the GM-side fallback and no request card was ever posted. The source is a dropdown beside the
  target and can be set to **— none —**, which keeps the old local-roll behaviour deliberately.
  Several picked actors resolve to the first; a resolution has one source.
- **Source and target size are named dropdowns**, not numeric spinners: Fine through Colossal,
  labelled from `pf1.config.actorSizes`. Both are filled in from the chosen tokens rather than
  defaulting to Medium, and re-derived when the token on that side changes.
- **The resolver no longer asks for damage type or an anatomy override.** The resolution dialog
  asks for both at its Location stage regardless, so the resolver was collecting answers that a
  second question could then contradict. Both are still honoured when passed to `openResolver()`
  as a seed. A resolution opened from the resolver therefore starts with damage type unset and
  must have one chosen at the Location stage.
- **The resolver opens the resolution at Location, not Trigger.** The Trigger stage chooses between
  critical damage and a critical effect; a hand-driven resolution has no attack card behind it, so
  there is no suppressed critical damage to release and two of its three answers were dead. The
  stage is dropped from the rail entirely rather than shown as completed — it was never asked.
  `startCritResolution` takes a `choice` for this.
- **No more `—` for an attacker that doesn't exist.** A resolution with genuinely no attacker —
  the resolver with its source set to none, or `openResolver()` from the console — drops the whole
  `attacker →` clause from the dialog's header and title instead of naming a placeholder. Both
  sides' names now route through pf1-token-randomizer, which previously only the target's did.
- **Size and weapon class swapped sides in the Critical Power roll.** The weapon class
  (light / two-handed / secondary or sole natural) now shifts the **grade tier** instead of giving
  a flat ±1, and the attacker/target size difference now gives a **flat ±1 per size category**
  instead of shifting the tier. The arithmetic of each is unchanged — only which half of the result
  it lands in.
  This is not a reshuffle: a tier changes the die pool, so it alters the spread as well as the
  average (1d4 → 2d8) and is bounded by the five-rung ladder, while a flat modifier is unbounded
  and moves only the total. A large size gap therefore scales without limit rather than saturating
  at Devastating, and light-vs-two-handed changes how swingy the roll is rather than nudging it.
  `flatModifierFor` → `weaponClassTiers`, `sizeShift` → `sizeModifier`, and the `breakdown` keys
  `size` / `weapon` → `sizeFlat` / `weaponTiers`. A GM grade override now leaves the size modifier
  standing, since naming a grade says nothing about how much bigger the attacker was.
- **Fumble tables are d20, not d12, and there are six of them.** `bow` splits into `bows` and
  `crossbows` (PF1 has both as weapon groups, and they fail differently), and `unarmed` separates
  from `natural`. Each table is 20 rows, one outcome per face, up from 12 faces covered by ranges.
  `inferAttackType` pre-selects the new types from the weapon; unarmed is a soft guess (PF1 has no
  first-class unarmed marker) and falls through to melee, which the dialog dropdown corrects.

### Removed
- **Left and right hit locations.** A location is a body part now, not a left or right one — which
  side of the creature it was is the GM's call in the moment it matters. Enumerating it doubled
  every location table to say something no effect content ever keyed off. `locationFor` no longer
  returns `side`, `fellBack` or `from`, and results read "Leg" where they used to read "Left Leg".
  Records already written onto old cards are stored strings and are unaffected.
- **Per-damage-type content worksheets** and their two tools (`scaffold-worksheets.mjs`,
  `worksheets-to-catalog.mjs`), superseded by the tagged pool. `tools/effect-tables-to-json.mjs`
  goes too: it regenerated `effects.json` from the shipped RollTables, which now silently
  clobbers generated output. `content/mortal.md` stays — the 13+ addendum is authored per body
  part and is not pool-shaped.

### Changed
- Fumble confirmation moved here from astora-mod (`scripts/critical-fumble.mjs`), which no
  longer carries it. Behaviour is unchanged.

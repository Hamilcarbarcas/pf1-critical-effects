# Wild Surge – Design Plan

Status: **phases 1–3, 4a, and 5 built 2026-11-18/19, untested in Foundry** (§5): the tables as
module data, the Wild Surge quick action, spell attack crits and fumbles, mechanics on the 22
results that are plain damage, conditions, or saves, and the triggers (zones, buffs, UMD,
concentration, destroyed items). Dispels and counterspells wait on their checks existing.
Opened 2026-11-17. Companion to [`DESIGN.md`](DESIGN.md);
everything here reuses the machinery that document describes, and section references (§4, §7.1 …)
point into it.

---

## 0. Sources

| What | Where |
|---|---|
| **Rules + all five tables** | World Anvil article *Wild Surge* (`1efa9754-4418-49eb-b4d5-5d9836308bfa`, Player's Handbook / Rules & Definitions / Magic Rules & Definitions, last edited 2026-03-18). In `pathfinder-db/pathfinder.db` as a `raw_wa_articles` row only: it was never promoted into `rules_text` or `rules_table`. |
| Concentration trigger | WA *Concentration*: fail the check, Will save DC 10 + spell level + margin of failure, or press through and cast with an automatic surge. |
| Counterspell trigger | WA *Counterspell*, "Criticals": nat 1/20 with confirmation; a nat 1 always fails to counter and a nat 20 always counters, whatever the confirmation does. |
| Spell crits | WA *Criticals and Fumbles*: all spells 20/x2; a spell crit rolls no critical effect dice and "experience[s] a critical Wild Surge effect, if chosen". |
| UMD trigger | WA *Use Magic Device*: fail an activation by 10 or more and you suffer a wild surge. |
| Planar trait | WA *Planar Traits*, "Wild Magic": caster level check DC 15 + spell level for every spell and SLA; SLAs use level or HD. |
| Existing content that refers to it | *Influence Wild Magic* (spell, astora-mod `spells` pack): roll twice, keep one. *Lucid Dreamer* (feat): +2 on caster level checks against wild magic. Mystra's clergy repair wild-magic damage (flavor). |
| **Not this system** | *Wildblood Mage* and the psionic feats' "wild surge 1" prerequisite mean the **wilder** class feature. Same words, unrelated mechanic. |

---

## 1. Recommendation: build it inside pf1-critical-effects

A wild surge is a fumble with a different table. Everything the fumble path already does is
what a surge needs:

| Need | Already exists |
|---|---|
| A d-table draw the player sees, with the result named rather than numbered | roll-requests `resultTable` (§7.1 step 4) |
| A result card with Apply, save, and one-shot buttons | `card-mutate.mjs`, `fumble-special.mjs` (§4, §7.1 step 5) |
| A manual entry point for every case automation can't see | the `Fumble` quick action (§7.1) and resolver (§7.5) |
| Prose-first entries with optional `conditions`, `buffs`, `damage`, `save` | the shared channels (§6) |
| A tagged pool that generates the tables | `fumble-pool.json` → `fumbles.json` (§4) |
| Luck reroll on the result | §4 "One fumble per card, and luck" |
| GM socket, name obfuscation, buff delivery through astora-mod | §0, §10, §6 |

Two of the triggers *are* criticals and fumbles, on the same attack card, through the same
confirmation. §4 already reserves the slot: "Spell attacks keep the button – spell fumbles will
draw from a table of their own once one exists."

**The cost** is that concentration, dispels, zones, scrolls, and broken items aren't crits, so the
module's name undersells it. The module is private, so that's cosmetic. A separate
`pf1-wild-magic` would have to import critical-effects' flow layer or copy it, which is the same
code with a dependency edge added.

Proposed layout additions:

```
data/
  surge-pool.json          ← THE source: tagged surge entries
  surges.json              ← GENERATED: five d100 tables + entries
content/
  wild-surge-article.bbcode ← corrected WA article body (paste source, import source)
  surge-polarity-draft.md   ← reviewed polarity tags, read once by the importer
tools/
  import-surge-article.mjs ← ONE-TIME: article → surge-pool.json (names, picks authored inside)
  surges-to-tables.mjs     ← surge-pool.json → surges.json
src/
  wild/
    surge-flow.mjs         ← quick action, dialog, first-die request, recording (built)
    surge-chain.mjs        ← pure: expands a draw into its results, with routing and picks (built)
    surge-card.mjs         ← the result card's renderer and the GM swap button (built)
    spell-crit.mjs         ← a spell crit's Wild Surge / Critical Damage / Both choice (built)
    surge-offer.mjs        ← the GM's "Roll Wild Surge" button every trigger ends in (built)
    wild-magic.mjs         ← zones (region behavior) and buff sources, the cast watcher, the check (built)
    surge-triggers.mjs     ← UMD, concentration, destroyed magic items (built)
    surge-pickers.mjs      ← random spell / monster / item / metamagic generators
```

`surge-chain.mjs` sits with `resolve/` in spirit: pure (the lookup and the dice are passed in),
testable from the console or Node.

---

## 2. The tables

Five d100 tables.

| Table | Rows | Shape |
|---|---|---|
| Spell Fumble | 33 | 10 weighted bands (2–20 faces) then 23 singles |
| Spell Critical | 34 | 13 bands then 21 singles |
| Counterspell Fumble | 33 | 16 bands then 17 singles |
| Counterspell Critical | 31 | 8 bands then 23 singles |
| Wild Surge | 100 | 100 singles |

### 2.1 They're peers, but the numbering is fixed

As with fumbles (§4 "No rank"), the d100 picks *which* result, not *how bad*. The bands are
weights: "roll on the Wild Surge table" takes 20 faces of Spell Fumble because it's the common
case, not because it ranks below a body swap.

**One difference from the fumble pool (as built):** fumble rows are placed by sorting on id, but
surge rows keep the article's numbering, so the card and the WA page agree on what "Wild Surge
56" is. So `tables` gives an explicit inclusive range per table instead of a `faces` weight, and
the generator only checks coverage. Rows with identical text in several tables are one entry
carrying both ranges (7 of them: the two rerolls, "Roll Twice", Spell Magnet, Spell Lightning Rod,
Self-Dispel, Unstable Casting). Rows whose text differs at all are separate entries, so the
hostile and friendly hydras are two.

```jsonc
{ "id": "sf-self-dispel", "name": "Self-Dispel",
  "tables": { "spellFumble": [99, 99], "counterspellFumble": [66, 68] },
  "text": "<p>You are subject to a dispel magic effect targeting you. …</p>" }

{ "id": "ws-lead-touch", "name": "Lead Touch",
  "tables": { "wildSurge": [56, 56] }, "polarity": "negative",   // §3, Wild Surge entries only
  "text": "<p>…</p>" }
// plus, where they apply: "chain" (§2.3), "pick" (§2.4), and the fumble mechanics channels
```

Ids are `<table prefix>-<slug of name>` (`sf`, `sc`, `cf`, `cc`, `ws`), the prefix being the first
table that lists the entry. Totals: 224 entries over 231 rows.

### 2.2 Data fixes needed at the source

Per the fix-the-data rule, these go into the WA article, not into a loose parser. **All applied
2026-11-18** in [`content/wild-surge-article.bbcode`](content/wild-surge-article.bbcode), the
corrected article body, which is to be pasted into the WA editor and is phase 1's import source.

1. **Range notation.** Bands were written `1-21, 21-41, 41-46 …`, sharing every boundary. Read
   as upper bound exclusive they covered 1–100 exactly, so it was notation, not missing rows.
   Rewritten as `1-20, 21-40, 41-45 …`; all five tables verified to run 1–100 in order.
2. **Spell Critical 93 and 94** said "Roll 1d6" and then listed `7-10=Chicken`. Now 1d10.
3. **Wild Surge 56** duplicated 92 (gold). 56 now turns the item to **lead** (Patrick). Spell
   Fumble 88 and Wild Surge 82 stay as they are: the same revelation, but Fumble's is lost on the
   next rest.
4. **Typos:** butterfiles, emnity (×2), emenates (×3), negaitve, thet, percieves, supressed,
   wonderous (×3), "casts spells" (×2), "Your are blinded", "You are slower". The Dispel Checks
   paragraph also gained its missing "If a" opening.

### 2.3 Chains: "roll again"

Sixteen entries across the four crit/fumble tables roll more dice instead of being an effect:

| Wording | Count |
|---|---|
| Roll on the Wild Surge table (routed by polarity) | 4 |
| Roll twice on the Wild Surge table | 4 |
| Roll again on this table, and once on Wild Surge | 2 |
| Reroll twice / three times on this table | 6 |

These become a `chain` field, `{ steps: [{ table: "self" | "<key>", count }] }`, and
`surge-chain.mjs` expands a draw into a tree before anything is applied. Each leaf is one result
on the card.

**No depth cap (decided 2026-11-18).** A chain draw that lands on another chain entry expands
too. A cap isn't needed for safety: each draw makes 0.18 same-table draws on average on the
Spell tables and 0.10 on the Counterspell tables (the Wild Surge table never chains back), so
every chain ends, averaging 1.22 and 1.11 results. Exact odds of a tree going past 4 levels:
0.06% on the Spell tables (about 1 in 1,650), 0.005% on the Counterspell tables. The generator's
linter rejects any table whose average reaches 1, the one data mistake that could make a chain
endless.

### 2.4 Inline sub-rolls: `pick`

Some entries embed a second die: 1d8 damage type, 1d10 animal form, 1d6 item category, 1d4 hydra
type, 1d10 goo. Without help the card says "roll 1d8: 1=slashing …" and someone rolls it by hand.
As built, the pool has a top-level `picks` dictionary (`{ formula, label, faces? }`, where
`faces` is `[{ range, text }]`) and an entry names the ones it uses in `pick`. They are rolled when
the result lands and the card shows **Fire**, not "4"; a pick without `faces` just shows its total
(hydra heads 1d8 + 4, summon list level 1d6 + 3, slot level 1d10). 16 entries carry picks, from
10 definitions.

Left as prose on purpose: dice that are rolled *repeatedly* rather than once (gravity direction
each round in WS 31, each gem's value in WS 86, each spell's energy type in WS 99), and plain
amounts ("stunned 1d4 rounds", "1d6 damage per spell level").

---

## 3. Polarity: who it hits

The crit and fumble tables never say *who* a Wild Surge result lands on; they hand that to the
result:

- **Spell / Counterspell Fumble:** "targets you if negative and your target if positive."
- **Spell / Counterspell Critical:** "targets you if positive and your target if negative."
- **Dispel:** nat 1 centers on the target if beneficial, the caster if not; nat 20 the reverse.
- **Concentration, zones, broken items:** on the caster (or the item's holder).

So each Wild Surge entry needs **`polarity: "positive" | "negative" | "neutral"`**, and every
draw carries a **recipient rule** from its trigger. The recipient is who "you" means in the text:
"You gain DR 15/–" routed to the target means the target gains it.

Two cases that don't settle themselves (decided 2026-11-18):

- **Neutral entries** (pink hair, butterflies, a shouted voice, alcohol immunity) go to the
  **caster**, whatever the routing.
- **Mixed entries.** "You and all creatures within 30 ft. take double damage" is negative for
  everyone in it; "All foes within 100 ft. are teleported adjacent to you" is good or terrible
  depending on the caster. The polarity is authored from the *recipient's* point of view, and the
  card carries a GM **swap recipient** button, same posture as the attack-type pre-select in §4:
  a wrong guess costs one click.

Tagging 100 entries' polarity is a content pass for Patrick, not something to infer.

---

## 4. Triggers

| Trigger | Table | Detection | Phase |
|---|---|---|---|
| Spell attack, confirmed fumble | Spell Fumble | The existing Resolve Fumble button, on an action that is a spell; replaces today's melee/thrown fallback (§4 "Six attack types") | 3 ✓ |
| Spell attack, confirmed crit | Spell Critical | §7.2's Trigger stage: for a spell, "Critical Effect" becomes "Wild Surge" against x2 damage. "If chosen" in the rules maps onto that choice exactly. | 3 ✓ |
| Scroll mishap | Spell Fumble | PF1 rule: only after a failed caster level check (DC scroll CL + 1) for a scroll above your CL, then a failed DC 5 Wisdom check. Manual (quick action); PF1 has no scroll activation check to hook. | 2 |
| UMD failed by 10+ | Wild Surge | Manual, or a roll-requests UMD request with DC that offers the surge on a fail by 10 | 2 / 5 ✓ |
| Counterspell nat 1/20, confirmed | Counterspell Fumble / Critical | Counterspelling itself isn't implemented yet (still a TODO), so the automated trigger waits for it. Manual until then. | 2 / after counterspells |
| Dispel check nat 1/20, confirmed | Wild Surge | **Waiting:** astora-mod's Dispel Magic has a bare Use action, so no dispel check is rolled anywhere to watch. Once one is (an action roll, or a roll request), a nat 1/20 asks for a confirmation (decided 2026-11-18), then offers the surge with the recipient pre-set by the beneficial rule. Manual (quick action) until then. | 2 / later |
| Failed concentration | Wild Surge | A concentration roll request with a DC gives the margin; on a fail, the GM's button asks the spell level and posts the Will save (DC 10 + level + margin); its card offers the surge (failed) or **Cast anyway** (passed). PF1's own concentration roll has no DC, so the sheet roll alone can't drive it. | 5 ✓ |
| Wild magic zone / plane | Wild Surge | Scene Region behavior (a whole plane is a region over the scene): a caster level check (§6 Q1) on each spell, SLA, or item activation inside, or a surge on every one. | 5 ✓ |
| Magic item destroyed | Wild Surge | Any magic item (caster level or aura) whose hit points reach 0, from `weaponDamage` or a hand edit: a GM-whispered card with the offer. | 5 ✓ |

**Entry point first.** A `Wild Surge` quick action (table picker, caster from the canvas selection,
optional target from the GM's target, triggering spell optional for level and school) covers every
row above on day one, the same way §7.1's Fumble quick action and §7.5's resolver do. Automation
then joins that flow; it never forks it.

### 4.1 Surges that arm a watcher

Some results change what the *next* casts do:

- **Wild die** (WS 52): d20 + times already rolled, on every cast; 20+ surges instead and the die goes.
- **Every cast surges** for a minute (SF 100, CF 93, CC 90) or for 1d4 rounds (CF 82–84).
- **Next 1d6 attack spells** roll another Spell Critical (SC 89).
- **This spell's effect replaces the next one** (SF 81), or chains for 1d10 casts (SF 82).
- **Can't cast** that spell or that school (SF 71–76, CF 80–82, CF 92, CF 98).
- **Concentration check to cast anything** (CF 87, CC 83); counter-on-every-cast feedback loop
  (CF 91, CC 88).

(SF = Spell Fumble, SC = Spell Critical, CF / CC = Counterspell Fumble / Critical, WS = Wild Surge.)

These are all "when this actor casts, do X", so they want **one** mechanism: a buff carrying a
`surgeOnCast` flag (mode, count, expiry) that a `pf1PreActionUse` watcher reads on every spell
use. Buff automation already owns the duration, and the wild magic zone is the same watcher with
a region in place of a buff. The "can't cast" family is a warn-and-override per the enforcement
rule (warn, never block).

---

## 5. Build phases

| Phase | Scope |
|---|---|
| **0** | Patrick: paste the corrected article into WA (§2.2), review the polarity draft (`content/surge-polarity-draft.md`). |
| **1** ✓ | **Built 2026-11-18.** `data/surge-pool.json` (224 entries, prose plus `polarity`, `chain`, `pick`) from `tools/import-surge-article.mjs`; `tools/surges-to-tables.mjs` → `data/surges.json`, refusing holes, overlaps, a missing polarity, and endless chains; `validateSurges` in `schema.mjs`, run by `tools/verify.mjs`. |
| **2** ✓ | **Built 2026-11-18, untested in Foundry.** Quick action → d100 roll request → chain expansion → result card with routing, picks, and the GM swap button. See §5.1. |
| **3** ✓ | **Built 2026-11-19, untested in Foundry.** Spell attack fumble and crit hand off to the surge tables, recorded on the attack card; luck reroll on fumble surges. See §5.2. |
| **4a** ✓ | **Built 2026-11-19, untested in Foundry.** The plumbing for mechanics on surge results, the triggering spell's numbers, and the 22 entries that are plain damage, conditions, or saves. See §5.3. |
| **4** | Mechanics bolted onto entries one by one (conditions, buffs, damage, saves) and the generators: summon monster list, magic item tiers, metamagic, poison, plane. Random spell and potion come from the random spell feature (Q9), which is a prerequisite for the entries that use them. |
| **5** ✓ | **Built 2026-11-19, untested in Foundry.** Zones, buff sources (the §4.1 watcher's surge modes), UMD, concentration, destroyed items. Dispel and counterspell wait on their checks. See §5.4. |

### 5.1 How phase 2 was built

- **Only the first die is the player's.** The caster's player rolls the d100 from a roll request
  (same flag-plus-global-hook pattern as the fumble draw, so a GM reload loses nothing). Chain draws
  and picks are rolled GM-side when it lands and shown as one Dice So Nice throw. A chain averages
  1.2 results, and a request per extra die would be a click per die the player can't influence.
- **Caster** = the canvas selection (as the fumble quick action), **target** = the GM's first
  target that isn't the caster, optional. With no target, a result routed to the target says "the
  target (none recorded)" and the GM can swap it.
- **Routing choice in the dialog** applies only to a draw straight on the Wild Surge table:
  caster (concentration, zones, items, scrolls, UMD), fumble-style (dispel nat 1), or
  critical-style (dispel nat 20). The other four tables route their own Wild Surge draws.
- **Always a card of its own.** Phase 3 records spell crits and fumbles onto their attack cards
  through the same renderer (the flag became a list then, §5.2).
- **The swap button is drawn by the renderer itself** (GM only), not a stored card-button
  descriptor: it toggles state the result already holds. Players see who a result lands on, not
  its polarity.
- **Not yet:** mechanics (no surge entry has any until phase 4, so there is no Apply). The luck
  reroll came in phase 3 (§5.2).
- Verified in a jsdom harness with the real catalog (routing, picks, swap, escaping, player view);
  not yet run in Foundry.

### 5.2 How phase 3 was built

- **What counts as a spell attack:** an attack from a `spell` item (SLAs are spells in PF1, Q10) or
  a `consumable` of subtype scroll, wand, or staff. Decided from the live item, so a spell card
  posted before phase 3 resolves as a spell too. A supernatural blast (a feature with `rsak`) is not
  a spell and keeps the weapon tables. `game.criticalEffects.surges.isSpell(item, action?)`.
  A pf1-magic-equipment staff (equipment with `flags.pf1-magic-equipment.staff`, 2026-12-10) counts
  from its spell actions only (each marked `flags.pf1-magic-equipment.staff = { row, ... }`); its
  quarterstaff attack keeps the weapon tables. Without the action, a staff counts as a spell item.
- **Fumble:** no new button. `inferAttackType` returns `spell`, and the Resolve Fumble dialog lists
  **Spell (Wild Surge)** as a seventh choice beside the six weapon tables, pre-selected for a spell.
  Picking it posts a Spell Fumble draw with the caster as the card's token and the defender as the
  target, recorded onto the attack card. A wrong guess either way costs one click, as before.
- **Crit:** the same `resolve-crit` button (so immunity marking and §7.8's late offer and withdraw
  need nothing new), labeled **Spell Critical** for a spell. A click opens a plain prompt, not the
  crit dialog: **Wild Surge** / **Critical Damage** / **Both** / **Weapon Critical Effect**. Damage
  goes through the deferred critical damage (§9 of DESIGN.md); the surge through `startSurgeDraw`;
  the last opens the usual resolution. The dialog's Location, Power, and Result stages pick from the
  weapon tables and a surge has none of them, so routing a spell through it would have been a
  window with one useful question. The button stays after use, like the weapon crit's.
- **Several surges per card:** a multi-ray spell can fumble one ray and crit another, so the flag is
  now `surgeResults`, a list, one block each in the order they landed. Phase 2's single
  `surgeResult` is still read, and converted on its next write.
- **Luck, decided by the rules:** "Spells with attack rolls follow the same rules as physical attacks
  for critical effects, ... interacting with luck points in the same fashion." So a surge drawn on
  Spell Fumble or Counterspell Fumble (from any way in) offers the caster's owner **Spend Luck:
  Reroll**, as §4's weapon fumble does: a fresh d100, the whole tree re-expanded, the new result
  taken. Crit tables and the Wild Surge table get no offer. The shared helpers moved to
  `flow/luck.mjs`.
- Verified in a jsdom harness with the real catalog (spell detection, the fumble dialog's spell
  branch, both surges on one card, crit routing, swap per block, the player's luck reroll through
  the GM socket, the legacy flag); not yet run in Foundry. Critical damage on Both needs a real PF1
  action and was not exercised.

### 5.3 How phase 4a was built

- **The triggering spell** travels on every draw as `spell: { name, uuid, level, cl, dc }`. A spell
  attack reads it from the live action (`getRollData()` for `sl` / `cl`, `getDC()`), so it is the DC
  that cast had. The quick action has three optional number fields. Damage formulas use `@sl` and
  `@cl` (on top of the caster's roll data); a save may be authored `dc: "spell"`.
- **Missing numbers don't roll as zero.** An entry whose damage needs `@sl` or `@cl` the draw lacks
  keeps its prose and says what is missing; a `dc: "spell"` save with no DC is printed without a
  number and noted the same way.
- **New entry fields** (in `surge-pool.json`'s `_content`, validated by `validateSurges`):
  `recipient` (caster | target) for the four crit/fumble tables, where the text says "you" or "the
  target" (Wild Surge entries route by polarity instead); `area: true` for effects on everyone in an
  area.
- **Each result node gets the fumble machinery** (`resolveExecution`, `attachExecution`,
  `renderExecution`): the same damage rows, Apply button, and embedded save. Its scope is
  `ce-surge-n-<resultId>-<index>` (a class on the node), which names its button mounts and its save
  slot, so two results on one card never collide. `saveSlotFor` returns a surge scope as its own slot.
- **Area effects** (`area: true`) apply conditions and buffs to the **selected tokens**
  (`recipient: "selection"` in the execution, a new mode in `effect-apply.mjs`), print the DC
  instead of embedding one save, and their damage rows already hit the selection.
- **Swap** re-aims the node's apply buttons and, if nobody has rolled it yet, re-posts its save to
  the new party. **The luck reroll** clears the old result's buttons and saves first, and anything
  used on a result (a button or a damage row) withdraws its luck offer, as with weapon fumbles.
- **The 22 entries:** sf-backlash, sf-fleeting-revelation, sc-lightning-arcs, sc-psychic-feedback,
  cf-backlash-stun, cf-violent-collapse, cf-staggered, cf-arcane-flash, cf-energy-line,
  cf-counter-burst, cc-violent-collapse, cc-arcane-flash, cc-spell-burst, ws-potted-plant,
  ws-flatulence, ws-revelation, ws-lightning-arcs, ws-life-drain, ws-gem-spray,
  ws-mass-invisibility, ws-mass-improved-invisibility, ws-statue-decoy. Only the plain part of each
  is mechanized; the rest of its text (the Wisdom bonus after a revelation, life drain's healing,
  the gems' value) stays prose beside it.
- **What is left for phase 4** is mostly buffs: about 160 entries are bespoke (forms, polymorphs,
  "+4 on saves against", DR, speed, size, appearance) and want buff items authored in astora-mod
  and reviewed, plus the generators. Slow has no PF1 condition (cf-slowed, cc-slow-target), and
  ability damage outside Str/Dex/Con has no damage type (sf-ability-damage), so those wait for buffs.
- Verified in a jsdom harness (scratchpad `surge-phase4.mjs`); not yet run in Foundry.

### 5.4 How phase 5 was built

- **Every trigger ends in an offer** (`surge-offer.mjs`): a GM-only **Roll Wild Surge** button
  carrying the caster, table, routing, and spell, which starts the same draw the quick action does.
  Never the surge itself (no automatic outcomes), and never a blocked spell (warn, don't block).
- **Sources** (`wild-magic.mjs`): a Scene Region behavior `pf1-critical-effects.wildMagic`
  (`mode` check | always, `dcBonus`, `items`), and a buff flag `flags.pf1-critical-effects.wildMagic`
  (`mode`, `dcBonus`, `table`, `attackOnly`) set from a **Wild Magic** section on the buff's Advanced
  tab. A plane is a region over the whole scene, so there is no separate scene flag.
- **What counts:** a spell (SLAs included, Q10), a scroll, wand, staff, potion, or rod, or any item
  with a caster level whose action isn't a weapon attack (a magic sword's swing is not an
  activation). Zones may exclude items; buffs apply to spells only.
- **One surge per cast:** an always source beats a check, the hardest DC stands among checks
  (DC 15 + spell level + bonus), and a spell split over several sequential-attack cards is checked
  once.
- **The flow:** the caster's client stamps the call on the card in `pf1PostActionUse`; the active
  GM's `updateChatMessage` either offers (always) or embeds the check (roll-requests
  `type: "spellcasting", key: "cl"` for a spell, `type: "dice"` `1d20 + item CL` for an item) on slot
  `ce-wild-magic`, NPCs auto-rolled. `rollComplete` on that slot records pass/fail and offers on a
  fail; `resultAmended` (a luck reroll) re-settles, withdrawing or restoring the offer. A surge from
  the offer records on the spell's card with the spell's numbers.
- **UMD, concentration, items** (`surge-triggers.mjs`) read roll-requests' `rollComplete`: a
  `skill`/`umd` request with a DC failed by 10+; a `spellcasting`/`concentration` request with a DC
  failed, whose GM button asks the spell level and posts the Will save as its own request (flagged);
  that save's result offers the surge or **Cast anyway**. Destroyed items: `preUpdateItem` marks an
  intact magic item whose hp is being set (the mark rides the update's options), `updateItem` on the
  GM whispers the card when it lands at 0, so re-saving a broken item doesn't repeat.
- **Not built, from §4.1:** the wild die (WS 52), the "can't cast that spell / school" family (a
  warn-and-override, not a surge), "concentration check to cast anything", the counter feedback
  loop, and "this spell replaces the next one". A count ("the next 1d6 attack spells") is the
  buff's duration or the GM removing it; the flag has no counter.
- **Known gaps:** a caster with several spellbooks is asked which book by roll-requests' CL check;
  Lucid Dreamer's +2 against wild magic is added by hand in the roll. Influence Wild Magic came
  after (Q12).
- Verified in a jsdom harness (scratchpad `surge-phase5.mjs`): DCs, mode precedence, attack-only,
  the embed, pass/fail and amended results, the offer posting the d100, UMD at 10 vs 9, the
  concentration chain, and the destroyed-item card not repeating. Not yet run in Foundry; the region
  behavior's config sheet and `TokenDocument#regions` are untested.

### 5.5 Instead of the spell, or in addition (built 2026-11-19, untested)

Patrick: "it should be a fairly standardized option with surges to be instead of or in addition to
spell resolution, it'll probably come up a lot." He chose where it is set and what it does:

- **`resolution: "addition" | "instead"`**, carried on the draw (`startSurgeDraw`, `offerSurge`) and
  stored on the result. Null for a surge with no spell behind it (the quick action, a destroyed item),
  which shows nothing.
- **Trigger defaults:** spell attack fumble and crit, in addition (the attack stands; the crit's surge
  replaces the critical damage, not the spell). Failed concentration: save failed, instead (the spell
  is lost); passed and pressing through, in addition. UMD failed by 10, instead (the activation
  failed).
- **Sources:** zones (behavior field) and wild magic buffs (section select) have **The surge comes**,
  defaulting to in addition (Q11). One surge per cast, so the winning source's setting stands.
- **Results win:** an entry with `resolution: "instead"` makes its result instead whatever the
  trigger said. Today sc-minor-item, sc-medium-item, sc-major-item ("The spell does not take effect,
  but…"). A luck reroll starts again from the trigger's default (`baseResolution`).
- **What instead does** (Patrick: mark it): the result shows "Instead of the spell"; when it is
  recorded on the spell's own card, that card gets a banner and its own rows and buttons are dimmed
  (CSS only, still clickable: warn, don't block). The GM's **Flip** on the result switches it either
  way, and the banner follows.
- Not yet carried by anything: the wild die (WS 52, "instead of casting the intended spell") is a
  §4.1 watcher, still unbuilt; when it is, its surges are instead.
- Verified in the phase 5 harness (an "instead" zone marking and un-marking the card, a spell crit's
  "in addition" overridden by Spell Critical 85).

Phases 1–3 need no new architecture; 4 is ongoing content work like the crit pool; 5 is where the
new hooks live.

---

## 6. Questions

All decided except Q7, which waits on counterspells being built. Q11 and Q12 were raised by phase 5
and decided 2026-11-19.

1. **Zone check: DECIDED, caster level check.** Three rules disagreed: Wild Surge said a *Will
   save* at a set DC, Planar Traits a *caster level check* DC 15 + spell level (Lucid Dreamer's
   +2 only works against that), and Influence Wild Magic a *concentration check*. The caster
   level check applies everywhere, with a per-zone DC modifier for "strength" and "always" for
   the least stable. The corrected Wild Surge article now says caster level check (linked to the
   WA Caster Level article). Influence Wild Magic's "concentration check" still needs rewording
   in its WA page and the astora-mod `spells` pack.
2. **UMD surge table: DECIDED, straight to the Wild Surge table.** (The UMD article could say
   so.)
3. **Scroll mishap: DECIDED, PF1 rule.** The mishap's DC 5 Wisdom check follows only a failed
   caster level check for a scroll above your CL. The corrected article says so. (UMD failures
   are separate: fail by 10+ rolls on the Wild Surge table.)
4. **Neutral and mixed polarity: DECIDED** (§3). Neutral to the caster; mixed authored from the
   recipient's view with a GM swap button.
5. **Reroll on a reroll: DECIDED, expands, no cap** (§2.3 has the odds).
6. **Dispel confirmation: DECIDED, required**, as with counterspells and crits. The corrected
   article says so.
7. **Counterspells: OPEN.** Counterspelling isn't implemented yet; its trigger is built after it.
8. **Advantage / disadvantage: DECIDED, use what exists.** It is a setting rule and PF1's
   fortune/misfortune. Two mechanisms already cover it:
   - **roll-bonuses Fortune / Misfortune** (`forks/ckl-roll-bonuses/src/bonuses/fortune-handler.mjs`):
     boolean flags on a buff for ability checks, attacks, BAB, CL, CMB, concentration, initiative,
     saves, skills, or everything (`fortune` / `misfortune`). Lasts as long as the buff does. WS 20 and
     71 are a 1-minute buff with the all-rolls flag.
   - **astora-mod Lucky / Unlucky** (`luck-hero/luck-usage-dialog.mjs`): one-shot, consumed by the
     next d20.

   The gap is **WS 61–64**: advantage or disadvantage on *other creatures'* saves against the
   recipient's spells. That is keyed to the spell's caster, not the roller, so neither mechanism
   covers it. Proposed: a small addition in astora-mod beside the Lucky/Unlucky d20 override (it
   already intercepts every d20): a save rolled from a spell's card checks the *caster* for a
   "saves against my spells" fortune/misfortune flag. Built in phase 4.
9. **Random spell pool: DECIDED.** Level is the lowest on any class list (`learnedAt`); pool is
   astora-mod's `spells` pack only; an SLA uses the spell it copies.
   **Moved out (2026-11-19):** random spells, potions, and scrolls become their own feature with a
   filter API (class, school, descriptors, range, target type, and so on), possibly a standalone
   mod, built for this and for later features (backlog b-2daab583; design in
   `mods/pf1-random-spells/DESIGN.md`). Phase 4's generators call it
   rather than growing their own. The WA article's 11 random generators (spells by level, potions)
   were never downloaded into the database; the new feature replaces them.
10. **SLAs and psionics: DECIDED.** SLAs surge exactly as spells. **Psionics are out**: Patrick
    expects a separate, parallel system for psionic crits, fumbles, and surges. The "dispel
    magic/psionics" wording stays in the article for that future system.
11. **Zone surge: DECIDED (2026-11-19), in addition to the spell by default.** The article says a
    zone "has a chance of triggering a wild surge"; Influence Wild Magic's "fails a caster level check
    to cast a spell normally" could read as instead. Patrick: in addition, "for now", then asked for it
    to be a standard option on every surge (§5.5): a zone's or buff's **The surge comes** setting
    defaults to in addition.
12. **Influence Wild Magic: DECIDED (2026-11-19), automated.** A buff's Wild Magic section has **Roll
    twice, choose one** (`choose` in the flag). A surge with `origin: "wildMagic"` (from a zone's or a
    wild magic buff's offer) whose caster has such a buff active rolls a second d100 GM-side when the
    first lands; the request card gets a **Keep N: name** button per total for the caster's owner (and
    the GM), and the kept total is expanded and recorded, its header reading "82 (chosen from 7, 82)".
    Only the kept one's chain dice are rolled. Scoped to wild magic as the spell's text is; spell
    attack crits and fumbles roll once.

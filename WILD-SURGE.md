# Wild Surge – Design Plan

Status: **design only, nothing built** (opened 2026-11-17). Companion to [`DESIGN.md`](DESIGN.md);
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
tools/
  surges-to-tables.mjs     ← surge-pool.json → surges.json
src/
  wild/
    surge-flow.mjs         ← GM-side orchestrator: draw, chain, route, record
    surge-chain.mjs        ← pure: expands "roll again / roll twice" into a draw plan
    surge-triggers.mjs     ← spell crit/fumble, concentration, dispel, zone, cast-watchers
    surge-pickers.mjs      ← random spell / monster / item / metamagic generators
```

`surge-chain.mjs` sits with `resolve/` in spirit: pure and synchronous, testable from the console.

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

### 2.1 They're peers, so the fumble pool fits as is

As with fumbles (§4 "No rank"), the d100 picks *which* result, not *how bad*. The bands are
weights: "roll on the Wild Surge table" takes 20 faces of Spell Fumble because it's the common
case, not because it ranks below a body swap. So `surge-pool.json` is `fumble-pool.json` with
`tables` in place of `attackTypes` and `faces` carrying the width. One entry tagged for several
tables covers the repeats (the summons, Time Stop, the dispel-on-self, "every offensive spell
targets you").

```jsonc
{ "id": "summon-hydra", "name": "Hydra",
  "tables": { "spellFumble": 1, "spellCritical": 1 },   // faces per table
  "polarity": "negative",                                 // §3
  "text": "<p>…</p>", "conditions": [], "buffs": [], "damage": [], "save": null,
  "chain": null, "pick": [ … ] }                          // §2.3, §2.4
```

Per-table text differences (the hydra is hostile on Fumble, friendly on Critical) are either two
entries or a `textBy` override. Recommend two entries: the generator stays dumb.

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
on the card. A depth cap (proposed 4) stops a run of rerolls from spinning; past it, the leaf
reads "the surge fizzles". Whether a chain entry can draw *itself* on a reroll is §6 Q5.

### 2.4 Inline sub-rolls: `pick`

About 15 entries embed a second die: 1d8 damage type, 1d10 animal form, 1d6 item category,
1d4 hydra type, 1d10 goo, d6 gravity direction. Without help the card says "roll 1d8: 1=slashing
…" and someone rolls it by hand. A `pick` field holds the formula and the labels; it is rolled when
the result lands and the card shows **Fire**, not "4". Plain number rolls in the text ("stunned
1d4 rounds") stay as PF1 inline rolls.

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
| Spell attack, confirmed fumble | Spell Fumble | The existing Resolve Fumble button, on an action that is a spell; replaces today's melee/thrown fallback (§4 "Six attack types") | 3 |
| Spell attack, confirmed crit | Spell Critical | §7.2's Trigger stage: for a spell, "Critical Effect" becomes "Wild Surge" against x2 damage. "If chosen" in the rules maps onto that choice exactly. | 3 |
| Scroll mishap | Spell Fumble | Manual (quick action). PF1 has no scroll activation check to hook. | 2 |
| UMD failed by 10+ | Wild Surge | Manual, or a roll-requests UMD request with DC that offers the surge on a fail by 10 | 2 / 5 |
| Counterspell nat 1/20, confirmed | Counterspell Fumble / Critical | Depends on how counterspells are rolled at the table today (§6 Q7). Manual first. | 2 / 5 |
| Dispel check nat 1/20 | Wild Surge | `dispel magic` actions roll a CL check; a nat 1/20 on it offers the surge with the recipient pre-set by the beneficial rule. No confirmation in the text (§6 Q6). | 5 |
| Failed concentration | Wild Surge | A concentration roll request with a DC gives the margin; on a fail, chain the Will save (DC 10 + level + margin), then offer **Lose the spell** / **Press through (surge)**. PF1's own concentration roll has no DC, so the sheet roll alone can't drive it. | 5 |
| Wild magic zone / plane | Wild Surge | Scene Region behavior, or a scene flag for a whole plane: a caster level check (§6 Q1) on each spell, SLA, or item activation inside. | 5 |
| Magic item destroyed | Wild Surge | `fumble-special` `weaponDamage` already writes item HP; an item with an aura dropping to 0 offers the surge. Manual for everything else. | 5 |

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
| **0** | Patrick: answer the rest of §6, paste the corrected article into WA (§2.2), tag polarity. |
| **1** | `surge-pool.json` transcribed from the article (prose only, plus `polarity`, `chain`, `pick`), `surges-to-tables.mjs`, linter. One-time import tool reading `content/wild-surge-article.bbcode`. |
| **2** | Quick action → d100 roll request → chain expansion → result card(s) with routing and picks. Fully usable by hand. |
| **3** | Spell attack fumble and crit hand off to the surge tables. |
| **4** | Mechanics bolted onto entries one by one (conditions, buffs, damage, saves) and the generators: random spell of level + school, summon monster list, magic item tiers, metamagic, potion, poison, plane. |
| **5** | The remaining triggers (concentration, dispel/counterspell, zones, item breaking, UMD) and the §4.1 cast watcher. |

Phases 1–3 need no new architecture; 4 is ongoing content work like the crit pool; 5 is where the
new hooks live.

---

## 6. Questions

Q1, Q2, and Q4 decided 2026-11-18; the rest are open.

1. **Zone check: DECIDED, caster level check.** Three rules disagreed: Wild Surge said a *Will
   save* at a set DC, Planar Traits a *caster level check* DC 15 + spell level (Lucid Dreamer's
   +2 only works against that), and Influence Wild Magic a *concentration check*. The caster
   level check applies everywhere, with a per-zone DC modifier for "strength" and "always" for
   the least stable. The corrected Wild Surge article now says caster level check (linked to the
   WA Caster Level article). Influence Wild Magic's "concentration check" still needs rewording
   in its WA page and the astora-mod `spells` pack.
2. **UMD surge table: DECIDED, straight to the Wild Surge table.** (The UMD article could say
   so.)
3. **Scroll mishap wording.** The Wild Surge page triggers on any failure to activate a scroll;
   PF1 RAW's DC 5 Wisdom check follows only the *caster level check* for a scroll above your CL.
   Which failure is meant? (UMD failures are covered separately by its fail-by-10 rule.)
4. **Neutral and mixed polarity: DECIDED** (§3). Neutral to the caster; mixed authored from the
   recipient's view with a GM swap button.
5. **Reroll on a reroll.** When "reroll twice on this table" draws "reroll three times", does it
   expand, or is a chain entry rerolled away?
6. **Dispel confirmation.** Counterspells confirm; the dispel paragraph doesn't say. Intentional?
7. **How counterspells are rolled today** at the table, so phase 5 knows what to hook.
8. **Advantage / disadvantage** (WS 20, 61–64, 71). PF1 has none; luck spends grant it in
   astora-mod. Reuse that mechanism for a 1-minute buff, or translate to a flat ±?
9. **Random spell pool.** "Same level and school": level on which list (lowest `learnedAt`, any
   class)? From astora-mod's `spells` pack only? The WA random generators are per level, not
   per school.
10. **SLAs and psionics.** The planar trait surges SLAs, and the dispel rule names psionics. Do
    power attack rolls crit/fumble into surges? Does an SLA's spell attack?

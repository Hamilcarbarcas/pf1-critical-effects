# Critical Effects

A critical hit and fumble effect system for Pathfinder 1e on Foundry VTT.

The module describes what happens when a blow lands badly — broken bones, severed fingers,
dropped weapons — and supplies the machinery to draw the right result at the table, write it onto
the chat card, and apply its mechanics to the target.

Content is **prose-first**: an effect that has nothing but a name and a paragraph is fully usable.
Mechanics are attached to entries one at a time, and their absence never degrades a resolution —
you always get a named result with its description on the card.

## Requirements

| | Module | Without it |
|---|---|---|
| **Foundry** | v14 | – |
| **System** | `pf1` (v12.2+) | – |
| **Required** | `lib-wrapper` | The module does not function. |
| **Required** | `pf1-roll-requests` | Resolutions cannot post their dice. Its *embedded requests* API is what puts a save on a result card; an older copy still works, and the save shows as a printed DC to be rolled by hand. |
| **Recommended** | `pf1-bleed-effects` | Everything runs; the bleed an effect describes ("2d6 bleed") stays prose and has to be tracked and rolled by hand. |
| **Recommended** | `astora-mod` | Everything runs; effects that use its buff automation can't offer their apply-buff button, and luck can't be spent on a fumble. |
| **Optional** | `ckl-roll-bonuses` | Two fumble buffs need their roll-bonuses target set by hand. |

## Astora Homebrew rules

One setting, **off by default**, enables everything in this module that changes how other rules
work. Right now that means [dedicated healing](#dedicated-healing); anything non-RAW added later
sits behind the same switch. [pf1-bleed-effects](https://github.com/Hamilcarbarcas/pf1-bleed-effects)
carries an identically-named setting for its own house rules, and the two are meant to be set
together — its Deep Bleed rule is built on this module's dedicated healing and needs both switched
on. Turn on only one and you'll get a warning at startup rather than a rule that silently doesn't fire.

Almost everything else here is an interpretation of critical hits rather than a rule out of the
book, so this switch is deliberately *not* a master switch over the module. It covers the parts a
table running closer to RAW would want gone. **Defer critical damage** is likewise its own
independent setting — it rewires PF1's attack pipeline and needs a reload, which is worth finding
and reasoning about on its own rather than buried under something broader.

**Turning it off stops new obligations, not existing ones.** No new condition can be given a
healing threshold and no new deep bleed is inflicted, but anything already part-way through
recovery keeps its allocation dialog and can still be paid off. Switching off a house rule should
never strand a character with a wound the rules can no longer close. A GM who wants those gone too
removes the buff, or forces the bleed with `pf1BleedEffects.clear(token, { force: true })`.

## What works today

### Fumble resolution

1. Rolling a **natural 1** on an attack gives it a confirmation roll on the attack card. With
   **Defer critical confirmation** on (the default), that's a **Roll** button for the attacker to
   click; see [Rolling the confirmation](#rolling-the-confirmation).
2. Once the confirmation is rolled, a GM-only **Resolve Fumble** button appears on the card. The confirmation roll is shown but
   not interpreted — whether it saved you is the GM's call, so the button is always available on
   a natural 1 and simply goes unused when the confirmation was good.
3. Clicking it asks which table to draw from. The attack type is pre-selected from the weapon:
   natural attacks use the natural table, thrown attacks the thrown table, crossbows the crossbow
   table, other ranged weapons the bow table, unarmed strikes the unarmed table, everything else
   melee.
4. A `1d20` roll request is posted for the fumbling token. **The player clicks to roll it** — the
   card shows the flavor line and the button only, not the table, so the nineteen fumbles that
   didn't happen stay unspoiled. The result still arrives as the entry's name rather than a
   number.
5. Whenever that roll comes in, the result is written back onto the original attack card — its
   name, the conditions it inflicts, and its description. The GM doesn't have to be waiting on it,
   and a reload in between doesn't lose it.

The button offers, it never decides. Every natural 1 gets one, and ignoring it is a normal
outcome rather than a missed step.

**One fumble per attack card.** A full attack with two natural 1s gets one button and one draw.

#### What a fumble result can do

Most results are a condition (Prone, Off Balance, Reeling Attack…) with an **Apply** button, or
prose for the GM to run (Overextended, Riposte, Snapped String…). A few act on the attack itself,
each with a GM-only button on the result:

- **Ally Struck / Wrong Target** — opens a list of creatures to mark as eligible, and one of them is
  attacked at random with the same weapon: a real attack, with a fresh roll, that can crit but
  cannot fumble, and spends no ammunition. Melee, unarmed and natural attacks pre-check whoever is
  in reach; for bows, crossbows and thrown weapons, mark whoever you judge is in the line of fire.
- **Damage Self / Like Hitting a Wall** — the attack's damage (or its minimum) is rolled onto the
  result and applies to the fumbler as **nonlethal**.
- **Weapon Takes Damage / Weapon Broken** — the weapon loses the attack's damage less its hardness,
  or drops to half its hit points; PF1 treats a weapon at half or less as broken.
- **Weapon Stuck** — the fumbler gets *Weapon Lodged* and the usual free pull / let go buttons.

These need the attack card behind them. A fumble drawn by hand only says what should happen.

#### Spending luck on a fumble

With astora-mod, a player whose character has luck points gets a **Spend Luck: Reroll** button on
their fumble result. It spends a point, rolls the d20 again, and replaces the result — and the new
result has to be kept. The offer disappears once anything on the result has been used.

#### Buffs the fumble tables deliver

Four results deliver a buff from the *Critical Effect Buffs* compendium:

| Buff | Goes to | Effect |
| --- | --- | --- |
| **Strained Shoulder** | the fumbler | -2 on attacks until 10 points of dedicated healing, or a DC 15 Heal check from its **Treat with Heal** action |
| **Bruising Attack** | the fumbler | -2 with the natural attack that fumbled, for 1 minute |
| **Telegraphed Moves** | the *defender* | +2 on attacks against the fumbler until combat ends (with pf1-automatic-triggers; otherwise switch it off by hand) |
| **Horrific Facial Scar** | the fumbler | disadvantage on Bluff, Diplomacy, Disguise, and Perform checks, advantage on Intimidate, for 1 month |

All but Strained Shoulder need
[ckl-roll-bonuses](https://github.com/dmrickey/fvtt-ckl-roll-bonuses) for their effect. With
it, Telegraphed Moves gets its token target set to the fumbler, and Bruising Attack gets its item
target set to the natural attack that fumbled; without it, you're told to set them by hand.

#### Drawing a fumble by hand

The **Fumble** quick action in pf1-roll-requests does the same thing with no attack card behind
it — a house rule, a hazard, an attack rolled before the module was watching, a fumble the GM
simply decides has happened.

**Select the fumbling token first**; the draw is posted to it, and the quick action says so rather
than guessing if you haven't. It then asks which table to draw from — nothing to infer the attack
type from here, so the list opens on its first entry — and posts the same `1d20` request the
button does, for the same person to click.

Because there is no attack card to write the result onto, the draw **posts a card of its own**
when it lands, carrying the fumbler's name and then the usual result block. It is the same block an
attack card gets, rendered by the same code.

The fumbler comes from the canvas selection rather than roll-requests' actor prompt on purpose:
that prompt lists assigned player characters and player-owned NPCs, so the creature that most
often fumbles — a monster, or an unlinked mook — would never appear in it.

### Confirmation rolls ignore the d20 override

PF1's attack dialog lets you replace the d20 with any formula — `20` for an auto-hit, `2d20kh` for
a re-roll effect. That override applies to the **attack**, not to the confirmation that follows it:
both the fumble confirmation and the critical confirmation are rolled with a plain `1d20`, keeping
all the attack's bonuses.

Otherwise a manual `20` would confirm every critical automatically and `2d20kh` would confirm with
advantage — one override paying for two rolls. This is unconditional; say so if you'd rather it
were a setting.

### Rolling the confirmation

With **Defer critical confirmation** on (the default), a critical threat or a natural 1 doesn't
roll its confirmation straight away. The confirmation cell on the attack card holds a **Roll**
button instead, for the attacker's owner or the GM; everyone else sees *Pending*.

- **The dialog follows PF1's own rule.** If your *Skip Action Prompts* setting is on, the click
  rolls at once; if it's off, you get the usual roll dialog for a situational bonus or a d20
  override. **Shift-click** does the opposite of your setting.
- **Every confirmation bonus still applies**, because the confirmation is built when the attack is
  made, just rolled later. Conditionals ticked in the attack dialog, flanking, roll-bonuses
  targets, and so on all carry over.
- **Each explosion gets its own roll.** A confirmation that threatens again explodes right then:
  the next confirmation's dialog opens straight away, filled in with whatever you used last time
  (situational bonus, d20 override). Change it or not, and roll. If you skipped the first dialog,
  the explosions skip theirs too. Closing an explosion's dialog ends the chain there. Explosions
  still need **Defer critical damage**, as described under
  [Critical explosion](#critical-explosion).
- **The GM's Critical Effect and Resolve Fumble buttons wait for it.** They appear once the
  confirmation is on the card, so a resolution always sees the explosion count.
- **Once rolled, it looks like any confirmation.** The button gives way to the result, drawn the
  same as the attack roll beside it (Little Helper's enriched style included, if you use it).

A bonus to confirmations only needs nothing from this module: give a buff or feat a change with
target **Critical Confirmation**, fill in the action's **Critical Confirmation Bonus**, or add a
conditional modifier on **Attack → Critical Confirmation**. With ckl-roll-bonuses, its Conditional
Modifiers bonus can do the same with a target attached.

Turn the setting off to have confirmations roll with the attack as PF1 does. Requires a reload.
It does nothing when PF1's *Critical Confirmation Rolls* setting is off (armor as DR), since
there's no confirmation roll then.

### Critical hits

Threatening a critical puts a GM-only **Critical Effect** button on the attack card, once its
confirmation has been rolled. It opens a resolution dialog built from the live action — target,
size, anatomy, damage type and multiplier all read for you — and from there it works exactly like
the manual resolver.

To resolve it against someone else, select their token and click **Use Selected Token** in the
dialog's first window. Size, creature type, limbs and critical immunity are read again from the new
target, and the effect's save and buttons go to it.

The button appears on a **threat**, not a confirmed hit. The confirmation is rolled and shown but
never interpreted: deciding whether it landed means reading a target's AC, which is unavailable or
ambiguous often enough that a wrong automatic answer costs more than a button you ignore. A natural
1 is explicitly *not* a threat, so a fumble and a critical are never both offered on one attack.

If the attack's d20 is rerolled after the card posted (astora-mod's Good Fortune, for instance), the
buttons follow the new roll. A reroll into a threat or a natural 1 gets a confirmation **Roll**
button, the same as a fresh attack, and the **Critical Effect** or **Resolve Fumble** button once
it's rolled (at once, with **Defer critical confirmation** off). A reroll out of one takes that
attack's button away; when one button covers several attacks, say two natural 1s in a full attack,
it stays until the last of them is gone. Critical damage for a threat that only appeared on the
reroll isn't drawn on the card, since the card has no critical column.

The dialog is yours alone. What the table sees is the dice — Location and Power go out as roll
requests for the **attacking player** to click, each carrying its table so they can read what their
result bought:

- The **location chart is built for the target first**. A four-limbed dragon's card reads "Wing"
  where a wolf's reads "Leg" and an ooze's reads "Torso" for the same face, because the chart is
  generated from that creature's own limbs rather than shared and patched up afterwards.
- The **Power roll indexes straight into the effect table** for that damage type and body part —
  the number rolled *is* the row, 1 mildest to 12 worst, with 0 or less as no effect and 13+ as
  row 12 plus a Fortitude save at a DC equal to the total.

#### Damage that doesn't land anywhere

Only **bludgeoning, piercing and slashing** roll a hit location. Fire, cold, electricity, acid,
sonic, force, positive and negative energy arrive as a wash rather than as a blow, so there is
nothing for a location roll to mean and no called shot to make.

They still vary by **creature type** — burning a humanoid is not burning an ooze — so each has one
effect table per anatomy instead of thirteen. In the dialog the Location stage becomes **Target**:
it still asks for the creature type and the damage type, and then simply continues. There is one
roll instead of two, and the result reads as "Scorched · row 7" with no body part in it.

The **13+ result** follows the same logic. A weapon critical past row 12 is named by the body part
it took — an arm torn away is an arm torn away whether a sword or a mace did it — while these are
named by the damage type, because burned to ash and blasted apart are not the same death. One
mortal result per damage type, shared across all three creature types.

#### Critical explosion

When a critical confirmation is *itself* a threat, Critical Power goes up a grade and the
confirmation is rolled again — repeating until one doesn't threaten. Those dice roll with the
confirmation (with the attack, or when its **Roll** button is clicked), not in the dialog, and the
attack card reports **Critical Explosion ×N** under the attack. Click that bar to see each re-roll.

It only ever fires on attacks: it reads the confirmation roll, which only exists in PF1's attack
pipeline, so skill checks and saves can't reach it. Combat maneuvers don't confirm crits and so
can't explode either, and a natural 1 never explodes. Tied to the **Defer critical damage** setting
below, so a world not using this system sees no change to its criticals at all.

#### The GM's controls

The automation infers a lot, and some of it can be wrong, so each stage lets you correct what it
inferred rather than making you cancel and start over:

- **Location** (or **Target**) — the creature type, its **limb layout**, and the damage type, all of
  which decide which tables get used. See [Hit location](#hit-location) for what the layout does.
  The limb layout and the location buttons only appear for the three damage types that roll a
  location; everything else gets a **Continue** instead.
- **Power** — the grade, as a dropdown, and a free-text modifier (`+1`, `-2`). Picking a grade sets
  it *absolutely*: whatever the size difference and the explosions did, the pool becomes the one
  you named. The field is labelled with the **total** flat modifier, which is not the same as what
  you type in it — the total also carries the size gap, ladder overflow and the target's critical
  immunity.
- **Result** — a dropdown of the same fourteen rows the player rolled against, so a result can be
  changed to any of them before it is committed.

The readout at the top of the dialog shows the **Power** line's whole derivation, so nothing about
the pool has to be taken on trust:

```
POWER   Glancing 1d4-1
        Solid (×2) → Glancing (light weapon −1)
        Modifier  size +1, crit immunity −2
```

The first row is the grade the crit multiplier bought, then whatever moved it and by how much; the
second names every point of the flat modifier. Each row appears only when it has something to say —
an unmodified ×2 one-handed weapon against a same-size target shows neither. Tier shifts that
*cancel* are still listed, because a light weapon and a confirming threat are two facts about the
critical rather than none. The same two rows appear in the standalone resolver's live preview.

Pressing **Confirm Result** is what commits: the effect is written onto the attack card with its
name, conditions and description, any deferred critical damage is rolled then and not before, the
roll-request cards come down, and the dialog closes.

The request cards stay in chat for the whole resolution rather than vanishing as soon as their
number arrives, so the table can still see what was rolled and against what while you're working.
Cancelling the dialog kills the process, so its cards go too.

Resolution state lives in the window, not in the world. Closing it or reloading abandons the
resolution; re-open it from the attack card's button and start over. Nothing is written anywhere
until you press **Confirm Result**.

#### Hit location

Hit location is a **d20**, rolled for **bludgeoning, piercing and slashing only** — see
[Damage that doesn't land anywhere](#damage-that-doesnt-land-anywhere) for the rest. It is laid out
the same way for every creature:

| Roll | Where |
|---|---|
| 1–12 | limbs / appendages, divided between whatever the creature has |
| 13–18 | Torso |
| 19–20 | Head |

What fills the 1–12 band depends on the creature type you picked:

- **Humanoid** — fixed. 1–6 a Leg, 7–12 an Arm.
- **Beast** — tick which of **Legs / Arms / Wings / Tail** it has and the band is split evenly
  between them: 3 faces each for all four, 4 each for three, 6 each for two, all 12 for one. A
  four-limbed dragon and a legs-only spider both get an even chart with no wasted rows.
- **Aberrant** — up to **four appendage types**, each with a name you can type in. The name is
  description only; every appendage rolls on the same appendage effect table whatever you call it,
  so "Tentacle" and "Pincer" cost nothing to add and just make the card read better. Leave a name
  blank and it reads "Appendage".

Tick nothing — an ooze, a snake, a creature that's all body — and the limb band folds into the
torso, so it reads **1–18 Torso, 19–20 Head**.

The bands you'll get are listed live under the checkboxes, so you can see what a change buys before
anything is rolled against it.

**Sides aren't tracked.** A location is "a Leg", not "the left leg" — which side it was is your
call in the moment it matters, and having the chart decide it doubled every table without changing
a single effect.

Whatever you set here is **saved onto the creature** as you set it, so you describe a hydra once
rather than once per critical. It saves to the actor in the sidebar, not to the individual token,
so every goblin on the scene picks it up. Defaults come from the PF1 creature type, and you can
pre-set them by hand — see [The resolve layer](#the-resolve-layer).

#### Deferring critical damage

There's a setting, **Defer critical damage**, off by default. Turning it on changes the shape of a
critical hit to match the house rule that damage and effect are alternatives:

- The attack card shows base damage and a threat. No critical damage is rolled yet.
- The confirmation still rolls, still animates, still shows.
- Picking *Critical Damage* rolls it immediately — that choice ends the resolution. Picking *Both*
  waits until you press **Confirm Result**, so an abandoned resolution leaves no orphaned damage.
  Either way it is animated at that moment and filled into the attack card's own critical damage
  column — including a working **Apply**, with damage types intact so DR and resistances still
  compute.
- The **per-part breakdown under the column** is filled in as well, so a critical reads exactly
  like a normal hit does: one row per damage part, each with its roll and its damage type, and the
  dice breakdown still expands. Extra rows are added when the critical pass produces more parts
  than the normal one, which a ×3 weapon or an action with crit-only damage will. Each cell copies
  its styling from the normal part beside it, so a row keeps matching itself even when another
  module has rearranged it — Little Helper's **Meld Damage & Type** in particular.

It's implemented as a libWrapper wrapper on PF1's damage pass. It touches core combat behaviour,
so it ships off — turn it on deliberately, and turn it off if anything looks wrong. Requires a
reload either way.

**Modules that add to damage only while an attack is being used** can keep what a deferred roll
needs. The hook runs as the attack's critical damage is put off:

```js
Hooks.on("pf1CriticalEffects.keepCritInputs", (chatAttack, kept) => {
  kept.shared.myModule = { bonus: chatAttack.shared.myModuleBonus };
});
```

`kept.rollData` is added to the action's roll data for the deferred roll, and `kept.shared` is its
`shared`. Both are stored on the chat message, so keep plain data only. Values the use added to the
top level of its roll data, the ticked conditionals, and the fired ammunition are kept already.

### Resolving a critical effect by hand

The **Critical Effect** quick action in pf1-roll-requests opens a manual resolver: pick a source
and a target, then set the crit multiplier, weapon class, and the two sizes. Sizes are named
rather than numbered and are filled in from the tokens you chose. It shows live what Critical
Power those inputs buy, then opens the same resolution dialog the automated flow uses.

The token you have **selected** when you click it becomes the **source** — whose player is asked
to roll the hit location and the Critical Power, exactly as the attacking player is in the
automated flow. Select several and the first is used; a resolution has one source. Select nothing
and the source starts blank, which is fine: the dropdown offers every token on the scene, and with
the source left at **— none —** there is nobody to ask, so the GM rolls both locally instead. The
**target** needs no selecting either — the dropdown opens on whichever token you have targeted.

Two things are deliberately *not* asked here. **Creature type and damage type** are asked for in
the resolution dialog's Location stage regardless, so asking twice would only let the two answers
disagree. And the dialog **opens at Location rather than Trigger**: the Trigger question chooses
between critical damage and a critical effect, and a hand-driven resolution has no attack card
behind it — so there is no suppressed critical damage to release, and two of its three answers
mean nothing.

Because there's no attack card to write the result onto, confirming the resolution **posts a card
of its own** — source → target, the Critical Power grade and roll, then the effect block and its
Apply-buff button. It's the same block an attack card gets, rendered by the same code.

This is the fallback for everything the automation can't see — an off-card kill, a GM ruling, an
attack resolved before the module was installed, a creature the pipeline doesn't understand.

```js
game.criticalEffects.openResolver();                    // blank
game.criticalEffects.openResolver({ critMult: 3 });     // pre-filled
game.criticalEffects.openResolver({ sourceId, targetId });   // token document ids

// `damageType` and `anatomy` have no field of their own, but a seed still carries them
// through to the resolution rather than being dropped.
game.criticalEffects.openResolver({ damageType: "piercing" });
```

### Lethal blows

Lethal entries are **flavour only** — no save, no roll-off, no mechanics — used when a hit has
already been determined to kill. Two ways to draw one:

- The **Lethal Blow** quick action, always available, for any kill including ones with no attack
  card behind them (coup de grace, environmental, narrative).
- A GM-only button on an attack card, shown when the damage could plausibly have downed one of
  its targets.

That button's gate is a *prediction*, not a ruling: damage isn't applied yet at card-render time,
DR may absorb some of it, and "kills" in this system isn't `hp <= 0`. It only decides whether the
button is offered — the quick action is always there regardless.

```js
game.criticalEffects.lethal.forType("slashing");   // what's available for slashing
game.criticalEffects.lethal.prompt();       // pick a damage type and draw
```

**Bludgeoning currently has no lethal entries** — the content ships that way. A draw against an
empty damage type says so rather than failing.

### Wild surges

The setting's *Wild Surge* rules use five d100 tables: Spell Fumble, Spell Critical, Counterspell
Fumble, Counterspell Critical, and Wild Surge.

**Spell attacks** use them in place of the weapon tables. A spell, a spell-like ability, or a
scroll, wand, or staff casting one counts as a spell attack.

- **Fumble:** **Resolve Fumble** opens on **Spell (Wild Surge)** instead of a weapon table. The
  caster's player rolls the d100, and the result goes on the attack card.
- **Critical:** the button reads **Spell Critical**. It asks for **Wild Surge** (instead of the
  critical damage), **Critical Damage**, or **Both**. **Weapon Critical Effect** opens the usual
  critical resolution for the odd spell that should use it.

**Everything else** (concentration, dispels, wild magic zones, broken items, scrolls, UMD) uses the
**Wild Surge** quick action in pf1-roll-requests:

1. **Select the caster's token**, and target the creature the spell was aimed at, if there is one.
2. Pick the table. For the Wild Surge table, also pick who its results land on: the caster
   (concentration, wild magic zones, broken items, scrolls, UMD), or by polarity for a dispel's
   natural 1 or natural 20.
3. The caster's player rolls the d100, and the surge posts as a card of its own.

Either way, any further rolls the result calls for ("roll twice on the Wild Surge table", a damage
type, a hydra's heads) are rolled when it lands, and the whole surge shows as one result.

Every Wild Surge table result is good, bad, or neutral for whoever it lands on. The spell and
counterspell tables send those results to the caster or the target by it: a fumble's bad results
hit the caster, a critical's hit the target. Neutral results always land on the caster. The card
says who each result lands on, and the GM gets a **Swap** button on each one for when the call is
wrong for the situation.

**Luck:** on a Spell Fumble or Counterspell Fumble surge, the caster's player gets **Spend Luck:
Reroll**, as with a weapon fumble. It rerolls the whole surge, and the new result has to be taken.

**Mechanics:** results that are plain damage, conditions, or a save (22 of them, such as Backlash,
Violent Collapse, Arcane Flash, Potted Plant, and Flatulence) roll their damage when they land and
get the usual damage rows, **Apply** button, and save, aimed at whoever the result lands on. Damage
"per spell level" and "DC as the spell" use the triggering spell: a spell attack supplies it, and
the quick action has optional **Spell level**, **Caster level**, and **Save DC** fields. If a result
needs one that was left blank, it says so and stays prose. A result that hits everyone in an area
applies to the **selected** tokens instead, with its save DC printed. **Swap** takes a result's
buttons and save with it. Everything else is prose for now.

**Wild magic zones:** add a **Wild Magic** behavior to a Scene Region (a whole plane is a region
over the whole scene). Set it to **Caster level check** (DC 15 + spell level + a DC bonus) or
**Every cast surges**, and whether magic item activations count too. When someone casts a spell or
spell-like ability inside, or activates a wand, scroll, staff, or other magic item there, the
action's card gets a wild magic box. A check zone embeds the caster level check for the caster's
player (NPCs roll automatically); a failed check, or an every-cast zone, gives the GM **Roll Wild
Surge**, which records the surge on that card. By default the surge comes in addition to the
spell; a zone can be set to **instead** (below).

**Buffs that make spells surge:** a buff's **Advanced** tab has a **Wild Magic** section with the
same choice (every spell, or a failed check), which table to roll on, and **Attack spells only**.
While the buff is active, its owner's spells are treated as if cast in a zone. That covers results
like "every spell you cast for 1 minute surges" and "your next attack spells roll on Spell
Critical". Its **Roll twice, choose one** box is Influence Wild Magic: a surge from a wild magic
zone or check rolls a second d100, and the caster's player picks which result stands.

**Instead of the spell, or in addition:** every surge that comes from a spell says which, on its
result. Spell crits and fumbles and pressing through a failed concentration are **in addition**; a
failed concentration save and a UMD check failed by 10 are **instead**. Zones and wild magic buffs
have their own **The surge comes** setting (in addition by default). A result that says "the spell
does not take effect" (the three magic item results on Spell Critical) is always instead. When a
surge recorded on a spell's card is instead, the card gets a banner and its own rows and buttons are
dimmed, though they still work. The GM's **Flip** button on the result switches it either way.

**Other triggers,** each offering **Roll Wild Surge** to the GM, never rolling it:

- A **Use Magic Device** roll request with a DC, failed by 10 or more.
- A **concentration** roll request with a DC, failed: the GM gets a button that asks the spell's
  level and posts the Will save (DC 10 + spell level + how much the check failed by). A failed save
  offers the surge; a passed one offers **Cast anyway** (the spell and a surge).
- A **magic item destroyed** (its hit points reach 0): the GM gets a whispered card naming it.

Checks rolled straight from the character sheet carry no DC, so they can't drive these; ask for them
through roll requests. Dispel checks and counterspells aren't automated yet (nothing rolls a dispel
check today); use the quick action.

```js
game.criticalEffects.surges.prompt();               // what the quick action does
game.criticalEffects.surges.table("wildSurge");     // the rows
game.criticalEffects.surges.draw("wildSurge", 56);  // what a 56 means
game.criticalEffects.surges.isSpell(item);          // whether its attacks surge
```

### Mechanics on an effect

An effect can carry mechanics through **three independent channels**, and any may be absent:

| | What it is | Needs |
|---|---|---|
| **Conditions** | PF1 statuses — stunned, prone, bleeding — with their own durations | nothing |
| **Buff** | an Item with changes, context notes, a healing lifecycle | astora-mod |
| **Damage** | a damage instance of the effect's own, with its own type | nothing |

The buff and the conditions are offered by a single **Apply** button on the chat card, GM-only
because creating an effect on somebody else's actor requires a GM. It appears on critical *and*
fumble results. Above it the card shows what that button will do: the buff as an expandable header
in the system's own buff colouring, and each condition with its icon and duration.

The buff header is drawn from **Critical Effect Buffs**, this module's own pack. If an effect names
a buff that isn't in there you get an error saying so — the card still resolves and still offers its
conditions, but the header is missing and that's a content gap worth knowing about rather than
guessing at. If you keep your own copies of these buffs in another compendium, turn on **Look for
effect buffs outside this module** and every item pack is searched by name instead. It's off by
default because a same-named buff from an unrelated module is as likely as a copy of yours, and a
header quietly describing the wrong buff is worse than one that doesn't appear.

*(That setting affects the header only. Delivering the buff is astora-mod's job and follows the buff
sources configured there — so if the two disagree, this is the switch that makes them agree.)*

**Damage keeps PF1's own apply buttons.** It renders as a damage table below the effect, headed
*Effect Damage* — clickable for the dice breakdown, with the full and half hammer icons you already
know. It is a genuinely separate instance from the weapon's critical damage: usually a different
type, applied separately, and it never touches the card's Critical column.

#### Saves

Some effects call for a **Fortitude save**, and the DC is always the same thing: **the damage of the
attack that caused it**, before any reduction. A few of the worst call for double that. There is
nothing to configure — the card works it out.

A save splits the effect into two outcomes, and the card offers **both**:

- an embedded save request, rolled by the target's player (or immediately, GM-side, for an NPC);
- an **Apply · Saved** button and an **Apply · Failed** button, each with its own buff and
  conditions shown above it.

Both buttons stay live no matter what the save rolled. That is on purpose: a luck point spent to
turn a failure into a success, or a call that an NPC eats the full result anyway, are decisions the
table makes and the dice don't. The roll is recorded on the card; you press the button that matches
what actually happened.

Resolving an effect by hand has no attack behind it, so there is no damage to derive a DC from —
you'll be asked for it.

Every buff this delivers is stamped with that DC as `saveDC`, readable from the buff's own scripts
and formulas as `@sourceInfo.saveDC` or `@dFlags.<tag>.saveDC`, so an injury can DC its own recovery
check against the blow that caused it.

Conditions are applied the way PF1 applies them, including the duration:

- A duration may be a number or a die — *deafened 1d4 minutes* rolls when the condition lands, dice
  and all. Every duration on one Apply press is thrown together, so a two-condition effect animates
  once. (Durations are bare numbers and simple dice only — no `@` references.)
- PF1 expires it against world time and **removes** it. Nothing to track by hand.
- Right-click the condition on the character sheet and you get the system's own dialog showing the
  rounds remaining, which you can change.
- *"Until the end of your next turn"* is a real duration, distinct from one round.

**Bleed** is the one condition that carries more than its name, because PF1's bleed is an inert
marker — it records that you're bleeding and never asks how much. With
**[pf1-bleed-effects](https://github.com/Hamilcarbarcas/pf1-bleed-effects)** installed, an effect's
bleed becomes real per-round damage: hit points or ability damage/drain, and optionally a *deep*
wound that only closes once enough dedicated healing has been poured into it. Without that module
you get the vanilla marker, which is exactly what an effect with no bleed configuration gives you
anyway — neither is an error.

Entries with **no** mechanics are first-class: the resolution runs identically and simply has no
Apply button. That is the point — mechanics get bolted onto entries that already ship, one at a
time.

Failures are isolated. Conditions land before the buff's Refresh/Overwrite prompt opens, so
cancelling that prompt doesn't cost you the conditions; a buff that can't be delivered leaves the
conditions in place; and either half missing leaves the result named and described on the card.

There is no undo. Everything the button applies is a condition or a buff, visible on the target's
sheet and removable there.

From a macro:

```js
const entry = game.criticalEffects.catalog.getEntry("concussed-ear");

// Roll the damage, look the buffs up, work out the save DC. Once, GM-side.
const execution = await game.criticalEffects.effects.resolveExecution(entry, {
  sourceMessage: message,   // the attack card the DC is derived from; omit to be prompted
});

// Put the save and the apply buttons on a card that already carries the result.
await game.criticalEffects.effects.attachExecution(message, execution, {
  scope: "ce-crit-result",
  target: { actorId, tokenId },
});

// Does this entry have anything to execute at all?
game.criticalEffects.effects.hasMechanics(entry);

// Is astora-mod there to deliver a buff?
game.criticalEffects.effects.buffDelivery();   // its API, or null
```

#### Weapon Stuck

Eleven wounds leave the weapon in the victim. Applying one puts **Weapon Stuck** on the victim: −2 on
attacks, and the wound it came with can't be healed while it's there. If the attack was a melee one,
the attacker is still holding the weapon, so the victim also gets **Tethered** (entangled) and the
attacker gets **Weapon Lodged**. Thrown and ranged weapons are left in the victim with nobody holding
them, so there's no tether.

The weapon comes out in one of these ways:

| Way | Who | Action | Result |
|---|---|---|---|
| **Pull Weapon Free (free)** card button | attacker | free, right after the hit | DC 10 Strength. Success pulls it out. Either way, the free try is used up. |
| **Pull Weapon Free** on *Weapon Lodged* | attacker | move | DC 10 Strength. Success pulls it out. |
| **Pull Weapon Out** on *Weapon Stuck* | victim | move | DC 10 Strength. Success pulls it out. |
| **Remove with Heal** on *Weapon Stuck* | anyone | 1 minute | DC 20 Heal check, as a roll request with aid. Success removes it with no damage. |
| **Let Go** card button or action | attacker | free | The weapon stays in the victim. Tethered ends, and the weapon is unequipped. |

When the weapon is pulled out, the victim takes the attack's damage again (the same totals and
damage types, without critical damage). A GM deleting *Weapon Stuck* by hand counts as a pull. Once
the weapon is out of the victim, by any route, *Weapon Lodged* comes off the attacker too. Where the
weapon ends up is for the GM to decide.

While *Weapon Lodged* is on the attacker:

- **Attacking with the lodged weapon** asks first, with **Attack Anyway** or **Cancel**. This needs
  pf1-new-script-hooks.
- A **bull rush, drag or reposition** made with pf1-combat-maneuvers against the victim (every
  target has to be the victim) gets advantage: `2d20kh` goes into the d20 field, where you can clear
  it. With astora-mod, it also doesn't provoke an attack of opportunity.

### Dedicated healing

**Requires the [Astora Homebrew rules](#astora-homebrew-rules) setting.**

Some conditions — broken bones, mostly — can't simply be healed away. They absorb a threshold of
healing before clearing: healing that would otherwise have gone to hit points. Where a **Heal check
DC** is authored on one, it must be **treated** first; with no DC there is nothing to treat, and the
condition absorbs healing from the moment it lands.

Once such a condition is on an actor, any incoming healing opens an allocation dialog so the
player can split it between hit points and their conditions. When healing is applied on someone's
behalf — a GM resolving a short rest — the dialog opens for the player who submitted it rather
than the GM.

Configure it on the buff sheet's **Advanced** tab, in the collapsible **Dedicated Healing**
section: the healing required to clear the condition, the Heal check DC that must be passed before
it will absorb any (0 = no check), and — once it's configured — a read-out of the progress so
far with a reset control. The *Treated* mark appears only when a DC is set, since that is the only
thing it gates. With homebrew off the section is hidden on unconfigured buffs, so no new
condition can be given a threshold; a buff that already has one keeps its section, since those
numbers are still live and a GM needs to see and be able to reset what's outstanding. With homebrew
on, an unconfigured buff hides the section until it's ticked under **Optional Sections** on the same tab.
The Heal check itself is asked for by using one of the buff's actions whose [On Use](#on-use-buff-actions)
is set to **Heal Check**, like the bone buffs' *Set Bone*.

#### Clears on any healing

The other mode, and the shallow end of the same idea: **Clears on Any Healing** gives a buff no
threshold at all. It absorbs nothing. When its bearer's hit points go up, a card offers to
**Close** it, for the bearer's owner or the GM. A scald, a bout of dizziness, a wound that just needs closing — things that shouldn't
soak up a cure spell, but shouldn't survive one either.

The two modes are exclusive. Ticking the box hides *Healing Required*, and the buff stops being a
participant even if a threshold is still stored on it.

- The **Heal check DC** still applies when you author one: a DC means somebody has to treat the
  wound before healing will close it, and `0` means the next cure spell is enough on its own.
- **Held Open By** still applies. A buff held open by another absorbs nothing *and* isn't cleared
  by healing — the steel has to come out first.
- What counts as healing is [pf1-bleed-effects'](https://github.com/Hamilcarbarcas/pf1-bleed-effects)
  line, exactly: cure spells, potions, channelled energy, the Apply Healing button and the
  apply-damage dialog in healing mode all count, because they go through `ActorPF#applyDamage()`.
  Typing a number into the sheet's hit point field or dragging the token HUD's health bar does not —
  that's book-keeping, not treatment.
- Healing that a *threshold* wound soaked up doesn't count either. It never became hit points, so
  nothing closes on it. Only what actually reaches the hit point pool clears these.
- An actor carrying only clear-on-heal buffs heals completely normally, with no dialog. When a
  dialog does open for something else, they're listed in it — no input, marked *clears on healing* —
  so the healer can see what pouring everything into a broken arm is about to leave untouched.

```js
game.criticalEffects.dedicatedHealing.requestHealCheck(actor, item);
```

This lived in astora-mod until its only consumers ended up here. A broken-bone effect now works
with astora-mod absent entirely.

#### Participants: what else can absorb healing

Anything that can soak dedicated healing is a **participant** — a name, a threshold, a running
total, and a callback that spends an allocation. Buffs configured through the section above come
from this module's own built-in provider. Other modules register their own:

```js
game.modules.get("pf1-critical-effects").api.dedicatedHealing.registerProvider(
  "my-module.wounds",
  (actor) => [{ id, name, required, received, allocate: async (amount) => cured }],
);
```

The enumerator **must be synchronous** — it's called from a hook that has to suppress the
incoming heal in the same tick. Register from `ready`; the API is published at `init`, so it's
there regardless of module load order.

A participant may additionally report `blocked: true` with a short `blockedReason` — a wound that
exists but can't absorb healing *yet*, because something is still in it. Blocked participants are
listed in the allocation dialog, greyed and sorted last, with the reason where their input would
be; they're never allocated to. An actor whose wounds are all blocked heals normally, with no
dialog. The alternative — omitting them — makes healing disappear with nothing on screen to
explain it.

pf1-bleed-effects' **Deep Bleed** rule is the reference consumer: a bleed lives in an actor flag
rather than an item, and lands in the same allocation dialog as a broken arm without either
module knowing anything about the other's storage. Its healing-blocked wounds — an arrow still in
the body, gated on the buff representing it — are the reference consumer for `blocked`.

### On Use: buff actions

A buff's actions can do something once they've been used. Set it per action, in the **On Use**
section on the action sheet's **Misc** tab (an optional section: tick it under **Optional
Sections** to show it on an action that doesn't use it yet).

| Effect | What it does |
|---|---|
| **Heal Check** | Asks for the buff's [Dedicated Healing](#dedicated-healing) Heal check, at the DC set there. |
| **Saving Throw** | The buff's bearer rolls a Fortitude, Reflex, or Will save, then the buff reacts to the result. |
| **Skill Check** | A skill check posted as a roll request, so anyone can make it (usually a healer), with aid. The buff then reacts to the result. |

A saving throw or skill check has:

- **DC**: a number or a formula against the buff's roll data. Leave it blank to use the DC the buff
  was delivered at (astora-mod's buff delivery stamps it); with neither, no save is rolled.
- **Save Against** (a saving throw, with PF1 Roll Requests and a module that provides save
  categories, such as astora-mod): what the save is against, so bonuses against it apply.
- **On Success** / **On Failure**: *Nothing*, *Offer to end this buff*, or *Replace with buff*.
  Ending posts a card with an **End** button for the bearer's owner or the GM. Replacing
  asks first, then puts the buff dropped into **Replace With** on the bearer (switching on a copy
  it already has), and switches this one off.

Actors nobody plays roll the save without its dialog. *Weapon Stuck*'s **Remove with Heal** is a DC 20
Heal skill check that offers to end the buff on a success. The bone buffs use the other two: *Set Bone* is a Heal
Check, and *Use Arm*, *Use Foot*, *Use Hand* and *Use Leg* are a Fortitude save that replaces the
Broken buff with its Shattered one on a failure.

### Healing suppression

The other half of the same subject, and a separate rule: an effect that stops its bearer recovering
hit points at all. Nothing is absorbed and no debt is created — the healing simply doesn't land.
Plenty of published poisons, curses and diseases work this way, so unlike dedicated healing this
isn't behind the Astora Homebrew switch; nothing happens until an effect asks for it.

Configured with a **boolean flag** on the Advanced tab of the buff carrying the effect — no config
section, because it needs no numbers:

| Flag | Refuses |
|---|---|
| `noHealing` | all healing |
| `noMagicalHealing` | spells, potions, wands, and spell-like or supernatural abilities |
| `noNaturalHealing` | rest, healing dice, and extraordinary fast healing or regeneration |

Magical or natural is read off the source rather than configured: spells and magical consumables are
magical by type, and a feature follows its **ability type** — spell-like and supernatural are
magical, extraordinary is not. So a magic-only block stops a cure spell while leaving a troll's
regeneration alone.

Healing whose source can't be identified — a bare `applyDamage(-10)` from a macro — is **refused by
any block**. Pass the source item (`applyDamage(-10, { item })`) to have it classified instead, or
`applyDamage(-10, { ignoreHealingBlock: true })` to overrule every block for that one heal.

A few things are deliberately outside it:

- **Hit points only.** Nonlethal damage, ability damage and temporary hit points recover normally,
  including the nonlethal half of a cure spell under the system's Dual Heal setting.
- **A hand-typed hit point total is never blocked.** A GM correcting a number is bookkeeping, not
  treatment — and it's the intended way to overrule the effect, which is why there's no override UI.
- **Blocked healing never becomes dedicated healing.** Suppression is checked first, so a wound
  can't absorb hit points that were never going to arrive.

Rest doesn't go through the system's healing pipeline at all, so it's gated by whatever owns the
rest: **astora-mod** asks this module the same question from its own rest engine, refuses the HP,
and prints the reason on the rest summary. The short rest checks *before* rolling, so a refused heal
doesn't also cost the healing dice.

Integrators ask one function, which classifies and answers together:

```js
const refusedBy = game.modules.get("pf1-critical-effects")
  .api.healingBlock.wouldBlock(actor, options); // [] when the healing may land
```

## Compendia

| Pack | Contents |
|---|---|
| **Critical Effect Buffs** (Item) | Buffs carrying the mechanics of an effect — currently the 19 Broken/Shattered bone conditions. Grows with the content track. An effect naming a buff that isn't here is reported to the GM. |
| **Critical Effect Macros** (Macro) | Script calls for effects whose behaviour doesn't fit a condition or a buff. |

Effect and fumble **content** is not in a compendium at all. It lives in versioned JSON under
`data/`, which is what lets the module attach mechanics to a result and reason about it without a
compendium round-trip. Earlier versions also shipped a Journal pack for the prose and a RollTable
pack for the browsable tables; both were removed in favour of the JSON, because a second copy that
nothing reads is a second place for the content to be wrong.

## Updating from Foundry v13

Nothing to do for a world: the first time a GM opens it, skill checks set in a buff action's **On
Use** section switch to PF1's new skill names. For compendiums, unlock them and run in the console:

```js
await game.criticalEffects.migrate({ packs: true, dryRun: false });
```

Attack cards from before the update still work.

## For GMs and developers

`game.criticalEffects` is available after `ready`:

```js
// Content health report — conditions that have drifted from PF1's registry, which conditions the
// content uses, and how many of each table's twelve rows are still placeholders. Everything it
// reports is a warning.
await game.criticalEffects.lint();

// Fumble tables
game.criticalEffects.fumbles.table("melee");     // the rows
game.criticalEffects.fumbles.draw("melee", 7);   // what a 7 means
game.criticalEffects.fumbles.entry("stumble");   // one entry
game.criticalEffects.fumbles.prompt();           // what the quick action does: pick a table and
                                                 // post a draw for the selected token
game.criticalEffects.fumbles.prompt({ token });  // ...or for one you name

// The effect tables — one 12-row table per damage type x anatomy x body part. The Critical Power
// total IS the row: 1 is the mildest outcome for that location, 12 the worst.
game.criticalEffects.catalog.effectTable("slashing", "humanoid", "arm");        // the twelve entries
game.criticalEffects.catalog.effectFor("slashing", "humanoid", "arm", 7);       // what a 7 lands on
game.criticalEffects.catalog.effectFor("slashing", "humanoid", "arm", 15).save; // -> { type: "fort", dc: 15 }

// Damage types that roll no location keep one table per anatomy, under "general". The location
// argument is ignored for them rather than being an error, so a caller never has to check first.
game.criticalEffects.catalog.effectFor("fire", "beast", null, 7);
```

### The resolve layer

The critical-effect maths is pure and has no UI, so all of it can be driven from the console:

```js
const R = game.criticalEffects.resolve;

// Critical Power: base grade from the crit multiplier, shifted by size, explosions and any GM adjustment.
R.computeGrade({ critMult: 3, attackerSize: 5, targetSize: 4, weaponClass: "twoHanded" });
// -> { base: "heavy", grade: "brutal", formula: "2d6", flat: 1, breakdown: {...} }

// The same result as the derivation the dialog's Power line shows: which input moved the grade,
// and where each point of the flat modifier came from.
R.explainGrade(R.computeGrade({ critMult: 2, weaponClass: "light", critImmunity: 2 }));
// -> base "Solid", grade "Glancing", tiers: ["light weapon −1"], flats: ["crit immunity −2"]

// Shifts past either end of the ladder become a flat modifier instead of clamping away.
R.shiftGrade("brutal", 2);        // -> { grade: "devastating", flat: 1 }

// The GM's grade dropdown is an absolute pick, so it is solved back into a shift.
R.tiersToReach("devastating", { base: "heavy", priorSteps: 0 });   // -> 2

// Hit location (d20). The table is generated from the creature's own limbs.
R.locationFor({ anatomy: "beast", limbConfig: { beastLimbs: ["leg", "arm"] }, total: 3 });
// -> { slot: "leg", label: null, rolled: 3, chosen: false }

// The whole chart, as bands — what the dialog lists under the checkboxes.
R.locationBands({ anatomy: "aberrant", limbConfig: { appendages: ["Tentacle", "Pincer"] } });
// -> 1-6 Tentacle, 7-12 Pincer, 13-18 Torso, 19-20 Head

// Reading a real actor's layout
R.anatomyFor(actor);              // "humanoid" | "beast" | "aberrant"
R.limbConfigFor(actor);           // { beastLimbs: [...], appendages: [...] }
```

Per-actor overrides, for creatures the creature-type defaults get wrong. These are what the
dialog's Location stage writes, so setting them by hand and setting them in the UI are the same
thing:

```js
await actor.setFlag("pf1-critical-effects", "anatomy", "beast");
await actor.setFlag("pf1-critical-effects", "beastLimbs", ["leg", "wing", "tail"]);
await actor.setFlag("pf1-critical-effects", "critImmunity", 1);  // shrug off one table row
// Not the same thing as being *designated* immune to critical hits — see below.

// Aberrants instead name their appendages. "" is an unnamed one, and reads as "Appendage".
await actor.setFlag("pf1-critical-effects", "anatomy", "aberrant");
await actor.setFlag("pf1-critical-effects", "appendages", ["Tentacle", "Pincer"]);
```

Both lists **replace** the default rather than merging, so a limb can be taken away — an empty
array is a creature with none, which folds its limb band into the torso.

> Set these on the **actor in the sidebar**, not on an unlinked token's own copy, or only that one
> token gets them. The dialog does this for you.
>
> The pre-d20 `limbs` flag is still read for backwards compatibility — its beast half maps over
> unchanged, and `["appendage"]` becomes a single unnamed appendage — and is cleared the first time
> a layout is saved over it.

### Immunity to critical hits

Two different things, and they do not feed each other:

| | What it says | Where you set it |
|---|---|---|
| `critImmunity` (number) | *soften* a resolution that is happening — this many effect-table rows are shrugged off, as a penalty to the Critical Power total | the actor flag above |
| **Critical Immunity** (designation) | this creature is immune to critical hits at all | **pf1-defense-manager** — a Critical Immunity entry in Granted Defenses |

The designation lives in **pf1-defense-manager** because that is where a
creature's DR, energy resistances and immunities already are, entered on the item that grants them:
an undead's racial traits, a fortification enchantment. One entry there does both halves of the PF1
rule — the critical immunity this module reads, and the precision-damage immunity that comes with it
in the same clause, which goes onto the actor's native Damage Immunity trait.

Here it draws a marking, in three places:

- the **Critical Effect** button on the attack card gets a red edge and a shield;
- the **resolution dialog** carries a banner naming what grants the immunity;
- the **standalone resolver** says so under the target dropdown.

**Nothing is blocked and no number changes.** The button opens a full resolution, the grade is
untouched, and a creature that is immune "except against…" is one click away as it always was.
Overruling a printed immunity is a ruling, and this module's job is to make sure you are making it
on purpose. The card's marking needs a *single* target — with two, the button no longer names which
creature it would be talking about — and it is decided each time the card renders, so designating a
creature immune after the fact shows up straight away.

With pf1-defense-manager not installed, nothing is marked and nothing else changes.

### The resolution dialog

A critical resolution runs in a GM-only window that advances through its stages. Open one by hand:

```js
const R = game.criticalEffects.resolve;
const ctx = R.buildContext({
  target: canvas.tokens.controlled[0],
  manual: { critMult: 3, damageType: "slashing", weaponClass: "twoHanded", attackerSize: 4 },
});
await game.criticalEffects.crit.start({ context: ctx });
```

The GM works it through its stages; the players roll the Location and Power requests it sends them,
and that is the whole of their part in it.

State lives on the instance, so a reload loses it. That is the trade for keeping the working
surface out of chat — and the resolution is a handful of clicks, with nothing written anywhere
until **Confirm Result**.

### Regenerating the tables

Both catalogs are **generated**, and the pools are the source of truth. Never hand-edit
`data/effects.json` or `data/fumbles.json`.

```bash
node tools/pool-to-tables.mjs           # dry run: coverage summary only
node tools/pool-to-tables.mjs --write   # data/pool.json + content/mortal.md -> data/effects.json

node tools/fumbles-to-tables.mjs --write   # data/fumble-pool.json -> data/fumbles.json

node tools/pool-report.mjs --write         # data/pool.json -> content/COVERAGE.md (the work queue)
```

See [`content/README.md`](content/README.md) for the pool format and the tagging rules.

## Design

[`DESIGN.md`](DESIGN.md) is the engineering plan — layer boundaries, data schemas, and build
order. It is the source of truth for how the module is put together; the companion
`astora-critical-effects-plan.md` is the source of truth for the rules themselves.

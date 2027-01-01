# Tests

Run from the module folder with Node 22 or later: `node --test tools/tests/*.test.mjs tests/*.test.mjs`

| File | Covers |
|---|---|
| `tables.test.mjs` | The shipped tables have no gaps, every buff they name exists, hit location bands, Critical Power |
| `crit-inputs.test.mjs` | Deferred critical damage is rolled with the attack's own inputs |
| `../../tests/end-buff.test.mjs` | A buff ends from the card's button, not from the roll |

The parts that need Foundry (attack cards, conditions, healing) are in `tools/quench/module/mods/pf1-critical-effects.mjs` of the workspace.

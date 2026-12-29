# Where the game data comes from

All of it comes from [Path of Building for Path of Exile 2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2), for game patch 1.0.1.

One thing is written by hand: what the crafting orbs, essences and omens do, in `js/engine/loot.js` and `js/engine/craft.js`. It follows the in-game texts on poe2db for [orbs](https://poe2db.tw/us/Stackable_Currency), [essences](https://poe2db.tw/us/Essence) and [omens](https://poe2db.tw/us/Omen), read on 2026-12-29. Those pages do not name a patch. Which stat an essence gives comes from `extras.json`.

| File | What is in it |
| --- | --- |
| `gems.json` | Skill and support gems |
| `tree.json` | The passive tree |
| `items.json` | Item types, unique items, stats and runes |
| `dmg.json`, `def.json` | What the damage and defence engines need |
| `words.json` | Explanations of game words |
| `extras.json` | Corrupted, flask and charm stats, essences, liquid emotions, monsters, minions, areas, and monster numbers for each level |

The first six were carried over from the first version of Build buddy. There is no script for them here, so a new game patch means rebuilding them by hand.

## Rebuild extras.json

Put these files from Path of Building's `src/Data` folder, and its folders below, in one folder:

`Essence`, `LiquidEmotions`, `ModCorrupted`, `ModJewel`, `ModFlask`, `ModCharm`, `ModItem`, `ModItemExclusive`, `Spectres`, `Minions`, `WorldAreas` and `Misc`, all ending in `.lua`.

```
node tools/build-extras.mjs <that folder> <commit id>
node tools/test.mjs
node tools/stamp.mjs
```

The builder reads the files as text and never runs them. The commit used is kept in `extras.json` under `source`.

## What to know

- Monsters are the ones Path of Building lists as spectres. Named bosses have no numbers there: its boss files still hold data from the first Path of Exile, so they are left out. Areas do list their bosses by name.
- Numbers use the average roll of each stat.
- Flask and charm stats only work while they are active, so totals leave them out.
- When the engine counts something the calculator has no row for, the sheet shows it in a row that starts with "Everything else" or "Other". An untouched sheet always matches the engine.

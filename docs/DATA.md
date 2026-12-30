# Where the game data comes from

All of it comes from [Path of Building for Path of Exile 2](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2), for game patch 1.0.1.

One thing is written by hand: what the crafting orbs, essences and omens do, in `js/engine/loot.js` and `js/engine/craft.js`. It follows the in-game texts on poe2db for [orbs](https://poe2db.tw/us/Stackable_Currency), [essences](https://poe2db.tw/us/Essence) and [omens](https://poe2db.tw/us/Omen), read on 2026-12-29. Those pages do not name a patch. Which stat an essence gives comes from `extras.json`.

`js/engine/things.js` is written by hand too: what every other orb, quality item, omen, key and map item does. It follows the same site, read on 2026-12-30: the pages for orbs and omens above, and Catalysts, Waystones, Map_Fragments, Vault_Keys, Expedition, Breach, Ritual, Abyss and Delirium. After a new patch, check both by hand.

| File | What is in it |
| --- | --- |
| `gems.json` | Skill and support gems |
| `tree.json` | The passive tree |
| `items.json` | Item types, unique items, stats and runes |
| `dmg.json`, `def.json` | What the damage and defence engines need |
| `words.json` | Explanations of game words |
| `extras.json` | Corrupted, flask and charm stats, essences, liquid emotions, monsters, minions, areas, and monster numbers for each level |
| `costs.json` | What each skill costs to use at every gem level, and which supports change that |
| `dots.json` | Damage over time: what skills, supports and stat lines do to bleeding, poison, burning and other lasting damage |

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

## Rebuild costs.json

Put `act_dex`, `act_int`, `act_str`, `sup_dex`, `sup_int`, `sup_str` and `other`, all ending in `.lua`, from `src/Data/Skills` in one folder. Then run `node tools/build-costs.mjs <that folder> <commit id>`, the checks and the stamp. Do this after `gems.json` is up to date, because only its gems are kept.

In the file, `m` is mana for each use and `s` is mana a minute while you hold the skill, as one number or one for each gem level. The letters in `k` and the other short names are explained in the script.

## Rebuild dots.json

Use the same folder as for `costs.json`, and add `SkillStatMap` from `src/Data` and `Misc`. Then run `node tools/build-dots.mjs <that folder> <commit id>`, the checks and the stamp. Do this after `gems.json` and `dmg.json` are up to date. The builder stops when a stat line it needs is gone, and lists the stats it does not understand.

## What to know

- Burning or poisoned ground, effects that spread, and minions are not in the damage number.

- Monsters are the ones Path of Building lists as spectres. Named bosses have no numbers there: its boss files still hold data from the first Path of Exile, so they are left out. Areas do list their bosses by name.
- Numbers use the average roll of each stat.
- Flask and charm stats only work while they are active, so totals leave them out.
- When the engine counts something the calculator has no row for, the sheet shows it in a row that starts with "Everything else" or "Other". An untouched sheet always matches the engine.

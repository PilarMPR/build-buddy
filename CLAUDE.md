# Build buddy: project notes and handoff

An offline Path of Exile 2 companion. Read `README.md` first for what it does, the folders and how to add things. This file holds what the README does not: how to work here, what was decided, and what comes next.

This repo is public. Keep personal details, private builds and local paths out of it.

## Where things stand (2026-12-31)

- Version 1.11.0 is live at https://pilarmpr.github.io/build-buddy/ and published as a GitHub release. It adds what each passive gives, and their order. 1.10.0 added one total for all skills together. 1.9.0 added "What do I do with this?" for orbs, essences, omens and other finds. 1.8.0 added damage over time, what an item goes with, and the Stats page. 1.7.0 gave every screen the look of Overview. 1.6.0 added mana: what each skill costs and how long your mana lasts. 1.5.0 added pasting an item from the game into Loot. 1.4.0 added the Overview page. 1.3.0 added the Plan screen, the Path of Building import, your own numbers and a simpler menu. 1.3.1 fixes the import and the resistances on Defence.
- All checks passed on the released files.
- **Start here (2027-01-01), on the branch `try-craft`:**
  1. Trying crafting steps on a copy is built, and the owner tried it and likes it. The review findings are fixed and pushed in `e71b223`. All 65 number tests passed.
  2. Run `check.mjs screens` and `check.mjs use 1/3`, `2/3` and `3/3` on a computer with Chrome or Edge. They have not run there since the fixes.
  3. Watch "all skills together" in `use 2/3`. In Firefox with a temporary driver, a typed number was lost there. It failed the same way on `main`, and passed when run alone. Nobody knows yet if it is a real Firefox bug or the driver.
  4. When all pass, ask the owner, then publish as 1.12.0.
- **Next feature:** add up stats of the same kind on an item. The owner asked for a plan and stopped it before the mock-up. Carry on from "Adding up stats of the same kind".
- Looting and crafting: the owner approved the plan below. **Parts 1 to 3, with the Loot and Craft screens, are live.** A security check in a fresh session came before the release, and what it found is fixed. Part 4, the loot filter file, is not started.
- A Path of Exile 1 version was started and stopped by the owner. This app is for Path of Exile 2 only.
- Never tested on a real phone, in Safari, or with a screen reader.

## Continue on another computer

1. Clone the repo, or `git pull` if it is already there.
2. Set the git email for this repo to the account's GitHub noreply address: `git config user.email <address>`. This setting does not travel with a clone, and a global email would become public in the commits.
3. `node tools/serve.mjs`, then open http://127.0.0.1:8080. Node 22 or newer, no packages. `test.mjs` runs anywhere, but `check.mjs` needs Chrome or Edge, so publish from a computer that has one.
4. Builds live in each browser. To bring one over, use **Share** on its card. The local address and the live site also keep separate builds.

## Publishing

- **A push to `main` updates the live site** within a few minutes. Ask the owner before every push or release, and show the change locally first.
- Before a push, after the last edit, run `test.mjs`, `check.mjs` and `stamp.mjs` (see README). Changes to `.md` files and `docs/` do not need a new stamp.
- `check.mjs screens` and `check.mjs use 1/3`, `2/3` and `3/3` can run at the same time to save time. Each part of `use` starts with the example build, so a step must not need something from a step far before it. Add a folder to get screenshots, and look at them: passing checks do not prove a screen looks right.
- Formatting: `npx prettier@3.3.3 --write js css index.html legal.html`. Format before stamping, because it changes the files.

## Decisions to keep

- A full website on GitHub Pages, not a claude.ai Artifact. An older Artifact version exists, is out of date and still has bugs that are fixed here.
- Plain ES modules. No packages, build step, accounts or server.
- Parchment is the default for everyone. Dark is a choice, and the device setting is not followed.
- One accent, crimson, for main buttons, and for game words, links and titles on parchment. On the black panels those three are gold. Blue means better and burnt orange means warning. Item and gem colours follow the game. The passive tree stays dark in both themes.
- Colours come only from `css/tokens.css`. The tree is drawn on a canvas that reads the same tokens.
- Interface text is short and in plain words.
- Named bosses have no numbers, because Path of Building's boss files still hold data from the first game. Do not fill them with guesses.

## Next: looting and crafting

**Looting:** for the open build, say what to pick up, what to keep or sell, and what to leave. Possibly also save a loot filter file for the game.

**Crafting:** start from an item you have or want, show which stats can still go on it, and suggest the next step for this build.

What the data already has:

| Data | Useful for |
| --- | --- |
| `items.json` `mods` | Prefix (`p: 1`) or suffix (`p: 0`), item kinds (`w`), group (`g`), and each tier with its level and text (`t`) |
| `items.json` `bases`, `uniques`, `runes` | Item types, their level and kind, unique items, socket stats |
| `extras.json` `essences`, `emotions` | Level, and which stat each gives on which item |
| `extras.json` `corrupted`, `flask`, `charm` | Corrupted, flask and charm stats |

Code to reuse: `Ideas.item()` in `js/engine/ideas.js` judges an item for the open build, `js/screens/finds.js` reads an item by hand, `js/screens/photo.js` reads one from a photo, and the bag is on the Loot screen.

Still missing: how likely each stat is, and prices. The data has no chances, so do not show odds without a source. Prices need a website the app would contact, so ask first and update `legal.html`.

### What was found (2026-12-29)

**In the code**

- `js/engine/stats.js` matches typed and photo stats to their real side and group. It tries all lines together, and asks the player when the data allows more than one answer. On random items that is about 1 line in 20.
- Item fields, all through `cleanItem()`: `i` item level, `q` rarity (0 normal, 1 magic, 2 rare), `b` the item type is known and not a guess, `c` corrupted, `h` stats that the armour or damage numbers already include. Never add `h` to the totals, or they count twice.
- A stat with `p: 2` has no side. Its group starts with `own` when it is not matched, and with `fixed` when it comes with the item type, a rune or a corruption.
- One stat can be two lines with the same group, so count places with `Stats.count()`, not by lines.
- Items saved before part 1 are not matched yet. Run `Stats.read()` on them when Craft opens one.
- `worth()` in `js/engine/ideas.js` is only a quick guess. It rates added cold damage as useless for Cyclone, while the calculator gives +44%. Rank crafting stats with `Damage.effect()` and `Defence.effect()`.
- `R.okMod()` already says which stats fit an item type. The "Add a stat" list in `js/ui/picker.js` already limits a rare item to 3 prefixes and 3 suffixes and never offers the same group twice.
- `Damage.effect()` and `Defence.effect()` can put a value on a stat for the open build.
- The increased fire damage stat on rings matches the 1.0.1 numbers. The other changed stats were not compared.

**Crafting rules**, from the in-game texts on [poe2db currency](https://poe2db.tw/us/Stackable_Currency) and [poe2db omens](https://poe2db.tw/us/Omen). Check them again when building.

| Item now | Currency | What it does |
| --- | --- | --- |
| Normal | Orb of Transmutation | Makes it magic, with 1 stat |
| Normal or magic | Orb of Alchemy | Makes it rare, with 4 random stats |
| Magic | Orb of Augmentation | Adds 1 random stat |
| Magic | Regal Orb | Makes it rare and adds 1 random stat |
| Magic | Lesser, normal or Greater Essence | Makes it rare and adds a known stat |
| Rare | Exalted Orb | Adds 1 random stat |
| Rare | Chaos Orb | Removes 1 random stat, then adds 1 random stat |
| Rare | Perfect Essence | Removes 1 random stat, then adds a known stat |
| Rare, 4 or more stats that can be fractured | Fracturing Orb | Locks 1 random stat |
| Any with stats | Orb of Annulment | Removes 1 random stat |
| Any with stats | Divine Orb | Rolls the numbers again |
| Any | Vaal Orb | Changes it unpredictably and corrupts it, so it goes last |

- Lowest stat level: Greater Transmutation and Augmentation 44, Perfect 70. Greater Regal, Exalted and Chaos 35, Perfect 50.
- Omens change the next orb. Sinistral means prefixes only and Dextral means suffixes only.

**Loot filters**

- The format is on the [official filter page](https://www.pathofexile.com/item-filter/about): `Show` and `Hide` blocks, with conditions such as `BaseType`, `Class`, `Rarity`, `ItemLevel` and `AreaLevel`. The page covers both games and marks some lines as PoE2-only, so test everything else in the game.
- It has an `Import` line, so a small file could sit on top of a filter the player already uses. Not tested in the game.
- Full release: the Shield class became Tower Shields, Crest Shields and Targes. Names are in this [copy of the official post](https://pathofexile.gg/full-release-item-filter-information).

### Plan, approved 2026-12-29

Two new parts, the `loot` and `craft` views.

1. **Items the app can craft with:** save the item level, and match typed stats to their real side and group. **Built.**
2. **Loot:** a list of what to look for with this build. After reading an item, one answer: wear it, keep it for later, craft on it, or sell or break it down. No prices. **Built.**
3. **Craft:** show the free prefix and suffix places, the stats that can still land ordered by worth to this build, and one next step with its risk. Counting is fine, such as "6 of 14 possible stats help you", but it is not a chance and must not read like one. **Built.**
4. **Loot filter file:** later, and only to highlight. It should not hide anything.

Next step: try Loot and Craft in the real game and on a phone. Part 4 waits for the owner's yes.

How Craft works:

- `js/engine/craft.js` decides the next step, `js/screens/craft.js` draws it. `Loot.adds()` lists the stats that can still land, `Loot.add()` puts one on and `Loot.drop()` takes one off. Both also correct the finished armour and damage numbers of typed items.
- The open item is a place in the build (`app.craft`: a slot, or a place in the bag), so every step is saved. "Craft" on a new item puts it in the bag first.
- There is no next step while a stat is unknown or its side is not answered, because the free places would be wrong.
- Not covered: Alchemy, Chaos, Annulment, Fracturing and Perfect Essences have no step of their own. The × on a stat records one that was removed.

How trying steps on a copy works (branch `try-craft`, not published):

- `Craft.trial()` says what can be tried next, and `app.craft.copy` holds the steps, in memory only. It is dropped when the real item changes.
- There is no "Keep" on purpose: the stats are picked by the player and made up, so saving them would give an item that does not exist. What really happened goes in with "I got this".
- Every stat counts as an average roll there, while the real page shows the best roll. So the two lists can have another order.
- The bar compares the copy with the item before the first step, in the same place and with the same skill (`Craft.shift()`). Only "If you wear this copy" looks at what is worn now.
- `once()` in `js/screens/craft.js` keeps every answer until the build changes, so undo and going back are quick. A new step on the slowest build still takes about 2.5 seconds.
- A Chaos Orb is two taps, what goes and what comes. `half` is the moment in between, and undo goes back before both.
- Left out: Alchemy, Fracturing, Perfect Essences, Divine, Vaal and omens. The app does not know which stat is fractured, so the page only says that it cannot be removed.

"Craft on it" is strict on purpose: at least half of the item's stats must help, and it must beat what is worn after a few average stats that help. Without that, nearly every plain item got it.

**Never judge a list of items while drawing.** `Loot.judge()` tries every stat with the full calculators, so a bag of 60 froze the page for 8 seconds. Lists use `later()` in `js/screens/later.js`, which fills in answers in small parts and remembers them. The open item uses `judged()`. Text from a build that goes into something the player copies for Claude goes through `Buddy.wrap()`.

New screens must look like the ones that exist. Use `card()` in `js/screens/finds.js` for the item, `.ir` rows with a `.tagb` label for answers, and `.nx` rows with a blue effect line for stats. No large crimson blocks, and no dashed boxes for free places: a first mock-up had both and was turned down.

Everything you find is answered on Loot: items, photos, gems, runes and unique items.

## The build planner with the buddy inside (1.3.0)

Players could find the app confusing. The aim was alternatives, character numbers and one table where you switch options and see every number change. All four steps are live:

1. **Gems that fit, and the player's own numbers.**
2. **Plan:** one table of gems, gear and passives. Each row can be switched, the totals stay in view, and the buddy sits beside it with other options and "Not for me".
3. **Path of Building import.** Tried with one real code, a level 11 character: since 1.3.1, life, mana, attributes, resistances, armour, evasion and the biggest hits are the same as in Path of Building. A real code stays out of this repo. Importing from a game account needs approval from the game's makers, and they take no new applications now.
4. **Simpler menu:** Plan, Loot, Tree, Story and Look up. The Buddy screen is gone.

Next steps, from comparing the app with Maxroll and Path of Building. Ask the owner before each one:

1. **Import fixes.** Live in 1.3.1.
2. **Overview:** the whole build on one page, also for shared links. Live in 1.4.0.
3. **Paste an item copied from the game into Loot.** Live in 1.5.0.
4. **Mana cost:** live in 1.6.0. **Damage over time**, **what an item goes with** and the **Stats page:** live in 1.8.0. **What to do with every orb, omen and other find:** live in 1.9.0. **All skills together:** live in 1.10.0.
5. **The value of each passive on the tree, and the order they were taken in:** live in 1.11.0.
6. Several versions of one build.

### "What do I do with this?" (live in 1.9.0)

Part 1 is built like the mock-up in `docs/mockups/what-do-i-do-with-this.html`, with the rune fix. A fresh reviewer checked it before the release, and what they found is fixed. A made-up build with every place full can still take a minute to answer, but the page stays usable meanwhile.

What it is: a third row on Loot, "An orb or something else", with four groups: orb or quality item, essence or emotion, omen, something else. Each opens the search window. The answer says what the find does, what can go wrong, and the best places in this build. No prices and no odds.

How it works:

- `js/engine/things.js` lists every find: `n` name, `k` group, `w` what it does, `r` the risk, `u` which answer in `uses.js` it gets. Essences and emotions come from `extras.json`. A new orb is one new line there.
- `js/engine/uses.js` works out the answers as generators, drawn with `later()`. `later()` ignores the bag, so `useId()` in `js/screens/uses.js` puts the bag in the id. An answer row is `t`, `d`, `e` (the blue effect), `mark` (a label), `no` (a verdict), `do` and `btn` (the button), and `y` (the quality box).
- **Runes in finished numbers:** `R.item()` gives `w`, `a` and `shown` with the runes from `it.r` in them. Use those and never `it.w` or `it.a`, which stay as they were saved. Runes from a pasted item or a Path of Building code are in `h` and not in `r`, so they do not count twice. `R.grow()` adds or removes one such line.
- **Stats on a typed or pasted weapon** that are not part of its own numbers, such as fire damage to attacks, did not count for damage before. Now they do.
- **Quality** is `it.y`, missing when the player has not said it. `R.quality()` changes it. It counts for physical damage and for armour, evasion and energy shield. Not for gems, flasks or jewels.
- **Sockets** are `it.o`: 0 none empty, 1 one empty, 2 full. The app asks, and forgets the answer when a rune goes in. Sceptres and corrupted items are left out.
- A weapon in set 2 counts for the best skill of that set, because `Damage.effect()` only looks at the main skill.
- It suggests ordinary runes the level allows, and names the Perfect one as an extra.
- `s.k` is often unknown, so Jeweller's Orbs go by the supports in the skill, and the answer says so. Supports that only work after moving or waiting ("Conditional") are not suggested there.
- The Omen of Whittling finds the lowest stat by matching its numbers with the tiers in `items.json`.
- Flasks and charms are never called useless, because the app cannot measure them.

Texts read on 2026-12-30, with no patch named: the poe2db pages Stackable_Currency, Omen, Catalysts, Waystones, Map_Fragments, Vault_Keys, Expedition, Breach, Ritual, Abyss and Delirium. What the table under "Crafting rules" does not have:

| Find | What it does |
| --- | --- |
| Artificer's Orb | Adds a socket to a martial weapon, wand, staff or armour |
| Lesser, Greater, Perfect Jeweller's Orb | Sets a skill gem to 3, 4 or 5 support sockets |
| Blacksmith's Whetstone, Arcanist's Etcher, Armourer's Scrap, Glassblower's Bauble, Gemcutter's Prism | Quality on a martial weapon; wand, staff or sceptre; armour; flask; skill gem |
| Vaal infusers | Quality up to 10% over the maximum, and it may corrupt |
| Catalysts | Quality for one kind of stat on a ring or amulet. Refined ones are for jewels. Each replaces the other kinds |
| Liquid emotions | Remove 1 random stat from a rare jewel, then add a known one. Ancient ones are for Time-Lost jewels |
| Alloys, and Essences of Hysteria, Delirium, Horror, Insanity, the Abyss and the Breach | Remove 1 random stat from a rare item, then add a known one |
| Jawbone, Rib, Collarbone, Cranium, Vertebrae | Desecrate a rare weapon or quiver, armour, jewellery or belt, jewel, waystone |
| Blazing, Chilling, Crackling, Void Flux | Turn a random resistance stat into fire, cold, lightning or chaos |
| Orb of Chance | Turns a normal item into a unique one, or destroys it |
| Orb of Extraction | Destroys an item and gives back the runes that are not bound to it |
| Hinekora's Lock | Shows what the next currency will do |
| Omens | Only work while active in the inventory, and change the next orb |

### All skills together (live in 1.10.0)

Part 2, built like the mock-up in `docs/mockups/all-skills-together.html`. A fresh reviewer checked it before the release, and what they found is fixed. The total has not been compared with the real game.

- `js/engine/together.js` shares the time, `together()` in `js/screens/totals.js` draws it in the `#every` panel. It takes the place of the table "Every skill".
- `s.e` on a skill means "used once every `e` seconds". Without it a skill is off, so nobody's numbers change until they choose.
- The main skill is the first one in the list, as everywhere in the app, so "Main" moves a skill to the front. It fills the time that is left.
- `takes` from `Dmg.calc()` is how long one use keeps you busy, before a waiting time. `use` is how often you use it with the waiting time.
- A skill you hold, such as Cyclone, has no single use, so one time counts as `HOLD` seconds.
- When everything takes more time than there is, all of it happens less often and the main skill gets nothing. The page says so.
- `why()` gives the reason a skill is left out: Spirit gems, minions, totems, skills that go off by themselves, skills without damage, and skills that do not fit the weapons.
- `damage()` adds it up. Hits go down with the share of the time. A lasting effect stays between uses, but never does more than it can alone. Of bleeding, poison and burning only the strongest hurts, so a weaker one from another skill only fills the gaps.
- When the main skill itself is left out, `main` is empty and the page says so in place of a total of 0. When the mana cost of a skill is not known, `lasts` is `null` and the page says "not known".
- `Numbers.effect()` also gives `all`, the change of this total, but only when some skill has `e`. `brief()` keeps the last 4 builds, because working out every skill twice made each change slow.
- The `#every` panel is not drawn again while a button in it is pressed down. Without that, leaving the seconds field by pressing a button lost the press.
- Advice on Plan and Loot still looks at the main skill only.

### What passives give, and their order (live in 1.11.0)

A fresh reviewer checked it before the release, and what they found is fixed.

**Keep the interface.** A mock-up with new map colours, a legend and a slider was turned down: the owner likes the page as it is and only wants the features. New features go into the parts a screen already has.

- `js/engine/passives.js` thinks, `js/screens/tree.js` draws. The passive card says what a passive gives, and two lists under the map show the best ones close by (`Plan.optionsSteps`) and the order.
- 30 of the 99 passives in the example build change no number the app has. Say "cannot measure" and never that they are useless. Attributes have their own text.
- Our builds save passives in the order they were taken, and shared links keep it. Path of Building codes have them by number. `isOrder()` checks if they connect one by one and are not simply sorted by number; if not, `suggest()` makes an order and the page says it is a suggestion.
- The order looks at one tree at a time, with the other one taken in full, because subclass points are separate.
- `app.past` is the moment shown on the map. `Tree.refresh()` then gets a copy of the build, so nothing is saved, and every `tree()` ends it. Nothing may change the build meanwhile: taps on the map do nothing, and the buttons in `CHANGES` in `js/ui/events.js` only bring back today. A new button on Tree that changes the build must go in that list.
- The biggest build we know takes about 26 seconds for a suggested order, and the page keeps working meanwhile.

Left out on purpose: trade search and prices, party play, and most of Path of Building's settings.

What the security check taught (a fresh reviewer, before 1.3.0):

- Builds, links and codes come from strangers, and the danger is a frozen page. Any list or text from outside needs a limit before a regex or a loop touches it: see `MOST` in `js/engine/pob.js` and `few()` in `js/core/clean.js`.
- A link never saves a build by itself. `offer()` in `js/core/change.js` asks first.
- `Plan.gives()` is slow for a made-up build, so the table cells fill in with `later()`, and `Plan.basis()` is worked out once for a table.
- `heavy()` in `tools/pobcode.mjs` makes the slowest build we know. Use it to try new screens.

How the menu works:

- `TABS` in `js/ui/shell.js` is the menu. A screen in `under` opens from another screen and is not in the menu itself, so it needs its own way there and back. Skills and Gear open from Plan, and the four Stats screens have their own row, `NUMBERS`.
- A tab always opens its first screen. `OLD` sends old addresses such as `#now` to their new place.
- What Buddy did: warnings (`js/screens/fix.js`) and "I levelled up" are on Plan, "What did you just get?" and the bag are on Loot, and the next step is on Story.
- "More ideas" on Plan is only worked out while a list is open, because Plan is drawn again after every tap.

How the look works:

- Every screen is made of `.op` panels: black, in an iron frame, on an old map, and the same in both themes. The rules are at the top of `css/overview.css`. The frame, line, parchment and map are drawn for this app in `icons/`.
- `.op` and `dialog` have their own colours in `css/tokens.css`, so anything put inside adapts by itself. `.op` also sets `--page` to its own padding, so what runs to the edge of the page runs to the edge of the panel.
- Put all text in a panel. Only Overview has its title on the map.
- `panels()` in `js/core/dom.js` takes the text of a whole screen and starts a new panel at each `h1` or `h2`. Use it when a screen is built as one string, and never inside another panel.
- The header, the menu rows, the warnings, the Plan bar, the passive card on the tree and the short messages stay plain, so they stand out from the panels.

How Overview works:

- `js/screens/overview.js` draws it, and it never changes the build. It is the first screen of the Plan tab, so builds, imports and shared links open there. A brand-new build still opens on Plan.
- An opened item uses `card()` from `js/screens/finds.js`. Unique items have no `h` or `m`, so they have their own small card.
- It brought in the look that every screen now shares. See "How the look works".
- The tree picture is `Tree.snapshot()`. `redraw` in `js/main.js` draws it again when the size or the colours change.

How pasting an item works:

- `js/engine/paste.js` reads the text, `pasted()` in `js/screens/finds.js` shows the answer. It is read as soon as it is pasted.
- Ctrl+Alt+C in the game adds a line such as `{ Prefix Modifier "Healthy" (Tier: 5) }` above each stat. That side wins over what `Stats.read()` works out, so nothing is asked. A stat the data does not know gets a group that starts with `game`, so the free places are still right.
- Plain Ctrl+C has no sides, so some stats may still be a question or unknown.
- English only. Unidentified items, cut gems and things you do not wear get a plain message.
- Unique items count at their average roll, and runes in them are not counted.
- The format was checked against the public samples of Exiled Exchange 2, not in the game itself. `tools/copied.mjs` has our own samples. If a real item fails, add the same shape there.

How damage over time works:

- `js/engine/dots.js` works it out and `Dmg.calc()` adds it up: `dps` is the one total, `hitDps` the hits, `over` the list of lasting effects. Use `Dmg.counts(r)` to ask if a skill has any damage, because some never hit.
- Only the strongest bleeding, poison or burning hurts an enemy, unless something allows more. The chance and how long it lasts decide how often one is there.
- Different from Path of Building on purpose: a stronger effect "with Critical Hits" only counts for the critical share, a skill with a waiting time only counts while its effect is there, and when one hand alone causes it, half the hits count.
- Not counted, and the Damage page says so: burning or poisoned ground, effects that spread, minions, and several skills together.

How "what it goes with" works:

- `js/engine/match.js` thinks, `goes()` in `js/screens/finds.js` draws. `TOPICS` lists what can go together: `give` causes it, `want` gets more from it, `may` is a weak sign such as added fire damage. `REACH` is for stats that only work for some skills.
- `OTHER` leaves out lines about yourself, and `NOT` leaves out "cannot inflict". A new topic or line needs a line in the check "stat lines are linked to the right subject".
- "Missing" offers a support only when it can be used in the build as it is now, not as it would be with the item on.
- Some unique weapons have a base without damage in the data. `Loot.judge()` says to compare those in the game, and the list of unique items leaves them out.
- `combosSteps()` tries supports one by one, so draw it with `later()`. A made-up item and build blocked the page for over a second when it was done in one go.
- A unique item or a rune opens on Loot first. The player decides if it goes in the bag.

How Stats works:

- `js/engine/numbers.js` lists every number, `js/screens/totals.js` draws them (the address is still `#totals`).
- `js/core/past.js` keeps the build from before the last change. `seen()` is called in `strip()`, so every way of editing counts. It is only in memory: no new storage.
- `last()` is the line in the header with what the last change did. A new number goes in `Numbers.all()` with `up: -1` when less is better.

How mana works:

- `js/engine/mana.js` works it out, `js/screens/mana-view.js` draws the table under Stats, Damage. Overview and Plan use the same answer. The steps and rounding follow `CalcOffence.lua` in Path of Building.
- Checked with the real level 11 character: cost, mana used a second and mana back a second are the same as in Path of Building.
- `SOON` is the 10 seconds of the warning. A change that causes it gets `o.mana`, which is a note and not a `bad`, so the player can still try it. The buddy ranks it lower.
- Only the main skill is warned about. The time is for one skill used without a break, without flasks, leech or mana for kills.
- `Dmg.calc()` gives `use`, how often you use a skill. `sp` is how often it hits, which is not the same for skills that charge up.
- `lasts` is `null` when the app cannot time a skill: totems, crossbow reloads, triggers, and skills that do not hit.
- Stats that only work now and then are listed under the table and not counted. A new kind of stat goes in `STATS`.
- One difference on purpose: for skills you hold, attack speed also raises the cost. The game data says so, and Path of Building does not count it.

How step 1 works:

- `b.fix` holds how far the game's numbers are from the app's, for `s`, `d`, `i` and `spirit`. Saving the difference keeps it right when gear changes. `R.totals()` adds it, so damage and defence follow. `T.own` is the number without it.
- `s.k` on a skill is its support sockets, when the player filled them in. Without it, `roomOf()` in `js/engine/ideas.js` guesses from the level.
- `R.lacks()` says what is missing for a gem. Every new gem suggestion must ask it first. A suggestion that cannot be used yet says what it needs.
- A support has no need of its own, but each one adds 5 to the attribute of its colour that you need in total. The game text ("Support Requirements: +5 Str") and Path of Building agree. 29 supports have no colour in the source, so they are `x` in `gems.json` and are not counted.

How Plan works:

- `js/engine/plan.js` thinks, `js/screens/plan.js` draws. A tried change is plain data (`sup`, `skill`, `gear`, `take`, `drop`). The screen puts the list of them on top of the saved build every time it draws, so the saved build only changes with **Keep**, and a change that is no longer possible drops out.
- Tried changes live in memory only. Reloading the page forgets them.
- `Plan.options()` lists what fits a place, and `Plan.best()` is the buddy. Both are slow, so the screen fills them in with `later()`.
- A dash means the calculators cannot see an effect. The buddy says so when a swap would lose such a part, and ranks that swap lower.
- The buddy never leads with things the player does not have: unique items are only in the lists you open, and example items come last.
- Example items use average stats from `Loot.addsSteps()`, the same ranking as Craft.
- `b.no` holds the names from "Not for me". `Ideas` leaves them out too.

How the import works:

- `js/engine/pob.js` reads the code, `fromPob()` in `js/ui/events.js` shows the result. The code is base64url over zlib over XML, with `PathOfBuilding2` as its root. A first-game code has `PathOfBuilding` and is turned down.
- Codes come from strangers. The unpacked size, the number of tags and the depth have limits, the XML reader is our own so it runs in Node too, and the result still goes through `clean()`.
- Path of Building keeps story rewards as passives of their own (`isQuestReward` in its tree). `GIFTS` in `js/engine/pob.js` links them to ours. Passive points from the story are not in a code, so the finished acts decide those.
- `b.pen` is what the story takes off the resistances, when it is not what the level suggests. Change a level with `R.setLevel()`, which drops an old answer. An empty `b.sub` means no subclass yet, so show `R.who(b)` and not `b.sub`.
- `data/def.json` only had some numbers for resistances, so +6% did not count for defence. `load()` in `js/engine/defence-engine.js` adds the general line. After new game data, run the check "every resistance counts".
- It always makes a new build. Anything left out is said in the window, so add a note when you skip something new.
- Passive ids and the choices on passives are the same as in our tree data. Passives for weapon set 2 or 3 only are left out, because the app has one tree.
- Path of Building saves finished armour but not finished damage, so `weapon()` works that out with quality. Unique items lose their exact rolls.
- Its saved attributes and Spirit become `b.fix` when the app gets something else. A big difference there means the import missed something.
- `tools/pobcode.mjs` makes the codes for the checks, from the format in the public source. If a real code fails, add the same shape there, never the code itself.

## Adding up stats of the same kind (being planned, nothing built or approved)

The owner asked for a plan. The code and the source of Exiled Exchange 2 were read. Still to do: a mock-up in the app's own look, the plan with questions, and then stop for a yes.

What Exiled Exchange 2 does (`renderer/src/web/price-check/filters/pseudo/index.ts` in `Kvan7/Exiled-Exchange-2`):

- It adds up fire, cold, lightning and chaos resistance, and all elemental resistance together. There, a line for all three counts three times and a line for two counts twice.
- It adds up each attribute. Life also gets 2 for each Strength and mana 2 for each Intelligence, but only when the item has life or mana itself.
- It also has energy shield and movement speed. Damage, attack speed and critical hits are commented out there.

What the code has:

- `read()` in `js/engine/rules.js` already turns a line into life, mana, Spirit, attributes and resistances, and knows the lines for two or three at once. It only matches whole lines, so minions, allies, "per" and "while" stay out by themselves. Using it again is safer than new patterns. It is private now. It skips negative attributes such as "-# to Strength", which a unique item has.
- `R.item(it)` gives the lines with runes and the anointment in `lines`, and the built-in ones in `imp`. Ranges such as `(10-20)` go through `R.mid()`. Stats in `h` are not in `lines`.
- `card()` in `js/screens/finds.js` draws the item on Loot, Craft, the copy on Craft, Overview and "What do I do with this?". Unique items return early there. `js/screens/gear.js` draws its own.
- Maximum resistances look alike and must not be added to the normal ones.

Suggestions, not decided by the owner:

- Show a total only when at least two lines feed it, or one line counts for several. Otherwise it repeats the line above it.
- Start with resistances, attributes, life and mana. Leave damage out, because the app already shows damage per second and what a stat does for the build.
- Only show it. It must not change any advice or total of the build.

Questions for the owner: does life include the 2 for each Strength, and does it show on every card or only on Loot and Craft?

## Suggested, waiting for a yes

- One file that backs up all builds and can be loaded again.
- Ask the browser to protect saved builds with `navigator.storage.persist()`.

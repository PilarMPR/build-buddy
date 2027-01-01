# Build buddy

A free companion for Path of Exile 2. Tell it what just dropped, and it shows where that works best in your build and what it does to your damage and life.

**[Open Build buddy](https://pilarmpr.github.io/build-buddy/)** · [Latest release](https://github.com/PilarMPR/build-buddy/releases/latest)

It runs in the browser on a phone or computer. There is no account, and once it has loaded it works without internet.

![The front page: the passive tree as a dark picture, and your builds in a black panel on an old map](docs/img/home.png)

| Plan | Loot | Tree | Calculator |
| --- | --- | --- | --- |
| ![The plan of a build, with the next change to make](docs/img/plan.png) | ![Pick what you just got](docs/img/loot.png) | ![A passive opened on the tree](docs/img/tree.png) | ![Damage worked out row by row](docs/img/calculator.png) |

## What it does

The menu has five places:

- **Plan:** a table of your skills, gear and passives with what each part gives you, and a warning when two things do not work together. Switch any part, watch damage, toughness and how long your mana lasts change, then keep it, undo it or save it as a new build. The buddy beside it suggests the next change and other options, warns when your main skill would empty your mana in under 10 seconds, and leaves out what you mark as "Not for me".
  - **Overview:** the whole build on one page, with its damage, defences, attributes, skills, gear and passives. Builds and shared links open here.
  - **Stats:** every number of your build on one page. After each edit, every number shows how much it went up or down, for the last change or for everything since you started. Damage, Defence and a calculator you can change and save as an Excel file have their own pages here. Bleeding, poison, burning and other damage over time are part of the total. Say how often you use each skill, and you also get one total for all your skills together, with the mana they use.
  - **Details:** the name, class and level, your notes, and sharing. If your game shows other attributes or Spirit than the app works out, type them here.
- **Loot:** pick the gem, rune or item you just got and see its best use. Copy an item in the game with Ctrl+Alt+C and paste it, read it from a photo or type it in, and get one answer: wear it, keep it for later, craft on it, or sell it or break it down. For an item you also see what each stat does for you, which of your skills, supports and passives it goes with, what is still missing for it, and which stats to look for next. Got an orb, an essence, an omen, a quality item or something else? Pick it, and see what it does, what can go wrong and the best places for it in your build. Your bag is here too, and for every place in your gear the stats that would help most.
  - **Craft:** open an item and see its free places, the next orb to use and its risk, and which stats would help your build most. Before you spend anything, try orbs on a copy: pick what each one adds or takes away, and see what that does to your damage and how tough you are.
- **Tree:** search the whole passive tree, and take or undo points. Each passive says what it gives your build, a list shows the best ones close to you, and you can look back at the order you took them in.
- **Story:** the next step, and every step in each act, so you do not miss a permanent reward.
- **Look up:** gems, items, stats, monsters, areas, essences and more in one search.

And also:

- **Several builds:** keep as many as you like, compare them, and share one with a link.
- **Import:** press **Import a build** and paste a code from Path of Building for Path of Exile 2. You get a new build with its level, passives, skills and gear, and a list of anything that could not be brought in.

Game data is for patch 1.0.1. The numbers are estimates that use the average roll of each stat. Named bosses have no numbers yet.

## Planned

This is not in the app yet:

- **Loot filter:** a file for the game that highlights what your build is looking for.

## Your builds are saved on your device

Builds save automatically in the browser you use, and are not sent anywhere. They are still there after you close the browser, go offline, or get an update.

You can lose them if you clear the site's data, use a private window, or the device runs very low on space. Safari on iPhone can also delete them after about a week without a visit, unless you add the app to the Home Screen.

For a backup, or to move a build to another device, press **Share** on its card and keep the link. The link includes the build's notes. Opening a link shows what is in it and asks before adding the build.

## Put it on your phone

1. Open https://pilarmpr.github.io/build-buddy/ in Chrome (Android) or Safari (iPhone).
2. Android: press **Install on this device** on the front page, or open the menu and choose **Add to Home screen**. iPhone: press Share, then **Add to Home Screen**.

## Run it on a computer

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing to install and no build step.

```
git clone https://github.com/PilarMPR/build-buddy.git
cd build-buddy
node tools/serve.mjs
```

Then open http://127.0.0.1:8080.

## Change it

| Folder | What is in it |
| --- | --- |
| `js/core` | The open build, saving, undo, and checking of anything that comes from outside |
| `js/engine` | Game rules and numbers. No page code, except for the word marker in `words.js` |
| `js/calc` | The calculator: formulas, sheets and the Excel file |
| `js/screens` | One file for each screen |
| `js/ui` | Tabs, search windows, explanations, questions, and what each button does |
| `css` | `tokens.css` holds the colours of the parchment and dark themes, the fonts and the sizes. Then plain elements, shared parts, single screens, the black panels with Overview, and the front page |
| `data` | The game data. See [docs/DATA.md](docs/DATA.md) |
| `tools` | The local server, the checks and the data builders |

- **A new screen**: write a function that draws it, add it to `SCREENS` and `TABS` in `js/ui/shell.js`, and add its section to `index.html`.
- **A new button**: give it `data-act="name"` and add `name` to `act`.
- **A new row in the calculator**: add it in `js/calc/sheets.js`. The formula is written once and used by both the app and Excel.
- **Every change to a build** goes through `change()`, which saves, redraws and offers Undo.
- **Text from outside** goes through `esc()` before it reaches the page, and builds go through `clean()`.
- If you store something new in the browser, or contact a new website, update `legal.html` too.

Before you publish a change:

```
node tools/test.mjs     # the numbers, about 35 seconds
node tools/check.mjs    # the whole app in Chrome or Edge, about a minute
node tools/stamp.mjs    # tells phones there is a new version
```

To save time, run the parts side by side: `test.mjs 1/3`, `test.mjs 2/3`, `test.mjs 3/3`, `check.mjs screens`, `check.mjs use 1/3`, `check.mjs use 2/3` and `check.mjs use 3/3`. While you work, `test.mjs "word"` runs only the checks with that word in their name.

If you forget `stamp.mjs`, phones that already have the app keep the old version.

[CLAUDE.md](CLAUDE.md) has the current state of the project and what comes next.

## Licences and credits

Game data comes from [Path of Building Community](https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2). See [THIRD-PARTY.md](THIRD-PARTY.md).

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

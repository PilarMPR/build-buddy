# Build buddy

A companion for Path of Exile 2. Tell it what you found and it says where that works best. It also has a damage and life calculator, the passive tree, your gear, a story tracker and a search of all the game data.

It is a web app that installs on a phone and works without internet. Builds stay in your browser.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.

## Put it on your phone

1. Open https://pilarmpr.github.io/build-buddy/ in Chrome (Android) or Safari (iPhone).
2. Android: press **Install on this device** on the front page, or open the menu and choose **Add to Home screen**. iPhone: press Share, then **Add to Home Screen**.

You can keep as many builds as you like. To move one to another device, press **Share** on its card and open the link there.

## Run it on a computer

You need [Node.js](https://nodejs.org) 22 or newer. There is nothing to install and no build step.

```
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
| `css` | `tokens.css` holds the colours of the parchment and dark themes, the fonts and the sizes. Then plain elements, shared parts, single screens and the front page |
| `data` | The game data. See [docs/DATA.md](docs/DATA.md) |
| `tools` | The local server, the checks and the data builder |

- **A new screen**: write a function that draws it, add it to `SCREENS` and `TABS` in `js/ui/shell.js`, and add its section to `index.html`.
- **A new button**: give it `data-act="name"` and add `name` to `act`.
- **A new row in the calculator**: add it in `js/calc/sheets.js`. The formula is written once and used by both the app and Excel.
- **Every change to a build** goes through `change()`, which saves, redraws and offers Undo.
- **Text from outside** goes through `esc()` before it reaches the page, and builds go through `clean()`.
- If you store something new in the browser, or contact a new website, update `legal.html` too.

Before you publish a change:

```
node tools/test.mjs     # the numbers, 1 second
node tools/check.mjs    # the whole app in Chrome or Edge, about a minute
node tools/stamp.mjs    # tells phones there is a new version
```

If you forget `stamp.mjs`, phones that already have the app keep the old version.

## Licences

See [THIRD-PARTY.md](THIRD-PARTY.md).

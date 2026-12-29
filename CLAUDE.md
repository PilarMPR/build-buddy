# Build buddy: project notes and handoff

An offline Path of Exile 2 companion. Read `README.md` first for what it does, the folders and how to add things. This file holds what the README does not: how to work here, what was decided, and what comes next.

This repo is public. Keep personal details, private builds and local paths out of it.

## Where things stand (2026-12-29)

- Version 1.1.0 is live at https://pilarmpr.github.io/build-buddy/ and published as a GitHub release. It is the parchment and crimson look on top of 1.0.0.
- All checks passed on the released files.
- Looting and crafting were asked for next. **Nothing has been built or researched for them yet.**
- Never tested on a real phone, in Safari, or with a screen reader.

## Continue on another computer

1. Clone the repo, or `git pull` if it is already there.
2. Set the git email for this repo to the account's GitHub noreply address: `git config user.email <address>`. This setting does not travel with a clone, and a global email would become public in the commits.
3. `node tools/serve.mjs`, then open http://127.0.0.1:8080. Node 22 or newer, no packages.
4. Builds live in each browser. To bring one over, use **Share** on its card. The local address and the live site also keep separate builds.

## Publishing

- **A push to `main` updates the live site** within a few minutes. Ask the owner before every push or release, and show the change locally first.
- Before a push, after the last edit, run `test.mjs`, `check.mjs` and `stamp.mjs` (see README). Changes to `.md` files and `docs/` do not need a new stamp.
- `check.mjs screens` and `check.mjs use` can run at the same time to save time. Add a folder to get screenshots, and look at them: passing checks do not prove a screen looks right.
- Formatting: `npx prettier@3.3.3 --write js css index.html legal.html`. Format before stamping, because it changes the files.

## Decisions to keep

- A full website on GitHub Pages, not a claude.ai Artifact. An older Artifact version exists, is out of date and still has bugs that are fixed here.
- Plain ES modules. No packages, build step, accounts or server.
- Parchment is the default for everyone. Dark is a choice, and the device setting is not followed.
- One accent, crimson, for game words, links, titles and main buttons. Blue means better and burnt orange means warning. Item and gem colours follow the game. The passive tree stays dark in both themes.
- Colours come only from `css/tokens.css`. The tree is drawn on a canvas that reads the same tokens.
- Interface text is short and in plain words.
- Named bosses have no numbers, because Path of Building's boss files still hold data from the first game. Do not fill them with guesses.

## Next: looting and crafting

The request was only "add looting" and "and crafts". The reading below is a proposal and has not been confirmed. Check it with the owner before building.

**Looting:** for the open build, say what to pick up, what to keep or sell, and what to leave. Possibly also save a loot filter file for the game.

**Crafting:** start from an item you have or want, show which stats can still go on it, and suggest the next step for this build.

What the data already has:

| Data | Useful for |
| --- | --- |
| `items.json` `mods` | Prefix (`p: 1`) or suffix (`p: 0`), item kinds (`w`), group (`g`), and each tier with its level and text (`t`) |
| `items.json` `bases`, `uniques`, `runes` | Item types, their level and kind, unique items, socket stats |
| `extras.json` `essences`, `emotions` | Level, and which stat each gives on which item |
| `extras.json` `corrupted`, `flask`, `charm` | Corrupted, flask and charm stats |

Code to reuse: `Ideas.item()` in `js/engine/ideas.js` judges an item for the open build, `js/screens/finds.js` reads an item by hand, `js/screens/photo.js` reads one from a photo, and the bag is on the Buddy screen.

What is missing:

- What each currency orb and omen does. It is not in the data. Look it up for the current patch and record the source in `docs/DATA.md`.
- How likely each stat is. The data has no chances, so do not show odds without a source.
- Prices. They need a website the app would contact, so ask first and update `legal.html`.
- The loot filter format for Path of Exile 2. Read the official documentation before writing one, and test the file in the game.

## Suggested, waiting for a yes

- One file that backs up all builds and can be loaded again.
- Ask the browser to protect saved builds with `navigator.storage.persist()`.

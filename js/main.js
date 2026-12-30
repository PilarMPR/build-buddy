// Start here. Loads the game data, then the saved builds, then draws the first screen.
import { act, app } from './core/app.js';
import { $ } from './core/dom.js';
import { clip, offer, toast } from './core/change.js';
import { fromCode, toCode } from './core/clean.js';
import { KEY, load, persist, sync } from './core/store.js';
import { Rules } from './engine/rules.js';
import { Dmg } from './engine/damage-engine.js';
import { Guard } from './engine/defence-engine.js';
import { Mana } from './engine/mana.js';
import { Photo } from './engine/photo.js';
import { Words } from './engine/words.js';
import { icon } from './ui/icons.js';
import { all, view } from './ui/shell.js';
import { listen } from './ui/events.js';
import { listenChat } from './ui/ask.js';
import { markAll, wordBack } from './ui/explain.js';
import { list } from './screens/look.js';
import { home, listenHome, openBuild } from './screens/home.js';
import { loot } from './screens/loot.js';
import { editShot, fillShot, formOf, readAnswer } from './screens/photo.js';
import { showInfo, toggle, tree } from './screens/tree.js';
import { Tree } from './screens/tree-map.js';
import { notes } from './screens/more.js';
import { drawTree } from './screens/overview.js';
import './ui/actions.js';

const json = async (name) => {
  const r = await fetch(`data/${name}.json`);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r.json();
};
const typing = () => document.activeElement?.matches?.('input,textarea,select');
const refresh = () => {
  if (document.body.dataset.view === 'look' && document.activeElement?.id === 'l-q') return list();
  if (app.B && !typing() && !document.querySelector('dialog[open]')) all();
};

Object.assign(act, {
  photo() {
    app.found = null;
    const move = view() !== 'loot';
    app.shot = app.shot?.st === 'ask' && !move ? null : { st: 'ask' };
    if (move) return void (location.hash = 'loot');
    loot();
  },
  pcopy: () => clip(Photo.PROMPT(app.B, 1), 'Copied. Paste it into Claude with your picture'),
  pread: () => readAnswer($('shot-a').value),
  pshut() {
    app.shot = null;
    loot();
  },
  pfill: fillShot,
  pedit: (d) => editShot(+d.i),
  pafix() {
    app.found = formOf(app.found.res);
    loot();
    $('found').scrollIntoView({ block: 'start' });
  },
  wback: wordBack,
  wshow(d) {
    $('wd').close();
    $('ch').close();
    act.ishow(d);
  },
  again: () => location.reload(),
});

// A link that ends in #b=code offers a copy of that build
function openShared() {
  if (!location.hash.startsWith('#b=')) return false;
  const b = fromCode(location.hash);
  const code = b && toCode(b);
  const have = b && Object.keys(app.S.list).find((id) => toCode(app.S.list[id]) === code);
  history.replaceState(null, '', have ? '#overview' : '#home');
  if (have) openBuild(have);
  all();
  if (have) toast('You already have this build');
  else if (b) offer(b);
  else toast('That link is not complete. Ask for it again');
  return true;
}

async function boot() {
  try {
    Rules.load(...(await Promise.all(['gems', 'tree', 'items'].map(json))));
  } catch {
    $('wait').innerHTML = '<p>The game data did not load.</p><button id="again" class="go">Try again</button>';
    $('again').onclick = () => location.reload();
    return;
  }
  load();
  $('wait').remove();
  for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon) + el.innerHTML;
  Tree.init($('cv'), {
    // While the map shows an earlier moment, a tap goes back to today and changes nothing
    toggle: (id) => (app.past ? tree() : toggle(id)),
    select(id) {
      if (app.past) tree();
      app.info = id;
      showInfo(id);
    },
    hover: (id) => app.past || (id ? showInfo(id, true) : showInfo(app.info)),
  });
  listen();
  listenChat();
  listenHome();
  $('notes').oninput = (e) => notes(e.target.value);
  app.ready = true;
  addEventListener('hashchange', () => {
    if (openShared()) return;
    all();
    scrollTo(0, 0);
  });
  const redraw = () => {
    if (document.body.dataset.view === 'home') home();
    if (document.body.dataset.view === 'overview') drawTree();
  };
  addEventListener('resize', redraw);
  addEventListener('themechange', redraw);
  $('theme').value = window.theme.get();
  $('theme').onchange = (e) => window.theme.set(e.target.value);
  addEventListener('beforeunload', () => app.unsaved && persist());
  addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    sync();
    refresh();
  });
  if (!openShared()) all();
  if (app.broken) toast('Your saved builds could not be read. A copy of them is kept in this browser');
  navigator.storage?.persist?.().catch(() => {});

  // The rest arrives while the first screen is already usable
  json('words')
    .catch(() => ({}))
    .then((w) => {
      Words.load(w, Rules.G.gems, [...Rules.G.node.values()]);
      markAll();
    });
  const later = (name, use, fail) =>
    json(name)
      .then(use)
      .catch(() => (app[fail] = true))
      .then(refresh);
  await Promise.all([
    // Hits and damage over time make one total, so they are only used together
    Promise.all([json('dmg'), json('dots')])
      .then(([d, o]) => Dmg.load(d, o))
      .catch(() => (app.dFail = true))
      .then(refresh),
    later('def', Guard.load, 'gFail'),
    later('costs', Mana.load, 'mFail'),
    later('extras', (x) => (app.X = x), 'xFail'),
  ]);
  if ('serviceWorker' in navigator && location.protocol === 'https:') offline();
}
function offline() {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => had && toast('A new version is ready. Close and open the app to use it'));
}
boot();

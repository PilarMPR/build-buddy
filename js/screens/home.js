// The front page: all your builds, and what the app can do.
import { act, app } from '../core/app.js';
import { code, start, toast } from '../core/change.js';
import { $, copy, esc, num, opts } from '../core/dom.js';
import { clean, toLink } from '../core/clean.js';
import { newest, persist } from '../core/store.js';
import { Dmg } from '../engine/damage-engine.js';
import { Rules } from '../engine/rules.js';
import { icon } from '../ui/icons.js';
import { all } from '../ui/shell.js';
import { Damage } from './damage-view.js';
import { Tree } from './tree-map.js';

const PARTS = [
  ['buddy', 'now', 'Buddy', 'Pick what just dropped. It shows the best place for it, and what to fix or do next.'],
  ['build', 'gear', 'Build', 'Your skills, supports and gear, with a warning when two things do not work together.'],
  ['tree', 'tree', 'Tree', 'The whole passive tree. Search it, see the shortest way, and take or undo points.'],
  ['numbers', 'calc', 'Numbers', 'Damage, life and resistances as a spreadsheet you can change and save for Excel.'],
  ['story', 'story', 'Story', 'What to do in each act, so you do not miss a permanent reward.'],
  ['look', 'look', 'Look up', 'Every gem, item, stat, monster and area in one search.'],
];
const short = (x) => (x >= 100 ? Math.round(x).toLocaleString('en') : String(Math.round(x * 10) / 10));

function card([id, b]) {
  const T = Rules.totals(b);
  const bad = Rules.check(b, T).out.length;
  const i = Dmg.ready() && b.skills.length ? Damage.main(b) : -1;
  const hit = i >= 0 ? Dmg.calc(b, i, 0, { quiet: 1 }) : null;
  const open = id === app.S.cur;
  const name = esc(b.name);
  return `<article class="card${open ? ' open' : ''}"><canvas data-snap="${esc(id)}" aria-hidden="true"></canvas>
<div class="cb"><h3>${name}</h3><p class="lab">Level ${b.level} ${esc(b.sub)}, ${esc(b.cls)}${open ? '. <b class="ok">Open now</b>' : ''}</p>
<dl><div><dt>Life</dt><dd>${T.life.toLocaleString('en')}</dd></div><div><dt>${hit && !hit.bad ? esc(b.skills[i].n) : 'Damage'}</dt><dd>${hit && !hit.bad ? short(hit.dps) : '–'}</dd></div><div${bad ? ' class="bad"' : ''}><dt>To fix</dt><dd>${bad || 'Nothing'}</dd></div></dl>
<div class="row"><button class="go" data-act="bopen" data-id="${esc(id)}" aria-label="Open ${name}">Open</button><button data-act="bdup" data-id="${esc(id)}" aria-label="Copy ${name}">Copy</button>${open || !app.B ? '' : `<button data-act="bcmp" data-id="${esc(id)}" aria-label="Compare ${name} with the open build">Compare</button>`}<button data-act="bcode" data-id="${esc(id)}" aria-label="Share ${name}">Share</button><button data-act="del" data-id="${esc(id)}" aria-label="Delete ${name}">Delete</button></div></div></article>`;
}
// A build that cannot be worked out still gets a card, so it can be shared or deleted
function safeCard(x) {
  try {
    return card(x);
  } catch (e) {
    console.error(e);
    const [id, b] = x;
    return `<article class="card"><div class="cb"><h3>${esc(b.name)}</h3><p class="sub">Something in this build cannot be worked out.</p><div class="row"><button data-act="bopen" data-id="${esc(id)}">Open</button><button data-act="bcode" data-id="${esc(id)}">Share</button><button data-act="del" data-id="${esc(id)}">Delete</button></div></div></article>`;
  }
}
export function home() {
  const list = Object.entries(app.S.list).sort((a, b) => b[1].at - a[1].at);
  const n = list.length;
  $('h-builds').innerHTML = n
    ? `<div class="ttl"><h2>Your builds</h2><p class="lab">${n === 1 ? 'One build' : n + ' builds'}, saved in this browser</p></div><div class="cards">${list.map(safeCard).join('')}<button class="card new" data-act="new"><span>+</span>New build</button></div>`
    : `<h2>Start your first build</h2><p class="sub">You can keep as many builds as you like and compare them.</p><div class="row"><button class="go" data-act="new">New build</button><button data-new="cyclone">Look at a level 65 example</button></div>`;
  $('h-parts').innerHTML = PARTS.map(
    ([c, v, t, d]) => `<${app.B ? `a href="#${v}"` : 'div'} class="part c-${c}">${icon(c)}<h3>${t}</h3><p>${d}</p></${app.B ? 'a' : 'div'}>`,
  ).join('');
  Tree.poster($('sky'));
  for (const el of document.querySelectorAll('[data-snap]')) Tree.snapshot(el, app.S.list[el.dataset.snap]);
}

// Opens another build
export function openBuild(id) {
  if (!app.S.list[id]) return;
  Object.assign(app, { shot: null, found: null, info: null, LAST: null, treeUndo: [] });
  app.S.cur = id;
  app.B = app.S.list[id];
  persist();
}
const go = (v) => {
  if (location.hash === '#' + v) all();
  else location.hash = v;
};
const subs = () => ($('n-sub').innerHTML = opts(Rules.CLASSES[$('n-cls').value].map((x) => [x, x])));

export function listenHome() {
  $('n-cls').innerHTML = opts(Object.keys(Rules.CLASSES).map((x) => [x, x]));
  $('n-cls').onchange = subs;
  $('nb-x').onclick = () => $('nb').close();
  $('nb-f').onsubmit = (e) => {
    e.preventDefault();
    const level = num($('n-lvl').value, 1, 100, 1);
    $('nb').close();
    start(
      clean({
        name: $('n-name').value.trim() || `${$('n-sub').value} ${Object.keys(app.S.list).length + 1}`,
        cls: $('n-cls').value,
        sub: $('n-sub').value,
        level,
        quest: level >= 60,
      }),
    );
    go('now');
  };
}
Object.assign(act, {
  new() {
    $('n-name').value = '';
    $('n-lvl').value = 1;
    $('n-cls').value = app.B?.cls || 'Warrior';
    subs();
    $('nb').showModal();
  },
  bopen(d) {
    openBuild(d.id);
    go('now');
  },
  bdup(d) {
    const b = copy(app.S.list[d.id]);
    b.name = (b.name + ' copy').slice(0, 60);
    const cur = app.S.cur;
    start(b);
    toast(`Copied. ${b.name} is open now`, () => {
      delete app.S.list[app.S.cur];
      app.S.cur = cur;
      app.B = app.S.list[cur] || null;
      persist();
      all();
    });
  },
  bcmp(d) {
    app.cmp = d.id;
    go('totals');
    setTimeout(() => $('cmp').scrollIntoView({ block: 'start' }), 120);
  },
  bcode: (d) =>
    code('Share this build', 'Anyone who opens this link gets their own copy. It includes the name and your notes.', toLink(app.S.list[d.id]), false),
  del(d) {
    const id = d.id || app.S.cur;
    const b = app.S.list[id];
    const was = app.S.cur;
    delete app.S.list[id];
    if (id === was) {
      app.S.cur = newest();
      app.B = app.S.list[app.S.cur] || null;
      app.treeUndo = [];
    }
    persist();
    if (!app.B) location.hash = 'home';
    all();
    toast(`Deleted ${b.name}`, () => {
      app.S.list[id] = b;
      app.S.cur = was;
      app.B = app.S.list[was];
      persist();
      all();
    });
  },
});

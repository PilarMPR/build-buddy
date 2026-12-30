// Tree tab: the map, the details of one passive, and search.
import { act, app } from '../core/app.js';
import { hideToast, toast } from '../core/change.js';
import { $, copy, esc, opts } from '../core/dom.js';
import { save } from '../core/store.js';
import { Ideas } from '../engine/ideas.js';
import { Passives } from '../engine/passives.js';
import { Plan } from '../engine/plan.js';
import { Rules } from '../engine/rules.js';
import { next } from './ideas.js';
import { later } from './later.js';
import { Tree } from './tree-map.js';
import { all, strip, view } from '../ui/shell.js';

const G = Rules.G;
const R = Rules;
export const tm = () => {
  if (!app.B.sub) app.mode = 'main';
  $('t-main').setAttribute('aria-pressed', app.mode === 'main');
  $('t-sub').setAttribute('aria-pressed', app.mode === 'sub');
  $('t-sub').textContent = app.B.sub || 'No subclass yet';
  $('t-sub').disabled = !app.B.sub;
  $('tundo').disabled = !app.treeUndo.length;
  $('t-attr').value = app.attr;
};
export function tree() {
  app.past = null; // any change shows the tree of today again
  $('t-say').textContent = '';
  tm();
  treeTip();
  Tree.refresh(app.B, app.mode);
  showInfo(app.info);
  find();
  lists();
}
const num = (x) => String(Math.abs(x) >= 100 ? Math.round(Math.abs(x)) : Math.round(Math.abs(x) * 10) / 10);
const seen = (p) => Math.abs(p) >= Plan.SMALL;
const says = (o, sign = (p) => (p > 0 ? '+' : '−')) =>
  [
    [o.dmg, 'damage'],
    [o.tough, 'toughness'],
  ]
    .filter(([p]) => seen(p))
    .map(([p, t]) => `${sign(p)}${num(p)}% ${t}`)
    .join(', ');
// What the passive does for this build, in one or two lines
function gives(n, own) {
  const w = Passives.worth(app.B, n.i, app.attr);
  if (!w) return '';
  const l = [];
  if (own) {
    const v = says(w.own);
    if (v) l.push(`Gives you <b>${v}</b>.`);
    const lose = w.more > 0 && says(w.lose);
    if (lose) l.push(`Taking it out removes ${w.more + 1} passives: <b>${lose}</b>.`);
    if (v) return l.map((x) => `<p>${x}</p>`).join('');
  } else {
    const v = says(w.all);
    const each = w.points > 1 && says({ dmg: w.all.dmg / w.points, tough: w.all.tough / w.points });
    if (v) l.push(`${w.points > 1 ? `All ${w.points} points give` : 'Would give'} you <b>${v}</b>.${each ? ` For each point: ${each}.` : ''}`);
    if (v && n.t === 'key') l.push('The number may miss a drawback, so read it first.');
    if (v) return l.map((x) => `<p>${x}</p>`).join('');
  }
  l.unshift(
    n.t === 'attr'
      ? 'No damage or toughness from this one. You may need it for gems, gear or as a way to others.'
      : n.t === 'jewel'
        ? 'What it gives depends on the jewel.'
        : 'The app cannot measure this one. It may still help you.',
  );
  return l.map((x) => `<p>${x}</p>`).join('');
}
export function showInfo(id, hover = false) {
  const el = $('info');
  const n = id && G.node.get(id);
  if (!n || !R.visible(app.B, n)) {
    el.hidden = true;
    return;
  }
  const t = R.nodeText(app.B, n),
    own = app.B.tree.includes(id),
    p = own ? null : R.path(app.B, id),
    c = p && R.cost(app.B, p),
    kind =
      { key: 'Keystone, a rule change with a drawback', jewel: 'Jewel socket', big: n.a ? 'Subclass passive' : 'Notable', attr: 'Attribute' }[n.t] ||
      'Small passive';
  el.innerHTML = `<h3>${esc(t.name)}</h3><p class="c">${kind}. ${own ? 'Taken' : p ? (c ? `Costs ${c} ${c === 1 ? 'point' : 'points'} from here` : 'Free') : 'Not reachable'}</p>${t.s.length ? `<ul>${t.s.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}${gives(n, own)}${n.t === 'jewel' && own ? '<p>Add the jewel itself under Gear.</p>' : ''}${
    !hover && own && n.o
      ? `<label>${n.t === 'attr' ? 'Gives' : 'Your choice'} <select id="n-opt" data-n="${id}">${n.t === 'attr' ? '' : '<option value="">Choose one</option>'}${opts(
          n.o.map((o, i) => [i, o[0]]),
          app.B.opt[id] ?? '',
        )}</select></label>`
      : ''
  }${hover ? '' : `<div class="row"><button class="go" data-act="node" data-n="${id}">${own ? 'Remove' : c > 1 ? `Take all ${p.length}` : 'Take'}</button><button data-act="ninfo">Close</button></div>`}`;
  el.hidden = false;
}
// The best passives close by, and the order. Both are only worked out while they are open
const open = { best: true, order: false };
let marks = [];
let order = null;
const row = (name, tag, effect, text, button) =>
  `<div class="nx"><div><b>${esc(name)}</b> <span class="lab in">${tag}</span><em>${effect}</em><small>${esc(text)}</small></div>${button}</div>`;
const nameOf = (id) => R.nodeText(app.B, G.node.get(id)).name;
const range = (o) => (o.from === o.to ? `${o.to}` : `${o.from} to ${o.to}`);
function best() {
  return later(
    `tree best ${app.attr}`,
    () => Plan.optionsSteps(app.B, 'points', app.attr),
    (l) => {
      marks = l.map((o) => o.do.id);
      return l.length
        ? `<p class="sub">The passives up to 6 points away that raise damage and toughness most for their points.</p><div class="row"><button data-act="tmark">Mark them on the map</button></div>${l
            .map((o) =>
              row(
                o.t,
                `${o.c} ${o.c === 1 ? 'point' : 'points'}`,
                says(o),
                o.d,
                `<button data-act="show" data-n="${o.do.id}" aria-label="Show ${esc(o.t)}">Show</button>`,
              ),
            )
            .join('')}`
        : '<p class="sub">Nothing within 6 points changes these numbers.</p>';
    },
  );
}
function steps(sub) {
  return later(
    `tree order ${sub}`,
    () => Passives.orderSteps(app.B, sub),
    (o) => {
      order = o;
      if (!o.l.length) return '<p class="sub">You have no passives here yet.</p>';
      return `<p class="sub">${
        o.own
          ? 'How the passives of this build were taken.'
          : 'The order of this build is not known, for example because it was imported. This is a suggestion: what helps most for its points comes first.'
      } The numbers use the gear, skills and level you have now. Show only lets you look, and your build stays as it is.</p>${o.l
        .map((x, i) => {
          const way = new Map();
          for (const id of x.ids.slice(0, -1)) way.set(nameOf(id), (way.get(nameOf(id)) || 0) + 1);
          const name = nameOf(x.ids.at(-1));
          return row(
            name,
            range(x),
            says(x) || 'No change the app can measure',
            [...way].map(([t, c]) => (c > 1 ? `${t} ×${c}` : t)).join(', '),
            `<button data-act="tpast" data-n="${i + 1}" aria-label="Show the tree after ${esc(name)}">Show</button>`,
          );
        })
        .join('')}`;
    },
  );
}
function lists() {
  const sub = app.mode === 'sub';
  const box = (id, title, body) =>
    `<details class="nc" data-tl="${id}"${open[id] ? ' open' : ''}><summary>${title}</summary>${!open[id] ? '' : Passives.ready() ? body() : `<p class="sub">${app.dFail || app.gFail ? 'The numbers did not load.' : 'Loading the numbers.'}</p>`}</details>`;
  $('t-lists').innerHTML =
    (sub ? '' : box('best', 'Best for each point, close to you', best)) +
    box('order', sub ? 'The order of your subclass passives' : 'The order of your passives', () => steps(sub));
}
$('t-lists')?.addEventListener(
  'toggle',
  (e) => {
    const id = e.target.dataset?.tl;
    if (!id || open[id] === e.target.open) return;
    open[id] = e.target.open;
    lists();
    $('t-lists').querySelector(`[data-tl="${id}"] summary`)?.focus({ preventScroll: true });
  },
  true,
);
// The tree as it was at one moment of the order. Nothing is changed or saved
function past(n) {
  const o = order;
  const x = o?.l[n - 1];
  if (!x) return;
  app.past = n;
  app.info = null;
  Tree.pick(null);
  hideToast(); // its Undo would change the build
  Tree.refresh(Passives.after(app.B, o, n), app.mode, true);
  Tree.setMark(x.ids);
  $('info').innerHTML =
    `<h3>${esc(nameOf(x.ids.at(-1)))}</h3><p class="c">${x.from === x.to ? 'Passive' : 'Passives'} ${range(x)} of ${o.all}${o.own ? '' : ', in the suggested order'}</p><p>${says(x) ? `Added <b>${says(x)}</b>.` : 'No change the app can measure.'}</p><div class="row"><button data-act="tstep" data-d="-1"${n > 1 ? '' : ' disabled'}>Back</button><button data-act="tstep" data-d="1"${n < o.l.length ? '' : ' disabled'}>Next</button><button data-act="ninfo">Close</button></div>`;
  $('info').hidden = false;
  $('t-say').textContent = `${nameOf(x.ids.at(-1))}, ${range(x)} of ${o.all}. ${says(x) || 'No change the app can measure'}`;
  // On a phone the card covers the bottom of the map
  const wide = $('info').offsetWidth < $('map').offsetWidth * 0.8;
  Tree.fit(
    o.l.slice(0, n).flatMap((z) => z.ids),
    wide ? 0 : $('info').offsetHeight,
  );
}
Object.assign(act, {
  tpast(d) {
    past(+d.n);
    $('map').scrollIntoView({ block: 'center' });
    $('info').querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  },
  tstep(d) {
    past(app.past + +d.d);
    // The same button again, or the other one at either end
    const l = [...$('info').querySelectorAll('[data-act="tstep"]:not(:disabled)')];
    (l.find((x) => x.dataset.d === d.d) || l[0])?.focus({ preventScroll: true });
  },
  tmark() {
    if (app.past) tree();
    act.ninfo(); // the card of one passive would cover them
    Tree.setMark(marks);
    Tree.fit(marks);
    $('map').scrollIntoView({ block: 'center' });
  },
});
export function toggle(id) {
  const n = G.node.get(id),
    own = app.B.tree.includes(id);
  if (!own && !R.path(app.B, id)) return;
  const before = copy({ tree: app.B.tree, opt: app.B.opt }),
    k = app.B.tree.length;
  own ? R.drop(app.B, id) : R.take(app.B, id, app.attr);
  app.treeUndo.push(before);
  if (app.treeUndo.length > 60) app.treeUndo.shift();
  app.info = id;
  hideToast();
  app.LAST = own ? null : { k: 'node', id };
  save();
  const lost = k - app.B.tree.length;
  lite();
  if (own && lost > 1) toast(`Removed ${lost} passives that hung on ${n.n}`, () => act.tundo());
}
export const lite = () => {
  app.ACTS = [];
  strip();
  next();
  if (view() === 'tree') tree();
  else all();
};
export function find() {
  const q = $('tq').value.trim().toLowerCase(),
    el = $('tres');
  if (q.length < 2) {
    el.innerHTML = '';
    Tree.setMark([]);
    return;
  }
  const w = q.split(/\s+/),
    hits = [...G.node.values()]
      .filter((n) => !!n.a === (app.mode === 'sub') && n.t !== 'attr' && R.visible(app.B, n))
      .map((n) => [n, R.nodeText(app.B, n)])
      .filter(([n, t]) => {
        const x = (t.name + ' ' + t.s.join(' ')).toLowerCase();
        return w.every((z) => x.includes(z));
      });
  Tree.setMark(hits.map((h) => h[0].i));
  const rank = { key: 0, big: 1, jewel: 2, '': 3 },
    top = hits
      .map(([n, t]) => ({ n, t, own: app.B.tree.includes(n.i), named: t.name.toLowerCase().includes(q) }))
      .filter((h) => h.n.t || app.mode === 'sub')
      .sort((a, b) => b.named - a.named || rank[a.n.t || ''] - rank[b.n.t || '']);
  const near = top
    .slice(0, 150)
    .map((h) => ({ ...h, c: h.own ? 0 : (R.path(app.B, h.n.i)?.length ?? 999) }))
    .sort((a, b) => a.c - a.named * 8 - b.c + b.named * 8)
    .slice(0, 30);
  el.innerHTML =
    near
      .map(
        ({ n, t, own, c }) =>
          `<div class="tr"><div><b>${esc(t.name)}</b><small>${esc(t.s.join('. '))}</small></div><button data-act="show" data-n="${n.i}">Show</button><button data-act="node" data-n="${n.i}">${own ? 'Remove' : `Take for ${c}`}</button></div>`,
      )
      .join('') ||
    (hits.length ? `<p class="sub">Only small passives match. They are marked on the map.</p>` : '<p class="sub">Nothing matches. Try a shorter word.</p>');
}
export function treeTip() {
  const q = app.mode === 'main' && Ideas.point(app.B),
    el = $('tip');
  el.hidden = !q;
  if (!q) return;
  const j = app.ACTS.push({ do: { op: 'take', id: q.id } }) - 1;
  el.innerHTML = `<div class="ir"><div><b>${q.free > 0 ? 'Best next point' : 'Your next goal'}: ${esc(q.id === q.goal ? q.t : q.free > 0 ? `${q.t}, towards ${q.g}` : q.g)}</b><small>${esc(q.gs.join('. '))}. ${q.c} ${q.c === 1 ? 'point' : 'points'} away.</small></div><div class="mv"><button data-act="ishow" data-n="${q.goal}">Show</button>${q.free > 0 ? `<button class="go" data-act="do" data-j="${j}">Take</button>` : ''}</div></div>`;
}

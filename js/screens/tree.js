// Tree tab: the map, the details of one passive, and search.
import { act, app } from '../core/app.js';
import { hideToast, toast } from '../core/change.js';
import { $, copy, esc, opts } from '../core/dom.js';
import { save } from '../core/store.js';
import { Ideas } from '../engine/ideas.js';
import { Rules } from '../engine/rules.js';
import { next } from './ideas.js';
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
  tm();
  treeTip();
  Tree.refresh(app.B, app.mode);
  showInfo(app.info);
  find();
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
  el.innerHTML = `<h3>${esc(t.name)}</h3><p class="c">${kind}. ${own ? 'Taken' : p ? (c ? `Costs ${c} ${c === 1 ? 'point' : 'points'} from here` : 'Free') : 'Not reachable'}</p>${t.s.length ? `<ul>${t.s.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>` : ''}${n.t === 'jewel' && own ? '<p>Add the jewel itself under Gear.</p>' : ''}${
    !hover && own && n.o
      ? `<label>${n.t === 'attr' ? 'Gives' : 'Your choice'} <select id="n-opt" data-n="${id}">${n.t === 'attr' ? '' : '<option value="">Choose one</option>'}${opts(
          n.o.map((o, i) => [i, o[0]]),
          app.B.opt[id] ?? '',
        )}</select></label>`
      : ''
  }${hover ? '' : `<div class="row"><button class="go" data-act="node" data-n="${id}">${own ? 'Remove' : c > 1 ? `Take all ${p.length}` : 'Take'}</button><button data-act="ninfo">Close</button></div>`}`;
  el.hidden = false;
}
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

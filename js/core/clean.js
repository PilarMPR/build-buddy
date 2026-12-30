// Every build read from storage or from a pasted code is checked field by field here before the app uses it.
import { num } from './dom.js';
import { Rules } from '../engine/rules.js';
import { Damage } from '../screens/damage-view.js';

const G = Rules.G;
const R = Rules;
export const BAG_MAX = 60;
const CODE_MAX = 4e5; // characters in a code or link. A full build with a full bag stays far below
export const BAG = ['skill', 'support', 'spirit', 'rune', 'item', 'find'];
export function cleanItem(it) {
  const str = (v, n) => String(v ?? '').slice(0, n);
  if (!it || !it.n || (it.k === 'u' ? !G.uni.has(it.n) : !G.base.has(it.n))) return null;
  const c = { k: it.k === 'u' ? 'u' : 'r', n: str(it.n, 120), r: (Array.isArray(it.r) ? it.r : []).slice(0, 4).map((x) => str(x, 120)) };
  if (c.k === 'u') c.v = num(it.v, 0, 30, 0);
  else {
    // The longest stat in the game has 3 parts. A made-up one with 60 would slow every screen down
    const few = (x) => x.split(' / ').slice(0, 4).join(' / ');
    const stats = (l) => l.slice(0, 14).map((m) => ({ x: few(str(m?.x, 300)), p: num(m?.p, 0, 2, 2), g: str(m?.g, 80) }));
    c.m = stats(Array.isArray(it.m) ? it.m : []);
    if (Array.isArray(it.h) && it.h.length) c.h = stats(it.h); // stats its armour or damage numbers already include
    if (+it.i >= 1) c.i = num(it.i, 1, 100, 1); // item level
    if ([0, 1, 2].includes(it.q)) c.q = it.q; // normal, magic or rare
    if (it.c) c.c = 1; // corrupted, so nothing can be added
    if (it.b) c.b = 1; // the item type is known, not a guess
  }
  if (it.y != null) c.y = num(it.y, 0, 50, 0); // quality. Missing when the player has not said it
  if ([0, 1, 2].includes(it.o)) c.o = it.o; // sockets: 0 none empty, 1 one is empty, 2 full and no more can be added
  if (it.t) c.t = str(it.t, 60);
  if (+it.d > 0) c.d = Math.min(+it.d, 1e5);
  if (Array.isArray(it.w) && it.w.length === 6 && it.w.every((x) => Number.isFinite(+x) && +x >= 0) && +it.w[4] > 0) c.w = it.w.map((x) => Math.min(+x, 1e5));
  if (it.f != null && +it.f >= 0) c.f = Math.min(+it.f, 1e5);
  if (Array.isArray(it.a) && it.a.length === 4 && it.a.every((x) => Number.isFinite(+x) && +x >= 0)) {
    c.a = it.a.map((x) => Math.min(+x, 1e5));
    delete c.f;
  }
  if (G.node.has(+it.an)) c.an = +it.an;
  return c;
}
export function clean(o) {
  if (!o || typeof o !== 'object') return null;
  const str = (v, n) => String(v ?? '').slice(0, n),
    cls = Object.hasOwn(R.CLASSES, o.cls) ? o.cls : 'Duelist',
    b = {
      name: str(o.name, 60) || 'My build',
      cls,
      sub: o.sub === '' || R.CLASSES[cls].includes(o.sub) ? o.sub : R.CLASSES[cls][0], // empty: no subclass yet
      level: num(o.level, 1, 100, 1),
      quest: o.quest !== false,
      at: +o.at || 0,
      skills: [],
      tree: [],
      opt: {},
      gear: {},
      notes: str(o.notes, 8000),
    };
  const sm = Damage.cleanSim(o.sim);
  if (sm) b.sim = sm;
  // How far the game's own numbers are from what the app works out
  for (const k of ['s', 'd', 'i', 'spirit']) {
    const v = num(o.fix?.[k], -2000, 2000, 0);
    if (v) (b.fix ||= {})[k] = v;
  }
  // What the story takes off the resistances, when it is not what the level suggests
  if ([0, 10, 20, 30, 40, 50, 60].includes(o.pen)) b.pen = o.pen;
  for (const s of Array.isArray(o.skills) ? o.skills.slice(0, 40) : [])
    if (s?.n)
      b.skills.push({
        n: str(s.n, 80),
        l: num(s.l, 1, 40, 1),
        w: num(s.w, 0, 3, 0),
        q: num(s.q, 1, 50, 1),
        sup: (Array.isArray(s.sup) ? s.sup : []).slice(0, 5).map((x) => str(x, 80)),
        ...(+s.k >= 1 && { k: num(s.k, 1, 5, 1) }), // support sockets, when the player filled them in
        ...(+s.e >= 1 && { e: num(s.e, 1, 120, 10) }), // used once every so many seconds, for all skills together
      });
  b.tree = [...new Set((Array.isArray(o.tree) ? o.tree : []).map(Number))].filter((x) => G.node.has(x)).slice(0, 400);
  for (const [k, v] of Object.entries(o.opt || {})) if (G.node.get(+k)?.o?.[v]) b.opt[k] = +v;
  R.prune(b);
  for (const s of R.SLOTS) {
    const c = cleanItem(o.gear?.[s.id]);
    if (c) b.gear[s.id] = c;
  }
  // What the player told the buddy not to suggest
  const no = [...new Set((Array.isArray(o.no) ? o.no : []).map((x) => str(x, 80)).filter(Boolean))].slice(0, 100);
  if (no.length) b.no = no;
  b.done = [...new Set((Array.isArray(o.done) ? o.done : []).map((x) => str(x, 6)))].slice(0, 120);
  b.bag = (Array.isArray(o.bag) ? o.bag : [])
    .slice(0, BAG_MAX)
    .map((x) => {
      if (!BAG.includes(x?.k)) return null;
      const y = { k: x.k };
      if (x.k === 'item') {
        y.it = cleanItem(x.it);
        return y.it && y;
      }
      if (x.k === 'rune' || x.k === 'find') {
        y.n = str(x.n, 120);
        return y;
      }
      y.l = num(x.l, 1, x.k === 'support' ? 5 : 20, 1);
      return y;
    })
    .filter(Boolean);
  link(b);
  return b;
}
// Some story steps are also a permanent reward. Ticking one ticks the other, so the bonus is never lost
export const LINK = { s1: 'b0', s4: 'b2', s9: 'b7', s13: 'b12', s18: 'b25', s20: 'b27', s21: 'b28' };
export function link(b) {
  if (b.quest) return;
  for (const [s, r] of Object.entries(LINK)) if (b.done.includes(s) !== b.done.includes(r)) b.done.push(b.done.includes(s) ? r : s);
}
export const toCode = (b) => {
  const { at, ...o } = b;
  let s = '';
  for (const x of new TextEncoder().encode(JSON.stringify(o))) s += String.fromCharCode(x);
  return 'BUILD1:' + btoa(s);
};
// The same code as a web address. The part after # never leaves the device that opens it
export const toLink = (b) => `${location.origin}${location.pathname}#b=${toCode(b).slice(7).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
export const fromCode = (t) => {
  if (t.length > CODE_MAX) return null;
  const link = t.match(/#b=([\w-]+)/);
  if (link) t = 'BUILD1:' + link[1].replace(/-/g, '+').replace(/_/g, '/');
  const m = t.trim().match(/^BUILD1:([A-Za-z0-9+/=\s]+)$/);
  if (!m) return null;
  try {
    return clean(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/\s/g, '')), (c) => c.charCodeAt(0)))));
  } catch {
    return null;
  }
};

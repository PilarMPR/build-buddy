// Buddy tab: craft on one item, one step at a time.
import { act, app } from '../core/app.js';
import { bagRoom, change } from '../core/change.js';
import { cleanItem } from '../core/clean.js';
import { $, copy, esc, opts, panels } from '../core/dom.js';
import { Craft } from '../engine/craft.js';
import { Dmg } from '../engine/damage-engine.js';
import { Loot } from '../engine/loot.js';
import { Rules } from '../engine/rules.js';
import { Stats } from '../engine/stats.js';
import { RARITY, ans, askSide, card, judged, lost } from './finds.js';
import { view } from '../ui/shell.js';

const R = Rules;
const G = R.G;
const FEW = 6;

// The open item is a place in this build, on the body or in the bag, so every step is saved
// app.craft: { b: build, s: slot } or { b: build, w: place in the bag }, with it: the item as it was last seen
function open() {
  const c = app.craft;
  if (!c || c.b !== app.S.cur) return null;
  if (c.s) return Craft.can(app.B.gear[c.s]) || app.B.gear[c.s]?.c ? app.B.gear[c.s] : null;
  const seen = JSON.stringify(c.it);
  const bag = app.B.bag.map((x) => (x.k === 'item' ? x.it : null));
  let i = [c.w, ...bag.keys()].find((k) => bag[k] && JSON.stringify(bag[k]) === seen);
  // After an undo it has other stats, but it is still the same thing in the same place
  if (i == null && bag[c.w]?.n === c.it.n && bag[c.w].t === c.it.t) i = c.w;
  if (i == null) return null;
  Object.assign(c, { w: i, it: bag[i] });
  return bag[i];
}
export function put(it, msg) {
  const c = app.craft;
  const next = cleanItem(it);
  Object.assign(c, { open: '', err: '', all: false });
  change(() => {
    if (c.s) app.B.gear[c.s] = next;
    else app.B.bag[c.w].it = c.it = next;
  }, msg);
}
// Older items do not know the side of their stats yet, so that is worked out here
const current = () => {
  const it = open();
  return it && Stats.read(it).it;
};
const start = (c) => (app.craft = { b: app.S.cur, open: '', err: '', all: false, ...c });

// Trying every stat takes a moment, so it is only done again when something changed
let last = {};
function plan(it) {
  const c = app.craft;
  const at = c.s ? { s: c.s, bad: [] } : Loot.place(app.B, it);
  const key = JSON.stringify([app.B, it, at, Dmg.ready(), Craft.ready(), !!app.X]);
  if (last.key !== key) last = { key, p: Craft.plan(app.B, it, at, app.X) };
  return last.p;
}

function choose() {
  const what = (it) => {
    const x = R.item(it);
    return `${it.q == null ? x.type : `${RARITY[it.q]} ${x.type.toLowerCase()}`}${it.i ? `, item level ${it.i}` : ''}`;
  };
  const row = (it, d, where) =>
    `<div class="ir"><div><b>${esc(R.item(it).name)}</b><small>${esc(what(it) + (where ? `. ${where}` : ''))}</small></div><button data-act="craft" ${d}>Craft</button></div>`;
  const worn = R.slotsOf(app.B)
    .filter((s) => Craft.can(app.B.gear[s.id]))
    .map((s) => row(app.B.gear[s.id], `data-s="${s.id}"`, s.name));
  const bag = app.B.bag.flatMap((x, i) => (x.k === 'item' && Craft.can(x.it) ? [row(x.it, `data-w="${i}"`)] : []));
  const part = (t, l) => (l.length ? `<div class="ib"><h3>${t}</h3>${l.join('')}</div>` : '');
  return `<div class="ttl"><h1>Craft</h1><button data-act="crfind">Show a new item</button></div>
<p class="sub">${worn.length || bag.length ? 'Choose an item to see what to do with it next.' : 'You have nothing to craft on yet. Show me an item you found first.'} Unique and corrupted items are not here, because they cannot get new stats.</p>
<div class="ig">${part('In your bag', bag)}${part('What you wear', worn)}</div>`;
}

function missing(it) {
  const x = R.item(it);
  const n = Craft.needs(it);
  const type = n.b
    ? `<label class="lab wide2">Item type<select id="cr-b"><option value="">Choose one</option>${opts(
        G.bases
          .filter((b) => b.t === x.type)
          .map((b) => [b.n, b.n])
          .sort((p, q) => p[0].localeCompare(q[0])),
        '',
      )}</select></label>`
    : '';
  return `<h2>What else does the item say?</h2><p class="sub">This decides which stats it can still get.</p><div class="fg">${type}<label class="lab">Rarity<select id="cr-q"><option value="">Choose one</option>${opts(
    RARITY.map((r, i) => [String(i), r]),
    String(it.q ?? ''),
  )}</select></label><label class="lab">Item level<input type="text" inputmode="numeric" id="cr-i" value="${it.i || ''}" autocomplete="off"></label></div>${app.craft.err ? `<p class="err" role="alert">${esc(app.craft.err)}</p>` : ''}<div class="row"><button class="go" data-act="crinfo">Go on</button></div>`;
}

// One stat that can land, with the numbers to fill in once it did
function option(o) {
  const c = app.craft;
  const e = Craft.says(o);
  const lo = o.t[0][1];
  const side = o.p ? 'Prefix' : 'Suffix';
  const f = Craft.fields(o).filter((z) => !z.fixed);
  const on = c.open === o.id;
  const text = o.n
    ? `Adds ${Craft.nice(o.x)}, a ${side.toLowerCase()}. It also makes the item rare.`
    : `${side}. ${e.length ? `At its best on this item.${lo === o.x ? '' : ` The weakest is ${Craft.nice(lo)}.`}` : 'It does not change your damage or how tough you are.'}`;
  const ask = on
    ? `<div class="row crn">${f
        .map(
          (_, i) =>
            `<label class="lab">${f.length === 1 ? 'Number on the item' : `${['First', 'Second', 'Third', 'Fourth'][i] || 'Next'} number`}<input type="text" inputmode="decimal" id="cr-n${i}" autocomplete="off"></label>`,
        )
        .join(
          '',
        )}<button class="go" data-act="cradd" data-o="${esc(o.id)}">Add it</button></div>${c.err ? `<p class="err" role="alert">${esc(c.err)}</p>` : ''}`
    : '';
  return `<div class="nx"><div><b>${esc(o.n || Craft.nice(o.x))}</b>${e.length ? `<em>${esc(e.join(', '))}</em>` : ''}<small>${esc(text)}</small>${ask}</div><button data-act="crgot" data-o="${esc(o.id)}" aria-expanded="${on}">${o.n ? 'I used this' : 'I got this'}</button></div>`;
}

function next(it) {
  const { ask } = Stats.read(it);
  if (ask.length) return `<h2>First, one question</h2>${askSide(it, 'craft')}`;
  const unknown = lost(it);
  if (unknown) return `<h2>I cannot count the free places</h2>${unknown}<p class="sub">Remove what is wrong with ×, or read the item again on Loot.</p>`;
  if (Craft.crowded(it))
    return `<h2>These stats do not fit together</h2><p class="sub">${it.q === 2 ? 'A rare item has at most 3 prefixes and 3 suffixes.' : it.q === 1 ? 'A magic item has at most 1 prefix and 1 suffix.' : 'A normal item has no added stats.'} Remove what is wrong with ×, or choose another rarity.</p><div class="row"><button data-act="crq">Choose the rarity again</button></div>`;
  if (!Dmg.ready() && !app.dFail) return '<p class="sub">Loading the numbers.</p>';
  const p = plan(it);
  if (p.stop) {
    const wear = app.craft.s == null && p.full ? judged(it).filter((x) => x.do && !x.later) : [];
    return `<h2>${esc(p.stop.t)}</h2><p class="sub">${esc(p.stop.d)}</p>${wear.length ? ans(wear.slice(0, 1), app.craft.w) : ''}`;
  }
  const show = app.craft.all ? p.adds : p.adds.slice(0, FEW);
  return (
    `<h2>Next: use ${/^[AEIOU]/.test(p.orb) ? 'an' : 'a'} ${esc(p.orb)}</h2>` +
    `${p.weak ? `<p class="err">${esc(p.weak)}</p>` : ''}<p class="sub">${esc(p.d)}</p>${p.tip ? `<p class="sub">${esc(p.tip)}</p>` : ''}
${p.ess ? `<h3 class="cror">Or use an essence, and know what you get</h3>${option(p.ess)}` : ''}
${
  p.adds.length
    ? `<h2>Which stat did it add?</h2><p class="sub">${p.help} of ${p.adds.length} possible stats help you. That is a count, not a chance, because some stats are rarer than others.</p>${show.map(option).join('')}${p.adds.length > show.length ? `<div class="row"><button data-act="crall">Show all ${p.adds.length}</button></div>` : ''}`
    : '<p class="sub">I know no stat that can still go on this item. Check its item type and item level.</p>'
}`
  );
}

export function craft() {
  if (view() !== 'craft') return;
  const it = current();
  if (!it) {
    app.craft = null;
    $('v-craft').innerHTML = panels(choose());
    return;
  }
  const n = Craft.needs(it);
  $('v-craft').innerHTML = panels(
    `<div class="ttl"><h1>Craft</h1><button data-act="crnew">Choose another item</button></div>${card(it, true)}${!it.c && (n.q || n.i || n.b) ? missing(it) : next(it)}`,
  );
}
const find = (id) => [last.p?.ess, ...(last.p?.adds || [])].find((o) => o?.id === id);

Object.assign(act, {
  // From an answer on Loot, from the bag, or from what you wear
  craft(d) {
    const go = () => {
      if (view() === 'craft') craft();
      else location.hash = 'craft';
      scrollTo(0, 0);
    };
    if (d.s) start({ s: d.s });
    else if (d.w === 'found') {
      if (!bagRoom()) return;
      const it = copy(app.found.res);
      change(() => app.B.bag.push({ k: 'item', it }), 'Saved in your bag');
      app.found = null;
      start({ w: app.B.bag.length - 1, it });
    } else start({ w: +d.w, it: app.B.bag[+d.w].it });
    go();
  },
  crnew() {
    app.craft = null;
    craft();
    scrollTo(0, 0);
  },
  crfind() {
    app.shot = null;
    app.found = { k: 'item', type: '', res: null };
    location.hash = 'loot';
  },
  crinfo() {
    const it = current();
    const i = Math.round(parseFloat($('cr-i').value));
    const q = $('cr-q').value;
    const base = $('cr-b')?.value;
    if (q === '' || !(i >= 1 && i <= 100) || base === '') {
      // Keep what was filled in
      const was = { b: base, q, i: $('cr-i').value };
      app.craft.err = base === '' ? 'Choose the item type.' : q === '' ? 'Choose the rarity.' : 'The item level is a number from 1 to 100.';
      craft();
      if ($('cr-b')) $('cr-b').value = was.b;
      $('cr-q').value = was.q;
      $('cr-i').value = was.i;
      return;
    }
    const x = { ...it, i, q: +q, ...(base ? { n: `${R.item(it).type}|${base}`, b: 1 } : {}) };
    put(Stats.read(x).it);
  },
  crq() {
    const { q, ...it } = current();
    put(it);
  },
  crgot(d) {
    const c = app.craft;
    const o = find(d.o);
    if (!o) return;
    if (!Craft.fields(o).some((z) => !z.fixed)) return act.cradd(d);
    Object.assign(c, { open: c.open === o.id ? '' : o.id, err: '' });
    craft();
    $('cr-n0')?.focus();
  },
  cradd(d) {
    const o = find(d.o);
    if (!o) return;
    const typed = [...document.querySelectorAll('[id^="cr-n"]')].map((e) => e.value);
    const it = Craft.land(current(), o, typed);
    if (typeof it === 'string') {
      app.craft.err = it;
      craft();
      typed.forEach((v, i) => ($(`cr-n${i}`).value = v));
      $('cr-n0')?.focus();
      return;
    }
    put(it, 'Added to the item');
    scrollTo(0, 0);
  },
  crdrop(d) {
    const it = current();
    const m = [...(it.h || []), ...it.m][+d.i];
    if (m) put(Loot.drop(it, m), 'Removed from the item');
  },
  crall() {
    app.craft.all = true;
    craft();
  },
});

// Buddy tab: craft on one item, one step at a time.
import { act, app } from '../core/app.js';
import { bagRoom, change, hideToast } from '../core/change.js';
import { cleanItem } from '../core/clean.js';
import { $, copy, esc, opts, panels } from '../core/dom.js';
import { Craft } from '../engine/craft.js';
import { Dmg } from '../engine/damage-engine.js';
import { Loot } from '../engine/loot.js';
import { Plan } from '../engine/plan.js';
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

// Trying every stat takes a moment, so answers are kept until the build changes. Going back to a step is then quick
let known = { key: '', rows: new Map() };
function once(name, x, make) {
  const key = JSON.stringify([app.B, app.craft.s, Dmg.ready(), Craft.ready(), !!app.X]);
  if (known.key !== key) known = { key, rows: new Map() };
  const id = JSON.stringify([name, x]);
  if (!known.rows.has(id)) known.rows.set(id, make());
  return known.rows.get(id);
}
const where = (it) => (app.craft.s ? { s: app.craft.s, bad: [] } : once('where', it, () => Loot.place(app.B, it)));
// The advice on the page now, where the buttons find their stat
let shown = null;
const plan = (it) => (shown = once('plan', it, () => Craft.plan(app.B, it, where(it), app.X)));
const trial = (it, half) => (shown = once('copy', [it, half], () => Craft.trial(app.B, it, where(it), app.X, half)));

// Steps tried on a copy. They are only kept in memory and never saved, because their stats are made up
// app.craft.copy: { from: the real item as text, l: the steps }. A step is { it, orb } and the first one is the item itself
// half: a Chaos Orb took a stat, and the one it adds is not picked yet
function copied(it) {
  const t = app.craft.copy;
  if (t && t.from !== JSON.stringify(it)) delete app.craft.copy;
  return app.craft.copy;
}
function step(s) {
  const l = app.craft.copy.l;
  if (l.at(-1).half) l.pop();
  l.push({ ...s, it: cleanItem(s.it) });
  app.craft.all = false;
  redraw();
}
// After a step the whole page is new, so the keyboard goes to the heading that says what comes next, or stays on Undo
function redraw(undo) {
  craft();
  const h = $('v-craft').querySelector('h2');
  if (h) h.tabIndex = -1;
  ((undo && $('v-craft').querySelector('[data-act="crback"]')) || h)?.focus({ preventScroll: true });
  scrollTo(0, 0);
}
const many = (n, orb) => (n === 1 ? `1 ${orb}` : `${n} ${orb.replace(/\bOrb\b/, 'Orbs')}`);
function bar(t) {
  const it = t.l.at(-1).it;
  const at = where(it);
  const num = (x) => (x >= 100 ? Math.round(x).toLocaleString('en') : String(Math.round(x * 10) / 10));
  const one = (name, [now, was]) => {
    const d = was ? (now / was - 1) * 100 : 0;
    return `<div><small>${esc(name)}</small><b>${num(now)}</b>${Math.abs(d) >= Plan.SMALL ? `<span class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${num(Math.abs(d))}%</span>` : ''}</div>`;
  };
  let nums = '';
  let bad = [];
  if (at) {
    const from = t.l[0].it;
    const e = once('shift', [from, it, at.s], () => Craft.shift(app.B, from, it, at.s));
    nums = `${e.dmg ? one(`${e.skill} damage`, e.dmg) : ''}${e.tough ? one('Hits you survive', e.tough) : ''}`;
    bad = e.bad;
  }
  const used = new Map();
  for (const { orb } of t.l.slice(1)) used.set(orb, (used.get(orb) || 0) + 1);
  return `<div id="cr-bar"><p><b>Trying on a copy. Your item is not changed.</b> ${used.size ? `Used so far: ${esc([...used].map(([orb, n]) => many(n, orb)).join(', '))}.${nums.includes('%') ? ' What changed:' : ''}` : 'Pick what the next orb does.'}</p>${
    nums ? `<div class="pnum">${nums}</div>` : ''
  }<div class="row">${used.size ? '<button data-act="crback">Undo last step</button>' : ''}<button class="go" data-act="crend">Back to my item</button></div>${
    bad.length ? `<p class="err">If you wear this copy: ${esc(bad.join(' '))}</p>` : ''
  }</div>`;
}
function trying(t) {
  const { it, half } = t.l.at(-1);
  const p = trial(it, half);
  if (p.stop) return `<h2>${esc(p.stop.t)}</h2><p class="sub">${esc(p.stop.d)}</p>`;
  const takers = Craft.takers(it);
  const show = app.craft.all ? p.adds : p.adds.slice(0, FEW);
  const risk = p.lose.filter((o) => o.hurts).length;
  return `${
    p.full
      ? '<h2>Every place is taken</h2><p class="sub">Only an orb that removes a stat can change it now.</p>'
      : `<h2>${half ? 'The Chaos Orb took a stat. What does it add?' : `Try ${/^[AEIOU]/.test(p.orb) ? 'an' : 'a'} ${esc(p.orb)}`}</h2><p class="sub">You pick the stat here, but in the game it is random. ${p.adds.length ? `${p.help} of ${p.adds.length} possible stats help you. That is a count, not a chance. ` : ''}Each one counts as an average roll.</p>${!half && p.tip ? `<p class="sub">${esc(p.tip)}</p>` : ''}${
          p.ess
            ? `<h3 class="cror">Or try an essence, which always adds the same stat</h3>${option(p.ess, true)}<h3 class="cror">Stats the ${esc(p.orb)} can add</h3>`
            : ''
        }${show.map((o) => option(o, true)).join('')}${p.adds.length > show.length ? `<div class="row"><button data-act="crall">Show all ${p.adds.length}</button></div>` : ''}${
          p.adds.length ? '' : '<p class="sub">I know no stat that can still go on this item. Check its item type and item level.</p>'
        }`
  }${
    p.lose.length && takers.length
      ? `<h2>What if an orb takes a stat?</h2><p class="sub">${takers[1] ? 'A Chaos Orb removes 1 random stat, then adds 1. An' : 'An'} Orb of Annulment only removes 1 random stat. You would miss ${risk} of its ${p.lose.length} ${p.lose.length === 1 ? 'stat' : 'stats'}. A fractured stat cannot be removed.</p>${p.lose
          .map((o) => {
            const e = Craft.costs(o);
            return `<div class="nx one"><div><b>${esc(o.x)}</b>${e.length ? `<em class="dn">${esc(e.join(', '))}</em>` : ''}<small>${o.p ? 'Prefix' : 'Suffix'}.${e.length ? '' : ' Your numbers do not get worse without it.'}</small><div class="row">${takers
              .map((orb) => `<button data-act="crtake" data-o="${esc(o.id)}" data-v="${orb}">${orb === Craft.CHAOS ? orb : 'Annulment'} takes it</button>`)
              .join('')}</div></div></div>`;
          })
          .join('')}`
      : ''
  }`;
}
// A copy is all about numbers, so without them there is nothing to try
const tryIt = () => (Dmg.ready() ? '<div class="row"><button data-act="crtry">Try steps on a copy first</button></div>' : '');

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
// On a copy there is nothing to fill in, because it gets an average roll
function option(o, copy) {
  const c = app.craft;
  const e = Craft.says(o);
  const lo = o.t[0][1];
  const side = o.p ? 'Prefix' : 'Suffix';
  const f = Craft.fields(o).filter((z) => !z.fixed);
  const on = c.open === o.id;
  const text = o.n
    ? `Adds ${Craft.nice(o.x)}, a ${side.toLowerCase()}. It also makes the item rare.`
    : `${side}. ${e.length ? `At its best on this item.${lo === o.x ? '' : ` The weakest is ${Craft.nice(lo)}.`}` : 'It does not change your damage or how tough you are.'}`;
  if (copy)
    return `<div class="nx"><div><b>${esc(R.mid(o.x))}</b>${e.length ? `<em>${esc(e.join(', '))}</em>` : ''}<small>${o.n ? `${esc(o.n)}. ` : ''}${side}.${e.length ? '' : ' It does not change your damage or how tough you are.'}</small></div><button data-act="crpick" data-o="${esc(o.id)}">Try this</button></div>`;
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
    return `<h2>${esc(p.stop.t)}</h2><p class="sub">${esc(p.stop.d)}</p>${wear.length ? ans(wear.slice(0, 1), app.craft.w) : ''}${p.full && it.q ? tryIt() : ''}`;
  }
  const show = app.craft.all ? p.adds : p.adds.slice(0, FEW);
  return (
    `<h2>Next: use ${/^[AEIOU]/.test(p.orb) ? 'an' : 'a'} ${esc(p.orb)}</h2>` +
    `${p.weak ? `<p class="err">${esc(p.weak)}</p>` : ''}<p class="sub">${esc(p.d)}</p>${p.tip ? `<p class="sub">${esc(p.tip)}</p>` : ''}${tryIt()}
${p.ess ? `<h3 class="cror">Or use an essence, and know what you get</h3>${option(p.ess)}` : ''}
${
  p.adds.length
    ? `<h2>Which stat did it add?</h2><p class="sub">${p.help} of ${p.adds.length} possible stats help you. That is a count, not a chance, because some stats are rarer than others.</p>${show.map((o) => option(o)).join('')}${p.adds.length > show.length ? `<div class="row"><button data-act="crall">Show all ${p.adds.length}</button></div>` : ''}`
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
  const t = copied(it);
  if (t && Dmg.ready()) {
    $('v-craft').innerHTML = bar(t) + panels(`<div class="ttl"><h1>Craft on a copy</h1></div>${card(t.l.at(-1).it)}${trying(t)}`);
    return;
  }
  const n = Craft.needs(it);
  $('v-craft').innerHTML = panels(
    `<div class="ttl"><h1>Craft</h1><button data-act="crnew">Choose another item</button></div>${card(it, true)}${!it.c && (n.q || n.i || n.b) ? missing(it) : next(it)}`,
  );
}
const find = (id) => [shown?.ess, ...(shown?.adds || [])].find((o) => o?.id === id);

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
  crtry() {
    const it = current();
    hideToast(); // its Undo is about the real item
    Object.assign(app.craft, { open: '', err: '', all: false, copy: { from: JSON.stringify(it), l: [{ it }] } });
    redraw();
  },
  // The stat an orb or essence adds to the copy
  crpick(d) {
    const o = find(d.o);
    if (o) step({ it: Craft.roll(app.craft.copy.l.at(-1).it, o), orb: o.n || shown.orb });
  },
  // The stat an orb takes from the copy
  crtake(d) {
    const o = shown?.lose?.find((z) => z.id === d.o);
    if (o) step({ it: Loot.drop(app.craft.copy.l.at(-1).it, o), orb: d.v, half: d.v === Craft.CHAOS });
  },
  crback() {
    const l = app.craft.copy.l;
    if (l.length > 1) l.pop();
    app.craft.all = false;
    redraw(true);
  },
  crend() {
    delete app.craft.copy;
    app.craft.all = false;
    redraw();
  },
  crall() {
    app.craft.all = true;
    craft();
  },
});

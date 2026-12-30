// The Plan screen's thinking: what each part of a build gives, what else could go there, and the best next change. No page code in here.
// A change is plain data, so changes can be tried on a copy, put back one by one, and done again after the build itself changed.
import { Dmg } from './damage-engine.js';
import { Guard } from './defence-engine.js';
import { Ideas } from './ideas.js';
import { Loot } from './loot.js';
import { Mana } from './mana.js';
import { Rules } from './rules.js';
import { Damage } from '../screens/damage-view.js';
import { Defence } from '../screens/defence-view.js';

export const Plan = (() => {
  const R = Rules;
  const G = R.G;
  const SMALL = 0.5; // a change under half a percent counts as none
  // The first sentence, and the next one when the first says little
  const first = (t) => {
    const l = String(t || '')
      .replace(/\.$/, '')
      .split('. ');
    return l.slice(0, l[0].length < 60 ? 2 : 1).join('. ') + '.';
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const tierOf = (l) => (l < 16 ? 1 : l < 33 ? 2 : l < 53 ? 3 : 5);
  const gemLevel = (n, l) => Math.min(20, R.bestLevel(n, l));

  // One change on a copy of the build, or null when it is no longer possible
  function apply(b, x) {
    const c = structuredClone(b);
    if (x.op === 'sup') {
      // Another main skill changes the order, so the name finds it again
      const s = c.skills[x.i]?.n === x.sk ? c.skills[x.i] : c.skills.find((z) => z.n === x.sk);
      if (!s) return null;
      const j = x.old ? s.sup.indexOf(x.old) : s.sup.length;
      if (j < 0 || (x.n && s.sup.includes(x.n)) || (!x.old && j >= (s.k || 5))) return null;
      s.sup.splice(j, x.old ? 1 : 0, ...(x.n ? [x.n] : []));
    } else if (x.op === 'skill') {
      if (x.n && c.skills.some((s) => s.n === x.n)) return null;
      if (!x.old) c.skills.push({ n: x.n, l: gemLevel(x.n, c.level), w: 0, q: 1, sup: [] });
      else {
        const i = c.skills[x.i]?.n === x.old ? x.i : c.skills.findIndex((s) => s.n === x.old);
        if (i < 0) return null;
        const g = G.gem.get(x.n);
        const s = c.skills[i];
        if (x.n) c.skills[i] = { ...s, n: x.n, l: gemLevel(x.n, c.level), w: 0, q: 1, sup: s.sup.filter((n) => R.works(G.gem.get(n), g)) };
        else c.skills.splice(i, 1);
      }
    } else if (x.op === 'gear') {
      const old = c.gear[x.s];
      if (x.bag) {
        // It trades places with what you wear
        const i = c.bag.findIndex((z) => z.k === 'item' && same(z.it, x.it));
        if (i < 0) return null;
        c.bag.splice(i, 1, ...(old ? [{ k: 'item', it: old }] : []));
      }
      if (x.it) c.gear[x.s] = structuredClone(x.it);
      else if (!old) return null;
      else delete c.gear[x.s];
    } else if (x.op === 'take') {
      if (c.tree.includes(x.id) || !R.take(c, x.id, x.attr || 0)) return null;
    } else if (x.op === 'drop') {
      if (!c.tree.includes(x.id)) return null;
      R.drop(c, x.id);
    } else return null;
    return c;
  }

  const result = (b, i) => (b.skills[i] && Dmg.ready() ? Dmg.calc(b, i, 0, { quiet: 1, smooth: 1 }) : null);
  const damageOf = (r) => (r && !r.bad ? r.dps || 0 : 0);
  const dps = (b, i) => damageOf(result(b, i));
  const mana = (b, i, r) => (Mana.ready() && b.skills[i] ? Mana.calc(b, i, r) : null);
  const tough = (b) => (Guard.ready() ? Defence.hits(Guard.calc(b, { quiet: 1 })) : 0);
  const main = (b) => (Dmg.ready() ? Damage.main(b) : -1);
  const pct = (a, z) => (z ? (a / z - 1) * 100 : 0);

  // What is wrong with a build, as numbers where it can be, so a change that only makes an old problem smaller is not blamed
  const NAMES = { s: 'Strength', d: 'Dexterity', i: 'Intelligence', spirit: 'Spirit', pts: 'passive points' };
  function state(b) {
    const T = R.totals(b);
    const P = R.check(b, T);
    const lack = { spirit: T.used - T.spirit, pts: T.pts - T.ptsMax };
    for (const k of 'sdi') lack[k] = P.need[k][0] - T[k];
    return { lack, out: P.out.filter((x) => !/ and you have |passive points and have|resistance is/.test(x)) };
  }
  // What a change breaks, in words
  function breaks(was, c) {
    const now = state(c);
    const l = [];
    for (const k in NAMES) {
      const n = Math.ceil(now.lack[k]);
      if (n > 0 && n > was.lack[k]) l.push(`It needs ${n} more ${k === 'pts' && n === 1 ? 'passive point' : NAMES[k]}.`);
    }
    return [...l, ...now.out.filter((x) => !was.out.includes(x))];
  }

  // Missing attributes, Spirit, points or levels can still come. A weapon that does not fit is no option at all
  const fixable = (x) => /^It needs |character level/.test(x);

  // Everything a list of options is compared with
  function start(b, at) {
    const m = main(b);
    const i = at >= 0 && dps(b, at) ? at : m;
    const r = result(b, i);
    return { b, at: i, dmg: damageOf(r), tough: tough(b), was: state(b), main: i === m, mana: mana(b, i, r) };
  }
  const worth = (o) => (o.dmg || 0) / 4 + (o.tough || 0) / 3;
  function option(from, x, about) {
    const c = apply(from.b, x);
    if (!c) return null;
    const r = result(c, from.at);
    const o = { ...about, do: x, dmg: from.at < 0 ? 0 : pct(damageOf(r), from.dmg), tough: pct(tough(c), from.tough), bad: breaks(from.was, c) };
    // Running dry is no reason to forbid a change, but the player should know before trying it
    const left = from.main ? mana(c, from.at, r) : null;
    if (Mana.worse(from.mana, left)) o.mana = Mana.say(left);
    o.s = worth(o);
    return o;
  }
  const order = (l) => l.sort((p, q) => !!p.bad.length - !!q.bad.length || q.s - p.s);

  // Places are named "sup:skill:number", "skill:number", "gear:slot" and "points"
  function* supports(b, i, j, only) {
    const s = b.skills[i];
    const old = s.sup[j] || null;
    const g = G.gem.get(s.n);
    const from = start(b, i);
    const family = new Set(s.sup.filter((n) => n !== old).map((n) => G.gem.get(n)?.f));
    const l = [];
    for (const u of G.gems) {
      if (!u.s || !u.t || (only && !only.has(u.n)) || u.t > tierOf(b.level) || s.sup.includes(u.n) || family.has(u.f) || !R.works(u, g)) continue;
      const o = option(from, { op: 'sup', i, sk: s.n, old, n: u.n }, { t: u.n, d: first(u.d), f: u.f });
      if (o) l.push(o);
      yield;
    }
    // Of one family only the best is useful
    const seen = new Set();
    return order(l).filter((o) => !seen.has(o.f) && seen.add(o.f));
  }
  // The supports that raise a skill's damage most, tried once in one place. Trying all of them in every place is too slow for a phone
  function* strong(b, i) {
    const s = b.skills[i];
    const c = structuredClone(b);
    if (s.sup.length >= rooms(b, s)) c.skills[i].sup.shift();
    const g = G.gem.get(s.n);
    const l = [];
    for (const u of G.gems) {
      if (!u.s || !u.t || u.t > tierOf(b.level) || s.sup.includes(u.n) || !R.works(u, g)) continue;
      const x = structuredClone(c);
      x.skills[i].sup.push(u.n);
      l.push([u.n, dps(x, i)]);
      yield;
    }
    return new Set(
      l
        .sort((p, q) => q[1] - p[1])
        .slice(0, 12)
        .map((x) => x[0]),
    );
  }
  function* skills(b, i) {
    const old = b.skills[i];
    if (!old) {
      const from = start(b, -1);
      const l = [];
      for (const x of Ideas.all(b).skills.all) {
        const o = option(from, { op: 'skill', old: null, n: x.n }, { t: x.n, d: x.why });
        if (o) l.push({ ...o, s: x.s });
        yield;
      }
      return order(l);
    }
    const me = G.gem.get(old.n);
    const hits = dps(b, i) > 0;
    const from = start(b, i);
    const l = [];
    for (const g of G.gems) {
      if (g.s || !g.t || !!g.sp !== !!me?.sp || Math.max(g.lv || 0, R.REQ[g.t - 1]) > b.level || b.skills.some((s) => s.n === g.n)) continue;
      const o = option(from, { op: 'skill', i, old: old.n, n: g.n }, { t: g.n, d: first(g.d) });
      yield;
      // Only skills your weapon can use, and for a skill that hits only others that hit
      if (!o || !o.bad.every(fixable) || (hits && o.dmg <= -100)) continue;
      l.push(o);
    }
    return order(l);
  }

  // Plain items this build could look for: the best one of each kind
  function bases(b, slot) {
    const fit = G.bases.filter((z) => slot.types.includes(z.t) && (z.rl || 0) <= b.level && !/^Runeforged/.test(z.n) && Loot.uses(b, z.t));
    const plain = (z) => R.dps(R.item({ k: 'r', n: `${z.t}|${z.n}`, m: [], r: [] })) || 0;
    const by = new Map();
    for (const z of fit.sort((p, q) => plain(p) - plain(q) || (p.rl || 0) - (q.rl || 0))) by.set(`${z.t}|${Object.keys(z.a || {}).join()}`, z);
    const worn = R.item(b.gear[slot.id])?.type;
    return [...by.values()].sort((p, q) => (q.t === worn) - (p.t === worn) || plain(q) - plain(p)).slice(0, 4);
  }
  function* gear(b, id, quick) {
    const slot = R.SLOTS.find((s) => s.id === id);
    const from = start(b, -1);
    const worn = b.gear[id];
    const l = [];
    const put = (it, about, bag) => {
      const o = option(from, { op: 'gear', s: id, it, ...(bag && { bag: 1 }) }, about);
      // An item the skills or the other hand cannot be used with is no option
      if (o && o.bad.every(fixable)) l.push(o);
    };
    for (const x of b.bag)
      if (x.k === 'item' && slot.types.includes(R.item(x.it)?.type))
        put(x.it, { t: R.item(x.it).name, tag: 'in your bag', d: R.item(x.it).lines.join(', ') || 'It has no extra stats.' }, true);
    for (const u of quick ? [] : G.uniques) {
      const base = G.base.get(`${u.t}|${u.b}`);
      if (
        !base ||
        !slot.types.includes(u.t) ||
        Math.max(base.rl || 0, u.l || 0) > b.level ||
        (worn?.k === 'u' && worn.n === `${u.n}|${u.b}`) ||
        !Loot.uses(b, u.t)
      )
        continue;
      const it = { k: 'u', n: `${u.n}|${u.b}`, r: [], v: 0 };
      put(it, { t: u.n, tag: `unique ${u.b}`, unique: true, d: R.item(it).lines.map(R.mid).join('. ') + '.' });
      yield;
    }
    let kinds = bases(b, slot);
    // The buddy only fills in stats for the kind that is best without any
    if (quick)
      kinds = b.gear[id]
        ? []
        : order(kinds.map((z) => ({ z, bad: [], ...option(from, { op: 'gear', s: id, it: { k: 'r', n: `${z.t}|${z.n}`, m: [], r: [] } }, {}) })))
            .slice(0, 1)
            .map((o) => o.z);
    for (const z of kinds) {
      const plain = { k: 'r', n: `${z.t}|${z.n}`, m: [], r: [], q: 2, i: b.level };
      const got = [0, 0];
      const m = [];
      for (const a of yield* Loot.addsSteps(b, plain, id, { free: [3, 3] })) {
        if (m.length === 3 || a.s < 0.05) break;
        if (got[a.p]++ < 2) m.push({ x: a.x, p: a.p, g: a.g });
      }
      if (!m.length && !z.w) continue;
      const it = { ...plain, m };
      if (same(it.m, worn?.m) && worn?.n === it.n) continue;
      put(it, {
        t: z.n,
        tag: 'example',
        d: m.length ? `Look for a rare one with stats like these: ${m.map((s) => R.mid(s.x)).join(', ')}.` : 'A better plain weapon of this kind.',
      });
      yield;
    }
    return order(l);
  }
  function* points(b, attr) {
    const from = start(b, -1);
    const l = [];
    for (const [id] of Damage.within(b, 6)) {
      const n = G.node.get(id);
      if (['attr', 'jewel', 'key', 'start'].includes(n.t)) continue;
      const way = R.path(b, id);
      if (!way?.length) continue;
      const text = R.nodeText(b, n);
      const o = option(from, { op: 'take', id, attr }, { t: text.name, d: text.s.join('. ') + '.', way, c: way.length });
      yield;
      if (o && o.s > 0.05) l.push({ ...o, each: o.s / way.length });
    }
    const out = [];
    for (const o of l.sort((p, q) => q.each - p.each)) {
      if (out.some((z) => z.d === o.d || z.way.includes(o.do.id) || o.way.includes(z.do.id))) continue;
      out.push(o);
      if (out.length === 8) break;
    }
    return out;
  }

  // Answers are remembered, because the buddy and an open place ask for the same ones
  const known = new Map();
  function* remember(b, id, make) {
    const { notes, name, at, no, ...z } = b;
    const key = `${id} ${Dmg.ready()} ${Guard.ready()} ${Mana.ready()} ${JSON.stringify(z)}`;
    if (!known.has(key)) {
      const v = yield* make();
      if (known.size > 80) known.clear();
      known.set(key, v);
    }
    return known.get(key);
  }
  function* optionsSteps(b, id, attr = 0) {
    const [k, i, j] = id.split(':');
    return yield* remember(b, id + attr, () =>
      k === 'sup' ? supports(b, +i, +j) : k === 'skill' ? skills(b, +i) : k === 'gear' ? gear(b, i) : points(b, attr),
    );
  }

  // What one part gives: the build now against the build without it
  // "from" is what basis() gave for the same build, so a table works that out once and not for every row
  const basis = (b, i = -1, m) => {
    const at = i >= 0 && dps(b, i) ? i : (m ?? main(b));
    return { at, dmg: dps(b, at), tough: tough(b) };
  };
  function gives(b, x, i = -1, from = basis(b, i)) {
    const c = apply(b, x);
    if (!c) return { dmg: 0, tough: 0 };
    const gone = x.op !== 'skill' ? -1 : b.skills[x.i]?.n === x.old ? x.i : b.skills.findIndex((s) => s.n === x.old);
    if (gone >= 0 && gone === from.at) return { dmg: 0, tough: 0, needed: true, freed: 0 };
    const at = gone >= 0 && gone < from.at ? from.at - 1 : from.at;
    const d = dps(c, at);
    return { dmg: pct(from.dmg, d), tough: pct(from.tough, tough(c)), needed: from.dmg > 0 && !d, freed: b.tree.length - c.tree.length };
  }
  const rooms = (b, s) => Math.max(s.sup.length, G.gem.get(s.n)?.t ? Ideas.roomOf(b, s) : 0);
  // The places on the Plan screen. Flasks and charms only work now and then, so no number can show them
  const slots = (b) =>
    R.slotsOf(b).filter((s) => {
      if (s.types.some((t) => /Flask|Charm/.test(t))) return false;
      // An empty other hand is not a place when the weapon needs both
      const main = /^w\do$/.test(s.id) && !b.gear[s.id] && R.item(b.gear[s.id.slice(0, 2) + 'm'])?.type;
      return !main || main === 'Bow' || !R.TWO.includes(main) || R.has(b, "Giant's Blood");
    });

  // The buddy: the best thing for every place that could be better, best first
  function* bestSteps(b, attr = 0) {
    const m = main(b);
    const no = new Set(b.no || []);
    const ids = [];
    const only = {};
    if (m >= 0) {
      const s = b.skills[m];
      only[m] = yield* strong(b, m);
      s.sup.forEach((_, j) => ids.push(`sup:${m}:${j}`));
      if (s.sup.length < rooms(b, s)) ids.push(`sup:${m}:${s.sup.length}`);
    }
    // For the other skills, the supports the app already knows as good partners
    for (const g of Ideas.supports(b)) {
      if (g.i === m || !dps(b, g.i)) continue;
      only[g.i] = new Set(g.list.map((x) => x.n));
      ids.push(`sup:${g.i}:${b.skills[g.i].sup.length}`);
    }
    const bag = b.bag.filter((x) => x.k === 'item').map((x) => R.item(x.it)?.type);
    const free = slots(b).filter((s) => !b.gear[s.id] && !/^w[23]|^jewel|^w1o/.test(s.id));
    for (const s of slots(b)) if (free.slice(0, 3).includes(s) || s.types.some((t) => bag.includes(t))) ids.push(`gear:${s.id}`);
    const T = R.totals(b);
    if (T.pts < T.ptsMax) ids.push('points');
    const out = [];
    for (const id of ids) {
      const [k, i, j] = id.split(':');
      const l = yield* k === 'sup' ? supports(b, +i, +j, only[i]) : k === 'gear' ? gear(b, i, true) : optionsSteps(b, id, attr);
      const old = k === 'sup' ? b.skills[i].sup[j] : k === 'gear' ? R.item(b.gear[i])?.name : '';
      // What it replaces may do something no number shows. Then it has to be much better, and the player is told
      let blind = '';
      if (old) {
        const g = gives(b, k === 'sup' ? { op: 'sup', i: +i, sk: b.skills[i].n, old, n: null } : { op: 'gear', s: i, it: null }, k === 'sup' ? +i : -1);
        if (Math.abs(g.dmg) < SMALL && Math.abs(g.tough) < SMALL) blind = old;
      }
      // A unique item is a rare find with its own drawbacks, so those are only in the list you open yourself
      const o = l.find((z) => !z.bad.length && !no.has(z.t) && !z.unique);
      if (!o) continue;
      const s = o.s * (blind ? 0.4 : 1) * (o.mana ? 0.5 : 1) * (k === 'sup' && +i !== m ? 0.5 : 1) * (o.tag === 'example' ? 0.1 : 1); // what you still have to find comes later
      if (s < 0.3) continue;
      const how =
        k === 'sup'
          ? `${old ? `Swap ${old} for ${o.t}` : `Add ${o.t}`} in ${b.skills[i].n}`
          : k === 'gear'
            ? o.tag === 'example'
              ? `Look for ${/s$/.test(o.t) ? '' : /^[AEIOU]/.test(o.t) ? 'an ' : 'a '}${o.t}`
              : `Wear ${o.t}`
            : `Take ${o.t}`;
      out.push({ ...o, id, how, blind, s, who: k === 'sup' && +i !== m ? b.skills[i].n : '' });
    }
    for (const x of Ideas.all(b).skills.now)
      out.push({ t: x.n, how: `Add the skill ${x.n}`, d: x.why, do: { op: 'skill', old: null, n: x.n }, dmg: 0, tough: 0, bad: [], s: 0.2, id: 'skill' });
    const seen = new Set();
    return out
      .filter((o) => !no.has(o.t))
      .sort((p, q) => q.s - p.s)
      .filter((o) => !seen.has(o.t) && seen.add(o.t))
      .slice(0, 5);
  }

  const all = (steps) => {
    let r;
    do r = steps.next();
    while (!r.done);
    return r.value;
  };
  return {
    apply,
    optionsSteps,
    bestSteps,
    options: (...a) => all(optionsSteps(...a)),
    best: (...a) => all(bestSteps(...a)),
    gives,
    basis,
    rooms,
    slots,
    bases,
    dps,
    tough,
    mana,
    main,
    breaks: (a, b) => breaks(state(a), b),
    SMALL,
  };
})();

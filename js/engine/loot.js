// One answer for a found item: wear it, keep it for later, craft on it, or sell it or break it down. And what to look for. No page code in here.
import { Guard } from './defence-engine.js';
import { Ideas } from './ideas.js';
import { Rules } from './rules.js';
import { Stats } from './stats.js';
import { Damage } from '../screens/damage-view.js';
import { Defence } from '../screens/defence-view.js';

export const Loot = (() => {
  const R = Rules;
  const G = R.G;
  const CASTER = ['Wand', 'Staff', 'Sceptre', 'Focus'];
  const MARTIAL = ['One Hand Sword', 'Two Hand Sword', 'One Hand Mace', 'Two Hand Mace', 'Dagger', 'Spear', 'Quarterstaff', 'Bow', 'Crossbow'];
  const MANY = { Staff: 'staves', Quarterstaff: 'quarterstaves', Focus: 'foci' };
  const many = (t) => MANY[t] || t.toLowerCase() + 's';
  const list = (l) => l.join(', ').replace(/, (?=[^,]*$)/, ' and ');
  const cap1 = (t) => t[0].toUpperCase() + t.slice(1);
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : /x$/.test(w) ? 'es' : 's'}`;

  // Can any skill in this build use this kind of weapon? Always-on skills work with nearly everything, so they do not decide it
  function uses(b, type) {
    const l = b.skills.map((s) => G.gem.get(s.n)).filter((g) => g && !g.sp);
    if (!l.length) return true;
    if (CASTER.includes(type)) return l.some((g) => !g.w && /Spell|Minion/.test(`${g.k} ${g.g}`));
    if (!MARTIAL.includes(type)) return true;
    const need = l.filter((g) => g.w);
    return !need.length || l.some((g) => (g.k === 'Attack' || g.w) && (R.fits(g.w, { m: type, o: '' }) || R.fits(g.w, { m: type, o: type })));
  }

  // The same item with one more stat. Typed items show their armour and damage as finished numbers, so those are worked out again
  const PCT = /^([\d.]+)% increased (.+)$/i;
  // With sign -1 a line that is no longer in h is taken out of those numbers
  function add(item, stat, sign = 1) {
    const it = { ...item, m: [...(item.m || [])], h: [...(item.h || [])] };
    const x = R.item(it);
    const lines = stat.x.split(' / ').map((l) => R.mid(l));
    if (!x.own) return { ...it, m: [...it.m, stat] };
    const old = it.h.map((m) => R.mid(m.x));
    for (const l of lines) {
      const s = { x: l, p: stat.p, g: stat.g };
      if (!Stats.local(l, x.base)) {
        it.m.push(s);
        continue;
      }
      if (sign > 0) it.h.push(s);
      const p = l.match(PCT);
      const v = p ? +p[1] : 0;
      const had = (re) => old.reduce((t, o) => t + (re.test(o) ? +(o.match(PCT)?.[1] || 0) : 0), 0);
      const grow = (re) => ((100 + had(re) + v) / (100 + had(re))) ** sign;
      if (it.w) {
        const w = [...it.w];
        const dmg = l.match(/^Adds ([\d.]+) to ([\d.]+) (\w+) Damage$/i);
        if (dmg) {
          const phys = /physical/i.test(dmg[3]);
          const k = phys ? 1 + had(/Physical Damage$/i) / 100 : 1;
          w[phys ? 0 : 2] += sign * dmg[1] * k;
          w[phys ? 1 : 3] += sign * dmg[2] * k;
        } else if (/increased Physical Damage$/i.test(l)) for (const i of [0, 1]) w[i] *= grow(/Physical Damage$/i);
        else if (/increased Attack Speed$/i.test(l)) w[4] *= grow(/Attack Speed$/i);
        else if (/increased Critical Hit Chance$/i.test(l)) w[5] *= grow(/Critical Hit Chance$/i);
        else if (/to Critical Hit Chance$/i.test(l)) w[5] += sign * (parseFloat(l.replace('+', '')) || 0);
        it.w = w.map((n) => Math.max(0, n));
        it.d = ((w[0] + w[1]) / 2 + (w[2] + w[3]) / 2) * w[4];
      } else if (it.a) {
        const a = [...it.a];
        ['Armour', 'Evasion', 'Energy Shield'].forEach((n, i) => {
          const mine = new RegExp(`increased .*${n}`, 'i');
          if (!new RegExp(n, 'i').test(l) || (p && !a[i])) return;
          a[i] = Math.round(p ? a[i] * grow(mine) : a[i] + sign * parseFloat(l.replace('+', '')) * (1 + had(mine) / 100));
          a[i] = Math.max(0, a[i]);
        });
        if (/Block/i.test(l) && p) a[3] = Math.round(a[3] * grow(/Block/i));
        it.a = a;
      }
    }
    return it;
  }

  // The same item without one of its stats. All lines of that stat go
  function drop(item, stat) {
    const mine = (m) => m.p === stat.p && m.g === stat.g;
    let it = { ...item, m: (item.m || []).filter((m) => !mine(m)) };
    // One line at a time, the last one first
    for (const m of (item.h || []).filter(mine).reverse()) {
      const h = it.h.filter((z) => z !== m);
      it = { ...add({ ...it, h }, m, -1), h };
    }
    if (it.h && !it.h.length) delete it.h;
    return it;
  }

  const room = (it) =>
    [0, 1].map((p) => (it.c || it.k === 'u' ? 0 : Math.max(0, (it.q === 2 ? Stats.cap(it) : Math.max(Stats.cap({ ...it, q: 2 }), 0)) - Stats.count(it, p))));
  // Where it would go: the first place that breaks nothing
  function place(b, it) {
    const x = R.item(it);
    const had = new Set(R.check(b).out);
    const l = R.slotsOf(b).filter((s) => s.types.includes(x.type) && !(/^w[23]/.test(s.id) && uses(b, x.type) && b.gear.w1m));
    return (
      l
        .map((s) => ({
          s: s.id,
          bad: R.check({ ...b, gear: { ...b.gear, [s.id]: it } }).out.filter((z) => !had.has(z) && /uses both hands|has something else|quiver needs/.test(z)),
        }))
        .sort((p, q) => p.bad.length - q.bad.length || !!b.gear[p.s] - !!b.gear[q.s])[0] || null
    );
  }

  // Slow work is written in small steps, so a screen can stay usable in between. This does all steps at once
  const all = (steps) => {
    let r;
    do r = steps.next();
    while (!r.done);
    return r.value;
  };

  // What one more stat does for this build. s is one number to rank by
  function value(b, it, slot) {
    const worn = { ...b, gear: { ...b.gear, [slot]: it } };
    const A = R.totals(worn);
    return (stat) => {
      const next = add(it, stat);
      const op = { op: 'gear', s: slot, it: next };
      const dmg = Damage.effect(worn, op);
      const tough = Guard.ready() ? Defence.effect(worn, op) : null;
      const B = R.totals({ ...b, gear: { ...b.gear, [slot]: next } });
      const [move, spirit, chaos] = [B.move - A.move, B.spirit - A.spirit, B.h - A.h];
      return { dmg, tough, move, spirit, chaos, s: (dmg?.p || 0) / 4 + (tough?.p || 0) / 3 + move / 2 + spirit / 8 + chaos / 9 };
    };
  }

  // Every stat that can still be added, best first. Each counts as an average one, or with top as the best this item level allows
  const adds = (...a) => all(addsSteps(...a));
  function* addsSteps(b, it, slot, o = {}) {
    const lvl = it.i || b.level;
    const free = o.free || room(it);
    const have = new Set([...(it.m || []), ...(it.h || [])].map((m) => m.g));
    const base = G.base.get(it.n);
    const by = new Map();
    for (const m of G.mods) {
      if (!free[m.p] || have.has(m.g) || !R.okMod(m, base)) continue;
      const t = m.t.filter((z) => z[0] <= lvl);
      if (!t.length) continue;
      const k = `${m.p}|${m.g}`;
      by.set(k, { p: m.p, g: m.g, t: [...(by.get(k)?.t || []), ...t].sort((p, q) => p[0] - q[0]) });
    }
    const worth = value(b, it, slot);
    const l = [];
    for (const m of by.values()) {
      const x = m.t.at(o.top ? -1 : m.t.length >> 1)[1];
      l.push({ ...m, x, ...worth({ x, p: m.p, g: m.g }) });
      yield;
    }
    return l.sort((p, q) => q.s - p.s);
  }

  // Would a few average stats make it better than what you wear? Only for items that start well, or every plain item would qualify
  function* craft(b, it, slot) {
    if (it.q == null || !it.i || it.c || it.k !== 'r') return null;
    const x = R.item(it);
    if (/Flask|Charm|Quiver/.test(x.type)) return null;
    const free = room(it);
    const have = Stats.count(it, 0) + Stats.count(it, 1);
    const steps = Math.min(free[0] + free[1], it.q === 2 ? 2 : 4 - have);
    const { ask, lost } = Stats.read(it);
    if (steps < 1 || ask.length || lost.length) return null;
    if (it.q === 0) {
      // A plain item is only worth it when no better plain one of its kind can be worn yet
      const same = (z) => z.t === x.type && z.rl <= b.level && Object.keys(z.a || {}).join() === Object.keys(x.base.a || {}).join();
      if (!it.b || G.bases.some((z) => same(z) && z.rl > x.base.rl && !/^Runeforged/.test(z.n))) return null;
    } else {
      // At least half of what it has must help this build
      const [n, of] = yield* goodSteps(b, it, slot);
      if (!n || n < of / 2) return null;
    }
    const l = (yield* addsSteps(b, it, slot)).filter((z) => z.s > 0.05);
    if (!l.length) return null;
    let made = it;
    const left = [...free];
    let n = 0;
    // The middle one of the stats that help, side by side
    for (; n < steps; n++) {
      const p = left[1] >= left[0] ? 1 : 0;
      const got = new Set([...made.m, ...(made.h || [])].map((m) => m.g));
      const c = l.filter((z) => z.p === p && !got.has(z.g));
      const o = c[c.length >> 1] || l.find((z) => left[z.p] && !got.has(z.g));
      if (!o) break;
      made = add(made, { x: o.x, p: o.p, g: o.g });
      left[o.p]--;
    }
    return n ? { made, n, free } : null;
  }
  // How many of its stats help this build, and how many it has
  const good = (...a) => all(goodSteps(...a));
  function* goodSteps(b, it, slot) {
    const stats = [...(it.m || []), ...(it.h || [])].filter((m) => m.p < 2);
    let n = 0;
    for (const m of stats) {
      if (Ideas.worth(R.mid(m.x), Ideas.profile(b))[0] > 1 || helps(b, it, m, slot)) n++;
      yield;
    }
    return [n, stats.length];
  }
  const helps = (b, it, m, slot) => {
    if ((it.h || []).includes(m)) return true;
    const without = { ...it, m: it.m.filter((z) => z !== m) };
    const op = { op: 'gear', s: slot, it };
    const from = { ...b, gear: { ...b.gear, [slot]: without } };
    return (Damage.effect(from, op)?.p || 0) > 0 || (Guard.ready() && (Defence.effect(from, op)?.p || 0) > 0);
  };

  const roomText = (free) => list([free[1] && plural(free[1], 'prefix'), free[0] && plural(free[0], 'suffix')].filter(Boolean));
  // A magic item holds fewer stats, so this says that it counts the room it gets as a rare item
  const roomFor = (it, free) => `${it.q === 2 ? 'It has' : 'Once it is rare, it has'} room for ${roomText(free)}${it.q === 2 ? '' : ' more'}`;
  const PRICE = 'The app does not know prices, so look up similar items before you let it go.';
  const judge = (...a) => all(judgeSteps(...a));
  // With one, only the first answer is needed, so the slow part is left out when it cannot be the first
  function* judgeSteps(b, it, one) {
    const x = R.item(it);
    if (!x) return [];
    const rows = Ideas.item(b, it);
    yield;
    const useful = uses(b, x.type);
    const wear = useful ? rows.filter((r) => r.do && !r.later) : [];
    const at = place(b, it);
    const can = useful && at && !at.bad.length;
    const later = !wear.length && useful && rows.find((r) => r.later);
    // Some unique weapons have a base whose damage is not in the data, so any comparison would be made up
    if (it.k === 'u' && useful && MARTIAL.includes(x.type) && !x.base?.w) {
      const mine = R.item(b.gear.w1m);
      return [
        {
          t: 'Compare the damage in the game',
          d: `I do not have the damage of this weapon, so I cannot say if it is better${mine ? ` than your ${mine.name}${R.dps(mine) ? `, which does ${R.dps(mine).toFixed(1)} damage per second` : ''}` : ''}. Point at both in the game to see it.`,
          no: true,
        },
      ];
    }
    if (later) return [later];
    if (wear.length && one) return wear.slice(0, 1);
    const c = can ? yield* craft(b, it, at.s) : null;
    if (wear.length) {
      const out = wear.slice(0, x.base?.w ? 2 : 1);
      if (c) out.push({ t: 'Craft on it', d: `${roomFor(it, c.free)}, so it can still get better.`, craft: true });
      return out;
    }
    if (c) {
      const r = Ideas.item(b, c.made).find((z) => z.do && !z.later);
      const old = R.item(b.gear[at.s]);
      if (r)
        return [
          {
            t: 'Craft on it',
            d: `${roomFor(it, c.free)}. With ${plural(c.n, 'more average stat')} that ${c.n === 1 ? 'helps' : 'help'} you, it would ${old ? `beat your ${old.name}` : 'be worth wearing'}.`,
            craft: true,
            later: true,
          },
        ];
    }
    const hand = at?.bad.some((z) => /uses both hands/.test(z)) && R.item(b.gear.w1m)?.name;
    const why = !useful
      ? `None of your skills need ${/^[AEIOU]/.test(x.type) ? 'an' : 'a'} ${x.type.toLowerCase()}.`
      : hand
        ? `Your ${hand} needs both hands.`
        : rows[0]
          ? `${rows[0].t.startsWith('Keep your') ? `Your ${R.item(b.gear[at?.s])?.name || 'own one'} is better for you. ` : ''}${rows[0].d}`
          : 'It has no place in this build.';
    return [{ t: 'Sell it or break it down', d: `${why}${it.q === 0 ? '' : ' ' + PRICE}`, no: true }];
  }

  const GIVES = [
    [/maximum Life$/, 'life', () => true],
    [/Fire Resistance$/, 'fire resistance', (T) => T.f < 75],
    [/Cold Resistance$/, 'cold resistance', (T) => T.c < 75],
    [/Lightning Resistance$/, 'lightning resistance', (T) => T.l < 75],
    [/Chaos Resistance$/, 'chaos resistance', (T) => T.h < 75],
  ];
  // What to look for. X is the extra data, which arrives a little later than the rest
  function look(b, X) {
    const T = R.totals(b);
    const grade = [
      ['Greater ', 60],
      ['', 40],
      ['Lesser ', 0],
    ].find(([, l]) => b.level >= l)[0];
    const ess = (X?.essences || [])
      .filter((e) => e.l <= b.level && e.n.startsWith(`${grade}Essence of `))
      .flatMap((e) => {
        const g = GIVES.find(([re, , want]) => want(T) && e.m.some(([, l]) => re.test(l)));
        return g ? [`${cap1(e.n.slice(grade.length + 11))} gives ${g[1]}`] : [];
      });
    const orbs = [{ t: 'Orbs that add a stat', d: 'Orb of Augmentation for magic items, Regal Orb to make a magic item rare, Exalted Orb for rare items.' }];
    if (ess.length) orbs.push({ t: `${grade}Essences`, d: `They make a magic item rare and you know what you get. ${ess.join('. ')}.` });
    const no = [...MARTIAL, ...CASTER].filter((t) => !uses(b, t));
    const leave = no.length ? [{ t: cap1(list(no.map(many))), d: 'None of your skills need them.' }] : [];
    const two = R.item(b.gear.w1m);
    const Giant = R.check({
      ...b,
      gear: { ...b.gear, w1o: { k: 'r', n: G.bases.filter((z) => z.t === 'Tower Shield').map((z) => `${z.t}|${z.n}`)[0], m: [], r: [] } },
    });
    if (two && Giant.out.some((z) => /^Weapon set 1: .*uses both hands/.test(z)))
      leave.push({ t: `Shields${no.includes('Focus') ? '' : ' and foci'}`, d: `Your ${two.name} needs both hands.` });
    return { gear: Ideas.all(b).gear.now, orbs, leave };
  }
  return { judge, judgeSteps, look, adds, addsSteps, add, drop, value, good, room, uses, place };
})();

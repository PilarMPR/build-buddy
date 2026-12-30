// Every number of a build in one list, so two moments of the same build can be put side by side. No page code in here.
import { Dmg } from './damage-engine.js';
import { Guard } from './defence-engine.js';
import { Mana } from './mana.js';
import { Rules } from './rules.js';
import { Together } from './together.js';
import * as Past from '../core/past.js';
import { Damage } from '../screens/damage-view.js';
import { Defence } from '../screens/defence-view.js';

export const Numbers = (() => {
  const R = Rules;
  const ELEMENTS = [
    ['Fire', 'f'],
    ['Cold', 'c'],
    ['Lightning', 'l'],
    ['Chaos', 'h'],
  ];

  // Each row: id, name t, value v, unit u, "up" is 1 when more is better, -1 when less is, 0 when it is neither
  function all(b) {
    const T = R.totals(b);
    const P = R.check(b, T);
    const raw = b.skills.map((_, i) => (Dmg.ready() ? Dmg.calc(b, i, 0, { quiet: 1 }) : null));
    const main = Dmg.ready() && b.skills.length ? Damage.main(b, raw) : -1;
    const res = raw.map((r) => (r && !r.bad ? r : null));
    const cost = b.skills.map((_, i) => (Mana.ready() ? Mana.calc(b, i, res[i]) : null));
    const row = (id, t, v, o = {}) => ({ id, t, v, u: '', up: 1, ...o });
    const r = res[main];
    const m = cost[main];
    const damage = [];
    if (r) {
      damage.push(row('dps', `${b.skills[main].n}, damage per second`, r.dps, { big: true }));
      if (r.over.length) damage.push(row('over', 'Of that, over time', r.dps - r.hitDps));
      if (r.hits)
        damage.push(
          row('avg', 'Average hit', r.avg),
          row('sp', 'Hits a second', r.sp),
          row('hc', 'Chance to hit', r.hc, { u: '%' }),
          row('cc', 'Critical hits', r.cc, { u: '%' }),
          row('mu', 'A critical hit does', r.mu * 100, { u: '%' }),
        );
    }
    for (const i of [1, 2, 3].slice(0, R.sets(b))) {
      const d = R.dps(R.item(b.gear[`w${i}m`]));
      if (d) damage.push(row('w' + i, `Weapon ${i} alone, damage per second`, d));
    }
    damage.push(row('mana', 'Mana', T.mana));
    if (m) damage.push(row('drain', 'Mana used a second', m.holds || m.per || 0, { up: -1 }), row('fill', 'Mana back a second', m.back || 0));

    const g = Guard.ready() ? Guard.calc(b, { quiet: 1 }) : null;
    const alive = [];
    if (g) alive.push(row('hits', 'Normal hits you last', Defence.hits(g), { big: true }), row('slams', 'Boss slams you last', Defence.hits(g, g.boss)));
    alive.push(row('life', 'Life', T.life));
    if (g) {
      if (g.es) alive.push(row('es', 'Energy shield', g.es));
      if (g.ward) alive.push(row('ward', 'Runic Ward', g.ward));
      alive.push(row('armour', 'Armour', g.armour), row('evasion', 'Evasion', g.evasion));
      if (g.block) alive.push(row('block', 'Block', g.block, { u: '%' }));
      alive.push(row('regen', 'Life back a second', g.netRegen));
    }

    const want = b.level >= 65 ? 75 : b.level >= 16 ? 40 : 0;
    const resist = ELEMENTS.map(([t, k]) => {
      const low = k !== 'h' && T[k] < want;
      const over = T.raw[k] - T.max[k];
      return row(k, `${t} resistance`, T[k], { u: '%', low, note: low ? `aim for ${want}%` : over > 0 ? `${over}% more than you can use` : '' });
    });
    if (g) for (const t of ['Physical', ...ELEMENTS.map((x) => x[0])]) resist.push(row('max' + t, `Biggest ${t.toLowerCase()} hit you survive`, g.max[t]));

    const need = (k, t) => {
      const [of, who, verb] = P.need[k];
      return row(k + 'attr', t, T[k], { low: of > T[k], note: of ? `${who} ${verb} ${of}` : '' });
    };
    const character = [
      need('s', 'Strength'),
      need('d', 'Dexterity'),
      need('i', 'Intelligence'),
      row('spirit', 'Spirit in use', T.used, { up: 0, low: T.used > T.spirit, note: `of ${T.spirit}` }),
      row('move', 'Movement speed', T.move, { u: '%', plus: true }),
      row('pts', 'Passive points used', T.pts, { up: 0, low: T.pts > T.ptsMax, note: `of ${T.ptsMax}` }),
    ];
    if (T.sub) character.push(row('sub', 'Subclass points used', T.sub, { up: 0, low: T.sub > 8, note: 'of 8' }));
    const skills = b.skills.map((s, i) => ({
      n: s.n,
      main: i === main,
      dps: res[i] && Dmg.counts(res[i]) ? res[i].dps : null,
      cost: cost[i] ? Mana.price(cost[i]) : '',
    }));
    const together = Dmg.ready() && Mana.ready() ? Together.calc(b, raw, cost, main) : null;
    return { damage, alive, resist, character, skills, together, main: b.skills[main]?.n };
  }
  // The few numbers that a change is measured with. The last ones are kept, because the build before a change was just worked out
  const kept = new Map();
  function brief(b) {
    const key = Past.key(b) + Dmg.ready() + Guard.ready() + Mana.ready();
    let x = kept.get(key);
    if (!x) {
      const res = b.skills.map((_, i) => (Dmg.ready() ? Dmg.calc(b, i, 0, { quiet: 1 }) : null));
      const main = Dmg.ready() && b.skills.length ? Damage.main(b, res) : -1;
      x = {
        main: b.skills[main]?.n,
        dps: b.skills.map((s, i) => [s.n, res[i] && !res[i].bad ? res[i].dps : 0]),
        tough: Guard.ready() ? Defence.hits(Guard.calc(b, { quiet: 1 })) : 0,
      };
      x.some = b.skills.some((s) => s.e);
      // Only worked out when it is asked for
      let all;
      x.all = () => {
        if (all === undefined) {
          const cost = b.skills.map((_, i) => Mana.calc(b, i, res[i] && !res[i].bad ? res[i] : null));
          all = Dmg.ready() && Mana.ready() ? Together.calc(b, res, cost, main).dps : 0;
        }
        return all;
      };
    }
    kept.delete(key);
    kept.set(key, x);
    if (kept.size > 4) kept.delete(kept.keys().next().value);
    return x;
  }
  // How much a change did: damage of the main skill, of all skills together, and how long you last
  function effect(a, b) {
    const [p, q] = [brief(a), brief(b)];
    const n = q.main;
    const of = (x) => x.dps.find(([m]) => m === n)?.[1] || 0;
    const [d0, d1] = n ? [of(p), of(q)] : [0, 0];
    const more = (x, y) => (x ? (y / x - 1) * 100 : 0);
    const any = p.some || q.some;
    // From nothing to something has no percentage, so that total is given as it is
    const first = any && !p.all() ? q.all() : 0;
    return { n, from: d0, to: d1, first, all: any ? more(p.all(), q.all()) : 0, dmg: more(d0, d1), tough: more(p.tough, q.tough) };
  }
  return { all, effect };
})();

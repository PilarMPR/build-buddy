// Every number of a build in one list, so two moments of the same build can be put side by side. No page code in here.
import { Dmg } from './damage-engine.js';
import { Guard } from './defence-engine.js';
import { Mana } from './mana.js';
import { Rules } from './rules.js';
import { Together } from './together.js';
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
    const main = Dmg.ready() && b.skills.length ? Damage.main(b) : -1;
    const raw = b.skills.map((_, i) => (Dmg.ready() ? Dmg.calc(b, i, 0, { quiet: 1 }) : null));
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
  // Damage of all skills together. Only when the player said how often another skill is used, because it takes longer
  function whole(b) {
    const res = b.skills.map((_, i) => Dmg.calc(b, i, 0, { quiet: 1 }));
    const cost = b.skills.map((_, i) => Mana.calc(b, i, res[i] && !res[i].bad ? res[i] : null));
    return Together.calc(b, res, cost, Damage.main(b)).dps;
  }
  // How much a change did: damage of the main skill, of all skills together, and how long you last
  function effect(a, b) {
    const i = Dmg.ready() && b.skills.length ? Damage.main(b) : -1;
    const n = b.skills[i]?.n;
    const j = a.skills.findIndex((s) => s.n === n);
    const dps = (x, k) => {
      const r = k < 0 ? null : Dmg.calc(x, k, 0, { quiet: 1 });
      return r && !r.bad ? r.dps : 0;
    };
    const [d0, d1] = [j < 0 ? 0 : dps(a, j), dps(b, i)];
    const [t0, t1] = Guard.ready() ? [a, b].map((x) => Defence.hits(Guard.calc(x, { quiet: 1 }))) : [0, 0];
    const both = Dmg.ready() && Mana.ready() && [a, b].some((x) => x.skills.some((s) => s.e)) ? [whole(a), whole(b)] : [0, 0];
    return { n, from: d0, to: d1, all: both[0] ? (both[1] / both[0] - 1) * 100 : 0, dmg: d0 ? (d1 / d0 - 1) * 100 : 0, tough: t0 ? (t1 / t0 - 1) * 100 : 0 };
  }
  return { all, effect };
})();

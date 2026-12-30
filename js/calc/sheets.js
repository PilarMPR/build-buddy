// The rows of the calculator, filled in from the build.
//   { h }                          a heading
//   { id, t, u, in: [..] }         a number you can change, one for each column
//   { id, t, u, f, how }           a result: formula f, explained in words by how
//   one: true                      uses only the first column
// Where the engine knows about an effect that has no row, a last "everything else" factor makes up the difference,
// so an untouched sheet always shows exactly what the engine says.
import { Rules } from '../engine/rules.js';
import { Dmg } from '../engine/damage-engine.js';
import { Guard } from '../engine/defence-engine.js';
import { Damage } from '../screens/damage-view.js';
import { evaluate } from './formula.js';

const near = (a, b, tolerance = 1e-9) => Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b));

// Works out every row. edits: { rowId: [..] } replaces inputs
export function solve(sheet, edits = {}) {
  const v = {};
  const width = sheet.heads.length;
  for (const r of sheet.rows) {
    if (r.h) continue;
    if (r.in) {
      v[r.id] = r.in.map((x, i) => edits[r.id]?.[i] ?? x);
      continue;
    }
    v[r.id] = Array.from({ length: r.one ? 1 : width }, (_, c) =>
      evaluate(r.f, (name) => {
        const [id, col] = name.split('.');
        if (!v[id]) throw new Error(`Row ${r.id} uses ${id}, which is not above it`);
        const row = v[id];
        return row[col ? col - 1 : c] ?? row[0];
      }),
    );
  }
  return v;
}

// The name of each skill's sheet. The same skill can be in a build twice
export const skillNames = (b) =>
  b.skills.map((s, i) => {
    const n = b.skills.slice(0, i).filter((x) => x.n === s.n).length;
    return n ? `${s.n} (${n + 1})` : s.n;
  });
export function damageSheet(b, i) {
  const s = b.skills[i];
  const r = Damage.result(b, i, b.sim?.k === s.n ? b.sim.x || 0 : 0);
  if (!Dmg.counts(r)) return null;
  const P = r.passes;
  const types = Dmg.TY.filter((t) => P.some((p) => p.types[t].avg));
  const many = types.length > 1;
  const each = (f) => P.map(f);
  const word = r.attack ? 'Attack' : 'Cast';
  const rows = [];
  const add = (id, t, u, values) => rows.push({ id, t, u, in: values });
  const out = (id, t, u, f, how, more) => rows.push({ id, t, u, f, how, ...more });
  const T = (p, t) => p.types[t];
  const one = { one: true };
  const put = (id, t, u, x) => rows.push({ id, t, u, in: [x], one: true });
  const two = P.length > 1;
  const sheet = { name: s.n, heads: two ? ['Main hand', 'Other hand'] : ['Value'], rows, main: 'dps', engine: r.dps, unknown: r.un?.map((x) => x[0]) || [] };
  // Damage over time comes after the hits, and the last row adds everything up
  const finish = (hits) => {
    const ids = hits ? ['hd'] : [];
    r.over.forEach((o, n) => {
      const k = `o${n}`;
      const name = o.k === 'Skill' ? `${o.type} damage over time` : o.name;
      rows.push({ h: name });
      const got = (1 - o.res / 100) * o.taken;
      if (o.k === 'Skill') {
        put(k + 'b', 'Damage a second before bonuses', '', o.base);
        put(k + 'i', 'Increased damage', '%', o.inc);
        put(k + 'm', 'More damage', '%', (o.more - 1) * 100);
        put(k + 'g', 'The enemy lets through', '%', got * 100);
        put(k + 'n', 'How often it is there', '%', o.active * 100);
        out(
          k,
          `${name}, a second`,
          '',
          `${k}b*(1+${k}i/100)*(1+${k}m/100)*${k}g/100*${k}n/100`,
          'before bonuses × increased × more × what the enemy lets through × how often it is there',
          one,
        );
      } else {
        // The parts of the hit it comes from, when they are rows above
        const from = o.part ? [] : o.from.filter((t) => types.includes(t));
        const base = from.map((t) => `hit${t}.1`).join('+');
        const sum = base ? solve({ ...sheet, rows: [...rows, { id: 'x', f: base }] }).x[0] : 0;
        if (sum > 0) {
          put(k + 'c', 'Critical hits and the strongest roll', '%', (o.src / sum) * 100);
          out(k + 'b', 'Damage it is worked out from', '', `(${base})*${k}c/100`, 'your hit before the enemy’s defences, with critical hits', one);
        } else put(k + 'b', 'Damage it is worked out from', '', o.src);
        put(k + 's', 'Does this much of it each second', '%', o.share * 100);
        put(k + 'm', 'Bonus to magnitude', '%', (o.size - 1) * 100);
        put(k + 'f', 'Faster', '%', (o.fast - 1) * 100);
        put(k + 'g', 'The enemy lets through', '%', got * 100);
        put(k + 'n', o.max > 1 ? 'How many count at once' : 'How often it is there', '%', o.active * 100);
        const f = `${k}b*${k}s/100*(1+${k}m/100)*(1+${k}f/100)*${k}g/100*${k}n/100`;
        const have = solve({ ...sheet, rows: [...rows, { id: 'x', f }] }).x[0];
        const how = 'the damage it is worked out from × each second × magnitude × faster × what the enemy lets through × how often it is there';
        if (have > 0 && !near(have, o.dps, 1e-6)) {
          put(k + 'x', 'The weaker hand', '×', o.dps / have);
          out(k, `${name}, damage a second`, '', `${f}*${k}x`, how + ' × the weaker hand', one);
        } else out(k, `${name}, damage a second`, '', f, how, one);
      }
      ids.push(k);
    });
    if (r.over.length) {
      rows.push({ h: 'Together' });
      out('dps', 'Damage a second', '', ids.join('+'), hits ? 'hits + everything over time' : 'everything over time', one);
    }
    sheet.side = hits ? 'all' : 'o0';
    return sheet;
  };
  if (!types.length) return finish(false);
  rows.push({ h: r.attack ? 'Weapon and added damage' : 'Spell and added damage' });

  for (const t of types) {
    add(
      'lo' + t,
      `${t} damage, low`,
      '',
      each((p) => (T(p, t).sum?.[0] || 0) / r.bm),
    );
    add(
      'hi' + t,
      `${t} damage, high`,
      '',
      each((p) => (T(p, t).sum?.[1] || 0) / r.bm),
    );
  }
  rows.push({ h: 'Skill and bonuses' });
  add(
    'sk',
    'Skill damage',
    '%',
    each(() => r.bm * 100),
  );
  for (const t of types) {
    const n = many ? t.toLowerCase() + ' ' : '';
    add(
      'inc' + t,
      `Increased ${n}damage`,
      '%',
      each((p) => T(p, t).inc || 0),
    );
    add(
      'more' + t,
      `More ${n}damage`,
      '%',
      each((p) => ((T(p, t).more ?? 1) - 1) * 100),
    );
  }
  for (const t of types) {
    const k = `*sk/100*(1+inc${t}/100)*(1+more${t}/100)`;
    out(
      'hit' + t,
      many ? `Your ${t.toLowerCase()} hit` : 'Your hit',
      '',
      `(ROUND(lo${t}${k},0)+ROUND(hi${t}${k},0))/2`,
      'the middle of low and high × skill damage × increased × more',
    );
  }
  // Poison or burning without a hit needs nothing about hits
  if (!r.hits) return finish(false);
  rows.push({ h: 'Enemy' });
  for (const t of types) {
    if (t !== 'Physical')
      add(
        'res' + t,
        `${t} resistance`,
        '%',
        each((p) => T(p, t).res || 0),
      );
    else
      add(
        'ar',
        'Armour',
        '',
        each((p) => {
          const { rl = 0, rh = 0, res = 0 } = T(p, t);
          return res > 0 && res < 100 ? (10 * ((rl + rh) / 2) * (p.scale || 1) * res) / (100 - res) : 0;
        }),
      );
  }
  add(
    'tk',
    'Takes extra damage',
    '%',
    each((p) => ((T(p, types[0]).taken || 1) - 1) * 100),
  );
  rows.push({ h: r.attack ? 'Critical hits and accuracy' : 'Critical hits' });
  add(
    'cc',
    'Critical hit chance',
    '%',
    each((p) => p.cc),
  );
  add(
    'cd',
    'Critical damage bonus',
    '%',
    each((p) => (p.mu - 1) * 100),
  );
  if (r.attack)
    add(
      'hc',
      'Chance to hit',
      '%',
      each((p) => p.hc),
    );
  const left = (x, t) => (t === 'Physical' ? `(${x})*(1-ar/MAX(ar+10*(${x}),0.001))` : `(${x})*(1-res${t}/100)`);
  const parts = (k) => types.map((t) => left(`hit${t}${k}`, t)).join('+');
  out('nh', 'Normal hit on the enemy', '', `(${parts('')})*(1+tk/100)`, 'your hit after armour and resistance');
  out('ch', 'Critical hit on the enemy', '', `(${parts('*(1+cd/100)')})*(1+tk/100)`, 'the same, with the critical damage bonus');
  out(
    'av',
    'Average hit',
    '',
    `(nh*(1-cc/100)+ch*cc/100)${r.attack ? '*hc/100' : ''}`,
    `normal and critical hits, mixed by critical hit chance${r.attack ? ', × chance to hit' : ''}`,
  );
  rows.push({ h: 'Speed' });
  add(
    'sb',
    `${word}s a second before bonuses`,
    '',
    each((p) => (p.bt ? 1 / p.bt : 0)),
  );
  add(
    'si',
    `Increased ${word.toLowerCase()} speed`,
    '%',
    each((p) => p.si),
  );
  add(
    'sm',
    `More ${word.toLowerCase()} speed`,
    '%',
    each((p) => (p.sm - 1) * 100),
  );
  const speed = 'sb*ROUND((1+si/100)*(1+sm/100),2)';
  if (P[0].cd)
    add(
      'cool',
      'Seconds to recharge',
      's',
      each((p) => p.cd || P[0].cd),
    );
  out(
    'sp',
    `${word}s a second`,
    '',
    P[0].cd ? `MIN(${speed},1/MAX(cool,0.01))` : speed,
    `speed before bonuses × increased × more${P[0].cd ? ', but no faster than it recharges' : ''}`,
  );
  rows.push({ h: 'Result' });
  out(
    'all',
    'Average hit',
    '',
    two ? (r.comb ? 'av.1+av.2' : '(av.1+av.2)/2') : 'av.1',
    two ? (r.comb ? 'both weapons hit together' : 'your two hands take turns') : 'from above',
    { one: true },
  );
  out('hs', 'Hits a second', '', two ? '2/(1/MAX(sp.1,0.001)+1/MAX(sp.2,0.001))' : 'sp.1', two ? 'one hand, then the other' : 'from above', { one: true });
  const last = r.over.length ? ['hd', 'Hits, damage a second'] : ['dps', 'Damage a second'];
  const before = solve(sheet);
  const raw = before.all[0] * before.hs[0];
  const other = raw > 0 ? r.hitDps / raw : 1;
  if (!near(other, 1, 1e-6)) {
    rows.push({ id: 'ot', t: 'Everything else the skill does', u: '×', in: [other], one: true });
    out(...last, '', 'all*hs*ot', 'average hit × hits a second × everything else', { one: true });
  } else out(...last, '', 'all*hs', 'average hit × hits a second', { one: true });
  return finish(true);
}

const DEF = {
  ar: ['Armour', 'armour', ['Armour', 'ArmourAndEvasion', 'ArmourAndEnergyShield', 'Defences']],
  ev: ['Evasion', 'evasion', ['Evasion', 'ArmourAndEvasion', 'EvasionAndEnergyShield', 'Defences']],
  es: ['Energy shield', 'es', ['EnergyShield', 'EvasionAndEnergyShield', 'ArmourAndEnergyShield', 'Defences']],
};
export function lifeSheet(b) {
  const g = Guard.calc(b, { quiet: 1 });
  if (!g) return null;
  const T = Rules.totals(b);
  const st = g.s;
  const rows = [];
  const sheet = { name: 'Life and defence', heads: ['Value'], rows, main: 'life', side: 'worth' };
  const add = (id, t, u, x) => rows.push({ id, t, u, in: [x] });
  const out = (id, t, u, f, how) => rows.push({ id, t, u, f, how });
  // Adds a row to make up the difference when the engine counts something the rows do not
  const settle = (id, f, want, t, how, name, u = '') => {
    const have = solve({ ...sheet, rows: [...rows, { id, t, f }] })[id][0];
    if (Number.isFinite(want) && have > 0 && !near(have, want, 0.004) && Math.abs(have - want) > 0.6) {
      add(id + 'x', name, '×', want / have);
      out(id, t, u, `(${f})*${id}x`, how + ' × the row above');
    } else out(id, t, u, f, how);
  };

  rows.push({ h: 'Life and mana' });
  const per = st.flag(null, 'NoStrBonusToLife') ? 0 : Rules.has(b, "Giant's Blood") ? 1 : 2;
  add('lvl', 'Your level', '', b.level);
  add('str', 'Strength', '', T.s);
  add('per', 'Life from each Strength', '', per);
  add('fl', 'Life from gear, passives and story', '', st.sum('B', null, 'Life') - (16 + 12 * b.level) - per * T.s);
  add('li', 'Increased life', '%', st.sum('I', null, 'Life'));
  add('lm', 'More life', '%', (st.more(null, 'Life') - 1) * 100);
  settle(
    'life',
    'ROUND((16+12*lvl+per*str+fl)*(1+li/100)*(1+lm/100),0)',
    g.life,
    'Life',
    '(16 + 12 × level + Strength × life from each + other life) × increased × more',
    'Passives that change how life works',
  );
  add('mana', 'Mana', '', T.mana);
  rows.push({ h: 'Armour, evasion and energy shield' });
  for (const [id, [t, key, names]] of Object.entries(DEF)) {
    const inc = st.sum('I', null, ...names);
    add(id + 'b', `${t} before increases`, '', g[key] / (1 + inc / 100));
    add(id + 'i', `Increased ${t.toLowerCase()}`, '%', inc);
    out(id, t, '', `ROUND(${id}b*(1+${id}i/100),0)`, `${t.toLowerCase()} before increases × increased`);
  }
  rows.push({ h: 'Avoiding attacks' });
  add('acc', 'Enemy accuracy', '', g.acc);
  const evade = '100-MAX(5,MIN(100,ROUND(100-95*ev/(ev+4*acc),0)))';
  const base = solve({ ...sheet, rows: [...rows, { id: 'x', f: evade }] }).x[0];
  add('evx', 'Other chance to evade', '%', g.ev - base);
  out('evc', 'Chance to evade', '%', `MAX(0,MIN(95,${evade}+evx))`, '95 × evasion ÷ (evasion + 4 × enemy accuracy), and never more than 95%');
  add('dfc', 'Chance to deflect', '%', g.dc);
  add('dfe', 'Damage deflecting stops', '%', g.de);
  const passed = (1 - g.ev / 100) * (1 - (g.dc * g.de) / 1e4);
  add('blk', 'Chance to block', '%', passed > 0 ? Math.max(0, 100 * (1 - g.through / passed)) : 0);
  out('thr', 'Attack damage that gets through', '%', '100*(1-evc/100)*(1-blk/100)*(1-dfc/100*dfe/100)', 'what is left after evading, blocking and deflecting');
  rows.push({ h: 'Resistances' });
  const RES = { Fire: 'f', Cold: 'c', Lightning: 'l', Chaos: 'h' };
  for (const [t, k] of Object.entries(RES)) {
    add('r' + k, `${t} resistance, before the limit`, '%', g.resT[t]);
    add('m' + k, `Highest ${t.toLowerCase()} resistance`, '%', g.resM[t]);
    out('e' + k, `${t} resistance`, '%', `MIN(r${k},m${k})`, 'the lower of the two rows above');
  }
  rows.push({ h: 'The biggest hit you can survive' });
  add('ol', 'Other protection on top of life', '', g.pools.Physical - g.life - g.es);
  const P = '(life+es+ol)';
  settle(
    'pPhysical',
    `MIN(${P}/0.1,(10*${P}+SQRT(100*${P}*${P}+40*${P}*ar))/20)`,
    g.max.Physical,
    'Physical hit',
    'life, energy shield and other protection, after armour takes its share',
    'Other physical protection',
  );
  for (const [t, k] of Object.entries(RES)) {
    if (!Number.isFinite(g.max[t])) continue;
    settle(
      'p' + t,
      `${t === 'Chaos' ? '(life+es/2+ol)' : P}/(1-e${k}/100)`,
      g.max[t],
      `${t} hit`,
      `${t === 'Chaos' ? 'life and half your energy shield' : 'life, energy shield and other protection'} ÷ (1 − ${t.toLowerCase()} resistance)`,
      `Other ${t.toLowerCase()} protection`,
    );
  }
  rows.push({ h: 'In a fight' });
  add('hz', 'Size of one physical hit', '', g.hitSize);
  out('red', 'Armour stops', '%', 'MIN(90,100*ar/MAX(ar+10*hz,0.001))', '100 × armour ÷ (armour + 10 × size of the hit), and never more than 90%');
  out('n', 'Hits to kill you', '', `${P}/MAX(hz*(1-red/100),0.001)`, 'everything that protects you ÷ what one hit does');
  out('worth', 'Attacks aimed at you, to kill you', '', 'n/MAX(thr/100,0.001)', 'hits to kill you ÷ attack damage that gets through');
  add('rg', 'Life back each second', '', Math.max(0, g.netRegen));
  out('fill', 'Seconds to fill your life', 's', 'life/MAX(rg,0.001)', 'life ÷ life back each second');
  sheet.engine = g.life;
  sheet.never = Object.keys(RES).filter((t) => !Number.isFinite(g.max[t]));
  return sheet;
}

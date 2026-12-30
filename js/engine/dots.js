// Damage over time: bleeding, poison, burning, and skills that hurt for as long as they last. No page code in here.
// damage-engine.js works out the hits and then calls this. The steps follow Path of Building.
// Left out: patches on the ground, effects that spread, poison that is stored and bursts later, and minions.

const ELEMENTS = new Set(['Lightning', 'Cold', 'Fire']);
const CAP = 35791394; // the most the game lets one kind do each second
// share: how much of the hit it does each second. lasts: seconds. from: the damage that counts for it
export const AILMENTS = {
  Bleed: { name: 'Bleeding', type: 'Physical', share: 0.3, lasts: 8, from: ['Physical'] },
  Poison: { name: 'Poison', type: 'Chaos', share: 0.2, lasts: 4, from: ['Physical', 'Chaos'] },
  Ignite: { name: 'Burning', type: 'Fire', share: 0.2, lasts: 5, from: ['Fire'] },
};
const IGNITE = 20; // a hit as big as the enemy's threshold gives this much chance to set it on fire
const MEMORY = 8; // seconds that earlier hits keep adding to that chance
const TYPES = ['Physical', 'Lightning', 'Cold', 'Fire', 'Chaos'];

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mid = ([a, b]) => (a + b) / 2;

// How much of it gets through to the enemy
function through(en, type, q, direct) {
  const ele = ELEMENTS.has(type);
  const names = ['DamageTaken', 'DamageTakenOverTime', type + 'DamageTaken', type + 'DamageTakenOverTime', ...(ele ? ['ElementalDamageTaken'] : [])];
  let res;
  // Armour only stops hits
  if (type === 'Physical') res = direct ? clamp(en.sum('B', null, 'PhysicalDamageReduction'), 0, 75) : 0;
  else {
    const n = [type + 'Resist', ...(ele ? ['ElementalResist'] : [])];
    res = clamp(en.over(null, type + 'Resist') ?? en.sum('B', null, ...n) * Math.max(0, en.mod(null, ...n)), -200, 75);
  }
  return { res, taken: (1 + en.sum('I', q, ...names) / 100) * en.more(q, ...names) };
}

// One kind of ailment from one hand
function ailment(x, k, p) {
  const { pl, en, sd, F, K, rate, mult, level, table } = x;
  const a = AILMENTS[k];
  const q = p.q;
  if (pl.flag(q, 'Cannot' + k)) return null;
  const all = k === 'Ignite' && pl.flag(q, 'AllDamageContributesToElementalAilments');
  const from = TYPES.filter((t) => (all || a.from.includes(t) || pl.flag(q, `${t}Can${k}`)) && !pl.flag(q, `${t}Cannot${k}`));
  const add = (key) => from.reduce(([lo, hi], t) => [lo + (p.o.types[t][key]?.[0] || 0), hi + (p.o.types[t][key]?.[1] || 0)], [0, 0]);
  const hit = add('own'); // before the enemy's resistances and armour
  const crit = add('ownCrit');
  if (!(hit[1] > 0)) return null;
  const cc = p.o.cc / 100;
  const lands = p.o.hc / 100;
  const asCrit = (on, f) => {
    const had = q.c.has('CriticalStrike');
    on ? q.c.add('CriticalStrike') : q.c.delete('CriticalStrike');
    const v = f();
    had ? q.c.add('CriticalStrike') : q.c.delete('CriticalStrike');
    return v;
  };

  // The chance that one hit causes it, for normal and for critical hits
  let cN, cC;
  if (k === 'Ignite') {
    const base = pl.sum('B', q, 'EnemyIgniteChance', 'AilmentChance');
    const by =
      (1 + pl.sum('I', q, 'EnemyIgniteChance', 'AilmentChance') / 100) *
      pl.more(q, 'EnemyIgniteChance', 'AilmentChance') *
      (pl.mult('EnemyIgniteChanceDoubled', q) ? 2 : 1);
    const wall = table[clamp(level, 1, table.length) - 1] * en.mod(null, 'EnemyAilmentThreshold');
    const one = (h) => ((mid(h) / wall) * IGNITE + base) * by;
    cN = one(hit);
    cC = one(crit);
    const before = (cN * (1 - cc) + cC * cc) * Math.max(lands * rate * mult * MEMORY - 1, 0);
    cN += before;
    cC += before;
  } else {
    const f = () =>
      pl.sum('B', q, k + 'Chance', 'AilmentChance') * (1 + pl.sum('I', q, k + 'Chance', 'AilmentChance') / 100) * pl.more(q, k + 'Chance', 'AilmentChance');
    cN = asCrit(false, f);
    cC = asCrit(true, f);
  }
  cN = clamp(cN, 0, 100) / 100;
  cC = clamp(cC, 0, 100) / 100;
  const chance = cN * (1 - cc) + cC * cc;
  if (!(chance > 0)) return null;

  // What is on the weapon and "damage" bonuses are in the hit already, so only bonuses for ailments count here
  const type = pl.flag(q, k + 'ToChaos') ? 'Chaos' : pl.flag(q, k + 'ToFire') ? 'Fire' : a.type;
  if (pl.flag(q, 'DealNo' + type) || pl.flag(q, 'DealNoDamage')) return null;
  const dq = {
    ...q,
    f: F.Dot | F.Ailment | (q.f & x.weapons) | (q.f & F.Melee ? F.MeleeHit : 0),
    k: (q.k & ~K.Hit) | K[k] | K.Ailment | K[type + 'Dot'],
    c: new Set(q.c),
  };
  const size = (on) => {
    on ? dq.c.add('CriticalStrike') : dq.c.delete('CriticalStrike');
    return pl.mod(dq, 'AilmentMagnitude');
  };
  // Bleeding does twice as much while the enemy moves, or when it is aggravated
  const own = k === 'Bleed' && (sd.aggravateBleedingOnHitChance || 0) >= 100;
  const worse = k === 'Bleed' && (own || en.cond('BleedAggravated') || en.c.has('Moving')) ? 2 : 1;
  const mN = size(false) * worse;
  const mC = size(true) * worse;

  const many = k === 'Poison' && sd.necroticPoison;
  const cloud = k === 'Poison' && sd.gasCloudPoison;
  const max = many ? Infinity : pl.flag(q, k + 'CanStack') ? Math.max(1, (1 + pl.sum('B', q, k + 'Stacks')) * pl.more(q, k + 'Stacks')) : 1;
  const group = ELEMENTS.has(a.type) ? 'Elemental' : a.type;
  const skillTime = k === 'Poison' && sd.poisonDurationIsSkillDuration && sd.duration;
  const base = skillTime || pl.over(null, k + 'DurationBase') || a.lasts;
  const time = Math.max(
    0,
    pl.mod(dq, `Enemy${k}Duration`, 'EnemyAilmentDuration', `Enemy${group}AilmentDuration`, 'DamagingAilmentDuration', ...(skillTime ? ['Duration'] : [])),
  );
  const fast = pl.mod(q, k + 'Faster') / Math.max(0.01, pl.mod(q, k + 'Slower'));
  const lasts = (base * time) / fast;

  // How many there would be at once if all of them counted. Only the strongest do
  const applied = lands * chance * mult;
  const stacks = cloud ? 1 : rate > 0 ? applied * lasts * rate : applied;
  const often = stacks / max;
  // With many to choose from, the strongest is a better roll, and more often a critical hit
  const roll = often > 1 ? (stacks - (max - 1) / 2) / (stacks + 1) : 0.5;
  const top = 1 - (1 - cc) ** Math.max(often, 1);
  const each = (r, crits) => {
    const n = cN * (1 - crits);
    const c = cC * crits;
    const w = n + c || 1;
    const at = ([lo, hi]) => lo + (hi - lo) * r;
    return { v: (at(hit) * mN * n + at(crit) * mC * c) / w, m: (mN * n + mC * c) / w, src: (at(hit) * n + at(crit) * c) / w };
  };
  const best = each(roll, top);
  const effect = pl.mod(dq, 'AilmentEffect');
  const e = through(en, type, dq);
  const get = (1 - e.res / 100) * e.taken;
  const active = Math.min(stacks, max);
  const one = Math.min(CAP, best.v * a.share * effect * fast * get);
  return {
    k,
    name: a.name,
    type,
    from: from.filter((t) => p.o.types[t].own?.[1] > 0),
    dps: Math.min(CAP, one * active),
    one, // one of them, each second
    chance: chance * 100,
    active, // how many count, on average. Under 1 means that it is not always there
    max,
    lasts,
    src: best.src,
    share: a.share,
    size: best.m * effect,
    worse,
    fast,
    res: e.res,
    taken: e.taken,
    // What one use does in the end
    use: each(0.5, cc).v * a.share * effect * fast * get * lasts * (max > 1 ? applied : Math.min(1, applied)),
    q: dq,
  };
}
// Two weapons: the stronger one counts for as much of the time as it is there
function both(l, x) {
  const [a, b] = l;
  if (l.length < 2 || !x.two) return a || null;
  if (!a || !b) {
    // Only one hand causes it, and that hand hits half of the time
    const z = a || b;
    if (!z || x.together) return z;
    const active = Math.min(z.max, z.all / 2);
    return { ...z, dps: z.one * active, active, use: z.use / 2 };
  }
  const [hi, lo] = a.dps >= b.dps ? [a, b] : [b, a];
  const w = hi.max === Infinity ? 0.5 : Math.min(1, hi.active / hi.max);
  return { ...hi, dps: hi.dps * w + lo.dps * (1 - w), chance: (a.chance + b.chance) / 2, use: (a.use + b.use) / 2 };
}

// A skill that hurts by itself for as long as it is on the enemy
function direct(x) {
  const { pl, en, sd, F, K, q: q0, use, cd } = x;
  const out = [];
  for (const t of TYPES) {
    const base = sd[t + 'Dot'];
    if (!(base > 0) || pl.flag(q0, 'DealNo' + t) || pl.flag(q0, 'DealNoDamage')) continue;
    const off = F.Hit | F.Attack | F.Area | (sd.dotIsProjectile ? 0 : F.Projectile) | (sd.dotIsSpell ? 0 : F.Spell);
    const q = { ...q0, f: (q0.f & ~off) | F.Dot, k: (q0.k & ~K.Hit) | K[t + 'Dot'] };
    const names = ['Damage', t + 'Damage', ...(ELEMENTS.has(t) ? ['ElementalDamage'] : [])];
    const inc = pl.sum('I', q, ...names);
    const more = pl.more(q, ...names) * (1 + pl.sum('B', q, 'DotMultiplier', t + 'DotMultiplier') / 100);
    const e = through(en, t, { ...q, f: q.f & ~F.Spell }, true);
    const lasts = sd.duration ? sd.duration * Math.max(0, pl.mod(q0, 'Duration')) : 0;
    const one = Math.min(CAP, base * Math.max(0, 1 + inc / 100) * more * (1 - e.res / 100) * e.taken);
    // A skill that has to recharge is not always on the enemy
    const active = cd && lasts && use ? Math.min(1, lasts * use) : 1;
    out.push({
      k: 'Skill',
      name: t,
      type: t,
      dps: one * active,
      one,
      chance: 100,
      active,
      max: 1,
      lasts,
      base,
      inc,
      more,
      res: e.res,
      taken: e.taken,
      use: one * lasts,
      q,
    });
  }
  return out;
}

// Everything a skill does over time, as a list. x is what damage-engine.js knows
export function overTime(x) {
  if (x.pl.flag(x.q, 'DealNoDamageOverTime')) return [];
  const out = direct(x);
  if (x.causes)
    for (const k in AILMENTS) {
      if (x.causes !== true && x.causes !== k) continue;
      const l = x.passes.map((p) => {
        const r = ailment(x, k, p);
        // How many there would be without a limit, for a hand that works alone
        if (r) r.all = x.rate > 0 ? (p.o.hc / 100) * (r.chance / 100) * x.mult * r.lasts * x.rate : r.active;
        return r;
      });
      const r = both(l, x);
      if (r) out.push(r);
    }
  return out.filter((r) => r.dps > 0 || r.use > 0);
}

// Builds data/dots.json, everything about damage over time, from Path of Building's Lua data files.
//   node tools/build-dots.mjs <folder with the .lua files> <commit sha>
// The files needed are listed in docs/DATA.md. Nothing here runs Lua: the lines are read as text.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [dir, sha = 'unknown'] = process.argv.slice(2);
if (!dir) throw new Error('Give the folder that holds the Lua files.');
const data = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const json = (n) => JSON.parse(fs.readFileSync(path.join(data, n + '.json'), 'utf8'));
const { gems } = json('gems');
const dmg = json('dmg');
const LEVELS = 30; // the highest gem level the app counts with
const F = dmg.c.F;
const K = dmg.c.K;

// The names of modifiers that this file is about. Everything else is in dmg.json already
const WANT =
  /^(BleedChance|PoisonChance|AilmentChance|EnemyIgniteChance|AilmentMagnitude|AilmentEffect|Enemy(Bleed|Poison|Ignite|Elemental|Physical|Chaos)?(Ailment)?Duration|DamagingAilmentDuration|Duration|(Bleed|Poison|Ignite)(Faster|Slower|Stacks|CanStack|ToChaos|ToFire|AsThoughDealing)|Cannot(Bleed|Poison|Ignite)|DealNoDamageOverTime|\w+Can(Ignite|Bleed|Poison)|\w+Cannot(Ignite|Bleed|Poison)|\w*DotMultiplier|DotCanStack|AllDamageContributesToElementalAilments|(Physical|Lightning|Cold|Fire|Chaos)Dot|dotIsSpell|dotIsProjectile|poisonDurationIsSkillDuration|aggravateBleedingOnHitChance|duration)$/;

// From an opening bracket to the one that closes it
function block(t, from) {
  const open = t[from];
  const close = open === '(' ? ')' : '}';
  let n = 0;
  for (let i = from; i < t.length; i++) {
    if (t[i] === '"') i = t.indexOf('"', i + 1);
    else if (t[i] === open) n++;
    else if (t[i] === close && !--n) return t.slice(from + 1, i);
  }
  throw new Error('A bracket is never closed: ' + t.slice(from, from + 80));
}
// The parts between commas, leaving brackets whole
function split(t) {
  const out = [];
  let n = 0;
  let s = '';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === '"') {
      const e = t.indexOf('"', i + 1);
      s += t.slice(i, e + 1);
      i = e;
      continue;
    }
    if ('({['.includes(c)) n++;
    if (')}]'.includes(c)) n--;
    if (c === ',' && !n) {
      out.push(s.trim());
      s = '';
    } else s += c;
  }
  if (s.trim()) out.push(s.trim());
  return out;
}
function value(t) {
  if (t === 'nil') return null;
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (/^-?[\d.]+$/.test(t)) return +t;
  if (t[0] === '"') return t.slice(1, -1);
  if (t[0] === '{') {
    const l = split(block(t, 0));
    if (l.every((x) => /^\w+ = /.test(x))) return Object.fromEntries(l.map((x) => [x.match(/^\w+/)[0], value(x.replace(/^\w+ = /, ''))]));
    return l.map(value);
  }
  let m = t.match(/^(ModFlag|KeywordFlag)\.(\w+)$/);
  if (m) return (m[1] === 'ModFlag' ? F : K)[m[2]] ?? null;
  m = t.match(/^SkillType\.(\w+)$/);
  if (m) return dmg.c.T[m[1]] ?? t;
  if (/^(bit\.)?bor\(/.test(t)) return split(block(t, t.indexOf('('))).reduce((a, x) => a | value(x), 0);
  throw new Error('Unknown value: ' + t);
}
const TYPE = { BASE: 'B', INC: 'I', MORE: 'M', FLAG: 'F', OVERRIDE: 'O' };
// { mod("Name", "MORE", nil, ...), div = 60 } becomes the modifiers it stands for
function meaning(t) {
  const out = { mods: [] };
  for (const x of split(t.replace(/--.*$/gm, ''))) {
    let m = x.match(/^(value|div|mult|base) = (-?[\d.]+)$/);
    if (m) out[m[1]] = +m[2];
    if ((m = x.match(/^fakeHitAilment = "(\w+)"$/))) out.mods.push(['@fakeHitAilment', 'B', m[1]]);
    if ((m = x.match(/^skillFlag = "(gasCloudPoison|necroticPoison)"$/))) out.mods.push(['@' + m[1], 'B', 1]);
    m = x.match(/^(mod|flag|skill)\(/);
    if (!m) continue;
    const name = x.match(/\("(\w+)"/)?.[1];
    if (!WANT.test(name || '')) continue;
    const a = split(block(x, x.indexOf('('))).map(value);
    if (m[1] === 'skill') out.mods.push(['@' + (name === 'duration' ? 'duration' : name), 'B', a[1]]);
    else if (m[1] === 'flag') out.mods.push([name, 'F', 1, 0, 0, a.slice(1)]);
    else if (TYPE[a[1]]) out.mods.push([name, TYPE[a[1]], a[2], a[3] || 0, a[4] || 0, a.slice(5)]);
  }
  return out;
}
const entries = (t) => {
  const o = new Map();
  for (const m of t.matchAll(/\["([^"]+)"\] = \{/g)) o.set(m[1], t.slice(m.index + m[0].length - 1));
  return o;
};
const shared = entries(fs.readFileSync(path.join(dir, 'SkillStatMap.lua'), 'utf8'));
// Path of Building has no meaning for these yet, but their names say what they do
const OWN = {
  'active_skill_faster_burn_%_final': [['IgniteFaster', 'M', null]],
  'active_skill_damaging_ailment_effect_+%_final': [['AilmentMagnitude', 'M', null, 0, K.Bleed | K.Poison | K.Ignite]],
};
const known = new Map();
function look(id, local) {
  if (local.has(id)) return meaning(block(local.get(id), 0));
  if (OWN[id]) return { mods: OWN[id] };
  if (!known.has(id)) known.set(id, shared.has(id) ? meaning(block(shared.get(id), 0)) : null);
  return known.get(id);
}
const short = (m) => {
  const l = [...m];
  // The app keeps Rage with the things that are counted, not with your own stats
  if (l[5]) l[5] = l[5].map((g) => (g.type === 'PerStat' && g.stat === 'Rage' ? { type: 'Multiplier', var: 'Rage' } : g));
  if (l[5] && !l[5].length) l.length = 5;
  while (l.length > 3 && !l.at(-1)) l.pop();
  return l;
};
const same = (l) => l.every((v) => v === l[0]);

// What one part of a skill does over time
const unknown = new Map();
const worked = new Set();
function read(part, set) {
  const local = entries([...part.matchAll(/\bstatMap = \{/g)].map((m) => block(part, m.index + m[0].length - 1)).join('\n'));
  const list = (n) => {
    const m = set.match(new RegExp(`\\n\\t\\t\\t${n} = \\{`));
    return m ? block(set, m.index + m[0].length - 1) : '';
  };
  const stats = [...list('constantStats').matchAll(/\{ "([^"]+)", (-?[\d.]+) \}/g)].map((m) => [m[1], +m[2]]);
  const names = [...list('stats').matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const levels = [...list('levels').matchAll(/\[\d+\] = \{ (.*) \}/g)].slice(0, LEVELS).map((m) => {
    // Anything but a 1 here is a value that still has to be worked out from your level. Only Blood Ground has one, and ground is not counted
    const how = (m[1].match(/statInterpolation = \{ ([^}]*)\}/)?.[1] || '').split(', ');
    return split(m[1])
      .filter((x) => /^-?[\d.]+$/.test(x))
      .map((x, i) => (how[i] && +how[i] !== 1 ? (worked.add(part.match(/name = "([^"]+)"/)[1]), 0) : +x));
  });
  names.forEach((n, i) => stats.push([n, levels.length && levels[0][i] != null ? levels.map((l) => l[i] ?? 0) : 1]));
  const out = [];
  for (const [id, v] of stats) {
    const x = look(id, local);
    if (!x) {
      if (/(bleed|poison|ignite|burn|ailment)\w*(effect|chance|duration|faster|stacks)|damage_over_time/.test(id))
        unknown.set(id, [...(unknown.get(id) || []), part.match(/name = "([^"]+)"/)[1]]);
      continue;
    }
    for (const m of x.mods) {
      const f = (n) => Math.round((((x.value ?? n) * (x.mult ?? 1)) / (x.div ?? 1) + (x.base ?? 0)) * 1000) / 1000;
      const y = [...m];
      if (y[2] == null) y[2] = Array.isArray(v) ? (same(v) ? f(v[0]) : v.map(f)) : f(v);
      if (y[2] !== 0) out.push(short(y));
    }
  }
  const timed = out.some((m) => /^@(\w+Dot|poisonDurationIsSkillDuration|gasCloudPoison)$/.test(m[0]));
  // How long the skill lasts only matters when it does something over time
  return out.filter((m, i) => m[0] !== '@duration' || (timed && out.findIndex((z) => z[0] === '@duration') === i));
}

// Every skill in the files, by its name in the game
const found = new Map();
for (const name of ['act_dex', 'act_int', 'act_str', 'sup_dex', 'sup_int', 'sup_str', 'other'])
  for (const part of fs
    .readFileSync(path.join(dir, name + '.lua'), 'utf8')
    .split(/\nskills\["/)
    .slice(1)) {
    const n = part.match(/\n\tname = "([^"]+)"/)?.[1];
    const sets = [];
    const at = part.indexOf('\tstatSets = {');
    if (at < 0) continue;
    const all = block(part, at + 12);
    for (const m of all.matchAll(/\n\t\t\[\d+\] = \{/g)) sets.push('\n' + block(all, m.index + m[0].length - 1));
    if (!found.has(n)) found.set(n, []);
    found.get(n).push({ part, sets, labels: sets.map((s) => s.match(/label = "([^"]+)"/)?.[1]) });
  }

const skill = {};
const support = {};
const odd = [];
for (const g of gems) {
  const all = found.get(g.n) || [];
  if (g.s) {
    const l = all[0] ? all[0].sets.flatMap((s) => read(all[0].part, s)) : [];
    if (l.length) support[g.n] = l;
    continue;
  }
  const mine = dmg.g[g.n];
  if (!mine || !all.length) continue;
  // The version whose parts have the same names as in dmg.json
  const x = all.find((z) => z.labels.length === mine.s.length && z.labels.every((n, i) => n === mine.s[i].n));
  if (!x) {
    if (all.some((z) => z.sets.some((s) => read(z.part, s).length))) odd.push(g.n);
    continue;
  }
  const l = x.sets.map((s) => read(x.part, s));
  if (l.some((s) => s.length)) skill[g.n] = l;
}
// Parts that only work over time and always come with the first part, so its total counts them.
// Patches on the ground, runes and forms that need something else first are left out
const WITH = /^(Damage over Time|Gas Cloud|Poison Burst)$/;
const join = {};
for (const n in skill)
  skill[n].forEach((s, i) => {
    if (i && s.some((m) => /^@(\w+Dot|fakeHitAilment)$/.test(m[0])) && WITH.test(dmg.g[n].s[i].n)) (join[n] ??= []).push(i);
  });

// Lines on items and passives. dmg.json knows them, but they did nothing for hits
const ANY = K.Bleed | K.Poison | K.Ignite;
const foe = (v, neg) => [{ type: 'ActorCondition', actor: 'enemy', var: v, ...(neg ? { neg: true } : {}) }];
const crit = [{ type: 'Condition', var: 'CriticalStrike' }];
const N = '$0';
const L = '$-0';
const line = {
  '#% chance to Poison on Hit': [['PoisonChance', 'B', N]],
  '#% chance to Poison on Hit against Enemies that are not Poisoned': [['PoisonChance', 'B', N, 0, 0, foe('Poisoned', true)]],
  '#% chance to Poison on Hit with Attacks': [['PoisonChance', 'B', N, F.Attack]],
  '#% chance to Poison on Hit with Spell Damage': [['PoisonChance', 'B', N, F.Spell]],
  'Always Poison on Hit with this weapon': [['PoisonChance', 'B', 100, F.Attack, 0, [{ type: 'Condition', var: '{Hand}Attack' }]]],
  '#% chance to inflict Bleeding': [['BleedChance', 'B', N]],
  '#% chance to inflict Bleeding on Hit': [['BleedChance', 'B', N]],
  '#% increased chance to inflict Ailments': [['AilmentChance', 'I', N]],
  '#% increased chance to inflict Ailments against Enemies with Exposure': [['AilmentChance', 'I', N, 0, 0, foe('HasExposure')]],
  '#% increased chance to inflict Ailments against Rare or Unique Enemies': [['AilmentChance', 'I', N, 0, 0, foe('RareOrUnique')]],
  '#% increased chance to inflict Ailments with Projectiles': [['AilmentChance', 'I', N, F.Projectile]],
  'Attacks with One-Handed Weapons have #% increased Chance to inflict Ailments': [['AilmentChance', 'I', N, F.Attack | F.Weapon1H]],
  '#% increased Flammability Magnitude': [['EnemyIgniteChance', 'I', N]],
  '#% increased Ignite Magnitude': [['AilmentMagnitude', 'I', N, 0, K.Ignite]],
  '#% increased Magnitude of Ignite against Poisoned enemies': [['AilmentMagnitude', 'I', N, 0, K.Ignite, foe('Poisoned')]],
  '#% increased Magnitude of Ignite inflicted with this weapon': [['AilmentMagnitude', 'I', N, 0, K.Ignite, [{ type: 'Condition', var: '{Hand}Attack' }]]],
  '#% increased Magnitude of Ailments you inflict': [['AilmentMagnitude', 'I', N, 0, ANY]],
  '#% increased Magnitude of Ailments you inflict against Marked Enemies': [['AilmentMagnitude', 'I', N, 0, ANY, foe('Marked')]],
  '#% increased Magnitude of Damaging Ailments you inflict': [['AilmentMagnitude', 'I', N, 0, ANY]],
  '#% increased Magnitude of Damaging Ailments you inflict with Critical Hits': [['AilmentMagnitude', 'I', N, 0, ANY, crit]],
  '#% increased Magnitude of Bleeding you inflict': [['AilmentMagnitude', 'I', N, 0, K.Bleed]],
  '#% increased Magnitude of Bleeding you inflict with Critical Hits': [['AilmentMagnitude', 'I', N, 0, K.Bleed, crit]],
  '#% more Magnitude of Bleeding you inflict': [['AilmentMagnitude', 'M', N, 0, K.Bleed]],
  '#% increased Magnitude of Poison you inflict': [['AilmentMagnitude', 'I', N, 0, K.Poison]],
  '#% reduced Magnitude of Poison you inflict': [['AilmentMagnitude', 'I', L, 0, K.Poison]],
  '#% increased Magnitude of Poison you inflict on targets that are not Poisoned': [['AilmentMagnitude', 'I', N, 0, K.Poison, foe('Poisoned', true)]],
  '#% increased Bleeding Duration': [['EnemyBleedDuration', 'I', N]],
  'Base Bleeding Duration is # second': [['BleedDurationBase', 'O', N]],
  '#% increased Poison Duration': [['EnemyPoisonDuration', 'I', N]],
  '#% reduced Poison Duration': [['EnemyPoisonDuration', 'I', L]],
  '#% less Poison Duration': [['EnemyPoisonDuration', 'M', L]],
  '#% increased Duration of Poisons you inflict against Slowed Enemies': [['EnemyPoisonDuration', 'I', N, 0, 0, foe('Slowed')]],
  '#% increased Ignite Duration on Enemies': [['EnemyIgniteDuration', 'I', N]],
  '#% more Ignite duration': [['EnemyIgniteDuration', 'M', N]],
  '#% increased Duration of Damaging Ailments on Enemies': [['DamagingAilmentDuration', 'I', N]],
  '#% increased Duration of Elemental Ailments on Enemies': [['EnemyElementalAilmentDuration', 'I', N]],
  '#% increased Duration of Ignite, Shock and Chill on Enemies': [['EnemyElementalAilmentDuration', 'I', N]],
  '#% reduced Duration of Ignite, Shock and Chill on Enemies': [['EnemyElementalAilmentDuration', 'I', L]],
  '#% increased duration of Ailments against enemies with Exposure': [['EnemyAilmentDuration', 'I', N, 0, 0, foe('HasExposure')]],
  '#% increased duration of Ailments you inflict against Cursed enemies': [['EnemyAilmentDuration', 'I', N, 0, 0, foe('Cursed')]],
  '#% increased Skill Effect Duration': [['Duration', 'I', N]],
  '#% reduced Skill Effect Duration': [['Duration', 'I', L]],
  'Bleeding you inflict deals damage #% faster': [['BleedFaster', 'I', N]],
  'Poisons you inflict deal Damage #% faster': [['PoisonFaster', 'I', N]],
  'Ignites you inflict deal Damage #% faster': [['IgniteFaster', 'I', N]],
  'Ignites you inflict on Blinded targets deal Damage #% faster': [['IgniteFaster', 'I', N, 0, 0, foe('Blinded')]],
  'Damaging Ailments deal damage #% faster': [
    ['BleedFaster', 'I', N],
    ['PoisonFaster', 'I', N],
    ['IgniteFaster', 'I', N],
  ],
  'Targets can be affected by +# of your Poisons at the same time': [
    ['PoisonCanStack', 'F', 1],
    ['PoisonStacks', 'B', N],
  ],
  'Double the number of your Poisons that targets can be affected by at the same time': [
    ['PoisonCanStack', 'F', 1],
    ['PoisonStacks', 'M', 100],
  ],
  '+#% to Chaos Damage over Time Multiplier': [['ChaosDotMultiplier', 'B', N]],
  '+#% to Cold Damage over Time Multiplier': [['ColdDotMultiplier', 'B', N]],
  '+#% to Fire Damage over Time Multiplier': [['FireDotMultiplier', 'B', N]],
  '+#% to Physical Damage over Time Multiplier': [['PhysicalDotMultiplier', 'B', N]],
  'All Damage from Hits Contributes to Poison Magnitude': ['Lightning', 'Cold', 'Fire'].map((t) => [t + 'CanPoison', 'F', 1]),
  'Cold Damage also Contributes to Bleeding Magnitude': [['ColdCanBleed', 'F', 1]],
  'Fire Damage also Contributes to Bleeding Magnitude': [['FireCanBleed', 'F', 1]],
  'Elemental Damage also Contributes to Bleeding Magnitude': ['Lightning', 'Cold', 'Fire'].map((t) => [t + 'CanBleed', 'F', 1]),
  'Chaos Damage from Hits also Contributes to Flammability and Ignite Magnitudes': [['ChaosCanIgnite', 'F', 1]],
  'Chaos Damage from Fire Spells Contributes to Flammability and Ignite Magnitudes': [['ChaosCanIgnite', 'F', 1, F.Spell, K.Fire]],
  'Cold Damage from Hits also Contributes to Flammability and Ignite Magnitudes': [['ColdCanIgnite', 'F', 1]],
  'Cold Damage from Hits Contributes to Flammability and Ignite Magnitudes instead of Chill Magnitude or Freeze Buildup': [['ColdCanIgnite', 'F', 1]],
  'Elemental Damage from Hits Contributes to Flammability, Ignite, and Chill Magnitudes, Freeze Buildup, and Shock Chance': [
    ['ColdCanIgnite', 'F', 1],
    ['LightningCanIgnite', 'F', 1],
  ],
  'Fire Damage from Hits Contributes to Shock Chance instead of Flammability and Ignite Magnitudes': [['FireCannotIgnite', 'F', 1]],
  'Cannot inflict Elemental Ailments': [['CannotIgnite', 'F', 1]],
  'Bleeding you inflict deals Fire Damage instead of Physical Damage': [['BleedToFire', 'F', 1]],
  'Ignite you inflict deals Chaos Damage instead of Fire Damage': [['IgniteToChaos', 'F', 1]],
  'Ignite inflicted with Fire Spells deals Chaos Damage instead of Fire Damage': [['IgniteToChaos', 'F', 1, F.Spell]],
};
for (const k in line) if (dmg.l[k] !== 0) throw new Error(`dmg.json ${k in dmg.l ? 'gives this line a meaning already' : 'does not know this line'}: ${k}`);

const threshold = fs
  .readFileSync(path.join(dir, 'Misc.lua'), 'utf8')
  .match(/monsterAilmentThresholdTable = \{([^}]*)\}/)[1]
  .split(',')
  .map(Number)
  .filter(Boolean);
if (threshold.length < 100) throw new Error('The list of ailment thresholds is too short.');

const out = { source: { repo: 'PathOfBuildingCommunity/PathOfBuilding-PoE2', commit: sha }, threshold, skill, support, join, line };
fs.writeFileSync(path.join(data, 'dots.json'), JSON.stringify(out));
console.log(
  `${Object.keys(skill).length} skills, ${Object.keys(support).length} supports, ${Object.keys(line).length} lines, ${Math.round(JSON.stringify(out).length / 1024)} KB`,
);
console.log(
  'Counted together with the first part:',
  Object.entries(join)
    .map(([n, l]) => `${n} (${l.map((i) => dmg.g[n].s[i].n).join(', ')})`)
    .join('; '),
);
if (odd.length) console.log('Parts do not match dmg.json:', odd.join(', '));
if (worked.size) console.log('Left out, because the value depends on your level:', [...worked].join(', '));
console.log('Not understood:');
for (const [id, l] of unknown) console.log(' ', id, '|', [...new Set(l)].join(', '));

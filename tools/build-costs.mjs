// Builds data/costs.json, what skills cost to use, from Path of Building's Lua data files.
//   node tools/build-costs.mjs <folder with the .lua files> <commit sha>
// The files needed are listed in docs/DATA.md. Nothing here runs Lua: the lines are read as text.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [dir, sha = 'unknown'] = process.argv.slice(2);
if (!dir) throw new Error('Give the folder that holds the Lua files.');
const data = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const { gems } = JSON.parse(fs.readFileSync(path.join(data, 'gems.json'), 'utf8'));
const LEVELS = 30; // the highest gem level the app counts with

// Every skill in the files, by its name in the game
const found = new Map();
for (const name of ['act_dex', 'act_int', 'act_str', 'sup_dex', 'sup_int', 'sup_str', 'other'])
  for (const part of fs
    .readFileSync(path.join(dir, name + '.lua'), 'utf8')
    .split(/\nskills\["/)
    .slice(1)) {
    const n = part.match(/\n\tname = "([^"]+)"/)?.[1];
    if (!found.has(n)) found.set(n, []);
    found.get(n).push({
      part,
      types: new Set([...(part.match(/\n\tskillTypes = \{(.*)\}/)?.[1] || '').matchAll(/SkillType\.(\w+)/g)].map((m) => m[1])),
      hidden: /\n\thidden = true/.test(part),
      levels: [...part.matchAll(/\n\t\t\[\d+\] = \{(.*levelRequirement.*)\}/g)].slice(0, LEVELS).map((m) => m[1]),
    });
  }
// "Mana = 5, ManaPerMinute = 60," for each level, as lists by kind
function costs(x) {
  const out = {};
  x.levels.forEach((l, i) => {
    for (const m of (l.match(/\bcost = \{([^}]*)\}/)?.[1] || '').matchAll(/(\w+) = ([\d.]+)/g)) (out[m[1]] ??= Array(x.levels.length).fill(0))[i] = +m[2];
  });
  return out;
}
const stat = (part, id) => +(part.split(`{ "${id}", `)[1]?.match(/^-?[\d.]+/)?.[0] || 0);

// What the app has to know about a skill: a letter for each kind
const KINDS = {
  A: 'Attack',
  S: 'Spell',
  C: 'Channel',
  U: 'AppliesCurse',
  M: 'Mark',
  T: 'SummonsTotem', // paid for each totem
  R: 'CrossbowSkill', // paid when the crossbow is loaded again
  G: 'Triggered', // used by itself
};
const NAMES = { Mana: 'm', ManaPerMinute: 's', ManaPercent: 'mp', ManaPercentPerMinute: 'sp' };
const skill = {};
const support = {};
for (const g of gems) {
  const all = found.get(g.n) || [];
  if (g.s) {
    const x = all[0];
    if (!x) continue;
    const o = {
      m: +(x.levels[0]?.match(/manaMultiplier = (-?[\d.]+)/)?.[1] || 0), // more or less cost, from the support itself
      f: stat(x.part, 'support_inspiration_cost_+%_final'), // less cost
      e: stat(x.part, 'base_mana_cost_efficiency_+%'),
      l: stat(x.part, 'base_skill_cost_life_instead_of_mana_%'), // paid with life
      r: stat(x.part, 'support_clarity_mana_regeneration_rate_+%'), // more mana back while the supported skill is on
    };
    for (const k in o) if (!o[k]) delete o[k];
    if (Object.keys(o).length) support[g.n] = o;
    continue;
  }
  // Some names belong to more than one version. The one the player uses comes first
  const x = all.filter((z) => Object.keys(costs(z)).length).sort((p, q) => p.types.has('Triggered') - q.types.has('Triggered') || p.hidden - q.hidden)[0];
  if (!x) continue;
  const c = costs(x);
  const o = {
    k: Object.keys(KINDS)
      .filter((k) => x.types.has(KINDS[k]))
      .join(''),
  };
  for (const k in c) {
    if (!c[k].some(Boolean)) continue;
    if (NAMES[k]) o[NAMES[k]] = c[k].every((v) => v === c[k][0]) ? c[k][0] : c[k];
    else o.x = k.replace(/Per(cent|Minute)/g, ''); // paid with something else, for example Life
    if (/PerMinute/.test(k)) o.h = 1; // it goes on costing while you hold it
  }
  if (/"attack_speed_modifiers_apply_to_over_time_cost"|"cast_speed_modifiers_apply_to_over_time_cost"/.test(x.part)) o.v = 1; // being faster costs more
  skill[g.n] = o;
}
// Archmage adds a share of your mana to the cost of other spells, in hundredths of a percent
const archmage = [...found.get('Archmage')[0].part.matchAll(/\n\t\t\t\t\[\d+\] = \{ (\d+), statInterpolation/g)].slice(0, LEVELS).map((m) => +m[1] / 100);

const out = { source: { repo: 'PathOfBuildingCommunity/PathOfBuilding-PoE2', commit: sha }, back: 4, archmage, skill, support };
fs.writeFileSync(path.join(data, 'costs.json'), JSON.stringify(out));
console.log(`${Object.keys(skill).length} skills, ${Object.keys(support).length} supports, ${Math.round(JSON.stringify(out).length / 1024)} KB`);

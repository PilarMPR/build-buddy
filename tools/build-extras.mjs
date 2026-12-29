// Builds data/extras.json from Path of Building's Lua data files.
//   node tools/build-extras.mjs <folder with the .lua files> <commit sha>
// The files needed are listed in docs/DATA.md. Nothing here runs Lua: only plain table literals are read.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [dir, sha = 'unknown'] = process.argv.slice(2);
if (!dir) throw new Error('Give the folder that holds the Lua files.');
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'extras.json');
const text = (name) => fs.readFileSync(path.join(dir, name + '.lua'), 'utf8');

// ---- a reader for Lua table literals ----
function reader(src) {
  let i = 0;
  const skip = () => {
    for (;;) {
      while (/\s/.test(src[i] || '')) i++;
      if (src.startsWith('--', i)) while (i < src.length && src[i] !== '\n') i++;
      else return;
    }
  };
  const fail = (what) => {
    throw new Error(`Expected ${what} at ${i}: ${src.slice(i, i + 60)}`);
  };
  function string() {
    const q = src[i++];
    let s = '';
    while (src[i] !== q) {
      if (i >= src.length) fail('the end of a string');
      if (src[i] === '\\') {
        i++;
        s += { n: '\n', t: '\t' }[src[i]] ?? src[i];
      } else s += src[i];
      i++;
    }
    i++;
    return s;
  }
  // Calls such as mod("Armour", "BASE", 5) and flag expressions are skipped: they are engine code, not data
  function call() {
    let depth = 0;
    do {
      if (src[i] === '"' || src[i] === "'") {
        string();
        continue;
      }
      if (src[i] === '(') depth++;
      if (src[i] === ')') depth--;
      i++;
    } while (depth && i < src.length);
    return null;
  }
  function value() {
    skip();
    const c = src[i];
    if (c === '{') return table();
    if (c === '"' || c === "'") return string();
    const n = /^-?(?:0x[\da-f]+|\d*\.?\d+(?:e[+-]?\d+)?)/i.exec(src.slice(i, i + 40));
    if (n) {
      i += n[0].length;
      return Number(n[0]);
    }
    const w = /^[A-Za-z_][\w.]*/.exec(src.slice(i, i + 80));
    if (!w) fail('a value');
    i += w[0].length;
    if (w[0] === 'true') return true;
    if (w[0] === 'false') return false;
    skip();
    return src[i] === '(' ? call() : null;
  }
  function table() {
    i++;
    const t = { list: [] };
    for (;;) {
      skip();
      if (src[i] === '}') {
        i++;
        return t;
      }
      let key = null;
      if (src[i] === '[') {
        i++;
        key = value();
        skip();
        if (src[i++] !== ']') fail(']');
        skip();
        if (src[i++] !== '=') fail('=');
      } else {
        const m = /^([A-Za-z_]\w*)\s*=(?!=)/.exec(src.slice(i, i + 80));
        if (m) {
          key = m[1];
          i += m[0].length;
        }
      }
      const v = value();
      if (key === null) t.list.push(v);
      else t[key] = v;
      skip();
      if (src[i] === ',' || src[i] === ';') i++;
    }
  }
  return {
    at(n) {
      i = n;
      return value();
    },
  };
}
const returned = (name) => {
  const s = text(name);
  const { list, ...rest } = reader(s).at(s.search(/^return\s*\{/m) + 6);
  return rest;
};
const assigned = (name, variable) => {
  const s = text(name);
  const r = reader(s);
  const o = {};
  for (const m of s.matchAll(new RegExp(`^${variable}\\["([^"]+)"\\]\\s*=\\s*`, 'gm'))) o[m[1]] = r.at(m.index + m[0].length);
  return o;
};
const numbers = (name, variable) => {
  const s = text(name);
  const m = new RegExp(`${variable}\\s*=\\s*`).exec(s);
  return reader(s).at(m.index + m[0].length).list;
};
// Game markup such as [Physical|physical damage] becomes the words a player sees
const plain = (l) =>
  String(l)
    .replace(/\[([^\]|]+)\|([^\]]+)\]/g, '$2')
    .replace(/\[([^\]]+)\]/g, '$1')
    .replace(/\n/g, ' / ');
const lines = (m) =>
  m.list
    .filter((x) => typeof x === 'string')
    .map(plain)
    .join(' / ');

// ---- item modifiers ----
const pools = ['ModItem', 'ModItemExclusive', 'ModCorrupted', 'ModJewel', 'ModFlask', 'ModCharm'].map(returned);
const find = (id) => pools.find((p) => p[id])?.[id];
const missing = new Set();
const lineOf = (id) => {
  const m = find(id);
  if (!m) missing.add(id);
  return m ? lines(m) : null;
};
// The shape items.json uses: p prefix, w where it fits (a leading - means it does not), g group, t [level, text] tiers
function groups(name) {
  const by = new Map();
  for (const m of Object.values(returned(name))) {
    const w = m.weightKey.list.map((k, i) => (m.weightVal.list[i] ? '' : '-') + k);
    const key = [m.type, m.group, w].join('|');
    if (!w.some((x) => x[0] !== '-')) continue;
    if (!by.has(key)) by.set(key, { p: m.type === 'Prefix' ? 1 : 0, w, g: m.group, t: [] });
    const t = by.get(key).t;
    const l = lines(m);
    if (!t.some((x) => x[1] === l)) t.push([m.level, l]);
  }
  return [...by.values()].map((m) => ({ ...m, t: m.t.sort((a, b) => a[0] - b[0]) }));
}

// ---- crafting ----
const SLOT = { TowerShield: 'Tower Shield', CrestShield: 'Crest Shield', Warstaff: 'Quarterstaff' };
// Classes in the files that have no items in the game yet
const NOT_YET = ['One Hand Axe', 'Two Hand Axe', 'Flail', 'TrapTool'];
const slotName = (s) => SLOT[s] || s;
function byText(pairs) {
  const m = new Map();
  for (const [where, l] of pairs) if (l) m.set(l, [...(m.get(l) || []), where]);
  return [...m].map(([l, w]) => [w.join(', '), l]);
}
const essences = Object.values(returned('Essence'))
  .map(({ name, tierLevel, mods }) => {
    const { list, ...m } = mods;
    return {
      n: name,
      l: tierLevel,
      m: byText(
        Object.entries(m)
          .filter(([s]) => !NOT_YET.includes(s))
          .map(([s, id]) => [slotName(s), lineOf(id)]),
      ),
    };
  })
  .filter((e) => e.m.length);
const emotions = Object.values(returned('LiquidEmotions')).map(({ name, tierLevel, radiusJewel, mods }) => {
  const { list, ...m } = mods;
  const pairs = Object.entries(m).flatMap(([jewel, v]) =>
    ['Prefix', 'Suffix'].filter((k) => v[k]).map((k) => [`${radiusJewel ? 'Time-Lost ' : ''}${jewel}, ${k.toLowerCase()}`, lineOf(v[k])]),
  );
  return { n: name, l: tierLevel, m: byText(pairs) };
});

// ---- monsters, minions and areas ----
const creature = (m) => ({
  n: m.name,
  k: m.monsterCategory || 'Minion',
  life: m.life,
  dmg: m.damage,
  sp: m.damageSpread,
  at: m.attackTime,
  crit: m.critChance,
  mv: m.baseMovementSpeed,
  r: [m.fireResist, m.coldResist, m.lightningResist, m.chaosResist],
  ar: m.armour ?? 1,
  ev: m.evasion ?? 1,
  es: m.energyShield ?? 0,
});
function merge(list) {
  const by = new Map();
  for (const m of list) {
    const c = creature(m);
    const key = JSON.stringify(c);
    const old = by.get(key) || { ...c, w: [] };
    for (const w of m.spawnLocation?.list || []) if (!old.w.includes(w)) old.w.push(w);
    by.set(key, old);
  }
  return [...by.values()].sort((a, b) => a.n.localeCompare(b.n));
}
const hidden = /\bDNT\b|UNUSED|\[|^\s*$/i;
const monsters = merge(Object.values(assigned('Spectres', 'minions')).filter((m) => !hidden.test(m.name)));
const minions = merge(Object.values(assigned('Minions', 'minions')).filter((m) => !hidden.test(m.name)));
const seen = new Set();
const areas = Object.values(assigned('WorldAreas', 'worldAreas'))
  .filter((a) => !a.isHideout && !hidden.test(a.baseName) && !/^Character Select|Hideout|^Current Town/.test(a.baseName))
  .map((a) => ({
    n: a.baseName,
    a: a.act,
    l: a.level,
    map: a.isMap ? 1 : 0,
    d: a.description && !hidden.test(a.description) ? plain(a.description) : '',
    m: a.monsterVarieties?.list || [],
    b: a.bossVarieties?.list || [],
  }))
  .filter((a) => a.m.length || a.b.length || a.d)
  .filter((a) => {
    const k = JSON.stringify(a);
    return !seen.has(k) && seen.add(k);
  });

const data = {
  source: { repo: 'PathOfBuildingCommunity/PathOfBuilding-PoE2', commit: sha },
  corrupted: groups('ModCorrupted'),
  flask: groups('ModFlask'),
  charm: groups('ModCharm'),
  essences,
  emotions,
  monsters,
  minions,
  areas,
  // What an ordinary monster has at each level from 1 to 100
  table: {
    life: numbers('Misc', 'data\\.monsterLifeTable'),
    allyLife: numbers('Misc', 'data\\.monsterAllyLifeTable'),
    dmg: numbers('Misc', 'data\\.monsterDamageTable'),
    allyDmg: numbers('Misc', 'data\\.monsterAllyDamageTable'),
    ar: numbers('Misc', 'data\\.monsterArmourTable'),
    ev: numbers('Misc', 'data\\.monsterEvasionTable'),
  },
};
fs.writeFileSync(out, JSON.stringify(data));
for (const [k, v] of Object.entries(data)) console.log(k, Array.isArray(v) ? v.length : Object.keys(v).join(' '));
console.log('bytes', fs.statSync(out).size, 'missing modifier ids', [...missing].slice(0, 12), missing.size);

// Game rules: what fits together and how the numbers add up. No page code in here.
import { Story } from './story.js';

export const Rules = (() => {
  const rewards = Story.rewards;
  const CLASSES = {
    Duelist: ['Master at Arms', 'Knight'],
    Warrior: ['Titan', 'Warbringer', 'Smith of Kitava'],
    Mercenary: ['Tactician', 'Witchhunter', 'Gemling Legionnaire'],
    Ranger: ['Deadeye', 'Pathfinder'],
    Huntress: ['Amazon', 'Spirit Walker', 'Ritualist'],
    Monk: ['Martial Artist', 'Invoker', 'Acolyte of Chayula'],
    Shadow: ['Assassin', 'Infiltrator'],
    Sorceress: ['Stormweaver', 'Chronomancer', 'Disciple of Varashta'],
    Witch: ['Infernalist', 'Blood Mage', 'Lich', 'Abyssal Lich'],
    Druid: ['Oracle', 'Shaman'],
  };
  const BASE = {
    Ranger: [7, 15, 7],
    Huntress: [7, 15, 7],
    Warrior: [15, 7, 7],
    Duelist: [11, 11, 7],
    Mercenary: [11, 11, 7],
    Druid: [11, 7, 11],
    Witch: [7, 7, 15],
    Sorceress: [7, 7, 15],
    Shadow: [7, 11, 11],
    Monk: [7, 11, 11],
  };
  const REQ = [0, 3, 6, 10, 14, 18, 22, 26, 31, 36, 41, 46, 52, 58, 64, 66, 72, 78, 84, 90]; // character level for each gem level
  const ONE = ['One Hand Sword', 'One Hand Mace', 'Dagger', 'Spear', 'Wand', 'Sceptre'],
    TWO = ['Two Hand Sword', 'Two Hand Mace', 'Quarterstaff', 'Bow', 'Crossbow', 'Talisman', 'Staff'],
    SHIELD = ['Tower Shield', 'Crest Shield', 'Targe', 'Buckler'];
  const MAIN = [...ONE, ...TWO],
    OFF = [...SHIELD, 'Focus', 'Quiver', 'One Hand Sword', 'One Hand Mace', 'Dagger', 'Wand', 'Sceptre', 'Two Hand Sword', 'Two Hand Mace'];
  const SLOTS = [
    ['w1m', 'Weapon set 1, main hand', MAIN],
    ['w1o', 'Weapon set 1, other hand', OFF],
    ['w2m', 'Weapon set 2, main hand', MAIN],
    ['w2o', 'Weapon set 2, other hand', OFF],
    ['w3m', 'Weapon set 3, main hand', MAIN],
    ['w3o', 'Weapon set 3, other hand', OFF],
    ['helmet', 'Helmet', ['Helmet']],
    ['body', 'Body armour', ['Body Armour']],
    ['gloves', 'Gloves', ['Gloves']],
    ['boots', 'Boots', ['Boots']],
    ['amulet', 'Amulet', ['Amulet']],
    ['ring1', 'Ring 1', ['Ring']],
    ['ring2', 'Ring 2', ['Ring']],
    ['belt', 'Belt', ['Belt']],
    ['flask1', 'Flask 1', ['Flask']],
    ['flask2', 'Flask 2', ['Flask']],
    ['charm1', 'Charm 1', ['Charm']],
    ['charm2', 'Charm 2', ['Charm']],
    ['charm3', 'Charm 3', ['Charm']],
    ['jewel1', 'Jewel 1', ['Jewel']],
    ['jewel2', 'Jewel 2', ['Jewel']],
    ['jewel3', 'Jewel 3', ['Jewel']],
    ['jewel4', 'Jewel 4', ['Jewel']],
    ['jewel5', 'Jewel 5', ['Jewel']],
    ['jewel6', 'Jewel 6', ['Jewel']],
    ['jewel7', 'Jewel 7', ['Jewel']],
    ['jewel8', 'Jewel 8', ['Jewel']],
  ].map(([id, name, types]) => ({ id, name, types }));
  const G = {
    gem: new Map(),
    gems: [],
    ops: {},
    node: new Map(),
    near: new Map(),
    edges: [],
    start: {},
    base: new Map(),
    bases: [],
    uni: new Map(),
    uniques: [],
    mods: [],
    runes: [],
    rune: new Map(),
  };
  function load(g, t, i) {
    G.ops = g.ops;
    G.gems = g.gems;
    G.gem = new Map(g.gems.map((x) => [x.n, x]));
    const parry = G.gem.get('Parry');
    if (parry) parry.w = 'Buckler, Targe, Off-hand Sword'; // a one-hand sword in the other hand also gives Parry
    for (const n of t.nodes) {
      G.node.set(n.i, n);
      G.near.set(n.i, []);
    }
    const seen = new Set();
    for (const e of t.edges) {
      const k = Math.min(e[0], e[1]) + '-' + Math.max(e[0], e[1]);
      if (seen.has(k)) continue;
      seen.add(k);
      G.near.get(e[0]).push(e[1]);
      G.near.get(e[1]).push(e[0]);
      G.edges.push(e);
    }
    for (const n of t.nodes) for (const c of n.c || []) G.start[c] = n.i;
    for (const n of t.nodes) if (n.t === 'asc') G.start[n.a] = n.i;
    G.radii = t.radii;
    G.bases = i.bases;
    G.base = new Map(i.bases.map((b) => [b.t + '|' + b.n, b]));
    G.uniques = i.uniques;
    for (const u of G.uniques)
      u.m = u.m.filter((l) => {
        const m = typeof l === 'string' && l.match(/^Requires Level (\d+)/);
        if (m) u.l = Math.max(u.l || 0, +m[1]);
        return !m;
      });
    G.uni = new Map(i.uniques.map((u) => [u.n + '|' + u.b, u]));
    G.mods = i.mods;
    G.runes = i.runes;
  }

  // Gems
  const expr = (e, t) => {
    const s = [];
    for (const x of e) {
      const op = G.ops[x];
      if (op === 'OR') {
        const b = s.pop();
        s.push(s.pop() || b);
      } else if (op === 'AND') {
        const b = s.pop();
        s.push(s.pop() && b);
      } else if (op === 'NOT') s.push(!s.pop());
      else s.push(t.has(x));
    }
    return s.some(Boolean);
  };
  const works = (sup, skill) =>
    !sup?.s ||
    !skill?.ty ||
    skill.ty.some((t) => {
      const own = new Set(t),
        all = sup.im ? own : new Set([...t, ...(skill.mt || [])]);
      return !(sup.ex.length && expr(sup.ex, own)) && (!sup.rq.length || expr(sup.rq, all));
    });
  const SWORD = ['One Hand Sword', 'Two Hand Sword'],
    mart = (x) => MAIN.includes(x) && !['Wand', 'Sceptre', 'Staff'].includes(x),
    melee = (x) => mart(x) && x !== 'Bow' && x !== 'Crossbow';
  function fits(req, { m, o }) {
    if (!req) return true;
    const parry = o === 'Buckler' || o === 'Targe',
      arm = o === 'Tower Shield' || o === 'Crest Shield';
    return req.split(', ').some(
      (r) =>
        ({
          'Dual Swords': SWORD.includes(m) && SWORD.includes(o),
          'Dual Daggers': m === 'Dagger' && o === 'Dagger',
          'Armoured Shield': arm,
          'Any Shield': arm || parry,
          Buckler: o === 'Buckler',
          Targe: o === 'Targe',
          'Dagger & Parrying Shield': m === 'Dagger' && parry,
          'Any Martial Weapon': mart(m),
          'Any non-Talisman Martial Weapon': mart(m) && m !== 'Talisman',
          'Any Melee Martial Weapon': melee(m),
          'Any non-Talisman Melee Martial Weapon': melee(m) && m !== 'Talisman',
          'Any Melee Martial Weapon or Unarmed': melee(m) || !m,
          Unarmed: !m,
          'Off-hand Sword': o === 'One Hand Sword',
        })[r] ?? (MAIN.includes(r) ? m === r || o === r : true),
    );
  }
  const ATTR = { s: 'Strength', d: 'Dexterity', i: 'Intelligence' };
  const gemAttr = (l, m) => {
    if (!m) return 0;
    const r = Math.round((5 + (REQ[Math.min(l, 20) - 1] - 3) * 1.7) * (m / 100) ** 0.9) + 4;
    return r < 8 ? 0 : r;
  };
  const bestLevel = (n, lvl) => Math.max(G.gem.get(n)?.t || 1, REQ.filter((r) => r <= lvl).length);
  function spiritOf(s) {
    const g = G.gem.get(s.n);
    if (!g?.sp) return 0;
    const base = Array.isArray(g.sp) ? g.sp[Math.min(s.l, 20) - 1] * s.q : g.sp;
    let k = 1,
      add = 0;
    for (const n of s.sup) {
      const u = G.gem.get(n);
      if (u?.rm) k *= 1 + u.rm / 100;
      if (u?.sp) add += u.sp;
    }
    return Math.round(base * k) + add;
  }

  // Passive tree
  // A new character has no subclass yet. Then its class is what the screens show
  const who = (b) => b.sub || b.cls;
  const ascOf = (b) => (b.sub === 'Abyssal Lich' ? 'Lich' : b.sub);
  const nodeText = (b, n) => {
    const w = n.sw?.[b.sub] || n.sw?.[b.cls];
    let name = w ? w[0] : n.n,
      s = w ? w[1] : n.s || [];
    if (n.o) {
      const k = b.opt[n.i];
      if (n.o[k]) {
        if (n.t !== 'attr') name += ': ' + n.o[k][0];
        else name = n.o[k][0];
        s = n.o[k][1];
      }
    }
    return { name, s };
  };
  const visible = (b, n) =>
    n.t !== 'start' &&
    n.t !== 'asc' &&
    G.near.get(n.i).length > 0 &&
    (!n.un || n.un.every((x) => b.tree.includes(x))) &&
    (!n.a || n.a === ascOf(b)) &&
    (!n.u || n.u === b.sub) &&
    (!n.v || (b.tree.includes(n.v[0]) && G.node.get(n.v[0]).o?.[b.opt[n.v[0]]]?.[2] === n.v[1]));
  // Pathfinder can open a second starting area on the main tree
  const rootsOf = (b, asc) =>
    asc
      ? [G.start[ascOf(b)]].filter(Boolean)
      : [
          G.start[b.cls],
          ...b.tree
            .map((x) => G.node.get(x)?.n.match(/^Path of the (\w+)$/)?.[1])
            .filter(Boolean)
            .map((c) => G.start[c]),
        ];
  const startOf = (b, n) => (n.a ? G.start[n.a] : G.start[b.cls]);
  function path(b, id) {
    const n = G.node.get(id);
    if (!n || !visible(b, n) || n.t === 'start') return null;
    const own = new Set(b.tree);
    if (own.has(id)) return [];
    const roots = rootsOf(b, !!n.a),
      from = new Map(roots.map((r) => [r, 0]));
    let q = [...roots];
    for (const x of own)
      if (!!G.node.get(x)?.a === !!n.a) {
        from.set(x, 0);
        q.push(x);
      }
    while (q.length) {
      const nx = [];
      for (const x of q)
        for (const y of G.near.get(x)) {
          if (from.has(y)) continue;
          const m = G.node.get(y);
          if (!!m.a !== !!n.a || !visible(b, m)) continue;
          from.set(y, x);
          if (y === id) {
            const p = [];
            for (let z = y; z && !own.has(z) && !roots.includes(z); z = from.get(z)) p.unshift(z);
            return p;
          }
          nx.push(y);
        }
      q = nx;
    }
    return null;
  }
  function prune(b) {
    const own = new Set(b.tree),
      ok = new Set(),
      q = [...rootsOf(b, true), ...rootsOf(b, false)].filter(Boolean);
    while (q.length)
      for (const y of G.near.get(q.pop()) || [])
        if (own.has(y) && !ok.has(y) && visible(b, G.node.get(y))) {
          ok.add(y);
          q.push(y);
        }
    const n0 = b.tree.length;
    b.tree = b.tree.filter((x) => ok.has(x));
    if (b.tree.length < n0) return prune(b);
    for (const k in b.opt) if (!ok.has(+k)) delete b.opt[k];
  }
  function take(b, id, attr = 0) {
    const p = path(b, id);
    if (!p) return 0;
    for (const x of p) {
      const n = G.node.get(x);
      if (n.free) {
        const mc = G.near.get(x).find((y) => G.node.get(y).mc);
        if (mc) b.tree = b.tree.filter((y) => y === mc || !(G.near.get(mc).includes(y) && G.node.get(y).free));
      }
      b.tree.push(x);
      if (n.t === 'attr') b.opt[x] = attr;
    }
    return p.length;
  }
  function drop(b, id) {
    b.tree = b.tree.filter((x) => x !== id);
    prune(b);
  }
  const cost = (b, ids) => ids.reduce((t, x) => t + (G.node.get(x)?.free ? 0 : 1), 0);
  const has = (b, name) => b.tree.some((x) => G.node.get(x)?.n === name);

  // Items
  const okMod = (m, base) => {
    if (!!m.j !== (base.t === 'Jewel')) return false;
    for (const w of m.w) {
      const no = w[0] === '-';
      if (base.g.includes(no ? w.slice(1) : w)) return !no;
    }
    return false;
  };
  const isMartial = (t) => mart(t);
  const okRune = (r, t) => {
    const l = t.toLowerCase();
    return (
      r.s === l ||
      (r.s === 'weapon' && isMartial(t)) ||
      (r.s === 'caster' && (t === 'Wand' || t === 'Staff')) ||
      (r.s === 'sword' && SWORD.includes(t)) ||
      (r.s === 'shield' && SHIELD.includes(t)) ||
      (r.s === 'armour' && ['Helmet', 'Body Armour', 'Gloves', 'Boots', 'Focus', ...SHIELD].includes(t))
    );
  };
  // Lines the item's own numbers already include, such as armour on a helmet or damage on a sword
  const WEAR = /Helmet|Body Armour|Gloves|Boots|Shield|Targe|Buckler|Focus/;
  const LOCAL =
    /^(Adds .* Damage$|.*% (increased|reduced) (Physical Damage|Attack Speed|Critical Hit Chance)$|\+.*% to Critical Hit Chance$|.*Accuracy Rating$)/i;
  const LOCA = /(increased|reduced) (Armour|Evasion|Energy Shield|Block)|^\+\d+ to (Armour|Evasion Rating|maximum Energy Shield)( |$)/i;
  const local = (line, base) => (base.w ? LOCAL.test(line) && !/to Attacks/i.test(line) : WEAR.test(base.t) && LOCA.test(line));

  // One more of those lines in finished armour or damage numbers. "old" holds the lines that are already in them.
  // With sign -1 the line is taken out again
  const PCT = /^([\d.]+)% increased (.+)$/i;
  function grow(it, l, old, sign = 1) {
    const p = l.match(PCT);
    const v = p ? +p[1] : 0;
    const had = (re) => old.reduce((t, o) => t + (re.test(o) ? +(o.match(PCT)?.[1] || 0) : 0), 0);
    const more = (re) => ((100 + had(re) + v) / (100 + had(re))) ** sign;
    const quality = 1 + (it.y || 0) / 100;
    if (it.w) {
      const w = [...it.w];
      const dmg = l.match(/^Adds ([\d.]+) to ([\d.]+) (\w+) Damage$/i);
      if (dmg) {
        const phys = /physical/i.test(dmg[3]);
        const k = phys ? (1 + had(/Physical Damage$/i) / 100) * quality : 1;
        w[phys ? 0 : 2] += sign * dmg[1] * k;
        w[phys ? 1 : 3] += sign * dmg[2] * k;
      } else if (/increased Physical Damage$/i.test(l)) for (const i of [0, 1]) w[i] *= more(/Physical Damage$/i);
      else if (/increased Attack Speed$/i.test(l)) w[4] *= more(/Attack Speed$/i);
      else if (/increased Critical Hit Chance$/i.test(l)) w[5] *= more(/Critical Hit Chance$/i);
      else if (/to Critical Hit Chance$/i.test(l)) w[5] += sign * (parseFloat(l.replace('+', '')) || 0);
      return worked({ ...it, w: w.map((n) => Math.max(0, n)) });
    }
    if (!it.a) return it;
    const a = [...it.a];
    ['Armour', 'Evasion', 'Energy Shield'].forEach((n, i) => {
      const mine = new RegExp(`increased .*${n}`, 'i');
      if (!new RegExp(n, 'i').test(l) || (p && !a[i])) return;
      a[i] = Math.round(p ? a[i] * more(mine) : a[i] + sign * parseFloat(l.replace('+', '')) * (1 + had(mine) / 100) * quality);
      a[i] = Math.max(0, a[i]);
    });
    if (/Block/i.test(l) && p) a[3] = Math.round(a[3] * more(/Block/i));
    return { ...it, a };
  }
  const worked = (it) => ({ ...it, d: ((it.w[0] + it.w[1]) / 2 + (it.w[2] + it.w[3]) / 2) * it.w[4] });
  // The same item with another quality. Finished numbers already have the old one in them
  function quality(it, y) {
    const k = (100 + y) / (100 + (it.y || 0));
    const next = { ...it, y };
    if (it.k === 'u' || !it.t) return next;
    if (it.w) return worked({ ...next, w: it.w.map((n, i) => (i < 2 ? n * k : n)) });
    if (it.d) next.d = it.d * k;
    if (it.a) next.a = it.a.map((n, i) => (i < 3 ? Math.round(n * k) : n));
    return next;
  }
  // Runes that were put in here are not in the finished numbers yet
  function withRunes(it, base) {
    const lines = (it.r || []).length
      ? runeLines(it, base.t)
          .map(mid)
          .filter((l) => local(l, base))
      : [];
    if (!lines.length) return it;
    let x = it;
    const W = base.w;
    // Only the damage per second is known, so the rest is a guess from the item type
    if (W?.[1] && !it.w && it.d) {
      const k = it.d / W[3] / ((W[0] + W[1]) / 2);
      x = { ...it, w: [W[0] * k, W[1] * k, 0, 0, W[3], W[2]] };
    }
    const old = (it.h || []).map((m) => mid(m.x));
    for (const l of lines) {
      x = grow(x, l, old);
      old.push(l);
    }
    return x;
  }
  function item(it) {
    if (!it) return null;
    if (it.k === 'u') {
      const u = G.uni.get(it.n);
      if (!u) return null;
      const base = G.base.get(u.t + '|' + u.b);
      const an = G.node.get(it.an)?.s || [],
        lines = u.m.filter((l) => !Array.isArray(l) || l[1].includes((it.v || 0) + 1)).map((l) => (Array.isArray(l) ? l[0] : l));
      return { name: u.n, type: u.t, base, u, y: it.y || 0, lines: [...lines, ...runeLines(it, u.t), ...an], imp: [] };
    }
    const base = G.base.get(it.n);
    const done = base && it.t ? withRunes(it, base) : it;
    return base
      ? {
          name: it.t || base.n,
          own: !!it.t,
          known: !it.t || !!it.b, // is the item type certain, so its level and attribute needs count
          shown: done.d || 0,
          w: done.w, // finished damage and armour numbers, with the runes in
          a: done.a,
          y: it.y || 0,
          type: base.t,
          base,
          lines: [...it.m.flatMap((m) => m.x.split(' / ')), ...runeLines(it, base.t), ...(G.node.get(it.an)?.s || [])],
          imp: it.t ? [] : base.m || [],
        }
      : null;
  }
  const runeLines = (it, t) => (it.r || []).flatMap((n) => G.runes.filter((r) => r.n === n && okRune(r, t)).flatMap((r) => r.m));
  // "(10-20)" becomes 15, so totals use an average roll
  const mid = (l) =>
    l.replace(/(-?)\((-?[\d.]+)-(-?[\d.]+)\)/g, (_, s, a, b) => {
      const v = (+a + +b) / 2;
      return s + (/\./.test(a + b) ? v : Math.floor(v + 0.5));
    });
  function dps(x) {
    if (x?.shown) return x.shown;
    const w = x?.base?.w;
    if (!w) return null;
    let lo = w[0],
      hi = w[1],
      el = Object.values(x.base.we || {}).reduce((a, e) => a + (e[0] + e[1]) / 2, 0),
      inc = 0,
      as = 0;
    for (const l0 of [...x.imp, ...x.lines]) {
      const l = mid(l0);
      let m = l.match(/^Adds ([\d.]+) to ([\d.]+) (\w+) damage$/i);
      if (m) {
        if (m[3].toLowerCase() === 'physical') {
          lo += +m[1];
          hi += +m[2];
        } else el += (+m[1] + +m[2]) / 2;
      } else if ((m = l.match(/^([\d.]+)% increased Physical Damage$/i))) inc += +m[1];
      else if ((m = l.match(/^([\d.]+)% increased Attack Speed$/i))) as += +m[1];
    }
    return (((lo + hi) / 2) * (1 + inc / 100) * (1 + (x.y || 0) / 100) + el) * w[3] * (1 + as / 100);
  }

  // Totals
  const RES = { Fire: 'f', Cold: 'c', Lightning: 'l', Chaos: 'h' },
    ATT = { Strength: 's', Dexterity: 'd', Intelligence: 'i' };
  function read(l0, T) {
    const l = mid(l0);
    let m;
    if ((m = l.match(/^([+-]-?[\d.]+) to (?:maximum )?(Life|Mana|Spirit)$/))) {
      T[m[2].toLowerCase()] += +m[1].replace('--', '-');
      return;
    }
    if ((m = l.match(/^Grants (\d+) Passive Skill Points?$/))) {
      T.grant += +m[1];
      return;
    }
    if ((m = l.match(/^\+([\d.]+) to all Attributes$/))) {
      for (const k of 'sdi') T[k] += +m[1];
      return;
    }
    if ((m = l.match(/^\+([\d.]+) to (Strength|Dexterity|Intelligence)(?: and (Strength|Dexterity|Intelligence))?$/))) {
      T[ATT[m[2]]] += +m[1];
      if (m[3]) T[ATT[m[3]]] += +m[1];
      return;
    }
    if ((m = l.match(/^([+-][\d.]+)% to all Elemental Resistances$/))) {
      for (const k of 'fcl') T[k] += +m[1];
      return;
    }
    if ((m = l.match(/^([+-][\d.]+)% to (Fire|Cold|Lightning|Chaos)(?: and (Fire|Cold|Lightning|Chaos))? Resistances?$/))) {
      T[RES[m[2]]] += +m[1];
      if (m[3]) T[RES[m[3]]] += +m[1];
      return;
    }
    if ((m = l.match(/^\+([\d.]+)% to all Maximum Elemental Resistances$/i))) {
      for (const k of 'fcl') T.max[k] += +m[1];
      return;
    }
    if ((m = l.match(/^\+([\d.]+)% to Maximum (Fire|Cold|Lightning|Chaos) Resistance$/i))) {
      T.max[RES[m[2]]] += +m[1];
      return;
    }
    if ((m = l.match(/^([\d.]+)% (increased|reduced) (maximum Life|maximum Mana|Spirit|Strength|Dexterity|Intelligence|Movement Speed|Attributes)$/i))) {
      const v = m[2] === 'reduced' ? -m[1] : +m[1],
        k = m[3].toLowerCase();
      if (k === 'attributes') for (const a of ['strength', 'dexterity', 'intelligence']) T.inc[a] = (T.inc[a] || 0) + v;
      else T.inc[k] = (T.inc[k] || 0) + v;
    }
  }
  const penalty = (l) =>
    [
      [65, 60],
      [60, 50],
      [54, 40],
      [45, 30],
      [33, 20],
      [16, 10],
      [0, 0],
    ].find((x) => l >= x[0])[1];
  // The story moves on with the level, so an older answer about it no longer counts
  function setLevel(b, l) {
    if (penalty(l) !== penalty(b.level)) delete b.pen;
    b.level = l;
  }
  const sets = (b) => (has(b, 'Manifold Master') ? 3 : 2);
  const sockets = (b) => b.tree.filter((x) => G.node.get(x)?.t === 'jewel').length;
  const slotsOf = (b) =>
    SLOTS.filter((s) => b.gear[s.id] || (s.id.startsWith('w3') ? sets(b) === 3 : s.id.startsWith('jewel') ? +s.id.slice(5) <= sockets(b) : true));
  // Flasks and charms only help while they run, so their stats never count as always on
  const shortLived = (x) => x.type === 'Flask' || x.type === 'Charm';
  function totals(b) {
    const [s, d, i] = BASE[b.cls],
      T = {
        life: 16 + 12 * b.level,
        mana: 30 + 4 * b.level,
        spirit: 0,
        s,
        d,
        i,
        f: 0,
        c: 0,
        l: 0,
        h: 0,
        grant: 0,
        inc: {},
        max: { f: 75, c: 75, l: 75, h: 75 },
      };
    if (b.quest) {
      T.life += 20;
      T.spirit += 100;
      for (const k of 'fcl') T[k] += 15;
      T.inc['maximum life'] = 5;
      T.inc['maximum mana'] = 5;
    } else
      for (const r of rewards)
        if (b.done?.includes(r.i) && r.e)
          for (const [k, v] of Object.entries(r.e)) {
            if (k === 'lifeInc') T.inc['maximum life'] = (T.inc['maximum life'] || 0) + v;
            else if (k === 'manaInc') T.inc['maximum mana'] = (T.inc['maximum mana'] || 0) + v;
            else T[k === 'pts' ? 'grant' : k] += v;
          }
    for (const id of b.tree) {
      const n = G.node.get(id);
      if (n) nodeText(b, n).s.forEach((l) => read(l, T));
    }
    for (const sl of SLOTS) {
      if (/^w[23]/.test(sl.id)) continue;
      const x = item(b.gear[sl.id]);
      if (!x || shortLived(x)) continue;
      if (x.base?.sp) T.spirit += x.base.sp;
      [...x.imp, ...x.lines].forEach((l) => read(l, T));
    }
    const inc = (v, k) => Math.floor(v * (1 + (T.inc[k] || 0) / 100) + 0.5 + 1e-6);
    T.s = inc(T.s, 'strength');
    T.d = inc(T.d, 'dexterity');
    T.i = inc(T.i, 'intelligence');
    T.spirit = inc(T.spirit, 'spirit');
    // What the app works out, before the player's own corrections. Life and mana below follow the corrected numbers
    T.own = { s: T.s, d: T.d, i: T.i, spirit: T.spirit };
    for (const k in T.own) T[k] = Math.max(0, T[k] + (b.fix?.[k] || 0));
    T.life = inc(T.life + (has(b, "Giant's Blood") ? 1 : 2) * T.s, 'maximum life');
    T.mana = inc(T.mana + 2 * T.i, 'maximum mana');
    T.move = Math.round(T.inc['movement speed'] || 0);
    if (has(b, 'Chaos Inoculation')) T.life = 1;
    T.pen = b.pen ?? penalty(b.level); // the player's own answer, or a guess from the level
    T.raw = {};
    for (const k of 'fclh') {
      T.raw[k] = Math.floor(T[k] - (k === 'h' ? 0 : T.pen));
      T[k] = Math.min(T.raw[k], T.max[k], 90);
    }
    T.used = b.skills.reduce((t, x) => t + spiritOf(x), 0);
    const main = b.tree.filter((x) => !G.node.get(x)?.a);
    T.pts = cost(b, main);
    T.ptsMax = b.level - 1 + (b.quest ? 24 : 0) + T.grant;
    T.sub = cost(
      b,
      b.tree.filter((x) => G.node.get(x)?.a),
    );
    return T;
  }
  // Each support raises the attribute of its colour that you need in total by 5
  const supNeed = (b) => {
    const n = { s: 0, d: 0, i: 0 };
    for (const s of b.skills)
      for (const x of s.sup) {
        const c = G.gem.get(x)?.c;
        if (c in n) n[c] += 5;
      }
    return n;
  };
  // What you still lack for a gem, as [needed, name, what you have].
  // For a support, `s` is the skill it goes in and `old` a support it replaces. For a new level, `s` is the skill now
  function lacks(b, n, l, T = totals(b), s, old) {
    const g = G.gem.get(n);
    if (!g) return [];
    const out = attrLacks(b, g, l, T, old);
    if (s) {
      const c = g.s ? { ...s, sup: [...s.sup.filter((x) => x !== old), n] } : { ...s, l },
        more = spiritOf(c) - spiritOf(s);
      if (more > 0 && T.used + more > T.spirit) out.push([Math.ceil(T.used + more), 'Spirit', T.spirit]);
    }
    return out;
  }
  function attrLacks(b, g, l, T, old) {
    if (!g.s) return (g.a || []).map((m, i) => [gemAttr(l, m), ATTR['sdi'[i]], T['sdi'[i]]]).filter((x) => x[0] > x[2]);
    if (!(g.c in ATTR) || G.gem.get(old)?.c === g.c) return [];
    const v = supNeed(b)[g.c] + 5;
    return v > T[g.c] ? [[v, ATTR[g.c], T[g.c]]] : [];
  }
  const needs = (l, have) => l.map((x) => `${x[0]} ${x[1]}${have ? ` (you have ${x[2]})` : ''}`).join(' and ');
  function check(b, T = totals(b)) {
    const out = [],
      need = { s: [0], d: [0], i: [0] },
      ws = [1, 2, 3].slice(0, sets(b)).map((i) => ({ m: item(b.gear['w' + i + 'm'])?.type || '', o: item(b.gear['w' + i + 'o'])?.type || '' })),
      want = (k, v, w, verb = 'needs') => {
        if (v > need[k][0]) need[k] = [v, w, verb];
      };
    if (T.pts > T.ptsMax) out.push(`You use ${T.pts} passive points and have ${T.ptsMax} at level ${b.level}.`);
    if (T.sub > 8) out.push(`You use ${T.sub} subclass points. The most you can get is 8.`);
    if (b.tree.filter((x) => G.node.get(x)?.n.startsWith('Weapon Mastery: ')).length > 3)
      out.push('You picked more than 3 weapon masteries. You get one for each weapon set.');
    for (const s of b.skills) {
      const g = G.gem.get(s.n);
      if (!g) continue;
      g.a?.forEach((m, i) => want('sdi'[i], gemAttr(s.l, m), s.n));
      const lv = Math.max(g.lv, g.t ? REQ[Math.min(s.l, 20) - 1] : 0);
      if (lv > b.level) out.push(`${s.n} at gem level ${s.l} needs character level ${lv}.`);
      const use = s.w ? [ws[s.w - 1]].filter(Boolean) : ws;
      if (s.w > ws.length) out.push(`${s.n} uses weapon set 3, which needs the Manifold Master passive.`);
      else if (g.w && use.some((w) => w.m || w.o) && !use.some((w) => fits(g.w, w)))
        out.push(`${s.n} needs ${g.w.replace(/, (?=[^,]*$)/, ' or ')}${s.w ? `, but weapon set ${s.w} has something else` : ''}.`);
      if (s.k && s.sup.length > s.k) out.push(`${s.n} has ${s.sup.length} supports and ${s.k} support ${s.k === 1 ? 'socket' : 'sockets'}.`);
      const fam = {};
      for (const n of s.sup) {
        const u = G.gem.get(n);
        if (!u) continue;
        if (!works(u, g)) out.push(`${n} does not work with ${s.n}.`);
        if (u.f) {
          if (fam[u.f]) out.push(`${s.n} has two versions of the same support: ${fam[u.f]} and ${n}.`);
          fam[u.f] = n;
        }
      }
    }
    for (const [k, v] of Object.entries(supNeed(b))) want(k, v, 'Your supports together', 'need');
    for (const sl of SLOTS) {
      const x = item(b.gear[sl.id]);
      if (!x?.base || (x.own && !x.known)) continue;
      const k = mart(x.type) ? (has(b, 'Manifold Master') ? 0.8 : 1) * (has(b, "Giant's Blood") ? 3 : 1) : 1,
        less = x.own ? x.lines.reduce((t, l) => t + (+l.match(/^([\d.]+)% reduced Attribute Requirements$/i)?.[1] || 0), 0) : 0,
        B = x.base;
      for (const a of 'sdi') want(a, Math.ceil((B['r' + a] || 0) * k * (1 - less / 100)), x.name);
      const l = Math.max(B.rl || 0, x.u?.l || 0);
      if (l > b.level) out.push(`${x.name} needs character level ${l}.`);
    }
    ws.forEach((w, i) => {
      const two = TWO.includes(w.m),
        big = ['Two Hand Sword', 'Two Hand Mace'].includes(w.m);
      if (w.o === 'Quiver' && w.m !== 'Bow') out.push(`Weapon set ${i + 1}: a quiver needs a bow.`);
      else if (two && w.o && w.o !== 'Quiver' && !(big && has(b, "Giant's Blood")))
        out.push(`Weapon set ${i + 1}: ${w.m} uses both hands${big ? " unless you take Giant's Blood" : ''}.`);
      else if (TWO.includes(w.o) && !has(b, "Giant's Blood")) out.push(`Weapon set ${i + 1}: a two-handed weapon in the other hand needs Giant's Blood.`);
    });
    for (const k in need) if (need[k][0] > T[k]) out.push(`${need[k][1]} ${need[k][2]} ${need[k][0]} ${ATTR[k]} and you have ${T[k]}.`);
    if (T.used > T.spirit) out.push(`Your always-on skills use ${T.used} Spirit and you have ${T.spirit}.`);
    const jew = sockets(b),
      js = [1, 2, 3, 4, 5, 6, 7, 8].filter((i) => b.gear['jewel' + i]).length;
    if (js > jew) out.push(`You have ${js} ${js === 1 ? 'jewel' : 'jewels'} and ${jew} jewel ${jew === 1 ? 'socket' : 'sockets'} on your passive tree.`);
    if (b.level >= 65 && ['helmet', 'body', 'gloves', 'boots'].every((k) => b.gear[k]))
      for (const [n, k] of Object.entries(RES)) if (k !== 'h' && T[k] < 75) out.push(`${n} resistance is ${T[k]}%. You want 75% for maps.`);
    return { out, need };
  }
  return {
    shortLived,
    G,
    rewards,
    CLASSES,
    SLOTS,
    REQ,
    load,
    works,
    bestLevel,
    spiritOf,
    visible,
    nodeText,
    path,
    take,
    drop,
    prune,
    cost,
    startOf,
    ascOf,
    who,
    has,
    okMod,
    okRune,
    local,
    grow,
    quality,
    item,
    mid,
    dps,
    totals,
    check,
    sets,
    slotsOf,
    sockets,
    penalty,
    setLevel,
    rootsOf,
    fits,
    gemAttr,
    lacks,
    needs,
    BASE,
    TWO,
    ONE,
  };
})();

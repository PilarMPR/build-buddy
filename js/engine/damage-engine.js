// Damage: the same steps the game uses. Base damage, added damage, conversion, increased, more, critical hits, hit chance, enemy resistances and armour, attack speed.
// "dps" is one total: the hits, and everything over time from dots.js.
import { overTime } from './dots.js';
import { Rules } from './rules.js';

export const Dmg = (() => {
  const R = Rules;
  const TY = ['Physical', 'Lightning', 'Cold', 'Fire', 'Chaos'],
    ELE = new Set(['Lightning', 'Cold', 'Fire']),
    FL = {},
    KW = {};
  let D = null,
    OT = null, // what dots.json adds
    ST = {},
    cache = new Map();
  const rnd = (x, d = 0) => {
    const p = 10 ** d;
    return Math.floor(x * p + 0.5) / p;
  };
  // "o" is dots.json. Its parts go into the same lists, so gems, items and passives are read once for everything
  function load(d, o) {
    // Game text is looked up in these, so words like "constructor" must not find anything
    for (const t of Object.values(d)) if (t && typeof t === 'object' && !Array.isArray(t)) Object.setPrototypeOf(t, null);
    D = d;
    OT = o || null;
    if (o) {
      Object.setPrototypeOf(o.join, null);
      Object.assign(d.l, o.line);
      for (const n in o.support) d.s[n] = [...(d.s[n] || []), ...o.support[n]];
      for (const n in o.skill) o.skill[n].forEach((m, k) => (d.g[n].s[k].m = [...d.g[n].s[k].m, ...m]));
    }
    Object.assign(FL, d.c.F);
    Object.assign(KW, d.c.K);
    ST = d.c.T;
    cache.clear();
    for (const n in d.g) for (const g of [d.g[n], ...(d.g[n].v || [])]) for (const s of g.s) s.F = new Set(s.f);
  }
  const ready = () => !!D;
  // Does the app have a number for this skill?
  const counts = (r) => !!r && !r.bad && (r.avg > 0 || r.dps > 0);
  // One line of game text becomes a list of modifiers. undefined means the calculator does not know the line.
  const NUM = /-?\d+(?:\.\d+)?/g;
  const parse = (l) => read(D.l, cache, l);
  function read(tpl, cache, l) {
    if (cache.has(l)) return cache.get(l);
    const k = l.replace(NUM, '#');
    let r = tpl['=' + l];
    if (r === undefined) {
      r = tpl[k];
      if (Array.isArray(r)) {
        const n = (l.match(NUM) || []).map(Number),
          f = (v) => (typeof v === 'string' && /^\$-?\d+$/.test(v) ? (v[1] === '-' ? -1 : 1) * n[+v.replace(/\D/g, '')] : v);
        r = r.map((m) => {
          m = [...m];
          m[2] = f(m[2]);
          if (m[5])
            m[5] = m[5].map((g) => {
              const o = {};
              for (const x in g) o[x] = f(g[x]);
              return o;
            });
          return m;
        });
      }
    }
    cache.set(l, r);
    return r;
  }
  const matters = (l) =>
    /damage|attack speed|cast speed|skill speed|critical|penetrat|accuracy|resistance.*enem|enem.*resistance/i.test(l) &&
    !/minion|companion|taken|thorns|leech|recoup|reflect|flask|reservation|stun|threshold|absorb|totem|over time|convert|ailment|magnitude|bleed|poison|ignite/i.test(
      l,
    );
  // A small store of modifiers that answers "how much of X applies to this hit"
  class Store {
    constructor(x) {
      this.m = new Map();
      this.c = new Set();
      this.x = {};
      this.s = {};
      this.foe = x || null;
      this.seen = null;
    }
    add(m, src) {
      let a = this.m.get(m[0]);
      if (!a) this.m.set(m[0], (a = []));
      a.push({ t: m[1], v: m[2], f: m[3] || 0, k: m[4] || 0, g: m[5] || null, src, n: m[0] });
    }
    cond(v, q) {
      if (this.c.has(v) || q?.c?.has(v)) return true;
      return this.flag(q, 'Condition:' + v);
    }
    mult(v, q) {
      const o = this.over(q, 'Multiplier:' + v);
      return o ?? (this.x[v] || 0) + this.sum('B', q, 'Multiplier:' + v);
    }
    who(g) {
      return g.actor === 'enemy' ? this.foe : g.actor && g.actor !== 'player' && g.actor !== 'self' ? null : this;
    }
    val(m, q) {
      let v = m.v;
      if (!m.g) return v;
      for (const g of m.g) {
        const t = g.type;
        if (t === 'Condition' || t === 'ActorCondition') {
          const w = t === 'ActorCondition' ? (g.actor === 'player' && this.boss ? this.boss : this.who(g)) : this;
          if (!w) {
            if (g.neg) continue;
            return null;
          }
          const l = g.varList ? Object.values(g.varList) : [g.var];
          const ok = l.some((x) => x && w.cond(x, q));
          if (this.seen && !g.neg && !ok) for (const x of l) this.seen.add((w === this ? '' : '%') + x);
          if (ok === !!g.neg) return null;
        } else if (t === 'Multiplier' || t === 'PerStat' || t === 'PercentStat') {
          const w = this.who(g) || (g.actor === 'enemy' ? null : this);
          if (!w) return null;
          const l = g.varList || g.statList ? Object.values(g.varList || g.statList) : [g.var || g.stat];
          let b = l.reduce((a, x) => a + (t === 'Multiplier' ? w.mult(x, q) : (w.s[x] ?? 0)), 0);
          if (this.seen && t === 'Multiplier' && !b) for (const x of l) this.seen.add((w === this ? '#' : '%#') + x);
          const lim = g.limit ?? (g.limitVar ? this.mult(g.limitVar, q) : null);
          if (t === 'PercentStat') {
            b *= (g.percent ?? (g.percentVar ? this.mult(g.percentVar, q) : 100)) / 100;
            if (g.floor) b = Math.floor(b);
            if (lim != null && !g.limitTotal) b = Math.min(b, lim);
            v = Math.ceil(v * b + (g.base || 0));
          } else {
            b = Math.floor(b / ((g.divVar ? this.mult(g.divVar, q) : g.div) || 1) + 1e-4);
            if (lim != null && !g.limitTotal) b = Math.min(b, lim);
            if (g.invert && b) b = 1 / b;
            v = v * b + (g.base || 0);
          }
          if (lim != null && g.limitTotal) v = Math.min(v, lim);
        } else if (t === 'MultiplierThreshold' || t === 'StatThreshold') {
          const w = this.who(g);
          if (!w) return null;
          const l = g.varList || g.statList ? Object.values(g.varList || g.statList) : [g.var || g.stat],
            b = l.reduce((a, x) => a + (t === 'StatThreshold' ? (w.s[x] ?? 0) : w.mult(x, q)), 0);
          let h = g.threshold ?? (t === 'StatThreshold' ? (this.s[g.thresholdStat] ?? 0) : this.mult(g.thresholdVar, q));
          if (g.thresholdPercent) h *= g.thresholdPercent / 100;
          if (g.upper ? b > h : g.equals ? b !== h : b < h) {
            if (this.seen && t === 'MultiplierThreshold' && !g.upper && !/^AffinityItem|Distance/.test(l[0])) this.seen.add((w === this ? '#' : '%#') + l[0]);
            return null;
          }
        } else if (t === 'SkillType') {
          const l = g.skillTypeList ? Object.values(g.skillTypeList) : [g.skillType];
          if (l.some((x) => q?.t?.has(x)) === !!g.neg) return null;
        } else if (t === 'SkillName') {
          const l = (g.skillNameList ? Object.values(g.skillNameList) : [g.skillName]).map((x) => String(x).toLowerCase()),
            n = (q?.n || '').toLowerCase();
          if (l.some((x) => (g.partialMatch ? n.includes(x) : n === x)) === !!g.neg) return null;
        } else if (t === 'DistanceRamp') {
          const r = Object.values(g.ramp).map((x) => Object.values(x)),
            d = q?.d ?? 20;
          if (d <= r[0][0]) v *= r[0][1];
          else if (d >= r.at(-1)[0]) v *= r.at(-1)[1];
          else
            for (let i = 0; i < r.length - 1; i++)
              if (d <= r[i + 1][0]) {
                v *= r[i][1] + ((r[i + 1][1] - r[i][1]) * (d - r[i][0])) / (r[i + 1][0] - r[i][0]);
                break;
              }
        } else if (t === 'Limit') v = Math.min(v, g.limit ?? this.mult(g.limitVar, q));
        else if (t === 'SlotName') {
          const l = g.slotNameList ? Object.values(g.slotNameList) : [g.slotName];
          if (l.includes(q?.slot) === !!g.neg) return null;
        } else if (t === 'ModFlagOr') {
          if (!((q?.f || 0) & g.modFlags)) return null;
        } else if (t === 'GemTag') {
          const l = (g.gemTagList ? Object.values(g.gemTagList) : [g.gemTag]).map((x) => String(x).toLowerCase());
          if (l.some((x) => q?.gt?.includes(x)) === !!g.neg) return null;
        } else if (t === 'BaseFlag') {
          if (!!q?.bf?.has(g.baseFlag) === !!g.neg) return null;
        } else if (t === 'GlobalEffect' || t === 'IgnoreCond') continue;
        else return null;
      }
      return v;
    }
    hit(m, q) {
      if (((q?.f || 0) & m.f) !== m.f) return false;
      const k = m.k & ~KW.MatchAll,
        a = q?.k || 0;
      return !k || (m.k & KW.MatchAll ? (a & k) === k : !!(a & k));
    }
    each(t, q, names, fn) {
      for (const n of names)
        for (const m of this.m.get(n) || [])
          if (m.t === t && this.hit(m, q)) {
            const v = this.val(m, q);
            if (v != null) fn(v, m);
          }
    }
    sum(t, q, ...n) {
      let s = 0;
      this.each(t, q, n, (v) => (s += +v || 0));
      return s;
    }
    more(q, ...n) {
      let r = 1;
      for (const x of n) {
        let p = 1;
        this.each('M', q, [x], (v) => (p *= 1 + v / 100));
        r *= rnd(p, 2);
      }
      return r;
    }
    flag(q, ...n) {
      let r = false;
      for (const x of n) for (const m of this.m.get(x) || []) if (m.t === 'F' && !r && this.hit(m, q) && this.val(m, q) != null) r = true;
      return r;
    }
    over(q, n) {
      let r;
      this.each('O', q, [n], (v) => (r = v));
      return r;
    }
    mod(q, ...n) {
      return (1 + this.sum('I', q, ...n) / 100) * this.more(q, ...n);
    }
  }

  const FLAG = {
      'One Hand Sword': 'Sword',
      'Two Hand Sword': 'Sword',
      'One Hand Mace': 'Mace',
      'Two Hand Mace': 'Mace',
      Dagger: 'Dagger',
      Spear: 'Spear',
      Quarterstaff: 'Quarterstaff',
      Bow: 'Bow',
      Crossbow: 'Crossbow',
      Talisman: 'Talisman',
      Wand: 'Wand',
      Staff: 'Staff',
    },
    ONE = /^One Hand|^Dagger|^Spear|^Wand/;
  // What one weapon does by itself, with the stats written on it
  const LOCAL = [
    /^Adds ([\d.]+) to ([\d.]+) (\w+) damage$/i,
    /^([\d.]+)% increased Physical Damage$/i,
    /^([\d.]+)% (increased|reduced) Attack Speed$/i,
    /^\+([\d.]+)% to Critical Hit Chance$/i,
    /^([\d.]+)% increased Critical Hit Chance$/i,
  ];
  function weapon(it) {
    const x = R.item(it);
    if (!x?.base?.w || !FLAG[x.type]) return null;
    if (x.w)
      return {
        type: x.type,
        name: x.name,
        Physical: [x.w[0], x.w[1]],
        Fire: x.w[3] ? [x.w[2], x.w[3]] : [0, 0],
        rate: x.w[4],
        crit: x.w[5] || x.base.w[2],
        rest: x.lines.map((l) => R.mid(l)).filter((l) => !R.local(l, x.base)),
        any: !!x.w[3],
      };
    if (x.own && x.shown) {
      const W = x.base.w,
        k = x.shown / W[3] / ((W[0] + W[1]) / 2 || 1);
      return {
        type: x.type,
        name: x.name,
        Physical: [rnd(W[0] * k, 1), rnd(W[1] * k, 1)],
        rate: W[3],
        crit: W[2],
        rest: x.lines.map((l) => R.mid(l)).filter((l) => !R.local(l, x.base)),
        guess: true,
      };
    }
    const W = x.base.w,
      a = {},
      rest = [];
    let inc = 0,
      as = 0,
      cr = 0,
      ci = 0;
    for (const t of TY) a[t] = [...(x.base.we?.[t] || [0, 0])];
    a.Physical = [W[0], W[1]];
    for (const l0 of [...x.imp, ...x.lines]) {
      const l = R.mid(l0);
      let m;
      if ((m = l.match(LOCAL[0]))) {
        const t = m[3][0].toUpperCase() + m[3].slice(1).toLowerCase();
        if (a[t]) {
          a[t][0] += +m[1];
          a[t][1] += +m[2];
        }
      } else if ((m = l.match(LOCAL[1]))) inc += +m[1];
      else if ((m = l.match(LOCAL[2]))) as += m[2] === 'reduced' ? -m[1] : +m[1];
      else if ((m = l.match(LOCAL[3]))) cr += +m[1];
      else if ((m = l.match(LOCAL[4]))) ci += +m[1];
      else rest.push(l);
    }
    if (!W[1] && !x.base.we) return x.own ? null : { type: x.type, name: x.name, rate: W[3] || 1, crit: W[2], rest, ...a, none: true };
    a.Physical = a.Physical.map((v) => rnd(v * (1 + inc / 100) * (1 + x.y / 100)));
    return { type: x.type, name: x.name, ...a, rate: rnd(W[3] * (1 + as / 100), 2), crit: rnd((W[2] + cr) * (1 + ci / 100), 2), rest };
  }
  const FOE = { n: { t: 'Normal monster', r: 0 }, b: { t: 'Boss', r: 30 }, p: { t: 'Pinnacle boss', r: 50 } };
  const at = (v, i) => (Array.isArray(v) ? v[i] : v);
  const setsOf = (n, b, i) => (b ? pickG(b, b.skills[i]) : D?.g[n])?.s || [];
  // Every modifier in the build that is not part of one skill
  function gather(b, w) {
    const out = [],
      un = [],
      add = (l0, src, hand) => {
        const l = R.mid(l0),
          p = parse(l);
        if (p)
          for (let m of p) {
            if (hand && m[5]) m = [...m.slice(0, 5), m[5].map((g) => (g.var === '{Hand}Attack' ? { ...g, var: hand } : g))];
            if (hand && !m[5] && !m[4] && ((m[0] === 'Accuracy' && !m[3]) || (m[0] === 'CritMultiplier' && !m[3])))
              m = [m[0], m[1], m[2], 0, 0, [{ type: 'Condition', var: hand }]];
            out.push([m, src]);
          }
        else if (p === undefined && matters(l) && !un.some((u) => u[0] === l)) un.push([l, src]);
      };
    for (const id of b.tree) {
      const n = R.G.node.get(id);
      if (!n) continue;
      const t = R.nodeText(b, n);
      for (const l of t.s) for (const y of l.split('\n')) add(y, t.name);
    }
    for (const s of R.SLOTS) {
      if (/^w\d/.test(s.id) && s.id[1] != w) continue;
      const it = b.gear[s.id],
        x = R.item(it);
      if (!x || R.shortLived(x)) continue;
      const wp = /^w/.test(s.id) ? weapon(it) : null;
      for (const l of wp ? wp.rest : [...x.imp, ...x.lines]) add(l, x.name, /m$/.test(s.id) ? 'MainHandAttack' : 'OffHandAttack');
    }
    return { out, un };
  }
  // "+2 to Level of all Melee Skills" and the like, from gear and passives
  function levelsFor(b, w, n) {
    const gem = R.G.gem.get(n),
      tags = (gem?.g || '').toLowerCase().split(', '),
      out = [],
      add = (l0, src) => {
        const m = R.mid(l0).match(/^\+?([\d.]+) to Level of all (.*?)(?:Skill Gems|Skills)( with an? (\w+) requirement)?$/i);
        if (!m) return;
        if (m[4]) {
          if (!gem || !gem.r?.includes?.(m[4][0].toLowerCase())) return;
        } else if (
          !m[2]
            .trim()
            .toLowerCase()
            .split(' ')
            .filter(Boolean)
            .every((k) => (k === 'elemental' ? tags.some((t) => /^(fire|cold|lightning)$/.test(t)) : tags.includes(k)))
        )
          return;
        out.push([+m[1], src]);
      };
    for (const id of b.tree) {
      const x = R.G.node.get(id);
      if (x) {
        const t = R.nodeText(b, x);
        for (const l of t.s) for (const y of l.split('\n')) add(y, t.name);
      }
    }
    for (const s of R.SLOTS) {
      if (/^w\d/.test(s.id) && s.id[1] != w) continue;
      const x = R.item(b.gear[s.id]);
      if (x && !R.shortLived(x)) for (const l of [...x.imp, ...x.lines]) add(l, x.name);
    }
    return out;
  }
  const isBuff = (m) => m[5]?.find((g) => g.type === 'GlobalEffect');
  const defSim = (b) => ({ e: 'n', l: 0, r: 0, f: 0, p: 0, n: 0, on: [], off: [], ...(b.sim || {}) });
  const buffSkills = (b) =>
    D ? b.skills.filter((s) => D.g[s.n] && D.g[s.n].s.some((x) => x.m.some((m) => isBuff(m) && !/^Condition:|^Multiplier:/.test(m[0])))).map((s) => s.n) : [];
  // Default attacks share one name across weapons, so take the version for the weapon in hand
  const pickG = (b, s) => {
    const g = D?.g[s?.n];
    if (!g?.v) return g;
    const ty = [1, 2, 3]
      .slice(0, R.sets(b))
      .filter((k) => !s.w || s.w === k)
      .map((k) => R.item(b.gear['w' + k + 'm'])?.type)
      .filter(Boolean);
    for (const t of ty) for (const x of [g, ...g.v]) if (!x.w || x.w.includes(t)) return x;
    return g;
  };
  function calc(b, i, setI = 0, opt = {}) {
    const s = b.skills[i],
      g = pickG(b, s);
    if (!g) return null;
    const set = g.s[setI];
    if (!set) return null;
    let L = Math.max(1, Math.min(20, s.l)) - 1;
    const sim = defSim(b),
      fl = set.F,
      types = new Set(g.t),
      is = (k) => types.has(ST[k]);
    const attack = fl.has('attack') || (fl.has('nonWeaponAttack') && false),
      hits = !fl.has('hitOff') && (is('Attack') || fl.has('hit') || is('Damage') || is('Projectile')) && !fl.has('fakeHit');
    // Some skills never hit but still hurt over time, and some only cause poison or burning as if they had hit
    const slow = OT && set.m.some((m) => /^@(Physical|Lightning|Cold|Fire|Chaos)Dot$/.test(m[0]) || m[0] === '@fakeHitAilment');
    if (!hits && !slow) return null;
    // weapons
    const W = [1, 2, 3].slice(0, R.sets(b)).map((k) => ({ k, m: weapon(b.gear['w' + k + 'm']), o: weapon(b.gear['w' + k + 'o']) })),
      can = (x) => !!x && !x.none && (!g.w || g.w.includes(x.type));
    let ws = s.w ? W[s.w - 1] : W.find((x) => can(x.m) || can(x.o)) || W[0];
    if (!ws) ws = W[0];
    const w = ws.k,
      T = R.totals(w === 1 ? b : { ...b, gear: { ...b.gear, w1m: b.gear['w' + w + 'm'], w1o: b.gear['w' + w + 'o'] } });
    const pl = new Store(),
      en = new Store();
    pl.foe = en;
    en.foe = en;
    en.boss = pl;
    pl.seen = opt.quiet ? null : new Set();
    en.seen = pl.seen;
    Object.assign(pl.s, {
      Str: T.s,
      Dex: T.d,
      Int: T.i,
      Life: T.life,
      Mana: T.mana,
      Spirit: T.spirit,
      TotalAttr: T.s + T.d + T.i,
      FireResist: T.f,
      ColdResist: T.c,
      LightningResist: T.l,
      ChaosResist: T.h,
      Strength: T.s,
      Dexterity: T.d,
      LowestAttribute: Math.min(T.s, T.d, T.i),
    });
    pl.x.Level = b.level;
    const B = (n, t, v, f, k, gg, src = 'Base') => pl.add([n, t, v, f, k, gg], src);
    B('Accuracy', 'B', 6 * (b.level - 1) + 6 * T.d);
    B('CritMultiplier', 'B', 100);
    B('MaximumRage', 'B', 30);
    for (const c of ['Power', 'Frenzy', 'Endurance']) B(c + 'ChargesMax', 'B', 3);
    const ga = opt.gather || gather(b, w);
    const plus = levelsFor(b, w, s.n);
    L = Math.min(29, L + plus.reduce((a, x) => a + x[0], 0));
    for (const [m, src] of ga.out) m[0][0] === '%' ? en.add([m[0].slice(1), ...m.slice(1)], src) : pl.add(m, src);
    const put = (m, src, own) => {
      const e = isBuff(m);
      m = [...m];
      if (m[0][0] === '%') en.add([m[0].slice(1), ...m.slice(1)], src);
      else if (e && /Debuff|Curse|Mark/.test(e.effectType) && !/^Condition:|^Multiplier:/.test(m[0])) en.add(m, src);
      else pl.add(m, src);
    };
    b.skills.forEach((o, j) => {
      const q = D.g[o.n];
      if (!q || j === i) return;
      const on = q.t.includes(ST.Persistent) || R.G.gem.get(o.n)?.sp ? !sim.off.includes(o.n) : sim.on.includes('@' + o.n);
      if (!on) return;
      const l = Math.min(29, Math.max(1, o.l) - 1 + levelsFor(b, w, o.n).reduce((a, x) => a + x[0], 0));
      for (const x of q.s)
        for (const m of x.m)
          if (isBuff(m)) {
            const y = [...m];
            y[2] = at(y[2], l);
            put(y, o.n);
          }
      for (const u of o.sup) for (const m of D.s[u] || []) if (isBuff(m)) put(m, u);
    });
    const sd = {};
    for (const u of s.sup)
      for (const m of D.s[u] || [])
        if (m[0] === '+level' && (m[5] || []).every((t) => t.type !== 'GemTag' || (R.G.gem.get(s.n)?.g || '').split(', ').includes(t.gemTag))) {
          L = Math.min(29, L + m[2]);
          plus.push([m[2], u]);
        }
    for (const m0 of set.m) {
      const m = [...m0];
      m[2] = at(m[2], L);
      if (m[0][0] === '@') sd[m[0].slice(1)] = m[2];
      else put(m, s.n);
    }
    for (const u of s.sup)
      for (const m of D.s[u] || [])
        if (m[0][0] === '@') sd[m[0].slice(1)] = m[2];
        else if (m[0] !== '+level') put(m, u);
    for (const [k, v] of Object.entries(sim.m || {})) {
      if (k[0] === '%') en.x[k.slice(2)] = v;
      else pl.x[k.slice(1)] = v;
    }
    // skills that charge up in stages
    const sn = s.n.replace(/\s+/g, ''),
      stMax = pl.sum('B', null, `Multiplier:${sn}MaxStages`);
    let stage = 0;
    if (stMax > 0) {
      stage = Math.min(stMax, Math.max(sim.s || (opt.pob ? 1 : stMax), 1 + pl.sum('B', null, `Multiplier:${sn}MinimumStage`)));
      B(`Multiplier:${sn}Stage`, 'B', stage, 0, 0, null, `Charge stage ${stage}`);
      if (stage > 1) B(`Multiplier:${sn}StageAfterFirst`, 'B', Math.min(stMax - 1, stage - 1), 0, 0, null, `Charge stage ${stage}`);
    }
    let hitMul = 0;
    if (sd.channelPercentOfAttackTime && ['Snipe', 'Gathering Storm', 'Perfect Strike'].includes(s.n)) hitMul = sd.channelPercentOfAttackTime;
    else if (s.n === 'Supercharged Slam' || s.n === 'Flameblast') hitMul = stage;
    else if (s.n === 'Shield Charge') hitMul = 1;
    else if (s.n === 'Detonating Arrow') {
      if (setI) {
        stage = at((g.s[0].m.find((m) => /MaxStages/.test(m[0])) || [0, 0, 0])[2], L);
        B('Multiplier:DetonatingArrowStage', 'B', stage, 0, 0, null, 'Full charge');
      }
      hitMul = stage;
    }
    // Some supports only work on something short
    pl.s.Duration = sd.duration ? sd.duration * Math.max(0, pl.mod(null, 'Duration')) : Infinity;
    // the situation
    for (const c of sim.on)
      if (c[0] === '%') en.c.add(c.slice(1));
      else if (c[0] !== '@') pl.c.add(c);
    for (const c of ['Combat', 'Effective', 'Buffed']) {
      pl.c.add(c);
      en.c.add(c);
    }
    if (sim.e !== 'n') {
      en.c.add('Unique');
      en.c.add('RareOrUnique');
      if (sim.e === 'p') en.c.add('PinnacleBoss');
    }
    if (attack) pl.c.add('AttackedRecently');
    else if (fl.has('spell')) pl.c.add('CastSpellRecently');
    pl.c.add('HitRecently');
    if (fl.has('spell')) pl.c.add('HitSpellRecently');
    if (is('Channel')) pl.c.add('Channelling');
    if (is('Movement')) pl.c.add('UsedMovementSkillRecently');
    for (const f of ['Bear', 'Wolf', 'Wyvern'])
      if (is(f)) {
        pl.c.add('Shapeshifted');
        pl.c.add(f + 'Form');
      }
    const m1 = ws.m,
      o1 = ws.o,
      typeM = R.item(b.gear['w' + w + 'm'])?.type,
      typeO = R.item(b.gear['w' + w + 'o'])?.type;
    for (const x of [m1, o1])
      if (x) {
        pl.c.add('Using' + FLAG[x.type]);
        pl.c.add(ONE.test(x.type) ? 'UsingOneHandedWeapon' : 'UsingTwoHandedWeapon');
        if (!/Wand|Staff$/.test(x.type) || x.type === 'Quarterstaff') {
          pl.c.add('UsingMartialWeapon');
          if (!/bow/i.test(x.type)) pl.c.add('UsingMeleeWeapon');
        }
      }
    if (m1 && o1) {
      pl.c.add('DualWielding');
      if (m1.type === o1.type && m1.type === 'Dagger') pl.c.add('DualWieldingDaggers');
      if (m1.type !== o1.type) pl.c.add('WieldingDifferentWeaponTypes');
    }
    if (/Shield|Targe|Buckler/.test(typeO || '')) pl.c.add('UsingShield');
    if (typeO === 'Focus') pl.c.add('UsingFocus');
    if (!typeM) pl.c.add('Unarmed');
    pl.x.SupportCount = s.sup.length;
    for (const [k, v] of [
      ['Frenzy', sim.f],
      ['Power', sim.p],
      ['Endurance', sim.n],
    ]) {
      const mx = pl.sum('B', null, k + 'ChargesMax'),
        n = Math.min(v, mx);
      for (const a of [k + 'Charge', 'Removable' + k + 'Charge', 'Total' + 'Charges']) pl.x[a] = (pl.x[a] || 0) + n;
      if (n && n === mx) pl.c.add('AtMax' + k + 'Charges');
    }
    const lvl = sim.l || (sim.e === 'p' ? 82 : Math.min(85, b.level)),
      maxR = Math.floor(pl.sum('B', null, 'MaximumRage') * pl.mod(null, 'MaximumRage')),
      rage = Math.min(sim.r, maxR),
      re = Math.floor(rage * pl.mod(null, 'RageEffect'));
    if (rage) {
      B('Multiplier:RageEffect', 'B', re);
      B('Multiplier:Rage', 'B', rage);
      B('Damage', 'M', re, FL.Attack, 0, null, `Rage ${rage}`);
      if (rage >= maxR) pl.c.add('HaveMaximumRage');
    }
    const E = (n, t, v, f, gg, src) => en.add([n, t, v, f, 0, gg], src);
    for (const t of ELE) E(t + 'Resist', 'B', FOE[sim.e].r, 0, null, FOE[sim.e].t);
    const armour = D.c.ar[lvl - 1] * (sim.e === 'p' ? D.c.pa / 100 : 1),
      evasion = D.c.ev[lvl - 1] * (sim.e === 'p' ? D.c.pe / 100 : 1);
    E('Armour', 'B', rnd(armour));
    E('Evasion', 'B', rnd(evasion));
    if (en.c.has('Shocked') && !en.sum('I', null, 'ShockVal')) E('DamageTaken', 'I', 20, 0, null, 'Shocked enemy');
    if (en.c.has('Intimidated')) E('DamageTaken', 'I', 10, 0, null, 'Intimidated enemy');
    if (en.c.has('Blinded')) pl.x.x = 0;
    for (const t of ELE) {
      let best = 0,
        src = '';
      en.each('B', null, [t + 'Exposure'], (v, m) => {
        const k = Math.floor(
          (v + pl.sum('B', null, 'ExtraExposure', `Extra${t}Exposure`)) * (1 + pl.sum('I', null, t + 'ExposureEffect') / 100) * (sim.e === 'n' ? 1 : 0.5),
        );
        if (k > best) {
          best = k;
          src = m.src;
        }
      });
      if (best) {
        E(t + 'Resist', 'B', -best, 0, null, src);
        en.c.add(`Has${t}Exposure`);
        en.c.add('HasExposure');
      }
    }
    // what kind of hit this is
    let mf = FL.Hit,
      kf = KW.Hit;
    if (attack) mf |= FL.Attack;
    else {
      mf |= FL.Cast;
      if (fl.has('spell')) mf |= FL.Spell;
    }
    const wm = attack && can(m1),
      wo = attack && can(o1) && !is('MainHandOnly');
    if (attack && !wm && !wo) {
      if ((g.w && !g.w.includes('None')) || (m1 && !m1.none))
        return {
          bad: R.fits(R.G.gem.get(s.n)?.w || '', { m: typeM || '', o: typeO || '' }) ? 'unknown' : 'weapon',
          need: R.G.gem.get(s.n)?.w || (g.w || []).join(', '),
          set,
          sets: g.s,
        };
    }
    const gw = R.G.gem.get(s.n)?.w;
    if (attack && gw && !g.w && !R.fits(gw, { m: typeM || '', o: typeO || '' })) return { bad: 'weapon', need: gw, set, sets: g.s };
    let mel = fl.has('melee'),
      pro = fl.has('projectile');
    const first = wm ? m1 : wo ? o1 : null;
    if (first) {
      if (!/bow/i.test(first.type) && mel) pro = false;
      else if (/bow/i.test(first.type) && pro) mel = false;
    }
    if (mel) mf |= FL.Melee;
    else if (pro) mf |= FL.Projectile;
    if (fl.has('area')) mf |= FL.Area;
    for (const [t, k] of [
      ['Aura', 'Aura'],
      ['AppliesCurse', 'Curse'],
      ['Warcry', 'Warcry'],
      ['Movement', 'Movement'],
      ['Vaal', 'Vaal'],
      ['Lightning', 'Lightning'],
      ['Cold', 'Cold'],
      ['Fire', 'Fire'],
      ['Chaos', 'Chaos'],
      ['Physical', 'Physical'],
      ['Attack', 'Attack'],
    ])
      if (is(t)) kf |= KW[k];
    if (is('Spell') && !fl.has('cast')) kf |= KW.Spell;
    if (fl.has('totem')) kf |= KW.Totem;
    if (m1?.type === 'Bow') kf |= KW.Bow;
    if (fl.has('arrow')) kf |= KW.Arrow;
    const q0 = { t: types, n: s.n, d: 20, k: kf, bf: fl, gt: (R.G.gem.get(s.n)?.g || '').toLowerCase().split(', ') },
      wf = (x) => {
        const melee = !/bow|^Wand|^Staff/i.test(x.type);
        return FL[FLAG[x.type]] | FL.Weapon | (ONE.test(x.type) ? FL.Weapon1H : FL.Weapon2H) | (melee ? FL.WeaponMelee : FL.WeaponRanged);
      };
    const passes = [];
    if (attack) {
      if (wm) passes.push({ n: 'Main hand', x: m1, q: { ...q0, f: mf | wf(m1), c: new Set(['MainHandAttack']) } });
      if (wo) passes.push({ n: 'Other hand', x: o1, q: { ...q0, f: mf | wf(o1), c: new Set(['OffHandAttack']) } });
      if (!passes.length) {
        const u = { PhysicalMin: 2, PhysicalMax: { Warrior: 8, Duelist: 6, Mercenary: 6 }[b.cls] || 5, AttackRate: 1.65, CritChance: 5 };
        passes.push({
          n: 'No weapon',
          x: { Physical: [u.PhysicalMin, u.PhysicalMax], rate: u.AttackRate, crit: u.CritChance, name: 'your fists' },
          q: { ...q0, f: mf | FL.Unarmed | FL.WeaponMelee, c: new Set(['MainHandAttack']) },
        });
      }
    } else
      passes.push({
        n: 'Spell',
        x: { ...Object.fromEntries(TY.map((t) => [t, [sd[t + 'Min'] || 0, sd[t + 'Max'] || 0]])), crit: at(set.cc, L) ?? at(g.cc, L) ?? 0 },
        q: { ...q0, f: mf, c: new Set() },
      });
    const qs = { ...q0, f: mf | (first ? wf(first) : 0), c: new Set() },
      both = passes.length === 2,
      bm = attack || set.bm || g.bm ? (at(set.bm, L) ?? at(g.bm, L) ?? 1) : 1;
    // conversion, first from the skill, then from everything else
    const conv = (from, sk) => {
      let t = 0;
      const o = {};
      for (const to of TY) {
        const v = Math.max(
          0,
          sk
            ? pl.sum('B', qs, 'SkillDamageConvertTo' + to, `Skill${from}DamageConvertTo${to}`)
            : pl.sum(
                'B',
                qs,
                'DamageConvertTo' + to,
                from + 'DamageConvertTo' + to,
                ...(ELE.has(from) ? ['ElementalDamageConvertTo' + to] : []),
                ...(from !== 'Chaos' ? ['NonChaosDamageConvertTo' + to] : []),
              ),
        );
        o[to] = v / 100;
        t += v;
      }
      if (t > 100) for (const k in o) o[k] *= 100 / t;
      return [o, Math.min(t, 100) / 100];
    };
    const C = {},
      glob = {};
    for (const f of TY) glob[f] = conv(f);
    for (const f of TY) {
      const [sk, t] = conv(f, true),
        o = {};
      const spread = (ty, a) => {
        const [gc, gt] = glob[ty];
        o[ty] = (o[ty] || 0) + a * (1 - gt);
        for (const to of TY) if (gc[to]) o[to] = (o[to] || 0) + a * gc[to];
      };
      spread(f, 1 - t);
      for (const to of TY) if (sk[to]) spread(to, sk[to]);
      C[f] = o;
    }
    for (const f of TY)
      for (const t of TY)
        if (t !== f && C[f][t]) {
          const v = Math.floor(C[f][t] * 100 + 0.5) / 100;
          C[f][t] = v;
        }
    for (const f of TY) C[f][f] = Math.max(0, 1 - TY.reduce((a, t) => a + (t !== f ? C[f][t] || 0 : 0), 0));
    const gain = (f, t) =>
      Math.max(
        0,
        (ELE.has(t) ? pl.sum('B', qs, 'DamageGainAsRandom') / 3 : 0) +
          pl.sum(
            'B',
            qs,
            'DamageGainAs' + t,
            'SkillDamageGainAs' + t,
            `${f}DamageGainAs${t}`,
            `Skill${f}DamageGainAs${t}`,
            ...(ELE.has(f) ? ['ElementalDamageGainAs' + t] : []),
            ...(f !== 'Chaos' ? ['NonChaosDamageGainAs' + t] : []),
          ),
      ) / 100;
    const R0 = opt.smooth ? (v) => v : rnd;
    for (const p of passes) {
      const { q, x } = p,
        o = (p.o = { types: {} });
      q.d = 20;
      // hit chance
      const acc = Math.max(
        0,
        Math.floor(
          pl.sum('B', q, 'Accuracy', 'AccuracyVsEnemy') * (1 + pl.sum('I', q, 'Accuracy', 'AccuracyVsEnemy') / 100) * pl.more(q, 'Accuracy', 'AccuracyVsEnemy'),
        ),
      );
      const ev = Math.max(0, rnd(en.sum('B', null, 'Evasion') * en.mod(null, 'Evasion')));
      o.acc = acc;
      o.hc =
        !attack || sd.cannotBeEvaded || pl.flag(q, 'CannotBeEvaded') || en.flag(null, 'CannotEvade')
          ? 100
          : Math.min(100, Math.max(5, Math.min(100, rnd(((acc * 1.25) / (acc + ev * 0.3)) * 100))) * pl.mod(q, 'HitChance'));
      // speed
      const inc = pl.sum('I', q, 'Speed'),
        more = pl.more(q, 'Speed'),
        as = (at(set.as, L) ?? at(g.as, L) ?? 0) + (sd.attackSpeedFinal || 0),
        rate = (attack && g.aT ? 1000 / at(g.aT, L) : x.rate || 1) * (1 + as / 100);
      let bt = attack
        ? sd.castTimeOverridesAttackTime
          ? sd.castTimeOverride || g.c
          : 1 / rate + (at(g.at, L) || 0) / (1 + as / 100) + pl.sum('B', q, 'Speed')
        : (sd.castTimeOverride || g.c || 1) + pl.sum('B', q, 'Speed');
      if (attack && !sd.castTimeOverridesAttackTime) bt *= pl.mod(qs, 'SkillAttackTime') || 1;
      o.bt = bt;
      o.si = inc;
      o.sm = more;
      o.sp = g.c === 0 && !sd.castTimeOverride ? 0 : 1 / (bt / rnd((1 + inc / 100) * more, 2) + pl.sum('B', q, 'TotalAttackTime'));
      o.takes = o.sp ? 1 / o.sp : 0; // before a waiting time makes it less often
      const cd = at(g.cd, L) ?? 0,
        cdb = cd + pl.sum('B', q, 'CooldownRecovery');
      if (cdb > 0) {
        o.cd = cdb / pl.mod(q, 'CooldownRecovery');
        if (!((at(g.su, L) || 1) > 1 || pl.sum('B', q, 'AdditionalCooldownUses') > 0)) o.cd = Math.ceil(o.cd / 0.033 - 1e-9) * 0.033;
        o.sp = Math.min(o.sp, 1 / o.cd);
      }
      if (!is('Channel')) o.sp = Math.min(o.sp, 30.30303030303);
      // critical hits
      const bc = pl.over(q, 'WeaponBaseCritChance') ?? x.crit ?? 0,
        cb = pl.sum('B', q, 'CritChance'),
        ci = pl.sum('I', q, 'CritChance') + en.sum('I', null, 'SelfCritChance'),
        cm = pl.more(q, 'CritChance');
      let cc = pl.flag(q, 'NeverCrit')
        ? 0
        : (pl.over(q, 'CritChance') ?? Math.min(100, Math.max(0, rnd((bc + cb) * (1 + ci / 100) * cm + en.sum('B', null, 'SelfCritChance'), 2))));
      if (cc < 100 || pl.over(q, 'CritChance') == null) cc *= o.hc / 100;
      if (pl.flag(q, 'CritChanceLucky')) cc = (1 - (1 - cc / 100) ** 2) * 100;
      const pre = cc;
      if (pl.flag(q, 'BifurcateCrit')) cc = (1 - (1 - cc / 100) ** 2) * 100;
      const xm = () => {
        let e = (pl.sum('B', q, 'CritMultiplier') / 100) * (1 + pl.sum('I', q, 'CritMultiplier') / 100) * pl.more(q, 'CritMultiplier');
        if (cc && pre !== cc) e *= 1 + (pre * pre) / 100 / cc;
        e = rnd((e + en.sum('B', null, 'SelfCritMultiplier') / 100) * (1 + en.sum('I', null, 'SelfCritMultiplier') / 100), 2);
        return pl.flag(q, 'NoCritMultiplier') ? 1 : 1 + Math.max(0, e);
      };
      q.c.add('CriticalStrike');
      const mu = xm();
      q.c.delete('CriticalStrike');
      Object.assign(o, { cc, mu, bc: bc + cb, ci, cm });
      const tri = Math.min(100, pl.sum('B', q, 'TripleDamageChance') + (pl.sum('B', q, 'TripleDamageChanceOnCrit') * cc) / 100),
        dbl = Math.max(0, Math.min(100, pl.sum('B', q, 'DoubleDamageChance') + (pl.sum('B', q, 'DoubleDamageChanceOnCrit') * cc) / 100) * (1 - tri / 100)),
        scale = 1 + dbl / 100 + (2 * tri) / 100;
      o.scale = scale;
      // base damage, then conversion and extra damage
      const base = {},
        cv = {},
        tot = {};
      for (const t of TY) {
        const y = x[t] || [0, 0],
          am = pl.mod(q, `Added${t}Damage`, 'AddedDamage'),
          ad = [pl.sum('B', q, t + 'Min') + en.sum('B', q, `Self${t}Min`), pl.sum('B', q, t + 'Max') + en.sum('B', q, `Self${t}Max`)].map((v) => v * am);
        base[t] = [0, 1].map((k) => (y[k] + ad[k]) * bm);
        o.types[t] = { w: y, ad };
      }
      for (const t of TY) cv[t] = [0, 1].map((k) => TY.reduce((a, f) => a + base[f][k] * (C[f][t] || 0), 0));
      for (const t of TY) tot[t] = [0, 1].map((k) => cv[t][k] + TY.reduce((a, f) => a + cv[f][k] * gain(f, t), 0));
      let avgN = 0,
        avgC = 0;
      for (const crit of [true, false]) {
        crit ? q.c.add('CriticalStrike') : q.c.delete('CriticalStrike');
        for (const t of TY) {
          const y = o.types[t];
          y.base = base[t];
          y.sum = tot[t];
          if (!tot[t][1] || pl.flag(q, 'DealNo' + t) || pl.flag(q, 'DealNoDamage')) continue;
          const nm = ['Damage', t + 'Damage', ...(ELE.has(t) ? ['ElementalDamage'] : [])],
            ic = pl.sum('I', q, ...nm),
            mo = pl.more(q, ...nm),
            lo = R0(tot[t][0] * (1 + ic / 100) * mo * pl.more(q, `Min${t}Damage`)),
            hi = R0(tot[t][1] * (1 + ic / 100) * mo * pl.more(q, `Max${t}Damage`)),
            am = scale * (crit ? mu : 1);
          // What bleeding, poison and burning are worked out from
          y[crit ? 'ownCrit' : 'own'] = [lo * am, hi * am];
          const luck =
            pl.flag(qs, 'LuckyHits') ||
            (ELE.has(t) && pl.flag(qs, 'ElementalLuckHits')) ||
            (crit && pl.flag(qs, 'CritLucky')) ||
            (!crit && t === 'Lightning' && pl.flag(qs, 'LightningNoCritLucky'))
              ? 1
              : Math.min(100, pl.sum('B', qs, t + 'LuckyHitsChance', 'LuckyHitsChance')) / 100;
          let a = (((lo + hi) / 2) * (1 - luck) + ((lo + 2 * hi) / 3) * luck) * am;
          // the enemy
          let res;
          if (t === 'Physical') {
            let ar = en.over(null, 'Armour') ?? Math.max(0, en.sum('B', null, 'Armour') * en.mod(null, 'Armour'));
            if (en.c.has('ArmourFullyBroken') || pl.flag(q, 'IgnoreEnemyArmour')) ar = 0;
            const red = ar ? (ar / (ar + a * 10)) * 100 : 0;
            res = pl.flag(q, 'IgnoreEnemyPhysicalDamageReduction')
              ? 0
              : Math.min(
                  75,
                  Math.max(
                    -100,
                    en.sum('B', null, 'PhysicalDamageReduction') +
                      pl.sum('B', q, 'EnemyPhysicalDamageReduction') +
                      red * (1 - Math.min(1, pl.sum('B', q, 'ChanceToIgnoreEnemyArmour') / 100)),
                  ),
                );
            if (res > 0) res *= 1 - Math.min(100, pl.sum('B', q, 'ChanceToIgnoreEnemyPhysicalDamageReduction')) / 100;
          } else {
            res =
              en.over(null, t + 'Resist') ??
              Math.min(
                75,
                (en.sum('B', null, t + 'Resist') + (ELE.has(t) ? en.sum('B', null, 'ElementalResist') : 0)) *
                  en.mod(null, t + 'Resist', ...(ELE.has(t) ? ['ElementalResist'] : [])),
              );
            const pen = pl.sum('B', q, t + 'Penetration', ...(ELE.has(t) ? ['ElementalPenetration'] : []));
            if (res > 0) res = Math.max(0, res - pen);
          }
          const ti =
              en.sum('I', q, 'DamageTaken', t + 'DamageTaken') +
              (ELE.has(t) ? en.sum('I', q, 'ElementalDamageTaken') : 0) +
              (pro ? en.sum('I', null, 'ProjectileDamageTaken') : 0),
            tm = en.more(q, 'DamageTaken', t + 'DamageTaken');
          const ef = (1 + ti / 100) * tm * (1 - res / 100);
          a *= ef;
          if (crit) {
            avgC += a;
            y.crit = a;
          } else {
            avgN += a;
            Object.assign(y, { lo: lo * ef * scale, hi: hi * ef * scale, avg: a, inc: ic, more: mo, res, taken: (1 + ti / 100) * tm, rl: lo, rh: hi });
          }
        }
      }
      q.c.delete('CriticalStrike');
      o.hitN = avgN;
      o.hitC = avgC;
      o.hit = avgN * (1 - cc / 100) + (avgC * cc) / 100;
      o.avg = (o.hit * o.hc) / 100;
    }
    const O = passes.map((p) => p.o),
      n = O.length,
      WM = Object.entries(FL).reduce(
        (a, [k, v]) => (/^(Weapon|Sword|Mace|Axe|Bow|Claw|Crossbow|Dagger|Flail|Quarterstaff|Spear|Staff|Talisman|Unarmed|Wand)/.test(k) ? a | v : a),
        0,
      );
    let sp = both ? (O[0].sp && O[1].sp ? 2 / (1 / O[0].sp + 1 / O[1].sp) : 0) : O[0].sp;
    const mean = (k) => O.reduce((a, o) => a + o[k], 0) / n,
      comb = both && sd.combinesHitsWhenDualWielding;
    let mult = pl.mod(qs, 'DPS') * (is('Slam') && !sd.cannotCauseAftershock ? 1 + pl.sum('B', qs, 'AftershockChance') / 100 : 1);
    if (both && sd.doubleHitsWhenDualWielding) mult *= 2;
    const hto = sd.hitTimeOverride || sd.maxHitRatePerEnemy ? Math.max(sd.hitTimeOverride || 0, sd.maxHitRatePerEnemy || 0) : 0,
      hs = hto ? 1 / hto : hitMul && sp ? 1 / Math.max(hitMul / sp, sd.minChannelTime || 0) : sp,
      avg = !hits ? 0 : comb ? O.reduce((a, o) => a + o.avg, 0) : mean('avg'),
      hitDps = avg * hs * mult;
    const over = !OT
      ? []
      : overTime({
          pl,
          en,
          sd,
          F: FL,
          K: KW,
          q: qs,
          passes,
          causes: hits ? true : sd.fakeHitAilment,
          rate: hs,
          use: sp,
          cd: O[0].cd,
          mult,
          two: both,
          together: comb || sd.doubleHitsWhenDualWielding,
          level: lvl,
          table: OT.threshold,
          weapons: WM,
        });
    // The parts of the skill that come with the first one
    if (OT?.join[s.n] && !setI && !opt.part)
      for (const k of OT.join[s.n]) {
        const z = calc(b, i, k, { ...opt, part: 1 });
        for (const o of z?.over || []) {
          const j = over.findIndex((y) => y.k === o.k && y.type === o.type);
          const n = { ...o, part: g.s[k].n };
          // Only the strongest poison, bleeding or burning counts
          if (j < 0) over.push(n);
          else if (o.dps > over[j].dps) over[j] = n;
        }
      }
    const dps = hitDps + over.reduce((a, o) => a + o.dps, 0);
    const ty = TY.map((t) => [t, O.reduce((a, o) => a + ((o.types[t].avg || 0) * (1 - o.cc / 100) + ((o.types[t].crit || 0) * o.cc) / 100), 0)]).filter(
        (x) => x[1] > 0.005,
      ),
      tt = ty.reduce((a, x) => a + x[1], 0);
    return {
      level: L + 1,
      plus,
      stage,
      stMax,
      cond: C0(pl, en),
      hitMul,
      dps, // everything together
      hitDps,
      over,
      each: avg * mult + over.reduce((a, o) => a + o.use, 0), // what one use does in the end
      avg,
      hits: !!hits,
      hit: mean('hit'),
      sp: hs,
      use: sp, // how often you use it, which is not always how often it hits
      takes: mean('takes'), // seconds that one use keeps you busy
      cc: mean('cc'),
      mu: mean('mu'),
      hc: mean('hc'),
      mult,
      ownTime: !!g.aT,
      comb,
      twice: both && !!sd.doubleHitsWhenDualWielding,
      both,
      passes: passes.map((p) => ({ n: p.n, x: p.x, q: p.q, ...p.o })),
      types: ty.map((x) => [x[0], x[1] / tt]),
      bm,
      set,
      sets: g.s,
      un: ga.un,
      seen: pl.seen,
      pl,
      en,
      lvl,
      maxR,
      attack,
      cd: O[0].cd,
      conv: C,
      w,
      C: sd,
      showHit: !!sd.showAverage,
    };
  }
  // The parts of one number, for "show the working"
  const C0 = (pl, en) => ({ on: [...pl.c], foe: [...en.c] });
  const why = (r, t, k, ...names) => whyFor(r, t, r.passes[k]?.q || r.passes[0].q, ...names);
  function whyFor(r, t, q, ...names) {
    const l = [];
    for (const n of names)
      for (const m of r.pl.m.get(n) || [])
        if (m.t === t && r.pl.hit(m, q)) {
          const v = r.pl.val(m, q);
          if (v) l.push([m.src, v]);
        }
    const o = new Map();
    for (const [s, v] of l) o.set(s, t === 'M' ? ((1 + (o.get(s) || 0) / 100) * (1 + v / 100) - 1) * 100 : (o.get(s) || 0) + v);
    return [...o];
  }
  return {
    table: (k) => D.c[k],
    load,
    ready,
    counts,
    parse,
    read,
    Store,
    rnd,
    levelsFor,
    isBuff,
    at,
    weapon,
    calc,
    why,
    whyFor,
    setsOf,
    buffSkills,
    defSim,
    FOE,
    matters,
    gather,
    TY,
  };
})();

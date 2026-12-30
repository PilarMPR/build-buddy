// Defences: armour, evasion, energy shield, block, life, regeneration and resistances, with the same formulas as Path of Building.
import { Dmg } from './damage-engine.js';
import { Rules } from './rules.js';

export const Guard = (() => {
  const R = Rules,
    M = Dmg,
    G = R.G;
  const TY = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos'],
    ELE = new Set(['Fire', 'Cold', 'Lightning']),
    KIND = ['Armour', 'Evasion', 'EnergyShield', 'Ward'],
    PCS = [
      ['helmet', 'Helmet'],
      ['gloves', 'Gloves'],
      ['boots', 'Boots'],
      ['body', 'Body Armour'],
      ['w1o', 'Weapon 2'],
    ],
    MODS = {
      Armour: ['Armour', 'ArmourAndEvasion', 'Defences'],
      Evasion: ['Evasion', 'ArmourAndEvasion', 'Defences'],
      EnergyShield: ['EnergyShield', 'Defences'],
      Ward: ['Ward', 'Defences'],
    };
  let D = null,
    cache = new Map();
  const rnd = M.rnd,
    load = (d) => {
      // Game text is looked up in these, so words like "constructor" must not find anything
      for (const t of Object.values(d)) if (t && typeof t === 'object' && !Array.isArray(t)) Object.setPrototypeOf(t, null);
      // The data lists resistances with certain numbers only, such as +10%. An item can have any number
      for (const k of ['Fire', 'Cold', 'Lightning', 'Chaos'])
        for (const l of ['+#%', '#%']) if (!Array.isArray(d.l[`${l} to ${k} Resistance`])) d.l[`${l} to ${k} Resistance`] = [[k + 'Resist', 'B', '$0']];
      D = d;
      cache.clear();
    },
    ready = () => !!D && M.ready(),
    parse = (l) => M.read(D.l, cache, l);
  // The numbers of one armour piece, with the stats written on it. Lines that do not belong to the piece itself go to `rest`
  const LOC = {
    Armour: ['Armour'],
    Evasion: ['Evasion'],
    EnergyShield: ['EnergyShield'],
    Ward: ['Ward'],
    ArmourAndEvasion: ['Armour', 'Evasion'],
    EvasionAndEnergyShield: ['Evasion', 'EnergyShield'],
    ArmourAndEnergyShield: ['Armour', 'EnergyShield'],
    Defences: KIND,
  };
  function piece(it) {
    const x = R.item(it);
    if (!x) return null;
    const a = x.own ? {} : x.base?.a || {},
      isA = x.own ? /Helmet|Body Armour|Gloves|Boots|Shield|Targe|Buckler|Focus/.test(x.type) : !!x.base?.a,
      rest = [],
      flat = { Armour: 0, Evasion: 0, EnergyShield: 0, Ward: 0 },
      inc = { ...flat };
    let bf = 0,
      bi = 0;
    for (const l0 of [...x.imp, ...x.lines]) {
      const l = R.mid(l0),
        p = parse(l);
      if (!p) continue;
      for (const m of p) {
        if (isA && !m[3] && !m[4] && !m[5] && LOC[m[0]] && (m[1] === 'B' || m[1] === 'I')) {
          if (!x.own || m[0] === 'Ward') for (const k of LOC[m[0]]) (m[1] === 'B' ? flat : inc)[k] += m[2];
        } else if (isA && m[0] === 'BlockChance' && !m[5] && /Shield|Targe|Buckler/.test(x.type)) {
          if (!x.own) m[1] === 'B' ? (bf += m[2]) : (bi += m[2]);
        } else rest.push(m);
      }
    }
    const o = { name: x.name, type: x.type, rest, isA };
    if (x.own) {
      const v = x.a || (it.f ? [it.f / 2, it.f / 2, 0, 0] : [0, 0, 0, 0]);
      ['Armour', 'Evasion', 'EnergyShield'].forEach((k, i) => (o[k] = isA ? v[i] || 0 : 0));
      o.Ward = isA ? flat.Ward : 0;
      o.Block = isA ? v[3] || 0 : 0;
      o.guess = !it.a && it.f > 0;
    } else {
      for (const k of KIND) o[k] = isA ? rnd(((a[k] || 0) + flat[k]) * (1 + inc[k] / 100) * (k === 'Ward' ? 1 : 1 + x.y / 100)) : 0;
      o.Block = a.BlockChance ? Math.floor((a.BlockChance + bf) * (1 + bi / 100)) : 0;
    }
    return o;
  }
  const rew = (b, k) => (b.quest ? 0 : R.rewards.reduce((t, r) => t + ((b.done?.includes(r.i) && r.e?.[k]) || 0), 0));
  const hitCh = (ev, acc) => Math.max(Math.min(rnd((1 - (0.95 * ev) / (ev + 4 * acc)) * 100), 100), 5);
  function calc(b, opt = {}) {
    if (!ready()) return null;
    const T = R.totals(b),
      s = new M.Store(),
      en = new M.Store(),
      S = M.defSim(b);
    s.foe = en;
    en.foe = en;
    s.seen = en.seen = opt.quiet ? null : new Set();
    const B = (n, t, v, src = 'Base', g) => s.add([n, t, v, 0, 0, g], src);
    const lvl = S.l || Math.min(85, b.level),
      i = Math.min(99, Math.max(0, lvl - 1)),
      hitSize = D.c.dmg[i] * 1.5;
    s.x.Level = b.level;
    Object.assign(s.s, { Str: T.s, Dex: T.d, Int: T.i, Spirit: T.spirit, Mana: T.mana });
    B('Life', 'B', 16 + 12 * b.level, 'Your level');
    const lf = b.quest ? 20 : rew(b, 'life'),
      li = b.quest ? 5 : rew(b, 'lifeInc');
    if (lf) B('Life', 'B', lf, 'Story rewards');
    if (li) B('Life', 'I', li, 'Story rewards');
    for (const [t, k] of [
      ['Fire', 'f'],
      ['Cold', 'c'],
      ['Lightning', 'l'],
      ['Chaos', 'h'],
    ]) {
      if (k !== 'h' && T.pen) B(t + 'Resist', 'B', -T.pen, 'Story penalty at your level');
      const v = b.quest ? (k === 'h' ? 0 : 15) : rew(b, k);
      if (v) B(t + 'Resist', 'B', v, 'Story rewards');
      B(t + 'ResistMax', 'B', 75);
    }
    B('Evasion', 'B', 7);
    B('BlockChanceMax', 'B', 50);
    for (const c of ['Power', 'Frenzy', 'Endurance']) B(c + 'ChargesMax', 'B', 3);
    const put = (m, src) => (m[0][0] === '%' ? en.add([m[0].slice(1), ...m.slice(1)], src) : s.add(m, src)),
      line = (l0, src) => {
        const p = parse(R.mid(l0));
        if (p) for (const m of p) put(m, src);
      };
    for (const id of b.tree) {
      const n = G.node.get(id);
      if (!n) continue;
      const t = R.nodeText(b, n);
      for (const l of t.s) for (const y of l.split('\n')) line(y, t.name);
    }
    if (opt.lines) for (const l of opt.lines) line(l, 'Test');
    const P = {};
    for (const sl of R.SLOTS) {
      if (/^w[23]/.test(sl.id)) continue;
      const x = piece(b.gear[sl.id]);
      if (!x || R.shortLived(x)) continue;
      P[sl.id] = x;
      for (const m of x.rest) put(m, x.name);
    }
    for (const k of b.skills) {
      const g = D.g[k.n],
        pers = !!G.gem.get(k.n)?.sp;
      if (g && (pers ? !S.off.includes(k.n) : S.on.includes('@' + k.n)))
        for (const m of g) {
          const e = M.isBuff(m);
          if (/Debuff|Curse|Mark/.test(e?.effectType)) continue;
          const y = [...m];
          y[2] = M.at(y[2], Math.min(29, k.l - 1));
          put(y, k.n);
        }
      if (pers && !S.off.includes(k.n)) for (const u of k.sup) for (const m of D.s[u] || []) if (!/Debuff|Curse/.test(M.isBuff(m)?.effectType)) put(m, u);
    }
    for (const [k, v] of Object.entries(S.m || {})) k[0] === '%' ? (en.x[k.slice(2)] = v) : (s.x[k.slice(1)] = v);
    s.x.Rage = s.x.RageEffect = S.r;
    s.x.FrenzyCharge = S.f;
    s.x.PowerCharge = S.p;
    s.x.EnduranceCharge = S.n;
    s.s.EnduranceCharges = S.n;
    for (const c of S.on)
      if (c[0] === '%') en.c.add(c.slice(1));
      else if (c[0] !== '@') s.c.add(c);
    if (b.skills.some((k) => G.gem.get(k.n)?.k === 'Attack') || opt.pob) s.c.add('HitRecently');
    if (S.e !== 'n') en.c.add('RareOrUnique').add('Unique');
    s.c.add('Combat').add('Effective');
    const w = R.item(b.gear.w1m)?.type || '',
      o1 = R.item(b.gear.w1o)?.type || '';
    if (w && o1 && !/Shield|Targe|Buckler|Focus|Quiver/.test(o1)) s.c.add('DualWielding');
    if (/Shield|Targe|Buckler/.test(o1)) s.c.add('UsingShield');
    if (o1 === 'Focus') s.c.add('UsingFocus');
    if (w === 'Quarterstaff') s.c.add('UsingQuarterstaff');
    // Keystones that change the rules
    const keys = [];
    for (const m of s.m.get('Keystone') || []) {
      const t = [...G.node.values()].find((n) => n.t === 'key' && n.n === m.v);
      if (t && !b.tree.includes(t.i)) {
        keys.push(m.v);
        for (const l of t.s) line(l, m.v);
      }
    }
    if (!s.flag(null, 'NoStrBonusToLife')) B('Life', 'B', (R.has(b, "Giant's Blood") || keys.includes("Giant's Blood") ? 1 : 2) * T.s, 'Strength');
    const dbl = s.flag(null, 'DoubleBodyArmourDefence') ? 2 : 1,
      unb = s.flag(null, 'Unbreakable'),
      iron = s.flag(null, 'IronReflexes');
    for (const [id, n] of PCS) {
      const x = P[id];
      if (!x) continue;
      const z = KIND.map((k) => x[k] * (id === 'body' ? dbl * ((k === 'Armour' && unb) || (k === 'Evasion' && unb && iron) ? 2 : 1) : 1));
      KIND.forEach((k, j) => {
        s.s[`${k}On${n}`] = z[j];
        s.s[k + 'OnAllArmourItems'] = (s.s[k + 'OnAllArmourItems'] || 0) + x[k];
      });
      s.s['LowestOfArmourAndEvasionOn' + n] = Math.min(z[0], z[1]);
      const q = R.item(b.gear[id])?.base?.rs;
      if (q && !P[id].own) s.s['StrRequirementsOn' + n] = q;
    }
    // Resistances
    const res = {},
      resT = {},
      resM = {};
    for (const f of TY.slice(1))
      for (const t of TY.slice(1)) {
        const c = s.sum('B', null, `${f}ResConvertTo${t}`) / 100;
        if (c) {
          const v = (s.m.get(f + 'Resist') || [])
            .filter((m) => m.t === 'B' && m.src !== 'Story penalty at your level')
            .reduce((a, m) => a + (s.val(m, null) || 0), 0);
          if (v) B(t + 'Resist', 'B', v * c, `${f} counts for ${t}`);
        }
        const x = s.sum('B', null, `${f}MaxResConvertTo${t}`) / 100;
        if (x) {
          const v = (s.m.get(f + 'ResistMax') || []).filter((m) => m.t === 'B' && m.src !== 'Base').reduce((a, m) => a + (s.val(m, null) || 0), 0);
          if (v) B(t + 'ResistMax', 'B', v * x);
        }
      }
    for (const t of TY.slice(1)) {
      const e = ELE.has(t) ? ['ElementalResist'] : [],
        k = { Fire: 'f', Cold: 'c', Lightning: 'l', Chaos: 'h' }[t];
      resT[t] = Math.trunc(s.over(null, t + 'Resist') ?? s.sum('B', null, t + 'Resist', ...e) * Math.max(0, s.mod(null, t + 'Resist', ...e)));
      resM[t] = Math.trunc(Math.min(90, s.over(null, t + 'ResistMax') ?? s.sum('B', null, t + 'ResistMax', ...(ELE.has(t) ? ['ElementalResistMax'] : []))));
      res[t] = Math.max(-200, Math.min(resT[t], resM[t]));
      s.s[t + 'Resist'] = res[t];
    }
    // Life, armour, evasion and energy shield, including what turns one into another
    const names = ['Armour', 'Evasion', 'EnergyShield', 'Life', 'Ward'],
      N = {};
    for (const k of names) {
      const slots = {};
      if (k !== 'Life')
        for (const [id, n] of PCS)
          if (P[id]) slots[n] = P[id][k] * (id === 'body' ? dbl * ((k === 'Armour' && unb) || (k === 'Evasion' && unb && iron) ? 2 : 1) : 1);
      N[k] = { slots, glob: 0, conv: 0 };
    }
    if (s.flag(null, 'ArmourIncreasedByUncappedFireRes')) B('Armour', 'I', resT.Fire, 'Fire resistance');
    if (s.flag(null, 'EvasionRatingIncreasedByUncappedLightningRes')) B('Evasion', 'I', resT.Lightning, 'Lightning resistance');
    if (s.flag(null, 'EnergyShieldIncreasedByUncappedColdRes')) B('EnergyShield', 'I', resT.Cold, 'Cold resistance');
    const extraL = [];
    for (const k of names) {
      const o = N[k];
      o.done = o.glob;
      let conv = 0;
      const to = {};
      for (const t of [...names, 'Mana'])
        if (t !== k) {
          to[t] = Math.min(100, s.sum('B', null, `${k}ConvertTo${t}`));
          conv += to[t];
        }
      conv = Math.min(100, conv);
      let g = s.sum('B', null, ...(k === 'Life' ? ['Life'] : MODS[k])) + o.glob;
      for (const t of names)
        if (t !== k) {
          const r = (to[t] || 0) + s.sum('B', null, `${k}GainAs${t}`);
          if (!r) continue;
          for (const n in o.slots)
            if (t === 'Life') N[t].glob += (o.slots[n] * r) / 100;
            else N[t].slots[n] = (N[t].slots[n] || 0) + (o.slots[n] * r) / 100;
          if (k === 'Life') N[t].glob += rnd((g * r) / 100);
          else N[t].glob += (g * r) / 100;
        }
      for (const n in o.slots) o.slots[n] *= 1 - conv / 100;
      o.base = g * (1 - conv / 100);
      if (k === 'Life' && o.glob) extraL.push(o.glob);
    }
    for (const k of names) N[k].base += N[k].glob - N[k].done;
    if (KIND.some(() => N.EnergyShield.base > 0 || Object.values(N.EnergyShield.slots).some((v) => v > 0))) s.c.add('HaveEnergyShield');
    const mg = (q, l) => (1 + s.sum('I', q, ...l) / 100) * s.more(q, ...l),
      out = {};
    for (const k of KIND) {
      let v = 0;
      for (const n in N[k].slots) v += N[k].slots[n] * mg({ slot: n }, MODS[k]);
      v += N[k].base * mg(null, MODS[k]) + s.sum('B', null, k + 'Total');
      out[k] = Math.max(0, rnd(v));
    }
    if (s.flag(null, 'CannotHaveES')) out.EnergyShield = 0;
    let life = Math.max(1, rnd(N.Life.base * (1 + s.sum('I', null, 'Life') / 100) * s.more(null, 'Life') + s.sum('B', null, 'LifeTotal')));
    const ci = s.flag(null, 'ChaosInoculation'),
      lifeCI = life;
    if (ci) life = 1;
    s.s.Life = life;
    s.s.Ward = out.Ward;
    s.s.MaximumEnergyShield = out.EnergyShield;
    // Avoiding hits
    const oSh = P.w1o,
      bmax = Math.min(90, s.over(null, 'BlockChanceMax') ?? s.sum('B', null, 'BlockChanceMax')),
      acc = rnd(en.sum('B', null, 'Accuracy') + accAt(i)) * (en.mod(null, 'Accuracy') || 1);
    let block = s.flag(null, 'CannotBlockAttacks')
      ? 0
      : Math.min(bmax, rnd(((oSh?.Block || 0) + s.sum('B', null, 'BlockChance')) * (1 + s.sum('I', null, 'BlockChance') / 100) * s.more(null, 'BlockChance')));
    const luck = s.flag(null, 'BlockChanceIsLucky');
    const blockE = luck ? (1 - (1 - block / 100) ** 2) * 100 : block;
    let ev = s.flag(null, 'CannotEvade')
      ? 0
      : Math.max(0, Math.min(95, (100 - (hitCh(out.Evasion, acc) - s.sum('B', null, 'EvadeChance')) * en.mod(null, 'HitChance')) * s.mod(null, 'EvadeChance')));
    let mx = null;
    s.each('X', null, ['EvadeChanceMax'], (v) => (mx = Math.max(mx ?? 0, v)));
    if (mx != null) ev = Math.min(ev, mx);
    if (s.flag(null, 'UnluckyEvade')) ev = (ev * ev) / 100;
    const dr =
      s.sum('B', null, 'DeflectionRating') +
      ((out.Evasion * s.sum('B', null, 'EvasionGainAsDeflection') + out.Armour * s.sum('B', null, 'ArmourGainAsDeflection')) / 100) *
        s.mod(null, 'DeflectionRating');
    let dc = dr < 1 ? 0 : Math.max(0, Math.min(95, 100 - rnd((acc / (acc + dr * 0.12)) * 150 - 50)));
    if (s.flag(null, 'DeflectIsLucky')) dc = (1 - (1 - dc / 100) ** 2) * 100;
    const de = Math.max(0, Math.min(100, 40 + s.sum('B', null, 'DeflectEffect')));
    // How much of each kind of damage gets through
    s.s.DeflectChance = dc;
    const app = {},
      flat = {},
      taken = {},
      shift = {},
      cap = {};
    let dd = 0;
    s.each('X', null, ['ArmourDefense'], (v) => (dd = Math.max(dd, v)));
    for (const t of TY) {
      const e = ELE.has(t);
      app[t] =
        (out.Armour *
          (1 + dd / 100) *
          ((t === 'Physical' ? 100 : 0) + s.sum('B', null, `ArmourAppliesTo${t}DamageTaken`, ...(e ? ['ArmourAppliesToElementalDamageTaken'] : [])))) /
          100 +
        (out.Evasion * s.sum('B', null, `EvasionAppliesTo${t}DamageTaken`)) / 100 +
        (out.EnergyShield * s.sum('B', null, `EnergyShieldAppliesTo${t}DamageTaken`)) / 100;
      cap[t] = 90;
      s.each('X', null, [t + 'DamageReductionMax'], (v) => (cap[t] = v));
      flat[t] = Math.min(cap[t], Math.max(0, s.sum('B', null, t + 'DamageReduction', ...(e ? ['ElementalDamageReduction'] : []))));
      const n = [
          'DamageTaken',
          t + 'DamageTaken',
          'DamageTakenWhenHit',
          t + 'DamageTakenWhenHit',
          ...(e ? ['ElementalDamageTaken', 'ElementalDamageTakenWhenHit'] : []),
        ],
        q = { f: 0 };
      taken[t] = {
        m: Math.max(0, (1 + s.sum('I', q, ...n) / 100) * s.more(q, ...n)),
        add: s.sum('B', q, ...n) + s.sum('B', { f: 1 }, t + 'DamageTakenFromAttacks') / 2,
      };
      const z = {};
      let tot = 0;
      for (const u of TY)
        if (u !== t) {
          const v = s.sum(
            'B',
            null,
            `${t}DamageTakenAs${u}`,
            `${t}DamageFromHitsTakenAs${u}`,
            ...(e ? [`ElementalDamageTakenAs${u}`, `ElementalDamageFromHitsTakenAs${u}`] : []),
          );
          if (v) {
            z[u] = v;
            tot += v;
          }
        }
      const f = tot > 100 ? 100 / tot : 1;
      for (const u in z) z[u] *= f;
      z[t] = 100 - Math.min(100, tot);
      shift[t] = z;
    }
    const pool = (t) => {
        const by = Math.min(100, Math.max(0, s.sum('B', null, t + 'EnergyShieldBypass'))) / 100,
          mom = Math.min(100, s.sum('B', null, 'DamageTakenFromManaBeforeLife', t + 'DamageTakenFromManaBeforeLife')) / 100,
          k = t === 'Chaos' ? 2 : 1;
        let p = life;
        if (mom >= 1) p = life + T.mana;
        else if (mom) {
          const q = (T.mana / mom) * (1 - mom);
          p = Math.max(life - q, 0) + Math.min(life, q) / (1 - mom);
        }
        if (by >= 1) return p;
        if (by > 0) {
          const q = ((out.EnergyShield / (1 - by)) * by) / k;
          return Math.max(p - q, 0) + Math.min(p, q) / by;
        }
        return p + out.EnergyShield / k;
      },
      wd = s.sum('B', null, 'WardBypass') ? 0 : out.Ward,
      pools = {};
    for (const t of TY) pools[t] = pool(t) + wd;
    // Damage left from a hit of size x, and the share of the pool it takes
    const cut = (t, x) => {
        const a = app[t];
        return Math.min(cap[t], (a ? (100 * a) / (a + 10 * x) : 0) + flat[t]);
      },
      hit = (t, x) => {
        let share = 0,
          dmg = 0;
        for (const u in shift[t]) {
          const p = (x * shift[t][u]) / 100;
          if (!p && !taken[u].add) continue;
          const r = u === 'Physical' ? 0 : res[u],
            d = Math.max(0, p * (1 - cut(u, p) / 100) * (1 - r / 100) + taken[u].add) * taken[u].m;
          dmg += d;
          share += d / pools[u];
        }
        return { dmg, share };
      },
      max = (t) => {
        if (hit(t, 1e7).share < 1) return Infinity;
        let a = 0,
          z = 1e7;
        for (let k = 0; k < 60; k++) {
          const m = (a + z) / 2;
          hit(t, m).share < 1 ? (a = m) : (z = m);
        }
        return Math.round(a);
      };
    // Life back
    const rrm = s.mod(null, 'LifeRecoveryRate'),
      reg0 = s.flag(null, 'NoLifeRegen') ? 0 : s.sum('B', null, 'LifeRegen') + (life * s.sum('B', null, 'LifeRegenPercent')) / 100,
      rin = s.sum('I', null, 'LifeRegen', 'LifeRecoveryRate'),
      regen = rnd(reg0 * (1 + rin / 100) * s.more(null, 'LifeRegen', 'LifeRecoveryRate'), 1),
      deg = s.sum('B', null, 'LifeDegen') + (life * s.sum('B', null, 'LifeDegenPercent')) / 100;
    const esR = s.flag(null, 'NoEnergyShieldRecharge')
        ? 0
        : rnd(out.EnergyShield * 0.125 * (1 + s.sum('I', null, 'EnergyShieldRecharge') / 100) * s.more(null, 'EnergyShieldRecharge'), 1),
      esD = (4 + s.sum('B', null, 'EnergyShieldRechargeFaster')) / (1 + s.sum('I', null, 'EnergyShieldRechargeFaster') / 100);
    const st =
      ((ci ? lifeCI : life) + s.sum('B', null, 'StunThreshold') + Math.floor((out.EnergyShield * s.sum('B', null, 'StunThresholdFromEnergyShield')) / 100)) *
      (1 + s.sum('I', null, 'StunThreshold') / 100) *
      s.more(null, 'StunThreshold');
    const avoid = { ev, dc, de, block: blockE, be: 100 - s.sum('B', null, 'BlockEffect') },
      through = (1 - ev / 100) * (1 - ((blockE / 100) * avoid.be) / 100) * (1 - (dc * de) / 1e4);
    const r = {
      life,
      es: out.EnergyShield,
      ward: out.Ward,
      armour: out.Armour,
      evasion: out.Evasion,
      res,
      resT,
      resM,
      block,
      bmax,
      ev,
      dr,
      dc,
      de,
      acc,
      regen,
      netRegen: rnd(regen - deg, 1),
      recoup: s.sum('B', null, 'LifeRecoup'),
      esR,
      esD,
      stun: st,
      pools,
      app,
      through,
      max: {},
      hit,
      cut,
      lvl,
      hitSize,
      boss: hitSize * 4,
      ci,
      s,
      P,
      keys,
      seen: s.seen,
      onKill: s.sum('B', null, 'LifeOnKill'),
      onHit: s.sum('B', null, 'LifeOnHit'),
      leech: s.sum('B', null, 'PhysicalDamageLifeLeech', 'DamageLifeLeech'),
      guess: Object.values(P).some((x) => x.guess),
      move: rnd((s.mod(null, 'MovementSpeed') - 1) * 100),
    };
    for (const t of TY) r.max[t] = max(t);
    return r;
  }
  let ACC = null;
  const accAt = (i) => (ACC ||= M.table('acc'))[i];
  const TW = { Physical: 0.5, Fire: 0.5 / 3, Cold: 0.5 / 3, Lightning: 0.5 / 3 };
  // Toughness: how much raw damage, thrown at you in hits of this size, it takes on average to bring you down. Half physical, half shared by the three elements.
  // `sec` seconds of regeneration count as extra life
  function tough(r, size, sec = 0) {
    let sh = 0;
    for (const t in TW) sh += TW[t] * r.hit(t, size).share;
    sh *= r.through;
    const p = r.life + r.es + r.ward,
      k = 1 + (Math.max(0, r.netRegen) * sec) / Math.max(1, p);
    return sh > 1e-9 ? (size / sh) * k : 1e9;
  }
  const score = (r) => {
    const a = tough(r, r.hitSize, 8),
      b = tough(r, r.boss, 4),
      m = Object.keys(TW).reduce((t, k) => t + TW[k] * Math.min(r.max[k], 1e7), 0);
    return Math.cbrt(a * b * m);
  };
  return { load, ready, calc, piece, parse, tough, score, TY, TW, KIND, PCS };
})();

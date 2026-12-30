// The Damage screen: every skill's numbers, the fight they are worked out for, the working, and what would raise them
import { Dmg } from '../engine/damage-engine.js';
import { Ideas } from '../engine/ideas.js';
import { Rules } from '../engine/rules.js';

export const Damage = (() => {
  const R = Rules,
    G = R.G,
    esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const f1 = (x) => (x >= 1000 ? Math.round(x).toLocaleString('en') : x >= 100 ? String(Math.round(x)) : (Math.round(x * 10) / 10).toString()),
    f2 = (x) => (Math.round(x * 100) / 100).toString(),
    pc = (x) => f1(x) + '%';
  const LAB = {
    '%Shocked': 'The enemy is shocked',
    '%Frozen': 'The enemy is frozen',
    '%Chilled': 'The enemy is chilled',
    '%Ignited': 'The enemy is on fire',
    '%Burning': 'The enemy is burning',
    '%Bleeding': 'The enemy is bleeding',
    '%Poisoned': 'The enemy is poisoned',
    '%Blinded': 'The enemy is blinded',
    '%LowLife': 'The enemy is below 35% life',
    '%ArmourFullyBroken': 'The enemy’s armour is fully broken',
    '%HeavyStunned': 'The enemy is heavily stunned',
    '%Isolated': 'No other enemy is near it',
    '%Immobilised': 'The enemy cannot move',
    '%Pinned': 'The enemy is pinned',
    '%Dazed': 'The enemy is dazed',
    '%Electrocuted': 'The enemy is electrocuted',
    '%Marked': 'You marked the enemy',
    '%Cursed': 'You cursed the enemy',
    '%Maimed': 'The enemy is maimed',
    '%Hindered': 'The enemy is hindered',
    '%Intimidated': 'The enemy is intimidated',
    '%EnemyInPresence': 'The enemy is close to you',
    '%Stunned': 'The enemy is stunned',
    '%Scorched': 'The enemy is scorched',
    '%Brittle': 'The enemy is brittle',
    '%Sapped': 'The enemy is sapped',
    '%Moving': 'The enemy is moving',
    '%BleedAggravated': 'The bleeding is aggravated',
    '%Slowed': 'The enemy is slowed',
    CritRecently: 'You landed a critical hit in the last 4 seconds',
    CritInPast8Sec: 'You landed a critical hit in the last 8 seconds',
    KilledRecently: 'You killed something in the last 4 seconds',
    KilledShockedLast3Seconds: 'You killed a shocked enemy in the last 3 seconds',
    FrozenEnemyRecently: 'You froze an enemy in the last 4 seconds',
    ShockedEnemyRecently: 'You shocked an enemy in the last 4 seconds',
    IgnitedEnemyRecently: 'You set an enemy on fire in the last 4 seconds',
    ChilledEnemyRecently: 'You chilled an enemy in the last 4 seconds',
    HitMeleeRecently: 'You landed a melee hit in the last 4 seconds',
    HitProjectileRecently: 'You hit with a projectile in the last 4 seconds',
    CastSpellRecently: 'You cast a spell in the last 4 seconds',
    BlockedRecently: 'You blocked in the last 4 seconds',
    ParriedRecently: 'You parried in the last 4 seconds',
    BeenHitRecently: 'You were hit in the last 4 seconds',
    StunnedRecently: 'You were stunned in the last 4 seconds',
    SummonedTotemRecently: 'You placed a totem in the last 4 seconds',
    UsedSkillFromReadyStanceRecently: 'You used a skill from Ready Stance in the last 4 seconds',
    UsedWarcryRecently: 'You used a warcry in the last 4 seconds',
    Surrounded: 'You are surrounded',
    LowLife: 'You are below 35% life',
    FullLife: 'You are at full life',
    LowMana: 'You are below 35% mana',
    FullMana: 'You are at full mana',
    Moving: 'You are moving',
    Moved2m: 'You moved at least 2 metres just before',
    Stationary: 'You are standing still',
    Leeching: 'You are leeching',
    LeechingLife: 'You are leeching life',
    UsingLifeFlask: 'Your life flask is working',
    UsedLifeFlaskInPast8Sec: 'You used a life flask in the last 8 seconds',
    UsingManaFlask: 'Your mana flask is working',
    UsedManaFlaskInPast8Sec: 'You used a mana flask in the last 8 seconds',
    UsingFlask: 'A flask is working',
    UsingCharm: 'A charm is working',
    Channelling: 'You are channelling',
    PerfectTiming: 'You release it with perfect timing',
    Empowered: 'A warcry or another skill empowers this attack',
    Readied: 'You use it from Ready Stance',
    OpeningBlow: 'It is the first hit on this enemy',
    EnemyHigherLifePercent: 'The enemy has a higher share of its life left than you',
    HaveTotem: 'You have a totem out',
    Shapeshifted: 'You are shapeshifted',
    CompanionInPresence: 'Your companion is near you',
    FullEnergyShield: 'Your energy shield is full',
    BlazingCritical: 'Blazing Critical is ready',
    FinalStrike: 'It is the final strike of the combo',
    Sprinting: 'You are sprinting',
    EnemyInPresence: 'An enemy is close to you',
    AffectedByHerald: 'A Herald is on',
    AffectedByHeraldofAsh: 'Herald of Ash is on',
    AffectedByHeraldofIce: 'Herald of Ice is on',
    AffectedByHeraldofBlood: 'Herald of Blood is on',
    AffectedByHeraldofThunder: 'Herald of Thunder is on',
    AffectedByHeraldofPlague: 'Herald of Plague is on',
  };
  const NUMS = {
    '#ComboStacks': ['Combo built up', 30],
    '#MinionPresenceCount': ['Minions near you', 50],
    '#ChannellingTime': ['Seconds you channel', 10],
    '#SecondsSinceInevitableCrit': ['Seconds since your last sure critical hit', 20],
    '%#PoisonStacks': ['Poisons on the enemy', 50],
    '#DifferentElementalSkillUsedRecently': ['Different elemental skills used in the last 4 seconds', 3],
    '#NearbyEnemies': ['Enemies near you', 50],
    '#WarcryPower': ['Warcry power', 50],
  };
  const LINE = /^[%#]*[A-Za-z0-9]{2,40}$/;
  function cleanSim(o) {
    if (!o || typeof o !== 'object') return null;
    const n = (v, a, b) => {
        v = Math.round(+v);
        return Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : a;
      },
      l = (a) => [...new Set((Array.isArray(a) ? a : []).map(String))],
      s = {
        e: ['n', 'b', 'p'].includes(o.e) ? o.e : 'n',
        l: n(o.l, 0, 100),
        r: n(o.r, 0, 100),
        f: n(o.f, 0, 20),
        p: n(o.p, 0, 20),
        n: n(o.n, 0, 20),
        s: n(o.s, 0, 30),
        x: n(o.x, 0, 12),
        k: String(o.k ?? '').slice(0, 80),
        on: l(o.on)
          .filter((x) => x in LAB || (x[0] === '@' && G.gem.has(x.slice(1))))
          .slice(0, 40),
        off: l(o.off)
          .filter((x) => G.gem.has(x))
          .slice(0, 20),
        m: {},
      };
    for (const k in NUMS) if (+o.m?.[k] > 0) s.m[k] = n(o.m[k], 0, NUMS[k][1]);
    return s;
  }

  const val = (r) => (r && !r.bad ? r.dps : 0),
    has = (b, res) => b.skills.map((s, i) => [i, res ? res[i] : Dmg.calc(b, i, 0, { quiet: 1 })]).filter(([, r]) => Dmg.counts(r));
  // "res" is what Dmg.calc() gave for each skill, when the caller has it already
  function main(b, res) {
    const h = has(b, res);
    if (!h.length) return -1;
    const m = Ideas.mainOf(b);
    return h.some((x) => x[0] === m) ? m : h.sort((a, c) => c[1].dps - a[1].dps)[0][0];
  }
  // What one change does to a skill, in percent
  function pct(b, c, i, j = i, x = 0) {
    const a = val(Dmg.calc(b, i, x, { quiet: 1, smooth: 1 })),
      z = val(Dmg.calc(c, j, x, { quiet: 1, smooth: 1 }));
    return a ? (z / a - 1) * 100 : null;
  }
  const mod = (b, o) => ({ ...b, ...o }),
    withSkill = (b, i, f) => mod(b, { skills: b.skills.map((s, k) => (k === i ? { ...s, ...f(s) } : s)) });
  // The build after one change, and the skill it matters for
  function apply(b, x) {
    if (!x) return null;
    let i = main(b),
      c = null;
    if (x.op === 'sup' && b.skills[x.i]) {
      i = x.i;
      c = withSkill(b, i, (s) => ({ sup: [...s.sup, x.n] }));
    } else if (x.op === 'swap' && b.skills[x.i]) {
      i = x.i;
      c = withSkill(b, i, (s) => ({ sup: s.sup.map((n, k) => (k === x.j ? x.n : n)) }));
    } else if (x.op === 'lvl' && b.skills[x.i]) {
      i = x.i;
      c = withSkill(b, i, () => ({ l: x.l }));
    } else if (x.op === 'gear') {
      const g = { ...b.gear, [x.s]: x.it };
      if (x.s === 'w1m' && R.TWO?.includes(R.item(x.it)?.type)) delete g.w1o;
      c = mod(b, { gear: g });
    } else if (x.op === 'rune') c = mod(b, { gear: { ...b.gear, [x.s]: { ...b.gear[x.s], r: [...(b.gear[x.s].r || []), x.n] } } });
    else if (x.op === 'take') {
      c = mod(b, { tree: [...b.tree], opt: { ...b.opt } });
      R.take(c, x.id);
    }
    return c && { c, i };
  }
  function effect(b, x) {
    if (!Dmg.ready()) return null;
    const a = apply(b, x);
    if (!a || a.i < 0) return null;
    const p = pct(b, a.c, a.i);
    return p == null || Math.abs(p) < 0.5 ? null : { p, n: b.skills[a.i].n };
  }
  const say = (e) => (e ? `${e.p > 0 ? '+' : '−'}${f1(Math.abs(e.p))}% ${e.n} damage` : '');

  // Every passive at most n points away
  function within(b, n0) {
    const dist = new Map(),
      own = new Set(b.tree);
    let q = [...b.tree.filter((z) => !G.node.get(z).a)];
    if (!q.length) q = [...G.node.values()].filter((n) => !n.a && R.path(b, n.i)?.length === 1).map((n) => (dist.set(n.i, 1), n.i));
    for (let d = dist.size ? 2 : 1; d <= n0 && q.length; d++) {
      const nx = [];
      for (const a of q)
        for (const y of G.near.get(a)) {
          const n = G.node.get(y);
          if (own.has(y) || dist.has(y) || n.a || !R.visible(b, n)) continue;
          dist.set(y, d);
          nx.push(y);
        }
      q = nx;
    }
    return dist;
  }
  // What would raise this skill most, worked out by trying each one
  function raise(b, i, x) {
    const s = b.skills[i],
      g = G.gem.get(s.n),
      tier = b.level < 16 ? 1 : b.level < 33 ? 2 : b.level < 53 ? 3 : 5,
      fam = new Set(s.sup.map((n) => G.gem.get(n)?.f)),
      sup = [];
    const T = R.totals(b);
    if (s.sup.length < (s.k || 5))
      for (const u of G.gems)
        if (u.s && u.t && u.t <= tier && !fam.has(u.f) && R.works(u, g) && !R.lacks(b, u.n, 1, T, s).length) {
          const p = pct(
            b,
            withSkill(b, i, (z) => ({ sup: [...z.sup, u.n] })),
            i,
            i,
            x,
          );
          if (p > 0.5) sup.push({ n: u.n, d: u.d, p });
        }
    const seen = new Map();
    for (const u of sup.sort((a, c) => c.p - a.p)) {
      const k = G.gem.get(u.n).f;
      if (!seen.has(k) && ![...seen.values()].some((z) => / Attunement$/.test(z.n) && / Attunement$/.test(u.n) && Math.abs(z.p - u.p) < 0.1)) seen.set(k, u);
    }
    const dist = within(b, 6);
    const pas = [];
    for (const [id] of dist) {
      const n = G.node.get(id);
      if (n.t === 'attr' || n.t === 'jewel' || n.t === 'key') continue;
      const w = R.path(b, id);
      if (!w?.length) continue;
      const c = mod(b, { tree: [...b.tree, ...w] }),
        p = pct(b, c, i, i, x);
      if (p > 0.3 && p - (w.length > 1 ? pct(b, mod(b, { tree: [...b.tree, ...w.slice(0, -1)] }), i, i, x) : 0) > 0.2)
        pas.push({ id, w, p, each: p / w.length, c: w.length });
    }
    pas.sort((a, c) => c.each - a.each);
    const out = [];
    const txt = (a) => R.nodeText(b, G.node.get(a.id)).s.join();
    for (const a of pas) {
      if (out.some((o) => txt(o) === txt(a)) || out.some((o) => o.w.includes(a.id) || (a.w.includes(o.id) && o.each >= a.each))) continue;
      out.push(a);
      if (out.length === 5) break;
    }
    const lv =
      s.l < 20
        ? pct(
            b,
            withSkill(b, i, () => ({ l: s.l + 1 })),
            i,
            i,
            x,
          )
        : null;
    return { sup: [...seen.values()].slice(0, 5), pas: out, lv, req: R.REQ[s.l] };
  }

  const overName = (o) => (o.k === 'Skill' ? `${o.type} damage over time` : o.name);
  // The one total, split into hits and everything over time
  function where(r) {
    if (!r.over.length) return '';
    const secs = (o) => (o.lasts ? `${f1(o.lasts)} s` : '–');
    const one = (t, v, chance, lasts, note) =>
      `<tr><th scope="row">${t}${note ? `<small>${note}</small>` : ''}</th><td>${f1(v)}</td><td>${chance}</td><td>${lasts}</td></tr>`;
    const note = (o) =>
      [
        o.part && esc(o.part),
        o.k !== 'Skill' && o.max === 1 && o.active < 0.995 && `On the enemy ${f1(o.active * 100)}% of the time`,
        o.max > 1 && `${f1(o.active)} at once`,
        o.k === 'Skill' && 'While it is on the enemy',
        o.worse > 1 && 'Twice as strong now',
      ]
        .filter(Boolean)
        .join('. ');
    const some = r.over.filter((o) => o.k !== 'Skill' && o.max === 1).map((o) => o.name.toLowerCase());
    return `<h2 class="mt" id="over">Where it comes from</h2><div class="scrl"><table class="dt"><thead><tr><th scope="col">Part</th><th scope="col">Per second</th><th scope="col">Chance</th><th scope="col">Lasts</th></tr></thead><tbody>${
      r.hits ? one('Hits', r.hitDps, pc(r.hc), '–', '') : ''
    }${r.over.map((o) => one(overName(o), o.dps, pc(o.chance), secs(o), note(o))).join('')}</tbody></table></div>${
      some.length ? `<p class="sub">An enemy can have more than one, but only the strongest ${some.join(' and the strongest ')} hurts it.</p>` : ''
    }`;
  }

  // The working, row by row. Row numbers let one line point at another, like cells in a spreadsheet
  function sheet(r) {
    const P = r.passes,
      rows = [],
      two = P.length > 1,
      add = (t, v, how = '', src = [], k = '') => {
        rows.push({ n: rows.length + 1, t, v: P.map(v), how, src, k });
        return rows.length;
      },
      head = (t) => rows.push({ h: t, n: rows.length + 1 }) && rows.length,
      num = () => rows.filter((x) => !x.h).length + 1;
    let n = 0;
    const row = (t, v, how = '', src = [], k = '') => {
      n++;
      rows.push({ n, t, v: P.map(v), how, src, k });
      return n;
    };
    rows.length = 0;
    const top = (t) => rows.push({ h: t });
    const src = (t, ...names) => {
        const m = new Map();
        P.forEach((_, k) => {
          for (const [s, v] of Dmg.why(r, t, k, ...names)) if (!m.has(s)) m.set(s, v);
        });
        return [...m].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
      },
      T = Dmg.TY.filter((t) => P.some((p) => p.types[t].avg)),
      rg = (a, z) => `${f1(a)} to ${f1(z)}`,
      E = new Set(['Fire', 'Cold', 'Lightning']),
      nm = (t) => (P.some((p) => p.x.any) && t === 'Fire' ? 'Elemental' : t);
    const W = Dmg.TY.filter((t) => P.some((p) => (p.types[t].w || [])[1])),
      A = Dmg.TY.filter((t) => P.some((p) => p.types[t].ad[1]));
    // Damage over time, after the hits
    const slow = (did) => {
      const parts = did ? [did] : [];
      const first = (_, k) => !k;
      for (const o of r.over) {
        const show = (v) => (_, k) => (first(_, k) ? v : '');
        const list = (l) => l.map(([s, v]) => [s, (v > 0 ? '+' : '') + pc(v)]);
        top(overName(o));
        const got = o.res || Math.abs(o.taken - 1) > 0.001;
        let l;
        if (o.k === 'Skill') {
          l = [
            row('Before bonuses', show(f1(o.base) + ' a second'), `${r.name} at gem level ${r.level}`),
            row('Increased damage, all added up', show('+' + pc(o.inc)), 'These add together'),
            row('More damage, multiplied', show('× ' + f2(o.more)), 'These multiply everything'),
          ];
        } else {
          const y = o.part ? null : r;
          l = [
            row(
              'Damage it is worked out from',
              show(f1(o.src)),
              `Your ${o.from.map((z) => z.toLowerCase()).join(' and ')} hit before the enemy’s defences, with critical hits`,
            ),
            row(`${o.name} does`, show(pc(o.share * 100) + ' a second'), 'The same for everyone'),
            row(
              'Magnitude',
              show('× ' + f2(o.size)),
              o.worse > 1
                ? 'Doubled, because the enemy moves or the bleeding is aggravated'
                : 'Only bonuses to its magnitude count here, not bonuses to damage',
              y ? list([...Dmg.whyFor(y, 'I', o.q, 'AilmentMagnitude'), ...Dmg.whyFor(y, 'M', o.q, 'AilmentMagnitude')]) : [],
            ),
          ];
          if (Math.abs(o.fast - 1) > 0.001) l.push(row('It hurts faster', show('× ' + f2(o.fast)), 'The same damage in less time'));
        }
        if (got)
          l.push(
            row(
              'The enemy lets through',
              show('× ' + f2((1 - o.res / 100) * o.taken)),
              o.res ? `${f1(o.res)}% ${o.type.toLowerCase()} resistance` : 'It takes more damage',
            ),
          );
        if (Math.abs(o.active - 1) > 0.001)
          l.push(
            row(
              o.max > 1 ? 'How many count at once' : 'How often it is there',
              show(o.max > 1 ? '× ' + f2(o.active) : pc(o.active * 100) + ' of the time'),
              `${f1(o.chance)}% chance with each hit, and it lasts ${f1(o.lasts)} seconds`,
            ),
          );
        parts.push(
          row(
            `${overName(o)}, damage per second`,
            show(f1(o.dps)),
            `${l
              .map((z) => 'Row ' + z)
              .join(' × ')
              .replace(/× Row/g, '× row')}`,
            [],
            'mid',
          ),
        );
      }
      if (r.over.length) {
        top('Together');
        row(
          'Damage per second',
          (_, k) => (k ? '' : f1(r.dps)),
          parts
            .map((z) => 'row ' + z)
            .join(' + ')
            .replace(/^row/, 'Row'),
          [],
          'end',
        );
      }
      return { rows, hands: two ? P.map((p) => p.n) : null };
    };
    if (!T.length) return slow(0);
    top(r.attack ? 'Start with the weapon' : 'Start with the spell');
    const from = [];
    for (const t of W)
      from.push(
        row(
          `${nm(t)} damage`,
          (p) => rg(...p.types[t].w),
          r.attack
            ? P.map((p) => p.x.name)
                .filter((x, i, a) => a.indexOf(x) === i)
                .join(' and ')
            : `${r.name} at gem level ${r.level}`,
        ),
      );
    for (const t of A) from.push(row(`Added ${t.toLowerCase()} damage`, (p) => rg(...p.types[t].ad), 'From passives, gear and supports', src('B', t + 'Min')));
    let mul = 0;
    if (r.attack || r.bm !== 1)
      mul = row(
        'How hard the skill hits',
        () => pc(r.bm * 100),
        `Share of weapon damage at gem level ${r.level}`,
        r.plus.map(([v, s]) => [s, `+${v} level${v === 1 ? '' : 's'}`]),
      );
    const normal = [],
      cv = Dmg.TY.some((f) => Dmg.TY.some((t) => t !== f && r.conv[f]?.[t]));
    for (const t of T) {
      top(`${nm(t)} damage`);
      const N = [t + 'Damage', ...(E.has(t) ? ['ElementalDamage'] : [])],
        conv = cv || P.some((p) => Math.abs((p.types[t].sum?.[1] || 0) - ((p.types[t].w[1] || 0) + p.types[t].ad[1]) * r.bm) > 0.05),
        b = row(
          'Before bonuses',
          (p) => rg(...(p.types[t].sum || [0, 0])),
          `Row${from.length > 1 ? 's' : ''} ${from.join(', ')}${mul ? ` × row ${mul}` : ''}${conv ? ', after damage changes type or counts as extra' : ''}`,
          src(
            'B',
            ...[
              ...new Set([
                'SkillPhysicalDamageConvertTo' + t,
                'DamageGainAs' + t,
                'SkillDamageGainAs' + t,
                'PhysicalDamageGainAs' + t,
                'SkillPhysicalDamageGainAs' + t,
                'PhysicalDamageConvertTo' + t,
              ]),
            ],
          ).map(([s, v]) => [s, pc(v)]),
        ),
        i = row(
          'Increased damage, all added up',
          (p) => '+' + pc(p.types[t].inc || 0),
          'These add together, so each one helps a little less',
          src('I', 'Damage', ...N).map(([s, v]) => [s, '+' + pc(v)]),
        ),
        m = row(
          'More damage, multiplied',
          (p) => '× ' + f2(p.types[t].more ?? 1),
          'These multiply everything, so they are the strongest kind',
          src('M', 'Damage', ...N).map(([s, v]) => [s, (v > 0 ? '+' : '') + pc(v)]),
        ),
        h = row('Your hit', (p) => rg(p.types[t].rl || 0, p.types[t].rh || 0), `Row ${b} × row ${i} × row ${m}`, [], 'mid'),
        e = row(
          t === 'Physical' ? 'Blocked by armour' : 'Blocked by resistance',
          (p) => '−' + pc(Math.max(0, p.types[t].res || 0)),
          t === 'Physical' ? 'Armour stops a bigger share of small hits' : 'Penetration and exposure lower this',
        ),
        tk = P.some((p) => Math.abs((p.types[t].taken || 1) - 1) > 0.001)
          ? row('The enemy takes more', (p) => '× ' + f2(p.types[t].taken || 1), 'For example because it is shocked')
          : 0;
      normal.push(
        row(`Average ${nm(t).toLowerCase()} hit`, (p) => f1(p.types[t].avg || 0), `Middle of row ${h}, less row ${e}${tk ? ` × row ${tk}` : ''}`, [], 'mid'),
      );
    }
    top('Critical hits and accuracy');
    const a = normal.length > 1 ? row('Normal hit, all types', (p) => f1(p.hitN), normal.map((x) => 'row ' + x).join(' + ')) : normal[0],
      mu = row(
        'Critical damage',
        (p) => '× ' + f2(p.mu),
        'Every critical hit is multiplied by this',
        src('B', 'CritMultiplier')
          .filter((x) => x[0] !== 'Base')
          .map(([s, v]) => [s, '+' + pc(v)]),
      ),
      c = row(
        'Critical hit chance',
        (p) => f2(p.cc) + '%',
        `${f2(P[0].bc)}% from the ${r.attack ? 'weapon' : 'spell'}${P[0].ci ? `, ${f1(P[0].ci)}% increased` : ''}${P[0].hc < 100 ? ', then lowered by misses' : ''}`,
        src('I', 'CritChance').map(([s, v]) => [s, '+' + pc(v)]),
      ),
      hv = row('Average hit', (p) => f1(p.hit), `Row ${a}, with row ${mu} on row ${c} of the hits`, [], 'mid');
    let av = hv;
    if (r.attack) {
      const hc = row(
        'Chance to hit',
        (p) => pc(p.hc),
        P[0].hc >= 100 && !P[0].acc ? '' : `Your accuracy is ${f1(P[0].acc)}`,
        src('B', 'Accuracy')
          .filter((x) => x[0] !== 'Base')
          .map(([s, v]) => [s, '+' + f1(v)]),
      );
      av = row('Average, with misses', (p) => f1(p.avg), `Row ${hv} × row ${hc}`, [], 'mid');
    }
    top('How often it hits');
    const own = r.attack && r.ownTime,
      sp = row(
        r.attack ? 'Attacks each second' : 'Casts each second',
        (p) => f2(p.sp),
        `${own ? 'This skill has its own attack time' : r.attack ? `The weapon does ${f2(P[0].x.rate)}${Math.abs(1 / P[0].bt / P[0].x.rate - 1) > 0.02 ? `, this skill ${f1(Math.abs(1 / P[0].bt / P[0].x.rate - 1) * 100)}% ${1 / P[0].bt > P[0].x.rate ? 'faster' : 'slower'}` : ''}` : 'Cast time'}${P[0].si ? `, plus ${f1(P[0].si)}% from your build` : ''}${P[0].cd ? `, but it needs ${f2(P[0].cd)} seconds to recharge` : ''}`,
        src('I', 'Speed').map(([s, v]) => [s, (v > 0 ? '+' : '') + pc(v)]),
      ),
      each = two
        ? row('Both hands together', (_, k) => (k ? '' : f1(r.avg) + ' a hit'), r.comb ? 'Both weapons hit at once' : 'You swing with one hand, then the other')
        : 0,
      hs =
        Math.abs(r.sp - (two ? 2 / (1 / (P[0].sp || 1) + 1 / (P[1].sp || 1)) : P[0].sp)) > 0.005
          ? row('Hits each second on one enemy', (_, k) => (k ? '' : f2(r.sp)), r.hitMul ? 'You have to charge it first' : 'This skill has its own rhythm')
          : 0,
      mm =
        Math.abs(r.mult - 1) > 0.001
          ? row('Extra hits', (_, k) => (k ? '' : '× ' + f2(r.mult)), r.twice ? 'Both weapons hit each time' : 'From the skill itself')
          : 0;
    const did = r.hits
      ? row(
          r.over.length ? 'Hits, damage per second' : 'Damage per second',
          (_, k) => (k ? '' : f1(r.hitDps)),
          `Row ${each || av} × row ${hs || sp}${mm ? ` × row ${mm}` : ''}`,
          [],
          r.over.length ? 'mid' : 'end',
        )
      : 0;
    return slow(did);
  }
  const tsv = (r, name) => {
    const s = sheet(r);
    return [
      ['Row', name, ...(s.hands || ['Value']), 'How'],
      ...s.rows.map((x) => (x.h ? ['', x.h] : [x.n, x.t, ...x.v, x.how + (x.src.length ? ` (${x.src.map((z) => z.join(' ')).join('; ')})` : '')])),
    ]
      .map((l) => l.join('\t'))
      .join('\n');
  };

  let sel = null;
  function pick(b) {
    const s = b.sim || {},
      i = b.skills.findIndex((x) => x.n === s.k);
    return i >= 0 ? i : Math.max(0, main(b));
  }
  function result(b, i, x, o) {
    const r = Dmg.calc(b, i, x, o);
    if (r && !r.bad) r.name = b.skills[i].n;
    return r;
  }
  const rage = (b) =>
    /\bRage\b/.test(
      [...b.skills.flatMap((s) => [s.n, ...s.sup].map((n) => G.gem.get(n)?.d || '')), ...b.tree.flatMap((id) => R.nodeText(b, G.node.get(id)).s)].join(' '),
    );
  function render(b, H) {
    if (!Dmg.ready())
      return `<div class="ttl"><h2>Damage</h2></div><p class="sub">${H.failed ? 'The damage numbers did not load. Reload the page to try again.' : 'Loading the damage numbers.'}</p>`;
    if (!b.skills.length)
      return '<div class="ttl"><h2>Damage</h2></div><p class="sub">Add a skill first, then its damage appears here.</p><div class="row"><button class="go" data-pick="skill">Add a skill</button></div>';
    const i = pick(b),
      S = b.sim || {},
      all = b.skills.map((s, k) => [s, k, Dmg.calc(b, k, 0, { quiet: 1 })]),
      x = Math.min(S.x || 0, Math.max(0, (Dmg.setsOf(b.skills[i].n, b, i).length || 1) - 1)),
      r = result(b, i, x),
      s = b.skills[i],
      ok = Dmg.counts(r);
    const list = `<div class="scrl"><table class="dt"><thead><tr><th scope="col">Your skills</th><th scope="col">Per second</th><th scope="col">A hit</th><th scope="col">Crit</th></tr></thead><tbody>${all.map(([z, k, q]) => `<tr${k === i ? ' class="on"' : ''}><th scope="row"><button data-act="dk" data-i="${k}"${k === i ? ' aria-current="true"' : ''}>${esc(z.n)}</button></th>${Dmg.counts(q) ? `<td>${f1(q.dps)}</td><td>${q.hits ? f1(q.avg) : '–'}</td><td>${f1(q.cc)}%</td>` : `<td colspan="3" class="lab">${q?.bad === 'weapon' ? `needs ${esc(q.need.replace(/, (?=[^,]*$)/, ' or '))}` : 'no direct hit to count'}</td>`}</tr>`).join('')}</tbody></table></div>`;
    let body = '';
    if (ok) {
      const cand = [...new Set(['%Shocked', '%ArmourFullyBroken', ...(r.over.some((o) => o.k === 'Bleed') ? ['%Moving'] : []), ...r.seen])].filter(
          (c) => c in LAB && !(S.on || []).includes(c) && !(c[0] === '%' ? r.cond.foe.includes(c.slice(1)) : r.cond.on.includes(c)),
        ),
        sim = (o) => ({ ...b, sim: { ...Dmg.defSim(b), ...o } }),
        tr = cand
          .map((c) => [c, (val(Dmg.calc(sim({ on: [...(S.on || []), c] }), i, x, { quiet: 1 })) / (r.dps || 1) - 1) * 100])
          .filter((z) => Math.abs(z[1]) >= 0.5)
          .sort((a, c) => c[1] - a[1]),
        on = (S.on || [])
          .filter((c) => c in LAB)
          .map((c) => [c, (r.dps / (val(Dmg.calc(sim({ on: S.on.filter((z) => z !== c) }), i, x, { quiet: 1 })) || 1) - 1) * 100]);
      const chk = (c, p, yes) =>
          `<label class="ck sw"><input type="checkbox" id="on-${esc(c).replace(/\W/g, '_')}" data-on="${esc(c)}"${yes ? ' checked' : ''}><span>${esc(LAB[c])} <b class="${p >= 0 ? 'up' : 'dn'}">${p >= 0 ? '+' : '−'}${f1(Math.abs(p))}%</b></span></label>`,
        nm = Object.entries(NUMS).filter(([k]) => r.seen.has(k) || S.m?.[k]),
        field = (id, l, v, max, note = '') =>
          `<label class="lab">${l}<input type="number" inputmode="numeric" min="0" max="${max}" id="sm-${id}" data-sm="${esc(id)}" value="${v}">${note}</label>`,
        cg = [
          ['f', 'Frenzy'],
          ['p', 'Power'],
          ['n', 'Endurance'],
        ].filter(([k, n]) => S[k] || r.seen.has(`#${n}Charge`) || r.seen.has(`#Removable${n}Charge`));
      const buffs = Dmg.buffSkills(b).filter((n) => n !== s.n),
        sh = sheet(r),
        kinds = Dmg.setsOf(s.n, b, i),
        lead = r.showHit || r.cd > 2;
      body = `<div class="dh"><div class="row">${kinds.length > 1 ? `<label class="lab">Part of the skill<select id="dx">${kinds.map((k, n) => `<option value="${n}"${n === x ? ' selected' : ''}>${esc(k.n)}</option>`).join('')}</select></label>` : ''}${r.stMax > 1 ? `<label class="lab">How far you charge it<select id="ds">${Array.from({ length: r.stMax }, (_, n) => `<option value="${n + 1}"${n + 1 === r.stage ? ' selected' : ''}>Stage ${n + 1} of ${r.stMax}</option>`).join('')}</select></label>` : ''}</div>
<div class="nums"><p class="hero"><b>${f1(lead ? r.each : r.dps)}</b><span>${lead ? 'damage each time you use it' : 'damage per second'}</span></p><p><b>${f1(lead ? r.dps : r.avg)}</b><span>${lead ? 'per second, if you never stop' : 'average hit'}</span></p><p><b>${f1(r.cc)}%</b><span>critical hits, × ${f2(r.mu)}</span></p><p><b>${f2(r.sp)}</b><span>hits a second</span></p><p><b>${f1(r.hc)}%</b><span>chance to hit</span></p></div>
${r.types.length > 1 ? `<div class="mix" role="img" aria-label="${r.types.map(([t, v]) => `${Math.round(v * 100)}% ${t}`).join(', ')}">${r.types.map(([t, v]) => `<i class="t${t[0]}${t[1]}" style="flex:${v}"></i>`).join('')}</div><p class="lab leg">${r.types.map(([t, v]) => `<span><i class="t${t[0]}${t[1]}"></i>${t === 'Fire' && r.passes.some((p) => p.x.any) ? 'Elemental' : t} ${Math.round(v * 100)}%</span>`).join('')}</p>` : `<p class="lab">All of it is ${r.types[0]?.[0].toLowerCase() || ''} damage.</p>`}</div>
${where(r)}<h2 class="mt">The fight</h2><div class="segs" role="group" aria-label="Enemy">${Object.entries(Dmg.FOE)
        .map(([k, v]) => `<button data-act="foe" data-v="${k}" aria-pressed="${(S.e || 'n') === k}">${v.t}</button>`)
        .join('')}</div>
<div class="fg">${field('l', 'Enemy level', r.lvl, 100)}${rage(b) || S.r ? field('r', `Rage, up to ${r.maxR}`, S.r || 0, r.maxR) : ''}${cg.map(([k, n]) => field(k, n + ' Charges', S[k] || 0, 10)).join('')}${nm.map(([k, [l, m]]) => field(k, l, S.m?.[k] || 0, m)).join('')}</div>
${on.length || tr.length ? `<p class="sub">Tick what is true in the fight. The number is what it does to ${esc(s.n)}.</p><div class="cks">${on.map(([c, p]) => chk(c, p, true)).join('')}${tr.map(([c, p]) => chk(c, p, false)).join('')}</div>` : ''}
${
  buffs.length
    ? `<div class="cks">${buffs
        .map((n) => {
          const st = !(S.off || []).includes(n) && (G.gem.get(n)?.sp || (S.on || []).includes('@' + n));
          return `<label class="ck sw"><input type="checkbox" data-buff="${esc(n)}" id="bf-${esc(n).replace(/\W/g, '_')}"${st ? ' checked' : ''}><span>${esc(n)} is active</span></label>`;
        })
        .join('')}</div>`
    : ''
}
<h2 class="mt">What would raise it most</h2><div id="raise" aria-live="polite"><p class="sub">Trying every support and nearby passive.</p></div>
<div class="ttl"><h2>The working</h2><button data-act="tsv">Copy for a spreadsheet</button></div><div class="scrl"><table class="wk"><thead><tr><th scope="col"><span class="vh">Row</span></th><th scope="col">Step</th>${(sh.hands || ['Value']).map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${sh.rows.map((z) => (z.h ? `<tr class="sec"><th colspan="${2 + (sh.hands || [1]).length}" scope="colgroup">${esc(z.h)}</th></tr>` : `<tr class="${z.k}"><td class="rn">${z.n}</td><th scope="row">${esc(z.t)}${z.how ? `<small>${esc(z.how)}</small>` : ''}${z.src.length ? `<details><summary>${z.src.length} ${z.src.length === 1 ? 'source' : 'sources'}</summary><ul>${z.src.map(([n, v]) => `<li><span>${esc(n)}</span> <b>${typeof v === 'number' ? '+' + f1(v) : esc(v)}</b></li>`).join('')}</ul></details>` : ''}</th>${z.v.map((v) => `<td>${esc(v)}</td>`).join('')}</tr>`)).join('')}</tbody></table></div>
${r.passes.some((p) => p.x.guess) ? '<p class="sub">Your weapon was saved without its exact damage numbers, so they are estimated. Enter it again on the Loot screen for exact results.</p>' : ''}
<h2 class="mt">What is not in the number</h2><p class="sub">Minions, your other skills, burning or poisoned ground, effects that spread, and how many enemies you hit at once are not counted. Item rolls count at their average, and quality is not counted.</p>${r.un.length ? `<details class="nc"><summary>${r.un.length} ${r.un.length === 1 ? 'line' : 'lines'} on your gear and passives not counted</summary><ul>${r.un.map(([l, z]) => `<li>${esc(l)} <span class="lab">${esc(z)}</span></li>`).join('')}</ul></details>` : ''}<p class="sub">The formulas are the ones Path of Building uses, the calculator experienced players trust. In ${H.test} random test builds this page gave the same answer within 1%.</p>`;
    } else
      body = `<div class="dh"><p>${r?.bad === 'weapon' ? `${esc(s.n)} needs ${esc(r.need.replace(/, (?=[^,]*$)/, ' or '))}. Choose one under Gear, and the damage appears here.` : `${esc(s.n)} does no damage by itself, or its damage does not come from your weapon or gem level in a way this page can count.`}</p>${r?.bad === 'weapon' ? '<div class="row"><a class="btn" href="#gear">Open Gear</a></div>' : ''}</div>`;
    return `<div class="ttl"><h2>Damage</h2></div>${list}<h2 class="mt" id="dt">${esc(s.n)}</h2>${body}`;
  }
  function raiseHTML(b, ACTS) {
    const i = pick(b),
      x = b.sim?.x || 0,
      s = b.skills[i],
      r = Dmg.calc(b, i, x, { quiet: 1 });
    if (!Dmg.counts(r)) return '';
    const o = raise(b, i, x),
      btn = (d, t) => {
        const j = ACTS.push(d) - 1;
        return `<button data-act="do" data-j="${j}">${t}</button>`;
      },
      free = R.totals(b),
      room = free.ptsMax - free.pts,
      mx = Math.max(1, ...o.sup.map((z) => z.p)),
      mp = Math.max(1, ...o.pas.map((z) => z.each)),
      bar = (p, m) => `<i class="gb" style="--w:${Math.round((100 * p) / m)}%"></i>`;
    return `<div class="ig"><div class="ib"><h3>Supports</h3>${o.sup.map((z) => `<div class="ir"><div><b>${esc(z.n)}</b><em class="up">+${f1(z.p)}%</em>${bar(z.p, mx)}<small>${esc(z.d.split('. ')[0].replace(/\.$/, ''))}.</small></div>${btn({ do: { op: 'sup', i, n: z.n } }, 'Add')}</div>`).join('') || `<p class="sub">${s.sup.length >= (s.k || 5) ? 'All its support sockets are used.' : 'No support you can get now raises it.'}</p>`}</div><div class="ib"><h3>Passives, best for each point</h3>${
      o.pas
        .map((z) => {
          const t = R.nodeText(b, G.node.get(z.id)),
            can = z.c <= room;
          return `<div class="ir"><div><b>${esc(t.name)}</b><em class="up">+${f1(z.p)}% for ${z.c} ${z.c === 1 ? 'point' : 'points'}</em>${bar(z.each, mp)}<small>${esc(t.s.join('. '))}</small></div>${btn({ do: { op: can ? 'take' : 'show', id: z.id } }, can ? 'Take' : 'Show')}</div>`;
        })
        .join('') || '<p class="sub">Nothing within 6 points raises it.</p>'
    }</div></div>${o.lv != null ? `<p class="sub">Gem level ${s.l + 1} would give ${o.lv >= 0 ? '+' : '−'}${f1(Math.abs(o.lv))}%${o.req > b.level ? `. You can use it from character level ${o.req}` : ''}.</p>` : ''}<p class="sub">Only damage counts here. Life, resistances and comfort matter too.</p>`;
  }
  const line = (b, i) => {
    if (!Dmg.ready()) return '';
    const r = Dmg.calc(b, i, 0, { quiet: 1 });
    if (!Dmg.counts(r)) return '';
    return `<button class="dl" data-act="dk" data-i="${i}">${r.showHit || r.cd > 2 ? `${f1(r.each)} damage a use` : `${f1(r.dps)} damage per second`}<span>See the working</span></button>`;
  };
  return { render, raiseHTML, cleanSim, effect, apply, within, rage, NUMS, say, main, pct, pick, line, tsv, result, LAB, sheet };
})();

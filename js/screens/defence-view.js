// The Defence screen: how long you last, which kind of armour is best for this build, and what would make you tougher
import { Dmg } from '../engine/damage-engine.js';
import { Guard } from '../engine/defence-engine.js';
import { Rules } from '../engine/rules.js';
import { Damage } from './damage-view.js';

export const Defence = (() => {
  const R = Rules,
    G = R.G,
    esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
  const f1 = (x) =>
      x === Infinity ? 'any' : x >= 1000 ? Math.round(x).toLocaleString('en') : x >= 100 ? String(Math.round(x)) : (Math.round(x * 10) / 10).toString(),
    pc = (x) => f1(x) + '%',
    and = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1)),
    T4 = ['Physical', 'Fire', 'Cold', 'Lightning', 'Chaos'],
    KEY = { Fire: 'f', Cold: 'c', Lightning: 'l', Chaos: 'h' };
  const calc = (b, o) => Guard.calc(b, { quiet: 1, ...o }),
    score = (b, o) => Guard.score(calc(b, o)),
    hits = (r, z = r.hitSize) => Guard.tough(r, z) / z,
    pct = (b, c, s = score(b)) => (score(c) / s - 1) * 100;
  const effect = (b, x) => {
      if (!Guard.ready() || !x || !['gear', 'rune', 'take'].includes(x.op)) return null;
      const a = Damage.apply(b, x);
      if (!a) return null;
      const p = pct(b, a.c);
      return Math.abs(p) < 0.5 ? null : { p };
    },
    say = (e) => (e ? `${f1(Math.abs(e.p))}% ${e.p > 0 ? 'tougher' : 'less tough'}` : '');

  // Which kind of armour: the best plain pieces of each kind that you can wear, in all four slots, compared as whole outfits
  const KINDS = [
    ['Armour', 'Armour', ['Armour'], [0]],
    ['Evasion', 'Evasion', ['Evasion'], [1]],
    ['Energy shield', 'EnergyShield', ['EnergyShield'], [2]],
    ['Armour and evasion', 'ArmourEvasion', ['Armour', 'Evasion'], [0, 1]],
    ['Armour and energy shield', 'ArmourES', ['Armour', 'EnergyShield'], [0, 2]],
    ['Evasion and energy shield', 'EvasionES', ['Evasion', 'EnergyShield'], [1, 2]],
  ];
  const WHY = {
    Armour: 'Armour makes every physical hit smaller. It is at its best against many small hits and does less against one huge one.',
    Evasion: 'Evasion makes some hits miss you completely. The ones that land still hurt in full, so stay out of big attacks.',
    EnergyShield: 'Energy shield is a second bar on top of your life. It fills up again by itself when nothing hits you for a few seconds.',
    ArmourEvasion: 'You get a little of both: some hits miss, and the physical ones that land are smaller.',
    ArmourES: 'You get smaller physical hits and a second bar that fills up by itself.',
    EvasionES: 'Some hits miss, and a second bar takes the ones that land. It fills up again by itself.',
  };
  const SL = ['helmet', 'body', 'gloves', 'boots'],
    TYPE = { helmet: 'Helmet', body: 'Body Armour', gloves: 'Gloves', boots: 'Boots' };
  function kinds(b, level = b.level, own = true) {
    const T = R.totals(b),
      at = [T.s, T.d, T.i],
      c0 = { ...b, level },
      out = [];
    for (const [t, k, want, need] of KINDS) {
      if (!own && need.some((i) => R.BASE[b.cls][i] < 11)) continue;
      const gear = { ...b.gear },
        items = [];
      let miss = 0,
        from = 99;
      for (const s of SL) {
        const l = G.bases.filter(
          (x) => x.t === TYPE[s] && x.a && !/^Runeforged/.test(x.n) && ['Armour', 'Evasion', 'EnergyShield'].every((z) => !!x.a[z] === want.includes(z)),
        );
        from = Math.min(from, ...l.map((x) => x.rl || 1));
        const ok = l.filter((x) => (x.rl || 1) <= level),
          fit = ok
            .filter((x) => !own || [x.rs, x.rd, x.ri].every((v, i) => (v || 0) <= at[i]))
            .sort((p, q) => want.reduce((a, z) => a + q.a[z] - p.a[z], 0))[0];
        if (!fit) {
          miss++;
          continue;
        }
        gear[s] = { k: 'r', n: fit.t + '|' + fit.n, m: [], r: [] };
        items.push({ s, n: fit.n });
      }
      if (miss) {
        if (from > level) out.push({ t, k, need, from });
        continue;
      }
      const c = { ...c0, gear },
        r = calc(c);
      out.push({ t, k, need, items, r, s: Guard.score(r), h: hits(r), bh: hits(r, r.boss) });
    }
    return out.sort((a, z) => (z.s || 0) - (a.s || 0));
  }
  // One good line of each stat that can appear at this level, tried on this build
  const STAT = [
    ['Life', /^\+\S+ to maximum Life$/, 'All armour, rings, belts and amulets'],
    ['Life regeneration', /Life Regeneration per second$/],
    ['Fire resistance', /^\+\S+ to Fire Resistance$/],
    ['Cold resistance', /^\+\S+ to Cold Resistance$/],
    ['Lightning resistance', /^\+\S+ to Lightning Resistance$/],
    ['All three resistances', /^\+\S+ to all Elemental Resistances$/],
    ['More armour', /^\+\S+ to Armour$/, 0, ['Belt']],
    ['More evasion', /^\+\S+ to Evasion Rating$/, 0, ['Ring']],
    ['Energy shield', /^\+\S+ to maximum Energy Shield$/, 0, ['Amulet']],
    ['Armour, in percent', /^\S+% increased Armour$/, 0, ['Amulet']],
    ['Evasion, in percent', /^\S+% increased Evasion Rating$/, 0, ['Amulet']],
    ['Armour against the elements', /of Armour also applies to Elemental Damage$/],
    ['Deflection', /^Gain Deflection Rating equal to/],
  ];
  const WHERE = ['Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Ring', 'Amulet'];
  let SC = null;
  function stats() {
    if (SC) return SC;
    SC = STAT.map(([t, re, , only]) => {
      const tiers = [];
      for (const ty of only || WHERE) {
        const bs = G.bases.filter((x) => x.t === ty);
        for (const m of G.mods)
          if (m.t.some((z) => re.test(z[1])) && bs.some((x) => R.okMod(m, x))) for (const z of m.t) if (re.test(z[1])) tiers.push([z[0], z[1], ty]);
      }
      return { t, tiers };
    });
    return SC;
  }
  const num = (l) => +(R.mid(l).match(/[\d.]+/) || [0])[0];
  function lines(b) {
    const s = score(b);
    return stats()
      .map(({ t, tiers }) => {
        const ok = tiers.filter((z) => z[0] <= b.level);
        if (!ok.length) return { t, from: Math.min(...tiers.map((z) => z[0])) };
        const top = Math.max(...ok.map((z) => num(z[1]))),
          x = ok.find((z) => num(z[1]) === top),
          wh = WHERE.filter((w) => ok.some((z) => z[2] === w));
        return { t, x: R.mid(x[1]), wh, p: (score(b, { lines: [x[1]] }) / s - 1) * 100 };
      })
      .sort((a, z) => (z.p ?? -9) - (a.p ?? -9));
  }
  // Nearby passives that help you stay alive, best for each point first
  function near(b) {
    const s = score(b),
      pas = [];
    for (const [id] of Damage.within(b, 6)) {
      const n = G.node.get(id);
      if (n.t === 'attr' || n.t === 'jewel' || n.t === 'key') continue;
      const w = R.path(b, id);
      if (!w?.length) continue;
      const p = pct(b, { ...b, tree: [...b.tree, ...w] }, s);
      if (p > 0.3 && p - (w.length > 1 ? pct(b, { ...b, tree: [...b.tree, ...w.slice(0, -1)] }, s) : 0) > 0.2)
        pas.push({ id, w, p, each: p / w.length, c: w.length });
    }
    pas.sort((a, z) => z.each - a.each);
    const out = [],
      txt = (a) => R.nodeText(b, G.node.get(a.id)).s.join();
    for (const a of pas) {
      if (out.some((o) => txt(o) === txt(a) || o.w.includes(a.id) || (a.w.includes(o.id) && o.each >= a.each))) continue;
      out.push(a);
      if (out.length === 5) break;
    }
    return out;
  }
  // Your other hand: a shield or buckler against what you hold now
  function shield(b) {
    const m = R.item(b.gear.w1m);
    if (!m || !R.ONE.includes(m.type)) return null;
    const T = R.totals(b),
      at = [T.s, T.d, T.i],
      o = R.item(b.gear.w1o);
    if (/Shield|Targe|Buckler/.test(o?.type || '')) return null;
    let best = null;
    for (const x of G.bases)
      if (
        /Shield|Targe|Buckler/.test(x.t) &&
        x.a &&
        !/^Runeforged/.test(x.n) &&
        (x.rl || 1) <= b.level &&
        [x.rs, x.rd, x.ri].every((v, i) => (v || 0) <= at[i])
      ) {
        const it = { k: 'r', n: x.t + '|' + x.n, m: [], r: [] },
          c = { ...b, gear: { ...b.gear, w1o: it } },
          p = pct(b, c);
        if (!best || p > best.p) best = { p, x, c };
      }
    if (!best || best.p < 1) return null;
    const i = Damage.main(b),
      d = i >= 0 ? Damage.pct(b, best.c, i) : null,
      lost = b.skills
        .filter((k) => {
          const g = G.gem.get(k.n);
          return g?.w && (!k.w || k.w === 1) && R.fits(g.w, { m: m.type, o: o?.type || '' }) && !R.fits(g.w, { m: m.type, o: best.x.t });
        })
        .map((k) => k.n);
    return { n: best.x.n, t: best.x.t.toLowerCase(), p: best.p, d, skill: b.skills[i]?.n, lost, old: o?.name };
  }

  let memo = null;
  const advice = (b) => {
    const k = JSON.stringify([b.level, b.cls, b.tree, b.opt, b.gear, b.skills, b.sim, b.done, b.quest, b.pen]);
    if (memo?.k === k) return memo.v;
    const l = kinds(b),
      ok = l.filter((x) => x.s),
      best = ok[0],
      close = ok[1] && ok[1].s > best.s * 0.97 ? ok[1] : null,
      st = lines(b),
      good = st.filter((x) => x.p >= 1).slice(0, 2),
      later = [20, 40, 65]
        .filter((x) => x > b.level + 4)
        .map((v) => [v, kinds(b, v, false).find((x) => x.s)])
        .filter((x) => x[1]);
    let plan = later[0]?.[1] || null,
      until = 0;
    if (
      best &&
      plan &&
      (plan.k === best.k || (close && plan.k === close.k) || (b.level >= 20 && KINDS.find((x) => x[1] === best.k)[3].every((i) => R.BASE[b.cls][i] >= 11)))
    )
      plan = null;
    if (plan)
      for (let v = b.level + 1; v <= 65; v++)
        if (kinds(b, v).find((x) => x.s)?.k !== best.k) {
          until = v;
          break;
        }
    const v = { best, close, l, st, good, later, plan, until };
    memo = { k, v };
    return v;
  };
  const low = (t) => t.toLowerCase(),
    head = (a) =>
      a.plan
        ? `Plan on ${low(a.plan.t)}, but wear ${low(a.best.t)} for now`
        : a.best
          ? a.close
            ? `${a.best.t} or ${low(a.close.t)}: both work`
            : `Go for ${low(a.best.t)}`
          : 'Wear whatever you find';
  const says = (a, b) => {
    const g = a.good.map((x) => low(x.t)),
      l = [];
    if (a.best) {
      const o = a.l.filter((x) => x.s && x !== a.best).slice(0, 2);
      l.push(
        a.close
          ? `${a.best.t} and ${low(a.close.t)} pieces come out almost the same for you at level ${b.level}. Wear the piece with the better extra stats.`
          : `In the best plain ${low(a.best.t)} pieces you can wear at level ${b.level}, about ${f1(a.best.h)} normal hits bring you down.${o.length ? ` With ${and(o.map((x) => `${low(x.t)} it is ${f1(x.h)}`))}.` : ''}`,
      );
      l.push(WHY[a.best.k]);
      if (a.plan)
        l.push(
          `This only holds ${a.until ? `until about level ${a.until}` : 'for now'}. ${a.best.need.some((i) => R.BASE[b.cls][i] < 11) ? `Better ${low(a.best.t)} pieces need ${and(a.best.need.filter((i) => R.BASE[b.cls][i] < 11).map((i) => ['Strength', 'Dexterity', 'Intelligence'][i]))}, which a ${b.cls} has little of. ` : ''}After that, choose ${low(a.plan.t)}, and spend your passive points on ${low(a.plan.t)} rather than ${low(a.best.t)}.`,
        );
    }
    if (g.length)
      l.push(`Whatever kind you wear, look for ${and(g)} on it first. ${g.length > 1 ? 'Those stats help' : 'That stat helps'} you the most right now.`);
    return l;
  };

  // The numbers behind each stat
  function work(b, r) {
    const s = r.s,
      P = r.P,
      rows = [];
    const src = (t, ...n) => {
        const o = new Map();
        for (const k of n)
          for (const m of s.m.get(k) || [])
            if (m.t === t && !(m.q && 0)) {
              const v = s.val(m, null);
              if (v) o.set(m.src, (o.get(m.src) || 0) + v);
            }
        return [...o];
      },
      pcs = (k) =>
        Object.values(P)
          .filter((x) => x[k])
          .map((x) => [x.name, x[k]]),
      top = (h) => rows.push({ h }),
      row = (t, v, how = '', l = [], k = '') => rows.push({ t, v, how, l, k }),
      plus = (l, u = '') => l.map(([n, v]) => [n, (v > 0 ? '+' : '−') + f1(Math.abs(v)) + u]);
    top('Life');
    row('Life before bonuses', f1(s.sum('B', null, 'Life')), '', plus(src('B', 'Life')));
    const li = s.sum('I', null, 'Life');
    if (li) row('Increased life', pc(li), '', plus(src('I', 'Life'), '%'));
    row('Life', f1(r.life), '', [], 'mid');
    const stat = (t, k, n, v) => {
      if (!v && !pcs(k).length) return;
      top(t);
      row('From your gear', f1(pcs(k).reduce((a, x) => a + x[1], 0)), '', plus(pcs(k)));
      const fl = src('B', ...n);
      if (fl.length) row('From everything else', f1(fl.reduce((a, x) => a + x[1], 0)), '', plus(fl));
      const i = src('I', ...n);
      if (i.length) row('Increased, all added up', pc(i.reduce((a, x) => a + x[1], 0)), '', plus(i, '%'));
      row(t, f1(v), '', [], 'mid');
    };
    stat('Armour', 'Armour', ['Armour', 'ArmourAndEvasion', 'Defences'], r.armour);
    if (r.armour)
      row('Taken off a normal physical hit', pc(r.cut('Physical', r.hitSize)), `${f1(r.armour)} ÷ (${f1(r.armour)} + 10 × ${f1(r.hitSize)})`),
        row('Taken off a boss slam', pc(r.cut('Physical', r.boss)), `${f1(r.armour)} ÷ (${f1(r.armour)} + 10 × ${f1(r.boss)})`);
    stat('Evasion', 'Evasion', ['Evasion', 'ArmourAndEvasion', 'Defences'], r.evasion);
    row('Chance that a hit misses you', pc(r.ev), `Against level ${r.lvl} monsters with ${f1(r.acc)} accuracy`);
    if (r.dc) row('Chance to deflect', pc(r.dc), `A deflected hit does ${f1(r.de)}% less`);
    stat('Energy shield', 'EnergyShield', ['EnergyShield', 'Defences'], r.es);
    if (r.es) row('Refills each second', f1(r.esR), `It starts ${f1(r.esD)} seconds after the last hit`);
    if (r.ward) {
      top('Runic Ward');
      row('Runic Ward', f1(r.ward), 'Takes the damage that would have killed you');
    }
    if (r.block) {
      top('Block');
      row(
        'Chance to block',
        pc(r.block),
        `It cannot go above ${f1(r.bmax)}%`,
        plus([...(P.w1o?.Block ? [[P.w1o.name, P.w1o.Block]] : []), ...src('B', 'BlockChance')], '%'),
      );
    }
    top('Life regeneration');
    const rf = src('B', 'LifeRegen'),
      rp = src('B', 'LifeRegenPercent');
    row('Life back each second', f1(r.netRegen), r.netRegen ? '' : 'Nothing you have gives it yet', [...plus(rf), ...plus(rp, '% of life')]);
    if (r.recoup) row('Damage you get back over 8 seconds', pc(r.recoup));
    top('Resistances');
    for (const t of T4.slice(1))
      row(
        `${t} resistance`,
        pc(r.res[t]),
        r.resT[t] > r.resM[t] ? `${r.resT[t]}% in total, and ${r.resM[t]}% is the most that counts` : `Up to ${r.resM[t]}% counts`,
        plus(src('B', t + 'Resist', ...(t === 'Chaos' ? [] : ['ElementalResist'])), '%'),
      );
    let n = 0;
    for (const x of rows) if (!x.h) x.n = ++n;
    return rows;
  }

  const none = (b, f) =>
    `<div class="ttl"><h2>Defence</h2></div><p class="sub">${f ? 'The defence numbers did not load. Reload the page to try again.' : 'Loading the defence numbers.'}</p>`;
  function render(b, H) {
    if (!Guard.ready()) return none(b, H.failed);
    const r = Guard.calc(b),
      S = b.sim || {},
      of = Math.round(r.ev),
      bl = Math.round(((100 - of) * r.block) / 100),
      df = Math.round(((100 - of - bl) * r.dc) / 100),
      land = 100 - of - bl - df,
      box = (v, t) => `<p><b>${v}</b><span>${t}</span></p>`;
    const cap = Math.max(r.boss * 1.5, ...T4.map((t) => Math.min(r.max[t], r.boss * 3))),
      X = (v) => Math.min(100, (100 * v) / cap).toFixed(1);
    const cand = [...r.seen].filter((c) => c in Damage.LAB),
      sc = Guard.score(r),
      sim = (on) => ({ ...b, sim: { ...Dmg.defSim(b), ...S, on } }),
      chk = cand
        .map((c) => {
          const yes = (S.on || []).includes(c),
            p = yes ? (sc / score(sim(S.on.filter((z) => z !== c))) - 1) * 100 : (score(sim([...(S.on || []), c])) / sc - 1) * 100;
          return [c, p, yes];
        })
        .filter((x) => x[2] || Math.abs(x[1]) >= 0.5),
      end = r.seen.has('#EnduranceCharge') || S.n;
    return `<div class="ttl"><h2>Defence</h2></div>
<div class="nums"><p class="hero"><b>${f1(hits(r))}</b><span>normal hits to bring you down, on average</span></p>${box(f1(hits(r, r.boss)), 'boss slams to bring you down')}${box(f1(r.life), 'life')}${r.es ? box(f1(r.es), 'energy shield') : ''}${r.ward ? box(f1(r.ward), 'Runic Ward') : ''}${box(f1(r.armour), 'armour')}${box(f1(r.evasion), 'evasion')}${r.block ? box(pc(r.block), 'block') : ''}${box(f1(r.netRegen), 'life back a second')}</div>
<div class="mix" role="img" aria-label="Of 100 hits, ${of} miss you, ${bl} are blocked, ${df} are deflected and ${land} land"><i class="aM" style="flex:${of}"></i>${bl ? `<i class="aB" style="flex:${bl}"></i>` : ''}${df ? `<i class="aD" style="flex:${df}"></i>` : ''}<i class="aL" style="flex:${land}"></i></div><p class="lab leg"><span>Of 100 hits:</span><span><i class="aM"></i>${of} miss you</span>${bl ? `<span><i class="aB"></i>${bl} blocked</span>` : ''}${df ? `<span><i class="aD"></i>${df} deflected</span>` : ''}<span><i class="aL"></i>${land} land</span></p>
<h2 class="mt">What is best for you</h2><div id="best" aria-live="polite"><p class="sub">Trying every kind of armour on your build.</p></div>
<h2 class="mt">The biggest hit you survive</h2><p class="sub">From full life, for each kind of damage. The lines mark a normal hit (${f1(r.hitSize)}) and a boss slam (${f1(r.boss)}) at level ${r.lvl}. If a bar ends before the second line, that slam kills you.</p>
<div class="mh">${T4.map((t) => `<div><p><b>${t}</b> <span>${r.max[t] === Infinity ? 'Nothing can kill you' : f1(r.max[t])}</span><em>${t === 'Physical' ? `armour takes off ${pc(r.cut(t, r.hitSize))} of a normal hit` : `${r.res[t]}% resistance${r.cut(t, r.hitSize) >= 1 ? `, and ${pc(r.cut(t, r.hitSize))} less from armour` : ''}`}</em></p><div class="tk"><i class="t${t[0]}${t[1]}" style="width:${X(r.max[t])}%"></i><u style="left:${X(r.hitSize)}%"></u><u class="bs" style="left:${X(r.boss)}%"></u></div></div>`).join('')}</div>
<h2 class="mt">What would make you tougher</h2><div id="tougher" aria-live="polite"><p class="sub">Trying stats and nearby passives.</p></div>
<h2 class="mt">The fight</h2><div class="fg"><label class="lab">Enemy level<input type="number" inputmode="numeric" min="0" max="100" id="sm-l" data-sm="l" value="${r.lvl}"></label>${end ? `<label class="lab">Endurance Charges<input type="number" inputmode="numeric" min="0" max="10" id="sm-n" data-sm="n" value="${S.n || 0}"></label>` : ''}</div>
${chk.length ? `<p class="sub">Tick what is true in the fight. The number is how much tougher it makes you. The Damage screen uses the same ticks.</p><div class="cks">${chk.map(([c, p, y]) => `<label class="ck sw"><input type="checkbox" id="on-${esc(c).replace(/\W/g, '_')}" data-on="${esc(c)}"${y ? ' checked' : ''}><span>${esc(Damage.LAB[c])} <b class="${p >= 0 ? 'up' : 'dn'}">${p >= 0 ? '+' : '−'}${f1(Math.abs(p))}%</b></span></label>`).join('')}</div>` : ''}
<h2 class="mt">The working</h2><div class="scrl"><table class="wk"><thead><tr><th scope="col"><span class="vh">Row</span></th><th scope="col">Step</th><th scope="col">Value</th></tr></thead><tbody>${work(
      b,
      r,
    )
      .map((z) =>
        z.h
          ? `<tr class="sec"><th colspan="3" scope="colgroup">${z.h}</th></tr>`
          : `<tr class="${z.k}"><td class="rn">${z.n}</td><th scope="row">${esc(z.t)}${z.how ? `<small>${esc(z.how)}</small>` : ''}${z.l.length ? `<details><summary>${z.l.length} ${z.l.length === 1 ? 'source' : 'sources'}</summary><ul>${z.l.map(([n, v]) => `<li><span>${esc(n)}</span> <b>${esc(v)}</b></li>`).join('')}</ul></details>` : ''}</th><td>${esc(z.v)}</td></tr>`,
      )
      .join('')}</tbody></table></div>
${r.guess ? '<p class="sub">One of your items was saved with a single number for all its defences, so I split it half armour, half evasion. Enter it again on the Loot screen for exact results.</p>' : ''}
<h2 class="mt">How I judge “tougher”</h2><p class="sub">I weigh three things equally: how many normal hits you last, how many boss slams you last, and the biggest single hit you survive. I assume half of what hits you is physical and the rest is shared by fire, cold and lightning. Hit sizes are Path of Building’s estimates for each monster level, and a real boss attack can be bigger. Life flasks and dodging are not counted.</p><p class="sub">The formulas are the ones Path of Building uses. In ${H.test} random test builds without unique items, all the numbers on this page matched within 1%.</p>`;
  }
  function bestHTML(b, ACTS) {
    const a = advice(b),
      mx = Math.max(...a.l.filter((x) => x.s).map((x) => x.h)),
      cur = calc(b),
      btn = (d, t) => `<button data-act="do" data-j="${ACTS.push(d) - 1}">${t}</button>`,
      sh = shield(b),
      L = [];
    for (const [v, x] of a.later) {
      const p = L.at(-1);
      if (p && p.t === x.t) p.v.push(v);
      else L.push({ t: x.t, v: [v] });
    }
    const up = a.best
      ? a.best.items.filter(
          (i) =>
            R.item(b.gear[i.s])?.name !== i.n &&
            (() => {
              const o = R.item(b.gear[i.s]);
              return !o || pct(b, { ...b, gear: { ...b.gear, [i.s]: { k: 'r', n: TYPE[i.s] + '|' + i.n, m: [], r: [] } } }) > 1;
            })(),
        )
      : [];
    return `<div class="vd"><h3>${esc(head(a))}</h3>${says(a, b)
      .map((x) => `<p>${esc(x)}</p>`)
      .join('')}</div>
<div class="ig"><div class="ib"><h3>Every kind, on your character</h3><p class="sub">Best plain helmet, body armour, gloves and boots of each kind at level ${b.level}. You last ${f1(hits(cur))} normal hits in what you wear now.</p>${a.l.map((x, i) => `<div class="ir one"><div><b>${esc(x.t)}</b>${x.s ? `<em${i ? '' : ' class="up"'}>${f1(x.h)} normal hits, ${f1(x.bh)} boss slams</em><i class="gb" style="--w:${Math.round((100 * x.h) / mx)}%"></i>` : `<em>from level ${x.from}</em>`}</div></div>`).join('')}</div>
<div><div class="ib"><h3>Pieces to look for</h3>${up.length ? up.map((i) => `<div class="ir"><div><b>${esc(i.n)}</b><small>${TYPE[i.s]}. ${b.gear[i.s] ? `Instead of your ${esc(R.item(b.gear[i.s]).name)}` : 'You have nothing there yet'}.</small></div>${btn({ do: { op: 'pick', s: i.s, q: i.n } }, 'Choose')}</div>`).join('') : '<p class="sub">What you wear is already as good as the best plain pieces.</p>'}</div>
${sh ? `<div class="ib gap"><h3>A shield in your other hand?</h3><p class="how2">${esc(`A ${sh.n} (${sh.t}) would make you ${f1(sh.p)}% tougher${sh.d != null && Math.abs(sh.d) >= 0.5 ? `, and ${sh.skill} would do ${f1(Math.abs(sh.d))}% ${sh.d > 0 ? 'more' : 'less'} damage` : ''}.${sh.lost.length ? ` You could not use ${and(sh.lost)} with it.` : ''}`)}</p></div>` : ''}
${L.length ? `<div class="ib gap"><h3>Later on</h3><p class="how2">${L.length === 1 && a.best && L[0].t === a.best.t ? `${esc(a.best.t)} is still the best kind for you at level ${and(L[0].v)}, with the passives you have now.` : L.map((x) => `At level ${and(x.v)}, ${low(esc(x.t))} is best.`).join(' ') + ' That is with the passives you have now. Passives that boost one kind can change it.'}</p></div>` : ''}</div></div>`;
  }
  function tougherHTML(b, ACTS) {
    const a = advice(b),
      st = a.st.filter((x) => x.x),
      mx = Math.max(1, ...st.map((x) => x.p)),
      pas = near(b),
      mp = Math.max(1, ...pas.map((z) => z.each)),
      T = R.totals(b),
      room = T.ptsMax - T.pts,
      btn = (d, t) => `<button data-act="do" data-j="${ACTS.push(d) - 1}">${t}</button>`,
      later = a.st.filter((x) => !x.x);
    return `<div class="ig"><div class="ib"><h3>One good stat on an item</h3>${st.map((x) => `<div class="ir one"><div><b>${esc(x.t)}</b><em${x.p >= 1 ? ' class="up"' : ''}>${x.p >= 0.05 ? '+' + f1(x.p) + '%' : 'no change'}</em><i class="gb" style="--w:${Math.round((100 * Math.max(0, x.p)) / mx)}%"></i><small>${esc(x.x)}. On ${esc(and(x.wh.map((w) => ({ Helmet: 'helmets', 'Body Armour': 'body armour', Gloves: 'gloves', Boots: 'boots', Belt: 'belts', Ring: 'rings', Amulet: 'amulets' })[w])))}.</small></div></div>`).join('')}${later.length ? `<p class="sub">Later: ${esc(later.map((x) => `${low(x.t)} from level ${x.from}`).join(', '))}.</p>` : ''}</div>
<div class="ib"><h3>Passives, best for each point</h3>${
      pas
        .map((z) => {
          const t = R.nodeText(b, G.node.get(z.id)),
            can = z.c <= room;
          return `<div class="ir"><div><b>${esc(t.name)}</b><em class="up">+${f1(z.p)}% for ${z.c} ${z.c === 1 ? 'point' : 'points'}</em><i class="gb" style="--w:${Math.round((100 * z.each) / mp)}%"></i><small>${esc(t.s.join('. '))}</small></div>${btn({ do: { op: can ? 'take' : 'show', id: z.id } }, can ? 'Take' : 'Show')}</div>`;
        })
        .join('') || '<p class="sub">Nothing within 6 points makes you tougher.</p>'
    }</div></div><p class="sub">Each number is how much tougher that one change makes you. Only staying alive counts here, so balance it with the Damage screen.</p>`;
  }
  // Plain lines for the chat
  function facts(b) {
    if (!Guard.ready()) return [];
    const r = calc(b),
      a = advice(b);
    return [
      `Life ${r.life}, armour ${r.armour}, evasion ${r.evasion} (${f1(r.ev)}% of hits miss), energy shield ${r.es}, block ${r.block}%, life regeneration ${r.netRegen} a second`,
      `About ${f1(hits(r))} normal hits or ${f1(hits(r, r.boss))} boss slams bring the player down at level ${r.lvl}`,
      `Biggest single hit survived: ${T4.map((t) => `${f1(r.max[t])} ${t.toLowerCase()}`).join(', ')}. A boss slam is about ${f1(r.boss)}`,
      `Best kind of armour now: ${head(a)}. ${a.l
        .filter((x) => x.s)
        .map((x) => `${x.t} ${f1(x.h)} hits`)
        .join(', ')}`,
      `One good item stat makes the player tougher by: ${a.st
        .filter((x) => x.x)
        .map((x) => `${low(x.t)} ${f1(x.p)}%`)
        .join(', ')}`,
    ];
  }
  return { render, bestHTML, tougherHTML, effect, say, advice, facts, head, says, hits, near, kinds, lines, shield };
})();

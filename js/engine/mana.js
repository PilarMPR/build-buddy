// Mana: what a skill costs, what comes back each second, and how long your mana lasts. No page code in here.
// The steps and the rounding follow Path of Building. Flasks, leech and mana for kills are left out, so real play is a little kinder.
import { Dmg } from './damage-engine.js';
import { Rules } from './rules.js';

export const Mana = (() => {
  const R = Rules;
  const SOON = 10; // seconds. The app warns when your mana lasts less than this
  let D = null;
  function load(d) {
    // Names from shared builds are looked up in these, so words like "constructor" must not find anything
    for (const t of [d.skill, d.support]) Object.setPrototypeOf(t, null);
    D = d;
  }
  const ready = () => !!D;

  // Stats that always work. "of" is the kind of skill it is for, by the letters in costs.json
  const OF = { Spells: 'S', Attacks: 'A', 'Channelling Skills': 'C', Curses: 'U', Marks: 'M', 'Skills used by Totems': 'T' };
  const signed = (v, w) => (/reduced|less/i.test(w) ? -v : +v);
  const STATS = [
    [/^([\d.]+)% (increased|reduced) (?:Life and )?Mana Regeneration Rate$/i, (m) => ['rate', signed(m[1], m[2])]],
    [/^([\d.]+)% (more|less) Mana Regeneration Rate$/i, (m) => ['rateMore', signed(m[1], m[2])]],
    [/^([\d.]+)% (increased|reduced) Mana Recovery Rate$/i, (m) => ['heal', signed(m[1], m[2])]],
    [/^([\d.]+)% (more|less) Mana Recovery Rate$/i, (m) => ['healMore', signed(m[1], m[2])]],
    [/^No inherent Mana Regeneration$/i, () => ['none', 1]],
    [/^Regenerate Mana equal to ([\d.]+)% of maximum Life per second$/i, (m) => ['ofLife', +m[1]]],
    [/^([\d.]+)% (increased|reduced) (?:Mana )?Cost Efficiency(?: of (.+))?$/i, (m) => ['thrift', signed(m[1], m[2]), m[3]]],
    [/^([\d.]+)% (increased|reduced) (?:Mana )?Cost of Skills$/i, (m) => ['cost', signed(m[1], m[2])]],
    [/^Mana Costs are Doubled$/i, () => ['costMore', 100]],
    [/^([\d.]+)% of Skill Mana Costs Converted to Life Costs$/i, (m) => ['life', +m[1]]],
    [/^([\d.]+)% of Spell Mana Cost Converted to Life Cost$/i, (m) => ['life', +m[1], 'Spells']],
    [/^Skill Mana Costs Converted to Life Costs$/i, () => ['life', 100]],
    [/^Attacks cost an additional ([\d.]+)% of your maximum Mana$/i, (m) => ['extra', +m[1], 'Attacks']],
  ];
  // Lines about mana that only work now and then. They are shown, but not counted
  const ABOUT = /mana regeneration rate|regenerate .*mana|mana recovery rate|mana cost|cost efficiency|cost of skills/i;
  const NOT = /flask mana|from flasks|allies|life cost efficiency|runic ward|rage cost|can instead|also apply|instead of mana regeneration/i;
  const known = new Map();
  function read(l) {
    if (!known.has(l)) {
      const hit = STATS.map(([re, f]) => [l.match(re), f]).find(([m]) => m);
      const [k, v, of] = hit ? hit[1](hit[0]) : [];
      // "of Command Skills" is about minions, and those are not counted
      const r = k && (!of || OF[of]) ? { k, v, of: OF[of] } : ABOUT.test(l) && !NOT.test(l) ? { un: 1 } : null;
      if (known.size > 5000) known.clear();
      known.set(l, r);
    }
    return known.get(l);
  }
  function gather(b, w) {
    const got = {};
    const un = [];
    const add = (l0, src) => {
      const l = R.mid(l0);
      const s = read(l);
      if (s?.un) un.push([l, src]);
      else if (s) (got[s.k] ??= []).push({ ...s, src });
    };
    for (const id of b.tree) {
      const n = R.G.node.get(id);
      if (!n) continue;
      const t = R.nodeText(b, n);
      for (const l of t.s) for (const y of l.split('\n')) add(y, t.name);
    }
    for (const s of R.SLOTS) {
      if (/^w\d/.test(s.id) && +s.id[1] !== w) continue;
      const x = R.item(b.gear[s.id]);
      if (x && !R.shortLived(x)) for (const l of [...x.imp, ...x.lines]) add(l, x.name);
    }
    for (const s of b.skills) {
      if (!R.G.gem.get(s.n)?.sp || b.sim?.off?.includes(s.n)) continue;
      for (const u of s.sup) if (D.support[u]?.r) (got.rate ??= []).push({ v: D.support[u].r, src: u });
    }
    return { got, un };
  }

  const at = (v, i) => (Array.isArray(v) ? v[Math.min(i, v.length - 1)] : v) || 0;
  const sum = (l) => l.reduce((a, x) => a + x.v, 0);
  const times = (l) => l.reduce((a, x) => a * (1 + x.v / 100), 1);
  // The game rounds a cost up when it was made smaller, and down when it was made bigger. The tiny part is for 0.7 × 10 = 7.000000000000001
  const down = (x) => Math.floor(x + 1e-9);
  const step = (x, by) => Math.max(0, by < 1 ? Math.ceil(x * by - 1e-9) : down(x * by));

  // Everything about one skill, or null when the app knows no cost for it.
  // "r" is what Dmg.calc() gave for the same skill, when the caller has it already
  function calc(b, i, r) {
    const s = b.skills[i];
    const c = D?.skill[s?.n];
    if (!c || !Dmg.ready()) return null;
    if (r === undefined) r = Dmg.calc(b, i, 0, { quiet: 1 });
    const hit = r && !r.bad ? r : null;
    const w = hit?.w || s.w || 1;
    const T = R.totals(w === 1 ? b : { ...b, gear: { ...b.gear, w1m: b.gear[`w${w}m`], w1o: b.gear[`w${w}o`] } });
    const { got, un } = gather(b, w);
    const level = hit?.level || Math.min(30, Math.max(1, Math.min(20, s.l)) + Dmg.levelsFor(b, w, s.n).reduce((a, x) => a + x[0], 0));
    const of = (k) => (got[k] || []).filter((x) => !x.of || c.k.includes(x.of));

    // What it costs
    const sup = s.sup.map((u) => ({ src: u, ...D.support[u] }));
    const part = (k) => sup.filter((u) => u[k]).map((u) => ({ v: u[k], src: u.src }));
    const extra = of('extra').map((x) => ({ v: (T.mana * x.v) / 100, src: x.src }));
    const mage = b.skills.find((x) => x.n === 'Archmage');
    if (mage && c.k.includes('S') && !c.k.includes('C') && !b.sim?.off?.includes('Archmage'))
      extra.push({ v: Math.ceil((T.mana * at(D.archmage, Math.max(1, mage.l) - 1)) / 100), src: 'Archmage' });
    const mult = Math.floor(times(part('m')) * 1e4 + 1e-6) / 1e4;
    const parts = {
      mult: part('m'),
      extra,
      less: [...part('f')],
      cost: of('cost'),
      costMore: of('costMore'),
      thrift: [...of('thrift'), ...part('e')],
      life: [...of('life'), ...part('l')],
    };
    const inc = 1 + sum(parts.cost) / 100;
    const thrift = Math.max(0.01, 1 + sum(parts.thrift) / 100);
    const life = Math.min(100, sum(parts.life)) / 100;
    const price = (base, whole) => {
      let x = down(base * mult);
      x = step(x, inc);
      x = step(x, times(parts.costMore));
      x = step(x, times(parts.less));
      x /= thrift;
      if (whole) x = Math.round(x);
      return life ? down((1 - life) * x) : x;
    };
    const share = (v) => (T.mana * v) / 100;
    const base = at(c.m, level - 1) + share(at(c.mp, level - 1));
    const held = Math.round((at(c.s, level - 1) / 60) * 100) / 100 + share(at(c.sp, level - 1) / 60);
    const more = base ? sum(extra) : 0;
    const cost = base ? price(base + more, true) : 0;
    const faster = c.v && hit ? (1 + hit.passes[0].si / 100) * hit.passes[0].sm : 1;
    const holds = held ? price(held, false) * faster : 0;

    // How much goes each second. Some skills are paid at a moment the app cannot time
    const when = held || !cost ? '' : c.k.includes('T') ? 'totem' : c.k.includes('R') ? 'reload' : c.k.includes('G') ? 'trigger' : c.h ? 'start' : 'use';
    const use = when === 'use' ? hit?.use || 0 : 0;
    const per = held ? holds : !cost ? 0 : use ? cost * use : null;

    // What comes back
    const own = of('none').length ? 0 : (T.mana * D.back) / 100;
    const fromLife = (T.life * sum(of('ofLife'))) / 100;
    const rate = Math.max(0, 1 + sum(of('rate')) / 100) * times(of('rateMore'));
    const heal = Math.max(0, 1 + sum(of('heal')) / 100) * times(of('healMore'));
    const back = Math.round((own + fromLife) * rate * heal * 10) / 10;

    const short = cost > T.mana;
    const lasts = short ? 0 : per === null ? null : per <= back ? Infinity : T.mana / (per - back);
    Object.assign(parts, { rate: of('rate'), rateMore: of('rateMore'), heal: of('heal'), healMore: of('healMore'), ofLife: of('ofLife') });
    return {
      n: s.n,
      level,
      mana: T.mana,
      base,
      held,
      more,
      mult,
      inc,
      thrift,
      life,
      cost,
      holds,
      faster,
      when,
      use,
      per,
      own,
      fromLife,
      rate,
      heal,
      back,
      short,
      lasts,
      parts,
      un,
      other: c.x,
    };
  }
  // Is it gone too soon to fight with?
  const soon = (x) => !!x && x.lasts !== null && x.lasts < SOON;
  // The same, but only when a change makes it so
  const worse = (was, now) => soon(now) && (!was || was.lasts === null || now.lasts < was.lasts - 0.05);

  const n1 = (x) => (x >= 100 ? Math.round(x).toLocaleString('en') : String(Math.round(x * 10) / 10));
  const EACH = { totem: 'for each totem', reload: 'each time you reload', trigger: 'each time it goes off', start: 'to start it', use: 'each time' };
  const price = (x) =>
    x.holds
      ? `${n1(x.holds)} mana a second`
      : x.cost
        ? `${n1(x.cost)} mana ${EACH[x.when]}`
        : x.other
          ? `Costs ${x.other === 'ES' ? 'energy shield' : x.other === 'Ward' ? 'Runic Ward' : x.other}, not mana`
          : 'No mana cost';
  const LONG = 300;
  const seconds = (x) => (x < 1 ? 'less than a second' : x < 2 ? '1 second' : x > LONG ? 'more than 5 minutes' : `${Math.floor(x)} seconds`);
  // One plain sentence, or nothing when the app cannot tell
  const say = (x) =>
    !x || x.lasts === null
      ? ''
      : x.short
        ? `One use costs ${n1(x.cost)} mana, and you have ${n1(x.mana)}.`
        : x.lasts === Infinity
          ? 'You do not run out of mana.'
          : `Your mana lasts ${seconds(x.lasts)} if you never stop.`;

  return { load, ready, calc, soon, worse, say, price, seconds, n1, SOON };
})();

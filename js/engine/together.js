// All skills together: how the time is shared between them, and one number for damage and one for mana. No page code in here.
// The main skill fills the time that is left. Another skill counts when the player said how often it is used, in `e` of the skill.
import { Dmg } from './damage-engine.js';
import { Mana } from './mana.js';
import { Rules } from './rules.js';
import { Ideas } from './ideas.js';

export const Together = (() => {
  const HOLD = 2; // seconds. A skill you hold has no single use, so one time counts as this long
  const LONGEST = 120; // seconds between two uses
  const USUAL = 10; // seconds, when the player has not said it yet
  const G = Rules.G;

  // Why a skill has no part in the total, or nothing when it can have one
  function why(s, r, m) {
    const g = G.gem.get(s.n);
    if (g?.sp) return 'Always on. The app does not count its damage here.';
    if (g?.k === 'Minion' || /\bMinion\b/.test(g?.g || '')) return 'Minions fight on their own, and the app does not count them.';
    if (m?.when === 'totem' || /\bTotem\b/.test(g?.g || '')) return 'Totems fight on their own, and the app cannot time them.';
    if (r?.bad) return 'It does not work with your weapons as they are now.';
    if (!Dmg.counts(r) && /\bAmmunition\b/.test(g?.g || '')) return 'The app cannot work out crossbow bolts that you load first.';
    if (!Dmg.counts(r)) return 'It does no damage that the app can count. It may still help your other skills.';
    if (m?.when === 'trigger' || !r.takes || !r.use) return 'It goes off by itself, and the app cannot time it.';
    if (m?.short) return 'One use costs more mana than you have.';
    return '';
  }

  // The damage of each skill. Share is how often it is used, compared with using it without a break.
  // Hits get less in the same way. A lasting effect stays on the enemy between uses, but never does more than it can alone.
  // Of bleeding, poison and burning only the strongest hurts, so a weaker one from another skill only fills the gaps
  function damage(on, res) {
    const same = {};
    for (const x of on) {
      const r = res[x.i];
      x.dmg = r.hitDps * x.share;
      for (const o of r.over) {
        const d = Math.min(o.dps, Math.max(o.dps, o.use * r.use) * x.share);
        if (o.k === 'Skill') x.dmg += d;
        else if (d > 0) (same[o.k] ||= []).push({ x, d, one: o.one, max: o.max });
      }
    }
    for (const l of Object.values(same)) {
      const max = Math.max(...l.map((o) => o.max));
      let there = 0; // how many are already on the enemy, on average
      for (const o of l.sort((p, q) => q.one - p.one)) {
        const free = Math.max(0, 1 - there / max);
        o.x.dmg += o.d * free;
        there += (o.d / o.one) * free;
      }
    }
  }

  // "res" and "cost" are what Dmg.calc() and Mana.calc() gave for each skill
  function calc(b, res, cost, main) {
    const l = b.skills.map((s, i) => {
      const [r, m] = [res[i], cost[i]];
      const no = why(s, r, m);
      if (no) return { i, n: s.n, no };
      const held = m?.held > 0;
      const takes = held ? HOLD : r.takes;
      const x = { i, n: s.n, w: s.w, dps: r.dps, wait: r.cd || 0, held, takes, min: Math.min(LONGEST, Math.ceil(Math.max(r.cd || 0, takes) - 0.05)) };
      x.can = Ideas.mainOf({ skills: [s] }) === 0; // can it be the main skill
      if (i === main) x.how = 'main';
      else if (s.e) Object.assign(x, { how: 'some', every: Math.max(x.min, s.e) });
      else x.how = 'off';
      x.uses = held ? HOLD * r.use : 1; // how many uses one time is
      x.free = !m || (m.per === null && m.cost > 0); // its mana is not known
      x.price = x.free ? 0 : held ? HOLD * m.holds : m.cost;
      return x;
    });
    const some = l.filter((x) => x.how === 'some');
    const busy = some.reduce((a, x) => a + x.takes / x.every, 0);
    const fit = busy > 1 ? 1 / busy : 1; // more than fits, so everything happens less often
    for (const x of some) {
      const often = fit / x.every;
      Object.assign(x, { part: x.takes * often, share: Math.min(1, (x.uses * often) / res[x.i].use), mana: x.price * often });
    }
    const m = l.find((x) => x.how === 'main');
    const left = Math.max(0, 1 - busy);
    if (m) {
      const r = res[m.i];
      const need = m.held ? 1 : Math.min(1, r.use * r.takes); // a skill with a waiting time does not fill every moment
      const k = Math.min(1, left / need);
      Object.assign(m, { part: need * k, share: k, mana: (cost[m.i]?.per || 0) * k });
    }
    const on = l.filter((x) => x.how === 'main' || x.how === 'some');
    damage(on, res);
    const mana = on.reduce((a, x) => a + x.mana, 0);
    const c = cost[main] || cost.find(Boolean);
    const back = c?.back || 0;
    return {
      l,
      dps: on.reduce((a, x) => a + x.dmg, 0),
      main: m?.n || '', // empty when the main skill cannot be in the total
      alone: m ? m.dps : 0,
      others: some.length > 0,
      over: busy > 1 + 1e-9,
      mana,
      back,
      known: !!c,
      lasts: !c || on.some((x) => x.free) ? null : mana <= back ? Infinity : c.mana / (mana - back),
      unknown: on.filter((x) => x.free).map((x) => x.n),
    };
  }
  return { calc, HOLD, LONGEST, USUAL };
})();

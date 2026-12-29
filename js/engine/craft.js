// Crafting: the one next step for an item, its risk, and the stats that can still land. No page code in here.
import { Guard } from './defence-engine.js';
import { Loot } from './loot.js';
import { Rules } from './rules.js';
import { Stats } from './stats.js';
import { Damage } from '../screens/damage-view.js';
import { Defence } from '../screens/defence-view.js';

export const Craft = (() => {
  const R = Rules;
  const G = R.G;
  const SIDE = ['suffix', 'prefix'];

  // Only normal, magic and rare gear gets new stats from orbs
  const can = (it) => it?.k === 'r' && !it.c && !!R.item(it) && !/Flask|Charm|Jewel/.test(R.item(it).type);
  // What has to be known before any advice makes sense
  const needs = (it) => ({ q: it.q == null, i: !it.i, b: !!R.item(it).own && !it.b });
  const crowded = (it) => Stats.count(it, 0) > Stats.cap(it) || Stats.count(it, 1) > Stats.cap(it);

  // A reason not to spend orbs on it at all
  function no(b, it, at) {
    const x = R.item(it);
    if (it.c) return { t: 'Nothing more can be added', d: 'This item is corrupted, so orbs no longer change it.' };
    if (x.base?.rl > b.level)
      return { t: 'Wait with this one', d: `You can use it from level ${x.base.rl}. Keep it until then, because you may find a better one before that.` };
    if (!Loot.uses(b, x.type)) return { t: 'Do not craft on this one', d: `None of your skills need this kind of weapon, so do not spend orbs on it.` };
    if (!at) return { t: 'Do not craft on this one', d: 'It has no place in this build, so do not spend orbs on it.' };
    if (at.bad?.length) return { t: 'Do not craft on this one', d: `You cannot wear it with what you hold now. ${at.bad[0]}` };
    return null;
  }

  // What a stat changes for this build, in words
  function says(e) {
    const n = (x) => Math.round(x * 10) / 10;
    return [
      e.dmg?.p > 0 && Damage.say(e.dmg),
      e.tough?.p > 0 && Defence.say(e.tough),
      e.move > 0 && `+${n(e.move)}% movement speed`,
      e.spirit > 0 && `+${n(e.spirit)} Spirit`,
      e.chaos > 0 && `+${n(e.chaos)}% chaos resistance`,
    ].filter(Boolean);
  }

  // Free places for the next orb. A full magic item becomes rare, so then the rare limit counts
  function free(it) {
    const rare = { ...it, q: 2 };
    if (it.q === 0) return [1, 1];
    const now = [0, 1].map((p) => Math.max(0, Stats.cap(it) - Stats.count(it, p)));
    return it.q === 1 && !now[0] && !now[1] ? [0, 1].map((p) => Math.max(0, Stats.cap(rare) - Stats.count(it, p))) : now;
  }

  const ORB = 'It can add a stat you do not need. Nothing is taken away.';
  function step(it) {
    const n = [0, 1].map((p) => Math.max(0, Stats.cap(it) - Stats.count(it, p)));
    const all = n[0] + n[1];
    if (it.q === 0)
      return {
        orb: 'Orb of Transmutation',
        to: 1,
        d: `This makes it magic and adds 1 random stat. ${ORB}`,
        tip: 'After this comes an Orb of Augmentation, which adds a second stat.',
      };
    if (it.q === 1 && all)
      return {
        orb: 'Orb of Augmentation',
        to: 1,
        d: `This adds 1 random stat. A magic item holds 1 prefix and 1 suffix, and ${all === 2 ? 'both places are' : `the ${SIDE[n[1] ? 1 : 0]} is`} still free. ${ORB}`,
        tip: 'After this comes a Regal Orb or an essence, which makes it rare.',
      };
    if (it.q === 1)
      return { orb: 'Regal Orb', to: 2, d: `Both places on a magic item are full. This makes it rare, keeps both stats and adds 1 random stat. ${ORB}` };
    if (all) return { orb: 'Exalted Orb', to: 2, d: `This adds 1 random stat. ${all === 1 ? '1 place is' : `${all} places are`} still free. ${ORB}` };
    return null;
  }

  // The best essence you can find at this level that adds a stat this build can use. Its stat is known before you use it
  function essence(b, it, slot, X) {
    const x = R.item(it);
    const have = new Set([...it.m, ...(it.h || [])].map((m) => m.g));
    const room = Loot.room(it);
    const worth = Loot.value(b, it, slot);
    const l = [];
    for (const e of X?.essences || []) {
      // The ones for level 1 are special, and Perfect ones remove a stat
      if (e.l < 2 || e.l > b.level || !/^(Lesser |Greater )?Essence of /.test(e.n)) continue;
      const line = e.m.find(([types]) => types.split(', ').includes(x.type))?.[1];
      const s = line && G.mods.find((m) => R.okMod(m, x.base) && Stats.shape(m.t[0][1]).t === Stats.shape(line).t);
      if (!s || have.has(s.g) || !room[s.p]) continue;
      const v = worth({ x: line, p: s.p, g: s.g });
      if (says(v).length) l.push({ ...v, id: `e|${e.n}`, n: e.n, x: line, p: s.p, g: s.g, t: [[e.l, line]], to: 2 });
    }
    return l.sort((p, q) => q.s - p.s)[0] || null;
  }

  // Everything the Craft screen shows for an item
  function plan(b, it, at, X) {
    const stop = no(b, it, at);
    if (stop) return { stop };
    const [good, all] = Loot.good(b, it, at.s);
    const weak = all > 0 && good < all / 2;
    const s = step(it);
    if (!s)
      return {
        stop: weak
          ? { t: 'Better start with another item', d: 'Every place is taken, and most of its stats do not help you.' }
          : {
              t: 'Stop here',
              d: 'Every place is taken. A Chaos Orb would now remove one stat at random, and it could be a good one. A Divine Orb only rolls the numbers again. Keep a Vaal Orb for the very end, because it corrupts the item.',
            },
        full: true,
      };
    const n = free(it);
    const adds = Loot.adds(b, it, at.s, { free: n, top: true }).map((o) => ({ ...o, id: `${o.p}|${o.g}`, to: s.to, help: says(o).length > 0 }));
    adds.sort((p, q) => q.help - p.help);
    const ess = s.orb === 'Regal Orb' ? essence(b, it, at.s, X) : null;
    let tip = s.tip || '';
    const top = adds[0];
    // An omen only matters when the orb could still land on either side
    const omen = { 'Exalted Orb': 'Exaltation', 'Regal Orb': 'Coronation' }[s.orb];
    if (omen && top?.help && n[0] && n[1])
      tip = `The stat that helps you most is a ${SIDE[top.p]}. An Omen of ${top.p ? 'Sinistral' : 'Dextral'} ${omen} makes the orb add only a ${SIDE[top.p]}.`;
    return {
      ...s,
      tip,
      adds,
      ess,
      help: adds.filter((o) => o.help).length,
      weak: weak ? `Only ${good} of its ${all} stats ${good === 1 ? 'helps' : 'help'} you, so another item may be a better start.` : '',
    };
  }

  // The numbers to read from the item. One that is the same in every tier needs no typing
  function fields(o) {
    const tiers = o.t.map(([, x]) => Stats.shape(x).v);
    return tiers[0].map((_, i) => {
      const lo = Math.min(...tiers.map((v) => v[i][0]));
      const hi = Math.max(...tiers.map((v) => v[i][1]));
      return { lo, hi, fixed: lo === hi };
    });
  }
  // The item with the stat that landed. Gives back a text when the numbers cannot be right
  function land(it, o, typed) {
    const f = fields(o);
    const many = f.filter((z) => !z.fixed).length > 1;
    const v = [];
    let k = 0;
    for (const z of f) {
      const n = z.fixed ? z.lo : parseFloat(String(typed[k++] ?? '').replace(',', '.'));
      if (!Number.isFinite(n)) return 'Fill in the number that is on the item.';
      if (n < z.lo || n > z.hi)
        return `On this item, the ${many ? `${['first', 'second', 'third', 'fourth'][k - 1] || 'last'} ` : ''}number is between ${z.lo} and ${z.hi}.`;
      v.push(n);
    }
    const tier = o.t.find(([, x]) => Stats.shape(x).v.every(([lo, hi], i) => v[i] >= lo && v[i] <= hi));
    if (!tier) return 'These numbers do not go together on one stat. Check them on the item.';
    return { ...Loot.add(it, { x: Stats.fill(tier[1], v), p: o.p, g: o.g }), q: o.to };
  }

  const nice = (x) => x.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, '$1–$2');
  const ready = () => Guard.ready();
  return { can, needs, crowded, plan, says, fields, land, nice, ready };
})();

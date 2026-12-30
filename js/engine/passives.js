// What each passive gives, and the order they were taken in. No page code in here.
import { Dmg } from './damage-engine.js';
import { Guard } from './defence-engine.js';
import { Rules } from './rules.js';
import { Damage } from '../screens/damage-view.js';
import { Defence } from '../screens/defence-view.js';

export const Passives = (() => {
  const G = Rules.G;
  const R = Rules;
  const big = (id) => ['big', 'key'].includes(G.node.get(id).t);
  const pct = (a, z) => (z ? (a / z - 1) * 100 : 0);
  // Damage of the main skill and toughness. The skill is given, so every step looks at the same one
  const nums = (b, at) => [at >= 0 ? Dmg.calc(b, at, 0, { quiet: 1, smooth: 1 })?.dps || 0 : 0, Defence.hits(Guard.calc(b, { quiet: 1 }))];
  const change = (now, was) => ({ dmg: pct(now[0], was[0]), tough: pct(now[1], was[1]) });
  const ready = () => Dmg.ready() && Guard.ready();
  const mainOf = (b) => (b.skills.length ? Damage.main(b) : -1);
  const copy = (b) => ({ ...b, tree: [...b.tree], opt: { ...b.opt } });

  // The numbers of the build as it is now are needed for every card, so the last ones are kept
  let last = { key: '', at: -1, now: null };
  function basis(b) {
    const { bag, notes, name, no, ...z } = b;
    const key = JSON.stringify(z);
    if (last.key !== key) {
      const at = mainOf(b);
      last = { key, at, now: nums(b, at) };
    }
    return last;
  }
  // A passive you have: what it gives by itself, and what you lose with everything that hangs on it.
  // One you do not have: what the whole way to it gives
  function worth(b, id, attr = 0) {
    if (!ready()) return null;
    const { at, now } = basis(b);
    const c = copy(b);
    if (b.tree.includes(id)) {
      R.drop(c, id);
      const own = change(now, nums({ ...b, tree: b.tree.filter((x) => x !== id) }, at));
      return { own, lose: change(nums(c, at), now), more: b.tree.length - c.tree.length - 1 };
    }
    const points = R.cost(b, R.path(b, id) || []);
    if (!R.take(c, id, attr)) return null;
    return { all: change(nums(c, at), now), points };
  }

  // The passives of one tree, and those of the other one. "sub" is the tree of the subclass
  const split = (b, sub) => {
    const mine = b.tree.filter((id) => !!G.node.get(id).a === sub);
    return [mine, b.tree.filter((id) => !!G.node.get(id).a !== sub)];
  };
  // Could they have been taken one by one in this order? Path of Building saves them by number, so its codes have none
  function isOrder(b, ids, sub) {
    // By number is no order, even when a small tree happens to connect that way
    if (ids.length > 3 && ids.every((id, i) => !i || id > ids[i - 1])) return false;
    const got = new Set(R.rootsOf(b, sub));
    return ids.every((id) => (G.near.get(id) || []).some((x) => got.has(x)) && got.add(id));
  }
  // An order that starts with what helps most for its points, with only the passives of this build
  function* suggest(b, ids, rest, sub, at) {
    const mine = new Set(ids);
    const got = new Set(R.rootsOf(b, sub));
    const out = [];
    const left = new Set(ids.filter(big));
    // The shortest way to each one that is left, inside the build
    const ways = () => {
      const from = new Map([...got].map((x) => [x, 0]));
      const q = [...got];
      for (let i = 0; i < q.length; i++)
        for (const y of G.near.get(q[i]) || [])
          if (mine.has(y) && !from.has(y)) {
            from.set(y, q[i]);
            q.push(y);
          }
      return (id) => {
        const p = [];
        for (let z = from.has(id) && id; z && !got.has(z); z = from.get(z)) p.unshift(z);
        return p;
      };
    };
    while (left.size) {
      const way = ways();
      const was = nums({ ...b, tree: [...rest, ...out] }, at);
      let best = null;
      for (const id of left) {
        const w = way(id);
        if (!w.length) continue;
        const d = change(nums({ ...b, tree: [...rest, ...out, ...w] }, at), was);
        const s = (d.dmg / 4 + d.tough / 3) / w.length;
        if (!best || s > best.s) best = { w, s };
        yield;
      }
      if (!best) break;
      for (const x of best.w) {
        out.push(x);
        got.add(x);
        left.delete(x);
      }
    }
    // What is left are small ones on the side. They come in an order that connects too
    const way = ways();
    for (const id of ids)
      for (const x of got.has(id) ? [] : way(id))
        if (!got.has(x)) {
          out.push(x);
          got.add(x);
        }
    return [...out, ...ids.filter((x) => !got.has(x))];
  }
  // The order in groups that end at a notable, with what each group added. The other tree counts as taken
  function* orderSteps(b, sub = false) {
    if (!ready()) return null;
    const [ids, rest] = split(b, sub);
    const at = mainOf(b);
    const own = isOrder(b, ids, sub);
    const l = own ? ids : yield* suggest(b, ids, rest, sub, at);
    const out = [];
    let was = nums({ ...b, tree: rest }, at);
    let from = 0;
    for (let i = 0; i < l.length; i++) {
      if (!big(l[i]) && i < l.length - 1) continue;
      const now = nums({ ...b, tree: [...rest, ...l.slice(0, i + 1)] }, at);
      out.push({ ids: l.slice(from, i + 1), from: from + 1, to: i + 1, now, ...change(now, was) });
      was = now;
      from = i + 1;
      yield;
    }
    return { own, sub, l: out, all: l.length };
  }
  // The build as it was after some groups. Only to look at
  const after = (b, o, n) => ({ ...b, tree: [...split(b, o.sub)[1], ...o.l.slice(0, n).flatMap((x) => x.ids)] });
  return { worth, orderSteps, after, ready };
})();

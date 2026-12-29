// Works out which stats an item really has: prefix or suffix, and which group. Crafting needs to know. No page code in here.
import { Rules } from './rules.js';

export const Stats = (() => {
  const R = Rules;
  const G = R.G;
  const NUM = /\((-?[\d.]+)-(-?[\d.]+)\)|-?\d+(?:\.\d+)?/g;
  // "+(10-19) to maximum Life" becomes "# to maximum life" and [[10, 19]]
  function shape(line) {
    const v = [];
    const t = line
      .replace(NUM, (m, a, b) => {
        v.push(a == null ? [+m, +m] : [Math.min(+a, +b), Math.max(+a, +b)]);
        return '#';
      })
      .toLowerCase()
      .replace(/\+(?=#)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    return { t, v };
  }
  const inside = (mine, tier) => mine.length === tier.length && mine.every(([x], i) => x >= tier[i][0] - 1e-9 && x <= tier[i][1] + 1e-9);

  const pools = new Map();
  // Every stat these item types can have, with its lines already in shape
  function pool(bases) {
    const key = bases.map((b) => b.t + b.n).join();
    if (!pools.has(key))
      pools.set(
        key,
        G.mods
          .filter((m) => bases.some((b) => R.okMod(m, b)))
          .map((m) => ({
            p: m.p,
            g: m.g,
            lines: m.t[0][1].split(' / ').map((l) => shape(l).t),
            tiers: m.t.map(([l, x]) => [l, x.split(' / ').map((z) => shape(z).v)]),
          })),
      );
    return pools.get(key);
  }

  // Lines the item's own numbers already include, such as armour on a helmet or damage on a sword
  const WEAR = /Helmet|Body Armour|Gloves|Boots|Shield|Targe|Buckler|Focus/;
  const LOCAL =
    /^(Adds .* Damage$|.*% (increased|reduced) (Physical Damage|Attack Speed|Critical Hit Chance)$|\+.*% to Critical Hit Chance$|.*Accuracy Rating$)/i;
  const LOCA = /(increased|reduced) (Armour|Evasion|Energy Shield|Block)|^\+\d+ to (Armour|Evasion Rating|maximum Energy Shield)( |$)/i;
  const local = (line, base) => (base.w ? LOCAL.test(line) && !/to Attacks/i.test(line) : WEAR.test(base.t) && LOCA.test(line));

  let texts = null;
  // Writes a typed line the way the game does, so capitals and a missing + do not matter
  function tidy(typed) {
    texts ||= new Map(G.mods.flatMap((m) => m.t.flatMap((t) => t[1].split(' / '))).map((l) => [shape(l).t, l]));
    const x = typed.replace(/\s+/g, ' ').trim();
    const s = shape(x);
    const like = texts.get(s.t);
    let i = 0;
    return like ? like.replace(NUM, () => String(s.v[i++][0])) : x;
  }

  // Puts numbers in the places where a line has them
  const fill = (l, v) => {
    let i = 0;
    return l.replace(NUM, () => String(v[i++]));
  };

  const raw = (m) => m.p === 2 && m.g.startsWith('own ');
  const line = (x, fixed) => ({ x, p: 2, g: (fixed ? 'fixed ' : 'own ') + x.slice(0, 70) });
  // Two lines can be one stat, so a side is counted by its groups
  const count = (it, p) => new Set([...(it.m || []), ...(it.h || [])].filter((m) => m.p === p).map((m) => m.g)).size;
  function cap(it) {
    const t = R.item(it)?.type || '';
    if (it.q === 0) return 0;
    if (it.q === 1 || /Flask|Charm/.test(t)) return 1;
    return t === 'Jewel' ? 2 : 3;
  }

  // The item type's own stat comes first on an item, so its first match is that one
  function builtIn(it, base) {
    const free = [...it.m];
    for (const own of base.m || []) {
      const a = shape(own);
      const m = free.find((x) => raw(x) && ((s) => s.t === a.t && inside(s.v, a.v))(shape(x.x)));
      if (!m) continue;
      m.g = line(m.x, true).g;
      free.splice(free.indexOf(m), 1);
    }
  }

  // Gives back a copy with every certain side filled in, and a question for each line that could be more than one thing
  function read(item) {
    const it = { ...item, m: (item.m || []).map((m) => ({ ...m })), ...(item.h ? { h: item.h.map((m) => ({ ...m })) } : {}) };
    const base = it.k === 'r' && G.base.get(it.n);
    if (!base) return { it, ask: [], lost: [] };
    if (it.b) builtIn(it, base);
    const all = [...it.m, ...(it.h || [])];
    const todo = all.filter(raw).map((m) => ({ m, ...shape(m.x) }));
    if (!todo.length) return { it, ask: [], lost: [] };
    const bases = it.b ? [base] : G.bases.filter((x) => x.t === base.t);
    const known = pool(bases);
    const most = cap(it);
    // Every way one stat can explain line i, alone or together with other lines
    const ways = todo.map((a, i) =>
      known.flatMap((s) => {
        const at = s.lines.indexOf(a.t);
        if (at < 0) return [];
        let sets = [[]];
        s.lines.forEach((t, k) => {
          const fit = k === at ? [i] : todo.flatMap((z, j) => (z.t === t && j !== i ? [j] : []));
          sets = sets.flatMap((l) => fit.filter((j) => !l.includes(j)).map((j) => [...l, j]));
        });
        return sets
          .filter((l) => s.tiers.some(([lvl, v]) => (!it.i || lvl <= it.i) && l.every((j, k) => inside(todo[j].v, v[k]))))
          .map((l) => ({ p: s.p, g: s.g, l, id: `${s.p}|${s.g}|${[...l].sort((x, y) => x - y)}` }));
      }),
    );
    // Try them all together. The best explanation leaves the fewest lines without a stat
    let best = Infinity;
    let found = [];
    let steps = 0;
    const used = new Set(all.filter((m) => m.p < 2).map((m) => m.g));
    const n = [count(it, 0), count(it, 1)];
    const done = new Array(todo.length).fill(null);
    const go = (i, missed) => {
      if (missed > best || ++steps > 60000) return;
      if (i === todo.length) {
        if (missed < best) [best, found] = [missed, []];
        found.push([...done]);
        return;
      }
      if (done[i]) return go(i + 1, missed);
      for (const w of ways[i]) {
        if (used.has(w.g) || n[w.p] >= most || w.l.some((j) => done[j])) continue;
        for (const j of w.l) done[j] = w;
        used.add(w.g);
        n[w.p]++;
        go(i + 1, missed);
        n[w.p]--;
        used.delete(w.g);
        for (const j of w.l) done[j] = null;
      }
      go(i + 1, missed + 1);
      done[i] = null;
    };
    go(0, 0);
    const ask = [];
    const lost = [];
    // Out of time means not every way was tried, so nothing is certain
    const sure = steps <= 60000;
    todo.forEach((a, i) => {
      const o = new Map((sure ? found.map((f) => f[i]) : ways[i]).map((w) => [w?.id || '', w]));
      if (o.size === 1 && !o.has('') && sure) Object.assign(a.m, { p: [...o.values()][0].p, g: [...o.values()][0].g });
      else if ([...o.values()].some(Boolean))
        ask.push({
          x: a.m.x,
          opts: [...o.values()].filter(Boolean).map((w) => ({ p: w.p, g: w.g, with: w.l.filter((j) => j !== i).map((j) => todo[j].m.x) })),
        });
      else lost.push(a.m.x);
    });
    return { it, ask, lost };
  }
  // The player answered: this line, and any line that belongs to the same stat, gets that side
  function settle(item, x, o) {
    const it = { ...item, m: item.m.map((m) => ({ ...m })), ...(item.h ? { h: item.h.map((m) => ({ ...m })) } : {}) };
    for (const want of [x, ...o.with]) {
      const m = [...it.m, ...(it.h || [])].find((z) => raw(z) && z.x === want);
      if (m) Object.assign(m, { p: o.p, g: o.g });
    }
    return read(it).it;
  }
  return { read, settle, line, local, count, cap, shape, tidy, fill };
})();

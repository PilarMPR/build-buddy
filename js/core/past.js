// What the open build looked like before the last change, and when you started. Only in memory, so closing the page forgets it.
const known = new Map(); // for each build: { key, now, last, first, n }

// Things that change no number are left out, or renaming a build would count as a change
const useful = ({ bag, notes, name, at, no, ...b }) => b;
// Undo writes the same build with its parts in another order, and that is no change
const sorted = (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v);
const text = (x) => JSON.stringify(x, sorted);
// The same text for two builds with the same numbers
export const key = (b) => text(useful(b));
const same = (a, b) => text(a) === text(b);

// Called every time the numbers are worked out, so no way of editing can be missed
export function seen(id, build) {
  const b = useful(build);
  const key = text(b);
  const p = known.get(id);
  if (p?.key === key) return;
  const now = JSON.parse(key);
  known.set(id, p ? { ...p, key, now, last: p.now, n: p.n + 1 } : { key, now, last: null, first: now, n: 0 });
}
// "last" is before the last change, "first" is when you opened the build or chose to start again
export const before = (id, which) => {
  const p = known.get(id);
  const b = p?.[which];
  return b && text(b) !== p.key ? b : null;
};
export const turn = (id) => known.get(id)?.n || 0;
export function restart(id) {
  const p = known.get(id);
  if (p) known.set(id, { ...p, first: p.now });
}

// What was changed, in words
export function words(a, b, R) {
  const out = [];
  const say = (t) => out.push(t);
  if (a.cls !== b.cls || a.sub !== b.sub) say(`Now a ${R.who(b)}`);
  if (a.level !== b.level) say(`Level ${a.level} to ${b.level}`);
  for (const s of b.skills) {
    const o = a.skills.find((x) => x.n === s.n);
    if (!o) {
      say(`Added ${s.n}`);
      continue;
    }
    const [more, less] = [s.sup.filter((n) => !o.sup.includes(n)), o.sup.filter((n) => !s.sup.includes(n))];
    if (more.length && less.length) say(`${less.join(', ')} to ${more.join(', ')} in ${s.n}`);
    else if (more.length) say(`Added ${more.join(', ')} to ${s.n}`);
    else if (less.length) say(`Took ${less.join(', ')} out of ${s.n}`);
    if (o.l !== s.l) say(`${s.n} level ${o.l} to ${s.l}`);
    else if (o.q !== s.q || o.w !== s.w) say(`Changed ${s.n}`);
    if (o.e !== s.e) say(`How often you use ${s.n}`);
  }
  if (a.skills[0] && b.skills[0] && a.skills[0].n !== b.skills[0].n && a.skills.some((x) => x.n === b.skills[0].n)) say(`${b.skills[0].n} comes first now`);
  for (const s of a.skills) if (!b.skills.some((x) => x.n === s.n)) say(`Removed ${s.n}`);
  for (const s of R.SLOTS) {
    const [o, n] = [a.gear[s.id], b.gear[s.id]];
    if (same(o, n)) continue;
    const [was, now] = [R.item(o)?.name, R.item(n)?.name];
    say(!n ? `Took off ${was || 'an item'}` : !o ? `Put on ${now}` : was === now ? `Changed ${now}` : `${was} to ${now}`);
  }
  const name = (i) => R.nodeText(b, R.G.node.get(i) || { s: [] }).name;
  for (const [t, l] of [
    ['Took', b.tree.filter((i) => !a.tree.includes(i))],
    ['Removed', a.tree.filter((i) => !b.tree.includes(i))],
  ])
    if (l.length) say(l.length === 1 ? `${t} ${name(l[0])}` : `${t} ${l.length} passives`);
  if (!same(a.opt, b.opt) && same(a.tree, b.tree)) say('Another choice on a passive');
  if (!same([a.done, a.quest, a.pen], [b.done, b.quest, b.pen])) say('Story progress');
  if (!same(a.fix, b.fix)) say('Your own numbers');
  if (!same(a.sim, b.sim)) say('The fight you count with');
  return out;
}

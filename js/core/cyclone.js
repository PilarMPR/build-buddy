// The ready-made example build.
import { clean } from './clean.js';
import { Rules } from '../engine/rules.js';

const G = Rules.G;
const R = Rules;
export function cyclone() {
  const b = clean({ name: 'Cyclone Duelist', cls: 'Duelist', sub: 'Master at Arms', level: 65, quest: true });
  const sk = (n, w, sup) => b.skills.push({ n, l: Math.min(R.bestLevel(n, 65), 16), w, q: 1, sup });
  sk('Cyclone', 1, ['Burgeon I', 'Close Combat I', 'Rage I', 'Ancestral Call I']);
  sk('Bloodied Blade', 1, ['Rage I', 'Rapid Attacks I']);
  sk('Worldcutter', 2, ['Burgeon I', 'Heavy Swing', 'Ancestral Call I']);
  sk('Intimidate', 0, []);
  sk('Herald of Ash', 0, ['Magnified Area I']);
  sk('Herald of Blood', 0, ['Magnified Area I']);
  sk('Blade Conduit', 0, []);
  sk('Echoing Strikes', 0, []);
  b.skills = b.skills.filter((s) => G.gem.has(s.n)).map((s) => ({ ...s, sup: s.sup.filter((x) => R.works(G.gem.get(x), G.gem.get(s.n))) }));
  const find = (n, asc) =>
    [...G.node.values()]
      .filter((x) => x.n === n && !!x.a === asc && R.visible(b, x))
      .map((x) => [x.i, R.path(b, x.i)])
      .filter((x) => x[1])
      .sort((p, q) => p[1].length - q[1].length)[0];
  for (const n of ['Manifold Master', 'Weapon Mastery: Determination', 'Formative Years', 'Traditions of Combat', 'Karui Artefacts', 'Defensive Styles']) {
    const f = find(n, true);
    if (
      f &&
      R.cost(
        b,
        b.tree.filter((x) => G.node.get(x).a),
      ) +
        R.cost(b, f[1]) <=
        8
    )
      R.take(b, f[0]);
  }
  const o = (n, t) => {
    const x = [...G.node.values()].find((z) => z.n === n && z.a === 'Master at Arms'),
      i = x?.o?.findIndex((z) => z[0] === t);
    if (x && b.tree.includes(x.i) && i >= 0) b.opt[x.i] = i;
  };
  o('Formative Years', 'Pit Fighter');
  o('Defensive Styles', 'Abundance');
  const max = R.totals(b).ptsMax;
  for (const n of [
    'Remorseless',
    'Overwhelm',
    'Colossal Weapon',
    'Devastation',
    'Finality',
    'Perpetual Motion',
    'Battle Dance',
    'Ripping Blade',
    'Curved Weapon',
    'Spirit of Daresso',
    'Crushing Judgement',
    'Battle Trance',
    'Heavy Drinker',
    'Crushing Fear',
    'Tempered Defences',
    'Crushing Verdict',
    'Tribal Fury',
    'For Battle',
  ]) {
    const f = find(n, false);
    if (
      f &&
      R.cost(
        b,
        b.tree.filter((x) => !G.node.get(x).a),
      ) +
        f[1].length <=
        max
    )
      R.take(b, f[0], 0);
  }
  // Swap Strength points for Dexterity until every skill and weapon can be used
  b.gear = { w1m: { k: 'r', n: 'Two Hand Sword|Dread Longsword', m: [], r: [] }, w2m: { k: 'r', n: 'Two Hand Sword|Dread Longsword', m: [], r: [] } };
  for (const x of b.tree)
    if (G.node.get(x).t === 'attr') {
      const T = R.totals(b),
        { need } = R.check(b, T);
      if (T.d < need.d[0]) b.opt[x] = 1;
      else if (T.i < need.i[0]) b.opt[x] = 2;
    }
  b.notes =
    'A starting point, not a finished build. Cyclone spins through groups. Bloodied Blade builds you up before Cyclone unlocks. Worldcutter on weapon set 2 is for bosses.\n\nAdd your armour, rings and belt next. They have to bring your resistances to 75%.';
  return b;
}

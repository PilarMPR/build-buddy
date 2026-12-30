// "What do I do with this?" For every find in things.js: the best places in the open build, or why to keep it. No page code in here.
// Answers try changes with the full calculators, so they are generators that stop for a moment after each small part. See later.js
import { Craft } from './craft.js';
import { Dmg } from './damage-engine.js';
import { Guard } from './defence-engine.js';
import { Loot } from './loot.js';
import { Rules } from './rules.js';
import { Stats } from './stats.js';
import { Things } from './things.js';
import { Damage } from '../screens/damage-view.js';
import { Defence } from '../screens/defence-view.js';

export const Uses = (() => {
  const R = Rules;
  const G = R.G;
  const MANY = 3; // places in one answer
  const KIND = {
    any: /./,
    martial: /Sword|Mace|Dagger|Spear|Quarterstaff|Bow|Talisman/,
    caster: /^(Wand|Staff|Sceptre)$/,
    weapon: /Sword|Mace|Dagger|Spear|staff|Staff|bow|Bow|Talisman|Wand|Sceptre|Quiver/,
    armour: /Helmet|Body Armour|Gloves|Boots|Shield|Targe|Buckler|Focus/,
    body: /Body Armour/,
    jewellery: /^(Ring|Amulet|Belt)$/,
    ring: /^(Ring|Amulet)$/,
    amulet: /^Amulet$/,
    belt: /^Belt$/,
    jewel: /^Jewel$/,
    flask: /^Flask$/,
  };
  const fits = (kind, type) => kind.split('|').some((k) => KIND[k].test(type));
  const list = (l) => l.join(', ').replace(/, (?=[^,]*$)/, ' and ');
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : /x$/.test(w) ? 'es' : 's'}`;
  // "Adds (1-2) to (3-4)" keeps a dash, or it reads as four numbers. Two spaces after a slash: one sentence on two lines
  const range = (l) =>
    l
      .replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, /\) to \(/.test(l) ? '$1–$2' : '$1 to $2')
      .replace(/ \/ {2,}/g, ' ')
      .replace(/ \/ /g, ' and ');
  const a = (w) => `${/^[AEIOU]/i.test(w) ? 'an' : 'a'} ${w}`;
  // The first letter small, except in names
  const orbA = (o) => (/^(alloy|reveal|desecration|weapon)/.test(o) ? o : a(o));

  // What you wear
  function mine(b) {
    const worn = R.slotsOf(b)
      .filter((s) => b.gear[s.id])
      .map((s) => ({
        s: s.id,
        at: s.id,
        it: b.gear[s.id],
        x: R.item(b.gear[s.id]),
        where: s.name.toLowerCase().replace(/, main hand$/, (t) => (b.gear[s.id.replace('m', 'o')] ? t : '')),
      }));
    const twice = (o) => worn.some((z) => z !== o && z.x?.name === o.x?.name);
    for (const o of worn) if (o.x) o.name = `${o.x.name}${twice(o) || /^w/.test(o.s) ? `, ${o.where}` : ''}`;
    return worn.filter((o) => o.x);
  }
  // And what is in the bag. Finding a place for each item takes a moment, so it stops after every one
  function* owned(b) {
    const l = mine(b);
    for (const [w, z] of b.bag.entries()) {
      const x = z.k === 'item' && R.item(z.it);
      if (!x) continue;
      const at = Loot.uses(b, x.type) && Loot.place(b, z.it);
      if (at) l.push({ w, at: at.s, it: z.it, x, name: `${x.name}, in your bag` });
      yield;
    }
    return l;
  }
  // 0 normal, 1 magic, 2 rare, 3 unique, null when the player has not said it
  const rarity = (o) => (o.it.k === 'u' ? 3 : (o.it.q ?? (o.x.own ? null : o.it.m.length ? 2 : 0)));
  const room = (o, q) => [0, 1].map((p) => Math.max(0, (q === 1 ? 1 : Stats.cap({ ...o.it, q })) - Stats.count(o.it, p)));
  const roomText = (f) => list([f[1] && plural(f[1], 'prefix'), f[0] && plural(f[0], 'suffix')].filter(Boolean));

  const put = (b, s, it) => ({ ...b, gear: { ...b.gear, [s]: it } });
  // The skill a place matters for: the main one, or the strongest skill of weapon set 2 or 3
  function skillOf(b, s) {
    const main = Damage.main(b);
    const set = +/^w([23])/.exec(s)?.[1];
    if (!set || b.skills[main]?.w === set) return { i: main, k: 1 };
    const l = b.skills.map((z, i) => [z.w === set ? Dmg.calc(b, i, 0, { quiet: 1 })?.dps || 0 : 0, i]).sort((p, q) => q[0] - p[0]);
    return { i: l[0]?.[0] ? l[0][1] : -1, k: 0.6 };
  }
  // What another item in this place would change. "s" is one number to rank by
  function gain(b, s, it) {
    const { i, k } = Dmg.ready() ? skillOf(b, s) : { i: -1 };
    const p = i < 0 ? null : Damage.pct(b, put(b, s, it), i);
    const dmg = p == null || Math.abs(p) < 0.5 ? null : { p, n: b.skills[i].n };
    const tough = Guard.ready() ? Defence.effect(b, { op: 'gear', s, it }) : null;
    return { dmg, tough, s: ((dmg?.p || 0) * k) / 4 + (tough?.p || 0) / 3 };
  }
  const says = (g) => [g.dmg?.p > 0 && Damage.say(g.dmg), g.tough?.p > 0 && Defence.say(g.tough)].filter(Boolean).join(', ');
  const verdict = (t, d) => ({ t, d, no: true });
  const quote = (l) => list(l.map((m) => `“${m.x}”`));

  // The ordinary rune that helps most in this place, and the Perfect one when that is even better
  function* runeFor(b, o) {
    const l = new Set(G.runes.filter((r) => / Rune$/.test(r.n) && !/'/.test(r.n) && (r.l || 0) <= b.level && R.okRune(r, o.x.type)).map((r) => r.n));
    const by = [];
    for (const n of l) {
      const g = gain(b, o.s, { ...o.it, r: [...(o.it.r || []), n] });
      if (g.s > 0.05) by.push({ n, ...g });
      yield;
    }
    by.sort((p, q) => q.s - p.s);
    const best = by.find((r) => !/^(Perfect|Masterwork) /.test(r.n));
    const top = by[0] !== best ? by[0] : null;
    return best || top ? { ...(best || top), top: best && top } : null;
  }
  const gives = (n, type) =>
    G.runes
      .filter((r) => r.n === n && R.okRune(r, type))
      .flatMap((r) => r.m)
      .map(range)
      .join('. ');

  function* socket(b) {
    const can = mine(b).filter(
      (o) => o.x.base?.k && o.x.type !== 'Sceptre' && !o.it.c && o.it.o !== 2 && (o.it.r || []).length < o.x.base.k && Loot.uses(b, o.x.type),
    );
    if (!can.length)
      return [
        verdict('Keep it for now', 'You wear nothing that can take another socket. It works on weapons, wands, staves and armour that are not corrupted.'),
      ];
    for (const o of can) {
      o.rune = yield* runeFor(b, o);
      // A plain item is soon replaced, and the socket goes with it
      o.rank = (o.rune?.s || 0) * (rarity(o) === 0 ? 0.9 : 1);
    }
    can.sort((p, q) => q.rank - p.rank);
    const first = can[0];
    const then = (o, open) => {
      if (!o.rune) return 'No ordinary rune for it helps you at your level, so the socket can wait.';
      const { n, top } = o.rune;
      return `${open ? 'Put' : 'Then put'} ${a(n)} in it: ${gives(n, o.x.type)}.${top ? ` With ${a(top.n)} it is ${says(top)}.` : ''}`;
    };
    const use = (o, i) => ({
      t: i ? o.name : `Use it on your ${o.name}`,
      e: o.rune ? says(o.rune) : '',
      d: then(o),
      do: { op: 'sock', s: o.s },
      btn: 'I used it',
    });
    const open = can.filter((o) => o.it.o === 1 && o.rune);
    const shut = can.filter((o) => o.it.o !== 1);
    const rows = [
      ...open.slice(0, 1).map((o) => ({
        t: `Keep the orb, and fill the empty socket of your ${o.name} first`,
        e: says(o.rune),
        d: `${then(o, true)} You do not need an orb for a socket you already have.`,
        do: { op: 'rune', s: o.s, n: o.rune.n, spare: true },
        btn: 'Put it in',
      })),
      ...shut.slice(0, MANY - Math.min(1, open.length)).map((o, i) => use(o, i + open.length)),
    ];
    if (!rows.length) rows.push(verdict('Keep it for now', 'Your items still have empty sockets. Fill those first.'));
    const plain = !open.length && first.it.k === 'r' && !first.x.own && !first.it.m.length;
    if (plain)
      rows.push({
        t: `Wait if you will replace your ${first.x.name} soon`,
        d: 'It has no stats yet. The socket stays on it and does not move to your next one.',
        mark: 'Before you use it',
      });
    const ask =
      first.it.o == null ? { s: first.s, name: first.name } : first.it.o === 1 || first.it.o === 0 ? { s: first.s, name: first.name, o: first.it.o } : null;
    return Object.assign(rows, { ask });
  }

  function* jeweller(b, n) {
    const T = R.totals(b);
    const tier = b.level < 16 ? 1 : b.level < 33 ? 2 : b.level < 53 ? 3 : 5;
    const main = Damage.main(b);
    const dps = b.skills.map((_, i) => (Dmg.ready() ? Dmg.calc(b, i, 0, { quiet: 1 })?.dps || 0 : 0));
    const most = Math.max(1, ...dps);
    const l = [];
    for (const [i, s] of b.skills.entries()) {
      const g = G.gem.get(s.n);
      const have = s.k || s.sup.length;
      if (!g?.t || have >= n) continue;
      const fam = new Set(s.sup.map((z) => G.gem.get(z)?.f));
      let best = null;
      if (dps[i])
        for (const u of G.gems) {
          // Some supports only work after moving or waiting, so their number would promise too much
          if (!u.s || !u.t || /Conditional/.test(u.g) || u.t > tier || fam.has(u.f) || b.no?.includes(u.n) || !R.works(u, g) || R.lacks(b, u.n, 1, T, s).length)
            continue;
          const p = Damage.pct(b, { ...b, skills: b.skills.map((z, k) => (k === i ? { ...z, sup: [...z.sup, u.n] } : z)) }, i);
          if (p > (best?.p || 0.5)) best = { p, n: s.n, u: u.n };
          yield;
        }
      l.push({ i, s, have, best, rank: (best?.p || 0) * (i === main ? 1 : dps[i] / most) + (i === main ? 1 : 0) });
    }
    l.sort((p, q) => q.rank - p.rank);
    const rows = l.slice(0, MANY).map(({ i, s, have, best }, k) => ({
      t: k ? s.n : `Use it on ${s.n}`,
      e: best ? Damage.say(best) : '',
      d: `${s.k ? `It goes from ${plural(have, 'support socket')} to ${n}.` : `${have ? `It holds ${plural(have, 'support')} now` : 'It has no supports yet'}. If the gem already has ${n} sockets, choose another skill.`}${best ? ` ${n - have > 1 ? 'Start with' : 'Then add'} ${best.u}.` : ''}`,
      do: { op: 'socks', i, k: n },
      btn: 'I used it',
    }));
    const full = b.skills[main];
    if (rows.length && full && !l.some((z) => z.i === main))
      rows.push({
        t: `Not on ${full.n}`,
        d: `It already has ${full.k || full.sup.length} ${full.k ? 'support sockets' : 'supports'}.${n < 5 && (full.k || full.sup.length) < 5 ? " A Perfect Jeweller's Orb would give it a fifth socket." : ''}`,
        mark: 'No use',
      });
    return rows.length
      ? rows
      : [
          verdict(
            'Keep it for now',
            b.skills.length ? `All your skills already have ${n} supports or more.` : 'Add your skills on Plan first, and I say which one it helps most.',
          ),
        ];
  }

  function* quality(b, kind, max) {
    const l = [];
    for (const o of mine(b)) {
      if (!fits(kind, o.x.type) || o.it.c || (o.it.y || 0) >= max || !Loot.uses(b, o.x.type)) continue;
      const counted = kind === 'weapon' ? !!o.x.base?.w : kind === 'armour';
      const next = R.quality(o.it, max);
      const g = counted ? gain(b, o.s, next) : { s: 0 };
      const was = kind === 'armour' && Guard.piece(o.it);
      const now = was && Guard.piece(next);
      const num = was
        ? list(
            [
              ['Armour', 'armour'],
              ['Evasion', 'evasion'],
              ['EnergyShield', 'energy shield'],
            ]
              .filter(([k]) => was[k])
              .map(([k, w]) => `${w} from ${Math.round(was[k])} to ${Math.round(now[k])}`),
          )
        : '';
      const know = !o.x.own || o.it.y != null;
      l.push({
        o,
        s: g.s + (num ? 0.01 : 0),
        e: says(g) && `up to ${says(g)}`,
        d: counted
          ? `${num ? `${num[0].toUpperCase()}${num.slice(1)}. ` : ''}That is at ${max}% quality${know ? '' : ', if it has none now'}, and it takes several.`
          : 'The app does not count what quality does here.',
        y: counted ? { s: o.s, now: o.it.y || 0, max, know } : null,
      });
      yield;
    }
    l.sort((p, q) => q.s - p.s);
    if (!l.length)
      return [
        verdict(
          'Keep them for now',
          `You wear nothing they can make better: it has to be ${{ weapon: 'a martial weapon', caster: 'a wand, staff or sceptre', armour: 'a piece of armour', flask: 'a flask' }[kind]} below ${max}% quality that is not corrupted.`,
        ),
      ];
    return l.slice(0, MANY).map(({ o, e, d, y }, i) => ({ t: i ? o.name : `Use them on your ${o.name}`, e, d, y }));
  }

  function prism(b) {
    const s = b.skills[Damage.main(b)] || b.skills[0];
    if (!s) return [verdict('Keep it for now', 'Add your skills on Plan first.')];
    return [{ t: `Use it on ${s.n}`, d: 'It is your main skill, so it helps in every fight. The app does not count gem quality, so there is no number here.' }];
  }

  const CATALYST = 20;
  function* catalyst(b, id, jewel) {
    const re = new RegExp(id);
    const l = [];
    for (const o of mine(b)) {
      if (!fits(jewel ? 'jewel' : 'ring', o.x.type) || o.it.c || o.it.k !== 'r') continue;
      const hit = o.it.m.filter((m) => re.test(m.x));
      if (!hit.length) continue;
      const up = (x) =>
        R.mid(x).replace(/\d+(\.\d+)?/g, (n, dot) => (dot ? Math.round(n * (1 + CATALYST / 100) * 10) / 10 : Math.floor(n * (1 + CATALYST / 100))));
      const g = gain(b, o.s, { ...o.it, m: o.it.m.map((m) => (hit.includes(m) ? { ...m, x: up(m.x) } : m)) });
      l.push({ o, g, d: `${hit.map((m) => `${R.mid(m.x)} becomes ${up(m.x)}`).join('. ')}. That is at ${CATALYST}% quality, and it takes several.` });
      yield;
    }
    l.sort((p, q) => q.g.s - p.g.s);
    if (!l.length) return [verdict('Keep it for now', `None of the ${jewel ? 'jewels' : 'rings and amulets'} you wear has a stat it makes stronger.`)];
    return l.slice(0, MANY).map(({ o, g, d }, i) => ({ t: i ? o.name : `Use it on your ${o.name}`, e: says(g) && `up to ${says(g)}`, d }));
  }

  const RES = { f: 'Fire', c: 'Cold', l: 'Lightning', h: 'Chaos' };
  function flux(b, id) {
    const short = (T) => ['f', 'c', 'l'].reduce((t, k) => t + Math.max(0, 75 - T[k]), 0) + Math.max(0, 75 - T.h) * 0.6;
    const T = R.totals(b);
    const l = [];
    for (const o of mine(b)) {
      if (o.it.k !== 'r' || o.it.c) continue;
      const from = o.it.m.filter((m) => Object.entries(RES).some(([k, n]) => k !== id && k !== 'h' && new RegExp(`to ${n} Resistance$`).test(m.x)));
      if (!from.length) continue;
      const each = from.map((m) =>
        R.totals(
          put(b, o.s, {
            ...o.it,
            m: o.it.m.map((z) => (z === m ? { ...z, x: z.x.replace(/(Fire|Cold|Lightning) Resistance$/, `${RES[id]} Resistance`) } : z)),
          }),
        ),
      );
      const s = each.reduce((t, z) => t + short(T) - short(z), 0) / each.length;
      if (s > 1)
        l.push({
          o,
          s,
          d: `${from.map((m) => R.mid(m.x)).join(' or ')} would become ${RES[id].toLowerCase()} resistance. That goes from ${T[id]}% to ${each[0][id]}%.`,
        });
    }
    l.sort((p, q) => q.s - p.s);
    if (!l.length)
      return [verdict('Keep it for now', `It would not bring your resistances closer to 75%. Your ${RES[id].toLowerCase()} resistance is ${T[id]}%.`)];
    return l.slice(0, MANY).map(({ o, d }, i) => ({ t: i ? o.name : `Use it on your ${o.name}`, d }));
  }

  // Which stats of an item do nothing for this build, and how many it has
  function* stats(b, o) {
    const poor = yield* Loot.poorSteps(b, o.it, o.at);
    return { poor, all: [...(o.it.m || []), ...(o.it.h || [])].filter((m) => m.p < 2).length };
  }
  const link = (o) => (o.s ? { op: 'craft', s: o.s } : { op: 'craft', w: o.w });
  function* craftable(b) {
    return (yield* owned(b)).filter((o) => Craft.can(o.it) && Loot.uses(b, o.x.type) && !(o.x.base?.rl > b.level));
  }
  const KEEP = 'Keep it for now';
  const NEED = {
    trans: ['a normal item', (o, q) => q === 0],
    alch: ['a normal item', (o, q) => q === 0],
    aug: ['a magic item with a free place', (o, q) => q === 1 && room(o, 1).some(Boolean)],
    regal: ['a magic item', (o, q) => q === 1],
    exalt: ['a rare item with a free place', (o, q) => q === 2 && room(o, 2).some(Boolean)],
  };
  function* orb(b, kind) {
    if (kind === 'vaal')
      return [
        verdict(
          'Do not use it on what you wear now',
          'Use it last, when an item is finished, and only on something you can afford to lose. A spare item is the safest one to try it on.',
        ),
      ];
    if (kind === 'chance')
      return [verdict('Use it on a normal item you do not need', 'It can turn into the unique version of that item type. Never use it on something you wear.')];
    if (kind === 'extract') {
      const o = (yield* owned(b)).find((z) => z.w != null && z.it.r?.length);
      return [
        o
          ? { t: `Use it on your ${o.name}`, d: `You get back ${list(o.it.r)}, unless a rune is bound to the item. The item itself is gone.` }
          : verdict('Keep it until you replace an item', 'It is for an old item with good runes in it.'),
      ];
    }
    const all = yield* craftable(b);
    const rows = [];
    if (NEED[kind]) {
      const [what, ok] = NEED[kind];
      const l = all.filter((o) => ok(o, rarity(o)));
      for (const o of l) {
        const { poor, all: n } = yield* stats(b, o);
        o.good = n - poor.length;
        o.n = n;
        // Half of its stats or more do nothing, so another item is a better start
        o.rank = (o.s ? 10 : 0) + o.good - poor.length * 1.5 + (kind === 'regal' && !room(o, 1).some(Boolean) ? 3 : 0);
      }
      l.sort((p, q) => q.rank - p.rank);
      for (const o of l.slice(0, MANY)) {
        const q = rarity(o);
        const has = o.n ? ` ${o.good} of its ${plural(o.n, 'stat')} ${o.good === 1 ? 'helps' : 'help'} you.` : '';
        rows.push({
          t: rows.length ? o.name : `Use it on your ${o.name}`,
          d: `${q === 0 ? 'It is a normal item without stats.' : `It has room for ${roomText(room(o, kind === 'regal' ? 2 : q))}.${has}`} Craft shows which stats can land.`,
          do: link(o),
          btn: 'Craft',
        });
      }
      const unsure = all.find((o) => rarity(o) == null);
      if (!rows.length)
        rows.push(
          verdict(
            KEEP,
            `It needs ${what}, and you have none that is worth it.${unsure ? ` I do not know the rarity of your ${unsure.name}. You can fill it in on Craft.` : ''}`,
          ),
        );
      return rows;
    }
    // These take something away, or only make sense on a good item
    const l = all.filter((o) => rarity(o) === 2);
    for (const o of l) Object.assign(o, yield* stats(b, o));
    const free = l.filter((o) => room(o, 2).some(Boolean));
    if (kind === 'chaos' || kind === 'annul') {
      const bad = l
        .filter((o) => o.all && o.poor.length >= o.all / 2 && (kind === 'annul' || !free.includes(o)))
        .sort((p, q) => q.poor.length / q.all - p.poor.length / p.all);
      for (const o of bad.slice(0, MANY))
        rows.push({
          t: rows.length ? o.name : `Use it on your ${o.name}`,
          d: `${plural(o.poor.length, 'stat')} of its ${o.all} ${o.poor.length === 1 ? 'does' : 'do'} nothing for you: ${quote(o.poor)}. It removes one at random, so it can also take a good one.`,
          do: link(o),
          btn: 'Craft',
        });
      if (rows.length) return rows;
      if (kind === 'chaos' && free.length)
        rows.push(
          verdict(
            KEEP,
            `Your ${list(free.slice(0, 2).map((o) => o.name))} still ${free.length === 1 ? 'has' : 'have'} free places. An Exalted Orb fills those without removing anything.`,
          ),
        );
      else
        rows.push(
          verdict(
            KEEP,
            l.length
              ? 'Most stats on your rare items help you, so it would probably take a good one.'
              : 'It needs a rare item, and you have none that is worth it.',
          ),
        );
      rows.push({ t: 'Use it later', d: `It is for an item with ${kind === 'chaos' ? 'no free places and ' : ''}stats you do not need.` });
      return rows;
    }
    const four = (o) => o.all >= 4 && o.poor.length <= o.all / 4;
    const good = l
      .filter((o) => (kind === 'fract' ? four(o) : o.all >= 4 && o.poor.length <= o.all / 3 && !free.includes(o)))
      .sort((p, q) => q.all - q.poor.length - (p.all - p.poor.length));
    for (const o of good.slice(0, MANY))
      rows.push({
        t: rows.length ? o.name : `Use it on your ${o.name}`,
        d: `${o.all - o.poor.length} of its ${o.all} stats help you.${kind === 'fract' ? ' It locks one of them at random.' : ' Do it when the numbers on it are low.'}`,
      });
    return rows.length
      ? rows
      : [
          verdict(
            KEEP,
            kind === 'fract'
              ? 'It is for a rare item with at least four stats that nearly all help you.'
              : 'It is for a finished item: no free places, and stats that help you.',
          ),
        ];
  }

  // Finds that replace a stat. With "choose" the player picks it, and otherwise it is random
  function* weak(b, kind, choose, side) {
    const l = [];
    for (const o of mine(b)) {
      if (rarity(o) !== 2 || o.it.c || !fits(kind, o.x.type)) continue;
      const { poor, all } = yield* stats(b, o);
      const p = side == null ? poor : poor.filter((m) => m.p === side);
      if (p.length && (choose || poor.length >= all / 2)) l.push({ o, p, all, s: p.length / all });
    }
    l.sort((p, q) => q.s - p.s);
    if (!l.length) return [verdict(KEEP, `None of your rare items it works on has ${choose ? 'a stat you can miss' : 'enough stats you can miss'}.`)];
    return l.slice(0, MANY).map(({ o, p, all }, i) => ({
      t: i ? o.name : `Use it on your ${o.name}`,
      d: choose
        ? `${p.length === 1 ? 'This stat does' : 'These stats do'} nothing for you, so replace ${p.length === 1 ? 'it' : 'one of them'}: ${quote(p)}.`
        : `${plural(p.length, 'stat')} of its ${all} ${p.length === 1 ? 'does' : 'do'} nothing for you: ${quote(p)}.`,
    }));
  }
  function* best(b, kind) {
    const l = [];
    for (const o of mine(b)) {
      if (rarity(o) !== 2 || o.it.c || !fits(kind, o.x.type)) continue;
      const { poor } = yield* stats(b, o);
      const good = [...o.it.m, ...(o.it.h || [])].filter((m) => m.p < 2 && !poor.includes(m));
      if (good.length) l.push({ o, good });
    }
    l.sort((p, q) => q.good.length - p.good.length);
    if (!l.length) return [verdict(KEEP, 'You wear no rare item it works on with a stat that helps you.')];
    return l.slice(0, MANY).map(({ o, good }, i) => ({ t: i ? o.name : `Use it on your ${o.name}`, d: `Mark a stat that helps you: ${quote(good)}.` }));
  }
  function roomy(b, kind) {
    const l = mine(b).filter((o) => rarity(o) === 2 && !o.it.c && fits(kind, o.x.type) && room(o, 2).some(Boolean));
    if (!l.length) return [verdict(KEEP, 'It works best on a rare item with a free place, and you wear none it can go on.')];
    return l.slice(0, MANY).map((o, i) => ({ t: i ? o.name : `Use it on your ${o.name}`, d: `It has room for ${roomText(room(o, 2))}.` }));
  }

  function* essence(b, m, swap) {
    const l = [];
    const worn = mine(b);
    for (const [types, line] of m) {
      for (const o of worn) {
        if (!types.split(', ').includes(o.x.type) || o.it.k !== 'r' || !Loot.uses(b, o.x.type)) continue;
        const right = !o.it.c && rarity(o) === (swap ? 2 : 1);
        const g = gain(b, o.s, Loot.add(o.it, { x: line, p: 2, g: 'own ' + line.slice(0, 60) }));
        const poor = right && swap ? yield* stats(b, o) : null;
        l.push({ o, g, line, right: right && (!swap || poor.poor.length >= poor.all / 2) });
        yield;
      }
    }
    // One answer for each kind of item, and what can be done now comes first
    l.sort((p, q) => q.right - p.right || q.g.s - p.g.s);
    const seen = new Set();
    const rows = l
      .filter((z) => (z.right || z.g.s > 0.05) && !seen.has(z.o.x.type) && seen.add(z.o.x.type))
      .slice(0, MANY)
      .map((z, i) => ({
        t: z.right ? (i ? z.o.name : `Use it on your ${z.o.name}`) : `Save it for ${a(swap ? 'rare' : 'magic')} ${z.o.x.type.toLowerCase()}`,
        e: says(z.g),
        d: `It adds “${range(z.line)}”.${z.right ? '' : swap ? ' Use it on one with a stat you can miss.' : ' Start with one that already has a stat that helps you.'}`,
        ...(z.right && !swap && Craft.can(z.o.it) ? { do: link(z.o), btn: 'Craft' } : {}),
        no: !i && !z.right,
      }));
    if (rows.length) return rows;
    return [
      verdict(
        KEEP,
        `It gives ${m
          .slice(0, 2)
          .map(([types, line]) => `“${range(line)}” on ${list(types.split(', ').slice(0, 3)).toLowerCase()}`)
          .join(', and ')}. The app sees nothing you wear that this helps.`,
      ),
    ];
  }

  function* emotion(b, m, old) {
    const slot = R.SLOTS.find((s) => /^jewel/.test(s.id))?.id;
    const rows = [];
    for (const [where, line] of m)
      for (const t of where.split(', ').filter((z) => !/^(prefix|suffix)$/.test(z))) {
        const n = `Jewel|${t}`;
        const real = !old && slot && G.base.has(n);
        const bare = b.gear[slot]?.n === n ? b.gear[slot] : { k: 'r', n, m: [], r: [] };
        const g = real ? gain(put(b, slot, bare), slot, { ...bare, m: [...bare.m, { x: line, p: 2, g: 'own ' + line.slice(0, 60) }] }) : { s: 0 };
        rows.push({
          s: g.s,
          jewel: t,
          t: `rare ${t} jewel`,
          e: says(g),
          d: `It adds “${range(line)}”.${says(g) || old ? '' : ' The app sees no use for that in your build.'}`,
        });
        yield;
      }
    rows.sort((p, q) => q.s - p.s);
    const helps = rows.filter((r) => r.s > 0.05);
    const l = (helps.length ? helps : rows).slice(0, MANY).map((r, i) => ({
      t: `${i ? 'Or on' : 'Use it on'} ${a(r.t)}`,
      e: r.e,
      d: helps.length ? r.d : r.d.replace(/ The app sees.*/, ''),
      no: !i && !helps.length,
    }));
    if (!helps.length)
      l.unshift(
        verdict(
          KEEP,
          old
            ? 'It is for a Time-Lost jewel with a stat you can miss. The app does not count jewels that change the passives around them.'
            : 'None of its stats do something for you that the app can count.',
        ),
      );
    if (l[1]) delete l[1].no;
    if (!R.sockets(b))
      l.push({ t: 'You have no jewel socket yet', d: 'Take one on the passive tree first. A jewel does nothing without it.', mark: 'Before you use it' });
    return l.slice(0, MANY + 1);
  }

  // The lowest level a stat with these numbers can have
  function levelOf(m, base) {
    const s = Stats.shape(m.x.split(' / ')[0]);
    const l = G.mods
      .filter((z) => z.g === m.g && z.p === m.p && R.okMod(z, base))
      .flatMap((z) => z.t)
      .filter(([, x]) => {
        const t = Stats.shape(x.split(' / ')[0]);
        return (
          t.t === s.t &&
          t.v.length === s.v.length &&
          t.v.every((r, i) => (s.v[i][0] + s.v[i][1]) / 2 >= r[0] - 1e-9 && (s.v[i][0] + s.v[i][1]) / 2 <= r[1] + 1e-9)
        );
      })
      .map(([lv]) => lv);
    return l.length ? Math.min(...l) : null;
  }
  function* omen(b, orbName, how, ...o) {
    const on = { t: `It goes with ${orbA(orbName)}`, d: 'Turn the omen on in your inventory first, and then use the other one.' };
    if (how === 'map') return [verdict('Keep it for your waystones', 'It does nothing for your gear.'), on];
    if (how === 'wait') return [verdict(`Keep it for ${o[0]}`, 'There is no hurry. It stays in your stash until you need it.'), on];
    const [p, q, kind] = o;
    const l = (yield* craftable(b)).filter((z) => !kind || fits(kind, z.x.type));
    const rows = [];
    const add = (z, d) => rows.length < 2 && rows.push({ t: rows.length ? z.name : `Use it on your ${z.name}`, d });
    if (how === 'plain') for (const z of l.filter((y) => rarity(y) === 0)) add(z, 'It is a normal item without stats, so there is nothing to lose.');
    else if (how === 'two')
      for (const z of l.filter((y) => rarity(y) === 2 && room(y, 2)[0] + room(y, 2)[1] > 1))
        add(z, `It has room for ${roomText(room(z, 2))}, so both stats fit.`);
    else if (how === 'more')
      for (const z of l.filter((y) => rarity(y) === q)) {
        const f = room(z, 2);
        const { poor, all } = yield* stats(b, z);
        if ((p == null ? f[0] + f[1] : f[p]) && poor.length <= all / 2)
          add(z, `It has room for ${p == null ? roomText(f) : plural(f[p], p ? 'prefix' : 'suffix')}.`);
      }
    else {
      const keep = [];
      for (const z of l.filter((y) => rarity(y) === 2)) {
        const { poor } = yield* stats(b, z);
        const side = [...z.it.m, ...(z.it.h || [])].filter((m) => m.p < 2 && (p == null || m.p === p));
        if (!side.length) continue;
        if (how === 'lowest') {
          const lv = side.map((m) => [levelOf(m, z.x.base), m]);
          if (lv.some(([n]) => n == null)) continue;
          const [, m] = lv.sort((c, d) => c[0] - d[0])[0];
          poor.includes(m)
            ? add(z, `It would remove “${m.x}”, which does nothing for you.`)
            : keep.push(`On your ${z.name} it would remove “${m.x}”, which you want to keep.`);
        } else {
          const bad = side.filter((m) => poor.includes(m));
          if (bad.length >= Math.max(1, side.length / 2))
            add(
              z,
              `${bad.length} of its ${side.length}${p == null ? '' : p ? ' prefixes' : ' suffixes'} ${bad.length === 1 ? 'does' : 'do'} nothing for you: ${quote(bad)}.`,
            );
        }
      }
      if (!rows.length)
        return [
          verdict(KEEP, keep[0] || 'Your items have no stat there that you can miss.'),
          { ...on, d: `${on.d} Use both on an item with a stat you do not need.` },
        ];
    }
    if (!rows.length) rows.push(verdict(KEEP, `You have no item now that it helps.`));
    return [...rows, on];
  }

  const ANSWER = {
    socket,
    jewel: jeweller,
    quality,
    prism,
    catalyst,
    flux,
    orb,
    weak,
    best,
    room: roomy,
    omen,
    shard: (b, orbName) => [verdict('Keep collecting', `When you have ten, look for ${orbName} here to see where it helps you most.`)],
    late: (b, what) => [verdict(`Save it for ${what}`, 'There is no hurry. It stays in your stash until you need it.')],
    tell: (b, t, d) => [verdict(t, d)],
    map: () => [verdict('Keep it for your waystones', 'It does nothing for your gear.')],
  };
  // The answers for one find, best first. The list has "ask" when one question comes first
  function* steps(b, n, X) {
    const x = Things.get(n, X);
    if (!x) return [];
    const [how, ...more] = x.u;
    const r = how === 'essence' ? essence(b, x.m, ...more) : how === 'emotion' ? emotion(b, x.m, ...more) : ANSWER[how](b, ...more);
    return Array.isArray(r) ? r : yield* r;
  }
  return { steps };
})();

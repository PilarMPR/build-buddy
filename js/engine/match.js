// What an item goes with: the skills, supports, passives and gear in the build that work together with its stats,
// what is still missing for them, and what to look for next. No page code in here.
import { Craft } from './craft.js';
import { Ideas } from './ideas.js';
import { Loot } from './loot.js';
import { Plan } from './plan.js';
import { Rules } from './rules.js';
import { Damage } from '../screens/damage-view.js';
import { Defence } from '../screens/defence-view.js';

export const Match = (() => {
  const R = Rules;
  const G = R.G;
  const list = (l, most = 3) => {
    const x = l.length > most ? [...l.slice(0, most), `${l.length - most} more`] : l;
    return x.join(', ').replace(/, (?=[^,]*$)/, ' and ');
  };
  const uniq = (l) => [...new Set(l)];

  // One part of a build causes something and another part gets more from it. "give" and "want" read stat lines, passives and
  // supports. "may" is a weaker sign, such as added fire damage, which only sometimes sets an enemy on fire
  const charge = (c) => ({
    id: c,
    name: `${c} Charges`,
    give: new RegExp(`(gain|grants?|gaining) (an? |\\w+ )?(additional )?${c} Charges?(?! instead)`, 'i'),
    want: new RegExp(`(consum|spen|expend)\\w* .*${c} Charge|per ${c} Charge|Maximum ${c} Charges|${c} Charge Duration|when you gain an? ${c} Charge`, 'i'),
    a: `Give you ${c} Charges`,
    b: 'Use them',
    none: `nothing in your build gives you ${c} Charges yet`,
    idle: `nothing in your build uses ${c} Charges yet`,
  });
  const TOPICS = [
    {
      id: 'Bleeding',
      name: 'Bleeding',
      give: /(chance to (cause|inflict)|(?<!when )inflict(s|ing)?|to cause) (?!.*targets).*Bleeding|(giving|causing) it .*inflict Bleeding/i,
      want: /(Magnitude|Duration) of [^.]*Bleed|Bleeding (Duration|Magnitude|you inflict|targets?|enem)|against [^.]*Bleeding|potent Bleeding|Aggravate/i,
      a: 'Make enemies bleed',
      b: 'Do more with bleeding',
      none: 'nothing in your build makes enemies bleed yet',
    },
    {
      id: 'Poison',
      name: 'Poison',
      give: /chance to Poison|(?<!when )inflict(s|ing)? (an extra )?Poison|Poisons the Enemy|(giving|causing) it [^.]*(inflict )?Poison(?! it)/i,
      want: /(Magnitude|Duration) of [^.]*Poison|Poison (Duration|Magnitude|you inflict|it applies)|against [^.]*Poisoned|Poisoned (targets?|enem)|potent Poison|Poisons are on/i,
      a: 'Poison enemies',
      b: 'Do more with poison',
      none: 'nothing in your build poisons enemies yet',
    },
    {
      id: 'Ignite',
      name: 'Burning',
      give: /chance to Ignite|Flammability|(?<!when )inflict(s|ing)? Ignite|Ignites (enem|targets)/i,
      may: /Adds .* Fire Damage|as (Extra )?Fire Damage/i,
      want: /Ignite (Magnitude|Duration)|(Magnitude|Duration) of [^.]*Ignite|Ignites? you inflict|its Ignites|against [^.]*(Ignited|Burning)|(?<!an enemy )Ignited (enem|targets?)/i,
      a: 'Set enemies on fire',
      b: 'Do more with burning',
      none: 'nothing in your build sets enemies on fire yet',
    },
    {
      id: 'Shock',
      name: 'Shock',
      give: /chance to Shock|Shock Chance|(?<!when )inflict(s|ing)? Shock|Shocks? enem/i,
      may: /Adds .* Lightning Damage|as (Extra )?Lightning Damage/i,
      want: /(Magnitude|Duration) of [^.]*Shock|Shock Duration|its Shocks|Shocked (enem|targets?)|against [^.]*Shocked|Your Shocks/i,
      a: 'Shock enemies',
      b: 'Do more with shock',
      none: 'nothing in your build shocks enemies yet',
    },
    {
      id: 'Freeze',
      name: 'Freezing',
      give: /Freeze Buildup|effective at Freezing|chance to Freeze/i,
      may: /Adds .* Cold Damage|as (Extra )?Cold Damage/i,
      want: /(Frozen|Chilled) (enem|targets?)|against [^.]*(Frozen|Chilled)|Freeze (it|you) inflicts?|Freezing a target|(Chill|Freeze) Duration on Enem|Magnitude of Chill you/i,
      a: 'Freeze or chill enemies',
      b: 'Do more with cold enemies',
      none: 'nothing in your build freezes or chills enemies yet',
    },
    {
      id: 'Crit',
      name: 'Critical hits',
      give: /Critical Hit Chance/i,
      want: /Critical (Spell )?Damage|with Critical Hits/i,
      a: 'Make critical hits happen more often',
      b: 'Make critical hits stronger',
    },
    {
      id: 'Rage',
      name: 'Rage',
      give: /Gain \d+ Rage|generate Rage|Regenerate [\d.]+%? .*Rage|Rage on (Melee )?Hit/i,
      want: /Maximum Rage|Rage Cost|Rage loss|Every (\w+ )?Rage|per [^.]*Rage|spend Rage/i,
      a: 'Build Rage',
      b: 'Do more with Rage',
      none: 'nothing in your build builds Rage yet',
    },
    charge('Frenzy'),
    charge('Power'),
    charge('Endurance'),
    {
      id: 'Stun',
      name: 'Stun',
      give: /Stun Buildup/i,
      want: /Heav(y|ily) Stun/i,
      a: 'Stun enemies faster',
      b: 'Do more to stunned enemies',
    },
    {
      id: 'Armour',
      name: 'Broken armour',
      give: /Break[s ].*Armour(?! (of|to) )|Armour Break(?! (Duration|Effect))/i,
      want: /(?<!when )Fully Broken Armour|Armour Break (Duration|Effect)/i,
      a: 'Break enemy armour',
      b: 'Do more with broken armour',
      none: 'nothing in your build breaks enemy armour yet',
    },
  ];
  // Raising a stat of every damaging ailment helps each of them
  const EACH = /Magnitude of (Damaging )?Ailments you|(?<!Non-)Damaging Ailments/i;
  // Lines about what happens to you, and about flasks, charms, minions and friends, say nothing about your own hits
  const OTHER =
    /\bon you\b|\byou are\b|\bto you\b|Immune|Threshold|Flask|Charm|Used when|damage taken|be inflicted|to be |^Cannot|^(Minions|Allies|Companions)\b/i;
  // "It cannot inflict Bleeding" must not read as if it does
  const NOT = /(cannot|unable to|prevent\w* \w+ from)( be)? (inflict\w*|\w+) \w+/gi;

  // What a line of text causes, gets more from, and may cause
  const seen = new Map();
  function read(line) {
    if (!seen.has(line)) {
      if (seen.size > 5000) seen.clear();
      const t = OTHER.test(line) ? '' : line.slice(0, 600).replace(NOT, '');
      const on = (k) => (t ? TOPICS.filter((x) => x[k]?.test(t)).map((x) => x.id) : []);
      const want = on('want');
      if (t && EACH.test(t)) want.push(...['Bleeding', 'Poison', 'Ignite'].filter((x) => !want.includes(x)));
      // "20% chance to gain another Frenzy Charge when you gain one" needs the first one from somewhere else
      const give = on('give').filter((x) => !(want.includes(x) && /when you gain an?/i.test(t)));
      seen.set(line, { give, want, may: on('may').filter((x) => !give.includes(x)), all: EACH.test(t) });
    }
    return seen.get(line);
  }
  // Skills are read the way the rest of the app reads them, and their element says what their hits can do
  function skill(g) {
    const { make, use } = Ideas.states(g);
    const own = ['Attack', 'Spell'].includes(g.k);
    const el = { Fire: 'Ignite', Cold: 'Freeze', Lightning: 'Shock' };
    const may = own ? (g.g || '').split(', ').flatMap((t) => (el[t] && !make.includes(el[t]) ? [el[t]] : [])) : [];
    return { give: make, want: use, may };
  }

  // Long texts come in several lines, and one that starts with a small letter goes on from the one before
  const linesOf = (x) => {
    const out = [];
    for (const l of x ? [...x.imp, ...x.lines].flatMap((z) => R.mid(z).split('\n')) : [])
      if (/^[a-z]/.test(l) && out.length) out[out.length - 1] += ' ' + l;
      else out.push(l);
    return out;
  };
  // Every part of the build that could go with an item. The item in the same place would be gone, so it is left out
  function parts(b, slot) {
    const l = [];
    const add = (kind, who, r) => (r.give.length || r.want.length || r.may.length) && l.push({ kind, who, ...r });
    for (const s of b.skills) {
      const g = G.gem.get(s.n);
      if (g) add('skill', s.n, skill(g));
      for (const n of s.sup) if (G.gem.get(n)) add('support', `${n} in ${s.n}`, read(G.gem.get(n).d || ''));
    }
    for (const id of b.tree) {
      const n = G.node.get(id);
      if (!n) continue;
      const t = R.nodeText(b, n);
      for (const x of t.s) add('passive', t.name, read(x));
    }
    for (const s of R.slotsOf(b)) {
      const x = s.id !== slot && R.item(b.gear[s.id]);
      if (x) for (const z of linesOf(x)) add('gear', x.name, read(z));
    }
    return l;
  }

  // Stats that only work for some skills. Each says which of your skills it works for
  const tag = (t) => (g) => (g.g || '').split(', ').includes(t);
  const spell = (g) => g.k === 'Spell' || tag('Spell')(g);
  const REACH = [
    [/Level of all (Fire|Cold|Lightning|Chaos|Physical) Spell Skills/i, (m) => (g) => spell(g) && tag(m[1])(g), (m) => `${m[1].toLowerCase()} spells`],
    [/Level of all Spell Skills|Spell Damage|Damage with Spells|Cast Speed|^Spell Skills/i, () => spell, () => 'spells'],
    [/Level of all (Melee|Projectile|Trap|Mark) Skills/i, (m) => tag(m[1]), (m) => `${m[1].toLowerCase()} skills`],
    [/Level of all Minion Skills|^Minions /i, () => (g) => g.k === 'Minion' || tag('Minion')(g), () => 'minions'],
    [/^Grenade Skills/i, () => tag('Grenade'), () => 'grenades'],
    [/Curse/i, () => tag('Curse'), () => 'curses'],
    [/\bMark Skills/i, () => tag('Mark'), () => 'marks'],
    [/^Banner Skills/i, () => tag('Banner'), () => 'banners'],
    [/^Warcry Skills/i, () => tag('Warcry'), () => 'warcries'],
    [/Totem/i, () => tag('Totem'), () => 'totems'],
    [/Slam Skills/i, () => tag('Slam'), () => 'slams'],
    [/Projectile (Damage|Speed)|additional Projectile/i, () => tag('Projectile'), () => 'projectile skills'],
    [/^[\d.]+% increased Area of Effect$/i, () => tag('AoE'), () => 'skills that hit an area'],
  ];

  const ATTR = { Strength: 's', Dexterity: 'd', Intelligence: 'i' };
  // Attributes and Spirit: is something waiting for them?
  function waiting(b, it, slot, T, need) {
    const { [slot]: old, ...gear } = b.gear;
    const bare = R.totals({ ...b, gear });
    const worn = R.totals({ ...b, gear: { ...gear, [slot]: it } });
    const out = [];
    for (const [name, k] of Object.entries(ATTR)) {
      const n = worn[k] - bare[k];
      const [of, who, verb] = need[k];
      if (n > 0 && of > bare[k])
        out.push({
          name,
          tag: 'Needed',
          d: `It gives ${n} ${name}. ${who} ${verb} ${of}, and with this item you have ${worn[k]}.`,
          who: [who],
        });
    }
    const more = worn.spirit - bare.spirit;
    if (more > 0) {
      const left = worn.spirit - worn.used;
      const cost = (n) => [G.gem.get(n)?.sp].flat()[0] || 0;
      const wait = Ideas.all({ ...b, gear }).skills.wait.find((x) => cost(x.n) > T.spirit - T.used && cost(x.n) <= left);
      if (T.used > bare.spirit) out.push({ name: 'Spirit', tag: 'Needed', d: `It gives ${more} Spirit, and your always-on skills need it.`, who: [] });
      else if (wait) out.push({ name: 'Spirit', d: `It gives ${more} Spirit. That is enough for ${wait.n}. ${wait.why}`, who: [wait.n] });
    }
    return out;
  }

  // A support that causes what the item gets more from, or uses what it gives. Only ones the player can use now
  // "now" is the build as it is, because the item may never be worn
  function* partner(b, now, id, side) {
    const at = [Ideas.mainOf(b), ...b.skills.keys()].filter((i, n, l) => i >= 0 && l.indexOf(i) === n).slice(0, 4);
    const tier = b.level < 16 ? 1 : b.level < 33 ? 2 : b.level < 53 ? 3 : 5;
    for (const i of at) {
      const s = b.skills[i];
      const g = G.gem.get(s.n);
      if (!g?.t || !['Attack', 'Spell'].includes(g.k) || s.sup.length >= Ideas.roomOf(b, s)) continue;
      const own = new Set(s.sup.map((n) => G.gem.get(n)?.f));
      const fit = G.gems
        .filter((u) => u.s && u.t && u.t <= tier && !own.has(u.f) && !b.no?.includes(u.n) && read(u.d || '')[side].includes(id) && R.works(u, g))
        .filter((u) => !R.lacks(now, u.n, 1, undefined, s).length)
        .slice(0, 8);
      const l = [];
      for (const u of fit) {
        l.push({ n: u.n, p: Damage.effect(b, { op: 'sup', i, n: u.n })?.p || 0 });
        yield;
      }
      l.sort((p, q) => q.p - p.p);
      if (l[0] && l[0].p > -5) return { t: `${l[0].n} in ${s.n}`, do: { op: 'sup', i, n: l[0].n } };
    }
    return null;
  }

  // Everything the item goes with: { name, d, who } with "tag" for its label,
  // or "miss" when it does not work yet, and "do" for the change that would help
  function* combosSteps(b, it, slot = Loot.place(b, it)?.s) {
    const x = R.item(it);
    if (!x) return [];
    const T = R.totals(b);
    const worn = slot ? { ...b, gear: { ...b.gear, [slot]: it } } : b;
    const own = linesOf(x).map((t) => ({ t, ...read(t) }));
    const rest = parts(b, slot);
    const out = [];
    const text = (l) =>
      uniq(l.map((z) => z.t))
        .slice(0, 2)
        .join('. ');
    for (const t of TOPICS) {
      const has = (k) => own.filter((z) => z[k].includes(t.id));
      const from = (...k) => uniq(rest.filter((z) => k.some((n) => z[n].includes(t.id))).map((z) => z.who));
      const [give, want, may] = ['give', 'want', 'may'].map(has);
      const makers = from('give');
      const maybe = from('may').filter((n) => !makers.includes(n));
      const users = from('want');
      const inside = want.length > 0 && give.length > 0;
      if (want.length && (makers.length || maybe.length || inside)) {
        const l = makers.length ? makers : maybe;
        out.push({
          id: t.id,
          name: t.name,
          who: l,
          d: l.length ? `${text(want)}. ${t.a}: ${list(l)}.` : `${text(give)}. ${text(want)}. These two work together.`,
          s: makers.length ? 3 : 2,
        });
      } else if ((give.length || may.length) && users.length)
        out.push({ id: t.id, name: t.name, who: users, d: `${text(give.length ? give : may)}. ${t.b}: ${list(users)}.`, s: give.length ? 3 : 2 });
      else if (want.some((z) => !z.all) && t.none) {
        const p = yield* partner(worn, b, t.id, 'give');
        out.push({ id: t.id, name: t.name, who: [], miss: 'Missing', d: `${text(want)}. But ${t.none}.${p ? ` ${p.t} would.` : ''}`, do: p?.do, s: 1 });
      } else if (give.length && t.idle) {
        const p = yield* partner(worn, b, t.id, 'want');
        out.push({ id: t.id, name: t.name, who: [], miss: 'Missing', d: `${text(give)}. But ${t.idle}.${p ? ` ${p.t} would.` : ''}`, do: p?.do, s: 1 });
      }
    }
    // Which skills a stat works for
    const skills = b.skills.map((s) => G.gem.get(s.n)).filter(Boolean);
    const by = new Map();
    for (const { t } of own) {
      const hit = REACH.map(([re, f, name]) => [t.match(re), f, name]).find(([m]) => m);
      if (!hit || /\bon you\b|against you/i.test(t)) continue;
      const name = hit[2](hit[0]);
      const o = by.get(name) || { l: [], who: skills.filter(hit[1](hit[0])).map((g) => g.n) };
      o.l.push(t);
      by.set(name, o);
    }
    for (const [name, o] of by) {
      const t = o.l.slice(0, 2).join('. ');
      out.push(
        o.who.length
          ? { id: name, name: name[0].toUpperCase() + name.slice(1), who: o.who, d: `${t}. Works for: ${list(o.who, 5)}.`, s: 2.5 }
          : {
              id: name,
              name: name[0].toUpperCase() + name.slice(1),
              who: [],
              miss: 'No use',
              d: `${t}. But you have no ${name}, so this does nothing for you.`,
              s: 0.5,
            },
      );
    }
    if (slot) out.push(...waiting(b, it, slot, T, R.check(b, T).need).map((z) => ({ id: z.name, s: 2.8, ...z })));
    return out.sort((p, q) => q.s - p.s);
  }

  // What each stat on the item does for this build, by its text
  function* eachSteps(b, it, slot) {
    const out = new Map();
    if (it.k !== 'r' || !slot) return out;
    for (const m of [...(it.h || []), ...(it.m || [])]) {
      if (!out.has(m.x)) out.set(m.x, Craft.says(Loot.value(b, Loot.drop(it, m), slot)(m)).join(', '));
      yield;
    }
    return out;
  }

  const helps = (o) => Craft.says(o).length > 0;
  const pickTop = (l, n) => {
    // Three kinds of added damage say the same thing, so one of a kind is enough
    const kind = (o) => o.x.replace(/[\d.()+%-]+/g, '#').replace(/Fire|Cold|Lightning/gi, 'element');
    const had = new Set();
    return l.filter((o) => helps(o) && !had.has(kind(o)) && had.add(kind(o))).slice(0, n);
  };
  const brief = (l) => l.map((o) => ({ x: Craft.nice(o.x), p: o.p, e: Craft.says(o).join(', '), s: o.s }));
  // The stats to hope for: the ones that can still land on this item, or the best ones for the next item of its kind
  function* nextSteps(b, it, slot = Loot.place(b, it)?.s) {
    const x = R.item(it);
    if (!x || !slot || /Flask|Charm|Jewel/.test(x.type) || !Loot.uses(b, x.type)) return null;
    const free = Loot.room(it);
    if (it.k === 'r' && it.q != null && !it.c && free[0] + free[1]) {
      const l = pickTop(yield* Loot.addsSteps(b, it, slot), 3);
      if (l.length) return { here: true, l: brief(l) };
    }
    const base = it.k === 'r' ? it.n : `${x.type}|${x.base?.n}`;
    if (!G.base.has(base)) return null;
    return { type: x.type, l: brief(pickTop(yield* wanted(b, slot, base), 4)) };
  }
  const wanted = (b, slot, base) => Loot.addsSteps(b, { k: 'r', n: base, m: [], r: [], q: 2, i: b.level }, slot, { free: [3, 3] });

  // Places to look for something better: empty ones first, then the ones that give the least now
  function* placesSteps(b) {
    // Two empty ring places want the same ring
    const two = !b.gear.ring1 && !b.gear.ring2;
    const l = [];
    for (const s of Plan.slots(b)) {
      if (/^w[23]|^jewel/.test(s.id) || (two && s.id === 'ring2')) continue;
      const it = b.gear[s.id];
      if (!it) {
        l.push({ id: s.id, name: two && s.id === 'ring1' ? 'Both rings' : s.name, s: -1 });
        continue;
      }
      const { [s.id]: gone, ...gear } = b.gear;
      const bare = { ...b, gear };
      const op = { op: 'gear', s: s.id, it };
      // Without a weapon there is no damage to compare with, and a better one always matters
      const weapon = s.id === 'w1m';
      const [dmg, tough] = [weapon ? null : Damage.effect(bare, op), Defence.effect(bare, op)];
      l.push({
        id: s.id,
        name: s.name,
        worn: R.item(it).name,
        e: Craft.says({ dmg, tough }).join(', '),
        s: weapon ? 0 : (dmg?.p || 0) / 4 + (tough?.p || 0) / 3,
      });
      yield;
    }
    return l.sort((p, q) => p.s - q.s);
  }
  function* placeSteps(b, id) {
    const s = R.SLOTS.find((z) => z.id === id);
    const worn = b.gear[id];
    const base = worn?.k === 'r' && G.base.has(worn.n) ? worn.n : ((z) => z && `${z.t}|${z.n}`)(Plan.bases(b, s)[0]);
    if (!base) return null;
    return { base: base.split('|'), l: brief(pickTop(yield* wanted(b, id, base), 3)) };
  }
  return { read, combosSteps, eachSteps, nextSteps, placesSteps, placeSteps, parts, TOPICS };
})();

// Suggestions: reads a build and says what fits it now and what to aim for. No page code in here.
import { Guard } from './defence-engine.js';
import { Rules } from './rules.js';
import { Damage } from '../screens/damage-view.js';
import { Defence } from '../screens/defence-view.js';

export const Ideas = (() => {
  const R = Rules,
    G = R.G,
    ELEMENTS = ['Fire', 'Cold', 'Lightning'];
  // One skill sets something up and another one uses it. Both are read from the game's own descriptions.
  const charge = (c) => ({
    id: c,
    make: new RegExp(`grants?(ing)? (you )?(an? )?(additional )?${c} Charge|gain (an? )?${c} Charge`, 'i'),
    use: new RegExp(`(consum|expend)\\w* (up to \\w+ )?(all |an? |your |available )*${c} Charge`, 'i'),
    a: `gives you ${c} Charges`,
    b: 'spends them',
  });
  const STATES = [
    {
      id: 'Parried',
      make: /leaves enemies off balance|Parry/i,
      use: /(been Parried|Parried target|Parried enem)/i,
      a: 'leaves enemies Parried, which means off balance',
      b: 'uses that up for an explosion',
    },
    charge('Frenzy'),
    charge('Power'),
    charge('Endurance'),
    {
      id: 'Stance',
      make: /(Blood|Sand) Stance (if|instead)|both Blood and Sand Stances|Blood Stance\b.*if it Consumed/i,
      use: /from (Blood|Sand)( Stance)? or Sand|if you are in (Blood|Sand) Stance|from (Blood|Sand) Stance/i,
      a: 'puts you in Blood or Sand Stance',
      b: 'gets an extra effect from it',
    },
    {
      id: 'Ready',
      make: /places you in (a )?Ready Stance|enter Ready Stance/i,
      use: /used? (this Skill |a Skill )?(in|from) Ready Stance|using (this|a) Skill from Ready Stance/i,
      a: 'can be held to enter Ready Stance',
      b: 'becomes a stronger version from it',
    },
    {
      id: 'Buried',
      make: /leaves behind a Buried|Trigger Buried Blade|blade to erupt|series of blades/i,
      use: /Charges Buried Blades|Buried Blades in your Presence/i,
      a: 'leaves blades in the ground',
      b: 'makes use of them',
    },
    { id: 'Bleeding', make: /inflicts? Bleeding/i, use: /Bleeding (targets?|deals)|Blood Loss/i, a: 'makes enemies bleed', b: 'does more to bleeding enemies' },
    {
      id: 'Ground',
      make: /(Shocked|Ignited|Chilled) Ground/i,
      use: /Elemental Ground Surface/i,
      a: 'leaves an elemental patch on the ground',
      b: 'picks up that element when it passes over',
    },
    {
      id: 'Shock',
      make: /Shocking Hits|inflicts? Shock|Shocks (nearby )?enem/i,
      use: /Shocked enem|applying Shock/i,
      a: 'shocks enemies',
      b: 'does more to shocked enemies',
    },
    {
      id: 'Freeze',
      make: /Freez(es|ing) /i,
      use: /Frozen (enem|target)|Shattering an enemy|Consumes? Freeze/i,
      a: 'freezes enemies',
      b: 'does more to frozen enemies',
    },
    { id: 'Ignite', make: /\bIgnit(es|ing) /i, use: /Ignited (enem|target)|Consumes? Ignite/i, a: 'sets enemies on fire', b: 'does more to burning enemies' },
    { id: 'Poison', make: /inflicts? Poison|Poisons |Poisonous/i, use: /Poisoned (enem|target)/i, a: 'poisons enemies', b: 'does more to poisoned enemies' },
    {
      id: 'Stun',
      make: /Heavy Stunning enem|will Heavy Stun|Stun buildup/i,
      use: /Heavy Stunned (enem|target)|by Heavy Stunning|Primed for Stun/i,
      a: 'stuns enemies',
      b: 'does more to stunned enemies',
    },
    {
      id: 'Armour',
      make: /Break(s|ing)? (enem\w+ |their |target )?Armour/i,
      use: /(Broken|Fully Broken) Armour/i,
      a: 'breaks enemy armour',
      b: 'does more to enemies with broken armour',
    },
  ];
  const makes = (g) => STATES.filter((s) => (s.id === 'Parried' ? /^(Arcane )?Parry$/.test(g.n) : s.make.test(g.d))),
    uses = (g) => STATES.filter((s) => s.use.test(g.d));
  const states = (g) => ({ make: makes(g).map((s) => s.id), use: uses(g).map((s) => s.id) });
  const real = (g) => g.t || g.n === 'Parry'; // leaves out the plain attack every weapon has
  const links = (a, b) => (a.n === b.n || !real(a) || !real(b) ? [] : makes(a).filter((s) => uses(b).includes(s)));
  const say = (a, b, s) => `${a.n} ${s.a}. ${b.n} ${s.b}.`;
  const owned = (b) => b.skills.map((s) => G.gem.get(s.n)).filter(Boolean);
  function combos(b) {
    const l = owned(b),
      out = [];
    for (const a of l)
      for (const c of l) {
        const s = links(a, c)[0];
        if (s) out.push({ a: a.n, b: c.n, t: say(a, c, s), r: STATES.indexOf(s) });
      }
    return out.sort((p, q) => p.r - q.r).slice(0, 5);
  }

  // What the player uses, so that suggestions can be weighed against it
  function profile(b) {
    const t = (i) => ({ m: R.item(b.gear['w' + i + 'm'])?.type || '', o: R.item(b.gear['w' + i + 'o'])?.type || '' }),
      l = owned(b),
      W = [1, 2, 3].slice(0, R.sets(b)).map(t),
      w = W[0],
      one = (x) => /^One Hand|Dagger|Spear|Wand|Sceptre/.test(x),
      two = (x) => /^Two Hand|Quarterstaff|Bow$|Crossbow|Talisman|Staff/.test(x),
      tags = new Set(l.flatMap((g) => (g.g || '').split(', '))),
      k = new Set(l.map((g) => g.k)),
      mk = new Set(l.flatMap((g) => makes(g).map((s) => s.id)));
    return {
      W,
      w,
      tags,
      k,
      mk,
      dual: one(w.m) && one(w.o),
      one: one(w.m) && !two(w.m),
      two: two(w.m),
      shield: /Shield|Targe|Buckler/.test(w.o),
      attack: k.has('Attack') || (!l.length && !/Sorceress|Witch/.test(b.cls)),
      spell: l.some((g) => g.k === 'Spell' && !g.w),
      melee: tags.has('Melee'),
      cls: b.cls,
      skills: l,
    };
  }
  const KIND = [
    ['Crossbow', /crossbow|bolt|grenade|ammunition/],
    ['Bow', /\bbows?\b|arrow|quiver/],
    ['Spear', /spear/],
    ['Mace', /\bmaces?\b/],
    ['Quarterstaff', /quarterstaff/],
    ['Dagger', /dagger/],
    ['Wand', /wand/],
    ['Staff', /\bstaff|staves/],
    ['Talisman', /shapeshift|talisman/],
    ['Sceptre', /sceptre/],
    ['Sword', /sword/],
    ['Axe', /\baxe|flail|claw|\btraps?\b/],
  ];
  const NEEDS = [
    [/minion|companion|undead|offering/, (p) => p.k.has('Minion')],
    [/totem|ballista/, (p) => p.tags.has('Totem')],
    [/\bspells?\b|\bcast\b|cast speed|curse|hex/, (p) => p.spell],
    [/warcr|intimidat/, (p) => p.k.has('Warcry')],
    [/parr/, (p) => p.skills.some((g) => /Parry/.test(g.n))],
    [/banner/, (p) => p.k.has('Banner')],
    [/\bmarks?\b|marked/, (p) => p.k.has('Mark')],
    [/dual wielding/, (p) => p.dual],
    [/one.handed/, (p) => p.one],
    [/two.handed/, (p) => p.two],
    [/shield(?! recharge)|block|focus/, (p) => p.shield],
    [
      /unarmed|thorns|herald|allies|ally\b|archon|darkness|glory|meta skill|invocation|charms?\b|command|plant|surrounded|shades?\b|presence|stealth|ambush|exposure|exposed|recoup|remnant|while on low life|if .*low life|low mana|light radius|trigger|\bper \d+ (strength|dexterity|intelligence)/,
      () => false,
    ],
    [/energy shield/, (p) => /Sorceress|Witch|Monk|Shadow|Druid/.test(p.cls)],
    [/bleed|blood loss/, (p) => p.mk.has('Bleeding')],
    [/shock|electrocut/, (p) => p.mk.has('Shock') || p.tags.has('Lightning')],
    [/freez|frozen|chill/, (p) => p.mk.has('Freeze') || p.tags.has('Cold')],
    [/ignit|flammab|burning/, (p) => p.mk.has('Ignite') || p.tags.has('Fire')],
    [/poison/, (p) => p.mk.has('Poison')],
    [/\brage\b/, (p) => p.skills.length && p.sup?.some((n) => /^Rage/.test(n))],
    [/frenzy/, (p) => p.mk.has('Frenzy')],
    [/power charge/, (p) => p.mk.has('Power')],
    [/endurance/, (p) => p.mk.has('Endurance')],
    [/\bpin|maim|daze|impale|leech|broken armour|break|conversion|gained as/, () => false],
  ];
  // Worth of one stat line, and the plain reason that goes with it
  function worth(line, p) {
    const l = line.toLowerCase(),
      v = +(l.match(/[\d.]+/)?.[0] || 0);
    for (const [t, r] of KIND) if (r.test(l) && !p.W.some((w) => w.m.includes(t) || w.o.includes(t))) return [0];
    for (const [r, ok] of NEEDS) if (r.test(l) && !ok(p)) return [0];
    if (
      /reduced (attack speed|movement speed(?! pen)|skill speed|cast speed|maximum|armour|damage\b)|less |cannot|instead/.test(l) &&
      !/reduced damage taken/.test(l)
    )
      return [-1.5];
    if (/readied|ready stance/.test(l) && !p.mk.has('Ready')) return [0];
    if (/penetrat|enemies.*resistance/.test(l)) {
      const e = ELEMENTS.find((x) => l.includes(x.toLowerCase()));
      return p.tags.has(e) || (!e && ELEMENTS.some((x) => p.tags.has(x))) ? [v / 7, 'your elemental hits get through resistances'] : [0];
    }
    const mine = /dual wield|one.handed|two.handed|sword/.test(l) ? 1.6 : 1;
    const cond = /\bif\b|\bwhile\b|\bwhen\b|\bagainst\b|\brecently\b/.test(l) && !/dual wielding/.test(l) ? 0.5 : 1,
      c = (x, why) => [x * cond * mine, why];
    if (/movement speed penalty/.test(l)) return c(v / 18, 'you slow down less while attacking');
    if (/critical/.test(l)) return c(v / 28, 'your critical hits improve');
    if (/recover/.test(l)) return c(0.9, 'you heal more');
    if (/attack speed|cast speed|skill speed/.test(l))
      return p.attack && /cast speed/.test(l) && !/attack|skill/.test(l)
        ? [0]
        : c(v / 3, /dual/.test(l) ? 'you swing faster with two weapons' : 'you hit more often');
    if (/projectile/.test(l)) return p.tags.has('Projectile') ? c(v / (p.melee ? 45 : 12), 'your projectiles hit harder') : [0];
    for (const e of [...ELEMENTS, 'Chaos', 'Physical', 'Elemental'])
      if (l.includes(e.toLowerCase() + ' damage'))
        return p.tags.has(e) || (e === 'Elemental' && ELEMENTS.some((x) => p.tags.has(x))) || (e === 'Physical' && p.attack)
          ? c(v / 11, `your ${e.toLowerCase()} damage goes up`)
          : [0];
    if (/resistance/.test(l)) return c(v / 4, 'you take less elemental damage');
    if (/increased (\w+ )*damage|damage with/.test(l)) {
      if (/attack|melee|sword|weapon|dual/.test(l) && !p.attack) return [0];
      return c(
        v / 10,
        /dual|one.handed/.test(l)
          ? 'it boosts the one-hand weapons you use'
          : /two.handed/.test(l)
            ? 'it boosts your two-hand weapon'
            : /sword/.test(l)
              ? 'it boosts your swords'
              : /bleed/.test(l)
                ? 'you make enemies bleed'
                : /parry/.test(l)
                  ? 'you use Parry'
                  : 'your hits do more',
      );
    }
    if (/bleeding|bleed /.test(l)) return c(v / 12, 'your bleeding does more');
    if (/area of effect/.test(l)) return p.tags.has('AoE') ? c(v / 9, 'your hits reach more enemies') : [0];
    if (/movement speed/.test(l)) return c(v / 2, 'you move faster, which keeps you alive');
    if (/maximum life/.test(l)) return c(/%/.test(l) ? v / 2.5 : v / 14, 'you can take more damage');
    if (/regenerate|life regen/.test(l)) return c(1.2, 'you heal by yourself');
    if (/parr/.test(l)) return c(v / 18, 'your Parry works better');
    if (/armour|evasion/.test(l)) return c(v / 24, 'you take fewer or smaller hits');
    if (/accuracy/.test(l)) return p.attack ? c(v > 30 ? v / 60 : v / 20, 'you miss less') : [0];
    if (/stun/.test(l)) return c(v / 40, 'you stun or resist stuns better');
    if (/flask/.test(l)) return c(0.7, 'your flasks heal better');
    if (/to (strength|dexterity|intelligence|all attributes)/.test(l)) return c(v / 18, 'you meet item requirements sooner');
    return [0.1];
  }
  const NAMED = [
    'Remorseless',
    'Devastation',
    'Feel no Pain',
    'Finality',
    'Perpetual Motion',
    'Battle Dance',
    'Overwhelm',
    'Colossal Weapon',
    'Curved Weapon',
    'Crushing Judgement',
    'Spirit of Daresso',
    'Ripping Blade',
    'Battle Trance',
    'Heavy Drinker',
    'Crushing Fear',
    'Crushing Verdict',
    'Tempered Defences',
    'Tribal Fury',
    'For Battle',
  ];
  function reach(b) {
    const own = new Set(b.tree),
      from = new Map(R.rootsOf(b, false).map((r) => [r, 0]));
    let q = [...from.keys()];
    for (const x of own)
      if (G.node.get(x) && !G.node.get(x).a) {
        from.set(x, 0);
        q.push(x);
      }
    while (q.length) {
      const nx = [];
      for (const x of q)
        for (const y of G.near.get(x)) {
          const n = G.node.get(y);
          if (from.has(y) || n.a || !R.visible(b, n)) continue;
          from.set(y, x);
          nx.push(y);
        }
      q = nx;
    }
    return from;
  }
  function passives(b, p, free) {
    const from = reach(b),
      own = new Set(b.tree),
      val = new Map(),
      score = (n) => {
        if (!val.has(n.i)) {
          let s = 0,
            best = [0];
          for (const l of R.nodeText(b, n).s) {
            const w = worth(l, p);
            s += w[0];
            if (w[0] > best[0]) best = w;
          }
          val.set(n.i, [n.t === 'attr' ? 0.25 : s, best[1]]);
        }
        return val.get(n.i);
      },
      all = [];
    for (const n of G.node.values()) {
      if (n.t !== 'big' || n.a || own.has(n.i) || !from.has(n.i) || b.no?.includes(n.n)) continue;
      const way = [];
      for (let z = n.i; z && !own.has(z) && G.node.get(z).t !== 'start'; z = from.get(z)) way.push(z);
      if (way.length > 24) continue;
      const [s, why] = score(n);
      if (s < 1.2 || !why) continue;
      const road = way.slice(1).reduce((t, z) => t + Math.max(0, score(G.node.get(z))[0]), 0),
        guide = b.cls === 'Duelist' && NAMED.includes(n.n);
      all.push({ id: n.i, c: way.length, s: (s + road * 0.55) * (guide ? 1.25 : 1), why, guide, way });
    }
    const pick = (l, by, k) => {
      const out = [],
        used = new Set();
      for (const x of l.sort((a, c) => by(c) - by(a))) {
        if (out.length === k) break;
        if (x.way.filter((z) => used.has(z)).length > x.c * 0.7) continue;
        x.way.forEach((z) => used.add(z));
        out.push(x);
      }
      return out;
    };
    const near = pick(
        all.filter((x) => x.c <= Math.max(9, Math.min(free, 14))),
        (x) => x.s / (x.c + 1.5),
        4,
      ),
      far = pick(
        all.filter((x) => x.c > 9 && !near.includes(x) && !near.some((z) => z.way.includes(x.id))),
        (x) => x.s / (x.c + 7),
        4,
      );
    return { best: near[0], near: near.slice().sort((a, c) => a.c - c.c), far: far.sort((a, c) => a.c - c.c) };
  }

  // Supports. The first list comes from Duelist guides, the second is by what a skill does.
  const SUP = {
    'Bloodied Blade': ['Rage I', 'Brutality I', 'Rapid Attacks I'],
    Perforate: ['Crescendo I', 'Rapid Attacks I', 'Deep Cuts I'],
    Earthrend: ['Upheaval'],
    Parry: ['Shattering Parry'],
    'Rending Dash': ['Brutality I'],
    Cyclone: ['Burgeon I', 'Rage I', 'Ancestral Call I', 'Close Combat I'],
    Worldcutter: ['Burgeon I', 'Heavy Swing', 'Ancestral Call I'],
    'Herald of Ash': ['Magnified Area I'],
    'Herald of Blood': ['Magnified Area I'],
  };
  const TEXT = {
    'Rage I': 'Each hit builds Rage, which makes all your attacks hit harder',
    'Brutality I': 'It raises physical damage and gives up the other kinds, which this skill does not use',
    'Rapid Attacks I': 'You swing faster',
    'Crescendo I': 'You get the last and strongest hit twice',
    'Deep Cuts I': 'The bleeding does more',
    Upheaval: 'It makes one more crack in the ground',
    'Shattering Parry': 'Your Parry also breaks enemy armour, so the next hits do more',
    'Burgeon I': 'It hits harder the longer you hold it',
    'Ancestral Call I': 'Your strikes also hit nearby enemies',
    'Close Combat I': 'It hits harder the closer you stand',
    'Heavy Swing': 'Slower but much harder hits',
    'Magnified Area I': 'It covers a bigger area',
  };
  const has = (g, ...t) => t.some((x) => (g.g || '').split(', ').includes(x)),
    elem = (g) => has(g, ...ELEMENTS);
  const GEN = [
    ['Burgeon I', (g) => has(g, 'Channelling') && !has(g, 'Persistent')],
    ['Rage I', (g) => g.k === 'Attack' && has(g, 'Melee')],
    ['Brutality I', (g) => has(g, 'Physical') && !elem(g) && !has(g, 'Chaos') && g.k === 'Attack'],
    ['Elemental Armament I', (g) => g.k === 'Attack' && elem(g), 'Its elemental damage goes up'],
    ['Shock', (g) => has(g, 'Lightning'), 'It shocks more often, and shocked enemies take more damage'],
    ['Ignite I', (g) => has(g, 'Fire'), 'It sets enemies on fire more often'],
    ['Freeze', (g) => has(g, 'Cold'), 'It freezes enemies sooner'],
    ['Controlled Destruction', (g) => g.k === 'Spell' && !has(g, 'Minion'), 'More spell damage, but no critical hits'],
    ['Rapid Casting I', (g) => g.k === 'Spell', 'You cast faster'],
    ['Multishot I', (g) => has(g, 'Projectile') && !has(g, 'Melee'), 'It fires more projectiles, a little slower'],
    ['Pierce I', (g) => has(g, 'Projectile') && !has(g, 'Melee'), 'Shots go through the first enemy'],
    ['Meat Shield I', (g) => has(g, 'Minion'), 'Your minions survive longer'],
    ['Elemental Army', (g) => has(g, 'Minion'), 'Your minions resist elemental damage'],
    ['Rapid Attacks I', (g) => g.k === 'Attack' && !has(g, 'Totem')],
    ['Magnified Area I', (g) => has(g, 'AoE')],
    ['Clarity I', (g) => has(g, 'Persistent'), 'You get mana back faster while it is on'],
    ['Vitality I', (g) => has(g, 'Persistent'), 'You heal slowly while it is on'],
    ['Execute I', (g) => ['Attack', 'Spell'].includes(g.k), 'It finishes off weak enemies faster'],
  ];
  // The player's own number of sockets, or a guess from the level
  const roomOf = (b, s) => s.k || (b.level < 30 ? 2 : b.level < 65 ? 3 : 4);
  function supports(b, want) {
    const T = R.totals(b),
      tier = want || (b.level < 16 ? 1 : b.level < 33 ? 2 : 3),
      out = [];
    b.skills.forEach((s, i) => {
      const g = G.gem.get(s.n),
        room = want ? 9 : roomOf(b, s);
      if (!g || (!g.t && g.n !== 'Parry') || s.sup.length >= room) return;
      const fam = new Set(s.sup.map((n) => G.gem.get(n)?.f)),
        seen = new Set(s.sup),
        l = [];
      const add = (n, why, guide) => {
        const u = G.gem.get(n);
        if (!u || seen.has(n) || u.t > tier || fam.has(u.f) || !R.works(u, g) || (s.sup.includes('Brutality I') && /Elemental|Shock|Ignite|Freeze/.test(n)))
          return;
        if (!want && (b.no?.includes(n) || R.lacks(b, n, 1, T, s).length)) return;
        seen.add(n);
        l.push({ skill: s.n, i, n, why, guide });
      };
      for (const n of SUP[s.n] || []) add(n, TEXT[n], true);
      if (g.t) for (const [n, ok, why] of GEN) if (ok(g)) add(n, why || TEXT[n]);
      if (l.length) out.push({ skill: s.n, i, list: l.slice(0, want ? 5 : room - s.sup.length) });
    });
    return want ? out : out.slice(0, 6);
  }

  // Skills
  const NOTE = {
    Engage: 'It makes Parried enemies explode and gives you a Frenzy Charge, which makes your next Bloodied Blade stronger.',
    'Sand Scour': 'You step back and throw sand that blinds a group, so fewer hits land on you.',
    Perforate: 'Guides level with it: three fast stabs, and the last one makes enemies bleed.',
    Cyclone: 'You spin through groups of enemies. Keep your old attack until this one kills faster.',
    "Gladiator's Prowess": 'It is made for two swords and hits with both.',
    Worldcutter: 'A huge cut for bosses. Hold it as long as is safe, because later stages hit much harder.',
    'Echoing Strikes': 'Copies of you repeat your next strike. Save it for bosses.',
    'Blade Conduit': 'It calls lightning around you and leaves shocked ground.',
    'Herald of Blood': 'Bleeding enemies explode when they die and hurt the ones around them.',
    'Herald of Ash': 'Enemies you kill with a big hit set the others on fire.',
    Intimidate: 'A shout that makes your next attacks send out a shockwave.',
    Eviscerate: 'You jump between enemies and strike each one. Many high-level Duelists use it.',
    'Rending Dash': 'A dash that cuts through enemies, so it also gets you out of trouble.',
  };
  const lvOf = (g) => Math.max(g.lv || 0, g.t ? R.REQ[g.t - 1] : 0);
  function skills(b, p, T) {
    const l = p.skills,
      mine = new Set(l.map((g) => g.n)),
      swords = p.W.some((w) => /Sword/.test(w.m + w.o)),
      now = [],
      later = [],
      covered = new Set(combos(b).map((c) => c.b));
    for (const g of G.gems) {
      if (g.s || !g.t || mine.has(g.n) || b.no?.includes(g.n)) continue;
      const lv = lvOf(g),
        armed = p.W.some((w) => w.m),
        any = !armed || p.W.some((w) => R.fits(g.w, w)),
        swap = !any && swords && g.w === 'Two Hand Sword';
      if ((!any && !swap) || (!armed && g.w)) continue;
      const inn = l.map((a) => [a, links(a, g)[0]]).filter((x) => x[1]),
        out = l.map((c) => [c, links(g, c)[0]]).filter((x) => x[1]),
        fresh = out.filter((x) => !covered.has(x[0].n)).length,
        note = b.cls === 'Duelist' && NOTE[g.n];
      let s = inn.length * 1.3 + out.length + fresh * 0.8 + (note !== undefined && note !== false ? 1.6 : 0);
      if (g.w && any) s += 0.9;
      if (g.k === 'Warcry' && !p.k.has('Warcry') && p.melee) s += 0.4;
      if (p.spell && !p.attack && g.k === 'Spell') s += 0.6;
      if (p.k.has('Minion') && g.k === 'Minion') s += 0.9;
      if (p.dual && /Dual/.test(g.w)) s += 1;
      if (!l.length) s += 0.5;
      const mate =
          l.find(
            (a) =>
              real(a) &&
              ['Fire', 'Cold', 'Lightning', 'Chaos'].some((e) => has(a, e) && has(g, e)) &&
              (a.k === 'Spell') === (g.k === 'Spell') &&
              g.k !== 'Buff',
          ) ||
          (g.k === 'Minion' && l.find((a) => a.k === 'Minion')),
        el = mate && (g.k === 'Minion' ? 'minions' : ['Fire', 'Cold', 'Lightning', 'Chaos'].find((e) => has(mate, e) && has(g, e)).toLowerCase());
      if (mate) s += 1.2 + Math.min(1, lv / Math.max(1, b.level)) * 0.4;
      const attr = g.a?.some((m, i) => R.gemAttr(1, m) > 0 && m >= 75 && R.BASE[b.cls][i] < 10 && T['sdi'[i]] < R.gemAttr(g.t, m) - 12);
      if (attr) s -= 1.5;
      if (s < 1.7) continue;
      const best =
          g.n === 'Engage'
            ? []
            : [...inn.map(([a, x]) => [STATES.indexOf(x), say(a, g, x)]), ...out.map(([c, x]) => [STATES.indexOf(x), say(g, c, x)])].sort(
                (a, c) => a[0] - c[0],
              ),
        desc = g.d.split('. ')[0].replace(/\.$/, '') + '.',
        why = [
          ...new Set([
            note || (best.length ? '' : desc),
            best[0]?.[1] || '',
            best.length || note || !mate
              ? ''
              : g.k === 'Minion'
                ? `It works alongside your ${mate.n}, and the same passives help both.`
                : `${mate.n} is also ${el}, so the same passives and gear help both.`,
          ]),
        ]
          .filter(Boolean)
          .join(' '),
        o = { n: g.n, lv, s, why: why + (swap ? ' It needs a two-hand sword, so keep one in weapon set 2.' : '') };
      const cost = typeof g.sp === 'number' ? g.sp : Array.isArray(g.sp) ? g.sp[0] : 0;
      if (cost) o.sp = cost;
      const miss = R.lacks(b, g.n, Math.min(20, R.bestLevel(g.n, b.level)), T);
      if (lv > b.level) later.push({ ...o, when: 'level ' + lv });
      else if (cost && T.used + cost > T.spirit) later.push({ ...o, wait: 'Spirit', when: `needs ${cost} Spirit` });
      else if (miss.length) later.push({ ...o, wait: 'attributes', when: 'needs ' + R.needs(miss, true) });
      else now.push(o);
    }
    const top = (l, k) => l.sort((a, c) => c.s - a.s || a.lv - c.lv).slice(0, k);
    const weak = later.filter((x) => x.wait === 'attributes');
    return {
      all: [...now, ...weak].sort((a, c) => c.s - a.s),
      wait: later.filter((x) => x.wait === 'Spirit'),
      now: top(now.slice(), 3),
      later: top([...later.filter((x) => !weak.includes(x) && x.lv <= Math.max(b.level + 32, 45)), ...top(weak.slice(), 2)], 6).sort((a, c) => a.lv - c.lv),
    };
  }

  // Gear
  const WANT = {
    weapon: (p) => (p.attack ? 'added physical damage, more physical damage, attack speed' : 'spell damage, levels for your spells, cast speed'),
    helmet: () => 'life and resistances',
    body: () => 'life and resistances',
    gloves: (p) => (p.attack ? 'added physical damage, attack speed, life' : 'life and resistances'),
    boots: () => 'movement speed first, then life and resistances',
    amulet: () => 'life, Spirit, attributes you are short of',
    ring1: (p) => (p.attack ? 'added physical damage, life, resistances' : 'life, mana, resistances'),
    belt: () => 'life and resistances',
  };
  function gear(b, p, T) {
    const now = [],
      later = [],
      m = R.item(b.gear.w1m);
    if (!m)
      now.push({ t: 'Pick your weapon first', d: 'Most skills need a certain weapon, and more suggestions appear once this page knows yours.', slot: 'w1m' });
    else {
      const d = R.dps(m) || 0,
        plain = G.bases
          .filter((x) => x.t === m.type && x.w && !/^(Runeforged)/.test(x.n))
          .map((x) => ({ n: x.n, lv: x.rl || 1, d: R.dps({ base: x, imp: x.m || [], lines: [] }) })),
        best = plain.filter((x) => x.lv <= b.level).sort((a, c) => c.d - a.d)[0];
      if (p.attack && best && best.d > d * 1.08)
        now.push({
          t: `Swap ${m.name} for ${best.n}`,
          d: `You can use it now. It does ${best.d.toFixed(1)} damage per second and yours does ${d.toFixed(1)}.`,
          slot: 'w1m',
          q: best.n,
        });
      now.push({
        t: 'Your weapon matters most',
        d: `Look for ${WANT.weapon(p)}. ${p.attack ? 'Swap whenever one drops with more damage per second, even if it is less rare.' : 'Most spells ignore the damage written on the weapon itself.'}`,
        slot: 'w1m',
      });
      let bar = Math.max(d, best?.d || 0);
      if (p.attack)
        for (const x of plain.filter((x) => x.lv > b.level).sort((a, c) => a.lv - c.lv)) {
          if (x.d > bar * 1.35) {
            later.push({ t: x.n, d: `${x.d.toFixed(1)} damage per second before any stats. ${m.type}.`, lv: x.lv });
            bar = x.d;
          }
          if (later.length === 3) break;
        }
    }
    const names = { helmet: 'a helmet', body: 'body armour', gloves: 'gloves', boots: 'boots', amulet: 'an amulet', ring1: 'a ring', belt: 'a belt' },
      miss = Object.keys(names).filter((k) => !b.gear[k]);
    if (miss.length)
      now.push({
        t: `Fill ${miss.length === 1 ? 'your empty slot' : 'your ' + miss.length + ' empty slots'}`,
        d: `Still empty: ${miss
          .map((k) => names[k].replace(/^an? /, ''))
          .join(', ')
          .replace(
            /, (?=[^,]*$)/,
            ' and ',
          )}. Wear anything you find there, because even a plain piece helps.${typeof Defence !== 'undefined' && Guard.ready() ? ((a) => (a.best ? ` Best for you now: ${a.best.t.toLowerCase()} pieces.` : ''))(Defence.advice(b)) : ''}`,
        slot: miss[0],
      });
    for (const k of ['boots', 'ring1'])
      if (miss.includes(k) && now.length < 5) now.push({ t: names[k][0].toUpperCase() + names[k].slice(1), d: `Look for ${WANT[k](p)}.`, slot: k });
    const goal = b.level >= 65 ? 75 : b.level >= 16 ? 40 : 0,
      low = [
        ['f', 'fire'],
        ['c', 'cold'],
        ['l', 'lightning'],
      ].filter(([k]) => T[k] < goal);
    if (low.length)
      now.unshift({
        t: `Raise your ${low
          .map((x) => x[1])
          .join(', ')
          .replace(/, (?=[^,]*$)/, ' and ')} resistance`,
        d: `You want about ${goal}%, and you are at ${low
          .map(([k]) => T[k] + '%')
          .join(', ')
          .replace(/, (?=[^,]*$)/, ' and ')}. Rings, boots and belts are the easiest place to get it.`,
      });
    const own = new Set(Object.values(b.gear).map((x) => x.n)),
      slots = new Set([m?.type, R.item(b.gear.w1o)?.type, 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Belt', 'Ring', 'Amulet'].filter(Boolean));
    const uni = G.uniques
        .filter((u) => slots.has(u.t) && !own.has(u.n + '|' + u.b))
        .map((u) => {
          const base = G.base.get(u.t + '|' + u.b),
            lv = Math.max(u.l || 0, base?.rl || 0, 1);
          let s = 0,
            best = [0];
          for (const l of u.m.map((l) => (Array.isArray(l) ? l[0] : l))) {
            const w = worth(R.mid(l), p);
            w[0] = Math.min(w[0], 4);
            s += w[0];
            if (w[0] > best[0]) best = [w[0], w[1], l];
          }
          return { t: u.n, d: `Unique ${u.b}. What helps you most on it: ${best[2]}.`, lv, s, ty: u.t, known: !!base, why: best[1], slot: null, m: u.m };
        })
        .filter((u) => u.known && u.why && u.s > 2 && u.lv <= b.level + 24 && u.lv >= b.level - 12)
        .sort((a, c) => c.s - a.s),
      seen = new Set(),
      u3 = [];
    for (const u of uni) {
      if (seen.has(u.ty)) continue;
      seen.add(u.ty);
      u3.push(u);
      if (u3.length === 3) break;
    }
    return { now, later, uniques: u3.sort((a, c) => a.lv - c.lv) };
  }

  // Milestones in the story, the same for every class
  const STORY = [
    [11, 'Kill the King in the Mists', 'In Freythorn, Act 1. It gives 30 Spirit, enough for your first always-on skill.'],
    [23, 'Do the Trial of the Sekhemas', 'In Act 2. It gives your subclass and its first 2 points.'],
    [38, 'Do the Trial of Chaos', 'In Act 3. It gives 2 more subclass points.'],
    [40, 'Kill Ignagduk', 'In the Azak Bog, Act 3. It gives another 30 Spirit.'],
    [58, 'Clear the Blighted Crypt', 'In Act 5. It gives 40 Spirit, the most in the story.'],
    [65, 'Reach 75% fire, cold and lightning resistance', 'Maps after the story take away 60% from each, so gear has to make up for it.'],
  ];
  const MASTER = [
    ['Manifold Master', 'A third weapon set, so each weapon can have its own job.'],
    ['Formative Years', 'Choose Pit Fighter. It heals you as you deal damage.'],
    ['Traditions of Combat', 'Then choose Karui Artefacts for 200 more life.'],
    ['Defensive Styles', 'Choose Abundance, so healing from your hits can go above your maximum life.'],
  ];
  function subclass(b, p) {
    const own = new Set(b.tree),
      asc = R.ascOf(b),
      find = (n) => [...G.node.values()].find((x) => x.n === n && x.a === asc);
    if (b.sub === 'Master at Arms')
      return MASTER.map(([n, d]) => ({ n: find(n), d }))
        .filter((x) => x.n && !own.has(x.n.i))
        .slice(0, 2)
        .map((x) => ({ id: x.n.i, t: x.n.n, d: x.d }));
    return [...G.node.values()]
      .filter((n) => n.a === asc && n.t === 'big' && !n.free && !own.has(n.i) && R.visible(b, n))
      .map((n) => {
        const c = R.path(b, n.i)?.length || 99,
          l = R.nodeText(b, n);
        return { id: n.i, t: l.name, d: l.s.slice(0, 2).join('. ') + '.', c, s: l.s.reduce((t, x) => t + Math.max(0, worth(x, p)[0]), 0) / (c + 1) };
      })
      .filter((x) => x.c <= 4 && x.d !== '.')
      .sort((a, c) => c.s - a.s)
      .slice(0, 2);
  }
  function all(b) {
    const T = R.totals(b),
      p = profile(b);
    p.sup = b.skills.flatMap((s) => s.sup);
    const free = T.ptsMax - T.pts,
      g = gear(b, p, T);
    if (b.cls === 'Duelist' && p.dual && !b.gear.w2m)
      g.later.unshift({
        t: 'A two-hand sword for weapon set 2',
        d: 'Two-hand swords hit harder per swing, while your two swords let you Parry. Carry both and see which one kills faster.',
        slot: 'w2m',
        lv: 0,
      });
    return {
      free,
      combos: combos(b),
      skills: skills(b, p, T),
      supports: supports(b),
      passives: passives(b, p, free),
      gear: g,
      story: STORY.filter((x) => x[0] > b.level).slice(0, 3),
      sub: T.sub < 8 ? subclass(b, p) : [],
      next: [10, 22, 31, 41, 52, 65, 80, 90].find((x) => x > b.level),
    };
  }

  // "I found this, where is it best?" Every answer is ranked, best first, with the change the page can make.
  const mainOf = (b) => {
    const cut = b.skills
      .map((s, i) => ({ s, i, g: G.gem.get(s.n) }))
      .filter((x) => x.g?.t && !x.g.sp && ['Attack', 'Spell', 'Minion', 'Totem'].includes(x.g.k));
    return cut[0]?.i ?? -1;
  };
  const allowed = (b) => R.REQ.filter((r) => r <= b.level).length;
  function gem(b, N, spirit) {
    const T = R.totals(b),
      p = profile(b);
    p.sup = b.skills.flatMap((s) => s.sup);
    const S = skills(b, p, T),
      m = mainOf(b),
      cap = allowed(b),
      out = [],
      cuts = b.skills.filter((s) => {
        const g = G.gem.get(s.n);
        return g?.t && !g.sp;
      }).length;
    b.skills.forEach((s, i) => {
      const g = G.gem.get(s.n);
      if (!g?.t || !!g.sp !== !!spirit || s.l >= N) return;
      const miss = R.needs(R.lacks(b, g.n, N, T, s), true),
        late = N > cap;
      out.push({
        t: `Raise ${s.n} to level ${N}`,
        d:
          (i === m
            ? `This is your main skill, so a higher level helps in every fight. It goes from level ${s.l} to ${N}.`
            : `It goes from level ${s.l} to ${N}.`) + (late ? ` You need character level ${R.REQ[N - 1]} first.` : miss ? ` You need ${miss} first.` : ''),
        s: (i === m ? 10 : 5) + (N - s.l) * 0.5 - (late ? 9 : miss ? 6 : 0),
        do: { op: 'lvl', i, l: N },
        btn: 'Use it here',
        later: late || !!miss,
      });
    });
    for (const x of S.all) {
      const g = G.gem.get(x.n);
      if (!!g.sp !== !!spirit || g.t > N) continue;
      const l = Math.min(N, 20),
        miss = R.needs(R.lacks(b, g.n, l, T), true),
        late = l > cap;
      out.push({
        t: `Make ${x.n}`,
        d: x.why + (late ? ` You need character level ${R.REQ[l - 1]} to use it at this level.` : miss ? ` You need ${miss} first.` : ''),
        s: x.s * 1.5 + (cuts < 3 ? 3 : 0) - (late ? 9 : miss ? 6 : 0) - (spirit ? 0 : Math.max(0, cuts - 5)),
        do: { op: 'skill', n: x.n, l },
        btn: 'Make it',
        later: late || !!miss,
      });
    }
    if (spirit)
      for (const x of S.wait) {
        const g = G.gem.get(x.n);
        if (g.t > N || N > cap) continue;
        out.push({
          t: `Save it for ${x.n}`,
          d: `${x.why} It needs ${x.sp} Spirit and you have ${Math.max(0, T.spirit - T.used)} free.${b.level < 20 ? ' Kill the King in the Mists in Act 1 for your first 30.' : ''}`,
          s: x.s - 4,
          later: true,
        });
      }
    if (!out.some((x) => !x.later) && !spirit) {
      const l = S.later.find((x) => {
        const g = G.gem.get(x.n);
        return !g.sp && g.t <= N && x.lv > b.level;
      });
      if (l) out.push({ t: `Save it for ${l.n}`, d: `You can use it from level ${l.lv}. ${l.why}`, s: 1, later: true });
    }
    return out.sort((a, c) => c.s - a.s).slice(0, 4);
  }
  function support(b, N) {
    const m = mainOf(b),
      T = R.totals(b),
      poor = (n, s, old) => {
        const l = R.lacks(b, n, 1, T, s, old);
        return l.length ? ` You would then need ${R.needs(l, true)}.` : '';
      },
      out = [],
      used = new Set(b.skills.flatMap((s) => s.sup)),
      base = (i) => (i === m ? 6 : 3 - Math.min(2, i * 0.3)),
      best = (n) => {
        const u = G.gem.get(n);
        if (!u) return n; // a support the player typed in
        return (
          G.gems
            .filter((x) => x.s && x.f === u.f && x.t && x.t <= N && /^(.*?) [IV]+$/.test(x.n) && x.n.replace(/ [IV]+$/, '') === n.replace(/ [IV]+$/, ''))
            .sort((a, c) => c.t - a.t)[0]?.n || n
        );
      };
    b.skills.forEach((s, i) =>
      s.sup.forEach((n, j) => {
        const u = best(n);
        if (u !== n && G.gem.get(u).t > G.gem.get(n).t) {
          const miss = poor(u, s, n);
          out.push({
            t: `Upgrade ${n} to ${u} in ${s.n}`,
            d: 'It is the same support, only stronger, and it needs no extra socket.' + miss,
            s: base(i) + 2.5 - (miss ? 6 : 0),
            do: { op: 'swap', i, j, n: u },
            btn: 'Upgrade it',
            later: !!miss,
          });
        }
      }),
    );
    for (const g of supports(b, N)) {
      const s = b.skills[g.i],
        full = s.sup.length >= roomOf(b, s);
      g.list.forEach((x, j) => {
        const n = best(x.n),
          miss = poor(n, s);
        out.push({
          t: `${n} in ${g.skill}`,
          d: `${x.why}.${x.guide ? ' Duelist guides use it here.' : ''}${full ? ` ${g.skill} ${s.k ? 'has' : 'probably has'} no empty support socket. A Jeweller's Orb adds one.` : ''}${miss}`,
          s: base(g.i) + (x.guide ? 1.5 : 0) - j * 0.6 - (used.has(x.n) ? 1.5 : 0) - (full ? 4 : 0) - (miss ? 6 : 0) + (G.gem.get(n).t - 1) * 0.3,
          do: { op: 'sup', i: g.i, n },
          btn: 'Put it here',
          later: full || !!miss,
        });
      });
    }
    if (typeof Damage !== 'undefined')
      for (const x of out) {
        const e = Damage.effect(b, x.do);
        if (e) {
          x.s += Math.max(-8, Math.min(60, e.p)) / 8;
          x.tag = Damage.say(e);
        }
      }
    return out.sort((a, c) => c.s - a.s).slice(0, 4);
  }
  const sum = (x) => (x?.base?.a ? ['Armour', 'Evasion', 'EnergyShield'].reduce((t, k) => t + (x.base.a[k] || 0), 0) : 0);
  const news = (b, c) => {
    const o = R.check(b).out;
    return R.check(c).out.filter((z) => !o.includes(z) && / needs |uses both hands/.test(z));
  };
  function item(b, it) {
    const x = R.item(it);
    if (!x) return [];
    const type = x.type,
      p = profile(b),
      out = [],
      put = (s) => {
        const c = JSON.parse(JSON.stringify(b));
        c.gear[s] = it;
        return c;
      },
      one = /^One Hand|Dagger|Wand|Sceptre|Spear/.test(type),
      fit = (c, w) =>
        c.skills.filter((s) => {
          const g = G.gem.get(s.n);
          return g?.w && (!s.w || s.w === w) && !R.fits(g.w, { m: R.item(c.gear['w' + w + 'm'])?.type || '', o: R.item(c.gear['w' + w + 'o'])?.type || '' });
        });
    if (x.base?.w) {
      const mine = R.dps(x) || 0,
        set = ['w1m'];
      if (p.dual && one) set.push('w1o');
      if (!p.dual && one && p.one && !b.gear.w1o) set.push('w1o');
      if (b.gear.w2m || (p.dual && !one) || (p.two && one)) set.push('w2m');
      for (const s of set) {
        const w = +s[1],
          old = R.item(b.gear[s]),
          d = R.dps(old) || 0,
          c = put(s);
        if (s === 'w1m' && !one && p.dual && !b.gear.w2m) {
          delete c.gear.w1o;
        }
        const bad = [
            ...new Set([
              ...fit(c, w)
                .filter((g) => !fit(b, w).some((z) => z.n === g.n))
                .map((g) => g.n),
              ...(old && old.type !== type
                ? b.skills
                    .filter((k) => {
                      const q = G.gem.get(k.n);
                      return (!k.w || k.w === w) && q?.w && q.w.includes(old.type) && !q.w.includes(type);
                    })
                    .map((k) => k.n)
                : []),
            ]),
          ],
          name = R.SLOTS.find((z) => z.id === s).name.toLowerCase(),
          ef = !bad.length && old && s[1] === '1' && typeof Damage !== 'undefined' ? Damage.effect(b, { op: 'gear', s, it }) : null,
          up = ef ? ef.p / 100 : d ? mine / d - 1 : 1;
        if (s === 'w1m' && !one && b.gear.w1o) continue;
        const need = x.own && !x.known ? [] : news(b, c).filter((z) => z.startsWith(x.name));
        const why = bad.length
          ? `${bad.slice(0, 3).join(', ')} cannot be used with it.`
          : old
            ? ef
              ? `${ef.n} would do ${Math.round(Math.abs(ef.p))}% ${ef.p >= 0 ? 'more' : 'less'} damage. The weapon itself has ${mine.toFixed(1)} damage per second against ${d.toFixed(1)} on your ${old.name}.`
              : `${mine.toFixed(1)} damage per second against ${d.toFixed(1)} on your ${old.name}. That is ${Math.round(Math.abs(up) * 100)}% ${up >= 0 ? 'more' : 'less'}.`
            : s === 'w2m'
              ? 'Nothing is in that set yet, so you can carry both and swap in a fight.'
              : 'Nothing is there yet.';
        out.push({
          t: bad.length || (up <= 0.02 && old) ? `Keep your ${old?.name || 'current weapon'} in ${name}` : `Put it in ${name}`,
          d: why,
          s: bad.length ? -5 : old ? up * 6 : s === 'w2m' ? 2 : 4,
          do: bad.length || (up <= 0.02 && old) ? null : { op: 'gear', s, it },
          btn: 'Equip it',
          no: !!(bad.length || (up <= 0.02 && old)),
        });
        const L = out.at(-1);
        if (need.length && !L.no) {
          L.t = 'Keep it for later';
          L.d += ' ' + need[0];
          L.s -= 5;
          L.later = true;
          L.btn = 'Equip it anyway';
        }
      }
      return out.sort((a, c) => c.s - a.s).slice(0, 3);
    }
    const slots = R.slotsOf(b).filter((s) => s.types.includes(type)),
      A = R.totals(b),
      goal = b.level >= 65 ? 75 : b.level >= 16 ? 40 : 20;
    for (const sl of slots) {
      const old = R.item(b.gear[sl.id]),
        B = R.totals(put(sl.id)),
        ch = [],
        g = (k, u, div, l = 1e9) => {
          const q = B[k] - A[k];
          if (q) ch.push(`${q > 0 ? '+' : '−'}${Math.abs(q)}${u}`);
          return (Math.min(B[k], l) - Math.min(A[k], l)) / div + (q > 0 ? (0.02 * q) / div : 0);
        };
      let s =
        g('life', ' life', 14) +
        g('f', '% fire resistance', 3.5, goal) +
        g('c', '% cold resistance', 3.5, goal) +
        g('l', '% lightning resistance', 3.5, goal) +
        g('h', '% chaos resistance', 9) +
        g('move', '% movement speed', 2) +
        g('spirit', ' Spirit', 8) +
        g('mana', ' mana', 30);
      const full = typeof Defence !== 'undefined' && Guard.ready(),
        op = { op: 'gear', s: sl.id, it },
        say = [];
      if (full) {
        const p = Guard.piece(it),
          q = Guard.piece(b.gear[sl.id]);
        for (const [k, n] of [
          ['Armour', 'armour'],
          ['Evasion', 'evasion'],
          ['EnergyShield', 'energy shield'],
          ['Block', '% block'],
        ]) {
          const v = (p?.[k] || 0) - (q?.[k] || 0);
          if (v) ch.push(`${v > 0 ? '+' : '−'}${Math.abs(v)}${n[0] === '%' ? '' : ' '}${n}`);
        }
        const D = Defence.effect(b, op),
          E = typeof Damage !== 'undefined' ? Damage.effect(b, op) : null;
        if (D) {
          s = Math.max(-12, Math.min(12, D.p / 3)) + (s > 12 ? 1 : 0) + (B.move - A.move) / 2 + (B.spirit - A.spirit) / 8 + (B.h - A.h) / 9;
          say.push(`make you ${Defence.say(D)}`);
        }
        if (E) {
          s += Math.max(-8, Math.min(8, E.p / 4));
          say.push(`give ${E.n} ${Math.round(Math.abs(E.p))}% ${E.p > 0 ? 'more' : 'less'} damage`);
        }
      } else {
        const df = (it.f ?? sum(x)) - (b.gear[sl.id]?.f ?? sum(old));
        if (df && (it.f != null || sum(x))) {
          s += Math.max(-3, Math.min(3, df / (20 + b.level * 4)));
          ch.push(`${df > 0 ? '+' : '−'}${Math.abs(df)} armour, evasion and energy shield`);
        }
      }
      // Filling an empty slot helps, unless it changes nothing, such as a wand in a set you do not use
      if (!old && ch.length) s += 1.5;
      const need = news(b, put(sl.id)),
        brk = need.some((z) => / or |has something else|uses both hands|needs (Buckler|Targe|One|Two|Dual|Any)/.test(z));
      if (need.length) s -= 4;
      const yes = s > 0.25 && !brk,
        wait = yes && need.length > 0;
      out.push({
        t: wait
          ? 'Keep it for later'
          : yes
            ? slots.length > 1
              ? `Wear it in ${sl.name.toLowerCase()}`
              : 'Wear it'
            : old
              ? `Keep your ${old.name}`
              : 'It does not help much',
        d: `${say.length ? `It would ${say.join(' and ')}. ` : ''}${old ? 'Compared with what you wear' : 'That slot is empty'}: ${ch.join(', ') || 'no change to the stats this page counts'}.${need.length ? ' ' + need[0] : ''}`,
        s,
        do: yes ? { op: 'gear', s: sl.id, it } : null,
        btn: 'Wear it anyway',
        later: wait,
        no: !yes,
      });
      if (!wait) out.at(-1).btn = 'Wear it';
    }
    return out.sort((a, c) => c.s - a.s).slice(0, 3);
  }
  function rune(b, n) {
    const p = profile(b),
      T = R.totals(b),
      out = [];
    for (const sl of R.slotsOf(b)) {
      const x = R.item(b.gear[sl.id]);
      if (!x) continue;
      const r = G.runes.filter((r) => r.n === n && R.okRune(r, x.type));
      if (!r.length || (b.gear[sl.id].r || []).length >= (x.base?.k || 0)) continue;
      const l = r.flatMap((z) => z.m),
        s = l.reduce((t, z) => {
          const e = [
            ['fire', 'f'],
            ['cold', 'c'],
            ['lightning', 'l'],
          ].find((e) => new RegExp(`to ${e[0]} resist`, 'i').test(z));
          return t + Math.max(0, worth(R.mid(z), p)[0]) * (e && T[e[1]] < 75 ? 1.6 : 1);
        }, 0);
      out.push({
        t: `Put it in ${x.name}, ${sl.name.toLowerCase()}`,
        d: `It gives ${l.join('. ')}. ${b.gear[sl.id].o === 1 ? 'It has an empty socket.' : "The item needs an empty rune socket. An Artificer's Orb adds one."}`,
        s,
        do: { op: 'rune', s: sl.id, n },
        btn: 'Put it here',
      });
    }
    return out.sort((a, c) => c.s - a.s).slice(0, 3);
  }
  // The single best next passive point
  function point(b) {
    const T = R.totals(b),
      p = profile(b);
    p.sup = b.skills.flatMap((s) => s.sup);
    const x = passives(b, p, T.ptsMax - T.pts).best;
    if (!x) return null;
    const id = x.way.at(-1),
      n = G.node.get(id),
      goal = R.nodeText(b, G.node.get(x.id));
    return {
      id,
      goal: x.id,
      c: x.c,
      free: T.ptsMax - T.pts,
      t: R.nodeText(b, n).name,
      s: R.nodeText(b, n).s,
      g: goal.name,
      gs: goal.s,
      why: x.why,
      attr: n.t === 'attr',
    };
  }
  // What to do right after a change
  function after(b, L) {
    const o = all(b),
      out = [],
      sk = (x) => ({ t: `Add ${x.n}`, d: x.why, tag: 'skill', do: { op: 'skill', n: x.n, l: 0 }, btn: 'Add' }),
      su = (g, x) => ({ t: `${x.n} in ${g.skill}`, d: x.why + '.', tag: 'support', do: { op: 'sup', i: g.i, n: x.n }, btn: 'Add' }),
      pt = () => {
        const q = point(b);
        if (q)
          out.push({
            t: q.id === q.goal ? `Take ${q.t}` : `Walk to ${q.g}`,
            d: `${q.c} ${q.c === 1 ? 'point' : 'points'} away. ${q.gs.join('. ')}.`,
            tag: 'passive',
            do: { op: q.free > 0 ? 'take' : 'show', id: q.free > 0 ? q.id : q.goal },
            btn: q.free > 0 ? 'Take 1 point' : 'Show',
          });
      };
    let how = '';
    if (L?.k === 'skill') {
      const c = o.combos.find((c) => c.a === L.n || c.b === L.n);
      how = c?.t || '';
      const g = o.supports.find((g) => g.skill === L.n);
      if (g) g.list.slice(0, 2).forEach((x) => out.push(su(g, x)));
      const me = G.gem.get(L.n),
        q = me && o.skills.all.find((x) => !x.wait && (links(me, G.gem.get(x.n)).length || links(G.gem.get(x.n), me).length));
      if (q) out.push(sk(q));
    }
    if (L?.k === 'sup') {
      const g = o.supports.find((g) => g.skill === L.on);
      if (g) out.push(su(g, g.list[0]));
    }
    if (L?.k === 'gear') {
      if (/^w/.test(L.s)) o.skills.now.slice(0, 2).forEach((x) => out.push(sk(x)));
    }
    if (L?.k === 'node') {
      pt();
      const f = o.supports[0];
      if (f) out.push(su(f, f.list[0]));
    }
    const more = [...o.supports.flatMap((g) => g.list.slice(0, 1).map((x) => su(g, x))).slice(0, 1), ...o.skills.now.slice(0, 1).map(sk)];
    for (const x of more) if (out.length < 3 && !out.some((y) => y.t === x.t)) out.push(x);
    if (out.length < 3 && L?.k !== 'node') pt();
    if (out.length < 3 || L?.k === 'gear') {
      const g = o.gear.now.find((g) => g.slot && g.slot !== L?.s && (L?.k !== 'gear' || !/^w/.test(g.slot)));
      if (g) out.push({ t: g.t, d: g.d, tag: 'gear', do: { op: 'pick', s: g.slot, q: g.q || '' }, btn: 'Choose' });
    }
    return { how, list: out.slice(0, 3) };
  }
  const look = (b, s) => {
    const p = profile(b);
    return (/^w\dm/.test(s) ? WANT.weapon : WANT[s === 'ring2' ? 'ring1' : s])?.(p) || '';
  };
  const PLAIN = {
      'Sword Slash': 'Your basic sword attack. It costs nothing, so use it whenever you are not doing something better.',
      'Bloodied Blade':
        'You step in with two quick cuts and stay ready for the next move. Used on a Parried enemy, it explodes in blood and hurts everyone close by.',
      'Charged Slash': 'A big electric swing. It is stronger straight out of Bloodied Blade, while you still hold the ready pose.',
      Earthrend: 'You split the ground and blades come up from it. Charged Slash makes those blades fire lightning.',
    },
    plain = (n) => {
      const t = PLAIN[n] || NOTE[n] || TEXT[n];
      return t ? t.replace(/\.?$/, '.') : '';
    };
  return { plain, all, states, worth, profile, gem, support, item, rune, point, after, look, supports, mainOf, roomOf };
})();

// Plain explanations. Each line: id, the title, other ways it is written, and the explanation.
// The id matches the game's own description in words.json where there is one.
export const Words = (() => {
  const P = {
    Spirit: [
      'Spirit',
      '',
      'A second, separate energy bar for skills that stay on all the time, such as Heralds. Switching one on sets part of your Spirit aside, and you get it back when you switch the skill off. It never drains in a fight. You start with none and earn it from bosses in the story.',
    ],
    SupportGem: [
      'Support gem',
      'support gems|supports|support|support skills',
      'An add-on for one skill. You put it in a socket on that skill, and it changes how the skill works: more damage, a bigger area, more speed. It does nothing on its own, and each kind fits only some skills.',
    ],
    gem: [
      'Skill gem',
      'skill gems|gems|gem',
      'The item that holds a skill. Once it is in your skills panel you can use that skill. Higher gem levels hit harder but need a higher character level.',
    ],
    uncut: [
      'Uncut gem',
      'uncut gems|uncut skill gem|uncut skill gems|uncut support gem|uncut support gems|uncut spirit gem|uncut spirit gems',
      'A blank gem. Right-click it and you choose what it becomes: a new skill, or a higher level for a skill you already have. There are three kinds: skill, support and Spirit. You cannot change your mind afterwards, so ask me first.',
    ],
    socket: ['Socket', 'sockets', 'A small slot that holds something. Skill gems have sockets for supports. Weapons and armour can have sockets for runes.'],
    passive: [
      'Passive point',
      'passive points|passive skills|passives|passive tree|passive',
      'You get one point each time you level up, and some more from quests. You spend it on the passive tree, a big map of small permanent bonuses. Each new point has to touch one you already have.',
    ],
    notable: ['Notable', 'notables', 'A larger circle on the passive tree with a much stronger bonus. Small passives are mostly the road between notables.'],
    keystone: [
      'Keystone',
      'keystones',
      'The biggest circles on the passive tree. Each one changes a rule of the game, with a real drawback as the price. Read both halves before you take one.',
    ],
    jewelsock: ['Jewel socket', 'jewel sockets', 'An empty spot on the passive tree. Take it with a point, then put a jewel in it for extra bonuses.'],
    Jewel: ['Jewel', 'jewels', 'An item you place inside the passive tree instead of wearing it. It adds a few bonuses.'],
    subclass: [
      'Subclass',
      'subclasses|ascendancy',
      'A specialisation of your class with its own small tree. You unlock it in the first trial, in act 2, and it has its own 8 points.',
    ],
    set: [
      'Weapon set',
      'weapon sets',
      'You can carry two sets of weapons and swap between them. The game swaps by itself when a skill is tied to one set, so you can have one weapon for groups and another for bosses.',
    ],
    unique: [
      'Unique item',
      'unique items|uniques',
      'A named item with fixed special effects, shown in brown. It is not automatically better than a good rare item. What matters is whether its effects fit your build.',
    ],
    Rarity: [
      'Rarity',
      'rare item|rare items',
      'The colour of an item or monster. Grey is normal, blue is magic, yellow is rare and brown is unique. Better colours carry more bonuses, and the monsters are tougher.',
    ],
    Rune: [
      'Rune',
      'runes',
      'A stone you place in a socket on a weapon or armour for an extra bonus. You can replace it with another one later, but you cannot take it out again.',
    ],
    Augment: ['Augment', 'augments', 'The shared name for everything that goes into a socket on your gear, such as runes and soul cores.'],
    level: [
      'Item level',
      '',
      'How deep in the game an item dropped. It decides how strong its bonuses can be. It is not the character level you need to wear it.',
    ],
    Quality: [
      'Quality',
      '',
      'A percentage on an item that makes its basics better. On a weapon, each 1% adds 1% more physical damage. On armour it raises the defences.',
    ],
    life: ['Life', 'maximum life', 'The red globe. At zero, you die. Gear is the main way to get more, so look for it on almost everything you wear.'],
    mana: [
      'Mana',
      'maximum mana',
      'The blue globe. Most skills cost a little mana each time you use them. It refills slowly by itself and quickly with a mana flask.',
    ],
    Flask: [
      'Flask',
      'flasks|life flask|mana flask',
      'A refillable potion. You have one for life and one for mana. Killing enemies fills them again, so use them freely.',
    ],
    Charm: ['Charm', 'charms', 'A small item on your belt that works by itself when something specific happens to you, such as being frozen.'],
    Resistances: [
      'Resistances',
      'resistance|elemental resistances|fire resistance|cold resistance|lightning resistance|elemental resistance',
      'How much of one kind of magic damage you ignore. 30% fire resistance means fire hurts you 30% less. The normal limit is 75%, and the story lowers yours as you go, so keep adding more. It is the first thing to check when you keep dying.',
    ],
    chaosres: ['Chaos resistance', '', 'How much chaos damage you ignore. Chaos is rarer than fire, cold and lightning, so sort those three out first.'],
    MaximumResistances: [
      'Maximum resistances',
      'maximum elemental resistances|maximum resistance',
      'The cap on your resistances, normally 75%. Anything above your cap does nothing until the story lowers your resistances.',
    ],
    Armour: ['Armour', '', 'Makes physical hits hurt less. It is great against many small hits and weak against one huge hit.'],
    Evasion: ['Evasion', 'evasion rating', 'Your chance that an attack simply misses you. When it does not miss, you take the full hit.'],
    EnergyShield: ['Energy shield', '', 'A blue layer over your life that takes damage first. It refills by itself if you avoid damage for a few seconds.'],
    Block: ['Block', 'blocking', 'Stops all the damage of one hit. You do it with a shield, or with some skills such as Parry.'],
    Deflect: ['Deflection', 'deflection rating|deflect', 'A chance to take 40% less damage from a hit that landed on you.'],
    Ward: ['Runic Ward', '', 'A last safety net. If a hit would kill you, you stay on 1 life and the ward takes the rest, as long as there is enough of it.'],
    Strength: [
      'Strength',
      '',
      'One of three attributes. You need it to use heavy armour, big weapons and many melee skills. Each point also gives 2 life. It does not raise your damage by itself.',
    ],
    Dexterity: [
      'Dexterity',
      '',
      'One of three attributes. You need it for light armour, swords, bows and quick skills. Each point also makes your attacks a little more likely to land.',
    ],
    Intelligence: [
      'Intelligence',
      '',
      'One of three attributes. You need it for spells and energy shield gear. Each point also gives 2 mana. A Duelist needs very little.',
    ],
    Attributes: [
      'Attributes',
      'attribute|attribute points',
      'Strength, Dexterity and Intelligence. Mostly they are the entry ticket: skills and gear ask for a minimum before you can use them.',
    ],
    Accuracy: ['Accuracy', 'accuracy rating', 'How likely your attacks are to land. If you see many misses, you need more of it.'],
    movement: [
      'Movement speed',
      '',
      'How fast you run. Boots are the main source. It is one of the best things you can have, because not being hit beats every defence.',
    ],
    aps: [
      'Attack speed',
      'attacks per second',
      'How many times you swing each second. More speed means more damage, and also less time standing still after each swing.',
    ],
    SkillSpeed: ['Skill speed', '', 'Makes everything faster at once: attacks, spells and shouts.'],
    dps: ['Damage per second', '', 'One hit multiplied by how often you hit. It is the usual way to compare two weapons or two skills.'],
    Attack: [
      'Attack',
      'attacks|attack damage',
      'A skill that uses your weapon. A better weapon makes every attack stronger, which is why your sword matters so much.',
    ],
    Spell: ['Spell', 'spells|spell damage', 'A skill that uses magic and ignores your weapon’s damage. Bonuses to spells do nothing for a sword build.'],
    Melee: ['Melee', 'melee damage|melee attacks|melee attack', 'Close-range attacks: you hit with the weapon itself. Most Duelist skills are melee.'],
    Strike: ['Strike', 'strikes', 'A melee attack that hits the enemy directly with your weapon. The other kind of melee attack is a slam.'],
    Slam: ['Slam', 'slams', 'A melee attack that hits the ground and hurts everything in an area.'],
    Projectile: ['Projectile', 'projectiles', 'Something that flies through the air and hits what it touches, such as an arrow or a flying blade.'],
    aoe: ['Area of effect', 'area damage', 'The size of the zone a skill hits. A bigger area is good against groups and does little against a single boss.'],
    hits: ['Hit', 'hits', 'One moment of damage, such as a single swing landing. Damage that keeps ticking, such as bleeding, is not a hit.'],
    Physical: ['Physical damage', '', 'The plain damage of a weapon. It is the main damage of a Duelist, and only armour reduces it.'],
    elemental: ['Elemental damage', '', 'Fire, cold and lightning together. Each one is reduced by its own resistance.'],
    Fire: ['Fire damage', '', 'One of three elements. It can set enemies on fire, so they keep burning.'],
    Cold: ['Cold damage', '', 'One of three elements. It slows enemies and can freeze them solid.'],
    Lightning: ['Lightning damage', '', 'One of three elements. It can shock enemies, so they take more damage from everything.'],
    Chaos: ['Chaos damage', '', 'A rarer damage type. It has its own resistance and strips energy shield twice as fast.'],
    extra: [
      'Extra damage',
      'extra fire damage|extra cold damage|extra lightning damage|extra chaos damage|extra physical damage',
      'A free copy on top. “Gain 20% of damage as extra fire” means that a hit for 100 also deals 20 fire, and you keep the 100.',
    ],
    incmore: [
      'Increased and more',
      '',
      'Two words that look the same and are not. All your “increased” bonuses are added together first. Each “more” bonus then multiplies the result on its own, so “more” is usually much stronger.',
    ],
    Critical: ['Critical hit', 'critical hits|critical strike|critical strikes|crit|crits', 'A lucky hit that deals double damage, or even more with bonuses.'],
    critch: [
      'Critical hit chance',
      'critical chance',
      'How often a hit becomes a critical hit. Bonuses multiply your weapon’s own chance, so 100% increased on a 5% weapon gives 10%.',
    ],
    CriticalDamageBonus: ['Critical damage bonus', '', 'How much extra a critical hit deals. The normal value is 100% extra, which is double damage.'],
    Ailments: ['Ailments', 'ailment', 'Bad effects that come with damage: bleeding, poison, burning, chill, freeze, shock and electrocution.'],
    Bleeding: ['Bleeding', 'bleed', 'The enemy keeps losing life for a few seconds after a physical hit. It needs a skill or bonus that causes it.'],
    Poison: ['Poison', 'poisoned', 'Chaos damage that keeps ticking for a few seconds. It needs a skill or bonus that causes it.'],
    Ignite: ['Ignite', 'ignited|ignites', 'The enemy burns for a few seconds after a fire hit. Bigger fire hits ignite more often and burn harder.'],
    Shock: ['Shock', 'shocked|shocks', 'The enemy takes 20% more damage from every hit for a few seconds. Lightning damage causes it.'],
    Chill: ['Chill', 'chilled', 'The enemy moves and acts more slowly. Cold damage causes it.'],
    Freeze: ['Freeze', '', 'The enemy cannot move or act for a moment. Cold hits fill a hidden bar, and it freezes when the bar is full.'],
    Frozen: ['Frozen', '', 'Stopped completely by cold, and unable to move or act.'],
    Electrocute: ['Electrocution', 'electrocute|electrocuted', 'The enemy is locked in place for a few seconds. Only some lightning skills can do it.'],
    Exposure: [
      'Exposure',
      '',
      'The enemy’s fire, cold and lightning resistances drop by 30% for a few seconds, so elemental damage hits harder. It works less well on bosses.',
    ],
    Stun: ['Stun', 'stuns|stunned', 'A hard hit that interrupts what someone is doing. It can happen to enemies and to you.'],
    HeavyStun: [
      'Heavy stun',
      'heavy stunned|heavy stuns',
      'Your hits fill a bar on the enemy. When it is full, the enemy is helpless for a few seconds. On a boss, that is your moment for your biggest skill.',
    ],
    stunth: ['Stun threshold', '', 'How hard you must be hit before you are stunned. Higher means you are interrupted less often.'],
    Daze: ['Daze', 'dazed', 'A dazed enemy is much easier to stun for 8 seconds.'],
    Maim: ['Maim', 'maimed', 'The enemy runs 30% slower and dodges a little less.'],
    Blind: ['Blind', 'blinded', 'A blinded enemy misses more often, and is a little easier to hit.'],
    Hinder: ['Hinder', 'hindered', 'The enemy moves 30% slower for a few seconds.'],
    Pinned: ['Pinned', 'pin', 'The enemy is stuck in place for a few seconds. It can still attack if you stand next to it.'],
    Intimidate: [
      'Intimidate',
      'intimidated',
      'The enemy takes 10% more damage and deals 10% less for a few seconds. It is also the name of a shout you can use before a tough fight.',
    ],
    ArmourBreak: [
      'Armour break',
      'break armour|breaks armour|fully broken armour|broken armour|break',
      'Your hits wear down the enemy’s armour. When it reaches zero, physical hits deal about 25% more to that enemy for a while.',
    ],
    CullingStrike: ['Culling strike', '', 'Finishes off an enemy that is almost dead. It works at 35% life on normal monsters and 5% on bosses.'],
    Impale: ['Impale', 'impaled', 'A hit leaves part of its damage stuck in the enemy, and a later attack hit sets it off.'],
    Leech: ['Leech', 'leeched|life leech', 'You get back a small part of the damage you deal as life or mana. Hitting hard keeps you alive.'],
    regen: ['Regeneration', 'life regeneration|regenerate', 'Life or mana that comes back slowly all the time, without doing anything.'],
    Recoup: ['Recoup', 'recouped', 'Part of the damage you take comes back to you over the next 8 seconds.'],
    Rage: [
      'Rage',
      'maximum rage',
      'A bar that fills when you hit enemies. Each point makes your attacks 1% stronger, up to 30. It drains when you stop fighting, so stay close and keep swinging.',
    ],
    Combo: [
      'Combo',
      '',
      'A counter that goes up when you hit with quick strikes. Some skills spend it for a stronger effect. It resets if you stop hitting for 6 seconds.',
    ],
    Glory: ['Glory', '', 'A bar that one special skill fills by fighting. When it is full you can use that skill, and it is usually a very strong one.'],
    Charges: [
      'Charges',
      'charge|endurance charge|endurance charges|frenzy charge|frenzy charges|power charge|power charges',
      'Small stored tokens: endurance, frenzy and power. You collect up to 3 of each, and some skills spend them for a stronger effect. They do nothing if no skill of yours uses them.',
    ],
    ReadyStance: [
      'Ready Stance',
      '',
      'Keep holding the button of some sword skills and you stay in a ready pose. Other sword skills are stronger when you use them from it. For example, hold Bloodied Blade, then use Charged Slash.',
    ],
    Parry: [
      'Parry',
      '',
      'Block a hit with your off-hand sword or small shield and hit straight back. The enemy then takes 50% more damage from your attacks for 2 seconds.',
    ],
    ParriedDebuff: [
      'Parried',
      '',
      'What an enemy is after a good Parry. For 2 seconds it takes 50% more attack damage and cannot dodge. Use your biggest hit now.',
    ],
    DualWield: [
      'Dual wielding',
      'dual wield|dual swords',
      'Fighting with a weapon in each hand. Most attacks take turns between the two, so both swords matter.',
    ],
    Warcry: ['Warcry', 'warcries|shout|shouts', 'A shout that makes your next melee attacks stronger, more so with many enemies around you.'],
    Herald: ['Herald', 'heralds|herald skills', 'An always-on skill that does something when you kill an enemy, such as an explosion. It uses Spirit.'],
    Persistent: [
      'Always-on skill',
      'always-on skills|persistent skill|persistent skills|persistent buff skills',
      'You switch it on once in the skills panel and it keeps working. It sets part of your Spirit aside while it is on.',
    ],
    Reservation: [
      'Reservation',
      'reserve|reserved|reserves',
      'Setting part of a bar aside to keep a skill switched on. You get it back when you switch the skill off.',
    ],
    Aura: ['Aura', 'auras', 'An effect around you that helps you and your friends, or hurts enemies nearby.'],
    Presence: ['Presence', '', 'An invisible circle around you, about 4 metres wide on each side. Some effects only reach what is inside it.'],
    Aftershock: ['Aftershock', 'aftershocks', 'A second burst of damage a moment after the first one, in the same place.'],
    AncestralBoost: [
      'Ancestral boost',
      'ancestrally boosted',
      'A boost for one attack. Strikes get two ghost helpers that repeat the hit. Other skills get 30% more damage and a bigger area.',
    ],
    Empowered: ['Empowered', 'empower|empowers', 'Marked as boosted, usually by a warcry. Some bonuses only count for empowered attacks.'],
    Channelling: [
      'Channelling',
      'channelled|channel|channelling skill',
      'You hold the button down and the skill keeps going, or charges up until you let go. Cyclone works this way.',
    ],
    PerfectTiming: ['Perfect timing', '', 'Let go of the button at the right moment, shown by a flash, and the skill is much stronger.'],
    FinalStrike: ['Final strike', '', 'The last hit of a skill that hits several times in a row. It is usually the strongest one.'],
    stage: ['Stage', 'stages', 'How far a skill is charged up. More stages mean a stronger skill.'],
    cooldown: ['Cooldown', 'cooldowns', 'The time you have to wait before you can use the same skill again.'],
    CooldownRecovery: ['Cooldown recovery rate', 'cooldown recovery', 'Makes your cooldowns shorter. With 100% you wait half as long.'],
    Mark: [
      'Mark',
      'marks|mark skills',
      'A skill you put on one tough enemy to make it weaker or to get a reward for hitting it. Only one mark can be on an enemy.',
    ],
    Curse: ['Curse', 'curses|curse skills', 'A spell that weakens every enemy in an area. Bosses resist half of it.'],
    Buff: ['Buff', 'buffs', 'A helpful effect on you.'],
    Debuff: ['Debuff', 'debuffs', 'A harmful effect on an enemy, or on you.'],
    Minion: ['Minion', 'minions', 'A creature that fights for you, such as a skeleton. Bonuses to minions do nothing for a sword build.'],
    Companion: ['Companion', 'companions', 'A stronger minion, such as a tamed beast. You can normally have one.'],
    Totem: ['Totem', 'totems', 'A post you place on the ground that uses a skill for you.'],
    Allies: ['Allies', 'ally', 'Other players and creatures on your side. You do not count as your own ally.'],
    Thorns: ['Thorns', '', 'Enemies hurt themselves when they hit you up close.'],
    Recently: ['Recently', '', 'In this game it has an exact meaning: in the last 4 seconds.'],
    LowLife: ['Low life', '', 'You have 35% of your life or less. Some bonuses only work then, which is risky.'],
    fulllife: ['Full life', '', 'You have all of your life. Some bonuses only work then.'],
    Lucky: ['Lucky', '', 'The game rolls the dice twice and keeps the better result.'],
    Surrounded: ['Surrounded', '', 'At least 5 enemies are within 3 metres of you. Some Duelist bonuses want you to be in the middle of a crowd.'],
    Surpassing: ['Surpassing chance', '', 'A chance that can go above 100%. At 150% it happens once for sure, with a 50% chance of a second time.'],
    MeleeSplash: ['Splash damage', '', 'A strike also hurts enemies right next to the one you hit.'],
    Onslaught: ['Onslaught', '', 'For 4 seconds you attack 20% faster and run 10% faster.'],
    Knockback: ['Knockback', '', 'Pushes enemies away from you when you hit them.'],
    BuriedBlade: [
      'Buried Blade',
      'buried blades',
      'A blade that comes out of the ground, for example after Earthrend. Lightning from Charged Slash makes it fire lightning too.',
    ],
    Sprint: [
      'Sprint',
      'sprinting',
      'Hold the dodge button to run 50% faster. If something hits you while you sprint you fall over, so do it away from fights.',
    ],
    martial: [
      'Martial weapon',
      'martial weapons',
      'Any weapon you hit or shoot with, such as a sword, axe, mace or bow. Wands, staves and sceptres do not count.',
    ],
    prefix: [
      'Prefix and suffix',
      'prefix|prefixes|suffix|suffixes',
      'The two kinds of bonuses on an item. A rare item has up to three of each. Life and damage are prefixes, and resistances are suffixes.',
    ],
    waypoint: ['Waypoint', 'waypoints', 'A travel point. Touch it once and you can come back to it from any other one, or from town.'],
    trial: [
      'Trial',
      'trials|trial of the sekhemas|trial of chaos',
      'A special dungeon that gives your subclass, and later more points for it. If it is too hard, come back a few levels later.',
    ],
    act: ['Act', 'acts', 'One chapter of the story. Finish them in order. After the last one you play maps.'],
    maps: ['Maps', '', 'What you play after the story: single areas that you open yourself, each a bit harder than the last.'],
    vendor: ['Vendor', 'vendors', 'A shopkeeper in town. The stock changes when you level up, so look again after each level.'],
  };
  let W = {},
    G = null,
    re = null,
    map = new Map(),
    ready = false;
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Lowercase text may match the words above; the game's other terms and gem names only count with their capitals
  const LOW = new Set([
    'life',
    'mana',
    'act',
    'maps',
    'level',
    'break',
    'charge',
    'support',
    'pin',
    'charges',
    'attack',
    'attacks',
    'strike',
    'strikes',
    'block',
    'mark',
    'marks',
    'hit',
    'hits',
    'stage',
    'stages',
    'passive',
    'channel',
    'shout',
    'shouts',
    'reserve',
    'reserves',
    'ally',
    'allies',
    'chaos',
    'recently',
    'lucky',
    'surrounded',
    'buff',
    'quality',
    'empower',
    'empowers',
    'stun',
    'freeze',
    'gem',
    'gems',
    'rarity',
    'acts',
    'trial',
    'trials',
    'spirit',
    'bleed',
    'elemental resistance',
    'regenerate',
  ]);
  const CASE = {
    life: 'Life',
    mana: 'Mana',
    gem: 'gem',
    gems: 'gems',
    support: 'support',
    spirit: 'Spirit',
    passive: 'passive',
    charges: 'Charges',
    charge: 'Charge',
  };
  let N = new Map();
  function load(words, gems, nodes = []) {
    N = new Map();
    W = words || {};
    G = gems;
    map = new Map();
    const exact = new Map();
    for (const [id, [n, a]] of Object.entries(P)) for (const x of [n, ...a.split('|').filter(Boolean)]) map.set(x.toLowerCase(), id);
    for (const [id, [n]] of Object.entries(W)) if (!P[id] && !map.has(n.toLowerCase())) exact.set(n, id);
    for (const g of gems || []) if (!map.has(g.n.toLowerCase()) && !exact.has(g.n)) exact.set(g.n, 'g:' + g.n);
    for (const x of nodes)
      if (x.t === 'big' || x.t === 'key')
        for (const [n, l] of [[x.n, x.s], ...Object.values(x.sw || {})])
          if (/ /.test(n) && !map.has(n.toLowerCase()) && !exact.has(n)) {
            exact.set(n, 'n:' + n);
            N.set(n, { x, l });
          }
    load.exact = exact;
    const all = [...new Set([...map.keys(), ...[...exact.keys()].map((x) => x.toLowerCase())])].sort((a, b) => b.length - a.length).map(esc);
    re = new RegExp("(?<![\\w’'-])(?:" + all.join('|') + ')(?![\\w-])', 'gi');
    ready = true;
  }
  // The id for a piece of text as it stands in a sentence, or nothing
  function idOf(t) {
    const ex = load.exact.get(t);
    if (ex) return ex;
    const l = t.toLowerCase(),
      id = map.get(l);
    if (!id) return null;
    if (!LOW.has(l)) return id;
    if (CASE[l]) return CASE[l] === t || l === 'life' || l === 'mana' ? id : null;
    return /^[A-Z]/.test(t) ? id : null;
  }
  const get = (id) => {
    if (!id) return null;
    if (id.startsWith('g:')) {
      const g = G?.find((x) => x.n === id.slice(2));
      return g && { id, n: g.n, g };
    }
    if (id.startsWith('n:')) {
      const o = N.get(id.slice(2));
      return o && { id, n: id.slice(2), x: o.x, t: (o.l || []).join('. ') + '.', w: '' };
    }
    const p = P[id],
      w = W[id];
    return p || w ? { id, n: p ? p[0] : w[0], t: p?.[2] || '', w: w?.[1] || '' } : null;
  };
  // Looks a word up as the player types it, small mistakes included
  function find(q) {
    q = q.toLowerCase().trim().replace(/\s+/g, ' ');
    if (!q || !ready) return null;
    const one = (x) => map.get(x) || [...load.exact].find(([n]) => n.toLowerCase() === x)?.[1];
    let r = one(q) || one(q.replace(/s$/, '')) || one(q + 's');
    if (r) return r;
    if (q.length > 4) {
      const near = (a, b) => {
        if (Math.abs(a.length - b.length) > 1) return false;
        let i = 0;
        while (i < a.length && a[i] === b[i]) i++;
        let x = a.length - 1,
          y = b.length - 1;
        while (x >= i && y >= i && a[x] === b[y]) {
          x--;
          y--;
        }
        return (x - i < 1 && y - i < 1) || (x - i === 1 && y - i === 1 && a[i] === b[x] && a[x] === b[i]);
      };
      for (const k of map.keys()) if (k.length > 4 && near(q, k)) return map.get(k);
      for (const [n, id] of load.exact) if (n.length > 4 && near(q, n.toLowerCase())) return id;
    }
    return null;
  }
  function mentions(t) {
    const out = [];
    if (ready)
      for (const m of t.matchAll(re)) {
        const id = load.exact.get(m[0]) || map.get(m[0].toLowerCase()) || [...load.exact].find(([n]) => n.toLowerCase() === m[0].toLowerCase())?.[1];
        if (id && !out.includes(id)) out.push(id);
      }
    return out;
  }
  // Makes the words in a piece of the page tappable. Each word once per box, so the page stays calm
  const SKIP = 'button,a,label:not(.ck),.ck b,select,textarea,input,summary,h1,h2,canvas,.w,.nw,[contenteditable]',
    BOX = '.ib,.gem,.slot,.combo,.hit,.msg,.say,#next,#tot>div,#info,#sums,table,section,.wt';
  function mark(root, self) {
    if (!ready || !root) return;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.data.length > 2 && !n.parentElement.closest(SKIP) ? 1 : 2) }),
      nodes = [];
    while (tw.nextNode()) nodes.push(tw.currentNode);
    const seen = new Map();
    for (const n of nodes) {
      const box = n.parentElement.closest(BOX) || root;
      let s = seen.get(box);
      if (!s) {
        s = new Set([...box.querySelectorAll('.w')].map((x) => x.dataset.w));
        if (self) s.add(self);
        seen.set(box, s);
      }
      let f = null,
        at = 0;
      const t = n.data;
      for (const m of t.matchAll(re)) {
        const id = idOf(m[0]);
        if (!id || s.has(id)) continue;
        s.add(id);
        f ||= document.createDocumentFragment();
        f.append(t.slice(at, m.index));
        const b = document.createElement('span');
        b.className = 'w';
        b.dataset.w = id;
        b.role = 'button';
        b.tabIndex = 0;
        b.textContent = m[0];
        f.append(b);
        at = m.index + m[0].length;
      }
      if (f) {
        f.append(t.slice(at));
        n.replaceWith(f);
      }
    }
  }
  return {
    load,
    get,
    find,
    mark,
    mentions,
    idOf,
    P,
    get ready() {
      return ready;
    },
  };
})();

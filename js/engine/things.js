// Everything you can pick up that is not gear, a gem or a rune: what it does and what can go wrong, in plain words.
// Written by hand from the in-game texts, see docs/DATA.md. Which of your things it helps is worked out in uses.js. No page code in here.
export const Things = (() => {
  const GROUPS = { orb: 'Orb or quality item', drop: 'Essence or emotion', omen: 'Omen', other: 'Something else' };
  const L = [];
  // n name, k group, w what it does, r what can go wrong, u how uses.js answers it, danger: say it loudly
  const add = (k, n, w, r, u, o) => L.push({ n, k, w, r, u, ...o });
  const SAFE = 'Nothing is lost.';
  const RANDOM = 'The stat is random and may not help you. Nothing is removed.';
  const LOSE = 'The stat it removes is random, so it can take one you want to keep.';

  // Orbs. Greater and Perfect ones do the same, but the new stat has a lowest level
  const orbs = (name, low, w, r, u) => {
    add('orb', name, w, r, u);
    for (const [i, grade] of ['Greater', 'Perfect'].entries())
      if (low) add('orb', `${grade} ${name}`, `${w} The new stat is at least level ${low[i]}.`, `${r} The item needs a high enough item level.`, u);
  };
  orbs('Orb of Transmutation', [44, 70], 'Makes a normal item magic and adds one random stat.', RANDOM, ['orb', 'trans']);
  orbs('Orb of Augmentation', [44, 70], 'Adds one random stat to a magic item.', RANDOM, ['orb', 'aug']);
  orbs('Regal Orb', [35, 50], 'Makes a magic item rare and adds one random stat.', RANDOM, ['orb', 'regal']);
  orbs('Exalted Orb', [35, 50], 'Adds one random stat to a rare item.', RANDOM, ['orb', 'exalt']);
  orbs('Chaos Orb', [35, 50], 'Removes one random stat from a rare item, then adds one random stat.', LOSE, ['orb', 'chaos']);
  orbs('Orb of Alchemy', null, 'Makes a normal or magic item rare, with four random stats.', 'All four stats are random.', ['orb', 'alch']);
  orbs('Orb of Annulment', null, 'Removes one random stat from an item.', LOSE, ['orb', 'annul']);
  orbs('Divine Orb', null, 'Rolls the numbers of the stats on an item again.', 'The numbers can also get lower. The stats themselves stay.', ['orb', 'divine']);
  orbs(
    'Fracturing Orb',
    null,
    'Locks one random stat on a rare item with at least four stats.',
    'It can lock a stat you do not want, and that one then stays.',
    ['orb', 'fract'],
  );
  add(
    'orb',
    'Vaal Orb',
    'Changes an item in a way you cannot predict, and corrupts it.',
    'It can ruin the item, and orbs no longer work on it afterwards. There is no way back.',
    ['orb', 'vaal'],
    { danger: 1 },
  );
  add('orb', 'Orb of Chance', 'Turns a normal item into a unique one, or destroys it.', 'The item can be destroyed.', ['orb', 'chance'], { danger: 1 });

  // Sockets
  add(
    'orb',
    "Artificer's Orb",
    'Adds a socket to a martial weapon, wand, staff or piece of armour. A rune goes in the socket.',
    `${SAFE} The orb is used up.`,
    ['socket'],
  );
  add('orb', "Artificer's Shard", "Ten of these together become an Artificer's Orb.", SAFE, ['shard', "Artificer's Orb"]);
  add('orb', 'Transmutation Shard', 'Ten of these together become an Orb of Transmutation.', SAFE, ['shard', 'Orb of Transmutation']);
  add('orb', 'Regal Shard', 'Ten of these together become a Regal Orb.', SAFE, ['shard', 'Regal Orb']);
  add('orb', 'Chance Shard', 'Ten of these together become an Orb of Chance.', SAFE, ['shard', 'Orb of Chance']);
  for (const [g, n] of [
    ['Lesser', 3],
    ['Greater', 4],
    ['Perfect', 5],
  ])
    add('orb', `${g} Jeweller's Orb`, `Gives one skill gem ${n} support sockets.`, `It is wasted on a skill that already has ${n}${n < 5 ? ' or more' : ''}.`, [
      'jewel',
      n,
    ]);

  // Quality
  add('orb', "Blacksmith's Whetstone", 'Adds quality to a martial weapon. Quality raises its physical damage.', SAFE, ['quality', 'weapon', 20]);
  add('orb', "Arcanist's Etcher", 'Adds quality to a wand, staff or sceptre.', SAFE, ['quality', 'caster', 20]);
  add('orb', "Armourer's Scrap", 'Adds quality to a piece of armour. Quality raises its armour, evasion and energy shield.', SAFE, ['quality', 'armour', 20]);
  add('orb', "Glassblower's Bauble", 'Adds quality to a flask.', SAFE, ['quality', 'flask', 20]);
  add('orb', "Gemcutter's Prism", 'Adds quality to a skill gem.', SAFE, ['prism']);
  const OVER = 'It can corrupt the item, and then orbs no longer work on it.';
  for (const [n, what, kind] of [
    ['Blacksmith', 'a martial weapon', 'weapon'],
    ['Arcanist', 'a wand, staff or sceptre', 'caster'],
    ['Armourer', 'a piece of armour', 'armour'],
  ])
    add('orb', `Vaal ${n}'s Infuser`, `Adds quality to ${what}, up to 10% over the normal limit.`, OVER, ['quality', kind, 30], { danger: 1 });
  add(
    'orb',
    'Vaal Catalysing Infuser',
    'Adds quality to a ring or amulet, up to 10% over the normal limit.',
    OVER,
    ['late', 'a ring or amulet you will keep'],
    { danger: 1 },
  );
  for (const [n, stat, id] of [
    ['Flesh', 'Life', 'Life'],
    ['Neural', 'Mana', 'Mana'],
    ['Carapace', 'Armour, Evasion and Energy Shield', 'Armour|Evasion|Energy Shield'],
    ["Uul-Netol's", 'Physical', 'Physical'],
    ["Xoph's", 'Fire', 'Fire'],
    ["Tul's", 'Cold', 'Cold'],
    ["Esh's", 'Lightning', 'Lightning'],
    ["Chayula's", 'Chaos', 'Chaos'],
    ['Reaver', 'Attack', 'Attack'],
    ['Sibilant', 'Caster', 'Spell|Cast Speed'],
    ['Skittering', 'Speed', 'Speed'],
    ['Adaptive', 'Attribute', 'Strength|Dexterity|Intelligence|Attributes'],
    ['Necrotic', 'Minion', 'Minion'],
  ])
    for (const jewel of [false, true])
      add(
        'orb',
        `${jewel ? 'Refined ' : ''}${n} Catalyst`,
        `Adds quality to ${jewel ? 'a jewel' : 'a ring or amulet'} that makes its ${stat} stats stronger.`,
        'It replaces the quality of any other catalyst on the item.',
        ['catalyst', id, jewel],
      );

  // The rest of the currency
  add('orb', 'Scroll of Wisdom', 'Identifies an item, so you can see its stats.', SAFE, [
    'tell',
    'Use it on rare items first',
    'They have the most stats. Then show me the item here.',
  ]);
  add('orb', "Hinekora's Lock", 'Shows what the next orb will do to an item, before you use it.', 'Any change to the item ends it.', [
    'late',
    'the riskiest step on your best item',
  ]);
  add('orb', 'Mirror of Kalandra', 'Makes a copy of an item.', 'The copy cannot be changed.', [
    'late',
    'an item that is finished and better than anything you can find',
  ]);
  add(
    'orb',
    'Orb of Extraction',
    'Destroys an item and gives back the runes in it, except runes that are bound to the item.',
    'The item is gone.',
    ['orb', 'extract'],
    {
      danger: 1,
    },
  );
  add(
    'orb',
    "Architect's Orb",
    'Changes an item that is already corrupted in a way you cannot predict, or destroys it.',
    'The item can be destroyed.',
    ['late', 'a corrupted item you do not need'],
    { danger: 1 },
  );
  add(
    'orb',
    'Crystallised Corruption',
    'Changes a corrupted skill gem in a way you cannot predict, or destroys it.',
    'The gem can be destroyed.',
    ['late', 'a spare corrupted gem, and not the one you use'],
    { danger: 1 },
  );
  add(
    'orb',
    'Core Destabiliser',
    'Changes a soul core in a way you cannot predict.',
    'The soul core can be destroyed.',
    ['late', 'a soul core you do not need'],
    {
      danger: 1,
    },
  );
  add(
    'orb',
    'Vaal Cultivation Orb',
    'Replaces up to two stats on a corrupted Vaal unique item. It turns any other unique item into a corrupted one of the same kind.',
    'You lose the unique item you use it on.',
    ['late', 'a unique item you do not need'],
    { danger: 1 },
  );
  for (const [n, what] of [
    ["Yaomac's", 'weapon or quiver'],
    ["Kopec's", 'piece of armour'],
    ["Kamasa's", 'amulet, ring or belt'],
    ["Yugul's", 'jewel'],
  ])
    add('orb', `${n} Orb of Sacrifice`, `Makes the corrupted stat on a rare ${what} better, and removes one random stat.`, LOSE, [
      'late',
      `a corrupted rare ${what} with a good corrupted stat`,
    ]);
  for (const [n, to, id] of [
    ['Blazing', 'fire', 'f'],
    ['Chilling', 'cold', 'c'],
    ['Crackling', 'lightning', 'l'],
    ['Void', 'chaos', 'h'],
  ])
    add(
      'orb',
      `${n} Flux`,
      `Turns a random ${n === 'Void' ? 'fire, cold or lightning' : 'other'} resistance stat on an item into ${to} resistance.`,
      'You lose the resistance it replaces.',
      ['flux', id],
    );
  add('orb', 'Perfect Flux', 'Raises the skills an item gives you to level 20.', SAFE, ['late', 'an item that gives you a skill you use']);
  add('orb', 'Thaumaturgic Flux', 'Raises a Kalguuran skill gem to the level on the flux.', SAFE, ['late', 'a Kalguuran skill gem you use']);

  // Special essences and alloys. The others come from the game data
  const ALLOY = 'Removes one random stat from a rare item, then adds a known one. The alloy itself shows which.';
  for (const n of ['Runic', 'Adaptive', 'Protective', 'Expansive', 'Swift', 'Cyclonic', 'Prismatic', 'Mystic', 'Sovereign', 'Celestial', 'Transcendent'])
    add('drop', `${n} Alloy`, ALLOY, LOSE, ['weak', 'any']);
  for (const n of ["The Runebinder's", "The Runefather's"]) add('drop', `${n} Alloy`, ALLOY, LOSE, ['weak', 'weapon']);
  add('drop', 'Bloodbound Essence', 'Removes one random stat from a rare martial weapon. Critical hits with it then cause Corrupted Blood.', LOSE, [
    'weak',
    'martial',
  ]);
  // These two are not in the data
  add('drop', 'Essence of Delirium', 'Removes one random stat from a rare body armour, then adds a random notable passive.', LOSE, ['weak', 'body']);
  add('drop', 'Essence of the Abyss', 'Removes one random stat from a rare item, then adds the Mark of the Abyssal Lord.', LOSE, ['weak', 'any']);
  for (const [n, what, kind, sizes] of [
    ['Jawbone', 'weapon or quiver', 'weapon', ['Gnawed', 'Preserved', 'Ancient']],
    ['Rib', 'piece of armour', 'armour', ['Gnawed', 'Preserved', 'Ancient']],
    ['Collarbone', 'amulet, ring or belt', 'jewellery', ['Gnawed', 'Preserved', 'Ancient', 'Altered']],
    ['Cranium', 'jewel', 'jewel', ['Preserved']],
  ])
    for (const g of sizes)
      add(
        'drop',
        `${g} ${n}`,
        `Desecrates a rare ${what}: it gets a hidden stat, and you choose it when you reveal it.${g === 'Gnawed' ? ' Only for items up to level 64.' : g === 'Ancient' ? ' The new stat is at least level 40.' : ''}`,
        'You do not know the choices before you reveal them.',
        ['room', kind],
      );
  add('drop', 'Preserved Vertebrae', 'Desecrates a rare waystone.', 'You do not know the choices before you reveal them.', ['map']);
  for (const [list, what, kind] of [
    [['Crimson Iron', 'Sanguine Iron', 'Sovereign Iron'], 'weapon or quiver', 'weapon'],
    [['Scarlet Hide', 'Incurable Hide', 'Undying Hide'], 'piece of armour or belt', 'armour|belt'],
    [['Vermilion Gold', 'Auric Gold', 'Eternal Gold'], 'amulet or ring', 'ring'],
    [['Raw Bloodstone'], 'jewel', 'jewel'],
  ])
    for (const n of list) add('drop', n, `Puts a Forgemark on a ${what}, in place of a stat you choose.`, 'The stat you choose is gone.', ['weak', kind, true]);
  for (const [n, what, kind] of [
    ['Komaki', 'weapon', 'weapon'],
    ['Eldra', 'piece of armour', 'armour'],
    ['Rithva', 'amulet or ring', 'ring'],
    ['Sevira', 'amulet or belt', 'amulet|belt'],
  ])
    add('drop', `Bloodvial of ${n}`, `Puts a Bloodmark on a ${what}, in place of a suffix you choose.`, 'The suffix you choose is gone.', [
      'weak',
      kind,
      true,
      0,
    ]);
  add('drop', 'Sanguar Resin', 'Marks one stat on a weapon or quiver, so you can raise its tier at the Reforging Bench.', SAFE, ['best', 'weapon']);
  add('drop', 'Sanguar Thread', 'Marks one stat on a piece of armour or belt, so you can raise its tier at the Reforging Bench.', SAFE, [
    'best',
    'armour|belt',
  ]);

  // Omens. They wait in the inventory until you use the orb they belong to
  const omen = (n, orb, w, how) => add('omen', `Omen of ${n}`, w, `The next ${orb} uses it up, on any item.`, ['omen', orb, ...how]);
  omen('Whittling', 'Chaos Orb', 'Your next Chaos Orb removes the stat with the lowest level, and not a random one.', ['lowest']);
  for (const [name, side, p] of [
    ['Sinistral', 'prefix', 1],
    ['Dextral', 'suffix', 0],
  ]) {
    const only = side === 'prefix' ? 'prefixes' : 'suffixes';
    omen(`${name} Erasure`, 'Chaos Orb', `Your next Chaos Orb only removes ${only}.`, ['less', p]);
    omen(`${name} Annulment`, 'Orb of Annulment', `Your next Orb of Annulment only removes ${only}.`, ['less', p]);
    omen(`${name} Crystallisation`, 'alloy, or Perfect or corrupted essence', `Your next alloy, or Perfect or corrupted essence, only removes ${only}.`, [
      'less',
      p,
    ]);
    omen(`${name} Alchemy`, 'Orb of Alchemy', `Your next Orb of Alchemy gives as many ${only} as it can.`, ['plain']);
    omen(`${name} Coronation`, 'Regal Orb', `Your next Regal Orb only adds a ${side}.`, ['more', p, 1]);
    omen(`${name} Exaltation`, 'Exalted Orb', `Your next Exalted Orb only adds a ${side}.`, ['more', p, 2]);
    omen(`${name} Necromancy`, 'desecration', `Your next desecration only adds a ${side}.`, ['more', p, 2]);
  }
  omen('Greater Exaltation', 'Exalted Orb', 'Your next Exalted Orb adds two random stats.', ['two']);
  omen('Greater Annulment', 'Orb of Annulment', 'Your next Orb of Annulment removes two stats.', ['less']);
  omen('Homogenising Exaltation', 'Exalted Orb', 'Your next Exalted Orb adds a stat of the same type as one already on the item.', ['more', null, 2]);
  omen('Homogenising Coronation', 'Regal Orb', 'Your next Regal Orb adds a stat of the same type as one already on the item.', ['more', null, 1]);
  omen('Catalysing Exaltation', 'Exalted Orb', 'Your next Exalted Orb uses up all catalyst quality, and that kind of stat is then more likely.', [
    'more',
    null,
    2,
    'ring',
  ]);
  omen('Corruption', 'Vaal Orb', 'Your next Vaal Orb always changes something.', ['wait', 'an item you are ready to corrupt']);
  omen('the Blessed', 'Divine Orb', 'Your next Divine Orb only rolls the built-in stats again.', ['wait', 'an item with a low built-in stat']);
  omen('Sanctification', 'Divine Orb', 'Your next Divine Orb on a rare item makes it sanctified.', [
    'wait',
    'an item that is finished, because it cannot be changed afterwards',
  ]);
  omen('Chance', 'Orb of Chance', 'Your next Orb of Chance does not destroy the item.', ['wait', 'a normal item whose unique version you want']);
  omen('the Ancients', 'Orb of Chance', 'Your next Orb of Chance makes a random unique item of the same kind.', [
    'wait',
    'a normal item of a kind you want a unique of',
  ]);
  omen('Light', 'Orb of Annulment', 'Your next Orb of Annulment only removes desecrated stats.', ['wait', 'an item with a desecrated stat you do not want']);
  omen('Abyssal Echoes', 'reveal', 'You can ask for new choices once when you reveal a desecrated stat.', ['wait', 'the desecrated item you care about most']);
  for (const [n, lord] of [
    ['the Sovereign', 'Ulaman'],
    ['the Liege', 'Amanamu'],
    ['the Blackblooded', 'Kurgal'],
  ])
    omen(n, 'weapon or jewellery desecration', `Your next desecration of a weapon or jewellery gives a stat of ${lord}.`, [
      'wait',
      `a weapon or jewellery that wants a stat of ${lord}`,
    ]);
  add(
    'omen',
    'Omen of Putrefaction',
    'Your next desecration replaces every stat with up to six hidden ones, and corrupts the item.',
    'You lose every stat on the item, and orbs no longer work on it.',
    ['omen', 'desecration', 'wait', 'an item whose stats you do not need'],
    { danger: 1 },
  );
  for (const [n, what] of [
    ['Chaotic Rarity', 'item rarity'],
    ['Chaotic Quantity', 'pack size'],
    ['Chaotic Monsters', 'monster rarity'],
    ['Chaotic Effectiveness', 'monster effectiveness'],
  ])
    omen(n, 'Chaos Orb', `Your next Chaos Orb on a waystone replaces all its stats with ones that do not give ${what}.`, ['map']);
  const once = (n, w, t, d) => add('omen', `Omen of ${n}`, w, 'It works once.', ['tell', t, d]);
  once('Refreshment', 'Fills your flasks and charms when your life gets low.', 'Turn it on before a hard fight', 'It helps every build.');
  once(
    'Resurgence',
    'Fills your life, mana and energy shield when your life gets low.',
    'Turn it on before a boss',
    'It can save you once, and that helps every build.',
  );
  once(
    'Amelioration',
    'Saves 75% of the experience you would lose when you die.',
    'Turn it on when a level is nearly full',
    'That is when dying costs you the most.',
  );
  once('Answered Prayers', 'The next shrine you use gives an extra effect.', 'Turn it on when you see a shrine', 'It does nothing for your gear.');
  once('Secret Compartments', 'The next strongbox can be opened again.', 'Turn it on when you see a strongbox', 'It does nothing for your gear.');
  once(
    'the Hunt',
    'The next possessed monster you kill lets out all its spirits.',
    'Turn it on when you are ready for a harder fight',
    'It does nothing for your gear.',
  );
  once('Reinforcements', 'The next rogue exile brings a friend.', 'Turn it on when you are ready for a harder fight', 'It does nothing for your gear.');
  once(
    'Gambling',
    'The next thing you gamble on has a 50% chance to cost no gold.',
    'Turn it on before an expensive gamble',
    'If it works, the omen is not used up either.',
  );
  once(
    'Bartering',
    'The vendor gets the price of the next item you sell wrong.',
    'Turn it on before you sell something',
    'The game does not say if the price is better or worse.',
  );
  once(
    'Recombination',
    'It changes how your next recombination goes. The omen itself shows how.',
    'Read it before you combine two items',
    'I do not have its text.',
  );

  // Maps and keys
  const NONE = 'It does nothing for your build, so there is no best place for it.';
  const map = (n, w, r = 'It is used up.') => add('other', n, w, r, ['tell', 'Keep it for after the story', NONE]);
  map('Waystone', 'Opens a map, once you have finished the story. A higher tier means harder monsters.', 'It is used up when you open the map.');
  for (const [n, w] of [
    ['Abyss', 'Abysses'],
    ['Breach', 'a breach'],
    ['Delirium', 'a Mirror of Delirium'],
    ['Expedition', 'an expedition'],
    ['Ritual', 'ritual altars'],
  ])
    map(`${n} Tablet`, `Adds ${w} to a map. It has 10 uses.`, 'Each map takes one use.');
  add(
    'other',
    'Ancient Infuser',
    'Changes a tablet in a way you cannot predict, and corrupts it.',
    'The tablet can get worse, and it cannot be changed again.',
    ['tell', 'Use it on a spare tablet', NONE],
  );
  map('Simulacrum', 'Adds the Simulacrum to a map: waves of Delirium monsters.');
  map('Simulacrum Splinter', '300 of these together become a Simulacrum.', SAFE);
  map('Breach Splinter', '300 of these together become a Revelatory Wombgift.', SAFE);
  map('Expedition Logbook', 'Shows a new ocean area on the Atlas.');
  map('Sacred Bloom', 'Adds a Viridian Wildwood to a map and to the maps next to it.');
  map('Idol of Estazunti', 'Lets you into a sealed vault on the Atlas.');
  map('An Audience with the King', 'You need it to find the Crux of Nothingness on the Atlas.');
  const use = (n, w, t, d = NONE) => add('other', n, w, SAFE, ['tell', t, d]);
  use('Cryptic Key', 'Opens a strongbox so that it can be opened one more time.', 'Use it on the best strongbox you find');
  use('Liquid Verisium', 'Starts a Runic Remnant fight right away.', 'Use it when your life and flasks are full');
  use("Rogue's Marker", 'Money for the Rogue Harbour.', 'Keep all of them');
  for (const n of [
    'Exotic Coinage',
    'Broken Circle Artifact',
    'Black Scythe Artifact',
    'Order Artifact',
    'Sun Artifact',
    'Petition Splinter',
    'Runic Splinter',
  ])
    use(n, 'Nothing. The game says it can no longer be used.', 'You can leave it');
  for (const n of ['Verisium', 'Exceptional Verisium'])
    use(
      n,
      'Changes equipment at the Verisium Anvil.',
      'Keep it for the Verisium Anvil',
      'The anvil shows what it does to an item. I do not have those numbers.',
    );
  for (const [n, what] of [
    ['Against the Darkness', 'Against the Darkness'],
    ['Sandstorm Visage', 'Sandstorm Visage'],
    ['Blessed Bonds', 'Blessed Bonds'],
    ["Sekhema's Resolve", "Sekhema's Resolve"],
    ['Temporalis', 'Temporalis'],
  ])
    use(
      `Zarokh's Reliquary Key: ${n}`,
      `Opens a chest with the unique item ${what}.`,
      'Open the chest',
      'Then find the item under Unique item, and I say if it is for you.',
    );

  const plain = new Map(L.map((x) => [x.n, x]));
  // Essences and emotions come from the game data, which arrives a little later than the rest. X is that data
  let from = null;
  let all = L;
  let byName = plain;
  function list(X) {
    if (!X || from === X) return all;
    from = X;
    const l = [];
    for (const e of X.essences || []) {
      const swap = /^Perfect |Essence of (Hysteria|Horror|Insanity|the Breach)$/.test(e.n);
      l.push({
        n: e.n,
        k: 'drop',
        w: swap ? 'Removes one random stat from a rare item, then adds a known one.' : 'Makes a magic item rare and adds a stat you know before you use it.',
        r: swap ? LOSE : 'The stats already on the item stay.',
        u: ['essence', swap],
        m: e.m,
      });
    }
    for (const e of X.emotions || []) {
      const old = /^Ancient /.test(e.n);
      l.push({
        n: e.n,
        k: 'drop',
        w: `Removes one random stat from a rare ${old ? 'Time-Lost jewel' : 'jewel'}, then adds a known one.`,
        r: LOSE,
        u: ['emotion', old],
        m: e.m,
      });
    }
    all = [...L, ...l.filter((x) => !plain.has(x.n))];
    byName = new Map(all.map((x) => [x.n, x]));
    return all;
  }
  const get = (n, X) => {
    list(X);
    return byName.get(n) || null;
  };
  // The find in a name the game copied: "Waystone (Tier 5)" and "Thaumaturgic Flux (Level 12)" have a number of their own
  const named = (t) => {
    const n = String(t || '')
      .slice(0, 90)
      .replace(/’/g, "'")
      .replace(/ \((Tier|Level) \d+\)$/, '')
      .trim();
    return plain.has(n) || /^(Lesser |Greater |Perfect )?Essence of |^(Ancient )?(Diluted |Concentrated |Potent )?Liquid /.test(n) ? n : '';
  };
  return { GROUPS, list, get, named };
})();

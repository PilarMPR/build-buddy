// Reads a build code from Path of Building for Path of Exile 2. No page code in here.
// The code is a zipped XML file. A code can come from anyone, so its size and its shape are checked before anything is used.
import { Rules } from './rules.js';
import { Stats } from './stats.js';

export const Pob = (() => {
  const R = Rules;
  const G = R.G;
  const CODE_MAX = 2e6;
  const TEXT_MAX = 12e6;
  const TAGS_MAX = 60000;
  // Far more than a real build has. Without these a small code could keep the page busy for minutes
  const MOST = { rows: 200, row: 600, lines: 30, runes: 12, ids: 50000, groups: 200, gems: 60, slots: 100, sockets: 60 };
  // Problems the player can do something about. The page shows their text as it is
  class PobError extends Error {}
  const fail = (t) => {
    throw new PobError(t);
  };
  const BROKEN = 'That is not a complete build code or link. Copy all of it and try again.';

  // Is this text meant for this file, and not one of the app's own codes?
  const looks = (t) => !/^\s*BUILD1:|#b=/.test(t);

  async function unzip(code) {
    if (code.length > CODE_MAX) fail('That code is too long to be a build.');
    let bytes;
    try {
      bytes = Uint8Array.from(atob(code.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '')), (c) => c.charCodeAt(0));
    } catch {
      fail(BROKEN);
    }
    if (typeof DecompressionStream === 'undefined') fail('This browser is too old to read Path of Building codes. Update it and try again.');
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
    const dec = new TextDecoder();
    let out = '';
    let size = 0;
    for (;;) {
      let part;
      try {
        part = await reader.read();
      } catch {
        fail(BROKEN);
      }
      if (part.done) return out + dec.decode();
      size += part.value.length;
      // A tiny code can unpack to something huge
      if (size > TEXT_MAX) {
        reader.cancel().catch(() => {});
        fail('That code is too big to be a build.');
      }
      out += dec.decode(part.value, { stream: true });
    }
  }

  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const plain = (t) =>
    t.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(amp|lt|gt|quot|apos));/gi, (m, d, h, n) => {
      if (n) return NAMED[n.toLowerCase()];
      const c = d ? +d : parseInt(h, 16);
      return c <= 0x10ffff ? String.fromCodePoint(c) : '';
    });
  // A small XML reader: tags, attributes and text. It never opens another file and never makes page elements
  function parse(x) {
    const root = { tag: '', at: {}, kids: [], text: '' };
    const open = [root];
    const attr = /\s*([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/y;
    const name = /[\w:.-]+/y;
    let i = 0;
    let tags = 0;
    const skip = (end) => {
      const e = x.indexOf(end, i);
      if (e < 0) fail(BROKEN);
      i = e + end.length;
    };
    while (i < x.length) {
      const top = open.at(-1);
      const s = x.indexOf('<', i);
      if (s < 0) break;
      if (s > i) top.text += plain(x.slice(i, s));
      i = s;
      if (x.startsWith('<!--', i)) skip('-->');
      else if (x.startsWith('<![CDATA[', i)) {
        const from = i + 9;
        skip(']]>');
        top.text += x.slice(from, i - 3);
      } else if (x[i + 1] === '?') skip('?>');
      else if (x[i + 1] === '!') fail(BROKEN);
      else if (x[i + 1] === '/') {
        const from = i + 2;
        skip('>');
        if (open.length < 2 || x.slice(from, i - 1).trim() !== top.tag) fail(BROKEN);
        open.pop();
      } else {
        name.lastIndex = i + 1;
        const n = name.exec(x);
        if (!n || ++tags > TAGS_MAX || open.length > 40) fail(BROKEN);
        const el = { tag: n[0], at: Object.create(null), kids: [], text: '' };
        i = name.lastIndex;
        for (;;) {
          attr.lastIndex = i;
          const a = attr.exec(x);
          if (!a) break;
          el.at[a[1]] = plain(a[2] ?? a[3]);
          i = attr.lastIndex;
        }
        while (/\s/.test(x[i] || '')) i++;
        top.kids.push(el);
        if (x.startsWith('/>', i)) i += 2;
        else if (x[i] === '>') {
          i++;
          open.push(el);
        } else fail(BROKEN);
      }
    }
    if (open.length > 1) fail(BROKEN);
    return root.kids;
  }

  const kid = (el, tag) => el?.kids.find((k) => k.tag === tag);
  const kids = (el, tag) => el?.kids.filter((k) => k.tag === tag) || [];
  const ids = (t) =>
    (
      String(t || '')
        .slice(0, MOST.ids)
        .match(/\d+/g) || []
    ).map(Number);
  const norm = (t) =>
    String(t || '')
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  // Finds things by name without looking through all of them each time. The first one of a name counts
  const byName = (all) => {
    let m;
    return (t) => {
      if (!m) {
        m = new Map();
        for (const x of all()) if (!m.has(norm(x.n))) m.set(norm(x.n), x);
      }
      return m.get(norm(t));
    };
  };
  const gemOf = byName(() => G.gems);
  const bigOf = byName(() => [...G.node.values()].filter((z) => z.t === 'big' && !z.a));
  const many = (n, one, more = one + 's') => `${n} ${n === 1 ? one : more}`;
  const list = (l, most = 4) => l.slice(0, most).join(', ') + (l.length > most ? ` and ${l.length - most} more` : '');
  // A code can hold several versions of a build. The one that is open in Path of Building is used
  const chosen = (all, id) => all.find((x) => x.at.id === id) || all[0];

  const PLACE = {
    'Weapon 1': 'w1m',
    'Weapon 2': 'w1o',
    'Weapon 1 Swap': 'w2m',
    'Weapon 2 Swap': 'w2o',
    'Weapon 1 Set 3': 'w3m',
    'Weapon 2 Set 3': 'w3o',
    Helmet: 'helmet',
    'Body Armour': 'body',
    Gloves: 'gloves',
    Boots: 'boots',
    Amulet: 'amulet',
    'Ring 1': 'ring1',
    'Ring 2': 'ring2',
    Belt: 'belt',
    'Flask 1': 'flask1',
    'Flask 2': 'flask2',
    'Charm 1': 'charm1',
    'Charm 2': 'charm2',
    'Charm 3': 'charm3',
  };
  // Its own lines about an item, which are not stats
  const INFO =
    /^(Rarity|Unique ID|League|Unreleased|Crafted|Prefix|Suffix|Catalyst|CatalystQuality|Cluster Jewel [^:]*|Talisman Tier|Item Level|Item Class|Version|Selected [^:]*|Base Variant|Base Type Id|Variant|Has Alt [^:]*|Allow Duplicate Variants|Quality|Sockets|Rune|LevelReq|Radius|Limited to|Requires Class[^:]*|Charm Slots|Spirit|Armour|Evasion|Energy Shield|Runic Ward): ?(.*)$/;
  const STATE = /^(Corrupted|Twice Corrupted|Mirrored|Sanctified|Split|Unidentified|Requires Class .+)$/;

  // "{range:0.5}+(10-20) to maximum Life" is a roll half way between 10 and 20
  function rolled(l, range) {
    const at = range?.split(',').map(Number) || [];
    let i = 0;
    return l.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, a, b) => {
      const r = at.length > 1 ? at[i++] : at[0];
      const v = +a + (Number.isFinite(r) ? r : 0.5) * (b - a);
      const dot = Math.max(...[a, b].map((z) => z.split('.')[1]?.length || 0));
      return String(+v.toFixed(Math.min(dot, 4)));
    });
  }
  const sum = (lines, re) => lines.reduce((t, l) => t + (+l.match(re)?.[1] || 0), 0);

  // Path of Building saves the finished armour, but not the finished damage, so that is worked out here
  function weapon(base, lines, quality) {
    const all = (kind) => lines.map((l) => l.match(new RegExp(`^Adds ([\\d.]+) to ([\\d.]+) ${kind} Damage$`, 'i'))).filter(Boolean);
    const add = (kind, from) => all(kind).reduce((t, m) => [t[0] + +m[1], t[1] + +m[2]], from);
    const k = (1 + sum(lines, /^([\d.]+)% increased Physical Damage$/i) / 100) * (1 + quality / 100);
    const [lo, hi] = add('Physical', [base.w[0], base.w[1]]).map((v) => Math.round(v * k));
    let el = [0, 0];
    for (const t of ['Fire', 'Cold', 'Lightning', 'Chaos']) el = add(t, [el[0] + (base.we?.[t]?.[0] || 0), el[1] + (base.we?.[t]?.[1] || 0)]);
    const speed = sum(lines, /^([\d.]+)% increased Attack Speed$/i) - sum(lines, /^([\d.]+)% reduced Attack Speed$/i);
    const aps = +(base.w[3] * (1 + speed / 100)).toFixed(2);
    const crit = +(
      (base.w[2] + sum(lines, /^\+([\d.]+)% to Critical Hit Chance$/i)) *
      (1 + sum(lines, /^([\d.]+)% increased Critical Hit Chance$/i) / 100)
    ).toFixed(2);
    return { w: [lo, hi, ...el, aps, crit], d: ((lo + hi) / 2 + (el[0] + el[1]) / 2) * aps };
  }

  // Path of Building keeps story rewards as passives of their own. A list means the reward is a choice, and only that one is ours
  const GIFTS = {
    34570: 'b0',
    46213: 'b2',
    17386: 'b4',
    22820: 'b6',
    49308: 'b8',
    52660: 'b10',
    49123: 'b11',
    14354: 'b12',
    7855: ['b16', 47471],
    61559: ['b17', 37405],
    30762: ['b18', 24890],
    9654: 'b19',
    61963: 'b20',
    64768: 'b21',
    48343: 'b23',
    55625: 'b25',
  };
  const MORE_GIFTS = { 7753: '+10 Spirit', 44745: '+5% to all elemental resistances', 57906: '5% more life and mana' };
  function story(b, root, spec, notes) {
    const on = new Set(ids(spec?.at.nodes));
    const picks = new Map(kids(kid(spec, 'Overrides'), 'VariantOverride').map((v) => [+v.at.nodeId, +v.at.effectId]));
    const got = Object.entries(GIFTS)
      .filter(([x, r]) => on.has(+x) && (!Array.isArray(r) || picks.get(+x) === r[1]))
      .map(([, r]) => (Array.isArray(r) ? r[0] : r));
    // Its number for the act you are in. Nothing saved means nobody chose one, so the level decides
    const C = kid(root, 'Config');
    const set = chosen(kids(C, 'ConfigSet'), C?.at.activeConfigSet) || C;
    const n = -kids(set, 'Input').find((x) => x.at.name === 'resistancePenalty')?.at.number;
    const lost = [0, 10, 20, 30, 40, 50, 60].includes(n) ? n + 0 : null;
    if (lost != null && lost !== R.penalty(b.level)) b.pen = lost;
    const known = Object.values(GIFTS)
      .flat()
      .filter((x) => typeof x === 'string');
    if (got.length && got.length < known.length) {
      b.quest = false;
      // Passive points from the story are not in the code, but the acts you finished gave them
      const acts = (lost ?? R.penalty(b.level)) / 10;
      const pts = R.rewards.filter((r) => r.e?.pts && r.a <= acts).map((r) => r.i);
      b.done = [...got, ...pts];
      notes.push(
        `I ticked ${many(got.length, 'story reward')} from the code${pts.length ? `, and the passive points of the ${acts === 1 ? 'act' : acts + ' acts'} you finished` : ''}. Check them on Story.`,
      );
    } else if (b.quest) notes.push('I count all permanent story rewards as done. You can change that under Stats.');
    const more = Object.keys(MORE_GIFTS).filter((x) => on.has(+x));
    if (more.length)
      notes.push(
        `This app does not have ${more.length === 1 ? 'this story reward' : 'these story rewards'} yet: ${more.map((x) => MORE_GIFTS[x]).join(', ')}.`,
      );
  }

  // One item from its text. Gives back the item, or its name when the app does not know it
  function item(text) {
    const rows = text
      .split('\n', MOST.rows * 2)
      .map((l) => l.trim().slice(0, MOST.row))
      .filter(Boolean)
      .slice(0, MOST.rows);
    const rarity = rows[0]?.match(/^Rarity: ?(\w+)/i)?.[1].toUpperCase();
    if (!rarity || !rows[1]) return { lost: rows[0]?.slice(0, 60) || 'An empty item' };
    const uniq = rarity === 'UNIQUE' || rarity === 'RELIC';
    const two = uniq || rarity === 'RARE';
    const name = rows[1].slice(0, 60);
    const type = norm(two ? rows[2] : rows[1]).replace(/^superior /, '');
    // A magic item has its item type somewhere inside its name. The longest type that fits is the right one
    const base =
      G.bases.find((x) => norm(x.n) === type) ||
      (!two && G.bases.filter((x) => ` ${type} `.includes(` ${norm(x.n)} `)).sort((a, b) => b.n.length - a.n.length)[0]) ||
      null;
    const info = {};
    const own = [];
    const fixed = [];
    const runes = [];
    const versions = [];
    let bad = false;
    let implicit = -1; // how many of the next lines come with the item
    let an = null;
    for (const row of rows.slice(two ? 3 : 2)) {
      const tags = row.match(/^(?:\{[^{}]*\})+/)?.[0] || '';
      const l0 = row.slice(tags.length).trim();
      const imp = l0.match(/^Implicits: ?(\d+)$/);
      if (imp && !tags) {
        implicit = +imp[1];
        continue;
      }
      if (!tags && STATE.test(l0)) {
        if (/orrupted$/.test(l0)) bad = true;
        continue;
      }
      const m = !tags && implicit < 0 && l0.match(INFO);
      if (m) {
        if (m[1] === 'Rune') runes.push(m[2]);
        else if (m[1] === 'Variant') versions.push(norm(m[2]));
        else info[m[1]] = m[2];
        continue;
      }
      const with0 = implicit > 0;
      if (with0) implicit--;
      if (!l0 || tags.includes('{disabled}') || /^Bonded: /.test(l0)) continue;
      const l = rolled(l0, tags.match(/\{range:([\d.,]+)\}/)?.[1]).slice(0, 300);
      const a = l.match(/^Allocates (.+)$/);
      if (a) {
        const n = bigOf(a[1]);
        if (n) an = n.i;
        continue;
      }
      if (fixed.length + own.length < MOST.lines) (with0 || /\{(rune|enchant)\}/.test(tags) ? fixed : own).push(l);
    }
    if (uniq) {
      const u = G.uni.get(`${rows[1]}|${base?.n}`) || G.uniques.find((x) => norm(x.n) === norm(rows[1]));
      if (!u) return { lost: name };
      // Some uniques come in versions. Their names decide, because the app may list them in another order
      const picked = +info['Selected Variant'] - 1;
      const v = Math.max(0, u.v?.findIndex((x) => norm(x) === versions[picked]) ?? 0);
      const it = { k: 'u', n: `${u.n}|${u.b}`, v, r: runesOf(runes, u.t) };
      if (an) it.an = an;
      return { it, type: u.t };
    }
    if (!base) return { lost: name };
    const quality = Math.min(100, Math.max(0, parseFloat(String(info.Quality || 0).replace('+', '')) || 0));
    const lines = [...fixed, ...own];
    const it = { k: 'r', n: `${base.t}|${base.n}`, t: name, b: 1, m: [], h: [], r: [], q: ['NORMAL', 'MAGIC', 'RARE'].indexOf(rarity) };
    if (it.q < 0) delete it.q;
    if (+info['Item Level'] >= 1) it.i = Math.min(100, Math.round(+info['Item Level']));
    if (base.w || base.a) it.y = Math.min(50, Math.round(quality));
    if (bad) it.c = 1;
    if (an) it.an = an;
    if (base.w) Object.assign(it, weapon(base, lines, quality));
    else if (base.a) {
      const n = (k) => Math.max(0, parseFloat(info[k]) || 0);
      const block =
        (base.a.BlockChance || 0) &&
        Math.floor((base.a.BlockChance + sum(lines, /^\+([\d.]+)% to Block chance$/i)) * (1 + sum(lines, /^([\d.]+)% increased Block chance$/i) / 100));
      it.a = [n('Armour'), n('Evasion'), n('Energy Shield'), block];
    }
    for (const l of lines) (Stats.local(l, base) ? it.h : it.m).push(Stats.line(l, fixed.includes(l)));
    if (!it.h.length) delete it.h;
    return { it: Stats.read(it).it, type: base.t, catalyst: +info.CatalystQuality > 0 };
  }
  const runesOf = (l, t) =>
    l
      .slice(0, MOST.runes)
      .map((n) => G.runes.find((r) => norm(r.n) === norm(n) && R.okRune(r, t))?.n)
      .filter(Boolean)
      .slice(0, 4);

  function tree(b, spec, notes) {
    if (!spec) return;
    const later = new Set();
    for (const s of [2, 3]) for (const x of ids(kid(spec, 'WeaponSet' + s)?.at.nodes)) later.add(x);
    for (const x of ids(kid(spec, 'WeaponSet1')?.at.nodes)) later.delete(x);
    const want = [...new Set(ids(spec.at.nodes))].filter((x) => !GIFTS[x] && !MORE_GIFTS[x] && !['start', 'asc'].includes(G.node.get(x)?.t));
    const known = want.filter((x) => G.node.has(x));
    b.tree = known.filter((x) => !later.has(x)).slice(0, 400);
    const over = kid(spec, 'Overrides');
    const pick = kid(over, 'AttributeOverride')?.at || {};
    for (const [i, k] of ['strNodes', 'dexNodes', 'intNodes'].entries()) for (const x of ids(pick[k])) if (G.node.get(x)?.t === 'attr') b.opt[x] = i;
    for (const v of kids(over, 'VariantOverride')) {
      const i = G.node.get(+v.at.nodeId)?.o?.findIndex((o) => o[2] === +v.at.effectId);
      if (i >= 0) b.opt[+v.at.nodeId] = i;
    }
    const all = b.tree;
    R.prune(b);
    const own = new Set(b.tree);
    const cut = all.filter((x) => !own.has(x));
    const big = cut.map((x) => G.node.get(x)).filter((n) => n.t === 'big' || n.t === 'key');
    const gone = want.length - known.length;
    if (later.size)
      notes.push(
        `${many(later.size, 'passive')} only ${later.size === 1 ? 'works' : 'work'} with weapon set 2 or 3. This app has one tree for all sets, so I left ${later.size === 1 ? 'it' : 'them'} out.`,
      );
    if (cut.length)
      notes.push(
        `${many(cut.length, 'passive')} ${cut.length === 1 ? 'does' : 'do'} not connect to the rest of the tree here, so I left ${cut.length === 1 ? 'it' : 'them'} out${big.length ? `: ${list(big.map((n) => n.n))}` : ''}.`,
      );
    if (gone)
      notes.push(
        `${many(gone, 'passive')} ${gone === 1 ? 'is' : 'are'} not in the tree this app knows${/^1_0/.test(spec.at.treeVersion || '1_0') ? '' : ', because the code uses an older tree'}.`,
      );
  }

  function skills(b, set, notes, main) {
    const lead = kids(set, 'Skill')[(Math.round(+main) || 1) - 1];
    const lost = [];
    const given = [];
    const basic = [];
    let off = 0;
    const gem = (el) => G.gem.get(el.at.nameSpec) || gemOf(String(el.at.nameSpec || '').slice(0, 100));
    // Older codes have no sets
    const groups = kids(set, 'Skill')
      .filter((s) => s.at.removed !== 'true')
      .slice(0, MOST.groups);
    for (const s of groups) {
      const gems = kids(s, 'Gem').slice(0, MOST.gems);
      // Basic attacks come from your weapon, but they can have supports too
      const plainHit = s.at.source === 'Default Attack' && gem(gems[0] || { at: {} }) && s.at.enabled !== 'false';
      if (s.at.source && !plainHit) {
        // "ThornsPlayer" is its inside name for Thorns
        const x = gems[0]?.at;
        given.push(x?.nameSpec || (x?.skillId || 'A skill').replace(/Player$/, '').replace(/([a-z])([A-Z])/g, '$1 $2'));
        continue;
      }
      if (s.at.enabled === 'false') {
        off++;
        continue;
      }
      const sup = [];
      const mine = [];
      for (const el of gems) {
        if (el.at.enabled === 'false') continue;
        const g = gem(el);
        if (!g) {
          if (el.at.nameSpec) lost.push(el.at.nameSpec.slice(0, 60));
          continue;
        }
        if (g.s) sup.push(g);
        else {
          const n = Math.round(+el.at.count) || 1;
          mine.push({ g, s: { n: g.n, l: Math.min(40, Math.max(1, Math.round(+el.at.level) || 1)), w: 0, q: Math.min(50, Math.max(1, n)), sup: [] } });
        }
      }
      if (!mine.length) {
        lost.push(...sup.map((g) => g.n));
        continue;
      }
      // Is this skill for one weapon set only?
      const on = [1, 2, 3].filter((i) => s.at['set' + i] !== 'false');
      const w = on.length === 1 ? on[0] : 0;
      // The skill that Path of Building shows comes first, so it gets the supports that work with it
      const first = (Math.round(+s.at.mainActiveSkill) || 1) - 1;
      const order = [mine[first], ...mine].filter(Boolean);
      for (const g of sup) {
        const to = (order.find((x) => R.works(g, x.g)) || order[0]).s;
        if (to.sup.length < 5 && !to.sup.includes(g.n)) to.sup.push(g.n);
      }
      const made = mine.map((x) => ({ ...x.s, w }));
      if (plainHit) basic.push(...made);
      // The app takes the first skill as your main one
      else if (s === lead) b.skills.unshift(...made);
      else b.skills.push(...made);
    }
    if (b.skills.length > 40) {
      notes.push(`The code has ${b.skills.length} skills. I kept the first 40.`);
      b.skills.length = 40;
    }
    if (lost.length) notes.push(`I do not know ${lost.length === 1 ? 'this gem' : 'these gems'}: ${list([...new Set(lost)])}.`);
    if (off) notes.push(`${many(off, 'skill')} ${off === 1 ? 'is' : 'are'} switched off in Path of Building, so I left ${off === 1 ? 'it' : 'them'} out.`);
    if (given.length)
      notes.push(
        `${given.length === 1 ? 'This skill comes' : 'These skills come'} from an item or a passive and ${given.length === 1 ? 'is' : 'are'} not in your skill list: ${list([...new Set(given)].map((x) => String(x).slice(0, 60)))}.`,
      );
    return basic;
  }
  // A basic attack goes in when it works with the weapon the app sees. Called after the gear
  function basics(b, l, notes) {
    const out = [];
    for (const s of l.slice(0, 6)) {
      const was = R.check(b).out;
      b.skills.push(s);
      if (b.skills.length <= 40 && R.check(b).out.every((x) => was.includes(x) || !x.startsWith(s.n + ' needs'))) continue;
      b.skills.pop();
      out.push(s.sup.length ? `${s.n} with ${s.sup.join(' and ')}` : s.n);
    }
    if (out.length) notes.push(`I left out ${list(out)}. This app does not have ${out.length === 1 ? 'that attack' : 'those attacks'} for your weapon.`);
  }

  function gear(b, el, spec, notes) {
    const text = new Map(kids(el, 'Item').map((x) => [x.at.id, x.text]));
    const set = chosen(kids(el, 'ItemSet'), el?.at.activeItemSet) || el;
    const lost = [];
    const other = [];
    const cat = [];
    const worn = new Set();
    let uniq = 0;
    // One item can be in many places, so each is read once
    const read1 = new Map();
    const itemOf = (id) => {
      if (!read1.has(id)) read1.set(id, item(text.get(id)));
      return read1.get(id);
    };
    const used = new Set();
    const put = (slot, id) => {
      if (!text.has(id) || used.has(slot)) return;
      used.add(slot);
      worn.add(id);
      const x = itemOf(id);
      if (!x.it) return void lost.push(x.lost);
      const s = R.SLOTS.find((z) => z.id === slot);
      if (!s?.types.includes(x.type)) return void other.push(R.item(x.it).name);
      b.gear[slot] = structuredClone(x.it);
      if (x.it.k === 'u') uniq++;
      if (x.catalyst) cat.push(R.item(x.it).name);
    };
    const full = kids(set, 'Slot').filter((s) => s.at.itemId && s.at.itemId !== '0' && text.has(s.at.itemId));
    for (const s of full.slice(0, MOST.slots)) {
      const id = s.at.itemId;
      const slot = PLACE[s.at.name];
      if (slot) put(slot, id);
      else if (!/Jewel|Rune|Abyssal/.test(s.at.name || '')) {
        worn.add(id);
        const x = itemOf(id);
        other.push(x.it ? R.item(x.it).name : String(s.at.name || 'one more item').slice(0, 60));
      }
    }
    const own = new Set(b.tree);
    let j = 0;
    let shut = 0;
    const sockets = kids(kid(spec, 'Sockets'), 'Socket').filter((s) => text.has(s.at.itemId));
    for (const s of sockets.slice(0, MOST.sockets)) {
      worn.add(s.at.itemId);
      if (!own.has(+s.at.nodeId) || j >= 8) shut++;
      else put('jewel' + ++j, s.at.itemId);
    }
    const spare = [...text.keys()].filter((id) => !worn.has(id)).length;
    if (lost.length) notes.push(`I do not know ${lost.length === 1 ? 'this item' : 'these items'}: ${list(lost)}.`);
    if (other.length) notes.push(`This app has no place for ${list(other)}.`);
    if (shut) notes.push(`${many(shut, 'jewel')} ${shut === 1 ? 'has' : 'have'} no jewel socket here, so I left ${shut === 1 ? 'it' : 'them'} out.`);
    if (cat.length) notes.push(`The extra from a catalyst is not counted on ${list(cat)}.`);
    if (uniq) notes.push(`${uniq === 1 ? 'Your unique item counts' : 'Your unique items count'} at the average roll, not at the exact one.`);
    if (spare) notes.push(`${many(spare, 'item')} in the code ${spare === 1 ? 'is' : 'are'} not worn, so I left ${spare === 1 ? 'it' : 'them'} out.`);
  }

  // The numbers Path of Building saved. Where the app gets something else, its number is kept as a correction
  function compare(b, el, notes) {
    const say = new Map(kids(el, 'PlayerStat').map((x) => [x.at.stat, Math.round(+x.at.value)]));
    const T = R.totals(b);
    const diff = [];
    for (const [k, stat, name] of [
      ['s', 'Str', 'Strength'],
      ['d', 'Dex', 'Dexterity'],
      ['i', 'Int', 'Intelligence'],
      ['spirit', 'Spirit', 'Spirit'],
    ]) {
      const v = say.get(stat);
      if (!Number.isFinite(v) || v < 0 || v > 2000 || v === T.own[k]) continue;
      (b.fix ||= {})[k] = v - T.own[k];
      diff.push(`${name} ${v} (the app works out ${T.own[k]})`);
    }
    if (diff.length) notes.push(`I use Path of Building's number for ${diff.join(', ')}. You can change that under Details.`);
    const life = say.get('Life');
    const mine = R.totals(b).life;
    if (life > 0 && Math.abs(life - mine) > Math.max(5, life * 0.03))
      notes.push(`Path of Building says ${life.toLocaleString('en')} life and this app works out ${mine.toLocaleString('en')}.`);
  }

  // Everything together. Gives back a build and what the player should know about it
  function build(root) {
    const el = kid(root, 'Build');
    if (!el) fail(BROKEN);
    const notes = [];
    const cls = Object.keys(R.CLASSES).find((c) => c === el.at.className);
    if (!cls) fail(`This app does not know the class ${String(el.at.className || 'in this code').slice(0, 40)}.`);
    const sub = R.CLASSES[cls].find((s) => s === el.at.ascendClassName);
    const level = Math.min(100, Math.max(1, Math.round(+el.at.level) || 1));
    const b = {
      name: `${sub || cls} from Path of Building`,
      cls,
      sub: sub || '',
      level,
      quest: level >= 60,
      at: 0,
      skills: [],
      tree: [],
      opt: {},
      gear: {},
      done: [],
      bag: [],
      // Path of Building puts colours in notes as ^7 or ^xFF0000
      notes: (kid(root, 'Notes')?.text || '')
        .replace(/\^(x[\da-f]{6}|\d)/gi, '')
        .trim()
        .slice(0, 8000),
    };
    if (!sub && el.at.ascendClassName && el.at.ascendClassName !== 'None')
      notes.push(`I do not know the subclass ${el.at.ascendClassName.slice(0, 40)}. You can choose one under Details.`);
    const T = kid(root, 'Tree');
    const specs = kids(T, 'Spec');
    const spec = specs[(Math.round(+T?.at.activeSpec) || 1) - 1] || specs[0];
    const S = kid(root, 'Skills');
    const sets = kids(S, 'SkillSet');
    const I = kid(root, 'Items');
    if (specs.length > 1 || sets.length > 1 || kids(I, 'ItemSet').length > 1)
      notes.push('The code holds more than one version of the build. I used the one that was open in Path of Building.');
    story(b, root, spec, notes);
    tree(b, spec, notes);
    const basic = skills(b, chosen(sets, S?.at.activeSkillSet) || S, notes, el.at.mainSocketGroup);
    gear(b, I, spec, notes);
    basics(b, basic, notes);
    compare(b, el, notes);
    const T1 = R.totals(b);
    if (T1.pts > T1.ptsMax)
      notes.push(
        `The code uses ${T1.pts} passive points, and at level ${b.level} you have ${T1.ptsMax}. It may be planned ahead, or some story rewards are not ticked yet.`,
      );
    return { b, notes };
  }

  async function read(typed) {
    const t = typed.trim();
    let xml = t;
    if (!/^(<\?xml|<PathOfBuilding)/.test(t)) {
      if (/^https?:|^[\w-]+(\.[\w-]+)+\//i.test(t))
        fail('This app cannot open web links. Open the link yourself, copy the Path of Building code there, and paste that.');
      const code = t.replace(/\s/g, '');
      if (!/^[\w+/-]{20,}=*$/.test(code)) fail(BROKEN);
      xml = await unzip(code);
    } else if (t.length > TEXT_MAX) fail('That is too big to be a build.');
    if (/^(<\?xml[^>]*>\s*)?<PathOfBuilding>/.test(xml.trimStart())) fail('That build is for the first Path of Exile. This app is for Path of Exile 2 only.');
    const root = parse(xml).find((x) => x.tag === 'PathOfBuilding2');
    if (!root) fail(BROKEN);
    return build(root);
  }
  return { read, looks, item, PobError };
})();

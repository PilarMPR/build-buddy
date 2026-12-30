// Reads the text the game copies when you press Ctrl+C or Ctrl+Alt+C over an item. No page code in here.
// With Alt the text also says which stats are prefixes and which are suffixes, so nothing has to be asked.
import { Rules } from './rules.js';
import { Stats } from './stats.js';
import { Things } from './things.js';

export const Paste = (() => {
  const R = Rules;
  const G = R.G;
  // Any text can be pasted. A real item is far below these
  const MOST = { text: 20000, rows: 200, row: 400, lines: 30 };
  const norm = (t) =>
    String(t || '')
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const err = (t) => ({ err: t });
  const STATE = /^(Corrupted|Twice Corrupted|Mirrored|Sanctified|Unmodifiable|Split|Fractured Item|Synthesised Item|Unidentified.*|Note: .*)$/;
  const FINAL = { Mirrored: 'mirrored', Sanctified: 'sanctified', Unmodifiable: 'marked as unmodifiable' };
  const GEMS = { Skill: ['skill', 1, 20], Support: ['support', 1, 5], Spirit: ['spirit', 4, 20] };

  // "Foci" in the game is "Focus" here
  function typeOf(cls) {
    const t = { Foci: 'Focus', Staves: 'Staff', Quarterstaves: 'Quarterstaff', 'Life Flasks': 'Flask', 'Mana Flasks': 'Flask' }[cls] || cls;
    return [t, t.replace(/s$/, '')].find((x) => G.bases.some((b) => b.t === x)) || '';
  }
  // "173(170-179)% increased Physical Damage (desecrated)" is a roll of 173, with what it could have been and where it came from
  function plain(row) {
    const tags = [];
    let l = row.replace(/ — Unscalable Value$/, '');
    for (let m; (m = l.match(/ \((implicit|rune|enchant|crafted|fractured|desecrated|augmented)\)$/)); l = l.slice(0, m.index)) tags.push(m[1]);
    l = l.replace(/(\d)\((-?[\d.]+)-(-?[\d.]+)\)/g, '$1').replace(/\(\.\.\.\)/g, '');
    return { l: l.slice(0, 300), fixed: tags.some((t) => /implicit|rune|enchant/.test(t)) };
  }
  // Every "20-30" in a line of the item's own numbers. Large ones have a comma
  const pairs = (t) => [...String(t || '').matchAll(/([\d,.]+)-([\d,.]+)/g)].slice(0, 6).map((m) => [num(m[1]), num(m[2])]);
  const num = (t) => Math.max(0, parseFloat(String(t || '').replace(/,/g, '')) || 0);

  // The stats, in blocks: the lines of one stat belong together. p is 1 for a prefix, 0 for a suffix, and missing when the text does not say
  function blocks(sections, base, rarity) {
    const out = [];
    const own = new Set((base?.m || []).map((l) => Stats.shape(l).t));
    const headed = sections.some((s) => s.some((l) => /^\{ .* \}$/.test(l)));
    let done = false; // after the stats come a story and a manual, and those are not stats
    for (const s of sections) {
      const rows = s.filter((l) => !STATE.test(l));
      let block = null;
      const free = [];
      for (const row of rows) {
        const head = row.match(/^\{ (.*) \}$/)?.[1];
        if (head) {
          block = { fixed: /^(Implicit|Enchant|Rune|Augment)/.test(head), lines: [] };
          const side = head.match(/^(?:\w+ )?(Prefix|Suffix) /)?.[1];
          if (side && !block.fixed) block.p = side === 'Prefix' ? 1 : 0;
          out.push(block);
          continue;
        }
        const { l, fixed } = plain(row);
        if (fixed && !block?.fixed) out.push({ fixed: true, lines: [l] });
        else if (block) block.lines.push(l);
        else if (/^Grants Skill: /.test(l)) out.push({ fixed: true, lines: [l] });
        else free.push(l);
      }
      if (headed || done || !free.length) continue;
      // Lines without any mark. The item type's own ones come first
      if (free.every((l) => own.has(Stats.shape(l).t)) && !out.some((x) => x.own)) out.push({ fixed: true, own: true, lines: free });
      else if (rarity !== 'normal') {
        out.push(...free.map((l) => ({ fixed: false, lines: [l] })));
        done = true;
      }
    }
    return out;
  }

  // The text said which side each stat is on, and that wins over what the app works out
  function sided(it, list) {
    const at = (x, b) => b.at.map(([k, i]) => x[k][i]);
    const known = list.filter((b) => b.p != null && b.at.length);
    let r = Stats.read(it);
    for (let i = 0; i < 20; i++) {
      let next = null;
      for (const a of r.ask) {
        const b = known.find((z) => at(r.it, z).some((m) => m.p === 2 && m.x === a.x));
        const mine = b && at(r.it, b).map((m) => m.x);
        const o = b && a.opts.filter((z) => z.p === b.p && z.with.every((x) => mine.includes(x))).sort((x, y) => y.with.length - x.with.length)[0];
        if (o) {
          next = Stats.settle(r.it, a.x, o);
          break;
        }
      }
      if (!next) break;
      r = Stats.read(next);
    }
    const used = new Set();
    known.forEach((b, i) => {
      const l = at(r.it, b);
      const g = l.find((m) => m.p === b.p && !used.has(m.g))?.g || `game ${i} ${l[0].x}`.slice(0, 80);
      used.add(g);
      for (const m of l) Object.assign(m, { p: b.p, g });
    });
    return r.it;
  }

  function unique(name, base, list) {
    const all = G.uniques.filter((u) => norm(u.n) === norm(name) && G.base.has(`${u.t}|${u.b}`));
    const u = all.find((x) => x.b === base?.n) || all[0];
    if (!u) return err(`I do not know the unique item ${name} yet.`);
    // Some uniques come in versions. The one that shares most lines with the text is the right one
    const mine = new Set(list.flatMap((b) => b.lines).map((l) => Stats.shape(l).t));
    const score = (v) => u.m.filter((l) => Array.isArray(l) && l[1].includes(v + 1) && mine.has(Stats.shape(l[0]).t)).length;
    const v = (u.v || [0]).map((_, i) => i).reduce((a, i) => (score(i) > score(a) ? i : a), 0);
    return { k: 'item', it: { k: 'u', n: `${u.n}|${u.b}`, v, r: [] }, notes: ['Its numbers count at their average roll. Runes in it are not counted.'] };
  }

  function read(text) {
    const t = String(text || '');
    if (!t.trim()) return err('Copy an item in the game first, then paste it here.');
    if (t.length > MOST.text) return err('That is too long to be an item.');
    let rows = t
      .split('\n')
      .map((l) => l.trim().slice(0, MOST.row))
      .filter(Boolean);
    const from = rows.findIndex((l) => /^(Item Class|Rarity): /.test(l));
    if (from < 0)
      return err(
        /^-{8}$/m.test(t.replace(/\r/g, ''))
          ? 'I can only read items from the game in English. Change the language of the game, or type the item in.'
          : 'That is not an item from the game. Point at an item in the game, press Ctrl+Alt+C, and paste it here.',
      );
    rows = rows.slice(from, from + MOST.rows);
    // Only the first item, when there are more
    const second = rows.findIndex((l, i) => i > 1 && /^(Item Class|Rarity): /.test(l));
    if (second > 0) rows = rows.slice(0, second);
    const sections = [[]];
    for (const l of rows) /^-{8}$/.test(l) ? sections.push([]) : sections.at(-1).push(l);
    const head = sections[0];
    const cls = head.find((l) => l.startsWith('Item Class: '))?.slice(12) || '';
    const rarity = norm(head.find((l) => l.startsWith('Rarity: '))?.slice(8));
    const names = head.filter((l) => !/^(Item Class|Rarity): |^You cannot use this item/.test(l)).map((l) => l.slice(0, 90));
    if (!names.length || !rarity) return err('Part of the item is missing. Copy it again in the game.');
    const cut = names[0].match(/^Uncut (Skill|Support|Spirit) Gem/);
    if (cut) {
      const l = +(names[0].match(/\(Level (\d+)\)/)?.[1] || rows.join('\n').match(/^Level: (\d+)/m)?.[1] || 0);
      const [k, lo, hi] = GEMS[cut[1]];
      return l ? { k, l: Math.min(hi, Math.max(lo, l)) } : err('I cannot see the level of this gem. Copy it again in the game.');
    }
    const rune = G.runes.find((r) => norm(r.n) === norm(names[0]));
    if (rune) return { k: 'rune', n: rune.n };
    if (rarity === 'gem') return err(`${names[0]} is a finished gem. Add it to your skills on Plan to see what it does.`);
    const type = typeOf(cls);
    const find = type ? '' : cls === 'Waystones' ? 'Waystone' : names.map(Things.named).find(Boolean);
    if (find) return { k: 'find', n: find };
    if (!type || !['normal', 'magic', 'rare', 'unique'].includes(rarity)) return err(`${names[0]} is not something you wear, so I have no answer for it.`);
    const states = rows.filter((l) => STATE.test(l));
    if (states.some((l) => l.startsWith('Unidentified'))) return err('This item is not identified yet. Identify it, then copy it again.');

    const two = names.length > 1;
    const line = norm(names[two ? 1 : 0]).replace(/^superior /, '');
    const same = G.bases.filter((b) => b.t === type);
    // A magic item has its item type somewhere inside its name. The longest type that fits is the right one
    const base =
      same.find((b) => norm(b.n) === line) ||
      (!two && same.filter((b) => ` ${line} `.includes(` ${norm(b.n)} `)).sort((a, b) => b.n.length - a.n.length)[0]) ||
      null;
    const lvl = sections.findIndex((s) => s.some((l) => /^Item Level: /.test(l)));
    if (lvl < 0) return err('Part of the item is missing. Copy it again in the game.');
    const list = blocks(sections.slice(lvl + 1), base, rarity).filter((b) => b.lines.length);
    if (rarity === 'unique') return unique(names[0], base, list);

    const info = {};
    for (const l of sections.slice(1, lvl).flat()) {
      const m = l.match(/^([A-Z][\w ]{2,30}): (.+)$/);
      if (m) info[m[1]] = m[2];
    }
    const b0 = base || same[0];
    // Runes of the same kind share one line, so with runes in it the number of empty sockets is not certain
    const sockets = (info.Sockets || '').split(/\s+/).filter(Boolean).length;
    const filled = list.some((b) => b.fixed) || /\(rune\)$/m.test(t);
    const it = {
      k: 'r',
      n: `${b0.t}|${b0.n}`,
      t: names[0].replace(/^Superior /, '').slice(0, 60),
      m: [],
      h: [],
      r: [],
      q: ['normal', 'magic', 'rare'].indexOf(rarity),
    };
    const notes = [];
    if (base) it.b = 1;
    else notes.push(`I do not know the item type ${names[two ? 1 : 0]} yet, so some stats may need a check.`);
    it.i = Math.min(100, Math.max(1, Math.round(num(sections[lvl].find((l) => /^Item Level: /.test(l)).slice(12)))));
    if (b0.w || b0.a) it.y = Math.min(50, num((info.Quality || '').replace('+', '')));
    if (b0.k && !sockets) it.o = 0;
    else if (b0.k && !filled) it.o = 1;
    if (states.some((l) => /Corrupted$/.test(l))) it.c = 1;
    const final = states.find((l) => FINAL[l]);
    if (final) {
      it.c = 1;
      notes.push(`It is ${FINAL[final]}, so I treat it like a corrupted item: nothing can be added.`);
    }
    if (b0.w) {
      const [lo, hi] = pairs(info['Physical Damage'])[0] || [0, 0];
      const el = ['Elemental', 'Fire', 'Cold', 'Lightning', 'Chaos']
        .flatMap((k) => pairs(info[`${k} Damage`]))
        .reduce((a, z) => [a[0] + z[0], a[1] + z[1]], [0, 0]);
      const aps = num(info['Attacks per Second']);
      if (!aps || !(hi || el[1])) return err('The damage of this weapon is missing. Copy it again in the game.');
      it.w = [lo, hi, ...el, aps, num(info['Critical Hit Chance'])];
      it.d = ((lo + hi) / 2 + (el[0] + el[1]) / 2) * aps;
    } else if (b0.a) it.a = [info.Armour, info['Evasion Rating'] || info.Evasion, info['Energy Shield'], info['Block chance'] || info['Block Chance']].map(num);
    let n = 0;
    for (const b of list) {
      b.at = [];
      for (const l of b.lines) {
        if (++n > MOST.lines) break;
        const big = l.match(/^Allocates (.+)$/)?.[1];
        const node = big && [...G.node.values()].find((z) => z.t === 'big' && !z.a && norm(z.n) === norm(big));
        if (node) {
          it.an = node.i;
          continue;
        }
        // The armour or damage numbers already include these, so they are kept apart and never counted twice
        const k = Stats.local(l, b0) ? 'h' : 'm';
        if (it[k].length < 14) b.at.push([k, it[k].push(Stats.line(l, b.fixed)) - 1]);
      }
    }
    const done = sided(it, list);
    if (!done.h.length) delete done.h;
    return { k: 'item', it: done, notes };
  }
  return { read };
})();

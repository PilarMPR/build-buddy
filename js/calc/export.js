// Turns the whole build into a spreadsheet: a summary, life and defence, one sheet for each skill, gear and passives.
import { Rules } from '../engine/rules.js';
import { damageSheet, lifeSheet, skillNames, solve } from './sheets.js';
import { toExcel } from './formula.js';
import { STYLE as S, workbook } from './xlsx.js';

const FIRST = 3; // two lines of title come before the rows

function toRows(sheet, edits) {
  const v = solve(sheet, edits);
  const at = {};
  sheet.rows.forEach((r, i) => r.id && (at[r.id] = { n: i + FIRST + 1, wide: v[r.id].length }));
  const wide = sheet.heads.length;
  const rows = [
    [{ v: sheet.name, s: S.head }, ...sheet.heads.map((h) => ({ v: h, s: S.head })), { v: 'How it is worked out', s: S.head }],
    [{ v: 'Change the yellow cells. The others update by themselves.', s: S.note }],
    [],
    ...sheet.rows.map((r) => {
      if (r.h) return [{ v: r.h, s: S.head }];
      const label = r.t + (r.u ? `, ${r.u}` : '');
      const cells = v[r.id].map((x, c) => {
        if (r.in) return { v: x, s: S.input };
        const address = (name) => {
          const [id, col] = name.split('.');
          return 'BC'[Math.min(at[id].wide - 1, col ? col - 1 : c)] + at[id].n;
        };
        return { v: x, f: toExcel(r.f, address), s: r.id === sheet.main ? S.total : S.result };
      });
      while (cells.length < wide) cells.push(null);
      return [label, ...cells, r.how ? { v: r.how, s: S.note } : null];
    }),
  ];
  return { rows, main: `B${at[sheet.main].n}`, value: v[sheet.main][0], widths: [38, ...sheet.heads.map(() => 14), 70] };
}

export function buildWorkbook(b, edits = {}) {
  const names = new Set();
  const nameOf = (n) => {
    const base = n.replace(/[[\]:*?/\\']/g, '').slice(0, 27);
    let name = base;
    for (let i = 2; names.has(name.toLowerCase()); i++) name = `${base} ${i}`;
    names.add(name.toLowerCase());
    return name;
  };
  nameOf('Summary');
  nameOf('Gear');
  nameOf('Passives');
  const T = Rules.totals(b);
  const life = lifeSheet(b);
  const sheets = [];
  const add = (sheet, key) => {
    const name = nameOf(sheet.name);
    const r = toRows(sheet, edits[key]);
    sheets.push({ name, widths: r.widths, rows: r.rows });
    return { f: `'${name}'!${r.main}`, v: r.value, s: S.result };
  };
  const lifeRef = add(life, 'life');
  const keys = skillNames(b);
  const skills = b.skills.map((s, i) => {
    const sheet = damageSheet(b, i);
    return [s.n, s.l, s.sup.join(', '), sheet ? add(sheet, keys[i]) : null];
  });
  const head = (...l) => l.map((v) => ({ v, s: S.head }));
  const G = Rules.G;
  return workbook([
    {
      name: 'Summary',
      widths: [32, 14, 44, 20],
      rows: [
        head(b.name, `Level ${b.level}`, b.sub ? `${b.cls}, ${b.sub}` : b.cls, ''),
        [],
        ['Life', lifeRef],
        ['Mana', T.mana],
        ['Spirit used', T.used, `of ${T.spirit}`],
        ['Passive points used', T.pts, `of ${T.ptsMax}`],
        ['Fire, cold, lightning, chaos resistance', null, [T.f, T.c, T.l, T.h].join('%, ') + '%'],
        [],
        head('Skill', 'Gem level', 'Supports', 'Damage a second'),
        ...skills,
      ],
    },
    ...sheets,
    {
      name: 'Gear',
      widths: [28, 30, 20, 90],
      rows: [
        head('Slot', 'Item', 'Type', 'Stats'),
        ...Rules.SLOTS.filter((s) => b.gear[s.id]).map((s) => {
          const it = Rules.item(b.gear[s.id]);
          return [s.name, it.name, it.type, [...it.imp, ...it.lines].join('; ')];
        }),
      ],
    },
    {
      name: 'Passives',
      widths: [34, 110],
      rows: [
        head('Passive', 'What it gives'),
        ...b.tree.map((id) => {
          const t = Rules.nodeText(b, G.node.get(id));
          return [t.name, t.s.join('; ')];
        }),
      ],
    },
  ]);
}

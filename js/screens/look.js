// Look up: every gem, item, modifier, passive, monster and area in one search.
import { act, app } from '../core/app.js';
import { $, esc, num } from '../core/dom.js';
import { bagRoom, change } from '../core/change.js';
import { Rules } from '../engine/rules.js';
import { calculator, fight } from './calculator.js';

const G = Rules.G;
const one = (l) => (Array.isArray(l) ? l[0] : l);
const tiers = (m) => {
  const [a, z] = [m.t[0], m.t.at(-1)];
  return m.t.length > 1 ? `From “${a[1]}” (level ${a[0]}) to “${z[1]}” (level ${z[0]}), ${m.t.length} tiers` : `Level ${a[0]}`;
};
const fitsOn = (m) =>
  m.w
    .filter((w) => w[0] !== '-' && w !== 'default')
    .map((w) => w.replace(/_/g, ' '))
    .join(', ');
const NAMES = { EnergyShield: 'energy shield', BlockChance: 'block', Ward: 'runic ward', Armour: 'armour', Evasion: 'evasion' };
const RES = ['fire', 'cold', 'lightning', 'chaos'];
const st = { q: '', k: '', n: 40, lvl: 0 };
let index = null;
let had = '';
const stamp = () => `${!!app.X} ${app.B?.cls} ${app.B?.sub}`;

function creature(m, life, dmg) {
  const l = st.lvl - 1;
  const hit = dmg[l] * m.dmg;
  const res = m.r.map((v, i) => v && `${v}% ${RES[i]}`).filter(Boolean);
  return [
    `At level ${st.lvl}: ${Math.round(life[l] * m.life).toLocaleString('en')} life, hits for ${Math.floor(hit * (1 - m.sp))} to ${Math.floor(hit * (1 + m.sp))} every ${m.at} s`,
    `Resistances: ${res.join(', ') || 'none'}`,
    m.es && `${Math.round(m.es * 100)}% of its life is energy shield`,
  ]
    .filter(Boolean)
    .join('. ');
}
// Each kind gives [name, what it is, text, button]
const KINDS = {
  skill: [
    'Skills',
    () =>
      G.gems
        .filter((g) => !g.s)
        .map((g) => [g.n, [g.k, g.w && 'needs ' + g.w, g.lv && 'level ' + g.lv].filter(Boolean).join(', '), g.d, ['iskill', 'v', g.n, 'Add to build']]),
  ],
  support: ['Supports', () => G.gems.filter((g) => g.s).map((g) => [g.n, 'Support gem' + (g.t ? `, tier ${g.t}` : ''), g.d])],
  unique: [
    'Uniques',
    () =>
      G.uniques.map((u) => [
        u.n,
        `${u.b}${u.l ? `, level ${u.l}` : ''}`,
        u.m.map(one).join('. '),
        G.base.has(u.t + '|' + u.b) && ['lbag', 'v', u.n + '|' + u.b, 'Put in my bag'],
      ]),
  ],
  base: [
    'Item types',
    () =>
      G.bases.map((b) => [
        b.n,
        `${b.t}${b.rl ? `, level ${b.rl}` : ''}`,
        [
          b.w && `${b.w[0]} to ${b.w[1]} damage, ${b.w[3]} attacks a second, ${b.w[2]}% critical`,
          ...Object.entries(b.a || {}).map(([k, v]) => `${v} ${NAMES[k] || k}`),
          ...(b.m || []),
        ]
          .filter(Boolean)
          .join('. '),
      ]),
  ],
  passive: [
    'Passives',
    () =>
      [...G.node.values()]
        .filter((n) => (n.t === 'big' || n.t === 'key') && !n.u)
        .map((n) => [
          n.n,
          n.t === 'key' ? 'Keystone' : n.a ? `${n.a} passive` : 'Notable passive',
          (n.s || []).join('. '),
          app.B && Rules.visible(app.B, n) && ['ishow', 'n', n.i, 'Show on the tree'],
        ]),
  ],
  mod: ['Stats', () => G.mods.map((m) => [m.t.at(-1)[1], `${m.p ? 'Prefix' : 'Suffix'}${m.j ? ' on jewels' : ''}: ${fitsOn(m)}`, tiers(m)])],
  rune: ['Runes', () => G.runes.map((r) => [r.n, `On ${r.s}${r.l > 1 ? `, level ${r.l}` : ''}`, r.m.join('. ')])],
  monster: [
    'Monsters',
    (X) =>
      X.monsters.map((m) => [
        m.n,
        m.k,
        creature(m, X.table.life, X.table.dmg) + (m.w.length ? `. Found in ${m.w.join(', ')}` : ''),
        ['lfight', 'v', m.n, 'Fight it'],
      ]),
  ],
  minion: ['Minions', (X) => X.minions.map((m) => [m.n, 'Minion', creature(m, X.table.allyLife, X.table.allyDmg)])],
  area: [
    'Areas',
    (X) =>
      X.areas.map((a) => [
        a.n,
        a.map ? 'Map' : `Act ${a.a}, level ${a.l}`,
        [a.d, a.b.length && `Bosses: ${a.b.join(', ')}`, a.m.length && `Monsters: ${a.m.join(', ')}`].filter(Boolean).join('. '),
      ]),
  ],
  essence: ['Essences', (X) => X.essences.map((e) => [e.n, `Essence, level ${e.l}`, e.m.map(([w, l]) => `${w}: ${l}`).join('. ')])],
  emotion: ['Emotions', (X) => X.emotions.map((e) => [e.n, `Liquid emotion, level ${e.l}`, e.m.map(([w, l]) => `${w}: ${l}`).join('. ')])],
  corrupted: ['Corrupted', (X) => X.corrupted.map((m) => [m.t.at(-1)[1], `Corrupted stat: ${fitsOn(m)}`, tiers(m)])],
  flask: [
    'Flasks and charms',
    (X) =>
      [...X.flask.map((m) => [m, 'Flask']), ...X.charm.map((m) => [m, 'Charm'])].map(([m, t]) => [
        m.t.at(-1)[1],
        `${t} ${m.p ? 'prefix' : 'suffix'}`,
        tiers(m),
      ]),
  ],
};
const EXTRA = ['monster', 'minion', 'area', 'essence', 'emotion', 'corrupted', 'flask'];

function build() {
  index = [];
  had = stamp();
  for (const [k, [, make]] of Object.entries(KINDS)) {
    if (EXTRA.includes(k) && !app.X) continue;
    for (const [n, s, d, b] of make(app.X)) index.push({ k, n, s, d, b, low: `${n} ${s} ${d}`.toLowerCase() });
  }
}
function hits() {
  const w = st.q.toLowerCase().split(/\s+/).filter(Boolean);
  const l = index.filter((x) => (!st.k || x.k === st.k) && w.every((z) => x.low.includes(z)));
  if (w.length) {
    const q = st.q.toLowerCase().trim();
    const rank = (x) => (x.n.toLowerCase() === q ? 0 : x.n.toLowerCase().startsWith(q) ? 1 : x.n.toLowerCase().includes(q) ? 2 : 3);
    const r = new Map(l.map((x) => [x, rank(x)]));
    l.sort((a, b) => r.get(a) - r.get(b));
  }
  return l;
}
export function list() {
  if (!index || had !== stamp()) build();
  const l = hits();
  $('l-list').innerHTML =
    `<p class="lab">${l.length.toLocaleString('en')} ${l.length === 1 ? 'result' : 'results'}${app.X ? '' : app.xFail ? '. Monsters, areas and crafting did not load' : '. Loading monsters, areas and crafting'}</p>` +
    l
      .slice(0, st.n)
      .map(
        (x) =>
          `<div class="ir"><div><b>${esc(x.n)}</b><em>${esc(x.s)}</em><small>${esc(x.d)}</small></div>${x.b ? `<button data-act="${x.b[0]}" data-${x.b[1]}="${esc(x.b[2])}">${x.b[3]}</button>` : ''}</div>`,
      )
      .join('') +
    (l.length > st.n ? '<button data-act="lmore">Show more</button>' : l.length ? '' : '<p class="sub">Nothing matches. Try fewer words.</p>');
}
export function look() {
  st.lvl ||= app.B.level;
  if (!index || had !== stamp()) build();
  $('v-look').innerHTML =
    `<div class="op"><div class="l-top"><input type="search" id="l-q" placeholder="Gem, item, stat, monster, area" aria-label="Look up" autocomplete="off" value="${esc(st.q)}">
<div class="chips" role="group" aria-label="Kind">${[['', ['Everything']], ...Object.entries(KINDS)].map(([k, [t]]) => `<button class="chip" data-act="lkind" data-k="${k}" aria-pressed="${k === st.k}">${t}</button>`).join('')}</div>
${st.k === 'monster' || st.k === 'minion' ? `<label class="lab">Level<input type="number" id="l-lvl" min="1" max="100" inputmode="numeric" value="${st.lvl}"></label>` : ''}</div><div id="l-list"></div></div>`;
  list();
  let t = 0;
  $('l-q').oninput = (e) => {
    clearTimeout(t);
    t = setTimeout(() => {
      st.q = e.target.value;
      st.n = 40;
      list();
    }, 120);
  };
  if ($('l-lvl'))
    $('l-lvl').onchange = (e) => {
      st.lvl = num(e.target.value, 1, 100, st.lvl);
      build();
      list();
    };
}
Object.assign(act, {
  lkind(d) {
    st.k = d.k;
    st.n = 40;
    const x = document.querySelector('.chips').scrollLeft;
    look();
    document.querySelector('.chips').scrollLeft = x;
    document.querySelector(`.chips [data-k="${d.k}"]`).focus({ preventScroll: true });
  },
  lmore() {
    st.n += 60;
    list();
  },
  lbag: (d) => bagRoom() && change(() => app.B.bag.push({ k: 'item', it: { k: 'u', n: d.v, v: 0, r: [] } }), 'It is in your bag'),
  lfight(d) {
    location.hash = 'calc';
    setTimeout(() => {
      calculator();
      fight(d.v, st.lvl);
    }, 30);
  },
});

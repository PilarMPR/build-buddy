// Overview tab: the whole build on one page, and what people see first when they open a shared link. Nothing is changed here.
import { act, app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { Dmg } from '../engine/damage-engine.js';
import { Guard } from '../engine/defence-engine.js';
import { Rules } from '../engine/rules.js';
import { Damage } from './damage-view.js';
import { card } from './finds.js';
import { n1 } from './gear.js';
import { Tree } from './tree-map.js';

const G = Rules.G;
const R = Rules;
const f = (x) => (x === Infinity ? 'Any' : n1(x).toLocaleString('en'));
const TYPES = [
  ['Physical', 'Phys.'],
  ['Fire', 'Fire', 'f'],
  ['Cold', 'Cold', 'c'],
  ['Lightning', 'Light.', 'l'],
  ['Chaos', 'Chaos', 'h'],
];
let st = { id: null, set: 1, open: '' }; // the weapon set and the item that are shown

const num = (name, v, { small = '', low = false, big = false } = {}) =>
  `<div class="${big ? 'big' : ''}${low ? ' low' : ''}"><dt>${name}</dt><dd>${v}${small ? `<small>${small}</small>` : ''}</dd></div>`;

function damage(b, m) {
  if (!b.skills.length) return '<p class="sub">Add your main skill, and its damage appears here.</p><button class="go" data-pick="skill">Add a skill</button>';
  if (!Dmg.ready()) return `<p class="sub">${app.dFail ? 'The damage numbers did not load.' : 'Loading the damage numbers.'}</p>`;
  const r = m >= 0 ? Dmg.calc(b, m, 0, { quiet: 1 }) : null;
  if (!r || r.bad) return '<p class="sub">I cannot work out damage for these skills yet. Some need a weapon first.</p>';
  return `<dl class="on">${num(`${esc(b.skills[m].n)}, damage per second`, f(r.dps), { big: true })}${num('Average hit', f(r.avg))}${num('Hits a second', f(r.sp))}${num('Chance to hit', f(r.hc) + '%')}${num('Critical hits', f(r.cc) + '%')}</dl>`;
}
function alive(b, T) {
  const d = Guard.ready() ? Guard.calc(b) : null;
  const some = (name, v) => (v ? num(name, f(v)) : '');
  const want = b.level >= 65 ? 75 : 0;
  const head = TYPES.map(
    ([t, short]) => `<th scope="col">${t === short ? t : `<span class="vh">${t}</span><span aria-hidden="true">${short}</span>`}</th>`,
  ).join('');
  const res = TYPES.map(([, , k]) => (k ? `<td${k !== 'h' && T[k] < want ? ' class="low"' : ''}>${T[k]}%</td>` : '<td>–</td>')).join('');
  return `<dl class="on">${num('Life', f(T.life))}${d ? some('Energy shield', d.es) + some('Runic Ward', d.ward) : ''}${num('Mana', f(T.mana))}${
    d ? some('Armour', d.armour) + some('Evasion', d.evasion) + (d.block ? num('Block', f(d.block) + '%') : '') + num('Life back a second', f(d.netRegen)) : ''
  }</dl><table class="ot"><thead><tr><td></td>${head}</tr></thead><tbody><tr><th scope="row">Resistance</th>${res}</tr>${
    d ? `<tr><th scope="row">Biggest hit</th>${TYPES.map(([t]) => `<td>${f(d.max[t])}</td>`).join('')}</tr>` : ''
  }</tbody></table>`;
}
function character(T, P) {
  const attr = (k, name) => num(name, T[k], { small: P.need[k][0] ? `needs ${P.need[k][0]}` : '', low: P.need[k][0] > T[k] });
  return `<dl class="on">${attr('s', 'Strength')}${attr('d', 'Dexterity')}${attr('i', 'Intelligence')}${num('Spirit in use', T.used, { small: `of ${T.spirit}`, low: T.used > T.spirit })}${num(
    'Passive points',
    T.pts,
    { small: `of ${T.ptsMax}`, low: T.pts > T.ptsMax },
  )}${T.sub ? num('Subclass points', T.sub, { small: 'of 8', low: T.sub > 8 }) : ''}</dl>`;
}
function skills(b, m) {
  if (!b.skills.length) return '<p class="sub">No skills yet.</p>';
  const l = b.skills.map((s, i) => ({ s, main: i === m, r: Dmg.ready() ? Dmg.calc(b, i, 0, { quiet: 1 }) : null }));
  return `<ul class="os">${l
    .sort((p, q) => q.main - p.main)
    .map(
      ({ s, main, r }) =>
        `<li${main ? ' class="main"' : ''}><b>${esc(s.n)}</b>${main ? ' <span class="tagb">Main skill</span>' : ''}<small>Level ${s.l}${s.w ? `, weapon set ${s.w}` : ''}${
          r && !r.bad && r.dps ? `, ${f(r.dps)} damage per second` : ''
        }</small>${s.sup.length ? esc(s.sup.join(', ')) : '<small>No supports yet</small>'}</li>`,
    )
    .join('')}</ul>`;
}
function cell(b, id) {
  const slot = R.SLOTS.find((x) => x.id === id);
  const x = R.item(b.gear[id]);
  const name = /^w\dm$/.test(id) ? 'Weapon' : /^w\do$/.test(id) ? 'Other hand' : slot.name;
  if (!x) {
    const main = /^w\do$/.test(id) && R.item(b.gear[id.slice(0, 2) + 'm'])?.type;
    const full = main && R.TWO.includes(main) && main !== 'Bow' && !R.has(b, "Giant's Blood");
    return `<div class="oi"><small>${esc(name)}</small>${full ? 'Weapon needs both hands' : 'Empty'}</div>`;
  }
  const q = b.gear[id].k === 'u' ? 3 : b.gear[id].q || 0;
  return `<button class="oi q${q}" data-act="oitem" data-v="${id}" aria-expanded="${st.open === id}"><small>${esc(name)}</small><b>${esc(x.name)}</b></button>`;
}
const unique = (x) =>
  `<article class="slot card1"><p class="lab">Unique ${esc(x.type.toLowerCase())}</p><h3>${esc(x.name)}</h3><ul>${[...x.imp, ...x.lines].map((l) => `<li><span>${esc(R.mid(l))}</span></li>`).join('')}</ul></article>`;
// Gear sits where it sits in the game
function gear(b) {
  const w = `w${st.set}`;
  const main = [w + 'm', 'helmet', w + 'o', 'gloves', 'body', 'boots', 'ring1', 'amulet', 'ring2', 'flask1', 'belt', 'flask2'];
  const more = R.SLOTS.map((s) => s.id).filter((id) => /^(charm|jewel)/.test(id) && b.gear[id]);
  const it = b.gear[st.open];
  return `<div class="og2">${[...main, ...more].map((id) => cell(b, id)).join('')}</div>${
    it
      ? `<div class="od" aria-live="polite">${it.k === 'u' ? unique(R.item(it)) : card(it)}</div>`
      : Object.keys(b.gear).length
        ? '<p class="sub">Tap an item to see its stats.</p>'
        : '<div class="row"><a class="btn" href="#gear">Fill in your gear</a></div>'
  }`;
}

export const drawTree = () => $('o-tree') && Tree.snapshot($('o-tree'), app.B);
export function overview() {
  const { B: b, T, P } = app;
  if (st.id !== app.S.cur) st = { id: app.S.cur, set: 1, open: '' };
  if (st.open && !b.gear[st.open]) st.open = '';
  const sets = [1, 2, 3].filter((k) => k === 1 || b.gear[`w${k}m`] || b.gear[`w${k}o`]);
  if (!sets.includes(st.set)) st.set = 1;
  const m = Dmg.ready() && b.skills.length ? Damage.main(b) : -1;
  const big = b.tree
    .map((id) => G.node.get(id))
    .filter((n) => n.t === 'big' || n.t === 'key')
    .map((n) => R.nodeText(b, n).name);
  $('v-overview').innerHTML =
    `<div class="oh"><div><h1>${esc(b.name)}</h1><p class="sub">Level ${b.level} ${esc(b.sub ? `${b.sub}, ${b.cls}` : b.cls)}</p></div><div class="row"><button class="go" data-act="bcode" data-id="${esc(app.S.cur)}">Share</button><a class="btn" href="#plan">Change this build</a></div></div>
<div class="og o3"><section class="op"><h2>Damage</h2>${damage(b, m)}</section><section class="op"><h2>Staying alive</h2>${alive(b, T)}</section><section class="op"><h2>Character</h2>${character(T, P)}</section></div>
<div class="og o2"><section class="op"><h2>Skills</h2>${skills(b, m)}</section><section class="op"><div class="oa"><h2>Gear</h2>${
      sets.length > 1
        ? `<div class="segs" role="group" aria-label="Weapon set">${sets.map((k) => `<button data-act="oset" data-v="${k}" aria-pressed="${st.set === k}">Set ${k}</button>`).join('')}</div>`
        : ''
    }</div>${gear(b)}</section></div>
<section class="op"><div class="oa"><h2>Passives</h2><a class="btn" href="#tree">Open the tree</a></div><canvas class="oc" id="o-tree" role="img" aria-label="Your part of the passive tree"></canvas>${
      big.length ? `<ul class="ow">${big.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''
    }</section>${b.notes ? `<section class="op"><h2>Notes</h2><p class="onote">${esc(b.notes)}</p></section>` : ''}`;
  drawTree();
}

Object.assign(act, {
  oitem(d) {
    st.open = st.open === d.v ? '' : d.v;
    overview();
  },
  oset(d) {
    Object.assign(st, { set: +d.v, open: '' });
    overview();
  },
});

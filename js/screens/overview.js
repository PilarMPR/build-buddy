// Overview tab: the whole build on one page, and what people see first when they open a shared link. Nothing is changed here.
import { act, app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { Dmg } from '../engine/damage-engine.js';
import { Guard } from '../engine/defence-engine.js';
import { Mana } from '../engine/mana.js';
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
// A small shield in front of each heading, with its own sign on it
const FIELD = 'M3 2h18v9c0 6-4 9.5-9 11.5C7 20.5 3 17 3 11z';
const ARMS = {
  Damage: 'M12 5v11M9 14h6M12 16v2.5',
  'Staying alive': 'M8 17V7h2v2h1V7h2v2h1V7h2v10zM11 17v-3h2v3',
  Character: 'M7.5 15.5V8l2.5 3 2-4 2 4 2.5-3v7.5z',
  Skills: 'M12 5.5c1 3 4 4 4 7.5a4 4 0 0 1-8 0c0-2 1.5-2.5 1.5-4.5 1 .5 1.5 1 2 2 .5-1.5.5-3 .5-5z',
  Gear: 'M8 17v-6a4 4 0 0 1 8 0v6h-2.5v-4h-3v4zM8 11h8M12 7v4',
  Passives: 'M12 18.5V10M12 14l-3-2.5M12 13l3-2.5M9 12a3.5 3.5 0 1 1 6 0',
  Resistances: 'M12 4.5c3 4 4.500 5.5 4.500 8.500a4.500 4.500 0 0 1-9 0c0-3 1.500-4.500 4.500-8.500z',
  Notes: 'M8 18l2-3.5M10 14.5c-1-4 2-7.5 6.5-8 0 4.5-2 8-6.5 8zM10 14.5l4-5',
};
export const h2 = (t) => `<h2><svg class="arms" viewBox="0 0 24 24" aria-hidden="true"><path class="field" d="${FIELD}"/><path d="${ARMS[t]}"/></svg>${t}</h2>`;
const CREST = `<svg class="crest" viewBox="-4 0 32 26" aria-hidden="true"><path class="blade" d="M-2 1l26 22M26 1L0 23M20.5 23.5l5-5M3.5 23.5l-5-5"/><path class="field" d="${FIELD}"/><path d="M12 5c1.5 2 1.5 3.5 0 6-1.5-2.5-1.5-4 0-6zM11.5 11.5C10 8 6.5 8 7 11c.3 1.5 2 1.5 2.200.3M12.5 11.5C14 8 17.5 8 17 11c-.3 1.5-2 1.5-2.200.3M9 13h6M12 13v4.5M12 13.5c-.5 1.5-1.5 2.5-2.5 3M12 13.5c.5 1.5 1.5 2.5 2.5 3"/></svg>`;
let st = { id: null, set: 1, open: '' }; // the weapon set and the item that are shown

const num = (name, v, { small = '', low = false, big = false } = {}) =>
  `<div class="${big ? 'big' : ''}${low ? ' low' : ''}"><dt>${name}</dt><dd>${v}${small ? `<small>${small}</small>` : ''}</dd></div>`;

function damage(b, m) {
  if (!b.skills.length) return '<p class="sub">Add your main skill, and its damage appears here.</p><button class="go" data-pick="skill">Add a skill</button>';
  if (!Dmg.ready()) return `<p class="sub">${app.dFail ? 'The damage numbers did not load.' : 'Loading the damage numbers.'}</p>`;
  const r = m >= 0 ? Dmg.calc(b, m, 0, { quiet: 1 }) : null;
  if (!r || r.bad) return '<p class="sub">I cannot work out damage for these skills yet. Some need a weapon first.</p>';
  return `<dl class="on">${num(`${esc(b.skills[m].n)}, damage per second`, f(r.dps), { big: true })}${r.over.length ? num('Of that, over time', f(r.dps - r.hitDps)) : ''}${
    r.hits ? num('Average hit', f(r.avg)) + num('Hits a second', f(r.sp)) + num('Chance to hit', f(r.hc) + '%') + num('Critical hits', f(r.cc) + '%') : ''
  }</dl>${fuel(Mana.ready() ? Mana.calc(b, m, r) : null)}`;
}
const fuel = (x) => (Mana.say(x) ? `<p class="ofuel${Mana.soon(x) ? ' low' : ''}">${esc(Mana.say(x))}</p>` : '');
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
  const l = b.skills.map((s, i) => {
    const r = Dmg.ready() ? Dmg.calc(b, i, 0, { quiet: 1 }) : null;
    return { s, main: i === m, r, cost: Mana.ready() ? Mana.calc(b, i, r) : null };
  });
  return `<ul class="os">${l
    .sort((p, q) => q.main - p.main)
    .map(
      ({ s, main, r, cost }) =>
        `<li${main ? ' class="main"' : ''}><b>${esc(s.n)}</b>${main ? ' <span class="tagb">Main skill</span>' : ''}<small>Level ${s.l}${s.w ? `, weapon set ${s.w}` : ''}${
          r && !r.bad && r.dps ? `, ${f(r.dps)} damage per second` : ''
        }${cost ? `<br>${esc(Mana.price(cost))}` : ''}</small>${s.sup.length ? esc(s.sup.join(', ')) : '<small>No supports yet</small>'}</li>`,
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
// Gear sits where it sits in the game
function gear(b) {
  const w = `w${st.set}`;
  const main = [w + 'm', 'helmet', w + 'o', 'gloves', 'body', 'boots', 'ring1', 'amulet', 'ring2', 'flask1', 'belt', 'flask2'];
  const more = R.SLOTS.map((s) => s.id).filter((id) => /^(charm|jewel)/.test(id) && b.gear[id]);
  const it = b.gear[st.open];
  return `<div class="og2">${[...main, ...more].map((id) => cell(b, id)).join('')}</div>${
    it
      ? `<div class="od" aria-live="polite">${card(it)}</div>`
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
    `<div class="oh"><div>${CREST}<h1>${esc(b.name)}</h1><p class="sub">Level ${b.level} ${esc(b.sub ? `${b.sub}, ${b.cls}` : b.cls)}</p></div><div class="row"><button class="go" data-act="bcode" data-id="${esc(app.S.cur)}">Share</button><a class="btn" href="#plan">Change this build</a></div></div>
<div class="og o3"><section class="op">${h2('Damage')}${damage(b, m)}</section><section class="op">${h2('Staying alive')}${alive(b, T)}</section><section class="op">${h2('Character')}${character(T, P)}</section></div>
<div class="og o2"><section class="op">${h2('Skills')}${skills(b, m)}</section><section class="op"><div class="oa">${h2('Gear')}${
      sets.length > 1
        ? `<div class="segs" role="group" aria-label="Weapon set">${sets.map((k) => `<button data-act="oset" data-v="${k}" aria-pressed="${st.set === k}">Set ${k}</button>`).join('')}</div>`
        : ''
    }</div>${gear(b)}</section></div>
<section class="op"><div class="oa">${h2('Passives')}<a class="btn" href="#tree">Open the tree</a></div><canvas class="oc" id="o-tree" role="img" aria-label="Your part of the passive tree"></canvas>${
      big.length ? `<ul class="ow">${big.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''
    }</section>${b.notes ? `<section class="op">${h2('Notes')}<p class="onote">${esc(b.notes)}</p></section>` : ''}`;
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

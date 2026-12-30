// Loot tab: what you just got, your bag, and what to look for.
import { app } from '../core/app.js';
import { $, esc, panels } from '../core/dom.js';
import { Loot } from '../engine/loot.js';
import { ans, askSide, firstOf, label, none, panel } from './finds.js';
import { later } from './later.js';
import { photoBox } from './photo.js';
import { icon } from '../ui/icons.js';
import { view } from '../ui/shell.js';

const FINDS = [
  ['paste', 'Paste an item'],
  ['item', 'Weapon or armour'],
  ['photo', 'Read a photo'],
  ['uni', 'Unique item'],
  ['rune', 'Rune'],
  ['skill', 'Skill gem'],
  ['support', 'Support gem'],
  ['spirit', 'Spirit gem'],
];

const row = (x) =>
  `<div class="ir${x.slot ? '' : ' one'}"><div><b>${esc(x.t)}</b><small>${esc(x.d)}</small></div>${x.slot ? `<button data-act="igear" data-s="${x.slot}" data-q="${esc(x.q || '')}">Choose</button>` : ''}</div>`;
const part = (t, l) => (l.length ? `<div class="ib"><h3>${t}</h3>${l.map(row).join('')}</div>` : '');

const bag = (l) =>
  l.length
    ? `<div class="bag">${l
        .map(
          (x, i) =>
            `<div><div class="bh"><h3>${esc(label(x))}</h3><button class="un" data-act="unbag" data-i="${i}" aria-label="Remove ${esc(label(x))}">×</button></div>${later(
              JSON.stringify(x),
              () => firstOf(x),
              (best) => ans(best, i) || none(x.k),
            )}${x.k === 'item' ? askSide(x.it, i) : ''}</div>`,
        )
        .join('')}</div>`
    : '<p class="sub">Keep things you do not use yet here. The best place for each one updates as your build changes.</p>';

export function loot() {
  if (view() !== 'loot') return;
  const { B, found, shot } = app;
  const l = Loot.look(B, app.X);
  $('v-loot').innerHTML = panels(`<h1>What did you just get?</h1><p class="sub">Pick it, and see its best use in your build.</p>
<div class="gets">${FINDS.map(
    ([k, t]) =>
      `<button data-act="${k === 'photo' ? 'photo' : 'got'}" data-k="${k}" aria-pressed="${k === 'photo' ? !!shot : (found?.pasted ? 'paste' : found?.k) === k}">${icon(k)}<span>${t}</span></button>`,
  ).join('')}</div>
${photoBox()}${panel()}
<h2>My bag</h2>${bag(B.bag)}
<h2>What to look for</h2><p class="sub">For ${esc(B.name)} at level ${B.level}. This changes as your build does.</p>
<div class="ig">${part('Pick up', l.gear)}<div>${part('Pick up for crafting', l.orbs)}${part('You can leave', l.leave).replace('class="ib"', 'class="ib gap"')}</div></div>`);
}

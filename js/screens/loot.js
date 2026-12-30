// Loot tab: what you just got, your bag, and what to look for.
import { app } from '../core/app.js';
import { $, esc, panels } from '../core/dom.js';
import { Loot } from '../engine/loot.js';
import { Match } from '../engine/match.js';
import { Things } from '../engine/things.js';
import { ans, askSide, firstOf, label, none, panel, wishes } from './finds.js';
import { later } from './later.js';
import { photoBox } from './photo.js';
import { useId, useSteps } from './uses.js';
import { icon } from '../ui/icons.js';
import { view } from '../ui/shell.js';

const FINDS = [
  [
    'An item',
    [
      ['paste', 'Paste it from the game'],
      ['item', 'Type it in'],
      ['photo', 'Read a photo'],
      ['uni', 'Unique item'],
    ],
  ],
  [
    'A gem or a rune',
    [
      ['skill', 'Skill gem'],
      ['support', 'Support gem'],
      ['spirit', 'Spirit gem'],
      ['rune', 'Rune'],
    ],
  ],
  ['An orb or something else', Object.entries(Things.GROUPS)],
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
              x.k === 'find' ? useId(x.n) : JSON.stringify(x),
              x.k === 'find' ? useSteps(x.n) : () => firstOf(x),
              (best) => ans(best.slice(0, 1), i) || none(x.k),
            )}${x.k === 'item' ? `${askSide(x.it, i)}<div class="row"><button data-act="bagsee" data-i="${i}" aria-label="What ${esc(label(x))} goes with">What it goes with</button></div>` : x.k === 'find' ? `<div class="row"><button data-act="bagsee" data-i="${i}" aria-label="See every place for ${esc(label(x))}">See every place</button></div>` : ''}</div>`,
        )
        .join('')}</div>`
    : '<p class="sub">Keep things you do not use yet here. The best place for each one updates as your build changes.</p>';

// Every place in the gear, with the stats that would help most there
function hopes() {
  const draw = (l) =>
    `<div class="hopes">${l
      .map(
        (p) =>
          `<div class="ir hope"><div><b>${esc(p.name)}</b><em>${p.worn ? '' : 'empty'}</em>${p.worn ? `<small>Now ${esc(p.worn)}${p.e ? `: ${esc(p.e)}` : ''}</small>` : ''}${later(
            'place ' + p.id,
            () => Match.placeSteps(app.B, p.id),
            (r) => (r.l.length ? wishes(r.l) : '<p class="sub">Any better plain one helps.</p>'),
            'Working it out.',
            '',
          )}</div><button data-act="igear" data-s="${p.id}" aria-label="Choose ${esc(p.name)}">Choose</button></div>`,
      )
      .join('')}</div>`;
  return later('places', () => Match.placesSteps(app.B), draw);
}

export function loot() {
  if (view() !== 'loot') return;
  const { B, found, shot } = app;
  const l = Loot.look(B, app.X);
  const open = found?.bag != null ? '' : found?.from || (found?.pasted ? 'paste' : found?.k);
  const group = found?.k === 'find' && found.bag == null ? Things.get(found.n, app.X)?.k : '';
  const body = panel();
  $('v-loot').innerHTML =
    panels(`<h1>What did you just get?</h1><p class="sub">Show it to me, and I say what to do with it, what it goes with in your build and what to look for next.</p>
${FINDS.map(
  ([h, l]) =>
    `<h3 class="gt">${h}</h3><div class="gets">${l
      .map(
        ([k, t]) =>
          `<button data-act="${k === 'photo' ? 'photo' : 'got'}" ${Things.GROUPS[k] ? `data-k="find" data-g="${k}"` : `data-k="${k}"`} aria-pressed="${k === 'photo' ? !!shot : Things.GROUPS[k] ? group === k : open === k}">${icon(k)}<span>${t}</span></button>`,
      )
      .join('')}</div>`,
).join('')}
${photoBox()}${body}
<h2>My bag</h2>${bag(B.bag)}
<h2>What to look for</h2><p class="sub">For ${esc(B.name)} at level ${B.level}. Empty places come first, then your weakest items. This changes as your build does.</p>${hopes()}
<h2>Good to know when things drop</h2>
<div class="ig">${part(
      'First',
      l.gear.filter((x) => !x.slot || x.slot === 'w1m'),
    )}<div>${part('Pick up for crafting', l.orbs)}${part('You can leave', l.leave).replace('class="ib"', 'class="ib gap"')}</div></div>`);
}

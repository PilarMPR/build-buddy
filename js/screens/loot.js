// Buddy tab: what to do with an item you found, and what to look for.
import { app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { Loot } from '../engine/loot.js';
import { panel } from './finds.js';
import { photoBox } from './photo.js';
import { now } from './buddy.js';
import { view } from '../ui/shell.js';

const row = (x) =>
  `<div class="ir${x.slot ? '' : ' one'}"><div><b>${esc(x.t)}</b><small>${esc(x.d)}</small></div>${x.slot ? `<button data-act="igear" data-s="${x.slot}" data-q="${esc(x.q || '')}">Choose</button>` : ''}</div>`;
const part = (t, l) => (l.length ? `<div class="ib"><h3>${t}</h3>${l.map(row).join('')}</div>` : '');

export function loot() {
  if (view() !== 'loot') return;
  const l = Loot.look(app.B, app.X);
  $('v-loot').innerHTML =
    `<div class="ttl"><h1>Loot</h1><div class="mv"><button class="go" data-act="photo">Read a photo</button><button data-act="got" data-k="item">Type it in</button></div></div>
${photoBox()}${app.found?.k === 'item' ? panel() : ''}${app.shot || app.found ? '' : '<p class="sub">Found a weapon, armour or jewellery? Show it here, and get one answer: wear it, keep it, craft on it, or let it go.</p>'}
<h2>What to look for</h2><p class="sub">For ${esc(app.B.name)} at level ${app.B.level}. This changes as your build does.</p>
<div class="ig">${part('Pick up', l.gear)}<div>${part('Pick up for crafting', l.orbs)}${part('You can leave', l.leave).replace('class="ib"', 'class="ib gap"')}</div></div>`;
}
// Items and photos are read on Loot, gems on Buddy. This draws the one that is open
export const finds = () => (view() === 'loot' ? loot() : now());

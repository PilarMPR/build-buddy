// "What do I do with this?" on Loot: one orb, essence, omen or other find, and the best places for it.
import { act, app } from '../core/app.js';
import { change } from '../core/change.js';
import { $, esc } from '../core/dom.js';
import { Rules } from '../engine/rules.js';
import { Things } from '../engine/things.js';
import { Uses } from '../engine/uses.js';
import { later } from './later.js';

// Some answers also look in the bag, and essences wait for the game data
export const useId = (n) => `use ${n} ${!!app.X} ${JSON.stringify(app.B.bag)}`;
export const useSteps = (n) => () => Uses.steps(app.B, n, app.X);

const SOCKETS = [
  [0, 'No'],
  [1, 'Yes, an empty one'],
  [2, 'The game lets me add no more'],
];
const question = (q) =>
  `<div class="ir one"><div><b>Does your ${esc(q.name)} have an empty socket?</b><small>I do not know this yet. I remember your answer.</small><div class="lvls">${SOCKETS.map(([o, t]) => `<button data-act="sock" data-s="${q.s}" data-o="${o}" aria-pressed="${q.o === o}">${t}</button>`).join('')}</div></div></div>`;

// draw makes the rows of the answer. "end" is the row of buttons under it
export function useHTML(f, draw, end) {
  const x = Things.get(f.n, app.X);
  if (!x)
    return `<div class="found" id="found"><h3>${esc(f.n)}</h3><p class="sub">${app.X || app.xFail ? 'I do not know this one yet.' : 'Loading the game data.'}</p><div class="row">${end}</div></div>`;
  const wait = '<p class="sub">Working it out.</p>';
  const body = (ask, rows) => `<div class="about"><div>${card(x)}${ask}</div><div id="ans" role="status">${rows}</div></div>`;
  return `<div class="found" id="found"><h3 class="vh">What to do with it</h3>${later(
    useId(f.n),
    useSteps(f.n),
    (l) =>
      body(l.ask ? question(l.ask) : '', l.ask && l.ask.o == null ? '<p class="sub">Answer the question, and I say where it helps you most.</p>' : draw(l)),
    body('', wait),
    body('', '<p class="sub">I could not work this one out.</p>'),
  )}<div class="row">${end}</div></div>`;
}
const card = (x) =>
  `<article class="slot card1"><p class="lab">${Things.GROUPS[x.k]}</p><h3>${esc(x.n)}</h3><p class="does"><b>What it does.</b> ${esc(x.w)}</p><p class="does${x.danger ? ' err' : ''}"><b>${x.danger ? 'Careful.' : 'What can go wrong.'}</b> ${esc(x.r)}</p></article>`;

Object.assign(act, {
  sock: (d) => {
    const it = app.B.gear[d.s];
    if (!it) return;
    change(() => (it.o = +d.o), `Saved for your ${Rules.item(it).name}`);
    $('ans')?.scrollIntoView({ block: 'nearest' });
  },
});

// Tap to explain: any game word on the page opens a short, plain explanation.
import { app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { Buddy } from '../engine/answers.js';
import { Ideas } from '../engine/ideas.js';
import { Rules } from '../engine/rules.js';
import { Words } from '../engine/words.js';

const R = Rules;
let wStack = [],
  wBusy = false,
  wT = 0;
export const wObs = new MutationObserver(() => {
  if (!wBusy) {
    wBusy = true;
    clearTimeout(wT);
    wT = setTimeout(markAll, 40);
  }
});
export function markAll() {
  wObs.disconnect();
  if (!$('edit').hidden) Words.mark($('edit'));
  wBusy = false;
  wObs.observe($('edit'), { childList: true, subtree: true });
}
export function word(id, back) {
  const e = Words.get(id);
  if (!e) return;
  if (!back && wStack.at(-1) !== id) wStack.push(id);
  const g = e.g,
    mine = app.B ? Buddy.yours(id, app.B) : '',
    gp = g ? Ideas.plain(g.n) : '',
    plain = g ? gp : e.t,
    game = g ? (gp ? g.d : '') : e.w;
  $('wd-t').textContent = e.n;
  $('wd-b').innerHTML =
    `<div class="wt">${g ? `<p class="lab">${esc([g.s ? 'Support gem' : 'Skill', g.w && 'needs ' + g.w.replace(/, (?=[^,]*$)/, ' or '), g.sp && g.sp + ' Spirit', g.lv && 'from level ' + g.lv].filter(Boolean).join(', '))}</p><p class="big-p">${esc(gp || g.d)}</p>` : `${e.x ? `<p class="lab">${e.x.t === 'key' ? 'Keystone' : e.x.a ? 'Passive of the ' + esc(e.x.a) : 'Notable'} on the passive tree</p>` : ''}<p class="big-p">${esc(plain || game)}</p>`}</div>${mine ? `<div class="mine"><b>On your character</b><p>${esc(mine)}</p></div>` : ''}${plain && game ? `<details class="wt"><summary>What the game says</summary><p>${esc(game)}</p></details>` : ''}<div class="row">${e.x && app.B && R.visible(app.B, e.x) ? `<button data-act="wshow" data-n="${e.x.i}">Show it on the tree</button>` : ''}${wStack.length > 1 ? '<button data-act="wback">Back</button>' : ''}<button data-act="wask" data-v="${esc(e.n)}">Ask your buddy about this</button></div>`;
  for (const x of $('wd-b').querySelectorAll('.wt')) Words.mark(x, id);
  if (!$('wd').open) $('wd').showModal();
  $('wd-b').scrollTop = 0;
}
export const clearWords = () => {
  wStack = [];
};
export const wordBack = () => {
  wStack.pop();
  word(wStack.at(-1), true);
};

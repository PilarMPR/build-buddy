// Suggestions: what fits now, what to aim for, and ideas after every change.
import { app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { Ideas } from '../engine/ideas.js';
import { Rules } from '../engine/rules.js';
import { Damage } from './damage-view.js';
import { Defence } from './defence-view.js';
import { view } from '../ui/shell.js';

const G = Rules.G;
const R = Rules;
export const OPEN = {};
export function next() {
  const el = $('next'),
    v = view();
  if (app.LAST?.k === 'hide' || !(v === 'now' || (app.LAST && (v === 'skills' || v === 'gear')))) {
    el.innerHTML = '';
    el.hidden = true;
    return;
  }
  const L = app.LAST,
    a = Ideas.after(app.B, L),
    t = !L
      ? 'What I would do next'
      : L.k === 'skill'
        ? `Because you have ${L.n}`
        : L.k === 'sup'
          ? `Because ${L.on} has ${L.n}`
          : L.k === 'node'
            ? `After ${G.node.has(L.id) ? R.nodeText(app.B, G.node.get(L.id)).name : 'that point'}`
            : L.k === 'gear'
              ? `Because you wear ${R.item(app.B.gear[L.s])?.name || 'that'}`
              : `At level ${app.B.level}`;
  el.hidden = !a.list.length;
  el.innerHTML = `<div class="bh"><h2>${esc(t)}</h2><button class="un" data-act="nope" aria-label="Hide these ideas">×</button></div>${a.how ? `<p class="how">${esc(a.how)}</p>` : ''}${a.list
    .map((x) => {
      const j = app.ACTS.push(x) - 1;
      return `<div class="nx"><div><b>${esc(x.t)}</b>${((e) => (e.length ? `<em>${esc(e.join(', '))}</em>` : ''))([Damage.effect(app.B, x.do), Defence.effect(app.B, x.do)].map((e, i) => (e && e.p > 0 ? (i ? Defence.say(e) : Damage.say(e)) : '')).filter(Boolean))}<small>${esc(x.d)}</small></div><button data-act="do" data-j="${j}">${esc(x.btn)}</button></div>`;
    })
    .join('')}`;
}
export function ideas() {
  const o = Ideas.all(app.B),
    T = app.T;
  const row = (t, d, btn = '', tag = '') =>
      `<div class="ir"><div><b>${esc(t)}</b>${tag ? `<em>${esc(tag)}</em>` : ''}<small>${esc(d)}</small></div>${btn}</div>`,
    sec = (t, rows, none = '') => (rows.length || none ? `<div class="ib"><h3>${t}</h3>${rows.join('') || `<p class="sub">${none}</p>`}</div>` : ''),
    lv = (n) => (n > 1 ? 'level ' + n : '');
  const pas = (x) => {
      const n = G.node.get(x.id),
        t = R.nodeText(app.B, n),
        can = x.c <= o.free;
      return row(
        t.name,
        `${t.s.join('. ')}. Good for you because ${x.why}.${x.guide ? ' Duelist guides take it too.' : ''}`,
        `<div class="mv"><button data-act="ishow" data-n="${x.id}">Show</button>${can ? `<button class="go" data-act="itake" data-n="${x.id}">Take</button>` : ''}</div>`,
        `${x.c} ${x.c === 1 ? 'point' : 'points'} away`,
      );
    },
    gr = (x) => row(x.t, x.d, x.slot ? `<button data-act="igear" data-s="${x.slot}" data-q="${esc(x.q || '')}">Choose</button>` : '', lv(x.lv));
  $('n-fits').innerHTML = `<details class="big-d" id="d-fit"><summary>Everything that fits now</summary>
${o.combos.length ? `<div class="combo"><h3>Use your skills together</h3>${o.combos.map((c) => `<p><span class="pair">${esc(c.a)} <i aria-hidden="true"></i> ${esc(c.b)}</span>${esc(c.t)}</p>`).join('')}</div>` : ''}
<div class="ig">${sec(
    'Skills to add now',
    o.skills.now.map((x) => row(x.n, x.why, `<button data-act="iskill" data-v="${esc(x.n)}">Add</button>`, x.sp ? x.sp + ' Spirit' : '')),
    app.B.skills.length
      ? 'Nothing new fits at this level. Look at what is coming up below.'
      : 'Add your first skill, and this page will find others that work with it.',
  )}
${sec(
  'Supports to add now',
  o.supports.flatMap((g) =>
    g.list.map((x, j) =>
      row(
        x.n,
        `${x.why}.${x.guide ? ' Duelist guides use it here.' : ''}`,
        `<button data-act="isup" data-i="${x.i}" data-v="${esc(x.n)}">Add</button>`,
        'for ' + x.skill,
      ),
    ),
  ),
)}
${sec('Passives close to you', o.passives.near.map(pas))}
${sec('Gear to look for now', o.gear.now.map(gr))}</div></details>
<details class="big-d" id="d-aim"><summary>What to aim for</summary><div class="row">${o.next ? `<button data-act="iplan" data-l="${o.next}">Plan a level ${o.next} copy</button>` : ''}</div>
<div class="ig">${sec(
    'Skills coming up',
    o.skills.later.map((x) => row(x.n, x.why, '', x.wait && x.lv <= app.B.level ? `needs ${x.sp} Spirit` : lv(x.lv))),
  )}
${sec('Passives to work towards', o.passives.far.map(pas))}
${sec('Weapons to watch for', o.gear.later.map(gr))}
${sec('Unique items to watch for', o.gear.uniques.map(gr))}
${sec(
  `Your first ${esc(app.B.sub)} points`.replace('first', T.sub ? 'next' : 'first'),
  o.sub.map((x) => row(x.t, x.d, `<button data-act="ishow" data-n="${x.id}">Show</button>`)),
)}</div>
<p class="sub">These come from matching your build with the game's own descriptions${app.B.cls === 'Duelist' ? ', plus Duelist guides for patch 1.0' : ''}. They are a good start, not proof of what does the most damage. They change as you edit your build.</p></details>`;
  for (const i of ['d-fit', 'd-aim']) {
    $(i).open = !!OPEN[i];
    $(i).ontoggle = () => (OPEN[i] = $(i).open);
  }
}

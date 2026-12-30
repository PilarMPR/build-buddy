// Story tab: steps and permanent rewards, act by act.
import { act, app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { LINK } from '../core/clean.js';
import { change } from '../core/change.js';
import { Story } from '../engine/story.js';

export const steps = () => Story.steps.filter((s) => !s.c || s.c === app.B.cls);
const stepNow = () => steps().find((s) => !app.B.done.includes(s.i));
const got = (r) => app.B.done.includes(r.i) || (app.B.quest && !r.maybe);
const open = {};

export function story() {
  const { B } = app;
  const linked = new Set(Object.values(LINK));
  const reward = (s) => Story.rewards.find((r) => r.i === LINK[s.i]);
  const s1 = stepNow();
  const cur = s1?.a;
  const all = steps();
  const row = (id, on, title, text, gives) =>
    `<label class="ck"><input type="checkbox" id="c-${id}" data-done="${id}"${on ? ' checked' : ''}><span><b>${esc(title)}</b><small>${esc(text)}</small>${gives ? `<em>${esc(gives)}</em>` : ''}</span></label>`;
  const bar = (n, m, t) => `<div class="bar"><p>${t} <b>${n} of ${m}</b></p><i style="--p:${(100 * n) / m}%"></i></div>`;
  const acts = [...new Set(all.map((s) => s.a))];
  $('v-story').innerHTML =
    '<div class="op">' +
    (s1
      ? `<h1>Next in the story</h1><div class="ir"><div><b>${esc(s1.t)}</b><em>act ${esc(s1.a)}, around level ${s1.l}</em><small>${esc(s1.d)}</small></div><button class="go" data-act="step" data-i="${s1.i}">Done</button></div>`
      : '<h1>Story</h1>') +
    `<div class="bars">${bar(all.filter((s) => B.done.includes(s.i)).length, all.length, 'Steps')}${bar(Story.rewards.filter(got).length, Story.rewards.length, 'Permanent rewards')}</div>` +
    acts
      .map((a) => {
        const st = all.filter((s) => s.a === a);
        const rw = Story.rewards.filter((r) => String(r.a) === a && !linked.has(r.i));
        const left = st.filter((s) => !B.done.includes(s.i)).length + rw.filter((r) => !got(r)).length;
        return `<details class="big-d" data-a="${a}"${(open[a] ?? a === cur) ? ' open' : ''}><summary>${a === 'Maps' ? 'Maps' : 'Act ' + a}<small>${left ? left + ' left' : 'all done'}</small></summary>
<div class="cks">${st.map((s) => row(s.i, B.done.includes(s.i), s.t, `Around level ${s.l}. ${s.d}`, reward(s)?.g)).join('')}</div>
${rw.length ? `<h3>Permanent rewards</h3><div class="cks">${rw.map((r) => row(r.i, got(r), r.t, r.w, r.g)).join('')}</div>` : ''}</details>`;
      })
      .join('') +
    '</div>';
  for (const d of $('v-story').querySelectorAll('details')) d.ontoggle = () => (open[d.dataset.a] = d.open);
}

Object.assign(act, {
  step: (d) => change(() => app.B.done.push(...[d.i, LINK[d.i]].filter(Boolean)), 'Done. Here is the next step'),
});

// Your builds: name, level and class, notes, sharing, and about the app.
import { act, app } from '../core/app.js';
import { $, esc, opts } from '../core/dom.js';
import { change, hideToast } from '../core/change.js';
import { save } from '../core/store.js';
import { strip } from '../ui/shell.js';
import { Rules } from '../engine/rules.js';

let install = null;
addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  install = e;
  $('inst').hidden = false;
});

// The list of builds in the header
let shown = '';
export function picker() {
  const list = Object.entries(app.S.list).sort((a, b) => b[1].at - a[1].at);
  const html =
    opts(
      list.map(([i, b]) => [i, b.name]),
      app.S.cur,
    ) + '<option value="+">New build…</option><option value="*">All builds</option>';
  if (html !== shown) $('which').innerHTML = shown = html;
  $('which').value = app.S.cur;
}

export function more() {
  const { B } = app;
  $('head').innerHTML = `<label class="lab">Name<input type="text" id="b-name" maxlength="60" value="${esc(B.name)}"></label>
<label class="lab">Level<input type="number" id="b-lvl" min="1" max="100" inputmode="numeric" value="${B.level}"></label>
<label class="lab">Class<select id="b-cls">${opts(
    Object.keys(Rules.CLASSES).map((x) => [x, x]),
    B.cls,
  )}</select></label>
<label class="lab">Subclass<select id="b-sub">${opts([['', 'None yet'], ...Rules.CLASSES[B.cls].map((x) => [x, x])], B.sub)}</select></label>`;
  spec();
  const el = $('notes');
  if (document.activeElement !== el || el.dataset.of !== app.S.cur) el.value = B.notes;
  el.dataset.of = app.S.cur;
}
// What the character has. The player can type what the game shows, and everything else follows it
function spec() {
  const { B, T, P } = app;
  const row = (k, t, need, bad) => {
    const diff = T[k] - T.own[k];
    return `<div class="ir"><div><b>${t}</b><em${bad ? ' class="low"' : ''}>${esc(need)}</em>${
      diff ? `<small>The app works out ${T.own[k]}. Your number is ${Math.abs(diff)} ${diff > 0 ? 'higher' : 'lower'}.</small>` : ''
    }</div><div class="mv">${diff ? `<button data-act="unfix" data-k="${k}">Use ${T.own[k]}</button>` : ''}<input type="number" data-fix="${k}" id="x-${k}" min="0" max="2000" inputmode="numeric" aria-label="${t}" value="${T[k]}"></div></div>`;
  };
  const attr = (k, t) => {
    const [n, who, verb] = P.need[k];
    return row(k, t, n ? `${who} ${verb} ${n}` : 'nothing needs it', n > T[k]);
  };
  $('spec').innerHTML =
    `<p class="sub">If your game shows another number, type it here. Suggestions, damage and defence then use yours.</p>${attr('s', 'Strength')}${attr('d', 'Dexterity')}${attr('i', 'Intelligence')}${row('spirit', 'Spirit', T.used + ' in use', T.used > T.spirit)}
<div class="ir"><div><b>Resistance lost to the story</b><small>Each act you finish takes 10% off your fire, cold and lightning resistance.</small></div><div class="mv"><select id="b-pen" aria-label="Resistance lost to the story">${opts(
      [
        ['', `Guess from my level (${Rules.penalty(B.level)}%)`],
        ...[0, 10, 20, 30, 40, 50, 60].map((x) => [x, `${x}%, ${x === 60 ? 'story finished' : `in Act ${x / 10 + 1}`}`]),
      ],
      B.pen ?? '',
    )}</select></div></div>
<p class="sub">${T.life.toLocaleString('en')} life. Resistances: ${T.f}% fire, ${T.c}% cold, ${T.l}% lightning, ${T.h}% chaos.</p>`;
}
export function notes(t) {
  app.B.notes = t;
  hideToast();
  save();
  strip();
}
Object.assign(act, {
  unfix: (d) =>
    change(() => {
      delete app.B.fix[d.k];
      if (!Object.keys(app.B.fix).length) delete app.B.fix;
    }, 'Back to the number the app works out'),
  async install() {
    install?.prompt();
    install = null;
    $('inst').hidden = true;
  },
});

// Your builds: name, level and class, notes, sharing, and about the app.
import { act, app } from '../core/app.js';
import { $, esc, opts } from '../core/dom.js';
import { hideToast } from '../core/change.js';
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
<label class="lab">Subclass<select id="b-sub">${opts(
    Rules.CLASSES[B.cls].map((x) => [x, x]),
    B.sub,
  )}</select></label>`;
  const el = $('notes');
  if (document.activeElement !== el || el.dataset.of !== app.S.cur) el.value = B.notes;
  el.dataset.of = app.S.cur;
}
export function notes(t) {
  app.B.notes = t;
  hideToast();
  save();
  strip();
}
Object.assign(act, {
  async install() {
    install?.prompt();
    install = null;
    $('inst').hidden = true;
  },
});

// Every edit goes through change(), which saves, redraws and offers Undo.
import { app } from './app.js';
import { BAG_MAX, clean } from './clean.js';
import { cyclone } from './cyclone.js';
import { $, copy } from './dom.js';
import { save } from './store.js';
import { Guard } from '../engine/defence-engine.js';
import { Rules } from '../engine/rules.js';
import { Defence } from '../screens/defence-view.js';
import { all, view } from '../ui/shell.js';

const G = Rules.G;
const R = Rules;
let undoFn = null,
  toastT = 0;
// Says no when the bag is full, so nothing is dropped later without a word
export const bagRoom = () => app.B.bag.length < BAG_MAX || (toast(`Your bag is full. Remove something first: it holds ${BAG_MAX} things`), false);
export function toast(t, undo) {
  // An open window covers the page, so the message goes inside it
  ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append($('toast'));
  $('tm').textContent = t;
  undoFn = undo || null;
  if (!undo) $('tn').hidden = true;
  $('tu').hidden = !undo;
  $('toast').hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => ($('toast').hidden = true), 8000);
}
export const hideToast = () => {
  $('toast').hidden = true;
  undoFn = null;
};
// Every change goes through here, so an old Undo can never wipe newer work
export function change(f, msg, last) {
  hideToast();
  if (last !== undefined) app.LAST = last;
  const before = copy(app.B),
    id = app.S.cur;
  f();
  save();
  all();
  $('tn').hidden = true;
  if (last)
    requestAnimationFrame(() => {
      const r = $('next').getBoundingClientRect(),
        off = !$('next').hidden && (r.bottom < 120 || r.top > innerHeight - 140);
      if (off && view() === 'plan') $('next').scrollIntoView({ block: 'center' });
      else $('tn').hidden = !off;
    });
  if (msg)
    toast(msg, () => {
      app.S.cur = id;
      app.B = clean(before);
      app.LAST = null;
      save();
      all();
    });
}
export function undo() {
  const f = undoFn;
  hideToast();
  f?.();
}
export const lastUndo = () => undoFn;
export function start(kind) {
  if (typeof kind === 'object' && app.S.cur) app.cmp = app.S.cur;
  const b = kind === 'cyclone' ? cyclone() : kind;
  app.S.cur = 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  app.B = b;
  app.treeUndo = [];
  app.info = null;
  app.LAST = null;
  save();
  all();
}
export const asText = () => {
  const T = app.T;
  return [
    `${app.B.name}: ${app.B.cls}, ${app.B.sub || 'no subclass yet'}, level ${app.B.level}`,
    '',
    'Skills',
    ...app.B.skills.map(
      (s) =>
        `- ${s.n}, gem level ${s.l}${s.w ? ', weapon set ' + s.w : ''}${s.k ? `, ${s.k} support sockets` : ''}${s.sup.length ? ': ' + s.sup.join(', ') : ''}`,
    ),
    '',
    `Passives (${T.pts} points)`,
    ...app.B.tree
      .map((x) => G.node.get(x))
      .filter((n) => n.t === 'big' || n.t === 'key')
      .map((n) => `- ${R.nodeText(app.B, n).name}`),
    '',
    'Gear',
    ...R.SLOTS.filter((s) => app.B.gear[s.id]).map((s) => {
      const x = R.item(app.B.gear[s.id]);
      return `- ${s.name}: ${x.name}${x.lines.length && !x.u ? ' (' + x.lines.join('; ') + ')' : ''}`;
    }),
    '',
    ...(Guard.ready() ? Defence.facts(app.B).slice(0, 1) : []),
    `Strength ${T.s}, Dexterity ${T.d}, Intelligence ${T.i}${app.B.fix ? ' (with your corrections)' : ''}`,
    `Life ${T.life}, Spirit ${T.used} of ${T.spirit}, resistances ${T.f}% fire, ${T.c}% cold, ${T.l}% lightning, ${T.h}% chaos`,
    ...(app.B.notes ? ['', 'Notes', app.B.notes] : []),
  ].join('\n');
};
export function code(title, sub, val, load) {
  $('cd-t').textContent = title;
  $('cd-s').textContent = sub;
  $('cd-v').value = val;
  $('cd-e').textContent = '';
  $('cd-go').hidden = !load;
  $('cd-v').hidden = false;
  $('cd-r').hidden = true;
  $('cd').showModal();
  val ? $('cd-v').select() : $('cd-v').focus();
}
// A link can come from anyone, so nothing is saved before the player says yes
export function offer(b) {
  code('Add this build?', '', '', false);
  const n = (x, one) => `${x} ${one}${x === 1 ? '' : 's'}`;
  $('cd-s').textContent =
    `This link holds "${b.name}": level ${b.level} ${R.who(b)}, with ${n(b.skills.length, 'skill')}, ${n(Object.keys(b.gear).length, 'item')} and ${n(b.tree.length, 'passive')}. It becomes a new build and changes none of yours.`;
  $('cd-v').hidden = true;
  $('cd-r').innerHTML = '<button class="go" id="cd-ok">Add this build</button>';
  $('cd-r').hidden = false;
  $('cd-ok').onclick = () => {
    $('cd').close();
    start(b);
    location.hash = 'overview';
    toast(`Added ${b.name} to your builds`);
  };
  $('cd-ok').focus();
  // The page behind the window waits while it is open
  $('cd').addEventListener('close', all, { once: true });
}
export async function clip(t, ok) {
  try {
    await navigator.clipboard.writeText(t);
    toast(ok);
  } catch {
    code('Copy this', 'Your browser blocked copying. Select the text and copy it yourself.', t, false);
  }
}

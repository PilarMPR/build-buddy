// Listens for taps and typing, and sends them to the right place.
import { act, app } from '../core/app.js';
import { change, hideToast, start, toast, undo } from '../core/change.js';
import { LINK, clean, fromCode } from '../core/clean.js';
import { cyclone } from '../core/cyclone.js';
import { $, copy, esc, num } from '../core/dom.js';
import { save } from '../core/store.js';
import { Pob } from '../engine/pob.js';
import { Rules } from '../engine/rules.js';
import { Story } from '../engine/story.js';
import { loot } from '../screens/loot.js';
import { sim } from '../screens/damage.js';
import { openBuild } from '../screens/home.js';
import { picker } from '../screens/more.js';
import { compare } from '../screens/totals.js';
import { Tree } from '../screens/tree-map.js';
import { find, lite, tree } from '../screens/tree.js';
import { clearWords, word } from './explain.js';
import { listPick, openPick, pickHit, pickOwn } from './picker.js';
import { all, strip, view } from './shell.js';

const G = Rules.G;
const R = Rules;
// What the buttons on Tree can change. While the map shows an earlier moment, they only bring back today
const CHANGES = ['node', 'tundo', 'tclear', 'do'];
// A Path of Building code becomes a new build. The window then says what came in and what did not
async function fromPob(typed) {
  $('cd-e').textContent = '';
  $('cd-go').disabled = true;
  let got;
  try {
    got = await Pob.read(typed);
  } catch (e) {
    if (!(e instanceof Pob.PobError)) console.error(e);
    $('cd-e').textContent = e instanceof Pob.PobError ? e.message : 'Something in that code could not be read. Nothing was changed.';
    return;
  } finally {
    $('cd-go').disabled = false;
  }
  // The window was closed or changed in the meantime
  if (!$('cd').open || $('cd-v').value !== typed) return;
  start(clean(got.b));
  location.hash = 'overview';
  const { B } = app;
  const n = (x, one) => `${x} ${one}${x === 1 ? '' : 's'}`;
  $('cd-t').textContent = 'Your build is in';
  $('cd-s').textContent =
    `Level ${B.level} ${R.who(B)}, with ${n(B.skills.length, 'skill')}, ${n(Object.keys(B.gear).length, 'item')} and ${n(B.tree.length, 'passive')}.`;
  $('cd-v').hidden = $('cd-go').hidden = true;
  $('cd-r').innerHTML =
    `${got.notes.length ? `<h3>Good to know</h3><ul>${got.notes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<button class="go" id="cd-ok">See my build</button>`;
  $('cd-r').hidden = false;
  $('cd-ok').onclick = () => $('cd').close();
  $('cd-ok').focus({ preventScroll: true }); // the notes start at the top
}

export function listen() {
  // A message shown inside a window moves back to the page when the window closes
  document.addEventListener('close', (e) => e.target.contains($('toast')) && document.body.append($('toast')), true);
  for (const [x, i] of [
    ['ch-x', 'ch'],
    ['wd-x', 'wd'],
  ])
    $(x).onclick = () => $(i).close();
  $('wd').addEventListener('close', clearWords);
  document.addEventListener('click', (e) => {
    const w = e.target.closest?.('.w');
    if (!w) return;
    e.preventDefault();
    word(w.dataset.w);
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList?.contains('w')) {
      e.preventDefault();
      word(e.target.dataset.w);
    }
  });
  document.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t || !app.ready) return;
    const d = t.dataset;
    if (d.new) {
      start(cyclone());
      location.hash = 'overview';
    } else if (app.past && CHANGES.includes(d.act)) {
      tree();
      toast('This is your tree of today again. Press once more to change it');
    } else if (d.act) act[d.act](d, t);
    else if (d.pick) openPick(d.pick, d);
    else if (d.z) Tree.zoom(+d.z);
    else if (d.hit) pickHit(+d.hit);
    else if (d.any) pickOwn();
    // The screen was drawn again, so put the keyboard back on the same button
    if (!t.isConnected && document.activeElement === document.body) {
      const same = [...t.attributes].filter((x) => x.name.startsWith('data-')).map((x) => `[${x.name}="${CSS.escape(x.value)}"]`);
      document.querySelector('button' + same.join(''))?.focus({ preventScroll: true });
    }
  });
  $('pk-x').onclick = () => $('pk').close();
  $('cd-x').onclick = () => $('cd').close();
  for (const i of ['pk', 'cd', 'ch', 'wd', 'nb'])
    $(i).addEventListener('click', (e) => {
      if (e.target === $(i)) $(i).close();
    });
  $('q').oninput = $('f').onchange = listPick;
  $('tu').onclick = undo;
  $('cd-go').onclick = async () => {
    const typed = $('cd-v').value;
    if (typed.trim() && Pob.looks(typed)) return fromPob(typed);
    const b = fromCode(typed);
    if (!b) {
      $('cd-e').textContent = 'That is not a complete build code or link. Copy all of it and try again.';
      return;
    }
    $('cd').close();
    start(b);
    location.hash = 'overview';
  };
  $('tn').onclick = () => {
    hideToast();
    $('next').scrollIntoView({ block: 'center' });
  };
  $('t-main').onclick = () => {
    app.mode = 'main';
    app.info = null;
    tree();
  };
  $('t-sub').onclick = () => {
    app.mode = 'sub';
    app.info = null;
    tree();
  };
  $('t-attr').onchange = (e) => {
    app.attr = +e.target.value;
    tree(); // what the way to a passive gives depends on it
  };
  let ft = 0;
  $('tq').oninput = () => {
    if (app.past) tree(); // what is found is about the tree of today
    clearTimeout(ft);
    ft = setTimeout(find, 140);
  };
  document.addEventListener('paste', (e) => {
    // The text is in the box a moment after this
    if (e.target.id === 'f-paste') setTimeout(() => $('f-paste')?.value && act.paread());
  });
  document.addEventListener('input', (e) => {
    const fk = e.target.dataset?.fk;
    if (fk && app.found && e.target.tagName !== 'SELECT') app.found[fk] = e.target.value;
    if (e.target.id === 'b-name') {
      app.B.name = e.target.value.trim() || 'My build';
      hideToast();
      save();
      strip();
      picker();
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target,
      d = t.dataset,
      y = t.id;
    const keep = () => $(y)?.focus({ preventScroll: true });
    if (y === 'which') {
      const id = t.value;
      t.value = app.S.cur; // two of the choices are not builds
      if (id === '+') act.new();
      else if (id === '*') location.hash = 'home';
      else {
        openBuild(id);
        if (view() === 'home') location.hash = 'overview';
        else all();
        keep();
      }
    } else if (y === 'cmp-s') {
      app.cmp = t.value;
      compare();
      $('cmp-s').focus({ preventScroll: true });
    } else if (d.pr != null) {
      const r = app.shot.r.rows[+d.pr];
      if (d.pk === 'on') r.on = t.checked;
      else if (d.pk === 'l') r.l = num(t.value, 1, 40, r.l);
      else if (d.pk === 'to') r.to = t.value;
      loot();
      keep();
    } else if (y === 'b-cls') {
      const had = app.B.tree.length;
      change(
        () => {
          app.B.cls = t.value;
          app.B.sub &&= R.CLASSES[app.B.cls][0];
          app.B.tree = app.B.tree.filter((x) => !G.node.get(x).a);
          R.prune(app.B);
          app.treeUndo = [];
          app.info = null;
        },
        had ? `Changed to ${t.value}. Passives that no longer connect were removed` : '',
      );
      Tree.home();
      keep();
    } else if (y === 'b-sub') {
      const had = app.B.tree.some((x) => G.node.get(x).a);
      change(
        () => {
          app.B.sub = t.value;
          app.B.tree = app.B.tree.filter((x) => !G.node.get(x).a);
          R.prune(app.B);
          app.treeUndo = [];
          app.info = null;
        },
        had ? 'Changed subclass. Its old passives were removed' : '',
      );
      if (app.mode === 'sub') Tree.home();
      keep();
    } else if (y === 'b-pen') {
      change(() => {
        if (t.value === '') delete app.B.pen;
        else app.B.pen = +t.value;
      });
      keep();
    } else if (y === 'b-lvl')
      change(
        () => {
          const n = num(t.value, 1, 100, app.B.level);
          if (n < 60 !== app.B.level < 60 && !app.B.done.length) app.B.quest = n >= 60;
          R.setLevel(app.B, n);
        },
        '',
        { k: 'level' },
      );
    else if (y === 'n-opt') {
      hideToast();
      app.treeUndo.push(copy({ tree: app.B.tree, opt: app.B.opt }));
      if (t.value === '') delete app.B.opt[d.n];
      else app.B.opt[d.n] = +t.value;
      R.prune(app.B);
      save();
      lite();
      keep();
    } else if (d.f)
      change(() => {
        const s = app.B.skills[+d.i];
        if (d.f === 'k') {
          if (+t.value) s.k = +t.value;
          else delete s.k;
        } else s[d.f] = d.f === 'w' ? +t.value : num(t.value, 1, d.f === 'l' ? 40 : 50, s[d.f]);
      });
    else if (d.every) {
      const s = app.B.skills[+d.every];
      // An empty field keeps what it was
      change(() => (s.e = t.value.trim() ? num(t.value, +t.min || 1, +t.max, s.e) : s.e));
      keep();
    } else if (d.ql) {
      // Finished numbers already have their quality in them, so the first answer only says how much that is
      const it = app.B.gear[d.ql];
      const v = num(t.value, 0, +t.max, it.y || 0);
      const first = R.item(it).own && it.y == null;
      // The message brings Undo with it: after a wrong number the old armour or damage comes back exactly
      change(() => (app.B.gear[d.ql] = first ? { ...it, y: v } : R.quality(it, v)), `Saved. Your ${R.item(it).name} has ${v}% quality now`);
      keep();
    } else if (d.fix) {
      // Only the difference is saved, so it stays right when gear or passives change
      const own = app.T.own[d.fix],
        v = t.value.trim() === '' ? 0 : num(t.value, 0, 2000, app.T[d.fix]) - own;
      change(() => {
        app.B.fix = { ...app.B.fix, [d.fix]: v };
        if (!v) delete app.B.fix[d.fix];
        if (!Object.keys(app.B.fix).length) delete app.B.fix;
      });
      keep();
    } else if (d.on)
      sim((s) => {
        s.on = t.checked ? [...s.on, d.on] : s.on.filter((x) => x !== d.on);
      }, y);
    else if (d.buff)
      sim((s) => {
        const sp = G.gem.get(d.buff)?.sp,
          k = '@' + d.buff;
        if (sp) s.off = t.checked ? s.off.filter((x) => x !== d.buff) : [...s.off, d.buff];
        else s.on = t.checked ? [...s.on, k] : s.on.filter((x) => x !== k);
      }, y);
    else if (d.sm)
      sim((s) => {
        const v = num(t.value, 0, +t.max || 100, 0);
        if (/^[%#]/.test(d.sm)) {
          if (v) s.m[d.sm] = v;
          else delete s.m[d.sm];
        } else s[d.sm] = v;
      }, y);
    else if (y === 'dx')
      sim((s) => {
        s.x = +t.value;
      }, y);
    else if (y === 'ds')
      sim((s) => {
        s.s = +t.value;
      }, y);
    else if (d.actC === 'tier') {
      change(() => (app.B.gear[d.s].m[+d.i].x = t.value));
      keep();
    } else if (d.actC === 'var') {
      change(() => (app.B.gear[d.s].v = +t.value));
      keep();
    } else if (y === 'quest') {
      change(() => (app.B.quest = t.checked));
      keep();
    } else if (d.done) {
      change(() => {
        const all = Story.rewards.filter((r) => !r.maybe).map((r) => r.i);
        if (app.B.quest && /^b/.test(d.done)) {
          app.B.quest = false;
          app.B.done = [...new Set([...app.B.done, ...all])];
        }
        const pair = Object.entries(LINK).find((p) => p.includes(d.done)) || [d.done];
        app.B.done = app.B.done.filter((x) => !pair.includes(x));
        if (t.checked) app.B.done.push(...pair);
      });
      keep();
    } else if (app.found && d.fk) {
      app.found[d.fk] = t.type === 'checkbox' ? t.checked : t.value;
      if (d.fk === 'type') {
        app.found.base = '';
        app.found.res = null;
        app.found.err = '';
        loot();
        keep();
      }
    }
  });
}

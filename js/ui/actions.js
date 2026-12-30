// What each button does. A button says data-act="name", and the function with that name runs here.
import { act, app } from '../core/app.js';
import { bagRoom, asText, change, clip, code, hideToast, start, toast } from '../core/change.js';
import { cleanItem, toCode } from '../core/clean.js';
import { cyclone } from '../core/cyclone.js';
import { $, copy } from '../core/dom.js';
import { persist, save } from '../core/store.js';
import { Paste } from '../engine/paste.js';
import { Rules } from '../engine/rules.js';
import { Stats } from '../engine/stats.js';
import { put } from '../screens/craft.js';
import { loot } from '../screens/loot.js';
import { Damage } from '../screens/damage-view.js';
import { sim } from '../screens/damage.js';
import { readItem, wantAttr } from '../screens/finds.js';
import { next } from '../screens/ideas.js';
import { Tree } from '../screens/tree-map.js';
import { find, lite, showInfo, tm, toggle, tree } from '../screens/tree.js';
import { listPick, openPick } from './picker.js';
import { all, view } from './shell.js';

const G = Rules.G;
const R = Rules;
Object.assign(act, {
  cgo() {
    location.hash = 'totals';
    setTimeout(() => $('cmp').scrollIntoView({ block: 'start' }), 60);
  },
  cswap() {
    const o = app.S.cur;
    app.S.cur = app.cmp;
    app.B = app.S.list[app.cmp];
    app.cmp = o;
    app.treeUndo = [];
    app.info = null;
    app.LAST = null;
    app.found = null;
    app.shot = null;
    persist();
    all();
    $('cmp').scrollIntoView({ block: 'start' });
    toast(`You are now editing ${app.B.name}`);
  },
  ccopy() {
    start(cyclone());
    toast('This is your own copy. Your other builds are unchanged');
  },
  dk: (d) => {
    const go = view() !== 'damage';
    sim((s) => {
      if (s.k !== app.B.skills[+d.i].n) {
        s.x = 0;
        s.s = 0;
      }
      s.k = app.B.skills[+d.i].n;
    });
    if (go) location.hash = 'damage';
    else $('dt')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  },
  foe: (d) => {
    sim((s) => (s.e = d.v));
    document.querySelector(`[data-act=foe][data-v=${d.v}]`)?.focus({ preventScroll: true });
  },
  tsv() {
    const i = Damage.pick(app.B),
      r = Damage.result(app.B, i, app.B.sim?.x || 0);
    clip(Damage.tsv(r, r.name), 'Copied. Paste it into Google Sheets or Excel');
  },
  import() {
    code(
      'Import a build',
      'Paste a code from this app, or from Path of Building for Path of Exile 2 (Import/Export Build, then Generate and Copy). It becomes a new build and changes none of yours.',
      '',
      true,
    );
  },
  up: (d) =>
    change(() => {
      const a = app.B.skills,
        i = +d.i;
      [a[i - 1], a[i]] = [a[i], a[i - 1]];
    }),
  rms: (d) => change(() => app.B.skills.splice(+d.i, 1), `Removed ${app.B.skills[+d.i].n}`),
  rmp: (d) => change(() => app.B.skills[+d.i].sup.splice(+d.j, 1)),
  rmi: (d) => change(() => delete app.B.gear[d.s], `Removed ${R.item(app.B.gear[d.s]).name}`),
  rmm: (d) => change(() => app.B.gear[d.s].m.splice(+d.i, 1)),
  rmr: (d) => change(() => app.B.gear[d.s].r.splice(+d.i, 1)),
  rma: (d) => change(() => delete app.B.gear[d.s].an),
  home() {
    if (app.past) tree();
    Tree.home();
  },
  tundo() {
    const o = app.treeUndo.pop();
    if (!o) return;
    app.B.tree = o.tree;
    app.B.opt = o.opt;
    hideToast();
    save();
    lite();
  },
  tclear() {
    const sub = app.mode === 'sub',
      n = app.B.tree.filter((x) => !!G.node.get(x).a === sub).length;
    if (!n) return;
    app.treeUndo.push(copy({ tree: app.B.tree, opt: app.B.opt }));
    app.B.tree = app.B.tree.filter((x) => !!G.node.get(x).a !== sub);
    R.prune(app.B);
    app.info = null;
    save();
    lite();
    toast(`Removed ${n} passives`, () => act.tundo());
  },
  node: (d) => {
    const id = +d.n,
      y = $('tres').scrollTop;
    Tree.pick(id);
    toggle(id);
    $('tres').scrollTop = y;
  },
  ninfo() {
    app.info = null;
    Tree.pick(null);
    const n = app.past;
    if (!n) return showInfo(null);
    tree();
    // Back to the row in the order that was open
    document.querySelector(`[data-act="tpast"][data-n="${n}"]`)?.focus({ preventScroll: true });
  },
  show: (d) => {
    if (app.past) tree();
    app.info = +d.n;
    $('tq').value = ''; // the results would cover the map
    find();
    Tree.focus(app.info);
    showInfo(app.info);
    $('map').scrollIntoView({ block: 'center' });
  },
  iskill: (d) =>
    change(() => app.B.skills.push({ n: d.v, l: Math.min(R.bestLevel(d.v, app.B.level), 20), w: 0, q: 1, sup: [] }), `Added ${d.v} to your skills`, {
      k: 'skill',
      n: d.v,
    }),
  isup: (d) => {
    const s = app.B.skills[+d.i];
    change(() => s.sup.push(d.v), `Added ${d.v} to ${s.n}`, { k: 'sup', on: s.n, n: d.v });
  },
  itake: (d) => {
    const id = +d.n,
      k = app.B.tree.length,
      before = copy({ tree: app.B.tree, opt: app.B.opt });
    change(() => R.take(app.B, id, wantAttr()), `Took ${R.nodeText(app.B, G.node.get(id)).name}`, { k: 'node', id });
    if (app.B.tree.length > k) app.treeUndo.push(before);
  },
  ishow: (d) => {
    app.info = +d.n;
    app.mode = G.node.get(app.info).a ? 'sub' : 'main';
    if (view() === 'tree') tm();
    location.hash = 'tree';
    setTimeout(() => act.show(d), 60);
  },
  igear: (d) => {
    openPick('item', d);
    if (d.q) {
      $('q').value = d.q;
      listPick();
    }
  },
  iplan: (d) => {
    const b = copy(app.B),
      l = +d.l;
    b.name = `${b.name.replace(/, level \d+$/, '').slice(0, 46)}, level ${l}`;
    if (b.level < 60 && l >= 60) b.quest = true;
    R.setLevel(b, l);
    for (const s of b.skills) if (G.gem.has(s.n)) s.l = Math.max(s.l, Math.min(R.bestLevel(s.n, l), 20));
    start(b);
    toast(`This is a copy for level ${l}. Your own build is unchanged`);
  },
  // The buddy: found things, the bag, and one-tap answers
  got: (d) => {
    const k = d.k;
    if (k === 'level') {
      app.found = null;
      change(
        () => {
          if (app.B.level < 100) app.B.level++;
          if (app.B.level === 60 && !app.B.done.length) app.B.quest = true;
        },
        `Level ${Math.min(100, app.B.level + 1)}. You have a passive point to spend`,
        { k: 'level' },
      );
      return;
    }
    if (k === 'rune') {
      openPick('bagrune', {});
      return;
    }
    if (k === 'find') {
      openPick('bagfind', { g: d.g });
      return;
    }
    if (k === 'uni') {
      openPick('bagitem', {});
      return;
    }
    const move = view() !== 'loot';
    if (k === 'item' || k === 'paste') app.shot = null;
    app.found =
      app.found?.k === k && !app.found.pasted && !move
        ? null
        : k === 'item' || k === 'paste'
          ? { k, type: '', res: null }
          : {
              k,
              l:
                k === 'support'
                  ? app.B.level < 16
                    ? 1
                    : app.B.level < 33
                      ? 2
                      : 3
                  : Math.max(k === 'spirit' ? 4 : 1, Math.min(20, R.REQ.filter((r) => r <= app.B.level).length)),
            };
    if (move) return void (location.hash = 'loot');
    loot();
    if (app.found) $('found').scrollIntoView({ block: 'nearest' });
    $('f-paste')?.focus({ preventScroll: true });
  },
  lv: (d) => {
    app.found.l = +d.l;
    loot();
  },
  shut() {
    app.found = null;
    loot();
  },
  bag: () => {
    const f = app.found;
    if (!bagRoom()) return;
    change(
      () => app.B.bag.push(f.k === 'item' ? { k: 'item', it: f.res } : f.k === 'rune' || f.k === 'find' ? { k: f.k, n: f.n } : { k: f.k, l: f.l }),
      'Saved in your bag',
    );
    app.found = null;
    loot();
  },
  // Reads an item that was copied in the game
  paread() {
    const r = Paste.read($('f-paste').value);
    if (r.err) app.found = { k: 'paste', err: r.err };
    else if (r.k === 'item') app.found = { k: 'item', pasted: true, res: cleanItem(r.it), notes: r.notes };
    else app.found = r;
    loot();
    $(r.err ? 'f-paste' : 'found')?.scrollIntoView({ block: 'nearest' });
    $('f-paste')?.focus({ preventScroll: true });
  },
  judge() {
    const it = readItem();
    if (typeof it === 'string') {
      app.found.err = it;
      app.found.res = null;
    } else {
      app.found.res = it;
      app.found.err = '';
    }
    loot();
    $('ans')?.scrollIntoView({ block: 'nearest' });
  },
  side: (d) => {
    const mine = d.w === 'found';
    const c = d.w === 'craft' && app.craft;
    const it = mine ? app.found.res : c?.s ? app.B.gear[c.s] : app.B.bag[c ? c.w : +d.w].it;
    const a = Stats.read(it).ask[0];
    const next = Stats.settle(it, a.x, a.opts[+d.o]);
    if (c) return put(next, 'Saved');
    if (!mine) return change(() => (app.B.bag[+d.w].it = next), 'Saved');
    app.found.res = next;
    loot();
  },
  // Opens something from the bag, to see everything about it
  bagsee(d) {
    const x = app.B.bag[+d.i];
    app.shot = null;
    app.found = x.k === 'find' ? { k: 'find', n: x.n, bag: +d.i } : { k: 'item', pasted: true, res: x.it, notes: [], bag: +d.i };
    loot();
    $('found')?.scrollIntoView({ block: 'start' });
  },
  unbag: (d) => {
    // What is open may have moved up a place
    if (app.found?.bag != null) app.found = null;
    change(() => app.B.bag.splice(+d.i, 1), 'Removed from your bag');
  },
  nope() {
    app.LAST = { k: 'hide' };
    next();
  },
  do: (d) => {
    const o = app.ACTS[+d.j],
      x = o?.do;
    if (!x) return;
    const used = () => {
      if (o.bag != null && !x.spare) app.B.bag.splice(o.bag, 1);
      // You wear it now, so Craft goes on with it there
      if (o.bag != null && app.craft?.w === o.bag && x.op === 'gear') app.craft = { b: app.S.cur, s: x.s };
      if (!o.keep) app.found = null;
    };
    if (x.op === 'pick') return act.igear({ s: x.s, q: x.q });
    if (x.op === 'show') return act.ishow({ n: x.id });
    if (x.op === 'craft') return act.craft(x);
    if (x.op === 'sock')
      return change(
        () => {
          app.B.gear[x.s].o = 1;
          used();
        },
        `Saved. Your ${R.item(app.B.gear[x.s]).name} has an empty socket now`,
      );
    if (x.op === 'socks')
      return change(() => {
        app.B.skills[x.i].k = x.k;
        used();
      }, `Saved. ${app.B.skills[x.i].n} has ${x.k} support sockets now`);
    if (x.op === 'take') {
      const before = copy({ tree: app.B.tree, opt: app.B.opt }),
        n = G.node.get(x.id);
      change(() => R.take(app.B, x.id, wantAttr()), `Took ${R.nodeText(app.B, n).name}`, { k: 'node', id: x.id });
      app.treeUndo.push(before);
      return;
    }
    if (x.op === 'skill')
      change(
        () => {
          app.B.skills.push({ n: x.n, l: x.l || Math.min(R.bestLevel(x.n, app.B.level), 20), w: 0, q: 1, sup: [] });
          used();
        },
        `Added ${x.n}`,
        { k: 'skill', n: x.n },
      );
    if (x.op === 'lvl')
      change(
        () => {
          app.B.skills[x.i].l = x.l;
          used();
        },
        `${app.B.skills[x.i].n} is now level ${x.l}`,
        { k: 'skill', n: app.B.skills[x.i].n },
      );
    if (x.op === 'sup' || x.op === 'swap')
      change(
        () => {
          x.op === 'sup' ? app.B.skills[x.i].sup.push(x.n) : (app.B.skills[x.i].sup[x.j] = x.n);
          used();
        },
        `${x.n} is in ${app.B.skills[x.i].n}`,
        { k: 'sup', on: app.B.skills[x.i].n, n: x.n },
      );
    if (x.op === 'gear')
      change(
        () => {
          const old = app.B.gear[x.s];
          app.B.gear[x.s] = copy(x.it);
          used();
          if (x.s === 'w1m' && /^Two|Bow|Staff|staff|Talisman/.test(R.item(x.it).type) && app.B.gear.w1o && !/Quiver/.test(R.item(app.B.gear.w1o)?.type))
            delete app.B.gear.w1o;
        },
        `You wear ${R.item(x.it).name}`,
        { k: 'gear', s: x.s },
      );
    if (x.op === 'rune')
      change(
        () => {
          (app.B.gear[x.s].r ||= []).push(x.n);
          delete app.B.gear[x.s].o; // the empty socket may be filled now
          used();
        },
        `Added ${x.n}`,
        { k: 'gear', s: x.s },
      );
  },
  text: () => clip(asText(), 'Copied as text'),
  code: () => clip(toCode(app.B), 'Copied. Anyone can load this code in their own Build buddy'),
  dup() {
    const b = copy(app.B);
    b.name = (b.name + ' copy').slice(0, 60);
    start(b);
    toast('Duplicated. You are now editing the copy');
  },
  chgo: (d) => {
    $('ch').close();
    location.hash = d.v;
    scrollTo(0, 0);
  },
});

// Stats: every number of the build on one page, with what the last change did to each. Also what the passives give, and comparing two builds.
import { act, app } from '../core/app.js';
import { cyclone } from '../core/cyclone.js';
import { $, esc, opts } from '../core/dom.js';
import * as Past from '../core/past.js';
import { Dmg } from '../engine/damage-engine.js';
import { Guard } from '../engine/defence-engine.js';
import { Mana } from '../engine/mana.js';
import { Numbers } from '../engine/numbers.js';
import { Rules } from '../engine/rules.js';
import { Compare } from './compare-view.js';
import { n1 } from './gear.js';
import { h2 } from './overview.js';

const G = Rules.G;
const R = Rules;
let since = 'last'; // what the numbers are compared with

const show = (v, u = '') => (v === Infinity ? 'Any' : `${n1(v).toLocaleString('en')}${u}`);
const sign = (x) => (x > 0 ? '+' : '−');
// The difference, when it is big enough to see in the number itself
function step(now, was) {
  if (was === undefined) return '';
  if (was === null) return '<span class="df">new</span>';
  if (show(now.v) === show(was)) return '';
  const d = now.v - was;
  const good = now.up * d;
  return `<span class="df${good > 0 ? ' up' : good < 0 ? ' dn' : ''}">${Number.isFinite(d) ? `${sign(d)}${show(Math.abs(d), now.u)}` : `was ${show(was)}`}</span>`;
}
const rows = (l, old) =>
  `<dl class="on st">${l
    .map(
      (x) =>
        `<div class="${x.big ? 'big' : ''}${x.low ? ' low' : ''}"><dt>${esc(x.t)}${x.note ? `<small>${esc(x.note)}</small>` : ''}</dt><dd>${step(x, old && (old.find((o) => o.id === x.id)?.v ?? null))}${x.plus && x.v > 0 ? '+' : ''}${show(x.v, x.u)}</dd></div>`,
    )
    .join('')}</dl>`;
const change = (e) =>
  [
    Math.abs(e.dmg) >= 0.05 && [e.dmg, `${sign(e.dmg)}${show(Math.abs(e.dmg))}% ${e.n} damage`],
    !e.from && e.to && [1, `${show(e.to)} ${e.n} damage per second`],
    Math.abs(e.tough) >= 0.05 && [e.tough, `${show(Math.abs(e.tough))}% ${e.tough > 0 ? 'tougher' : 'less tough'}`],
  ].filter(Boolean);

// One line in the header with what the last change did, on every screen
let line = { key: '', html: '' };
export function last(hide) {
  const el = $('last');
  const id = app.S.cur;
  const was = hide || !Dmg.ready() || !Guard.ready() ? null : Past.before(id, 'last');
  el.hidden = !was;
  if (!was) return;
  const key = `${id} ${Past.turn(id)}`;
  if (line.key !== key) {
    const l = change(Numbers.effect(was, app.B));
    line = {
      key,
      html: `<span class="lab">Last change:</span> ${l.map(([v, t]) => `<b class="df ${v > 0 ? 'up' : 'dn'}">${esc(t)}</b>`).join(', ') || 'same damage, just as tough'}`,
    };
  }
  el.innerHTML = line.html;
}

// Resistances and problems stay in words, because a number alone does not say what to do
function changed(old) {
  const id = app.S.cur;
  const any = Past.before(id, 'last') || Past.before(id, 'first');
  if (!any) return '<p class="sub">Change anything in your build, and this page shows what it did to every number.</p>';
  const pick = [
    ['last', 'The last change'],
    ['first', 'Everything since you started'],
  ];
  const l = old ? Past.words(old, app.B, R) : [];
  const e = old && Dmg.ready() && Guard.ready() ? change(Numbers.effect(old, app.B)) : [];
  return `<h2>What changed</h2><div class="segs" role="group" aria-label="Compare with">${pick
    .map(([k, t]) => `<button data-act="since" data-v="${k}" aria-pressed="${since === k}">${t}</button>`)
    .join('')}</div>${
    old
      ? `<p class="chg">${e.map(([v, t]) => `<b class="df ${v > 0 ? 'up' : 'dn'}">${esc(t)}</b>`).join(', ') || 'Same damage, just as tough.'}</p><p class="sub">${esc(l.slice(0, 6).join('. '))}${l.length > 6 ? `. And ${l.length - 6} more` : ''}. Every number below shows its own difference.</p>`
      : '<p class="sub">Everything is back to how it was.</p>'
  }${since === 'first' && old ? '<div class="row"><button data-act="restart">Start counting from now</button></div>' : ''}`;
}
function skillTable(l, old) {
  if (!l.length) return '<p class="sub">No skills yet.</p>';
  return `<div class="scrl"><table class="dt"><thead><tr><th scope="col">Your skills</th><th scope="col">Damage per second</th></tr></thead><tbody>${l
    .map((s) => {
      const o = old?.find((x) => x.n === s.n);
      return `<tr><th scope="row">${esc(s.n)}${s.main ? ' <span class="tagb">Main skill</span>' : ''}${s.cost ? `<small>${esc(s.cost)}</small>` : ''}</th><td>${s.dps == null ? '–' : `${step({ v: s.dps, up: 1 }, old && (o?.dps ?? null))}${show(s.dps)}`}</td></tr>`;
    })
    .join('')}</tbody></table></div>`;
}

let memo = { key: '', v: null };
export function totals() {
  const { P } = app;
  const old = Past.before(app.S.cur, since);
  const now = Numbers.all(app.B);
  // The numbers from before stay the same until the next change
  const key = old && JSON.stringify([old, Dmg.ready(), Guard.ready(), Mana.ready()]);
  if (old && memo.key !== key) memo = { key, v: Numbers.all(old) };
  const was = old ? memo.v : null;
  const all = [
    ['Damage', now.damage, was?.damage],
    ['Staying alive', now.alive, was?.alive],
    ['Resistances', now.resist, was?.resist],
    ['Character', now.character, was?.character],
  ];
  $('chg').innerHTML = changed(old);
  $('out').innerHTML = P.out.length
    ? `<h3>${P.out.length === 1 ? 'One thing to fix' : P.out.length + ' things to fix'}</h3><ul>${P.out.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
    : '<p class="sub">Everything fits together: your skills, supports, weapons, attributes, Spirit and points all work at this level.</p>';
  $('tot').innerHTML = all
    .map(([t, l, o]) => `<section class="op">${h2(t)}${l.length ? rows(l, o) : '<p class="sub">Loading the numbers.</p>'}</section>`)
    .join('');
  $('every').innerHTML = `<h2>Every skill</h2>${skillTable(now.skills, was?.skills)}`;
  const m = new Map();
  for (const id of app.B.tree) {
    const n = G.node.get(id);
    for (const l of R.nodeText(app.B, n).s) {
      const nums = l.match(/\d+(\.\d+)?/g) || [],
        key = nums.length === 1 ? l.replace(/\d+(\.\d+)?/, '#') : l,
        o = m.get(key) || { v: 0, c: 0, one: nums.length === 1 };
      o.v += +nums[0] || 0;
      o.c++;
      m.set(key, o);
    }
  }
  $('sums').innerHTML =
    [...m]
      .sort((a, b) => b[1].c - a[1].c || b[1].v - a[1].v)
      .map(([t, o]) => `<p>${esc(o.one ? t.replace('#', Math.round(o.v * 100) / 100) : t + (o.c > 1 ? ` (${o.c} times)` : ''))}</p>`)
      .join('') || '<p class="sub">Take some passives first.</p>';
  compare();
  $('quest').checked = app.B.quest;
}
let COPY = null;
export function compare() {
  const l = Object.entries(app.S.list)
      .filter(([i]) => i !== app.S.cur)
      .sort((a, b) => b[1].at - a[1].at),
    cyc = app.cmp === '*';
  if ((!cyc && !app.S.list[app.cmp]) || app.cmp === app.S.cur) app.cmp = l[0]?.[0] || '';
  const z = app.cmp === '*' ? (COPY ||= cyclone()) : app.S.list[app.cmp],
    nx = [10, 22, 31, 41, 52, 65, 80, 90].find((x) => x > app.B.level);
  $('cmp').innerHTML =
    `<h2>Compare builds</h2><div class="row"><label class="lab grow">${esc(app.B.name)} against<select id="cmp-s">${app.cmp ? '' : '<option value="">Choose a build</option>'}${opts([...l.map(([i, b]) => [i, `${b.name}, level ${b.level}`]), ['*', 'Ready-made Cyclone Duelist, level 65']], app.cmp)}</select></label>${app.cmp && app.cmp !== '*' ? '<button data-act="cswap">Switch to it</button>' : app.cmp === '*' ? '<button data-act="ccopy">Keep a copy of it</button>' : ''}</div>${z ? Compare.render(app.B, z) : `<p class="sub">You have one build so far. Make a copy, change something in it, and see here which one is better.</p>`}<div class="row"><button data-act="dup">Copy this build to try something</button>${nx ? `<button data-act="iplan" data-l="${nx}">Plan a level ${nx} copy</button>` : ''}</div>`;
}

Object.assign(act, {
  since(d) {
    since = d.v;
    totals();
  },
  restart() {
    Past.restart(app.S.cur);
    since = 'last';
    totals();
  },
});

// Numbers tab: totals, everything the passives give, and comparing two builds.
import { app } from '../core/app.js';
import { cyclone } from '../core/cyclone.js';
import { $, esc, opts } from '../core/dom.js';
import { Rules } from '../engine/rules.js';
import { Compare } from './compare-view.js';
import { n1 } from './gear.js';

const G = Rules.G;
const R = Rules;
export function totals() {
  const { T, P } = app,
    w = [1, 2, 3]
      .slice(0, R.sets(app.B))
      .map((i) => [i, R.dps(R.item(app.B.gear['w' + i + 'm']))])
      .filter((x) => x[1]),
    box = (t, v, s, bad) => `<div${bad ? ' class="bad"' : ''}><p class="lab">${t}</p><p class="big">${v}</p><p class="lab">${s}</p></div>`,
    want = app.B.level >= 65 ? 75 : 40,
    res = (k, t) =>
      box(
        t + ' resistance',
        T[k] + '%',
        k === 'h'
          ? 'A bonus for later'
          : T[k] < want
            ? `${want - T[k]}% short of ${want}%`
            : T.raw[k] > T.max[k]
              ? `${T.raw[k] - T.max[k]}% more than you can use`
              : 'Enough',
        k !== 'h' && T[k] < want,
      ),
    at = (k, t) => box(t, T[k], P.need[k][0] ? `${esc(P.need[k][1])} ${P.need[k][2]} ${P.need[k][0]}` : 'Nothing needs it', P.need[k][0] > T[k]);
  $('out').innerHTML = P.out.length
    ? `<h3>${P.out.length === 1 ? 'One thing to fix' : P.out.length + ' things to fix'}</h3><ul>${P.out.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`
    : `<h3>Everything fits together</h3><p class="sub">Your skills, supports, weapons, attributes, Spirit and points all work at this level.${['f', 'c', 'l'].some((k) => T[k] < want) ? ` Next, bring your resistances to ${want}% with armour, rings and a belt.` : ''}</p>`;
  $('tot').innerHTML =
    box('Life', T.life.toLocaleString('en'), 'How much damage you can take') +
    box('Mana', T.mana.toLocaleString('en'), 'What your skills cost') +
    box('Spirit', `${T.used} / ${T.spirit}`, 'Used by always-on skills', T.used > T.spirit) +
    box('Movement speed', '+' + T.move + '%', 'Boots give the most') +
    res('f', 'Fire') +
    res('c', 'Cold') +
    res('l', 'Lightning') +
    res('h', 'Chaos') +
    at('s', 'Strength') +
    at('d', 'Dexterity') +
    at('i', 'Intelligence') +
    w.map(([i, d]) => box('Weapon set ' + i, n1(d), 'Weapon damage per second')).join('');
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

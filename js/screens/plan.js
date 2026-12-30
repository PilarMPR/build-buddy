// Plan tab: what you see first. Every part of the build with what it gives, other options for each place, and the buddy's best next change.
// Changes are tried on a copy. The saved build stays as it is until the player keeps them.
import { act, app } from '../core/app.js';
import { change, hideToast, start, toast } from '../core/change.js';
import { clean } from '../core/clean.js';
import { $, esc, panels } from '../core/dom.js';
import { Dmg } from '../engine/damage-engine.js';
import { Guard } from '../engine/defence-engine.js';
import { Mana } from '../engine/mana.js';
import { Plan } from '../engine/plan.js';
import { Rules } from '../engine/rules.js';
import { wantAttr } from './finds.js';
import { ideaBox, ideas } from './ideas.js';
import { later } from './later.js';

const G = Rules.G;
const R = Rules;
const PARTS = [
  ['skills', 'Skills'],
  ['gear', 'Gear'],
  ['points', 'Passives'],
];
const fresh = (id) => ({ id, ops: [], open: '', more: false, others: false });
let st = fresh(null);
let part = 'skills';
let person = innerWidth > 1023; // is "Your character" open

// The saved build with the tried changes on top. A change that is no longer possible is left out
function draft() {
  if (st.id !== app.S.cur) st = fresh(app.S.cur);
  let b = app.B;
  st.ops = st.ops.filter((x) => {
    const c = Plan.apply(b, x);
    if (c) b = c;
    return !!c;
  });
  return b;
}

const num = (x) => (Math.abs(x) >= 100 ? Math.round(x).toLocaleString('en') : String(Math.round(x * 10) / 10));
const sign = (x) => (x > 0 ? '+' : '−') + num(Math.abs(x));
const many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const seen = (p) => Math.abs(p) >= Plan.SMALL;
const cell = (p) => (seen(p) ? `<b class="${p > 0 ? 'up' : 'dn'}">${sign(p)}%</b>` : '<span class="lab">–</span>');
function effect(o) {
  const l = [
    [o.dmg, o.who ? `${esc(o.who)} damage` : 'damage'],
    [o.tough, 'toughness'],
  ].filter(([p]) => seen(p));
  return `<em${l.length && l.every(([p]) => p < 0) ? ' class="dn"' : ''}>${l.map(([p, t]) => `${sign(p)}% ${t}`).join(', ') || 'No change in the numbers'}</em>`;
}
const blind = (o) => (o.blind ? `<small>You would lose ${esc(o.blind)}. The numbers cannot show what that does, so compare it yourself.</small>` : '');
const dry = (o) => (o.mana ? `<small class="err">Careful: ${esc(o.mana[0].toLowerCase() + o.mana.slice(1))}</small>` : '');
const button = (o, text, go) =>
  `<button${go ? ' class="go"' : ''} data-act="ptry" data-j="${app.ACTS.push(o) - 1}"${o.bad.length ? ' disabled' : ''}>${text}</button>`;
const option = (o, text = 'Try it') =>
  `<div class="nx"><div><b>${esc(o.how || o.t)}</b>${o.tag ? ` <span class="lab in">${esc(o.tag)}</span>` : ''}${effect(o)}${
    o.bad.length ? `<small class="err">You cannot use it yet. ${esc(o.bad[0])}</small>` : ''
  }${dry(o)}<small>${esc(o.d)}</small>${blind(o)}</div>${button(o, text)}</div>`;

const tried = () => JSON.stringify(st.ops);
function choices(b, id) {
  const attr = wantAttr(b);
  return later(
    `plan ${id} ${attr} ${tried()}`,
    () => Plan.optionsSteps(b, id, attr),
    (l) => {
      const show = st.more ? l.slice(0, 60) : l.slice(0, 4);
      return `${id.startsWith('skill:') && b.skills[+id.slice(6)] ? '<p class="sub">This compares damage per second only. How a skill feels, its reach and its waiting time are not in the number.</p>' : ''}${
        show.map((o) => option(o)).join('') || '<p class="sub">I know nothing else that fits here at your level.</p>'
      }<div class="row">${!st.more && l.length > 4 ? `<button data-act="pmore">Show ${l.length > 60 ? 'the best 60' : `all ${l.length}`}</button>` : ''}<button data-act="popen" data-v="">Close</button></div>`;
    },
  );
}
// What each part gives is compared with the whole build. That is the same for a whole table, so it is worked out once
function compared(b) {
  const known = new Map();
  let m;
  return (i) => {
    if (!known.has(i)) known.set(i, Plan.basis(b, i, (m ??= Plan.main(b))));
    return known.get(i);
  };
}
// One place in the table. A build from a stranger can be slow to work out, so the numbers may come a moment later
function line(b, o, from) {
  const i = o.i ?? -1;
  const give = (draw) =>
    later(
      `gives ${o.id} ${tried()}`,
      function* () {
        return Plan.gives(b, o.out, i, from(i));
      },
      draw,
      '…',
    );
  const open = st.open === o.id;
  return `<tr><th scope="row"><small>${esc(o.place)}</small>${esc(o.has || 'Empty')}${o.now ? ' <span class="tagb">Changed</span>' : ''}${o.d ? `<small>${esc(o.d)}</small>` : ''}</th><td>${
    o.has ? give((g) => (g.needed ? '<b class="up">Needed</b>' : cell(g.dmg))) : cell(0)
  }</td><td>${o.has ? give((g) => cell(g.tough)) : cell(0)}</td><td><button data-act="popen" data-v="${o.id}" aria-expanded="${open}" aria-label="${o.has ? 'Switch' : 'Choose'} ${esc(o.place)}">${o.has ? 'Switch' : 'Choose'}</button></td></tr>${
    open ? `<tr class="opt"><td colspan="4">${choices(b, o.id)}</td></tr>` : ''
  }`;
}
const table = (rows, name) =>
  `<table class="plan"><caption class="vh">${esc(name)}</caption><thead><tr><th scope="col">What you use</th><th scope="col">Damage</th><th scope="col">Toughness</th><td></td></tr></thead><tbody>${rows.join('')}</tbody></table>`;

function skillPart(b) {
  const main = Plan.main(b);
  const from = compared(b);
  const was = app.B.skills;
  return (
    b.skills
      .map((s, i) => {
        const g = G.gem.get(s.n);
        const old = was.find((x) => x.n === s.n);
        const d = Plan.dps(b, i);
        const rows = [
          line(b, { id: `skill:${i}`, place: g?.sp ? 'Always on' : 'Skill', has: s.n, out: { op: 'skill', i, old: s.n, n: null }, now: !old }, from),
        ];
        for (let j = 0; j < Math.min(5, Plan.rooms(b, s)); j++) {
          const n = s.sup[j];
          if (!n && j > s.sup.length) break; // one empty place is enough to choose from
          rows.push(
            line(
              b,
              {
                id: `sup:${i}:${j}`,
                place: `Support ${j + 1}`,
                has: n,
                i,
                out: { op: 'sup', i, sk: s.n, old: n, n: null },
                now: n && !old?.sup.includes(n),
              },
              from,
            ),
          );
        }
        return `<h3>${esc(s.n)}${i === main ? ', your main skill' : ''}</h3><p class="lab">Gem level ${s.l}${d ? `, ${num(d)} damage per second` : ''}</p>${table(rows, s.n)}`;
      })
      .join('') + `<h3>One more skill</h3>${table([line(b, { id: `skill:${b.skills.length}`, place: 'New skill' })], 'One more skill')}`
  );
}
const gearPart = (b, from = compared(b)) =>
  table(
    Plan.slots(b).map((s) => {
      const it = b.gear[s.id];
      const x = R.item(it);
      return line(
        b,
        {
          id: `gear:${s.id}`,
          place: s.name,
          has: x?.name,
          d: x?.lines.slice(0, 4).map(R.mid).join(', '),
          out: { op: 'gear', s: s.id, it: null },
          now: x && JSON.stringify(it) !== JSON.stringify(app.B.gear[s.id]),
        },
        from,
      );
    }),
    'Gear',
  ) + '<p class="sub">Flasks and charms only work now and then, so these numbers leave them out. The button above has them.</p>';
function pointPart(b) {
  const T = R.totals(b);
  const attr = wantAttr(b);
  const had = new Set(app.B.tree);
  const own = b.tree.map((id) => G.node.get(id)).filter((n) => n.t === 'big' || n.t === 'key');
  function* worth() {
    const from = Plan.basis(b);
    const l = [];
    for (const n of own) {
      l.push({ n, g: Plan.gives(b, { op: 'drop', id: n.i }, -1, from) });
      yield;
    }
    return l
      .filter((x) => x.g.freed)
      .map((x) => ({ ...x, s: (x.g.dmg / 4 + x.g.tough / 3) / x.g.freed, shown: seen(x.g.dmg) || seen(x.g.tough) }))
      .sort((p, q) => q.shown - p.shown || p.s - q.s);
  }
  return `<p class="sub">${T.pts} of ${T.ptsMax} points used.${T.pts >= T.ptsMax ? ' To try another one, first free some points below.' : ''}</p><h3>Best for each point, close to you</h3>${later(
    `plan points ${attr} ${tried()}`,
    () => Plan.optionsSteps(b, 'points', attr),
    (l) => l.map((o) => option({ ...o, tag: many(o.c, 'point') }, 'Take')).join('') || '<p class="sub">Nothing within 6 points changes these numbers.</p>',
  )}${
    own.length
      ? `<h3>What yours give</h3>${later(
          `plan own ${tried()}`,
          worth,
          (mine) =>
            `<p class="sub">The one that gives least for its points comes first. Taking one out also removes what only connects through it.</p><table class="plan"><caption class="vh">Your passives</caption><thead><tr><th scope="col">Passive</th><th scope="col">Damage</th><th scope="col">Toughness</th><td></td></tr></thead><tbody>${mine
              .map(({ n, g }) => {
                const t = R.nodeText(b, n);
                return `<tr><th scope="row">${esc(t.name)}${had.has(n.i) ? '' : ' <span class="tagb">Changed</span>'}<small>${esc(t.s.join('. '))}</small></th><td>${cell(g.dmg)}</td><td>${cell(g.tough)}</td><td><button data-act="ptry" data-j="${
                  app.ACTS.push({ t: t.name, out: true, do: { op: 'drop', id: n.i } }) - 1
                }" aria-label="Take out ${esc(t.name)}">Free ${g.freed}</button></td></tr>`;
              })
              .join('')}</tbody></table>`,
        )}`
      : ''
  }`;
}

function bar(b, T) {
  const a = app.B;
  const m = Plan.main(b);
  const m0 = Plan.main(a);
  const T0 = app.T;
  const low = ['f', 'c', 'l'].sort((p, q) => T[p] - T[q])[0];
  const one = (name, now, was, unit = '') => {
    const d = now - was;
    return `<div><small>${esc(name)}</small><b>${num(now)}${unit}</b>${Math.abs(d) >= (now < 20 && !unit ? 0.05 : 0.5) ? `<span class="${d > 0 ? 'up' : 'dn'}">${sign(d)}${unit}</span>` : ''}</div>`;
  };
  const bad = Plan.breaks(a, b);
  const n = st.ops.length;
  // How long mana lasts, and what it was before the tried changes
  const time = (x) => (x.lasts === Infinity ? 'Always enough' : x.lasts > 300 ? 'Over 5 min' : `${Math.floor(x.lasts)}\u00a0s`);
  const fuel = () => {
    const x = Plan.mana(b, m);
    const y = n && Plan.mana(a, m0);
    if (!x || x.lasts === null) return '';
    const other = y && y.lasts !== null && time(y) !== time(x);
    return `<div><small>Mana lasts</small><b${Mana.soon(x) ? ' class="dn"' : ''}>${time(x)}</b>${other ? `<span class="${x.lasts > y.lasts ? 'up' : 'dn'}">was ${time(y).toLowerCase()}</span>` : ''}</div>`;
  };
  return `<div id="p-bar"><div class="pnum">${m >= 0 ? one(`${b.skills[m].n} damage`, Plan.dps(b, m), Plan.dps(a, m0)) : ''}${Guard.ready() ? one('Hits you survive', Plan.tough(b), Plan.tough(a)) : ''}${fuel()}${one('Life', T.life, T0.life)}${one(
    `${{ f: 'Fire', c: 'Cold', l: 'Lightning' }[low]} resistance`,
    T[low],
    T0[low],
    '%',
  )}</div>${n ? `<div class="row"><button data-act="pundo">Undo all</button><button data-act="pcopy2">Save as new</button><button class="go" data-act="pkeep">Keep ${many(n, 'change')}</button></div>` : ''}${
    bad.length ? `<p class="err">With these changes: ${esc(bad.join(' '))}</p>` : ''
  }</div>`;
}
function buddy(b) {
  const attr = wantAttr(b);
  const no = b.no || [];
  const m = Plan.main(b);
  const left = Plan.mana(b, m);
  const mine = left ? app.B.skills.findIndex((s) => s.n === left.n) : -1;
  const low = Mana.soon(left)
    ? `<p class="err"><b>${esc(b.skills[m].n)} uses mana too fast.</b> ${esc(Mana.say(left))} More mana, faster mana regeneration or a cheaper support helps.</p>${mine >= 0 ? `<div class="row"><button data-act="dk" data-i="${mine}">See where it goes</button></div>` : ''}`
    : '';
  const hidden = no.length ? `<button data-act="pshow">Show the ${no.length === 1 ? 'one' : no.length} I hid</button>` : '';
  return `<div class="op pbox"><h2>Your buddy</h2>${low}${later(
    `plan best ${attr} ${tried()}`,
    () => Plan.bestSteps(b, attr),
    ([o, ...rest]) =>
      o
        ? `<div class="tip"><b>${esc(o.how)}</b>${effect(o)}${dry(o)}<small>${esc(o.d)}</small>${blind(o)}</div><div class="row">${button(o, 'Try it', true)}${
            rest.length ? `<button data-act="pother" aria-expanded="${st.others}">${st.others ? 'Fewer options' : 'Other options'}</button>` : ''
          }<button data-act="pno" data-v="${esc(o.t)}">Not for me</button>${hidden}</div>${st.others ? rest.map((z) => option(z)).join('') : ''}`
        : `<p class="sub">I have no better idea right now. Find some loot, or level up.</p>${hidden && `<div class="row">${hidden}</div>`}`,
  )}</div>`;
}
function character(b, T) {
  const { need } = R.check(b, T);
  const row = (name, v, k) =>
    `<dt>${name}${k && need[k][0] ? `<small>needs ${need[k][0]}</small>` : ''}</dt><dd${k && need[k][0] > T[k] ? ' class="dn"' : ''}>${v}</dd>`;
  return `<details class="op pbox" id="p-me"${person ? ' open' : ''}><summary><b>Your character</b>, level ${b.level}</summary><dl>${row('Strength', T.s, 's')}${row('Dexterity', T.d, 'd')}${row('Intelligence', T.i, 'i')}${row(
    'Spirit in use',
    `${T.used} of ${T.spirit}`,
  )}${row('Fire, cold and lightning resistance', `${T.f}, ${T.c}, ${T.l}%`)}${row('Chaos resistance', `${T.h}%`)}</dl><div class="row"><button data-act="got" data-k="level">I levelled up</button><a class="btn" href="#more">Correct a number</a></div></details>`;
}

export function plan() {
  const el = $('v-plan');
  if (!Dmg.ready() && !app.dFail) return void (el.innerHTML = panels('<h1>Plan</h1><p class="sub">Loading the numbers.</p>'));
  if (!Dmg.ready())
    return void (el.innerHTML = panels(
      '<h1>Plan</h1><p class="sub">The damage data did not load.</p><div class="row"><button data-act="again">Try again</button></div>',
    ));
  const b = draft();
  if (!b.skills.length) {
    el.innerHTML = `<div id="p-main">${panels(`<h1>Plan</h1><p class="sub">Add your main skill first. Then you see what every part of your build gives, and what else could go there.</p><div class="row"><button class="go" data-pick="skill">Add a skill</button><a class="btn" href="#gear">Fill in your gear</a></div>${ideaBox()}`)}</div>`;
    return ideas();
  }
  const T = R.totals(b);
  el.innerHTML = `${bar(b, T)}<div id="p-main">${panels(`<h1>Plan</h1><p class="sub">What each part gives you. Switch one to try it, and keep it only if you like it. A dash means the numbers cannot show it, not that it does nothing.</p>
<div class="segs" role="group" aria-label="Part of the build">${PARTS.map(([k, t]) => `<button data-act="ppart" data-v="${k}" aria-pressed="${k === part}">${t}</button>`).join('')}</div>${
    part === 'skills'
      ? `<div class="row"><a class="btn" href="#skills">Edit levels, sockets and order</a></div>${skillPart(b)}`
      : part === 'gear'
        ? `<div class="row"><a class="btn" href="#gear">Edit stats, runes, flasks and charms</a></div>${gearPart(b)}`
        : `<div class="row"><a class="btn" href="#tree">Open the tree</a></div>${pointPart(b)}`
  }${ideaBox()}`)}</div><div id="p-side">${buddy(b)}${character(b, T)}</div>`;
  $('p-me').ontoggle = () => (person = $('p-me').open);
  ideas();
}
// Draws the screen again. Buttons on it do not go through change(), because nothing is saved yet
const redraw = () => {
  app.ACTS = [];
  plan();
};

Object.assign(act, {
  popen(d) {
    st.open = st.open === d.v ? '' : d.v;
    st.more = false;
    redraw();
  },
  pmore() {
    st.more = true;
    redraw();
  },
  pother() {
    st.others = !st.others;
    redraw();
  },
  ppart(d) {
    part = d.v;
    st.open = '';
    redraw();
  },
  ptry(d) {
    const o = app.ACTS[+d.j];
    if (!o?.do) return;
    const mine = st;
    st.ops.push(o.do);
    st.open = '';
    redraw();
    toast(o.out ? `Took out ${o.t}. Your saved build is not changed yet` : `Trying ${o.t}. Your saved build is not changed yet`, () => {
      const i = mine.ops.indexOf(o.do);
      if (i >= 0) mine.ops.splice(i, 1);
      redraw();
    });
  },
  pundo() {
    const old = st.ops;
    const mine = st;
    st.ops = [];
    redraw();
    toast('Back to your saved build', () => {
      mine.ops = old;
      redraw();
    });
  },
  pkeep() {
    const b = draft();
    const n = st.ops.length;
    change(
      () => {
        app.B = clean(b);
        app.treeUndo = [];
        app.craft = null; // the bag may be in another order now
        st = fresh(app.S.cur);
      },
      `Kept ${many(n, 'change')}`,
      null,
    );
  },
  pcopy2() {
    const b = draft();
    st = fresh(null);
    start(clean({ ...b, name: `${b.name.slice(0, 54)}, plan` }));
    toast('This is a new build with your changes. The other one is as it was');
  },
  pno(d) {
    change(() => (app.B.no = [...new Set([...(app.B.no || []), d.v])]), `I will not suggest ${d.v} for this build`);
  },
  pshow() {
    hideToast();
    change(() => delete app.B.no, 'I can suggest everything again');
  },
});

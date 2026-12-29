// Buddy tab: how you are doing, the one thing to fix, what you found, your bag and the next story step.
import { act, app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { change } from '../core/change.js';
import { Rules } from '../engine/rules.js';
import { Dmg } from '../engine/damage-engine.js';
import { Guard } from '../engine/defence-engine.js';
import { Damage } from './damage-view.js';
import { Tree } from './tree-map.js';
import { ans, askSide, firstOf, label, none, panel } from './finds.js';
import { ideas } from './ideas.js';
import { later } from './later.js';
import { stepNow } from './story.js';
import { icon } from '../ui/icons.js';
import { view } from '../ui/shell.js';

const FINDS = [
  ['skill', 'Skill gem'],
  ['support', 'Support gem'],
  ['spirit', 'Spirit gem'],
  ['rune', 'Rune'],
  ['item', 'Weapon or armour'],
  ['uni', 'Unique item'],
  ['photo', 'Read a photo'],
  ['level', 'I levelled up'],
];
const round = (x) => (x >= 100 ? Math.round(x).toLocaleString('en') : Math.round(x * 10) / 10);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

function vitals() {
  const { B, T } = app;
  const i = Dmg.ready() && B.skills.length ? Damage.main(B) : -1;
  const hit = i >= 0 ? Dmg.calc(B, i, 0, { quiet: 1 }) : null;
  const g = Guard.ready() ? Guard.calc(B, { quiet: 1 }) : null;
  const over = T.pts > T.ptsMax;
  const cell = ([value, text, bad, to]) => `<a href="#${to}"${bad ? ' class="bad"' : ''}><b>${value}</b><small>${esc(text)}</small></a>`;
  return [
    [T.life.toLocaleString('en'), 'life', false, 'defence'],
    hit && !hit.bad ? [round(hit.dps), `damage a second, ${B.skills[i].n}`, false, 'damage'] : ['–', 'damage', false, 'damage'],
    g ? [Math.round(g.ev) + '%', 'chance to evade', false, 'defence'] : ['–', 'chance to evade', false, 'defence'],
    [`${T.pts}/${T.ptsMax}`, over ? 'points, too many' : 'points used', over, 'tree'],
  ]
    .map(cell)
    .join('');
}

// Several warnings often have one cause. An old level explains "too many points" and "needs level 5" at once
const byLevel = (x) => /needs character level|passive points and have/.test(x);
export function fixLevel(b) {
  const bad = Rules.check(b).out.filter(byLevel);
  if (!bad.length) return null;
  for (let l = b.level + 1; l <= Math.min(100, b.level + 15); l++) if (!Rules.check({ ...b, level: l }).out.some(byLevel)) return l;
  return null;
}
function fix() {
  const { B, T, P } = app;
  if (!P.out.length) return '';
  const lvl = fixLevel(B);
  const levelBad = P.out.filter(byLevel);
  const hands = P.out.find((x) => /uses both hands/.test(x));
  const rest = (used) => {
    const l = P.out.filter((x) => !used.includes(x));
    return l.length
      ? `<details><summary>${plural(l.length, used.length ? 'more thing' : 'thing')} to fix</summary><ul>${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>`
      : '';
  };
  if (lvl) {
    const pts = T.pts > T.ptsMax && !B.quest && Rules.rewards.find((r) => r.e?.pts && !B.done.includes(r.i));
    return `<h2>Are you still level ${B.level}?</h2><p>${[...new Set(levelBad)].slice(0, 3).map(esc).join(' ')} At level ${lvl} ${levelBad.length > 1 ? 'these go' : 'this goes'} away.</p><div class="row"><div class="step"><button data-act="lvl" data-d="-1" aria-label="One level down">−</button><output>${B.level}</output><button data-act="lvl" data-d="1" aria-label="One level up">+</button></div><button data-act="lvl" data-l="${lvl}">I am level ${lvl}</button>${pts ? `<button data-act="reward" data-i="${pts.i}">${esc(pts.t)}: done, +${pts.e.pts} points</button>` : ''}</div>${rest(levelBad)}`;
  }
  if (hands) {
    const s = hands.match(/set (\d)/)[1];
    const name = (h) => Rules.item(B.gear[`w${s}${h}`])?.name;
    return `<h2>You are holding too much</h2><p>${esc(name('m'))} needs both hands, so ${esc(name('o'))} cannot be in the other one. Which one do you use?</p><div class="row"><button data-act="rmi" data-s="w${s}o">Keep ${esc(name('m'))}</button><button data-act="keepoff" data-s="${s}">Keep ${esc(name('o'))}</button></div>${rest([hands])}`;
  }
  return `<h2>${plural(P.out.length, 'thing')} to fix</h2><ul>${P.out
    .slice(0, 4)
    .map((x) => `<li>${esc(x)}</li>`)
    .join(
      '',
    )}</ul>${P.out.some((x) => / (Strength|Dexterity|Intelligence|Spirit) and you have /.test(x)) ? '<div class="row"><a class="btn" href="#more">My game shows other numbers</a></div>' : ''}${rest(P.out.slice(0, 4))}`;
}

export function hero(show) {
  $('hero').hidden = $('fix').hidden = !show;
  if (!show) return;
  $('vit').innerHTML = vitals();
  $('fix').innerHTML = fix();
  $('fix').hidden = !$('fix').innerHTML;
  Tree.snapshot($('sky2'), app.B);
}

export function now() {
  if (view() !== 'now') return;
  const { B, found } = app;
  const s = stepNow();
  $('v-now').innerHTML = `<h2>What did you just get?</h2>
<div class="gets">${FINDS.map(
    ([k, t]) =>
      `<button data-act="${k === 'photo' ? 'photo' : 'got'}" data-k="${k}" aria-pressed="${found?.k === k && k !== 'item'}">${icon(k)}<span>${t}</span></button>`,
  ).join('')}</div>${found?.k === 'item' ? '' : panel()}
${s ? `<h2>Next in the story</h2><div class="ir"><div><b>${esc(s.t)}</b><em>act ${esc(s.a)}, around level ${s.l}</em><small>${esc(s.d)}</small></div><button data-act="step" data-i="${s.i}">Done</button></div>` : ''}
<h2>My bag</h2>${
    B.bag.length
      ? `<div class="bag">${B.bag
          .map((x, i) => {
            return `<div><div class="bh"><h3>${esc(label(x))}</h3><button class="un" data-act="unbag" data-i="${i}" aria-label="Remove ${esc(label(x))}">×</button></div>${later(
              JSON.stringify(x),
              () => firstOf(x),
              (best) => ans(best, i) || none(x.k),
            )}${x.k === 'item' ? askSide(x.it, i) : ''}</div>`;
          })
          .join('')}</div>`
      : '<p class="sub">Keep things you do not use yet here. The best place for each one updates as your build changes.</p>'
  }
<div id="n-fits"></div>`;
  ideas();
}

Object.assign(act, {
  lvl(d) {
    const l = d.l ? +d.l : app.B.level + +d.d;
    if (l < 1 || l > 100) return;
    change(() => (app.B.level = l), '', { k: 'level' });
  },
  reward: (d) => change(() => app.B.done.push(d.i), 'Added. Your points went up'),
  keepoff(d) {
    const m = `w${d.s}m`;
    const o = `w${d.s}o`;
    change(
      () => {
        const it = app.B.gear[o];
        // A shield stays where it is, and only the big weapon goes
        if (Rules.SLOTS.find((s) => s.id === m).types.includes(Rules.item(it).type)) {
          app.B.gear[m] = it;
          delete app.B.gear[o];
        } else delete app.B.gear[m];
      },
      `Kept ${Rules.item(app.B.gear[o]).name}`,
    );
  },
});

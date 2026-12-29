// The things to fix in the open build, at the top of the Plan screen.
import { act, app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { change } from '../core/change.js';
import { Rules } from '../engine/rules.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Several warnings often have one cause. An old level explains "too many points" and "needs level 5" at once
const byLevel = (x) => /needs character level|passive points and have/.test(x);
function fixLevel(b) {
  const bad = Rules.check(b).out.filter(byLevel);
  if (!bad.length) return null;
  for (let l = b.level + 1; l <= Math.min(100, b.level + 15); l++) if (!Rules.check({ ...b, level: l }).out.some(byLevel)) return l;
  return null;
}
function text() {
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

export function fix(show) {
  $('fix').innerHTML = show ? text() : '';
  $('fix').hidden = !$('fix').innerHTML;
}

Object.assign(act, {
  lvl(d) {
    const l = d.l ? +d.l : app.B.level + +d.d;
    if (l < 1 || l > 100) return;
    change(() => Rules.setLevel(app.B, l), '', { k: 'level' });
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

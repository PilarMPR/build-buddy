// Build tab: the skill list, with supports and a suggestion inside each skill.
import { app } from '../core/app.js';
import { $, esc, opts } from '../core/dom.js';
import { Ideas } from '../engine/ideas.js';
import { Rules } from '../engine/rules.js';
import { Damage } from './damage-view.js';

const G = Rules.G;
const R = Rules;
export function skills() {
  const tip = {};
  for (const g of Ideas.supports(app.B)) tip[g.i] = g.list;
  $('s-list').innerHTML =
    app.B.skills
      .map((s, i) => {
        const g = G.gem.get(s.n),
          sp = R.spiritOf(s),
          req = g?.lv || 0;
        return `<article class="gem ${g?.c || 'x'}"><div class="gh"><span class="dot"></span><div><h3>${esc(s.n)}</h3><p class="lab">${g ? esc([g.k, g.w && 'needs ' + g.w.replace(/, (?=[^,]*$)/, ' or '), sp && sp + ' Spirit', req && 'from level ' + req].filter(Boolean).join(', ')) : 'Your own entry'}</p></div><div class="mv" style="flex:none">${i ? `<button data-act="up" data-i="${i}" aria-label="Move ${esc(s.n)} up">↑</button>` : ''}<button data-act="rms" data-i="${i}" aria-label="Remove ${esc(s.n)}">×</button></div></div>
${g ? `<details><summary>What it does</summary><p>${esc(g.d)}</p><p class="lab">${esc(g.g)}</p></details>` : ''}<div class="row"><label class="lab">Gem level<input type="number" data-f="l" data-i="${i}" id="sl${i}" min="1" max="40" inputmode="numeric" value="${s.l}"></label><label class="lab">Used with<select data-f="w" data-i="${i}" id="sw${i}">${opts([[0, 'Any weapon set'], [1, 'Weapon set 1'], [2, 'Weapon set 2'], ...(R.sets(app.B) === 3 || s.w === 3 ? [[3, 'Weapon set 3']] : [])], s.w)}</select></label>${Array.isArray(g?.sp) ? `<label class="lab">How many<input type="number" data-f="q" data-i="${i}" id="sq${i}" min="1" max="50" inputmode="numeric" value="${s.q}"></label>` : ''}<label class="lab">Support sockets<select data-f="k" data-i="${i}" id="sk${i}">${opts([[0, 'Not sure'], ...[1, 2, 3, 4, 5].map((n) => [n, n])], s.k || 0)}</select></label></div>
<div class="socks">${s.sup
          .map((n, j) => {
            const u = G.gem.get(n);
            return `<span class="sock ${u?.c || 'x'}${u && g && !R.works(u, g) ? ' bad' : ''}" title="${esc(u?.d)}"><span class="dot"></span>${esc(n)}<button data-act="rmp" data-i="${i}" data-j="${j}" aria-label="Remove ${esc(n)}">×</button></span>`;
          })
          .join('')}${s.sup.length < (s.k || 5) ? `<button class="add" data-pick="sup" data-i="${i}">Add a support</button>` : ''}</div>${
          tip[i]?.length
            ? `<p class="try"><span>Goes well here</span>${tip[i]
                .slice(0, 2)
                .map(
                  (x) =>
                    `<button data-act="isup" data-i="${i}" data-v="${esc(x.n)}">+ ${esc(x.n)}${((e) => (e && e.p > 0 ? ` <b class="up">+${Math.round(e.p)}%</b>` : ''))(Damage.effect(app.B, { op: 'sup', i, n: x.n }))}</button>`,
                )
                .join('')}</p><p class="lab">${esc(
                tip[i]
                  .slice(0, 2)
                  .map((x) => x.n + ': ' + x.why[0].toLowerCase() + x.why.slice(1))
                  .join('. '),
              )}.</p>`
            : ''
        }${Damage.line(app.B, i)}</article>`;
      })
      .join('') || '<p class="sub">No skills yet. Add your main attack first, then the supports that go inside it.</p>';
}

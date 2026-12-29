// Build tab: one entry for each gear slot.
import { app } from '../core/app.js';
import { $, esc, opts } from '../core/dom.js';
import { Ideas } from '../engine/ideas.js';
import { Rules } from '../engine/rules.js';

const G = Rules.G;
const R = Rules;
export const n1 = (x) => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10);
export function gear() {
  $('g-list').innerHTML =
    R.slotsOf(app.B)
      .map((s) => {
        const it = app.B.gear[s.id],
          x = R.item(it);
        if (!x)
          return `<article class="slot none"><header><div><p class="lab">${esc(s.name)}</p>${Ideas.look(app.B, s.id) ? `<p class="lab">Look for ${esc(Ideas.look(app.B, s.id))}</p>` : ''}</div><button data-pick="item" data-s="${s.id}">Choose</button></header></article>`;
        const base = x.base,
          cap = base?.k || 0,
          d = R.dps(x),
          runes = it.r || [],
          tiers = (m) => {
            const f = base && !x.own && G.mods.find((z) => z.g === m.g && z.p === m.p && R.okMod(z, base) && z.t.some((t) => t[1] === m.x));
            return f?.t;
          },
          own =
            it.k === 'u'
              ? G.uni
                  .get(it.n)
                  .m.filter((l) => !Array.isArray(l) || l[1].includes((it.v || 0) + 1))
                  .map((l) => (Array.isArray(l) ? l[0] : l))
              : [],
          an = G.node.get(it.an);
        return `<article class="slot"><header><div><p class="lab">${esc(s.name)}${x.type && s.types.length > 1 ? ', ' + esc(x.type.toLowerCase()) : ''}</p><h3 class="${it.k === 'u' ? 'u' : 'r'}">${esc(x.name)}</h3>${x.u ? `<p class="lab">Unique ${esc(x.u.b)}</p>` : ''}</div><button class="un" data-act="rmi" data-s="${s.id}" aria-label="Remove ${esc(x.name)}">×</button></header>
${
  base?.a && !x.own
    ? `<p class="lab">${esc(
        Object.entries(base.a)
          .map(
            ([k, v]) =>
              `${k === 'EnergyShield' ? 'Energy Shield' : k === 'BlockChance' ? 'Block' : k === 'Ward' ? 'Runic Ward' : k} ${v}${k === 'BlockChance' ? '%' : ''}`,
          )
          .join(', '),
      )} before stats</p>`
    : it.a?.some(Boolean)
      ? `<p class="lab">${['Armour', 'Evasion', 'Energy Shield', 'Block']
          .map((k, i) => (it.a[i] ? `${k} ${it.a[i]}${i === 3 ? '%' : ''}` : ''))
          .filter(Boolean)
          .join(', ')}</p>`
      : ''
}${R.shortLived(x) ? '<p class="lab">Helps only while it is active, so your totals leave it out</p>' : ''}${d ? `<p class="dps">${n1(d)} damage per second</p>` : ''}
${
  x.u?.v?.length
    ? `<label class="lab">Version<select data-act-c="var" data-s="${s.id}" id="v-${s.id}">${opts(
        x.u.v.map((v, i) => [i, v]),
        it.v || 0,
      )}</select></label>`
    : ''
}
<ul>${x.imp.map((l) => `<li class="imp"><span>${esc(l)}</span></li>`).join('')}${own.map((l) => `<li><span>${esc(l)}</span></li>`).join('')}${(it.m || [])
          .map((m, i) => {
            const t = tiers(m);
            return `<li>${
              t && t.length > 1
                ? `<select data-act-c="tier" data-s="${s.id}" data-i="${i}" id="m-${s.id}-${i}" aria-label="Strength of this stat">${t
                    .map((z) => `<option${z[1] === m.x ? ' selected' : ''} value="${esc(z[1])}">${esc(z[1])}, level ${z[0]}</option>`)
                    .reverse()
                    .join('')}</select>`
                : `<span>${esc(m.x)}</span>`
            }<button class="un" data-act="rmm" data-s="${s.id}" data-i="${i}" aria-label="Remove ${esc(m.x)}">×</button></li>`;
          })
          .join('')}${runes
          .map(
            (r, i) =>
              `<li><span><b>${esc(r)}</b>: ${esc(
                G.runes
                  .filter((z) => z.n === r && R.okRune(z, x.type))
                  .flatMap((z) => z.m)
                  .join('. '),
              )}</span><button class="un" data-act="rmr" data-s="${s.id}" data-i="${i}" aria-label="Remove ${esc(r)}">×</button></li>`,
          )
          .join(
            '',
          )}${an ? `<li><span><b>Anointed with ${esc(an.n)}</b>: ${esc((an.s || []).join('. '))}</span><button class="un" data-act="rma" data-s="${s.id}" aria-label="Remove the anointment">×</button></li>` : ''}</ul>
<div class="row"><button data-pick="item" data-s="${s.id}">Change</button>${it.k === 'r' && !x.own ? `<button data-pick="mod" data-s="${s.id}">Add a stat</button>${app.X && !['Flask', 'Charm'].includes(x.type) ? `<button data-pick="corrupt" data-s="${s.id}">Add a corrupted stat</button>` : ''}` : ''}${runes.length < cap ? `<button data-pick="rune" data-s="${s.id}">Add a rune</button>` : ''}${x.type === 'Amulet' && !an ? `<button data-pick="anoint" data-s="${s.id}">Anoint</button>` : ''}</div></article>`;
      })
      .join('') +
    (R.sockets(app.B) ? '' : '<article class="slot none"><p class="lab">Jewels appear here once you take a jewel socket on the passive tree.</p></article>');
}

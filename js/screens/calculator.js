// Numbers tab: the calculator. A spreadsheet filled in from the build, where any number can be changed to see what happens.
import { act, app } from '../core/app.js';
import { $, esc, num, opts } from '../core/dom.js';
import { clip, toast } from '../core/change.js';
import { Dmg } from '../engine/damage-engine.js';
import { Guard } from '../engine/defence-engine.js';
import { Damage } from './damage-view.js';
import { damageSheet, lifeSheet, skillNames, solve } from '../calc/sheets.js';
import { buildWorkbook } from '../calc/export.js';

const c = { what: '', edits: {}, stamp: '', sheet: null, foe: '', foeLevel: 0 };
const show = (v, id) => {
  if (!Number.isFinite(v) || v >= (/^(fill|worth|n)$/.test(id) || /^p[A-Z]/.test(id) ? 1e6 : 1e12)) return '–';
  const a = Math.abs(v);
  return a >= 100
    ? Math.round(v).toLocaleString('en')
    : String(Math.round(v * (/^(sp|hs|sb)$/.test(id) || a < 1 ? 100 : 10)) / (/^(sp|hs|sb)$/.test(id) || a < 1 ? 100 : 10));
};
const plain = (v) => Math.round(v * 1000) / 1000;
const edits = () => (c.edits[c.what] ||= {});

function results() {
  const s = c.sheet;
  const v = solve(s, edits());
  for (const r of s.rows) if (r.f) v[r.id].forEach((x, i) => ($(`o-${r.id}-${i}`).textContent = show(x, r.id)));
  const main = v[s.main][0];
  const was = solve(s)[s.main][0];
  const diff = was ? (main / was - 1) * 100 : 0;
  const label = (id) => s.rows.find((r) => r.id === id).t.toLowerCase();
  $('c-res').innerHTML =
    `<p><b>${show(main)}</b><span>${label(s.main)}${Math.abs(diff) >= 0.05 ? `, ${diff > 0 ? '+' : '−'}${show(Math.abs(diff))}%` : ''}</span></p><p class="two"><b>${show(v[s.side][0])}</b><span>${label(s.side)}</span></p>`;
  $('c-back').disabled = !Object.keys(edits()).length;
}
function table() {
  const s = c.sheet;
  let n = 0;
  return `<thead><tr><th class="rn"></th><th>${esc(s.name)}</th>${s.heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${s.rows
    .map((r) => {
      n++;
      if (r.h) return `<tr class="h"><td class="rn">${n}</td><th colspan="${s.heads.length + 1}">${esc(r.h)}</th></tr>`;
      const cells = r.in
        ? r.in.map(
            (x, i) =>
              `<td class="in"><input type="text" inputmode="decimal" autocomplete="off" id="c-${r.id}-${i}" data-c="${r.id}" data-n="${i}" aria-label="${esc(r.t)}${s.heads[1] ? ', ' + s.heads[i] : ''}" value="${plain(edits()[r.id]?.[i] ?? x)}"></td>`,
          )
        : Array.from({ length: r.one ? 1 : s.heads.length }, (_, i) => `<td class="out" id="o-${r.id}-${i}"></td>`);
      while (cells.length < s.heads.length) cells.push('<td></td>');
      return `<tr data-row="${r.id}"${r.id === s.main ? ' class="end"' : ''}><td class="rn">${n}</td><th scope="row">${esc(r.t)}${r.u ? `, ${r.u}` : ''}</th>${cells.join('')}</tr>`;
    })
    .join('')}</tbody>`;
}

// When the build changed, or another one is open, start again from it
function fresh() {
  const stamp = app.S.cur + app.B.at;
  if (c.stamp !== stamp) Object.assign(c, { stamp, edits: {} });
}
export function calculator() {
  const { B } = app;
  const el = $('v-calc');
  if (!Dmg.ready() || !Guard.ready())
    return void (el.innerHTML = `<div class="op"><p class="sub">${app.dFail || app.gFail ? 'The numbers did not load. Reload the page to try again.' : 'Loading the numbers.'}</p></div>`);
  fresh();
  const keys = skillNames(B);
  const able = B.skills.map((s, i) => [keys[i], damageSheet(B, i)]).filter((x) => x[1]);
  if (c.what !== 'life' && !able.some((x) => x[0] === c.what)) c.what = able.find((x) => x[0] === keys[Damage.main(B)])?.[0] || 'life';
  c.sheet = c.what === 'life' ? lifeSheet(B) : able.find((x) => x[0] === c.what)[1];
  const foes = app.X?.monsters || [];
  el.innerHTML = `<div class="op"><div class="c-top"><label class="lab">Work out<select id="c-what">${opts([...able.map(([n]) => [n, `Damage: ${n}`]), ['life', 'Life and defence']], c.what)}</select></label></div>
<div id="c-res" role="status"></div><p id="c-fx">Tap a row to see how it is worked out. You can change the coloured cells.</p>
<div class="scrl"><table class="calc" id="c-tb">${table()}</table></div>
${c.sheet.unknown?.length ? `<details><summary>${c.sheet.unknown.length} ${c.sheet.unknown.length === 1 ? 'line is' : 'lines are'} not counted</summary><ul>${c.sheet.unknown.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}
${c.sheet.never?.length ? `<p class="sub">${c.sheet.never.join(' and ')} damage cannot kill you.</p>` : ''}</div>
<div class="op"><h2>Fight a monster</h2><p class="sub">Fills in its armour and resistances, or how hard it hits you.</p>
<div class="fg"><label class="lab wide2">Monster<input type="text" id="c-foe" list="foes" value="${esc(c.foe)}" autocomplete="off" placeholder="Start typing a name"></label><label class="lab">Its level<input type="number" id="c-fl" min="1" max="100" inputmode="numeric" value="${c.foeLevel || B.level}"></label><button data-act="cfoe">Fill in</button></div>
<datalist id="foes">${[...new Set(foes.map((m) => m.n))].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
<div class="row c-do"><button id="c-back" data-act="cback">Back to my build</button><button class="go" data-act="cxlsx">Save as Excel file</button><button data-act="ctsv">Copy for Google Sheets</button></div></div>`;
  results();
  $('c-what').onchange = (e) => {
    c.what = e.target.value;
    calculator();
    $('c-what').focus({ preventScroll: true });
  };
  $('c-tb').oninput = (e) => {
    const { c: id, n } = e.target.dataset;
    if (!id) return;
    const row = c.sheet.rows.find((r) => r.id === id);
    const v = parseFloat(e.target.value.replace(',', '.'));
    const cur = (edits()[id] ||= [...row.in]);
    cur[+n] = Number.isFinite(v) ? v : 0;
    results();
  };
  $('c-tb').onclick = (e) => {
    const tr = e.target.closest('tr[data-row]');
    if (!tr) return;
    for (const x of $('c-tb').querySelectorAll('[aria-selected]')) x.removeAttribute('aria-selected');
    tr.setAttribute('aria-selected', 'true');
    const r = c.sheet.rows.find((x) => x.id === tr.dataset.row);
    $('c-fx').innerHTML = `<b>${esc(r.t)}</b> ${r.f ? '= ' + esc(r.how) : 'is a number you can change.'}`;
  };
}

export function fight(name, level) {
  const m = app.X?.monsters.find((x) => x.n.toLowerCase() === name.trim().toLowerCase());
  if (!m) return toast('No monster has that exact name. Pick one from the list');
  c.foe = m.n;
  c.foeLevel = level;
  const e = edits();
  const cols = c.sheet.heads.length;
  const put = (id, v) => c.sheet.rows.some((r) => r.id === id) && (e[id] = Array(cols).fill(v));
  const X = app.X.table;
  put('ar', Math.round(X.ar[level - 1] * m.ar));
  ['Fire', 'Cold', 'Lightning', 'Chaos'].forEach((t, i) => put('res' + t, m.r[i]));
  if (c.what === 'life') {
    delete e.ar;
    put('acc', Dmg.table('acc')[level - 1]);
    put('hz', Math.round(X.dmg[level - 1] * m.dmg * 10) / 10);
  }
  calculator();
  toast(`${m.n}, level ${level}. The changed cells are filled in`);
}

const file = (name) => name.replace(/[^\w\- ]/g, '').trim() || 'build';
Object.assign(act, {
  cback() {
    c.edits[c.what] = {};
    calculator();
  },
  cfoe: () => fight($('c-foe').value, num($('c-fl').value, 1, 100, app.B.level)),
  cxlsx() {
    fresh();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(buildWorkbook(app.B, c.edits));
    a.download = `${file(app.B.name)}.xlsx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast('Saved in your downloads');
  },
  ctsv() {
    const v = solve(c.sheet, edits());
    const rows = c.sheet.rows.map((r) => (r.h ? [r.h] : [r.t + (r.u ? `, ${r.u}` : ''), ...v[r.id].map(plain), r.how || '']));
    clip([[c.sheet.name, ...c.sheet.heads], ...rows].map((r) => r.join('\t')).join('\n'), 'Copied. Paste it into Google Sheets or Excel');
  },
});

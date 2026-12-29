// What did you just get: gems, items and the bag, with the best use first.
import { app } from '../core/app.js';
import { cleanItem } from '../core/clean.js';
import { esc, opts } from '../core/dom.js';
import { Ideas } from '../engine/ideas.js';
import { Rules } from '../engine/rules.js';

const G = Rules.G;
const R = Rules;
export const wantAttr = () => {
  const T = R.totals(app.B),
    { need } = R.check(app.B, T),
    l = [need.s[0] - T.s, need.d[0] - T.d, need.i[0] - T.i],
    m = Math.max(...l);
  if (m > 0) return l.indexOf(m);
  const main = R.BASE[app.B.cls],
    o = [T.s - main[0] * 3, T.d - main[1] * 3, T.i - main[2] * 3];
  return main[0] === main[1] && main[0] > main[2] ? (T.s <= T.d ? 0 : 1) : main.indexOf(Math.max(...main));
};
export const ans = (l, bag) =>
  l
    .map((x, i) => {
      const j = app.ACTS.push({ ...x, bag }) - 1;
      return `<div class="ir${i ? '' : ' best'}"><div>${i ? '' : `<span class="tagb">${x.no ? 'Verdict' : x.later ? 'Best plan' : 'Best'}</span>`}<b>${esc(x.t)}</b>${x.tag ? `<em>${esc(x.tag)}</em>` : ''}<small>${esc(x.d)}</small></div>${x.do && !(bag != null && x.later) ? `<button${i || x.later ? '' : ' class="go"'} data-act="do" data-j="${j}">${esc(x.btn)}</button>` : ''}</div>`;
    })
    .join('');
export const solve = (x) =>
  x.k === 'skill'
    ? Ideas.gem(app.B, x.l)
    : x.k === 'spirit'
      ? Ideas.gem(app.B, x.l, true)
      : x.k === 'support'
        ? Ideas.support(app.B, x.l)
        : x.k === 'rune'
          ? Ideas.rune(app.B, x.n)
          : Ideas.item(app.B, x.it);
export const label = (x) =>
  x.k === 'skill'
    ? `Uncut Skill Gem, level ${x.l}`
    : x.k === 'spirit'
      ? `Uncut Spirit Gem, level ${x.l}`
      : x.k === 'support'
        ? `Uncut Support Gem, level ${x.l}`
        : x.k === 'rune'
          ? x.n
          : R.item(x.it)?.name || 'Item';
export const none = (k) =>
  `<p class="sub">${k === 'rune' ? 'Nothing you wear can take this rune yet. Keep it.' : k === 'spirit' ? 'Nothing in this build uses it yet. Keep it, or add an always-on skill first.' : 'No good place for it in this build yet. Keep it, and this answer will change as your build does.'}</p>`;
export const KINDS = [
  'One Hand Sword',
  'Two Hand Sword',
  'One Hand Mace',
  'Two Hand Mace',
  'Dagger',
  'Spear',
  'Quarterstaff',
  'Bow',
  'Crossbow',
  'Wand',
  'Sceptre',
  'Staff',
  'Helmet',
  'Body Armour',
  'Gloves',
  'Boots',
  'Belt',
  'Amulet',
  'Ring',
  'Tower Shield',
  'Crest Shield',
  'Targe',
  'Buckler',
  'Focus',
];
export const WEAP = (t) => G.bases.find((b) => b.t === t)?.w;
export const FIELDS = [
  ['life', 'Life', '+# to maximum Life'],
  ['fire', 'Fire resistance %', '+#% to Fire Resistance'],
  ['cold', 'Cold resistance %', '+#% to Cold Resistance'],
  ['ltn', 'Lightning resistance %', '+#% to Lightning Resistance'],
  ['chaos', 'Chaos resistance %', '+#% to Chaos Resistance'],
  ['mana', 'Mana', '+# to maximum Mana'],
  ['str', 'Strength', '+# to Strength'],
  ['dex', 'Dexterity', '+# to Dexterity'],
  ['int', 'Intelligence', '+# to Intelligence'],
  ['spi', 'Spirit', '+# to Spirit'],
  ['mov', 'Movement speed %', '#% increased Movement Speed'],
];
export const val = (k) => {
  const v = parseFloat(String(app.found[k] ?? '').replace(',', '.'));
  return Number.isFinite(v) ? v : 0;
};
export function readItem() {
  const t = app.found.type;
  if (!t) return 'Choose what kind of item it is.';
  const base = G.bases.find((b) => b.t === t),
    it = {
      k: 'r',
      n: base.t + '|' + base.n,
      t:
        String(app.found.name || '')
          .trim()
          .slice(0, 60) || 'New ' + t,
      m: [],
      r: [],
    };
  if (base.w) {
    const lo = val('lo'),
      hi = val('hi') || lo,
      s = val('aps');
    if (!hi || !s) return 'Fill in the physical damage and the attacks per second. Both are on the item.';
    if (hi < lo) return 'The second damage number should be the higher one.';
    it.d = ((lo + hi) / 2 + (val('elo') + (val('ehi') || val('elo'))) / 2) * s;
    it.w = [lo, hi, val('elo'), val('ehi') || val('elo'), s, val('crit')];
  } else if (ARM(t)) it.a = [val('ar'), val('ev'), val('es'), SHD(t) ? val('bl') : 0];
  for (const [k, , x] of FIELDS) if (val(k)) it.m.push({ x: x.replace('+#', (val(k) < 0 ? '' : '+') + val(k)).replace('#', val(k)), p: 2, g: 'own ' + k });
  for (const x of app.found.extra || []) it.m.push({ x, p: 2, g: 'own ' + x.slice(0, 70) });
  if (app.found.base && G.base.has(t + '|' + app.found.base)) it.n = t + '|' + app.found.base;
  return cleanItem(it);
}
export const ARM = (t) => /Helmet|Body Armour|Gloves|Boots|Shield|Targe|Buckler|Focus/.test(t);
export const SHD = (t) => /Shield|Targe|Buckler/.test(t);
export function panel() {
  if (!app.found) return '';
  const f = app.found,
    inp = (k, l) =>
      `<label class="lab">${l}<input type="text" inputmode="decimal" id="f-${k}" data-fk="${k}" value="${esc(f[k] ?? '')}" autocomplete="off"></label>`;
  if (f.k === 'item')
    return `<div class="found" id="found"><h3>What does the item say?</h3><div class="fg"><label class="lab wide2">Kind<select id="f-type" data-fk="type"><option value="">Choose one</option>${opts(
      KINDS.map((k) => [k, k]),
      f.type,
    )}</select></label>${
      f.type
        ? `<label class="lab wide2">Name, if you like<input type="text" id="f-name" data-fk="name" maxlength="60" value="${esc(f.name || '')}" autocomplete="off"></label>${
            WEAP(f.type)
              ? inp('lo', 'Physical damage, low') +
                inp('hi', 'Physical damage, high') +
                inp('aps', 'Attacks per second') +
                inp('crit', 'Critical hit chance %') +
                inp('elo', 'Elemental damage, low') +
                inp('ehi', 'Elemental damage, high')
              : (ARM(f.type) ? inp('ar', 'Armour') + inp('ev', 'Evasion') + inp('es', 'Energy shield') + (SHD(f.type) ? inp('bl', 'Block %') : '') : '') +
                FIELDS.filter((x) => x[0] !== 'mov' || f.type === 'Boots')
                  .map((x) => inp(x[0], x[1]))
                  .join('')
          }`
        : ''
    }</div>${f.type ? `<p class="sub">Leave empty what the item does not have.${f.extra?.length ? ` I also keep these lines: ${esc(f.extra.join('. '))}.` : ''}</p>` : ''}${f.err ? `<p class="err">${esc(f.err)}</p>` : ''}<div class="row">${f.type ? '<button class="go" data-act="judge">Is it better?</button>' : ''}<button data-act="shut">Close</button></div>${f.res ? `<div id="ans" role="status">${ans(Ideas.item(app.B, f.res)) || none('item')}</div><div class="row"><button data-act="bag">Keep it in my bag</button></div>` : ''}</div>`;
  const lv = f.k === 'support' ? [1, 2, 3, 4, 5] : Array.from({ length: f.k === 'spirit' ? 17 : 20 }, (_, i) => i + (f.k === 'spirit' ? 4 : 1)),
    a = solve(f);
  return `<div class="found" id="found"><h3>${f.k === 'support' ? 'Uncut Support Gem' : f.k === 'spirit' ? 'Uncut Spirit Gem' : 'Uncut Skill Gem'}</h3><p class="lab">Which level is on it?</p><div class="lvls">${lv.map((l) => `<button data-act="lv" data-l="${l}" aria-pressed="${l === f.l}">${l}</button>`).join('')}</div><div id="ans" role="status">${ans(a) || none(f.k)}</div><div class="row"><button data-act="bag">Keep it in my bag</button><button data-act="shut">Close</button></div></div>`;
}

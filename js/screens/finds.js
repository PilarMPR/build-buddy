// What did you just get: gems, items and the bag, with the best use first.
import { app } from '../core/app.js';
import { cleanItem } from '../core/clean.js';
import { esc, opts } from '../core/dom.js';
import { Ideas } from '../engine/ideas.js';
import { Loot } from '../engine/loot.js';
import { Match } from '../engine/match.js';
import { Rules } from '../engine/rules.js';
import { Stats } from '../engine/stats.js';
import { Things } from '../engine/things.js';
import { atOnce, later } from './later.js';
import { useHTML } from './uses.js';

const G = Rules.G;
const R = Rules;
export const wantAttr = (b = app.B) => {
  const T = R.totals(b),
    { need } = R.check(b, T),
    l = [need.s[0] - T.s, need.d[0] - T.d, need.i[0] - T.i],
    m = Math.max(...l);
  if (m > 0) return l.indexOf(m);
  const main = R.BASE[b.cls],
    o = [T.s - main[0] * 3, T.d - main[1] * 3, T.i - main[2] * 3];
  return main[0] === main[1] && main[0] > main[2] ? (T.s <= T.d ? 0 : 1) : main.indexOf(Math.max(...main));
};
export const ans = (l, bag) =>
  l
    .map((x, i) => {
      const j = app.ACTS.push({ ...x, bag }) - 1;
      const tagb = x.mark
        ? `<span class="tagb off">${esc(x.mark)}</span>`
        : i
          ? ''
          : `<span class="tagb">${x.no ? 'Verdict' : x.later ? 'Best plan' : 'Best'}</span>`;
      const quality =
        x.y && bag == null
          ? `<label class="lab">${x.y.know ? 'Quality now' : 'Quality it has now'}<input type="number" id="ql-${x.y.s}" data-ql="${x.y.s}" min="0" max="${x.y.max}" inputmode="numeric" value="${x.y.now}"></label>`
          : '';
      return `<div class="ir${i ? '' : ' best'}${x.do || x.craft || quality ? '' : ' one'}"><div>${tagb}<b>${esc(x.t)}</b>${x.tag ? `<em>${esc(x.tag)}</em>` : ''}${x.e ? `<em class="up">${esc(x.e)}</em>` : ''}<small>${esc(x.d)}</small></div>${quality}${x.do && !(bag != null && x.later) ? `<button${i || x.later ? '' : ' class="go"'} data-act="do" data-j="${j}">${esc(x.btn)}</button>` : x.craft ? `<button${i ? '' : ' class="go"'} data-act="craft" data-w="${bag ?? 'found'}">Craft</button>` : ''}</div>`;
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
          : judged(x.it);
// Every answer for the item that is open
export const judged = (it) => atOnce('all ' + JSON.stringify(it), () => Loot.judge(app.B, it));
// Only the first answer, for lists. See later.js
export function* firstOf(x) {
  return x.k === 'item' ? yield* Loot.judgeSteps(app.B, x.it, true) : solve(x).slice(0, 1);
}
export const label = (x) =>
  x.k === 'skill'
    ? `Uncut Skill Gem, level ${x.l}`
    : x.k === 'spirit'
      ? `Uncut Spirit Gem, level ${x.l}`
      : x.k === 'support'
        ? `Uncut Support Gem, level ${x.l}`
        : x.k === 'rune' || x.k === 'find'
          ? x.n
          : R.item(x.it)?.name || 'Item';
export const none = (k) =>
  `<p class="sub">${k === 'rune' ? 'Nothing you wear can take this rune yet. Keep it.' : k === 'spirit' ? 'Nothing in this build uses it yet. Keep it, or add an always-on skill first.' : 'No good place for it in this build yet. Keep it, and this answer will change as your build does.'}</p>`;
export const RARITY = ['Normal', 'Magic', 'Rare'];
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : /x$/.test(w) ? 'es' : 's'}`;
// An item with the side of every stat, in the same card as on the Gear screen
// With edit, each stat can be taken off again. "does" says what a stat does for this build
export function card(it, edit, does) {
  const x = R.item(it);
  if (it.k === 'u')
    return `<article class="slot card1"><p class="lab">Unique ${esc(x.type.toLowerCase())}</p><h3 class="u">${esc(x.name)}</h3><ul>${[...x.imp, ...x.lines].map((l) => `<li><span>${esc(R.mid(l))}</span></li>`).join('')}</ul></article>`;
  const d = R.dps(x);
  const side = (m) => (m.p === 1 ? 'prefix' : m.p === 0 ? 'suffix' : /^fixed /.test(m.g) ? 'built in' : '');
  const stats = [...(it.h || []), ...(it.m || [])];
  const free = [1, 0].map((p) => Math.max(0, Stats.cap(it) - Stats.count(it, p)));
  const open = stats.some((m) => m.p === 2 && !/^fixed /.test(m.g));
  const nums = (x.a || []).map((v, i) => (v ? `${['Armour', 'Evasion', 'Energy Shield', 'Block'][i]} ${v}${i === 3 ? '%' : ''}` : '')).filter(Boolean);
  return `<article class="slot card1"><p class="lab">${esc([it.q == null ? x.type : `${RARITY[it.q]} ${x.type.toLowerCase()}`, it.b && x.base.n !== x.name && x.base.n, it.i && `item level ${it.i}`, it.c && 'corrupted'].filter(Boolean).join(', '))}</p><h3 class="${['', 'm', 'r'][it.q ?? 2]}">${esc(x.name)}</h3>${nums.length ? `<p class="lab">${nums.join(', ')}</p>` : ''}${d ? `<p class="dps">${Math.round(d * 10) / 10} damage per second</p>` : ''}
<ul>${x.imp.map((l) => `<li><span>${esc(l)}</span><span class="lab">built in</span></li>`).join('')}${stats.map((m, i) => `<li><span>${esc(m.x)}${does?.get(m.x) ? `<em>${esc(does.get(m.x))}</em>` : ''}</span><span class="lab">${side(m)}</span>${edit && !/^fixed /.test(m.g) ? `<button class="un" data-act="crdrop" data-i="${i}" aria-label="Remove ${esc(m.x)}">×</button>` : ''}</li>`).join('')}</ul>${it.c ? '<p class="lab">Nothing can be added, because it is corrupted</p>' : stats.length && !open && it.q != null ? `<p class="lab">${free[0] + free[1] ? `Room for ${[free[0] && plural(free[0], 'prefix'), free[1] && plural(free[1], 'suffix')].filter(Boolean).join(' and ')}` : 'No room for more stats'}</p>` : ''}</article>`;
}
// What it goes with in the build, and what to look for next
function goes(it, bag) {
  const x = R.item(it);
  if (!Loot.uses(app.B, x.type)) return '';
  const id = JSON.stringify(it);
  const row = (o) => {
    const j = o.do && app.ACTS.push({ do: o.do, keep: true }) - 1;
    return `<div class="ir${o.do ? '' : ' one'}"><div><span class="tagb${o.miss ? ' off' : ''}">${o.miss || o.tag || 'Fits'}</span><b>${esc(o.name)}</b><small>${esc(o.d)}</small></div>${o.do ? `<button data-act="do" data-j="${j}">Add it</button>` : ''}</div>`;
  };
  const kind = x.type.toLowerCase();
  return `<h3>What it goes with</h3>${later(
    'goes ' + id,
    () => Match.combosSteps(app.B, it),
    (l) => l.map(row).join('') || '<p class="sub">None of its stats work together with something special in your build. It only counts for what it gives.</p>',
  )}${later(
    'next ' + id,
    () => Match.nextSteps(app.B, it),
    (n) =>
      `<h3>What to look for next</h3><p class="sub">${n.here ? 'It still has room. These stats would help you most on it' : `The best stats for you on another ${esc(kind)}`}.</p>${wishes(n.l)}`,
    '',
    '',
  )}`;
}
// Stats to hope for, with what each would do
export const wishes = (l) => `<ul class="wish">${l.map((o) => `<li>${esc(o.x)}${o.e ? `<em>${esc(o.e)}</em>` : ''}</li>`).join('')}</ul>`;
// Everything the app knows about one item: its stats, the answer, what it goes with and what to look for next
function about(it, where, extra = '') {
  const bag = where === 'found' ? undefined : where;
  const slot = Loot.uses(app.B, R.item(it).type) && Loot.place(app.B, it)?.s;
  const shown =
    slot && it.k === 'r'
      ? later(
          'each ' + JSON.stringify(it),
          () => Match.eachSteps(app.B, it, slot),
          (does) => card(it, false, does),
          card(it),
          card(it),
        )
      : card(it);
  return `<div class="about"><div>${shown}${it.k === 'r' ? askSide(it, where) : ''}${extra}</div><div>${ans(judged(it), bag) || none('item')}${goes(it, bag)}</div></div>`;
}
// Some stats can be a prefix or a suffix. Only the game shows which, so the player says it
export function askSide(it, where) {
  const { ask } = Stats.read(it);
  if (!ask.length) return '';
  const name = (o) => (o.p ? 'Prefix' : 'Suffix') + (o.with.length ? `, one stat with “${o.with.join('” and “')}”` : '');
  const a = ask[0];
  return `<div class="ir one"><div><b>${esc(a.x)}</b><em>one question</em><small>Is this a prefix or a suffix? On a computer, hold Alt over the item in the game to see it.</small><div class="row">${a.opts.map((o, i) => `<button data-act="side" data-w="${where}" data-o="${i}">${esc(name(o))}</button>`).join('')}</div></div></div>`;
}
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
  'Talisman',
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
  'Quiver',
  'Jewel',
  'Flask',
  'Charm',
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
const FEW = /Quiver|Jewel|Flask|Charm/; // their stats are typed as lines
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
  const own = G.base.get(t + '|' + app.found.base);
  if (own) Object.assign(it, { n: t + '|' + own.n, b: 1 });
  if (val('ilvl') >= 1) it.i = Math.min(100, Math.round(val('ilvl')));
  if (/^[012]$/.test(app.found.q ?? '')) it.q = +app.found.q;
  if (app.found.c) it.c = 1;
  // The form has no box for quality and sockets, so what is known about them stays
  const { type, y, o } = app.found.keep || {};
  if (type === t) Object.assign(it, y != null && { y }, o != null && { o });
  for (const [k, , x] of FIELDS) if (val(k)) it.m.push(Stats.line(x.replace('+#', (val(k) < 0 ? '' : '+') + val(k)).replace('#', val(k))));
  for (const l of String(app.found.more || '').split('\n')) {
    const x = Stats.tidy(l).slice(0, 200);
    if (!x) continue;
    // The armour or damage numbers above already include these, so they are kept apart and never counted twice
    if (Stats.local(x, own || base)) (it.h ||= []).push(Stats.line(x));
    else it.m.push(Stats.line(x, app.found.fixed?.includes(x)));
  }
  return cleanItem(Stats.read(it).it);
}
export const lost = (it) => {
  const l = Stats.read(it).lost;
  return l.length
    ? `<p class="sub">I do not know ${l.length === 1 ? 'this stat' : 'these stats'}, so check the numbers and the spelling: ${esc(l.join('. '))}.</p>`
    : '';
};
export const ARM = (t) => /Helmet|Body Armour|Gloves|Boots|Shield|Targe|Buckler|Focus/.test(t);
export const SHD = (t) => /Shield|Targe|Buckler/.test(t);
// An item copied in the game. The text is read as soon as it is pasted
const pasteBox = (f) =>
  `<div class="found" id="found"><h3>Paste an item from the game</h3><ol class="how3"><li><b>Copy it in the game</b><p class="sub">Point at the item and press Ctrl+Alt+C. The game must be in English.</p></li><li><label for="f-paste"><b>Paste it here</b></label><textarea id="f-paste" rows="4" maxlength="20000" spellcheck="false" autocomplete="off"></textarea>${f.err ? `<p class="err" role="alert">${esc(f.err)}</p>` : ''}<div class="row"><button class="go" data-act="paread">Read it</button><button data-act="shut">Close</button></div></li></ol></div>`;
const AGAIN = { uni: 'Another unique item', rune: 'Another rune', paste: 'Paste another' };
const again = (k = 'paste') => `<button data-act="got" data-k="${k}">${AGAIN[k]}</button><button data-act="shut">Close</button>`;
function pasted(f) {
  const it = f.res;
  const own = it.k === 'r';
  const unsure = own && Stats.read(it).lost.length;
  const extra = `${f.notes.map((n) => `<p class="sub">${esc(n)}</p>`).join('')}${
    unsure && f.bag == null ? `<p class="sub">I could not tell what every stat is. Copy the item with Ctrl+Alt+C, and the game says it.</p>` : ''
  }`;
  return `<div class="found" id="found"><h3 class="vh">What to do with it</h3><div id="ans" role="status">${about(it, f.bag ?? 'found', extra)}</div><div class="row">${
    f.bag == null
      ? `<button data-act="bag">Keep it in my bag</button>${own && KINDS.includes(R.item(it).type) ? '<button data-act="pafix">Correct the numbers</button>' : ''}${again(f.from)}`
      : '<button data-act="shut">Close</button>'
  }</div></div>`;
}
export function panel() {
  if (!app.found) return '';
  // Something in the bag that is open here can change or go while it is open
  if (app.found.bag != null) {
    const x = app.B.bag[app.found.bag];
    if (app.found.k === 'find') {
      if (x?.k === 'find' && x.n === app.found.n) return useHTML(app.found, (l) => ans(l, app.found.bag), '<button data-act="shut">Close</button>');
      app.found = null;
      return '';
    }
    if (x?.k !== 'item' || R.item(x.it)?.name !== R.item(app.found.res)?.name) {
      app.found = null;
      return '';
    }
    app.found.res = x.it;
  }
  const f = app.found,
    inp = (k, l) =>
      `<label class="lab">${l}<input type="text" inputmode="decimal" id="f-${k}" data-fk="${k}" value="${esc(f[k] ?? '')}" autocomplete="off"></label>`;
  if (f.k === 'paste') return pasteBox(f);
  if (f.pasted) return pasted(f);
  if (f.k === 'item')
    return `<div class="found" id="found"><h3>What does the item say?</h3><div class="fg"><label class="lab wide2">Kind<select id="f-type" data-fk="type"><option value="">Choose one</option>${opts(
      KINDS.map((k) => [k, k]),
      f.type,
    )}</select></label>${
      f.type
        ? `<label class="lab wide2">Item type<select id="f-base" data-fk="base"><option value="">I do not know</option>${opts(
            G.bases
              .filter((b) => b.t === f.type)
              .map((b) => [b.n, b.n])
              .sort((a, b) => a[0].localeCompare(b[0])),
            f.base,
          )}</select></label><label class="lab wide2">Name, if you like<input type="text" id="f-name" data-fk="name" maxlength="60" value="${esc(f.name || '')}" autocomplete="off"></label><label class="lab">Rarity<select id="f-q" data-fk="q"><option value="">Choose one</option>${opts(
            RARITY.map((r, i) => [String(i), r]),
            f.q,
          )}</select></label>${inp('ilvl', 'Item level')}${
            WEAP(f.type)
              ? inp('lo', 'Physical damage, low') +
                inp('hi', 'Physical damage, high') +
                inp('aps', 'Attacks per second') +
                inp('crit', 'Critical hit chance %') +
                inp('elo', 'Elemental damage, low') +
                inp('ehi', 'Elemental damage, high')
              : (ARM(f.type) ? inp('ar', 'Armour') + inp('ev', 'Evasion') + inp('es', 'Energy shield') + (SHD(f.type) ? inp('bl', 'Block %') : '') : '') +
                FIELDS.filter((x) => !FEW.test(f.type) && (x[0] !== 'mov' || f.type === 'Boots'))
                  .map((x) => inp(x[0], x[1]))
                  .join('')
          }<label class="lab all">Other stats, one on each line<textarea id="f-more" data-fk="more" rows="3" maxlength="1500" placeholder="For example: 12% increased Rarity of Items found">${esc(f.more || '')}</textarea></label><label class="ck all"><input type="checkbox" id="f-c" data-fk="c"${f.c ? ' checked' : ''}><span>It is corrupted</span></label>`
        : ''
    }</div>${f.type ? `<p class="sub">Leave empty what the item does not have. The item type, rarity and item level tell which stats it can still get.</p>` : ''}${f.err ? `<p class="err">${esc(f.err)}</p>` : ''}<div class="row">${f.type ? '<button class="go" data-act="judge">Is it better?</button>' : ''}<button data-act="shut">Close</button></div>${f.res ? `<div id="ans" role="status">${about(f.res, 'found', `${lost(f.res)}${(f.res.q == null || !f.res.i) && !/^(Flask|Charm|Quiver|Jewel)\|/.test(f.res.n) ? '<p class="sub">Fill in the rarity and item level too, and I can say if it is worth crafting on.</p>' : ''}`)}</div><div class="row"><button data-act="bag">Keep it in my bag</button></div>` : ''}</div>`;
  if (f.k === 'find')
    return useHTML(
      f,
      (l) => ans(l),
      `<button data-act="bag">Keep it in my bag</button><button data-act="got" data-k="find" data-g="${Things.get(f.n, app.X)?.k || ''}">Another one</button><button data-act="shut">Close</button>`,
    );
  if (f.k === 'rune')
    return `<div class="found" id="found"><h3>${esc(f.n)}</h3><div id="ans" role="status">${ans(solve(f)) || none('rune')}</div><div class="row"><button data-act="bag">Keep it in my bag</button>${again(f.from && 'rune')}</div></div>`;
  const lv = f.k === 'support' ? [1, 2, 3, 4, 5] : Array.from({ length: f.k === 'spirit' ? 17 : 20 }, (_, i) => i + (f.k === 'spirit' ? 4 : 1)),
    a = solve(f);
  return `<div class="found" id="found"><h3>${f.k === 'support' ? 'Uncut Support Gem' : f.k === 'spirit' ? 'Uncut Spirit Gem' : 'Uncut Skill Gem'}</h3><p class="lab">Which level is on it?</p><div class="lvls">${lv.map((l) => `<button data-act="lv" data-l="${l}" aria-pressed="${l === f.l}">${l}</button>`).join('')}</div><div id="ans" role="status">${ans(a) || none(f.k)}</div><div class="row"><button data-act="bag">Keep it in my bag</button><button data-act="shut">Close</button></div></div>`;
}

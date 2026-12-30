// Reading a picture. Claude does the reading in its own app, and the answer is pasted here and checked against the game data.
import { app } from '../core/app.js';
import { change, lastUndo, toast } from '../core/change.js';
import { BAG_MAX, cleanItem } from '../core/clean.js';
import { $, esc, opts } from '../core/dom.js';
import { Photo } from '../engine/photo.js';
import { Rules } from '../engine/rules.js';
import { loot } from './loot.js';
import { FIELDS, firstOf } from './finds.js';
import { later } from './later.js';

const G = Rules.G;
const R = Rules;
export const TO = (r) => {
  const x = R.item(r.it);
  return [
    ['', 'Put it in my bag'],
    ...R.slotsOf(app.B)
      .filter((s) => s.types.includes(x.type))
      .map((s) => [s.id, `Wear it: ${s.name.toLowerCase()}`]),
  ];
};
export function photoBox() {
  if (!app.shot) return '';
  if (app.shot.st === 'ask') return askBox();
  const again = '<button data-act="photo">Read another picture</button>';
  if (app.shot.st === 'err')
    return `<div class="found" role="status"><h3>That did not work</h3><p>${esc(app.shot.t)}</p><div class="row">${again}<button data-act="pshut">Close</button></div></div>`;
  const r = app.shot.r,
    todo = r.rows.filter((x) => x.k !== 'same'),
    same = r.rows.filter((x) => x.k === 'same'),
    on = todo.filter((x) => x.on).length;
  return `<div class="found" id="shotr"><h3>${todo.length ? 'Is this right?' : same.length ? 'Your build already has this' : 'I found nothing to fill in'}</h3>${r.sum ? `<p class="sub">${esc(r.sum)}</p>` : ''}${r.rows
    .map((x, i) =>
      x.k === 'same'
        ? ''
        : `<div class="pr"><label class="ck"><input type="checkbox" id="p-${i}" data-pr="${i}" data-pk="on"${x.on ? ' checked' : ''}><span><b>${esc(x.t)}</b>${x.e ? `<em>${esc(x.e)}</em>` : ''}<small>${esc(x.d)}</small></span></label>${x.k === 'skill' ? `<label class="lab pl">Gem level<input type="number" inputmode="numeric" min="1" max="40" id="pl-${i}" data-pr="${i}" data-pk="l" value="${x.l || Math.min(20, R.bestLevel(x.n, app.B.level))}"></label>` : ''}${
            x.k === 'item'
              ? `<div class="po"><label class="lab">Where does it go?<select id="pt-${i}" data-pr="${i}" data-pk="to">${opts(TO(x), x.to)}</select></label>${x.it.k === 'r' && x.it.t ? `<button data-act="pedit" data-i="${i}">Correct the numbers</button>` : ''}</div>${later(
                  JSON.stringify({ k: 'item', it: x.it }),
                  () => firstOf(x),
                  ([a]) => (a ? `<p class="pv">${esc(a.t)}. ${esc(a.d)}</p>` : ''),
                )}`
              : ''
          }</div>`,
    )
    .join('')}
${same.length ? `<p class="sub">Already in your build: ${esc(same.map((x) => x.t).join(', '))}.</p>` : ''}${r.miss.length ? `<p class="sub">I could not match these to the game data, so I left them out: ${esc(r.miss.join(', '))}.</p>` : ''}${r.unclear.length ? `<p class="sub">Hard to read: ${esc(r.unclear.join('. '))}</p>` : ''}${r.notes.map((x) => `<p class="sub">${esc(x)}</p>`).join('')}
<div class="row">${todo.length ? `<button class="go" data-act="pfill"${on ? '' : ' disabled'}>${on ? `Fill in ${on === 1 ? 'this one' : `these ${on}`}` : 'Tick something first'}</button>` : ''}${again}<button data-act="pshut">Close</button></div></div>`;
}
export function askBox() {
  const s = app.shot;
  return `<div class="found" id="shotr"><h3>Read a photo with Claude</h3><p class="sub">Works for an item, your skills or your character screen. Claude reads the picture in its own app, and you bring the answer back here.</p><ol class="how3"><li><b>Copy the instructions</b><div class="row"><button class="go" data-act="pcopy">Copy instructions</button></div></li><li><b>Send them to Claude with your picture</b><div class="row"><a class="btn" href="https://claude.ai/new" target="_blank" rel="noopener">Open Claude</a></div></li><li><label for="shot-a"><b>Paste Claude's answer here</b></label><textarea id="shot-a" rows="4" spellcheck="false" autocomplete="off"></textarea>${s.err ? `<p class="err">${esc(s.err)}</p>` : ''}<div class="row"><button class="go" data-act="pread">Fill in my build</button><button data-act="pshut">Close</button></div></li></ol></div>`;
}
export function readAnswer(t) {
  const a = t.indexOf('{'),
    z = t.lastIndexOf('}');
  let j = null;
  try {
    j = JSON.parse(t.slice(a, z + 1));
  } catch {}
  app.found = null;
  app.shot =
    j && typeof j === 'object'
      ? { st: 'ok', r: Photo.match(j, app.B) }
      : { st: 'ask', err: 'That is not a complete answer. Copy all of it, from the first { to the last }.' };
  loot();
  $('shotr')?.scrollIntoView({ block: 'nearest' });
}
export function fillShot() {
  const l = app.shot.r.rows.filter((x) => x.on && x.k !== 'same');
  if (!l.length) return;
  let lost = 0,
    full = 0;
  const sk = l.filter((x) => x.k === 'skill'),
    worn = l.filter((x) => x.k === 'item' && x.to),
    last = sk.length ? { k: 'skill', n: sk[0].n } : worn.length ? { k: 'gear', s: worn[0].to } : l.some((x) => x.k === 'lvl') ? { k: 'level' } : undefined;
  app.shot = null;
  change(
    () => {
      for (const x of l) {
        if (x.k === 'cls') {
          app.B.cls = x.cls;
          app.B.sub = R.CLASSES[x.cls][0];
          app.B.tree = app.B.tree.filter((z) => !G.node.get(z).a);
          const n = app.B.tree.length;
          R.prune(app.B);
          lost += n - app.B.tree.length;
        }
        if (x.k === 'sub' && R.CLASSES[app.B.cls].includes(x.sub)) {
          app.B.sub = x.sub;
          app.B.tree = app.B.tree.filter((z) => !G.node.get(z).a);
          R.prune(app.B);
        }
        if (x.k === 'lvl') {
          if (x.l < 60 !== app.B.level < 60 && !app.B.done.length) app.B.quest = x.l >= 60;
          R.setLevel(app.B, x.l);
        }
      }
      for (const x of l) {
        if (x.k === 'skill') {
          const o = app.B.skills.find((s) => s.n === x.n),
            lv = x.l || Math.min(20, R.bestLevel(x.n, app.B.level));
          if (o) {
            o.l = lv;
            if (x.sup) o.sup = [...x.sup];
            if (o.k < o.sup.length) o.k = o.sup.length; // the game shows more sockets than were filled in
          } else app.B.skills.push({ n: x.n, l: lv, w: 0, q: 1, sup: [...(x.sup || [])] });
        }
        if (x.k === 'bag') app.B.bag.push({ ...x.b });
        if (x.k === 'item') {
          const it = cleanItem(x.it);
          if (!it) continue;
          if (!x.to) app.B.bag.push({ k: 'item', it });
          else {
            app.B.gear[x.to] = it;
            if (x.to === 'w1m' && R.TWO.includes(R.item(it).type) && !/Quiver/.test(R.item(app.B.gear.w1o)?.type || '')) delete app.B.gear.w1o;
          }
        }
      }
      if (app.B.bag.length > BAG_MAX) full = app.B.bag.splice(BAG_MAX).length;
    },
    `Filled in ${l.length} ${l.length === 1 ? 'thing' : 'things'}`,
    last,
  );
  if (full) toast(`Your bag is full, so ${full} did not fit. Undo, make room and try again`, lastUndo());
  else if (lost) toast(`Filled in. ${lost} passives no longer connect and were removed`, lastUndo());
}
// An item that was read, as the form to type it in
export function formOf(it) {
  const b = R.item(it).base,
    f = {
      k: 'item',
      type: b.t,
      base: b.n,
      name: it.t,
      err: '',
      res: null,
      more: [],
      fixed: [],
      ilvl: it.i || '',
      c: !!it.c,
      q: String(it.q ?? ''),
      keep: { type: b.t, y: it.y, o: it.o },
    };
  if (!it.b) f.base = '';
  if (it.w) Object.assign(f, { lo: it.w[0], hi: it.w[1], elo: it.w[2] || '', ehi: it.w[3] || '', aps: it.w[4], crit: it.w[5] });
  if (it.a) Object.assign(f, { ar: it.a[0] || '', ev: it.a[1] || '', es: it.a[2] || '', bl: it.a[3] || '' });
  for (const m of [...(it.h || []), ...it.m]) {
    if (/^fixed /.test(m.g)) f.fixed.push(m.x);
    const k = FIELDS.find(([, , p]) =>
      new RegExp('^' + p.replace(/[+%]/g, '\\$&').replace('\\+#', '([+-][\\d.]+)').replace('#', '([\\d.]+)') + '$', 'i').test(m.x),
    );
    if (k && !f[k[0]] && !/^fixed /.test(m.g) && (k[0] !== 'mov' || b.t === 'Boots')) f[k[0]] = parseFloat(m.x);
    else f.more.push(m.x);
  }
  f.more = f.more.join('\n');
  return f;
}
export function editShot(i) {
  const f = formOf(app.shot.r.rows[i].it);
  app.shot.r.rows.splice(i, 1);
  if (!app.shot.r.rows.some((r) => r.k !== 'same')) app.shot = null;
  app.found = f;
  loot();
  $('found').scrollIntoView({ block: 'start' });
}

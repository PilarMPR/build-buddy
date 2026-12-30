// The search window used to choose skills, supports, items, stats, runes and anointments.
import { app } from '../core/app.js';
import { change } from '../core/change.js';
import { cleanItem } from '../core/clean.js';
import { $, esc, opts } from '../core/dom.js';
import { Rules } from '../engine/rules.js';
import { Things } from '../engine/things.js';
import { n1 } from '../screens/gear.js';
import { loot } from '../screens/loot.js';
import { view } from './shell.js';

const G = Rules.G;
const R = Rules;
let K = null;
const by = (l) => (a, b) => (a.lv > l) - (b.lv > l) || b.lv - a.lv || a.t.localeCompare(b.t);
export function openPick(kind, d) {
  const i = +d.i,
    sid = d.s,
    it = app.B.gear[sid],
    x = R.item(it),
    lvl = app.B.level;
  K = { kind, i, sid };
  let F = [['', 'Everything']],
    rows = [];
  if (kind === 'skill') {
    K.t = 'Add a skill';
    const ks = [...new Set(G.gems.filter((g) => !g.s).map((g) => g.k))].sort();
    F = [['ok', 'Usable now'], ['', 'Every skill'], ...ks.map((k) => ['k' + k, k])];
    rows = G.gems
      .filter((g) => !g.s)
      .map((g) => ({
        t: g.n,
        e: [g.w, g.sp ? 'uses Spirit' : ''].filter(Boolean).join('. '),
        d: g.d,
        s: g.g + ' ' + g.w,
        c: g.c,
        lv: Math.max(g.lv, g.t ? R.REQ[g.t - 1] : 0),
        f: ['k' + g.k],
        v: g.n,
      }));
    const T = R.totals(app.B);
    for (const r of rows) {
      const miss = r.lv <= lvl ? R.lacks(app.B, r.v, Math.min(20, R.bestLevel(r.v, lvl)), T) : [];
      if (r.lv <= lvl && !miss.length) r.f.push('ok');
      if (miss.length) r.e = [r.e, 'needs ' + R.needs(miss, true)].filter(Boolean).join('. ');
      if (!G.gem.get(r.v).t) r.e = [r.e, 'from an item or subclass'].filter(Boolean).join('. ');
    }
    rows.sort((a, b) => a.lv - b.lv || a.t.localeCompare(b.t));
    K.any = 'skill';
  }
  if (kind === 'sup') {
    const s = app.B.skills[i],
      g = G.gem.get(s.n),
      T = R.totals(app.B),
      miss = (u) => R.needs(R.lacks(app.B, u.n, 1, T, s), true);
    K.t = 'Support for ' + s.n;
    F = [
      ['ok', 'Works with it'],
      ['', 'Every support'],
    ];
    rows = G.gems
      .filter((u) => u.s && !s.sup.includes(u.n))
      .map((u) => ({
        t: u.n,
        e: [u.t && 'tier ' + u.t, miss(u) && 'you would need ' + miss(u)].filter(Boolean).join('. '),
        d: u.d,
        s: u.g || '',
        c: u.c,
        lv: 0,
        f: R.works(u, g) ? ['ok'] : [],
        v: u.n,
      }));
    rows.sort((a, b) => a.t.localeCompare(b.t, undefined, { numeric: true }));
    K.any = 'support';
  }
  if (kind === 'item') {
    const sl = R.SLOTS.find((s) => s.id === sid);
    K.t = sl.name;
    F = [['', 'Everything'], ['u', 'Uniques'], ['b', 'Item types'], ...(sl.types.length > 1 ? sl.types.map((t) => ['t' + t, t]) : [])];
    rows = [
      ...G.bases
        .filter((b) => sl.types.includes(b.t))
        .map((b) => ({
          t: b.n,
          e: sl.types.length > 1 ? b.t : '',
          d: [
            b.w && n1(((b.w[0] + b.w[1]) / 2 + Object.values(b.we || {}).reduce((a, e) => a + (e[0] + e[1]) / 2, 0)) * b.w[3]) + ' damage per second',
            b.a &&
              Object.entries(b.a)
                .map(([k, v]) => k.replace('EnergyShield', 'Energy Shield').replace('BlockChance', 'Block').replace(/^Ward/, 'Runic Ward') + ' ' + v)
                .join(', '),
            b.rl && 'level ' + b.rl,
            ...(b.m || []),
          ]
            .filter(Boolean)
            .join('. '),
          s: b.t,
          c: 'x',
          lv: b.rl || 0,
          f: ['b', 't' + b.t],
          v: 'r|' + b.t + '|' + b.n,
        })),
      ...G.uniques
        .filter((u) => sl.types.includes(u.t))
        .map((u) => {
          const lv = Math.max(u.l || 0, G.base.get(u.t + '|' + u.b)?.rl || 0);
          return {
            t: u.n,
            e: 'unique ' + u.b,
            d:
              (lv ? `Level ${lv}. ` : '') +
              u.m
                .slice(0, 6)
                .map((l) => (Array.isArray(l) ? l[0] : l))
                .join('. '),
            s: u.t + ' ' + u.m.map((l) => (Array.isArray(l) ? l[0] : l)).join(' '),
            c: 's',
            lv,
            f: ['u', 't' + u.t],
            v: 'u|' + u.n + '|' + u.b,
          };
        }),
    ].sort(by(lvl));
  }
  if (kind === 'mod') {
    const cap = x.type === 'Jewel' ? 2 : /Flask|Charm/.test(x.type) ? 1 : 3,
      n = (p) => it.m.filter((m) => m.p === p).length,
      used = new Set(it.m.map((m) => m.g));
    K.t = 'Add a stat to ' + x.name;
    F = [
      ['', 'Every stat'],
      ['p1', `Prefixes (${cap - n(1)} left)`],
      ['p0', `Suffixes (${cap - n(0)} left)`],
    ];
    rows = (x.type === 'Flask' ? app.X?.flask || [] : x.type === 'Charm' ? app.X?.charm || [] : G.mods)
      .filter((m) => R.okMod(m, x.base) && !used.has(m.g) && n(m.p) < cap)
      .map((m) => {
        const t = m.t.filter((z) => z[0] <= Math.max(lvl, m.t[0][0])).at(-1);
        return {
          t: t[1],
          e: m.p ? 'prefix' : 'suffix',
          d: t[0] > lvl ? 'Needs an item of level ' + t[0] : '',
          s: m.t[0][1],
          c: 'x',
          lv: t[0] > lvl ? t[0] : 0,
          f: ['p' + m.p],
          v: JSON.stringify({ x: t[1], p: m.p, g: m.g }),
        };
      })
      .sort((a, b) => a.lv - b.lv || a.t.replace(/[^a-z]/gi, '').localeCompare(b.t.replace(/[^a-z]/gi, '')));
    K.any = 'stat';
  }
  if (kind === 'corrupt') {
    K.t = 'Corrupted stat for ' + x.name;
    rows = (app.X?.corrupted || [])
      .filter((m) => R.okMod(m, x.base))
      .flatMap((m) =>
        m.t.map((t) => ({ t: t[1], e: 'corrupted', d: '', s: '', c: 'x', lv: 0, f: [], v: JSON.stringify({ x: t[1], p: 2, g: 'corrupted ' + m.g }) })),
      );
  }
  if (kind === 'bagrune') {
    K.t = 'Which rune did you find?';
    const m = new Map();
    for (const r of G.runes) {
      const o = m.get(r.n) || { t: r.n, e: '', d: '', s: '', c: 'x', lv: 0, f: [], v: r.n };
      if (!o.d.includes(r.m.join('. '))) o.d += (o.d ? '. ' : '') + r.s + ': ' + r.m.join('. ');
      m.set(r.n, o);
    }
    rows = [...m.values()].sort((a, b) => a.t.localeCompare(b.t));
  }
  if (kind === 'bagfind') {
    K.t = 'What did you find?';
    F = [...Object.entries(Things.GROUPS), ['', 'Everything']];
    rows = Things.list(app.X)
      .map((x) => ({ t: x.n, e: '', d: x.w, s: '', c: 'x', lv: 0, f: [x.k], v: x.n }))
      .sort((a, b) => a.t.localeCompare(b.t));
  }
  if (kind === 'bagitem') {
    K.t = 'Which unique item did you find?';
    rows = G.uniques
      .filter((u) => G.base.has(u.t + '|' + u.b))
      .map((u) => ({
        t: u.n,
        e: u.b,
        d: u.m
          .slice(0, 5)
          .map((l) => (Array.isArray(l) ? l[0] : l))
          .join('. '),
        s: u.t,
        c: 's',
        lv: 0,
        f: [],
        v: 'u|' + u.n + '|' + u.b,
      }))
      .sort((a, b) => a.t.localeCompare(b.t));
  }
  if (kind === 'rune') {
    K.t = 'Add a rune to ' + x.name;
    const m = new Map();
    for (const r of G.runes.filter((r) => R.okRune(r, x.type))) {
      const o = m.get(r.n) || { t: r.n, e: '', d: '', s: '', c: 'x', lv: r.l || 0, f: [], v: r.n };
      o.d += (o.d ? '. ' : '') + r.m.join('. ');
      m.set(r.n, o);
    }
    rows = [...m.values()].map((r) => ({ ...r, e: r.lv > 1 ? 'level ' + r.lv : '' })).sort(by(lvl));
  }
  if (kind === 'anoint') {
    K.t = 'Anoint your amulet';
    rows = [...G.node.values()]
      .filter((n) => n.t === 'big' && !n.a && !n.u)
      .map((n) => {
        const t = R.nodeText(app.B, n);
        return { t: t.name, e: G.near.get(n.i).length ? '' : 'only from anointing', d: t.s.join('. '), s: '', c: 'x', lv: 0, f: [], v: String(n.i) };
      })
      .sort((a, b) => a.t.localeCompare(b.t));
  }
  K.rows = rows;
  $('pk-t').textContent = K.t;
  $('f').innerHTML = opts(F, d.g ?? F[0][0]);
  $('f').hidden = F.length < 2;
  $('q').value = '';
  if (!$('pk').open) $('pk').showModal();
  listPick();
}
export function listPick() {
  const q = $('q').value.trim(),
    w = q.toLowerCase().split(/\s+/).filter(Boolean),
    f = $('f').value,
    hit = K.rows.filter((r) => (!f || r.f.includes(f)) && w.every((z) => (r.t + ' ' + r.e + ' ' + r.d + ' ' + r.s).toLowerCase().includes(z)));
  // Names that start with the words come first, then names with the words in them
  const near = (t) => (t.startsWith(w.join(' ')) ? 2 : +t.includes(w.join(' ')));
  if (w.length) hit.sort((a, b) => near(b.t.toLowerCase()) - near(a.t.toLowerCase()));
  K.hit = hit;
  $('res').innerHTML =
    hit
      .slice(0, 60)
      .map(
        (r, i) =>
          `<button class="hit ${r.c || 'x'}" data-hit="${i}"><span class="dot"></span><span><b>${esc(r.t)}</b>${r.e ? `<em>${esc(r.e)}</em>` : ''}${r.lv > app.B.level ? `<em>level ${r.lv}</em>` : ''}${r.d ? `<small>${esc(r.d)}</small>` : ''}</span></button>`,
      )
      .join('') +
    (hit.length > 60
      ? `<p class="sub">Showing 60 of ${hit.length}. Search to narrow it down.</p>`
      : hit.length
        ? ''
        : `<p class="sub">Nothing matches${f ? ' with this filter' : ''}.</p>`) +
    (K.any && q ? `<div class="row"><button data-any="1">Add “${esc(q)}” as your own ${K.any}</button></div>` : '');
  $('res').scrollTop = 0;
}
export function choose(v, own) {
  const { kind, i, sid } = K;
  // A find is shown first, and the player decides if it goes in the bag
  if (/^bag/.test(kind)) {
    const [k, ...n] = v.split('|');
    app.shot = null;
    app.found =
      kind === 'bagfind'
        ? { k: 'find', n: v }
        : kind === 'bagrune'
          ? { k: 'rune', n: v, from: 'rune' }
          : { k: 'item', pasted: true, from: 'uni', res: cleanItem({ k, n: n.join('|') }), notes: [] };
    $('pk').close();
    if (view() !== 'loot') return void (location.hash = 'loot');
    loot();
    return $('found')?.scrollIntoView({ block: 'nearest' });
  }
  let more = false;
  change(
    () => {
      if (kind === 'skill') app.B.skills.push({ n: v, l: G.gem.has(v) ? Math.min(R.bestLevel(v, app.B.level), 20) : 1, w: 0, q: 1, sup: [] });
      if (kind === 'sup') {
        app.B.skills[i].sup.push(v);
        more = app.B.skills[i].sup.length < (app.B.skills[i].k || 5);
      }
      if (kind === 'item') {
        const [k, ...n] = v.split('|'),
          old = app.B.gear[sid];
        const c = { k, n: n.join('|'), r: [] };
        if (k === 'r') c.m = [];
        else c.v = 0;
        if (old?.an && sid === 'amulet') c.an = old.an;
        app.B.gear[sid] = c;
      }
      if (kind === 'mod') {
        app.B.gear[sid].m.push(own ? { x: v, p: 2, g: 'own ' + v } : JSON.parse(v));
        more = app.B.gear[sid].m.length < (/Flask|Charm/.test(R.item(app.B.gear[sid]).type) ? 2 : 6);
      }
      if (kind === 'corrupt') app.B.gear[sid].m.push(JSON.parse(v));
      if (kind === 'rune') {
        (app.B.gear[sid].r ||= []).push(v);
        delete app.B.gear[sid].o; // the empty socket may be filled now
        more = app.B.gear[sid].r.length < (R.item(app.B.gear[sid]).base?.k || 0);
      }
      if (kind === 'anoint') app.B.gear[sid].an = +v;
    },
    '',
    kind === 'skill'
      ? { k: 'skill', n: v }
      : kind === 'sup'
        ? { k: 'sup', on: app.B.skills[i].n, n: v }
        : kind === 'item' || kind === 'mod' || kind === 'rune' || kind === 'corrupt'
          ? { k: 'gear', s: sid }
          : undefined,
  );
  if (more && kind !== 'sup') {
    const f = $('f').value;
    openPick(kind, { i, s: sid });
    $('f').value = [...$('f').options].some((o) => o.value === f) ? f : '';
    listPick();
  } else if (more) openPick(kind, { i });
  else $('pk').close();
}
export const pickHit = (i) => choose(K.hit[i].v);
export const pickOwn = () =>
  choose(
    $('q')
      .value.trim()
      .slice(0, K.kind === 'mod' ? 300 : 80),
    true,
  );

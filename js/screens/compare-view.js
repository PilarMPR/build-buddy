// Two builds side by side, against the same enemies
import { Dmg } from '../engine/damage-engine.js';
import { Guard } from '../engine/defence-engine.js';
import { Rules } from '../engine/rules.js';
import { Defence } from './defence-view.js';

export const Compare = (() => {
  const R = Rules,
    G = R.G,
    esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';'),
    f1 = (x) =>
      x === Infinity ? 'any' : x >= 1000 ? Math.round(x).toLocaleString('en') : x >= 100 ? String(Math.round(x)) : (Math.round(x * 10) / 10).toString(),
    and = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l.at(-1));
  const best = (b) => {
      let r = null;
      b.skills.forEach((s, i) => {
        const q = Dmg.calc(b, i, 0, { quiet: 1 });
        if (q && !q.bad && q.avg > 0 && (!r || q.dps > r.v)) r = { n: s.n, v: q.dps };
      });
      return r;
    },
    dps = (b, n) => {
      const i = b.skills.findIndex((s) => s.n === n);
      if (i < 0) return null;
      const q = Dmg.calc(b, i, 0, { quiet: 1 });
      return q && !q.bad && q.avg > 0 ? q.dps : null;
    };
  function facts(a0, z0) {
    const lvl = a0.sim?.l || a0.level,
      same = (b) => ({ ...b, sim: { ...Dmg.defSim(b), ...(b.sim || {}), l: lvl } }),
      [a, z] = [same(a0), same(z0)],
      [ra, rz] = [a, z].map((b) => Guard.calc(b, { quiet: 1 })),
      [Ta, Tz] = [a, z].map((b) => R.totals(b)),
      [ba, bz] = [best(a), best(z)],
      rows = [],
      add = (t, x, y, o = {}) => rows.push({ t, a: x, z: y, ...o }),
      h = (t) => rows.push({ h: t });
    h('Damage each second');
    add('Strongest skill', ba?.v ?? null, bz?.v ?? null, { na: ba?.n, nz: bz?.n });
    const both = a.skills
      .map((s) => s.n)
      .filter((n) => z.skills.some((s) => s.n === n))
      .map((n) => [n, dps(a, n), dps(z, n)])
      .filter((x) => x[1] != null && x[2] != null && !(x[0] === ba?.n && x[0] === bz?.n))
      .slice(0, 4);
    for (const [n, x, y] of both) add(n, x, y);
    h('Staying alive');
    add('Normal hits you last', Defence.hits(ra), Defence.hits(rz));
    add('Boss slams you last', Defence.hits(ra, ra.boss), Defence.hits(rz, rz.boss));
    add('Life', ra.life, rz.life);
    if (ra.es || rz.es) add('Energy shield', ra.es, rz.es);
    add('Armour', ra.armour, rz.armour);
    add('Evasion', ra.evasion, rz.evasion);
    if (ra.block || rz.block) add('Block', ra.block, rz.block, { u: '%' });
    add('Life back a second', ra.netRegen, rz.netRegen);
    h('Resistances');
    for (const t of ['Fire', 'Cold', 'Lightning', 'Chaos']) add(t, ra.res[t], rz.res[t], { u: '%' });
    h('The rest');
    add('Level', a.level, z.level, { flat: 1 });
    add('Movement speed', Ta.move, Tz.move, { u: '%' });
    add('Spirit in use', Ta.used, Tz.used, { flat: 1, sa: ` of ${Ta.spirit}`, sz: ` of ${Tz.spirit}` });
    add('Passive points', Ta.pts, Tz.pts, { flat: 1 });
    return { rows, lvl, dmg: ba && bz ? (bz.v / ba.v - 1) * 100 : null, def: (Guard.score(rz) / Guard.score(ra) - 1) * 100, ba, bz };
  }
  const key = (b) =>
      b.tree
        .map((x) => G.node.get(x))
        .filter((n) => n && (n.t === 'big' || n.t === 'key'))
        .map((n) => R.nodeText(b, n).name),
    gear = (b) => R.SLOTS.filter((s) => b.gear[s.id]).map((s) => [s.name, R.item(b.gear[s.id])?.name]);
  function only(a, z) {
    const sk = a.skills.filter((s) => !z.skills.some((x) => x.n === s.n)).map((s) => s.n),
      su = a.skills.flatMap((s) => {
        const o = z.skills.find((x) => x.n === s.n);
        const m = o ? s.sup.filter((n) => !o.sup.includes(n)) : [];
        return m.length ? [`${and(m)} in ${s.n}`] : [];
      }),
      zg = new Map(gear(z)),
      g = gear(a)
        .filter(([s, n]) => zg.get(s) !== n)
        .map(([s, n]) => `${n} (${s.toLowerCase()})`),
      zk = new Set(key(z)),
      k = key(a).filter((n) => !zk.has(n));
    return [
      ['Skills', sk],
      ['Supports', su],
      ['Gear', g],
      ['Passives', k],
    ].filter((x) => x[1].length);
  }
  function verdict(a, z, f) {
    const big = (v) => v != null && Math.abs(v) >= 2,
      d = f.dmg,
      t = f.def,
      A = a.name,
      Z = z.name,
      w = (v) => (v > 0 ? Z : A),
      am = (v) => {
        const x = v > 0 ? v : (1 / (1 + v / 100) - 1) * 100;
        return x >= 100 ? `${f1(1 + x / 100)} times the` : null;
      },
      dt = (v) => (am(v) ? `does ${am(v)} damage` : `does ${f1(v > 0 ? v : (1 / (1 + v / 100) - 1) * 100)}% more damage`),
      tt = (v) =>
        am(v)
          ? `is ${f1(1 + (v > 0 ? v : (1 / (1 + v / 100) - 1) * 100) / 100)} times as tough`
          : `is ${f1(v > 0 ? v : (1 / (1 + v / 100) - 1) * 100)}% tougher`;
    if (big(d) && big(t)) return d * t > 0 ? `${w(d)} is better at both: it ${dt(d)} and ${tt(t)}.` : `${w(d)} ${dt(d)}, but ${w(t)} ${tt(t)}.`;
    if (big(d)) return `${w(d)} ${dt(d)}. Both are about equally tough.`;
    if (big(t)) return `${w(t)} ${tt(t)}.${d != null ? ' Both do about the same damage.' : ''}`;
    return d == null
      ? 'Both are about equally tough. One of them has no damage to count yet.'
      : 'These two are about equal, in damage and in how long they last.';
  }
  function render(a, z) {
    if (!Dmg.ready() || !Guard.ready()) return '<p class="sub">Loading the numbers.</p>';
    const f = facts(a, z),
      cell = (v, o, win, n, s) =>
        `<td${win ? ' class="win"' : ''}>${v == null ? '<span class="lab">none</span>' : `${f1(v)}${o.u || ''}${s || ''}`}${n ? `<small>${esc(n)}</small>` : ''}</td>`,
      A = only(a, z),
      Z = only(z, a),
      li = (b, l) =>
        `<div class="ib"><h3>Only in ${esc(b.name)}</h3>${l.map(([t, x]) => `<div class="ir one"><div><b>${t}</b><small>${esc(x.slice(0, 14).join(', '))}${x.length > 14 ? ` and ${x.length - 14} more` : ''}</small></div></div>`).join('') || '<p class="sub">Nothing.</p>'}</div>`;
    return `<div class="vd"><h3>${esc(verdict(a, z, f))}</h3><p>Both fight the same level ${f.lvl} enemies here.${a.level !== z.level ? ` ${esc(a.name)} is level ${a.level} and ${esc(z.name)} is level ${z.level}, so the higher one has a head start.` : ''}</p></div>
<div class="scrl"><table class="dt cp"><thead><tr><th scope="col"><span class="vh">What</span></th><th scope="col">${esc(a.name)}</th><th scope="col">${esc(z.name)}</th></tr></thead><tbody>${f.rows
      .map((r) =>
        r.h
          ? `<tr class="sec"><th colspan="3" scope="colgroup">${r.h}</th></tr>`
          : (() => {
              const d =
                !r.flat && r.a != null && r.z != null && Math.abs(r.a - r.z) > Math.max(0.05, Math.abs(r.a) * 0.005)
                  ? Math.sign(r.a - r.z)
                  : !r.flat && r.a != null && r.z == null
                    ? 1
                    : !r.flat && r.a == null && r.z != null
                      ? -1
                      : 0;
              return `<tr><th scope="row">${esc(r.t)}</th>${cell(r.a, r, d > 0, r.na, r.sa)}${cell(r.z, r, d < 0, r.nz, r.sz)}</tr>`;
            })(),
      )
      .join('')}</tbody></table></div><p class="lab">The better number is green.</p>
${A.length || Z.length ? `<div class="ig">${li(a, A)}${li(z, Z)}</div>` : '<p class="sub">Skills, supports, gear and big passives are the same in both.</p>'}`;
  }
  return { render, facts, verdict, only };
})();

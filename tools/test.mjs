// Checks the numbers without a browser. Run: node tools/test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

globalThis.document ??= { getElementById: () => null, querySelectorAll: () => [], addEventListener() {} };
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.location ??= { hash: '' };
globalThis.MutationObserver ??= class {
  observe() {}
  disconnect() {}
};
const json = (n) => JSON.parse(readFileSync(new URL(`../data/${n}.json`, import.meta.url)));
const { Rules } = await import('../js/engine/rules.js');
const { Dmg } = await import('../js/engine/damage-engine.js');
const { Guard } = await import('../js/engine/defence-engine.js');
const { clean, fromCode, toCode } = await import('../js/core/clean.js');
const { cyclone } = await import('../js/core/cyclone.js');
const { damageSheet, lifeSheet, solve } = await import('../js/calc/sheets.js');
const { evaluate } = await import('../js/calc/formula.js');
const { buildWorkbook } = await import('../js/calc/export.js');
Rules.load(json('gems'), json('tree'), json('items'));
Dmg.load(json('dmg'));
Guard.load(json('def'));
const G = Rules.G;
const extras = json('extras');

// The same random builds every time
let seed = 7;
const rnd = (n) => {
  seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
  return Math.floor((seed / 2 ** 32) * n);
};
const pick = (l) => l[rnd(l.length)];
function randomBuild() {
  const cls = pick(Object.keys(Rules.CLASSES));
  const level = 1 + rnd(100);
  const b = clean({ name: 'Test', cls, sub: pick(Rules.CLASSES[cls]), level, quest: rnd(2) === 1 });
  const goals = [...G.node.values()].filter((n) => (n.t === 'big' || n.t === 'key') && !n.a);
  for (let i = 0; i < 4 && b.tree.length < level + 10; i++) {
    const p = Rules.path(b, pick(goals).i);
    if (p && p.length < 25) Rules.take(b, p.at(-1), rnd(3));
  }
  for (const s of Rules.SLOTS) {
    const fit = G.bases.filter((x) => s.types.includes(x.t));
    if (!fit.length || !rnd(4)) continue;
    const base = pick(fit);
    const it = { k: 'r', n: `${base.t}|${base.n}`, m: [], r: [] };
    for (let i = 0; i < 4; i++) {
      const m = pick(G.mods);
      if (!m.j) it.m.push({ x: pick(m.t)[1], p: m.p, g: m.g });
    }
    b.gear[s.id] = it;
  }
  const skills = G.gems.filter((g) => !g.s);
  const supports = G.gems.filter((g) => g.s);
  for (let i = 0; i < 5; i++) b.skills.push({ n: pick(skills).n, l: 1 + rnd(20), w: rnd(3), q: 1, sup: [pick(supports).n, pick(supports).n] });
  return clean(b);
}

let failed = 0;
async function test(name, f) {
  try {
    const more = await f();
    console.log('ok   ' + name + (more ? `: ${more}` : ''));
  } catch (e) {
    failed++;
    console.log('FAIL ' + name + '\n     ' + String(e.message).slice(0, 400));
  }
}
const close = (a, b, what) => assert.ok(Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), `${what}: ${a} is not ${b}`);
const builds = [cyclone(), ...Array.from({ length: 150 }, randomBuild)];

await test('formulas', () => {
  const v = { a: 2, b: 3 };
  const run = (t) => evaluate(t, (n) => v[n]);
  assert.equal(run('a+b*2'), 8);
  assert.equal(run('-(a-b)/2'), 0.5);
  assert.equal(run('MIN(a,b)-MAX(a,b)-1'), -2);
  assert.equal(run('ROUND(a/b,2)'), 0.67);
  assert.throws(() => run('a;b'));
});
await test('an untouched damage sheet shows what the engine says', () => {
  let n = 0;
  let extra = 0;
  for (const b of builds)
    b.skills.forEach((s, i) => {
      const sheet = damageSheet(b, i);
      if (!sheet) return;
      n++;
      close(solve(sheet).dps[0], sheet.engine, s.n);
      if (sheet.rows.some((r) => r.id === 'ot')) extra++;
    });
  assert.ok(n > 100);
  return `${n} skills, ${extra} needed an "everything else" row`;
});
await test('an untouched life sheet shows what the engine says', () => {
  for (const b of builds) {
    const g = Guard.calc(b, { quiet: 1 });
    const v = solve(lifeSheet(b));
    for (const [id, want, slack] of [
      ['life', g.life, 0.6],
      ['ar', g.ar ?? g.armour, 0.6],
      ['ev', g.evasion, 0.6],
      ['es', g.es, 0.6],
      ['evc', g.ev, 0.01],
    ])
      if (want !== undefined) assert.ok(Math.abs(v[id][0] - want) <= slack, `${b.cls} ${b.level} ${id}: ${v[id][0]} is not ${want}`);
    for (const [t, k] of Object.entries({ Physical: 'pPhysical', Fire: 'pFire', Cold: 'pCold', Lightning: 'pLightning', Chaos: 'pChaos' }))
      if (v[k]) assert.ok(Math.abs(v[k][0] - g.max[t]) <= Math.max(1, g.max[t] * 0.005), `${b.cls} ${b.level} ${k}: ${v[k][0]} is not ${g.max[t]}`);
  }
});
await test('build codes survive a round trip', () => {
  for (const b of builds) {
    const back = fromCode(toCode(b));
    delete back.at;
    const { at, ...o } = clean(b);
    assert.deepEqual(back, o);
  }
  for (const bad of ['', 'BUILD1:', 'BUILD1:abc', 'BUILD1:' + btoa('[]'), 'BUILD1:' + btoa('{"tree":[1e9],"skills":3}')]) fromCode(bad);
});
await test('flask and charm stats do not count as always on', () => {
  const b = cyclone();
  const state = () =>
    JSON.stringify([
      Rules.totals(b),
      Guard.calc(b, { quiet: 1 })?.max,
      Guard.calc(b, { quiet: 1 })?.life,
      b.skills.map((_, i) => Dmg.calc(b, i, 0, { quiet: 1 })?.dps),
    ]);
  const before = state();
  for (const s of Rules.SLOTS.filter((x) => x.types.some((t) => /Flask|Charm/.test(t)))) {
    const base = G.bases.find((x) => s.types.includes(x.t));
    const pool = /Charm/.test(base.t) ? extras.charm : extras.flask;
    b.gear[s.id] = { k: 'r', n: `${base.t}|${base.n}`, m: pool.slice(0, 6).map((m) => ({ x: m.t.at(-1)[1], p: m.p, g: m.g })), r: [] };
  }
  assert.equal(state(), before);
});
await test('extra data is complete', () => {
  for (const k of ['corrupted', 'flask', 'charm', 'essences', 'emotions', 'monsters', 'minions', 'areas']) assert.ok(extras[k].length, k);
  for (const [k, t] of Object.entries(extras.table)) assert.ok(t.length >= 100 && t.every(Number.isFinite), k);
  assert.doesNotMatch(JSON.stringify(extras), /\bNaN\b|undefined|\[[A-Z]\w+\|/);
});
await test('the Excel file is a sound zip', async () => {
  const d = new Uint8Array(await buildWorkbook(cyclone()).arrayBuffer());
  assert.equal(String.fromCharCode(...d.slice(0, 2)), 'PK');
  const text = new TextDecoder().decode(d);
  assert.match(text, /<f>/);
  assert.doesNotMatch(text, /NaN|undefined|Infinity/);
});
console.log(failed ? `${failed} failed` : 'All passed');
process.exitCode = failed ? 1 : 0;

// Opens the app in a real browser and uses it: every screen, every kind of button, and no internet.
// Run: node tools/check.mjs                      everything
//      node tools/check.mjs screens|use [folder]  one half, with screenshots in that folder
//      node tools/check.mjs use 1/3 [folder]      one part of "use", each with its own browser
// All parts can run at the same time. Needs Chrome or Edge.
import { mkdirSync, readFileSync } from 'node:fs';
import { serve } from './serve.mjs';
import { browser, wait } from './browser.mjs';
import { heavy, pack, xmlOf } from './pobcode.mjs';
import { COPIED } from './copied.mjs';

const args = process.argv.slice(2);
const PART = /^(\d+)\/(\d+)$/;
const [nth, of] = (
  args
    .find((x) => PART.test(x))
    ?.match(PART)
    .slice(1) || [1, 1]
).map(Number);
const [part = 'all', shots] = args.filter((x) => !PART.test(x));
// A part that does not exist would check nothing and still say that all is well
if (nth < 1 || nth > of || of > 9) throw new Error(`There is no part ${nth}/${of}. Say 1/3, 2/3 or 3/3`);
if (args.some((x) => PART.test(x)) && part !== 'use') throw new Error('Only "use" has parts');
// The steps of "use", counted in this file. Each part takes its own run of them, and starts with the example build
const STEPS = readFileSync(new URL(import.meta.url), 'utf8').match(/^await step\('/gm).length;
let at = 0;
if (!['all', 'screens', 'use'].includes(part)) throw new Error('Say screens or use, or nothing for everything');
if (shots) mkdirSync(shots, { recursive: true });
const PORT = (+process.env.PORT || 8732) + (part === 'use' ? nth : 0);
const URL0 = `http://127.0.0.1:${PORT}/`;
const VIEWS = ['home', 'overview', 'loot', 'craft', 'plan', 'skills', 'gear', 'tree', 'damage', 'defence', 'calc', 'totals', 'story', 'look', 'more'];
let server = await serve(PORT);
const b = await browser(PORT + 614);
const { run } = b;
let failed = 0;
const say = (ok, name, more = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${more ? ': ' + more : ''}`);
};
async function step(name, f, only = 'use') {
  if (part !== 'all' && only && part !== only) return;
  if (only === 'use' && Math.floor((at++ * of) / STEPS) !== nth - 1) return;
  const start = performance.now();
  const before = b.errors.length;
  try {
    const r = await f();
    const e = b.errors.slice(before);
    say(
      !e.length && r !== false,
      `${name} (${Math.round((performance.now() - start) / 1000)} s)`,
      e.length ? e[0].slice(0, 300) : typeof r === 'string' ? r : '',
    );
  } catch (e) {
    say(false, name, e.message.slice(0, 900));
  }
}
const view = async (v, ms = 220) => {
  await run(`location.hash='${v}'`);
  await wait(ms);
};
const click = async (selector, ms = 120) => {
  if (!(await run(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return false;e.click();return true})()`)))
    throw new Error('No button ' + selector);
  await wait(ms);
};
const type = async (selector, text, event = 'input', ms = 250) => {
  await run(
    `(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.value=${JSON.stringify(text)};e.dispatchEvent(new Event('${event}',{bubbles:true}))})()`,
  );
  await wait(ms);
};
const saved = (code) => run(`(()=>{const s=JSON.parse(localStorage.getItem('build-buddy-1'));const b=s.list[s.cur];return ${code}})()`);
const text = (selector) => run(`document.querySelector(${JSON.stringify(selector)})?.innerText||''`);

await b.size(400, 860);
await step(
  'first visit',
  async () => {
    await b.go(URL0, 1500);
    if (shots) await b.shot(`${shots}/empty.png`);
    return (await text('#v-home h1')).startsWith('Know');
  },
  '',
);
await step(
  'a new build can be made',
  async () => {
    await click('[data-act="new"]');
    await type('#n-cls', 'Witch', 'change');
    await type('#n-lvl', '12');
    await run("document.getElementById('nb-f').requestSubmit()");
    await wait(400);
    return (await run('location.hash')) === '#plan' && (await saved('b.cls+b.level')) === 'Witch12';
  },
  '',
);
await step(
  'the example build opens',
  async () => {
    await run("Promise.all([import('./js/core/change.js'),import('./js/core/cyclone.js')]).then(([c,x])=>c.start(x.cyclone()))");
    await wait(900);
    return (await saved('b.skills.length')) > 2;
  },
  '',
);

for (const v of VIEWS)
  await step(
    `screen ${v}`,
    async () => {
      const bad = [];
      for (const w of [360, 400, 1280]) {
        await b.size(w, 820);
        await view(v, w === 360 ? 350 : 180);
        bad.push(
          ...(await run(`(()=>{const out=[],w=innerWidth,see=e=>e.checkVisibility({visibilityProperty:true});
if(document.documentElement.scrollWidth>w)out.push('${w}px: the page scrolls sideways');
for(const e of document.querySelectorAll('main *'))if(see(e)&&!e.closest('.scrl,.chips,#map,svg')&&e.getBoundingClientRect().right>w+1){out.push('${w}px: too wide '+e.tagName+'.'+e.className);break}
for(const e of document.querySelectorAll('button,select,input,textarea,#tabs a,#sub a,.btn')){if(!see(e))continue;const r=e.getBoundingClientRect(),box=e.type==='checkbox'?e.closest('label').getBoundingClientRect():r;
if(box.height<43.5||box.width<43.5)out.push('small target '+(e.id||e.dataset.act||e.className||e.innerText)+' '+Math.round(box.width)+'x'+Math.round(box.height));
const name=e.getAttribute('aria-label')||e.innerText||e.labels?.[0]?.innerText||'';if(!name.trim())out.push('no name '+e.outerHTML.slice(0,90))}
const ids=[...document.querySelectorAll('[id]')].map(e=>e.id),twice=ids.filter((x,i)=>ids.indexOf(x)!==i);if(twice.length)out.push('id used twice '+twice.slice(0,3));
return [...new Set(out)].slice(0,4)})()`)),
        );
        if (shots && w !== 360) await b.shot(`${shots}/${w}-${v}.png`);
      }
      await b.size(400, 860);
      if (bad.length) throw new Error([...new Set(bad)].join(' | '));
      return run(`(()=>{const e=document.getElementById('v-${v}');return e.checkVisibility()&&(e.innerText.length>20||${v === 'tree'})})()`);
    },
    'screens',
  );

// Text against what is behind it, in both themes. WCAG asks for 4.5, or 3 for large text
const CONTRAST = `(()=>{const c=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
const rgb=s=>{c.clearRect(0,0,1,1);c.fillStyle=s;c.fillRect(0,0,1,1);return [...c.getImageData(0,0,1,1).data]};
const lum=p=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(p[0])+.7152*f(p[1])+.0722*f(p[2])};
const out=new Set();for(const e of document.querySelectorAll('#site *')){if(!e.checkVisibility()||e.disabled||![...e.childNodes].some(n=>n.nodeType===3&&n.data.trim()))continue;
let b=e,bg;while(b&&(bg=rgb(getComputedStyle(b).backgroundColor))[3]<250)b=b.parentElement;if(!b)bg=rgb(getComputedStyle(document.body).backgroundColor);
const s=getComputedStyle(e),t=rgb(s.color),[x,y]=[lum(t),lum(bg)].sort((p,q)=>q-p),v=(x+.05)/(y+.05),px=parseFloat(s.fontSize),big=px>=24||(px>=18.6&&+s.fontWeight>=700);
if(v<(big?3:4.5))out.add(e.tagName+'.'+e.className+' '+e.innerText.slice(0,20)+' '+v.toFixed(1))}return [...out].slice(0,4)})()`;
for (const t of ['dark', 'light'])
  await step(
    `text is easy to read in the ${t} theme`,
    async () => {
      const bad = [];
      await run(`theme.set('${t}')`);
      for (const v of VIEWS) {
        await view(v, 260);
        for (const x of await run(CONTRAST)) bad.push(`${v}: ${x}`);
        if (shots && t === 'light') await b.shot(`${shots}/light-${v}.png`);
      }
      if (bad.length) throw new Error(bad.join(' | '));
    },
    'screens',
  );

await step('the menu has five places, and every screen has a way back', async () => {
  const names = await run("[...document.querySelectorAll('#tabs a')].map((a)=>a.innerText.trim()).join()");
  if (names !== 'Plan,Loot,Tree,Story,Look up') throw new Error(names);
  for (const v of VIEWS.slice(1)) {
    await view(v, 60);
    if ((await run("document.querySelectorAll('#tabs [aria-current]').length")) !== 1) throw new Error(v + ' is not in the menu');
    // Skills and Gear open from Plan
    if (['skills', 'gear'].includes(v) && !(await run(`!!document.querySelector('#v-${v} .back')`))) throw new Error(v + ' has no way back');
  }
  // Every link inside the app leads to a screen
  const lost = new Set();
  for (const v of VIEWS) {
    await view(v, 60);
    for (const h of await run("[...document.querySelectorAll('a[href^=\"#\"]')].map((a)=>a.getAttribute('href').slice(1))"))
      if (!VIEWS.includes(h)) lost.add(h);
  }
  if (lost.size) throw new Error('no screen for ' + [...lost].join());
  // The old address of the Buddy screen may be saved somewhere
  await view('now');
  if ((await run('document.body.dataset.view')) !== 'plan') throw new Error('the old address does not open Plan');
});
await step('Overview shows the whole build and changes nothing', async () => {
  await view('home', 200);
  await click('.card.open [data-act="bopen"]', 400);
  if ((await run('location.hash')) !== '#overview') throw new Error('Open does not lead to Overview');
  const was = await run("localStorage.getItem('build-buddy-1')");
  const all = await text('#v-overview');
  const names = await saved('[b.name,...b.skills.flatMap(s=>[s.n,...s.sup])]');
  for (const n of names) if (!all.includes(n)) throw new Error(n + ' is missing');
  if (/NaN|undefined|Infinity/.test(all)) throw new Error('a broken number');
  // Every item opens, one at a time
  const n = await run("document.querySelectorAll('button.oi').length");
  for (let i = 0; i < n; i++) {
    const name = await run(`(()=>{const e=document.querySelectorAll('button.oi')[${i}];const t=e.querySelector('b').innerText;e.click();return t})()`);
    if (!(await text('.od')).includes(name)) throw new Error(name + ' does not open');
    if ((await run("document.querySelectorAll('.oi[aria-expanded=true]').length")) !== 1) throw new Error('more than one is open');
  }
  if (n) {
    await click('.oi[aria-expanded=true]');
    if (await run("!!document.querySelector('.od')")) throw new Error('it does not close');
  }
  const lit = await run(
    "(()=>{const c=document.getElementById('o-tree'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let k=0;for(let i=3;i<d.length;i+=4)k+=d[i]>0;return k})()",
  );
  if (lit < 500) throw new Error('the tree is empty');
  await click('#v-overview [data-act="bcode"]', 200);
  if (!(await run("document.getElementById('cd-v').value")).includes('#b=')) throw new Error('no link to share');
  await click('#cd-x');
  return n > 0 && (await run("localStorage.getItem('build-buddy-1')")) === was;
});
await step('mana is on Overview, Plan and Damage, and running dry gives a warning', async () => {
  const change = (f) => run(`Promise.all([import('./js/core/change.js'),import('./js/core/app.js')]).then(([c,{app}])=>c.change(()=>{${f}}))`);
  const was = JSON.stringify(await saved('b'));
  await view('overview');
  if (!/mana lasts|run out of mana/.test(await text('.ofuel')) || !/mana (a second|each time)/.test(await text('.os .main')))
    throw new Error('not on Overview');
  await view('plan', 300);
  if (!(await text('#p-bar')).toLowerCase().includes('mana lasts')) throw new Error('not on Plan');
  if ((await text('.pbox')).includes('uses mana too fast')) throw new Error('a warning for nothing');
  // Without gear and passives there is too little mana
  await change('app.B.gear={w1m:app.B.gear.w1m};app.B.tree=[]');
  await wait(300);
  if (!(await text('.pbox')).includes('uses mana too fast')) throw new Error('no warning');
  if (shots) await b.shot(`${shots}/plan-mana.png`);
  await click('.pbox [data-act="dk"]', 400);
  if ((await run('location.hash')) !== '#damage') throw new Error('the button does not lead to Damage');
  const table = await text('#mana ~ .scrl');
  if (!/Mana back a second/.test(table) || !/How long it lasts/.test(table) || /NaN|undefined|Infinity/.test(table)) throw new Error('the table is not right');
  await click('#tu', 200);
  await change('app.B=' + was);
});
await step('levelling up and the long lists work on Plan', async () => {
  const was = await saved('b.level');
  await view('plan', 500);
  await run("document.getElementById('p-me').open=true");
  await click('#p-me [data-k="level"]', 400);
  if ((await saved('b.level')) !== was + 1 || !(await text('#next'))) throw new Error('not levelled up');
  await click('#tu', 400);
  if ((await saved('b.level')) !== was) throw new Error('not undone');
  if (await text('#d-fit div')) throw new Error('the list was worked out too early');
  await click('#d-fit summary', 700);
  if (!(await text('#d-fit div')) || (await text('#d-aim div'))) throw new Error('the wrong list');
  await click('#d-fit summary', 300);
});
await step('every kind of find opens, and shuts', async () => {
  await view('loot');
  for (const k of ['skill', 'support', 'spirit', 'rune', 'uni']) {
    await click(`.gets [data-k="${k}"]`);
    if (!(await run("!!document.querySelector('#found,dialog[open]')"))) throw new Error('nothing opened for ' + k);
    await run("document.querySelector('dialog[open]')?.close()");
  }
});
await step('a found item keeps its level, and a side can be chosen', async () => {
  await view('loot');
  await click('.gets [data-k="item"]', 300);
  if ((await run('location.hash')) !== '#loot') throw new Error('Loot did not open');
  const choose = (id, v) => run(`(()=>{const e=document.getElementById('${id}');e.value='${v}';e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  await choose('f-type', 'Ring');
  await choose('f-base', 'Iron Ring');
  await choose('f-q', '2');
  await type('#f-ilvl', '66');
  await type('#f-life', '80');
  await type('#f-more', '12% increased rarity of items found');
  await click('[data-act="judge"]', 200);
  if (shots) await b.shot(`${shots}/found.png`, { captureBeyondViewport: true });
  await click('#ans [data-act="side"]', 200);
  if (await run("!!document.querySelector('#ans [data-act=side]')")) throw new Error('the question stayed');
  await click('[data-act="bag"]', 200);
  const it = await saved('b.bag.at(-1).it');
  if (it.i !== 66 || it.q !== 2 || it.m.some((m) => m.p === 2)) throw new Error(JSON.stringify(it));
  await view('loot');
  if (!(await text('.bag'))) throw new Error('not in the bag');
  await click('[data-act="unbag"]', 200);
});
await step('a plan can be tried, undone, kept and copied', async () => {
  const done = async () => {
    for (let i = 0; i < 300 && (await run("!!document.querySelector('#v-plan [data-job]')")); i++) await wait(50);
  };
  const sups = () => saved('b.skills[0].sup.join()');
  await view('plan');
  await done();
  const was = await sups();
  await click('[data-act="popen"][data-v="sup:0:0"]');
  await done();
  const go = '#v-plan .opt [data-act="ptry"]:not([disabled])';
  await click(go, 200);
  if ((await sups()) !== was) throw new Error('trying changed the saved build');
  if (!(await text('#p-bar')).includes('Keep 1 change')) throw new Error('nothing to keep');
  if (shots) await b.shot(`${shots}/plan-tried.png`);
  await click('#tu', 200);
  if (await run("!!document.querySelector('[data-act=pkeep]')")) throw new Error('Undo did not take it back');
  await click('[data-act="popen"][data-v="sup:0:0"]');
  await done();
  await click(go, 200);
  await view('gear');
  await view('plan');
  await click('[data-act="pkeep"]', 300);
  if ((await sups()) === was) throw new Error('it was not kept');
  await click('#tu', 300);
  if ((await sups()) !== was) throw new Error('the kept change could not be undone');
  await done();
  const tip = await text('.pbox .tip b');
  await click('[data-act="pno"]', 300);
  await done();
  if ((await text('.pbox .tip b')) === tip) throw new Error('the buddy says it again');
  await click('[data-act="pshow"]', 300);
  if (await saved('!!b.no')) throw new Error('still hidden');
  await click('[data-act="popen"][data-v="sup:0:0"]');
  await done();
  await click(go, 200);
  await click('[data-act="pcopy2"]', 400);
  if (!(await saved('b.name')).endsWith(', plan') || (await sups()) === was) throw new Error('no copy was made');
  for (const v of ['gear', 'points']) {
    await click(`[data-act="ppart"][data-v="${v}"]`);
    await done();
    if (shots) await b.shot(`${shots}/plan-${v}.png`, { captureBeyondViewport: true });
    if ((await text('#p-main')).length < 200) throw new Error(v + ' is empty');
  }
});
await step('the game’s own numbers and sockets can be filled in', async () => {
  await view('more');
  const own = +(await run("document.getElementById('x-s').value"));
  await type('#x-s', String(own + 19), 'change');
  await wait(200);
  if ((await saved('b.fix.s')) !== 19) throw new Error('the correction was not saved');
  if (!(await run("document.getElementById('spec').innerText.includes('19 higher')"))) throw new Error('the screen does not say so');
  if (shots) await b.shot(`${shots}/character.png`, { captureBeyondViewport: true });
  await click('#spec [data-act="unfix"]', 200);
  if (await saved('!!b.fix')) throw new Error('the correction stayed');
  await view('skills');
  const n = await saved('b.skills[0].sup.length');
  await type('#sk0', String(n), 'change');
  await wait(200);
  if ((await saved('b.skills[0].k')) !== n) throw new Error('the sockets were not saved');
  if (await run('!!document.querySelector(\'#s-list article [data-pick=sup][data-i="0"]\')')) throw new Error('a full skill still takes supports');
  await type('#sk0', '0', 'change');
  await wait(200);
  if (await saved("'k' in b.skills[0]")) throw new Error('the sockets stayed');
});
await step('an item can be crafted on, step by step', async () => {
  await view('loot');
  await click('.gets [data-k="item"]', 300);
  const choose = (sel, v) => run(`(()=>{const e=document.querySelector('${sel}');e.value='${v}';e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  await choose('#f-type', 'Ring');
  await choose('#f-base', 'Sapphire Ring');
  await choose('#f-q', '1');
  await type('#f-ilvl', '66');
  await type('#f-life', '130');
  await click('[data-act="judge"]', 300);
  await click('#ans [data-act="craft"]', 600);
  if ((await run('location.hash')) !== '#craft') throw new Error('Craft did not open');
  if (!/Augmentation/.test(await text('#v-craft'))) throw new Error('wrong orb: ' + (await text('#v-craft')).slice(0, 300));
  const it = () => saved('b.bag.at(-1).it');
  // Each time: open the first stat, type a wrong number, then a right one
  for (const orb of ['Regal', 'Exalted']) {
    await click('#v-craft [data-act="crgot"]:not([data-o^="e|"])', 200);
    if (shots) await b.shot(`${shots}/craft-${orb}.png`, { captureBeyondViewport: true });
    const n = (await it()).m.length;
    await click('[data-act="cradd"]', 200);
    if (!(await text('#v-craft .err'))) throw new Error('no message for an empty number');
    for (const e of await run("[...document.querySelectorAll('[id^=cr-n]')].map(e=>e.id)")) {
      await type('#' + e, '99999', 'input', 50);
      await click('[data-act="cradd"]', 200);
      const range = (await text('#v-craft .err')).match(/between ([\d.]+) and/);
      if (!range) throw new Error('no message for a wrong number');
      await type('#' + e, range[1], 'input', 50);
    }
    await click('[data-act="cradd"]', 400);
    if ((await it()).m.length !== n + 1) throw new Error('not added: ' + (await text('#v-craft .err')));
    if (!(await text('#v-craft')).includes(orb)) throw new Error('the next step is not ' + orb);
  }
  if ((await it()).q !== 2) throw new Error('not rare');
  if (await run(`!!document.querySelector('#v-craft [data-act="crpick"]')`)) throw new Error('the real item has a Try this button');
  // Steps on a copy: two that add, then a Chaos Orb, back again, and nothing is saved
  const before = await saved('JSON.stringify(b)');
  const bar = () => text('#cr-bar');
  await click('[data-act="crtry"]', 400);
  if (await run("!document.getElementById('toast').hidden")) throw new Error('an old Undo is still there');
  if (!/not changed/.test(await bar())) throw new Error('no bar: ' + (await text('#v-craft')).slice(0, 300));
  await click('[data-act="crpick"]', 400);
  await click('[data-act="crpick"]', 400);
  if (!/2 Exalted Orbs/.test(await bar())) throw new Error('not counted: ' + (await bar()));
  if (shots) await b.shot(`${shots}/craft-copy.png`, { captureBeyondViewport: true });
  await click('[data-act="crtake"][data-v="Chaos Orb"]', 400);
  if (!/What does it add/.test(await text('#v-craft'))) throw new Error('the Chaos Orb does not ask what it adds');
  await click('[data-act="crpick"]', 400);
  if (!/2 Exalted Orbs, 1 Chaos Orb/.test(await bar())) throw new Error('not counted: ' + (await bar()));
  await click('[data-act="crback"]', 300);
  if (/Chaos/.test(await bar()) || !/2 Exalted Orbs/.test(await bar())) throw new Error('not one step back: ' + (await bar()));
  if (shots) {
    await b.size(1280, 900);
    await wait(300);
    await b.shot(`${shots}/craft-copy-wide.png`, { captureBeyondViewport: true });
    await b.size(400, 860);
  }
  if (await run('document.documentElement.scrollWidth>innerWidth')) throw new Error('the page scrolls sideways');
  await click('[data-act="crend"]', 300);
  if ((await saved('JSON.stringify(b)')) !== before || (await bar())) throw new Error('trying changed the saved build');
  await click('[data-act="crall"]', 200);
  await click('[data-act="crdrop"]', 300);
  if ((await it()).m.length !== 2) throw new Error('not removed');
  await click('#tu', 400);
  if ((await it()).m.length !== 3 || !(await text('#v-craft .card1'))) throw new Error('not undone');
  await click('[data-act="crnew"]', 200);
  await click('#v-craft [data-act="craft"][data-s]', 300);
  await choose('#cr-q', '2');
  await click('[data-act="crinfo"]', 200);
  if (!(await text('#v-craft .err'))) throw new Error('no message for a missing item level');
  await type('#cr-i', '66');
  await click('[data-act="crinfo"]', 500);
  if (await run("!!document.getElementById('cr-i')")) throw new Error('still asks for the item level');
  await view('loot');
  await click('[data-act="unbag"]', 200);
});
await step('a full bag never blocks the page', async () => {
  await view('home');
  // 60 rare rings that all need the slow answer
  const ms = await run(`(async () => {
    const { app } = await import('./js/core/app.js');
    const { Rules: R } = await import('./js/engine/rules.js');
    const { all } = await import('./js/ui/shell.js');
    const rings = R.G.bases.filter((x) => x.t === 'Ring');
    window.was = app.B.bag;
    app.B.bag = Array.from({ length: 60 }, (_, k) => {
      const x = rings[k % rings.length], ms = R.G.mods.filter((m) => R.okMod(m, x)), of = (p) => ms.filter((m) => m.p === p);
      const m = [of(1)[k % of(1).length], of(0)[k % of(0).length]].map((m) => ({ x: m.t[0][1], p: m.p, g: m.g }));
      return { k: 'item', it: { k: 'r', n: x.t + '|' + x.n, t: 'Ring ' + k, b: 1, i: 80, q: 2, m, r: [] } };
    });
    history.replaceState(null, '', '#loot');
    window.gap = 0;
    let last = performance.now();
    window.tick = setInterval(() => { const n = performance.now(); window.gap = Math.max(window.gap, n - last); last = n; }, 5);
    const t = performance.now();
    all();
    return Math.round(performance.now() - t);
  })()`);
  // Leaving stops the work, and coming back goes on with it
  await view('story', 100);
  const answers = () => run("document.querySelectorAll('.bag .ir').length");
  const early = await answers();
  await wait(400);
  if (early === 60 || (await answers()) !== early) throw new Error('it went on after the screen was left');
  await view('loot', 50);
  let left = 1;
  // Only this screen: another one that was left early keeps its place until it is opened again
  for (let i = 0; i < 150 && left; i++) {
    await wait(200);
    left = await run("document.querySelectorAll('#v-loot [data-job]').length");
  }
  const n = await run("document.querySelectorAll('.bag .ir').length");
  const gap = Math.round(await run('(clearInterval(tick),gap)'));
  await run("(async()=>{const {app}=await import('./js/core/app.js');app.B.bag=window.was;(await import('./js/ui/shell.js')).all()})()");
  if (left || n !== 60) throw new Error(`${n} answers, ${left} missing`);
  if (ms > 1500 || gap > 1500) throw new Error(`blocked for ${ms} and ${gap} ms`);
  return `drawn in ${ms} ms, longest pause ${gap} ms`;
});
await step('an address with a built-in name opens the front page', async () => {
  await view('constructor');
  const ok = await run("!document.getElementById('v-home').hidden");
  await view('loot');
  return ok;
});
await step('a skill can be added and removed, and the removal undone', async () => {
  await view('skills');
  const n = await saved('b.skills.length');
  await click('[data-pick="skill"]');
  await type('#q', 'sword slash');
  await click('#res [data-hit]', 200);
  if ((await saved('b.skills.length')) !== n + 1) throw new Error('not added');
  await click(`[data-act="rms"][data-i="${n}"]`, 200);
  if ((await saved('b.skills.length')) !== n) throw new Error('not removed');
  await click('#tu', 200);
  return (await saved('b.skills.length')) === n + 1;
});
await step('gear, stats, corrupted stats and runes can be added', async () => {
  await view('gear');
  await click('[data-pick="item"][data-s="body"]');
  await type('#q', 'Quilted Vest');
  await run("[...document.querySelectorAll('#res .hit')].find(x=>x.querySelector('b').innerText==='Quilted Vest').click()");
  await wait(200);
  await click('[data-pick="mod"][data-s="body"]');
  await click('#res [data-hit]', 200);
  await click('#pk-x');
  await click('[data-pick="corrupt"][data-s="body"]');
  await click('#res [data-hit]', 200);
  const m = await saved('b.gear.body.m.length');
  if (await run('!!document.querySelector(\'[data-pick="rune"][data-s="body"]\')')) {
    await click('[data-pick="rune"][data-s="body"]');
    await click('#res [data-hit]', 200);
  }
  if (await run("document.getElementById('pk').open")) await click('#pk-x');
  if (m !== 2) throw new Error(`${m} stats instead of 2`);
});
await step('a passive can be found, taken and undone', async () => {
  await view('tree', 400);
  const n = await saved('b.tree.length');
  await type('#tq', 'life');
  const id = await run("[...document.querySelectorAll('#tres [data-act=\"node\"]')].find(x=>x.innerText.startsWith('Take'))?.dataset.n");
  await click(`#tres [data-act="show"][data-n="${id}"]`, 500);
  if (await run("document.getElementById('info').hidden")) throw new Error('no details');
  const seen = await run(
    `(()=>{const e=document.querySelector('#info [data-act="node"]'),r=e.getBoundingClientRect();return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e})()`,
  );
  if (!seen) throw new Error('the Take button is covered or off the screen');
  if (shots) await b.shot(`${shots}/tree-info.png`);
  await click('#info [data-act="node"]', 200);
  if ((await saved('b.tree.length')) <= n) throw new Error('not taken');
  await click('#tundo', 200);
  await type('#tq', '');
  await click('#t-sub', 200);
  await click('#t-main', 200);
  return (await saved('b.tree.length')) === n;
});
await step('the calculator follows a changed cell', async () => {
  await view('calc', 400);
  const was = await text('#c-res b');
  await type('#c-tb input[data-c="sk"]', '500');
  const now = await text('#c-res b');
  if (was === now) throw new Error('the result did not change');
  await click('#c-back');
  if ((await text('#c-res b')) !== was) throw new Error('did not go back');
  await type('#c-what', 'life', 'change');
  await type('#c-foe', 'Bloodthief Lady', 'input');
  await click('[data-act="cfoe"]', 200);
  await click('[data-act="cxlsx"]', 200);
  return `${was} became ${now}`;
});
await step('look up finds every kind of thing', async () => {
  await view('look', 300);
  const kinds = await run("[...document.querySelectorAll('.chip')].map(x=>x.dataset.k)");
  const found = [];
  for (const k of kinds) {
    await click(`.chip[data-k="${k}"]`, 60);
    const n = parseInt((await text('#l-list .lab')).replace(/\D/g, ''));
    if (!n) throw new Error('nothing under ' + (k || 'everything'));
    found.push(`${k || 'all'} ${n}`);
  }
  return found.join(', ');
});
await step('questions are answered', async () => {
  await click('[data-act="chat"]', 200);
  await click('#cqs button', 300);
  for (const q of ['what does evasion do', 'how do I beat a boss', 'zzz qqq']) {
    await type('#cq', q);
    await run("document.getElementById('cf').requestSubmit()");
    await wait(200);
  }
  if (shots) await b.shot(`${shots}/chat.png`);
  const n = await run("document.querySelectorAll('#log .msg').length");
  await click('#ch-x');
  return n === 8;
});
await step('an item copied in the game is read on Loot', async () => {
  await view('loot');
  const paste = async (t) => {
    if (!(await run("!!document.getElementById('f-paste')"))) await click('[data-act="got"][data-k="paste"]', 200);
    if ((await run('document.activeElement.id')) !== 'f-paste') throw new Error('the box is not ready to paste in');
    await type('#f-paste', t);
  };
  await paste('not an item');
  await click('[data-act="paread"]', 200);
  if (!/not an item/.test(await text('#found .err'))) throw new Error('no message');
  if (shots) await b.shot(`${shots}/paste.png`);
  // Pasting is enough, no button needed
  await paste(COPIED.ring.replace('Test Loop', 'Test <img src=x onerror=window.hacked=1>'));
  await run("document.getElementById('f-paste').dispatchEvent(new ClipboardEvent('paste',{bubbles:true}))");
  await wait(400);
  const all = await text('#found');
  if (!/Test <img/.test(all) || !/\+80 to maximum Life/.test(all) || /prefix or a suffix\?/.test(all)) throw new Error('read wrong: ' + all);
  if (!(await text('#ans .ir b'))) throw new Error('no answer');
  if (shots) await b.shot(`${shots}/pasted.png`);
  const n = await saved('b.bag.length');
  await click('#found [data-act="bag"]', 300);
  if ((await saved('b.bag.length')) !== n + 1 || (await saved('b.bag.at(-1).it.m.length')) !== 4) throw new Error('not in the bag');
  await paste(COPIED.magic);
  await click('[data-act="paread"]', 300);
  await click('[data-act="pafix"]', 300);
  if ((await run("document.getElementById('f-ev').value+document.getElementById('f-ilvl').value+document.getElementById('f-life').value")) !== '12042012')
    throw new Error('the form is not filled in');
  await click('#found [data-act="shut"]', 200);
  await paste(COPIED.gem);
  await click('[data-act="paread"]', 300);
  const ok = /Uncut Support Gem/.test(await text('#found')) && (await run("document.querySelector('.lvls [aria-pressed=true]').textContent")) === '3';
  await click('#found [data-act="shut"]', 200);
  return ok && !(await run('window.hacked'));
});
await step('an item says what it goes with, and opens again from the bag', async () => {
  const was = JSON.stringify(await saved('b'));
  const ready = async () => {
    for (let i = 0; i < 200 && (await run("!!document.querySelector('#v-loot [data-job]')")); i++) await wait(50);
  };
  await run(
    "Promise.all([import('./js/core/change.js'),import('./js/core/cyclone.js'),import('./js/core/app.js')]).then(([c,x,{app}])=>c.change(()=>{app.B=Object.assign(x.cyclone(),{name:app.B.name})}))",
  );
  await view('loot', 300);
  await click('.gets [data-k="uni"]', 200);
  await type('#q', 'Apron of Emiran');
  await click('#res [data-hit]', 400);
  await ready();
  const found = await text('#found');
  if (!/What it goes with/.test(found) || !/Bloodied Blade/.test(found)) throw new Error('no combos: ' + found);
  if ((await saved('b.bag.length')) !== 0) throw new Error('it went into the bag by itself');
  if (shots) await b.shot(`${shots}/combos.png`, { captureBeyondViewport: true });
  await click('#found [data-act="bag"]', 300);
  if (await run("!!document.getElementById('found')")) throw new Error('it stayed open');
  await click('[data-act="bagsee"]', 300);
  await ready();
  if (!/What it goes with/.test(await text('#found')) || (await run("!!document.querySelector('#found [data-act=bag]')")))
    throw new Error('not open from the bag');
  await click('[data-act="unbag"]', 300);
  if (await run("!!document.getElementById('found')")) throw new Error('a removed item stayed open');
  if ((await run("document.querySelectorAll('.hope .wish').length")) < 7) throw new Error('places without an answer');
  await run(`Promise.all([import('./js/core/change.js'),import('./js/core/app.js')]).then(([c,{app}])=>c.change(()=>{app.B=${was}}))`);
});
await step('Stats and the header follow every change', async () => {
  const was = JSON.stringify(await saved('b'));
  await view('totals', 200);
  if (await run("document.getElementById('last').checkVisibility()")) throw new Error('the header line is on Stats too');
  const big = () => text('#tot .big dd');
  await run(
    "Promise.all([import('./js/core/change.js'),import('./js/core/app.js'),import('./js/core/cyclone.js')]).then(([c,{app},x])=>{c.change(()=>{app.B=Object.assign(x.cyclone(),{name:app.B.name})});window.n0=document.querySelector('#tot .big dd').innerText;c.change(()=>app.B.skills[0].sup.push('Brutality I'))})",
  );
  await wait(300);
  if (!/Added Brutality I to Cyclone/.test(await text('#chg')) || !/\+[\d.]+% Cyclone damage/.test(await text('#chg')))
    throw new Error('no summary: ' + (await text('#chg')));
  if (!/\+\d/.test(await big())) throw new Error('no difference beside the number: ' + (await big()));
  if (shots) await b.shot(`${shots}/stats.png`, { captureBeyondViewport: true });
  await click('[data-act="since"][data-v="first"]', 200);
  await click('[data-act="restart"]', 200);
  await view('plan', 300);
  if (!/Last change: \+[\d.]+% Cyclone damage/.test(await text('#last'))) throw new Error('not in the header: ' + (await text('#last')));
  // The tree does not go through the same code, and must count too
  await view('tree', 400);
  await click('[data-act="tclear"]', 300);
  if (!/less tough|damage/.test(await text('#last'))) throw new Error('the tree is not followed: ' + (await text('#last')));
  await run(`Promise.all([import('./js/core/change.js'),import('./js/core/app.js')]).then(([c,{app}])=>c.change(()=>{app.B=${was}}))`);
});
await step('the tree says what passives give, and shows their order without changing them', async () => {
  const was = JSON.stringify(await saved('b'));
  await run(
    "Promise.all([import('./js/core/change.js'),import('./js/core/cyclone.js'),import('./js/core/app.js')]).then(([c,x,{app}])=>c.change(()=>{app.B=Object.assign(x.cyclone(),{name:app.B.name})}))",
  );
  await view('tree', 400);
  const ready = async (s) => {
    for (let i = 0; i < 200 && !(await run(`!!document.querySelector('${s}')`)); i++) await wait(50);
  };
  const tree = JSON.stringify(await saved('b.tree'));
  await ready('[data-act="tmark"]');
  await click('[data-tl="best"] [data-act="show"]', 600);
  if (!/points? give|Would give/.test(await text('#info'))) throw new Error('the card does not say what it gives: ' + (await text('#info')));
  await click('[data-act="tmark"]', 200);
  if (await run("!document.getElementById('info').hidden")) throw new Error('the card covers the marks');
  await click('[data-tl="order"] summary', 300);
  await ready('[data-act="tpast"]');
  await click('[data-act="tpast"][data-n="2"]', 300);
  if (!/6 to 15 of 89/.test(await text('#info'))) throw new Error('not that moment: ' + (await text('#info')));
  if (shots) await b.shot(`${shots}/tree-order.png`);
  await click('[data-act="tstep"][data-d="1"]', 200);
  if (!/16 of 89/.test(await text('#info')) || (await run('document.activeElement.innerText')) !== 'Next') throw new Error('Next does not work');
  // Nothing on this page may change the build while the map shows an earlier moment
  await run("import('./js/core/app.js').then(({app})=>{app.treeUndo.push({tree:[],opt:{}});document.getElementById('tundo').disabled=false})");
  for (const s of ['#tundo', '[data-act="tclear"]']) {
    await click(s, 150);
    if (JSON.stringify(await saved('b.tree')) !== tree) throw new Error(s + ' changed the build');
    await click('[data-act="tpast"][data-n="3"]', 200);
  }
  await run("import('./js/core/app.js').then(({app})=>app.treeUndo.pop())");
  await click('[data-act="home"]', 100);
  if (!(await run("document.getElementById('info').hidden"))) throw new Error('Show my build still shows the past');
  await click('[data-tl="order"] .nx:nth-last-child(2) [data-act="tpast"]', 200);
  await click('[data-act="tstep"][data-d="1"]', 200);
  if ((await run('document.activeElement.innerText')) !== 'Back' || !/89/.test(await text('#t-say'))) throw new Error('the keyboard lost its place');
  await run(
    "import('./js/screens/tree-map.js').then(({Tree})=>import('./js/core/app.js').then(({app})=>{window.spot=Tree.screen(app.B.tree.find((i)=>i&&Tree.screen(i)[1]>150&&Tree.screen(i)[1]<300))}))",
  );
  await wait(100);
  const at = JSON.parse(
    await run("(()=>{const r=document.getElementById('cv').getBoundingClientRect();return JSON.stringify([r.x+window.spot[0],r.y+window.spot[1]])})()"),
  );
  for (const n of [1, 2])
    for (const t of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', { type: t, x: at[0], y: at[1], button: 'left', clickCount: n });
  await wait(200);
  if (JSON.stringify(await saved('b.tree')) !== tree) throw new Error('looking at the order changed the build');
  await click('#info [data-act="ninfo"]', 100);
  if ((await run('document.activeElement.dataset.act')) !== 'tpast') throw new Error('Close lost the place');
  if (await run("import('./js/core/app.js').then(({app})=>app.past)")) throw new Error('still in the past');
  await click('[data-tl="order"] summary', 100);
  await run(`Promise.all([import('./js/core/change.js'),import('./js/core/app.js')]).then(([c,{app}])=>c.change(()=>{app.B=${was}}))`);
});
await step('all skills together: how often, another main skill, and undo', async () => {
  const was = JSON.stringify(await saved('b'));
  await run(
    "Promise.all([import('./js/core/change.js'),import('./js/core/cyclone.js'),import('./js/core/app.js')]).then(([c,x,{app}])=>c.change(()=>{app.B=Object.assign(x.cyclone(),{name:app.B.name})}))",
  );
  await view('totals', 300);
  const total = async () => +(await run("document.querySelector('#every .big dd').lastChild.textContent")).replace(/,/g, '');
  const one = await total();
  await click('#use-2-some', 200);
  if ((await saved('b.skills[2].e')) !== 10 || (await run('document.activeElement.id')) !== 'use-2-some') throw new Error('not saved, or the place was lost');
  const two = await total();
  if (!/\+[\d.]+% damage of all skills together/.test(await text('#chg'))) throw new Error('the summary misses it: ' + (await text('#chg')));
  if (!(two > one)) throw new Error(`${two} is not more than ${one}`);
  await type('#ev-2', '5', 'change', 200);
  if ((await saved('b.skills[2].e')) !== 5 || !((await total()) > two)) throw new Error('how often does not count');
  await type('#ev-2', '1', 'change', 200);
  if ((await saved('b.skills[2].e')) !== 3) throw new Error('more often than the skill allows');
  if (shots) await b.shot(`${shots}/together.png`, { captureBeyondViewport: true });
  await click('#use-2-main', 200);
  if ((await saved('b.skills[0].n')) !== 'Worldcutter' || !/Worldcutter\s*Main skill/.test(await text('#every'))) throw new Error('not the main skill');
  if (!(await run("document.activeElement===document.querySelector('#every h2')"))) throw new Error('the keyboard is on a button of another skill');
  await click('#tu', 200);
  if ((await saved('b.skills[0].n')) !== 'Cyclone' || (await saved('b.skills[2].e')) !== 3) throw new Error('not undone');
  await type('#ev-2', '', 'change', 200);
  if ((await saved('b.skills[2].e')) !== 3) throw new Error('an empty field changed it');
  // A real press on a button right after typing: leaving the field must not lose it
  await run("(()=>{const e=document.getElementById('ev-2');e.scrollIntoView({block:'center'});e.focus();e.select()})()");
  await b.send('Input.insertText', { text: '9' });
  const at = JSON.parse(
    await run("(()=>{const r=document.getElementById('use-1-some').getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2])})()"),
  );
  for (const t of ['mousePressed', 'mouseReleased']) {
    await b.send('Input.dispatchMouseEvent', { type: t, x: at[0], y: at[1], button: 'left', clickCount: 1 });
    await wait(80);
  }
  await wait(200);
  if ((await saved('b.skills[2].e')) !== 9 || (await saved('b.skills[1].e')) !== 10) throw new Error('the press or the number was lost');
  await click('#use-1-off', 200);
  await click('#use-2-off', 200);
  if ((await total()) !== one) throw new Error('off still counts');
  await run(`Promise.all([import('./js/core/change.js'),import('./js/core/app.js')]).then(([c,{app}])=>c.change(()=>{app.B=${was}}))`);
});
await step('an orb or other find says where to use it', async () => {
  const was = JSON.stringify(await saved('b'));
  const ready = async () => {
    for (let i = 0; i < 200 && (await run("!!document.querySelector('#v-loot [data-job]')")); i++) await wait(50);
  };
  const find = async (group, name) => {
    await click(`.gets [data-g="${group}"]`, 200);
    await type('#q', name);
    if (!(await text('#res [data-hit]')).startsWith(name)) throw new Error(`${name} is not the first result`);
    await click('#res [data-hit]', 300);
    await ready();
  };
  await run(
    "Promise.all([import('./js/core/change.js'),import('./js/core/cyclone.js'),import('./js/core/app.js')]).then(([c,x,{app}])=>c.change(()=>{app.B=Object.assign(x.cyclone(),{name:app.B.name})}))",
  );
  await view('loot', 300);
  await find('orb', "Artificer's Orb");
  if (await run("!!document.querySelector('#ans [data-act=do]')")) throw new Error('an answer before the question');
  await click('[data-act="sock"][data-o="2"]', 300);
  await ready();
  await click('#tu', 300);
  await ready();
  if ((await saved('b.gear.w1m.o')) !== undefined) throw new Error('a wrong socket answer cannot be undone');
  await click('[data-act="sock"][data-o="0"]', 300);
  await ready();
  if (!/Rune in it/.test(await text('#ans'))) throw new Error('no rune: ' + (await text('#ans')));
  if (shots) await b.shot(`${shots}/orb.png`, { captureBeyondViewport: true });
  await click('#ans [data-act="do"]', 300);
  if ((await saved('b.gear.w1m.o')) !== 1) throw new Error('the socket was not saved');
  await find('orb', "Blacksmith's Whetstone");
  await type('#ans [data-ql]', '20', 'change', 400);
  if ((await saved('b.gear.w1m.y')) !== 20) throw new Error('the quality was not saved');
  await click('#tu', 300);
  if ((await saved('b.gear.w1m.y')) === 20) throw new Error('a wrong quality cannot be undone');
  const kept = await run(
    "Promise.all([import('./js/core/app.js'),import('./js/screens/photo.js'),import('./js/screens/finds.js')]).then(([{app},p,f])=>{const was=app.found;app.found=p.formOf({k:'r',n:'Body Armour|Heavy Plate',t:'Test',b:1,m:[],h:[],r:[],q:2,i:60,a:[453,0,0,0],y:20,o:2});const it=f.readItem();app.found=was;return [it.y,it.o].join()})",
  );
  if (kept !== '20,2') throw new Error('correcting an item loses its quality or socket: ' + kept);
  await find('drop', 'Liquid Paranoia');
  await click('#found [data-act="bag"]', 300);
  await ready();
  if ((await saved('b.bag[0].n')) !== 'Liquid Paranoia' || !/Liquid Paranoia/.test(await text('.bag'))) throw new Error('not in the bag');
  await click('[data-act="bagsee"]', 300);
  await ready();
  if (!/What it does/.test(await text('#found'))) throw new Error('not open from the bag');
  await click('[data-act="unbag"]', 300);
  await find('omen', 'Omen of Whittling');
  await find('other', 'Waystone');
  await click('#found [data-act="shut"]', 200);
  await run(`Promise.all([import('./js/core/change.js'),import('./js/core/app.js')]).then(([c,{app}])=>c.change(()=>{app.B=${was}}))`);
});
await step('a pasted photo answer fills in the build', async () => {
  await view('loot');
  await click('[data-act="photo"]', 300);
  if ((await run('location.hash')) !== '#loot') throw new Error('Loot did not open');
  if (shots) await b.shot(`${shots}/photo.png`);
  await type('#shot-a', 'not an answer');
  await click('[data-act="pread"]');
  if (!(await text('#shotr .err'))) throw new Error('no message for a bad answer');
  const answer = {
    summary: 'A <img src="x" onerror=window.hacked=1> screen',
    character: { level: 33 },
    items: [],
    skills: [{ name: 'Sword Slash', level: 5, supports: null }],
  };
  await type('#shot-a', 'Here it is: ' + JSON.stringify(answer));
  await click('[data-act="pread"]', 200);
  await click('[data-act="pfill"]', 300);
  return (await saved('b.level')) === 33 && (await saved("b.skills.some(s=>s.n==='Sword Slash'&&s.l===5)"));
});
await step('a Path of Building code becomes a new build', async () => {
  const all = async () => JSON.parse(await run("localStorage.getItem('build-buddy-1')"));
  const was = await all();
  const count = async () => Object.keys((await all()).list).length;
  const n = await count();
  await view('more');
  await click('#v-more [data-act="import"]');
  await type('#cd-v', 'eNoBroken_code-that-is-not-complete');
  await click('#cd-go', 300);
  if (!/not a complete/.test(await text('#cd-e')) || (await count()) !== n) throw new Error('a broken code: ' + (await text('#cd-e')));
  const lich = { cls: 'Witch', sub: 'Lich', level: 61, tree: [], opt: {}, skills: [{ n: 'Fireball', l: 9, w: 0, q: 1, sup: [] }] };
  await type('#cd-v', await pack(xmlOf(lich, { stats: { Str: 77 } })));
  await click('#cd-go', 900);
  if ((await count()) !== n + 1) throw new Error('it did not come in: ' + (await text('#cd-e')));
  if ((await saved('b.cls+b.sub+b.level+b.skills[0].n')) !== 'WitchLich61Fireball') throw new Error('wrong build');
  if (!/Your build is in/.test(await text('#cd')) || !/Strength 77/.test(await text('#cd-r'))) throw new Error('no summary: ' + (await text('#cd')));
  if (shots) await b.shot(`${shots}/import.png`);
  await click('#cd-ok', 300);
  if ((await run('location.hash')) !== '#overview' || (await run("document.getElementById('cd').open"))) throw new Error('the window stays');
  for (const v of VIEWS) await view(v, 120);
  if (await run("!!window.hacked||!!document.querySelector('img[src=x]')")) throw new Error('its text ran as code');
  // The other builds are as they were, and a second import starts with an empty window
  const now = await all();
  for (const [id, x] of Object.entries(was.list)) if (JSON.stringify(now.list[id]) !== JSON.stringify(x)) throw new Error('another build changed');
  await view('more');
  await click('#v-more [data-act="import"]');
  if (!(await run("(({hidden:a,value:v},r)=>!a&&!v&&r)(document.getElementById('cd-v'),document.getElementById('cd-r').hidden)")))
    throw new Error('the window is not empty');
  await click('#cd-x');
});
await step('text from outside is never run as code', async () => {
  const evil = '<img src="x" onerror=window.hacked=1>';
  const code = await run(
    `(()=>{const s=JSON.parse(localStorage.getItem('build-buddy-1'));const b=s.list[s.cur];b.name=b.notes=${JSON.stringify(evil)};b.gear.helmet={k:'r',n:'Helmet|Shabby Hood',t:${JSON.stringify(evil)},m:[{x:${JSON.stringify(evil)},p:1,g:'x'}],r:[${JSON.stringify(evil)}]};delete b.at;return 'BUILD1:'+btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(b))))})()`,
  );
  await view('more');
  await click('#v-more [data-act="import"]');
  await type('#cd-v', 'BUILD1:zzz');
  await click('#cd-go');
  if (!(await text('#cd-e'))) throw new Error('no message for a bad code');
  await type('#cd-v', code);
  await click('#cd-go', 500);
  for (const v of VIEWS) await view(v, 120);
  await click('[data-act="chat"]', 200);
  await click('#ch-x');
  if (await run("!!window.hacked||!!document.querySelector('img[src=x]')")) throw new Error('it ran');
  return (await saved('b.name')).startsWith('<img');
});
await step('every other button works', async () => {
  // Presses one button of every kind on every screen. Undo, dialogs and new screens may follow, so each press starts clean
  const skip = ['del', 'install', 'ccopy', 'cxlsx'];
  const done = new Set();
  for (const v of VIEWS) {
    for (let i = 0; i < 40; i++) {
      await view(v, 90);
      const k =
        await run(`(()=>{for(const d of document.querySelectorAll('dialog[open]'))d.close();for(const d of document.querySelectorAll('main details'))d.open=true;
const done=new Set(${JSON.stringify([...done])});for(const e of document.querySelectorAll('main button[data-act],main button[data-pick]')){const k=(e.dataset.act||'pick '+e.dataset.pick);if(!e.offsetParent||e.disabled||done.has(k)||${JSON.stringify(skip)}.includes(k))continue;e.click();return k}return ''})()`);
      if (!k) break;
      done.add(k);
      await wait(70);
    }
  }
  await run("for(const d of document.querySelectorAll('dialog[open]'))d.close()");
  return `${done.size} kinds: ${[...done].join(', ')}`;
});
await step('a build can be deleted, and brought back', async () => {
  await view('more', 200);
  const count = () => run("Object.keys(JSON.parse(localStorage.getItem('build-buddy-1')).list).length");
  const n = await count();
  await click('[data-act="del"]', 200);
  if ((await count()) !== n - 1) throw new Error('not deleted');
  await click('#tu', 200);
  return (await count()) === n;
});
await step('builds can be switched, copied, compared and deleted', async () => {
  await view('home', 300);
  const cards = () => run("document.querySelectorAll('.card:not(.new)').length");
  const n = await cards();
  await click('[data-act="bdup"]', 300);
  if ((await cards()) !== n + 1) throw new Error('not copied');
  const other = await run('[...document.querySelectorAll(\'.card:not(.open) [data-act="bopen"]\')].at(-1).dataset.id');
  await click(`[data-act="bcmp"][data-id="${other}"]`, 400);
  if ((await run('location.hash')) !== '#totals' || !(await run("!!document.querySelector('#cmp table')"))) throw new Error('no comparison');
  await type('#which', other, 'change');
  if ((await saved('s.cur')) !== other || (await run('location.hash')) !== '#totals') throw new Error('not switched');
  await view('home', 300);
  await click(`[data-act="del"][data-id="${other}"]`, 300);
  if ((await cards()) !== n) throw new Error('not deleted');
  await click('#tu', 300);
  return (await cards()) === n + 1 && (await saved('s.cur')) === other;
});
await step('shared links ask first, repeat links do not pile up, broken ones say so', async () => {
  const count = () => run("Object.keys(JSON.parse(localStorage.getItem('build-buddy-1')).list).length");
  await view('home', 200);
  await click('[data-act="bcode"]', 200);
  const link = await run("document.getElementById('cd-v').value");
  await click('#cd-x');
  const n = await count();
  await run('location.hash=' + JSON.stringify(link.slice(link.indexOf('#'))));
  await wait(300);
  if ((await count()) !== n) throw new Error('made a second copy');
  await view('more', 200);
  await type('#b-lvl', '44', 'change');
  await run('location.hash=' + JSON.stringify(link.slice(link.indexOf('#'))));
  await wait(300);
  if ((await count()) !== n) throw new Error('saved without asking');
  if (!(await text('#cd-s')).includes('level ')) throw new Error('does not say what is in the link');
  await click('#cd-x');
  if ((await count()) !== n) throw new Error('saved after a no');
  await run('location.hash=' + JSON.stringify(link.slice(link.indexOf('#'))));
  await wait(300);
  await click('#cd-ok', 300);
  if ((await count()) !== n + 1 || (await run('location.hash')) !== '#overview') throw new Error('not added after a yes');
  await run("location.hash='#b='+'A'.repeat(500000)");
  await wait(300);
  if ((await count()) !== n + 1 || (await run("document.getElementById('cd').open"))) throw new Error('took a link that is far too long');
  await run("location.hash='#b=zzz'");
  await wait(300);
  return (await text('#toast')).includes('not complete');
});
await step('a build can have no subclass, and the story decides the resistances', async () => {
  await view('more', 200);
  const was = await run("document.getElementById('b-sub').value");
  await type('#b-sub', '', 'change');
  if (!(await saved("b.sub===''"))) throw new Error('subclass is still there');
  if ((await text('#me-s')).includes(was)) throw new Error('the header still says ' + was);
  await type('#b-pen', '20', 'change');
  if (!(await saved('b.pen===20'))) throw new Error('story answer not saved');
  await view('tree', 300);
  if (!(await run("document.getElementById('t-sub').disabled"))) throw new Error('a tree for no subclass');
  await view('home', 200);
  await view('more', 200);
  await type('#b-pen', '', 'change');
  await type('#b-sub', was, 'change');
  return saved(`b.sub===${JSON.stringify(was)}&&b.pen===undefined`);
});
await step('steps tried on a copy are compared with the item itself', async () => {
  const before = await run("localStorage.getItem('build-buddy-1')");
  // Two strong rings are worn, and a weaker one and a full magic one are in the bag
  await run(
    `Promise.all([import('./js/core/clean.js'),import('./js/engine/stats.js')]).then(([c,S])=>{const s=JSON.parse(localStorage.getItem('build-buddy-1')),b=s.list[s.cur];
const ring=(t,q,...m)=>c.cleanItem(S.Stats.read({k:'r',n:'Ring|Sapphire Ring',t,b:1,i:80,q,r:[],m:m.map(x=>S.Stats.line(x))}).it);
b.gear.ring1=ring('One',2,'+110 to maximum Life','+40% to Fire Resistance','+40% to Lightning Resistance');b.gear.ring2=ring('Two',2,'+110 to maximum Life','+40% to Cold Resistance');
b.bag=[{k:'item',it:ring('Weak',2,'+50 to maximum Life','+20% to Fire Resistance')},{k:'item',it:ring('Magic',1,'+50 to maximum Life','+20% to Fire Resistance')}];
localStorage.setItem('build-buddy-1',JSON.stringify(s))})`,
  );
  const fresh = async () => {
    await b.send('Page.reload');
    await wait(1500);
    await view('craft', 300);
  };
  await fresh();
  const bar = () => text('#cr-bar');
  const on = () => run('document.activeElement.dataset.act||document.activeElement.tagName');
  const open = async (d) => {
    await click(`#v-craft [data-act="craft"]${d}`, 300);
    await click('[data-act="crtry"]', 300);
    if (/%/.test(await bar())) throw new Error('a change before the first step: ' + (await bar()));
    if ((await on()) !== 'H2') throw new Error('the keyboard is on ' + (await on()));
  };
  await open('[data-w="0"]');
  // A stat that helps makes it better, also when the worn ring is stronger
  await click('[data-act="crpick"]', 300);
  if (!/\+[\d.]+%/.test(await bar()) || /−/.test(await bar())) throw new Error('not better: ' + (await bar()));
  if ((await on()) !== 'H2') throw new Error('the keyboard is on ' + (await on()));
  await click('[data-act="crall"]', 200);
  if (await run('!!document.querySelector(\'[data-act="crall"]\')')) throw new Error('not all shown');
  // Back from halfway a Chaos Orb
  await click('[data-act="crtake"][data-v="Chaos Orb"]', 300);
  await click('[data-act="crback"]', 300);
  if (!/1 Exalted Orb\./.test(await bar()) || /Chaos/.test(await bar())) throw new Error('not back from halfway: ' + (await bar()));
  if ((await on()) !== 'crback') throw new Error('the keyboard left Undo for ' + (await on()));
  await click('[data-act="crend"]', 300);
  if ((await on()) !== 'H2') throw new Error('the keyboard is on ' + (await on()));
  await click('[data-act="crnew"]', 200);
  // An essence on the magic one, then the ring that is worn
  await open('[data-w="1"]');
  await click('[data-act="crpick"][data-o^="e|"]', 300);
  if (!/1 .*Essence of /.test(await bar()) || !/Rare ring/i.test(await text('#v-craft .card1'))) throw new Error('no essence: ' + (await bar()));
  await click('[data-act="crend"]', 200);
  await click('[data-act="crnew"]', 200);
  const worn = await saved('JSON.stringify(b)');
  await open('[data-s="ring1"]');
  await click('[data-act="crtake"]', 300);
  if (!/−[\d.]+%/.test(await bar())) throw new Error('losing the best stat costs nothing: ' + (await bar()));
  await click('[data-act="crend"]', 200);
  if ((await saved('JSON.stringify(b)')) !== worn) throw new Error('trying changed the saved build');
  // Without the damage numbers there is nothing to try
  await run(
    "Promise.all([import('./js/engine/damage-engine.js'),import('./js/core/app.js'),import('./js/screens/craft.js')]).then(([d,a,c])=>{const was=d.Dmg.ready;d.Dmg.ready=()=>false;a.app.dFail=true;c.craft();d.Dmg.ready=was;a.app.dFail=false})",
  );
  if (await run('!!document.querySelector(\'[data-act="crtry"]\')')) throw new Error('a button that does nothing');
  await run(`localStorage.setItem('build-buddy-1',${JSON.stringify(before)})`);
  await fresh();
});
await step('a build made to be slow leaves the page usable', async () => {
  const before = await run("localStorage.getItem('build-buddy-1')");
  await run(
    `Promise.all([import('./js/engine/rules.js'),import('./js/core/clean.js')]).then(([r,c])=>{const s=JSON.parse(localStorage.getItem('build-buddy-1'));s.list.heavy={...c.clean((${heavy})(r.Rules)),at:1};s.cur='heavy';localStorage.setItem('build-buddy-1',JSON.stringify(s))})`,
  );
  await run("location.hash='plan'");
  await b.send('Page.reload');
  await wait(800);
  // The longest time without an answer, while the numbers are still coming in
  let worst = 0;
  let from = Date.now();
  await run("location.hash='overview'");
  if (!(await text('#v-overview')).includes('Heavy')) await wait(50);
  await run('1');
  worst = Date.now() - from;
  await run("location.hash='plan'");
  await wait(300);
  for (const part of ['skills', 'gear', 'points']) {
    let t = Date.now();
    await run(`document.querySelector('[data-act="ppart"][data-v="${part}"]').click()`);
    worst = Math.max(worst, Date.now() - t);
    for (let i = 0; i < 12; i++) {
      t = Date.now();
      await run('1');
      worst = Math.max(worst, Date.now() - t);
      await wait(60);
    }
  }
  for (const v of ['loot', 'totals']) {
    for (let i = 0; i < 12; i++) {
      const t = Date.now();
      await run(i ? '1' : `location.hash='${v}'`);
      worst = Math.max(worst, Date.now() - t);
      await wait(60);
    }
  }
  if (worst > 2000) throw new Error(`no answer for ${worst} ms`);
  await view('home', 300);
  await click('[data-act="del"][data-id="heavy"]', 300);
  if (await saved('s.list.heavy')) throw new Error('could not be deleted');
  await run(`localStorage.setItem('build-buddy-1',${JSON.stringify(before)})`);
  await b.send('Page.reload');
  await wait(1500);
  return true;
});
await step('another tab never erases builds, and unreadable ones are kept', async () => {
  await run(
    "(()=>{const s=JSON.parse(localStorage.getItem('build-buddy-1'));s.list.other={...s.list[s.cur],name:'From another tab',at:1};localStorage.setItem('build-buddy-1',JSON.stringify(s))})()",
  );
  await view('more', 200);
  await type('#notes', 'hello');
  if (!(await saved("s.list.other&&b.notes==='hello'"))) throw new Error('lost the other build');
  const whole = await run("localStorage.getItem('build-buddy-1')");
  await run("localStorage.setItem('build-buddy-1',localStorage.getItem('build-buddy-1').slice(0,-1))");
  await b.send('Page.reload');
  await wait(1500);
  const kept = await run("localStorage.getItem('build-buddy-broken')?.length");
  await run(`localStorage.setItem('build-buddy-1',${JSON.stringify(whole)})`);
  await b.send('Page.reload');
  await wait(1500);
  return kept === whole.length - 1;
});
await step('odd words and typed-in supports do not break a screen', async () => {
  await run(
    "(()=>{const s=JSON.parse(localStorage.getItem('build-buddy-1')),b=s.list[s.cur];b.at=Date.now();b.bag=[{k:'support',l:2}];b.skills[0].sup=['My support','constructor'];b.skills.push({n:'__proto__',l:1,w:0,q:1,sup:[]},{n:'constructor',l:1,w:0,q:1,sup:[]});b.gear.ring1={k:'r',n:Object.values(b.gear)[0].n,m:[{x:'constructor',p:1,g:'x'},{x:'toString',p:1,g:'y'}],r:[]};localStorage.setItem('build-buddy-1',JSON.stringify(s))})()",
  );
  await b.send('Page.reload');
  await wait(1800);
  for (const v of VIEWS) await view(v, 200);
});
await step('light and dark can be chosen', async () => {
  for (const t of ['light', 'dark']) {
    await type('#theme', t, 'change');
    if ((await run('document.documentElement.dataset.theme')) !== t) throw new Error(t);
  }
});
await step('it opens without internet', async () => {
  const kept = await run("Object.keys(JSON.parse(localStorage.getItem('build-buddy-1')).list).length");
  await run("navigator.serviceWorker.register('sw.js').then(()=>navigator.serviceWorker.ready).then(()=>1)");
  await wait(600);
  await new Promise((r) => {
    server.close(r);
    server.closeAllConnections();
  });
  await b.go(URL0 + '#calc', 200);
  await b.send('Page.reload');
  await wait(2000);
  const res = await text('#c-res b');
  const now = await run("Object.keys(JSON.parse(localStorage.getItem('build-buddy-1')).list).length");
  await b.go(URL0 + 'legal.html', 500);
  const legal = await text('h1');
  server = null;
  if (!res || !legal.startsWith('Legal')) throw new Error(`calculator "${res}", legal page "${legal}"`);
  return now === kept;
});

await b.close();
server?.close();
console.log(failed ? `${failed} failed` : 'All passed');
process.exit(failed ? 1 : 0);

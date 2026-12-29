// The frame around every screen: tabs, header, and which screen is showing.

// Add a screen: write a function that draws it, add it here, and add its section to index.html
import { app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { Rules } from '../engine/rules.js';
import { toast } from '../core/change.js';
import { icon } from './icons.js';
import { hero, now } from '../screens/buddy.js';
import { next } from '../screens/ideas.js';
import { plan } from '../screens/plan.js';
import { skills } from '../screens/skills.js';
import { gear } from '../screens/gear.js';
import { tree } from '../screens/tree.js';
import { damage, defence } from '../screens/damage.js';
import { calculator } from '../screens/calculator.js';
import { totals } from '../screens/totals.js';
import { story } from '../screens/story.js';
import { look } from '../screens/look.js';
import { loot } from '../screens/loot.js';
import { craft } from '../screens/craft.js';
import { home } from '../screens/home.js';
import { more, picker } from '../screens/more.js';

const SCREENS = { home, now, loot, craft, plan, skills, gear, tree, damage, defence, calc: calculator, totals, story, look, more };
const TABS = [
  { icon: 'buddy', name: 'Buddy', views: { now: 'Buddy', loot: 'Loot', craft: 'Craft' } },
  { icon: 'build', name: 'Build', views: { plan: 'Plan', skills: 'Skills', gear: 'Gear', more: 'Details' } },
  { icon: 'tree', name: 'Tree', views: { tree: 'Tree' } },
  { icon: 'numbers', name: 'Numbers', views: { damage: 'Damage', defence: 'Defence', calc: 'Calculator', totals: 'Totals' } },
  { icon: 'story', name: 'Story', views: { story: 'Story' } },
];
const lastView = {}; // each tab opens where you left it

export const view = () => (Object.hasOwn(SCREENS, location.hash.slice(1)) ? location.hash.slice(1) : 'home');

function tabs(v) {
  const tab = TABS.find((t) => v in t.views);
  if (tab) lastView[tab.name] = v;
  $('tabs').innerHTML = TABS.map(
    (t) =>
      `<a class="c-${t.icon}" href="#${lastView[t.name] || Object.keys(t.views)[0]}"${t === tab ? ' aria-current="page"' : ''}>${icon(t.icon)}<span>${t.name}</span></a>`,
  ).join('');
  const sub = tab ? Object.entries(tab.views) : [];
  $('sub').hidden = sub.length < 2;
  $('sub').innerHTML = sub.map(([k, t]) => `<a href="#${k}"${k === v ? ' aria-current="page"' : ''}>${t}</a>`).join('');
}

// Works out the totals and problems that every screen uses, and shows them in the header
export function strip() {
  const b = app.B;
  const T = (app.T = Rules.totals(b));
  const P = (app.P = Rules.check(b, T));
  const n = P.out.length;
  $('me-s').innerHTML = `Level ${b.level} ${esc(b.sub)}${n ? `, <span class="bad">${n} ${n === 1 ? 'thing' : 'things'} to fix</span>` : ''}${
    app.unsaved ? ', <span class="bad">not saved: storage is full or blocked</span>' : ''
  }`;
}

// One broken part must never keep the rest of the app from opening
function safely(draw) {
  try {
    draw();
  } catch (e) {
    console.error(e);
    toast('Part of this screen could not be shown. If you just added something, remove it again');
  }
}
export function all() {
  const has = !!app.B;
  const v = has ? view() : 'home';
  app.ACTS = [];
  document.body.dataset.view = v;
  picker();
  $('site').hidden = false;
  $('edit').hidden = v === 'home';
  $('tabs').hidden = $('me').hidden = !has;
  $('me-s').hidden = !has || v === 'home';
  for (const x of document.querySelectorAll('#top .ic')) x.hidden = !has;
  tabs(v);
  for (const x of Object.keys(SCREENS)) {
    $('v-' + x).hidden = x !== v;
    if (x !== v && (x === 'damage' || x === 'defence')) $('v-' + x).innerHTML = '';
  }
  if (!has) {
    hero(false);
    $('next').hidden = true;
    return safely(home);
  }
  strip();
  safely(() => hero(v === 'now'));
  safely(next);
  safely(SCREENS[v]);
}

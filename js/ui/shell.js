// The frame around every screen: tabs, header, and which screen is showing.

// Add a screen: write a function that draws it, add it here, and add its section to index.html
import { app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { Rules } from '../engine/rules.js';
import { toast } from '../core/change.js';
import { icon } from './icons.js';
import { fix } from '../screens/fix.js';
import { next } from '../screens/ideas.js';
import { overview } from '../screens/overview.js';
import { plan } from '../screens/plan.js';
import { skills } from '../screens/skills.js';
import { gear } from '../screens/gear.js';
import { tree } from '../screens/tree.js';
import { damage, defence } from '../screens/damage.js';
import { calculator } from '../screens/calculator.js';
import { last, totals } from '../screens/totals.js';
import { seen } from '../core/past.js';
import { story } from '../screens/story.js';
import { look } from '../screens/look.js';
import { loot } from '../screens/loot.js';
import { craft } from '../screens/craft.js';
import { home } from '../screens/home.js';
import { more, picker } from '../screens/more.js';

const SCREENS = { home, overview, plan, skills, gear, damage, defence, calc: calculator, totals, more, loot, craft, tree, story, look };
// The first screen of a tab opens first. `under` holds screens that open from another one and have no place in the menu
const TABS = [
  {
    icon: 'build',
    name: 'Plan',
    views: { overview: 'Overview', plan: 'Plan', totals: 'Stats', more: 'Details' },
    under: { skills: 'plan', gear: 'plan', damage: 'totals', defence: 'totals', calc: 'totals' },
  },
  { icon: 'item', name: 'Loot', views: { loot: 'Loot', craft: 'Craft' } },
  { icon: 'tree', name: 'Tree', views: { tree: 'Tree' } },
  { icon: 'story', name: 'Story', views: { story: 'Story' } },
  { icon: 'look', name: 'Look up', views: { look: 'Look up' } },
];
const NUMBERS = { totals: 'All stats', damage: 'Damage', defence: 'Defence', calc: 'Calculator' };
const OLD = { now: 'plan' }; // addresses that people may have saved

export const view = () => {
  const v = location.hash.slice(1);
  if (Object.hasOwn(OLD, v)) return OLD[v];
  return Object.hasOwn(SCREENS, v) ? v : 'home';
};

const links = (l, here) =>
  Object.entries(l)
    .map(([k, t]) => `<a href="#${k}"${k === here ? ' aria-current="page"' : ''}>${t}</a>`)
    .join('');
function tabs(v) {
  const tab = TABS.find((t) => v in t.views || v in (t.under || {}));
  $('tabs').innerHTML = TABS.map(
    (t) => `<a href="#${Object.keys(t.views)[0]}"${t === tab ? ' aria-current="page"' : ''}>${icon(t.icon)}<span>${t.name}</span></a>`,
  ).join('');
  const here = tab?.under?.[v] || v;
  $('sub').hidden = !tab || Object.keys(tab.views).length < 2;
  $('sub').innerHTML = tab ? links(tab.views, here) : '';
  $('sub2').hidden = !(v in NUMBERS);
  $('sub2').innerHTML = links(NUMBERS, v);
}

// Works out the totals and problems that every screen uses, and shows them in the header
export function strip() {
  const b = app.B;
  const T = (app.T = Rules.totals(b));
  const P = (app.P = Rules.check(b, T));
  const n = P.out.length;
  $('me-s').innerHTML = `Level ${b.level} ${esc(Rules.who(b))}${n ? `, <span class="bad">${n} ${n === 1 ? 'thing' : 'things'} to fix</span>` : ''}${
    app.unsaved ? ', <span class="bad">not saved: storage is full or blocked</span>' : ''
  }`;
  seen(app.S.cur, b);
  // Stats shows the same in full, and the front page is about all builds
  safely(() => last(['home', 'totals'].includes(view())));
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
  $('bar').hidden = !has || v === 'home';
  for (const x of document.querySelectorAll('#top .ic')) x.hidden = !has;
  tabs(v);
  for (const x of Object.keys(SCREENS)) {
    $('v-' + x).hidden = x !== v;
    if (x !== v && (x === 'damage' || x === 'defence')) $('v-' + x).innerHTML = '';
  }
  if (!has) {
    fix(false);
    $('next').hidden = true;
    return safely(home);
  }
  strip();
  safely(() => fix(v === 'plan' || v === 'overview'));
  safely(next);
  safely(SCREENS[v]);
}

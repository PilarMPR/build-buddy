// Numbers tab: damage and defence, worked out by the engine.
import { app } from '../core/app.js';
import { change } from '../core/change.js';
import { Dmg } from '../engine/damage-engine.js';
import { Damage } from './damage-view.js';
import { Defence } from './defence-view.js';
import { manaTable } from './mana-view.js';
import { view } from '../ui/shell.js';
import { $, panels } from '../core/dom.js';

let rT = 0,
  nT = 0;
export function defence() {
  const open = [...document.querySelectorAll('#v-defence details')].map((x) => x.open);
  $('v-defence').innerHTML = panels(Defence.render(app.B, { failed: app.gFail, test: '95 of every 100' }));
  document.querySelectorAll('#v-defence details').forEach((x, i) => (x.open = !!open[i]));
  clearTimeout(nT);
  nT = setTimeout(() => {
    if (view() === 'defence' && $('best')) {
      $('best').innerHTML = Defence.bestHTML(app.B, app.ACTS);
      $('tougher').innerHTML = Defence.tougherHTML(app.B, app.ACTS);
    }
  }, 30);
}
export function damage() {
  const open = [...document.querySelectorAll('#v-damage details')].map((x) => x.open),
    x = document.querySelector('#v-damage .scrl')?.scrollLeft;
  $('v-damage').innerHTML = panels(Damage.render(app.B, { failed: app.dFail, test: '95 of every 100' }) + manaTable(app.B, Damage.pick(app.B), app.mFail));
  document.querySelectorAll('#v-damage details').forEach((d, i) => (d.open = !!open[i]));
  const table = document.querySelector('#v-damage .scrl');
  if (table && x) table.scrollLeft = x;
  clearTimeout(rT);
  rT = setTimeout(() => {
    if (view() === 'damage' && $('raise')) $('raise').innerHTML = Damage.raiseHTML(app.B, app.ACTS) || '<p class="sub">Nothing to try yet.</p>';
  }, 30);
}
export const sim = (f, id) => {
  const y = scrollY;
  change(() => {
    app.B.sim = Damage.cleanSim({ ...Dmg.defSim(app.B), ...(app.B.sim || {}) });
    f(app.B.sim);
  });
  scrollTo(0, y);
  if (id) $(id)?.focus({ preventScroll: true });
};

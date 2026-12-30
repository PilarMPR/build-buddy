// The Mana part of the Damage screen: where the cost of the chosen skill comes from, and how long your mana lasts with it.
import { esc } from '../core/dom.js';
import { Dmg } from '../engine/damage-engine.js';
import { Mana } from '../engine/mana.js';

const n1 = Mana.n1;
const n2 = (x) => String(Math.round(x * 100) / 100);
const by = (x) => `× ${n2(x)}`;
const pc = (v) => `${v > 0 ? '+' : '−'}${n1(Math.abs(v))}%`;

function rows(x) {
  const l = [];
  let n = 0;
  const top = (h) => l.push({ h });
  const row = (t, v, how = '', src = [], k = '') => l.push({ n: ++n, t, v, how, src, k }) && n;
  const p = x.parts;
  const list = (...a) => a.flat().map((s) => [s.src, pc(s.v)]);
  const unit = x.held ? ' a second' : '';

  top('What it costs');
  row(`Mana${unit}, before supports`, n1(x.held || x.base), `${x.n} at gem level ${x.level}`);
  if (x.more)
    row(
      'Extra cost',
      `+${n1(x.more)}`,
      'A share of all your mana',
      p.extra.map((s) => [s.src, `+${n1(s.v)}`]),
    );
  if (x.mult !== 1) row('Supports', by(x.mult), 'Most supports make a skill cost more', list(p.mult));
  const other = x.inc * p.costMore.concat(p.less).reduce((a, s) => a * (1 + s.v / 100), 1);
  if (p.cost.length || p.costMore.length || p.less.length) row('Other changes to the cost', by(other), '', list(p.cost, p.costMore, p.less));
  if (x.thrift !== 1) row('Cost efficiency', `÷ ${n2(x.thrift)}`, 'Twice the efficiency is half the cost', list(p.thrift));
  if (x.life) row('Paid with life', `−${n1(x.life * 100)}%`, 'This part takes life, not mana', list(p.life));
  let goes = 0;
  if (x.held) {
    if (Math.abs(x.faster - 1) > 0.001) row('Your speed', by(x.faster), 'Being faster also makes this skill cost more');
    goes = row('Mana it takes a second', n1(x.holds), 'For as long as you hold it', [], 'mid');
  } else {
    const each = row(
      { totem: 'Mana for each totem', reload: 'Mana each time you reload' }[x.when] || 'Mana each time',
      n1(x.cost),
      'Rounded to a whole number',
      [],
      'mid',
    );
    if (x.use && x.cost) {
      const u = row('Times you use it a second', n2(x.use), 'If you never stop');
      goes = row('Mana it takes a second', n1(x.per), `Row ${each} × row ${u}`, [], 'mid');
    }
  }
  top('What comes back');
  row('Your mana', n1(x.mana));
  row('Back a second, before bonuses', n1(x.own + x.fromLife), x.own ? '4% of your mana' : '');
  const rate = x.rate * x.heal;
  if (Math.abs(rate - 1) > 0.001) row('Mana regeneration rate', by(rate), 'All increases are added up first', list(p.rate, p.rateMore, p.heal, p.healMore));
  const back = row('Mana back a second', n1(x.back), '', [], 'mid');
  if (x.lasts === Infinity) row('How long it lasts', 'Always enough', goes ? `Row ${back} is more than row ${goes}` : 'This skill takes no mana', [], 'end');
  else if (x.short) row('How long it lasts', 'Not enough', 'One use costs more mana than you have', [], 'end');
  else if (x.lasts !== null)
    row(
      'How long it lasts',
      x.lasts > 300 ? 'Over 5 min' : `${n1(x.lasts)}\u00a0s`,
      `Your mana, with row ${goes} going out and row ${back} coming in`,
      [],
      'end',
    );
  return l;
}
const draw = (z) =>
  z.h
    ? `<tr class="sec"><th colspan="3" scope="colgroup">${esc(z.h)}</th></tr>`
    : `<tr class="${z.k}"><td class="rn">${z.n}</td><th scope="row">${esc(z.t)}${z.how ? `<small>${esc(z.how)}</small>` : ''}${
        z.src.length
          ? `<details><summary>${z.src.length} ${z.src.length === 1 ? 'source' : 'sources'}</summary><ul>${z.src.map(([n, v]) => `<li><span>${esc(n)}</span> <b>${esc(v)}</b></li>`).join('')}</ul></details>`
          : ''
      }</th><td>${esc(z.v)}</td></tr>`;

export function manaTable(b, i, failed) {
  if (!Dmg.ready() || !b.skills[i]) return '';
  const title = '<h2 class="mt" id="mana">Mana</h2>';
  if (!Mana.ready()) return `${title}<p class="sub">${failed ? 'The mana costs did not load. Reload the page to try again.' : 'Loading the mana costs.'}</p>`;
  const x = Mana.calc(b, i);
  const name = esc(b.skills[i].n);
  if (!x) return `${title}<p class="sub">I know no mana cost for ${name}. Skills that are always on or start by themselves often have none.</p>`;
  if (!x.cost && !x.holds && x.other) return `${title}<p class="sub">${name}: ${esc(Mana.price(x)[0].toLowerCase() + Mana.price(x).slice(1))}.</p>`;
  const say = Mana.say(x);
  return `${title}<p class="${Mana.soon(x) ? 'err' : 'sub'}">${esc(say || `${Mana.price(x)}. I cannot tell how often you use it, so I cannot say how long your mana lasts.`)}</p>
<div class="scrl"><table class="wk"><thead><tr><th scope="col"><span class="vh">Row</span></th><th scope="col">Step</th><th scope="col">Value</th></tr></thead><tbody>${rows(x).map(draw).join('')}</tbody></table></div>
<p class="sub">This is for one skill, used without a break. Flasks, leech and mana for kills are not counted, so in real play your mana lasts longer.</p>${
    x.un.length
      ? `<details class="nc"><summary>${x.un.length} mana ${x.un.length === 1 ? 'line that only works' : 'lines that only work'} now and then, not counted</summary><ul>${x.un.map(([l, z]) => `<li>${esc(l)} <span class="lab">${esc(z)}</span></li>`).join('')}</ul></details>`
      : ''
  }`;
}

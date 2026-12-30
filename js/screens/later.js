// Answers for found things. Trying every stat on an item is slow, so answers are remembered, and a long list fills in
// while the page keeps working. An answer is worked out by a generator, which stops for a moment after each small part.
import { app } from '../core/app.js';
import { Dmg } from '../engine/damage-engine.js';
import { Guard } from '../engine/defence-engine.js';
import { Mana } from '../engine/mana.js';

const FIRST = 40; // milliseconds a screen may spend on answers before it is shown
const PART = 12; // and in one go after that
let known = { key: '', rows: new Map() }; // the answers for this build
let part = null; // the one being worked out
let jobs = []; // places on the page that still wait
let count = 0;
let timer = 0;
let until = 0;

// Any change to the build can change every answer
function fresh() {
  const { bag, notes, name, at, ...b } = app.B;
  const key = JSON.stringify([b, Dmg.ready(), Guard.ready(), Mana.ready()]);
  if (key === known.key) return;
  known = { key, rows: new Map() };
  part = null;
}
// Works until the time is up. True when the answer is there
function work(id, make, end) {
  try {
    if (part?.id !== id) part = { id, steps: make() };
    do {
      const r = part.steps.next();
      if (r.done) {
        known.rows.set(id, r.value);
        part = null;
        return true;
      }
    } while (performance.now() < end);
    return false;
  } catch (e) {
    // One bad item must not keep the others waiting
    console.error(e);
    known.rows.set(id, null);
    part = null;
    return true;
  }
}
const show = (id, draw, none) => (known.rows.get(id) ? draw(known.rows.get(id)) : (none ?? '<p class="sub">I could not work this one out.</p>'));
function go() {
  timer = 0;
  const end = performance.now() + PART;
  while (jobs.length && performance.now() < end) {
    const j = jobs[0];
    const el = app.B && document.querySelector(`[data-job="${j.n}"]`);
    // The screen was drawn again or is not open now, so nobody waits for this one. Opening it again asks again
    if (!el || el.closest('[hidden]')) {
      jobs.shift();
      continue;
    }
    fresh();
    if (!known.rows.has(j.id) && !work(j.id, j.make, end)) break;
    jobs.shift();
    el.outerHTML = show(j.id, j.draw, j.none);
  }
  if (jobs.length) timer = setTimeout(go);
}
// The answer as HTML now, or a line that is replaced when it is ready
// "wait" is the text of that line, for places too small for a paragraph. "none" is what to show when there is no answer
export function later(id, make, draw, wait, none) {
  fresh();
  if (known.rows.has(id)) return show(id, draw, none);
  if (!until) {
    until = performance.now() + FIRST;
    queueMicrotask(() => (until = 0));
  }
  if (performance.now() < until && work(id, make, until)) return show(id, draw, none);
  jobs.push({ n: ++count, id, make, draw, none });
  timer ||= setTimeout(go);
  // A whole piece of the page can stand there while its numbers are worked out
  if (wait?.startsWith('<')) return `<div data-job="${count}">${wait}</div>`;
  return wait ? `<span class="lab" data-job="${count}">${wait}</span>` : `<p class="sub" data-job="${count}">Working it out.</p>`;
}
// The answer right away, for the one item that is open
export function atOnce(id, make) {
  fresh();
  if (!known.rows.has(id)) known.rows.set(id, make());
  return known.rows.get(id);
}

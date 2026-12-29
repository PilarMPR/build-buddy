// Saving. Builds stay in this browser and are never sent anywhere.
import { app } from './app.js';
import { clean } from './clean.js';

export const KEY = 'build-buddy-1';
const SPARE = 'build-buddy-broken'; // saved builds that could not be read, kept so nothing is lost
let known = new Set(); // the builds storage held when this tab last looked
let locked = false;

export const newest = () => Object.entries(app.S.list).sort((a, b) => b[1].at - a[1].at)[0]?.[0] || null;
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || 'null')?.list || {};
  } catch {
    return {};
  }
};
// Takes in what another tab saved, so two open tabs never erase each other's builds
export function sync() {
  const theirs = read();
  const mine = app.S.list;
  for (const [id, raw] of Object.entries(theirs)) {
    if (mine[id] ? !(raw?.at > mine[id].at) : known.has(id)) continue; // ours is as new, or we deleted it
    const b = clean(raw);
    if (!b) continue;
    mine[id] = b;
    if (id === app.S.cur) app.B = b;
  }
  for (const id of Object.keys(mine)) if (!theirs[id] && known.has(id) && id !== app.S.cur) delete mine[id]; // deleted in the other tab
}
export function persist() {
  if (locked) return void (app.unsaved = true);
  try {
    sync();
    localStorage.setItem(KEY, JSON.stringify(app.S));
    known = new Set(Object.keys(app.S.list));
    app.unsaved = false;
  } catch {
    app.unsaved = true;
  }
}
export function save() {
  app.B.at = Date.now();
  app.S.list[app.S.cur] = app.B;
  persist();
}
export function load() {
  let text = null;
  let o = null;
  try {
    text = localStorage.getItem(KEY);
    o = JSON.parse(text || 'null');
  } catch {
    if (text) {
      app.broken = true;
      try {
        localStorage.setItem(SPARE, text);
      } catch {
        locked = true; // no room for the spare copy, so leave the original alone
      }
    }
  }
  for (const [id, raw] of Object.entries(o?.list || {})) {
    try {
      const b = clean(raw);
      if (b) app.S.list[id] = b;
    } catch (e) {
      console.warn('One saved build could not be read', e);
    }
  }
  known = new Set(Object.keys(app.S.list));
  app.S.cur = app.S.list[o?.cur] ? o.cur : newest();
  app.B = app.S.list[app.S.cur] || null;
}

// Small helpers used on every screen.
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export const opts = (list, value) =>
  list.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(value) ? ' selected' : ''}>${esc(t)}</option>`).join('');
// Puts a screen into framed panels, with a new one at every large heading. Text from a build cannot start one, because esc() took its < away
export const panels = (html) =>
  html
    .replace(/<div class="ttl"><h[12]|<h[12](?=[ >])/g, (m) => '<!--panel-->' + m)
    .split('<!--panel-->')
    .filter((x) => x.trim())
    .map((x) => `<div class="op">${x}</div>`)
    .join('');
export const num = (v, min, max, fallback) => {
  v = Math.round(+v);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
};
export const copy = (o) => JSON.parse(JSON.stringify(o));

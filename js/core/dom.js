// Small helpers used on every screen.
export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
export const opts = (list, value) =>
  list.map(([k, t]) => `<option value="${esc(k)}"${String(k) === String(value) ? ' selected' : ''}>${esc(t)}</option>`).join('');
export const num = (v, min, max, fallback) => {
  v = Math.round(+v);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
};
export const copy = (o) => JSON.parse(JSON.stringify(o));

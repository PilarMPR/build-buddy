// Ask your buddy. Common questions are answered here from the game data.
// For anything else the player copies the question, with their build, into Claude.
import { act, app } from '../core/app.js';
import { $, esc } from '../core/dom.js';
import { asText, clip } from '../core/change.js';
import { Buddy } from '../engine/answers.js';
import { Words } from '../engine/words.js';

const KEY = 'build-buddy-chat-1';
const STARTERS = [
  'What do I do now?',
  'Armour, evasion or life?',
  'What should I aim for?',
  'How do I use my skills together?',
  'I keep dying. What helps?',
  'How do I beat a boss?',
];
let chats = {};
let acts = [];
try {
  chats = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
} catch {}

const turns = () => (chats[app.S.cur] ||= []);
function keep() {
  for (const k in chats) if (!app.S.list[k]) delete chats[k];
  chats[app.S.cur] = turns().slice(-40);
  try {
    localStorage.setItem(KEY, JSON.stringify(chats));
  } catch {}
}
function rich(text) {
  let html = '';
  let list = false;
  for (const raw of String(text).split('\n')) {
    const l = raw.trim();
    const item = l.match(/^[-*•]\s+(.*)/);
    const x = esc(item ? item[1] : l).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    if (!!item !== list) {
      html += item ? '<ul>' : '</ul>';
      list = !!item;
    }
    if (l) html += item ? `<li>${x}</li>` : `<p>${x}</p>`;
  }
  return html + (list ? '</ul>' : '');
}
function message(m, i) {
  if (m.r === 'u') return `<div class="msg me"><p>${esc(m.t)}</p></div>`;
  const fresh = m.at === app.B.at ? m.acts || [] : [];
  const buttons =
    fresh.map((x) => `<button data-act="chdo" data-j="${acts.push({ i, x }) - 1}">${esc(x.t)}</button>`).join('') +
    (m.go ? `<button data-act="chgo" data-v="${esc(m.go)}">${esc(Buddy.GO[m.go] || 'Open')}</button>` : '') +
    `<button data-act="chcopy" data-i="${i}">Copy for Claude</button>`;
  return `<div class="msg">${rich(m.t)}${m.done ? `<p class="ok">${esc(m.done)}</p>` : ''}<div class="row">${buttons}</div></div>`;
}
function log(end = true) {
  acts = [];
  const l = turns();
  $('log').innerHTML =
    l.map(message).join('') ||
    '<div class="msg"><p>Ask about your build in your own words. I can see your level, skills, points, gear, bag and story steps.</p></div>';
  $('ch-c').hidden = !l.length;
  $('cqs').innerHTML = l.length ? '' : STARTERS.map((q) => `<button type="button" data-act="q" data-v="${esc(q)}">${esc(q)}</button>`).join('');
  Words.mark($('log'));
  if (end) $('log').scrollTop = $('log').scrollHeight;
}
export function openChat() {
  if (!$('ch').open) $('ch').showModal();
  log();
  if (matchMedia('(hover:hover)').matches) $('cq').focus();
}
export function ask(q) {
  q = q.trim().slice(0, 600);
  if (!q || !app.B) return;
  const a = Buddy.local(q, app.B);
  let t = a.t;
  const mine = a.word && Buddy.yours(a.word, app.B);
  if (mine) t += '\n' + mine;
  if (a.miss) t += '\nFor this one, press **Copy for Claude**. It copies your question together with your build.';
  turns().push({ r: 'u', t: q }, { r: 'a', t, go: a.go || '', acts: a.acts, at: app.B.at });
  keep();
  openChat();
}
export function listenChat() {
  $('cf').onsubmit = (e) => {
    e.preventDefault();
    const q = $('cq').value;
    $('cq').value = '';
    ask(q);
  };
  $('ch-c').onclick = () => {
    chats[app.S.cur] = [];
    keep();
    log();
  };
}
Object.assign(act, {
  chat: () => openChat(),
  q: (d) => ask(d.v),
  wask(d) {
    $('wd').close();
    ask(`What is ${d.v}?`);
  },
  chcopy(d) {
    const q = turns()[+d.i - 1]?.t || '';
    clip(`${Buddy.RULES}\n\n# Data from the app\n${Buddy.context(app.B, q, asText())}\n\n# The question\n${q}`, 'Copied. Paste it into Claude');
  },
  chdo(d) {
    const o = acts[+d.j];
    if (!o) return;
    const x = o.x.do;
    const m = turns()[o.i];
    if (x.op === 'show') {
      $('ch').close();
      return act.ishow({ n: x.id });
    }
    app.ACTS.push({ do: x });
    act.do({ j: app.ACTS.length - 1 });
    m.done = 'Done.';
    m.acts = [];
    keep();
    log(false);
  },
});

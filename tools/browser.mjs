// Drives the Chrome or Edge already on this computer, with no packages. Used by tools/check.mjs.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PLACES = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
];
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function browser(port = 9344) {
  const exe = PLACES.find((p) => p && existsSync(p));
  if (!exe) throw new Error('No Chrome or Edge found. Set CHROME to its path.');
  const profile = mkdtempSync(join(tmpdir(), 'build-buddy-'));
  const flags = ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check'];
  const proc = spawn(exe, [...flags, 'about:blank'], { stdio: 'ignore' });
  let page;
  for (let i = 0; i < 120 && !page; i++) {
    await wait(250);
    page = await fetch(`http://127.0.0.1:${port}/json`)
      .then((r) => r.json())
      .then((l) => l.find((x) => x.type === 'page'))
      .catch(() => null);
  }
  if (!page) throw new Error('The browser did not start.');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  const open = new Map();
  const errors = [];
  let id = 0;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) {
      open.get(d.id)(d.result || { failed: d.error });
      open.delete(d.id);
    } else if (d.method === 'Runtime.exceptionThrown') {
      const x = d.params.exceptionDetails;
      errors.push(x.exception?.description || x.text);
    } else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errors.push(d.params.args.map((a) => a.description || a.value).join(' '));
    else if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') errors.push(`${d.params.entry.text} ${d.params.entry.url || ''}`);
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      open.set(++id, r);
      ws.send(JSON.stringify({ id, method, params }));
    });
  for (const m of ['Runtime', 'Page', 'Log', 'Network']) await send(m + '.enable');
  return {
    errors,
    send,
    // Runs code in the page and gives back its value
    async run(code) {
      const r = await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result?.value;
    },
    size: (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 700 }),
    async go(url, ms = 1500) {
      await send('Page.navigate', { url });
      await wait(ms);
    },
    async shot(file, opt = {}) {
      const r = await send('Page.captureScreenshot', { format: 'png', ...opt });
      writeFileSync(file, Buffer.from(r.data, 'base64'));
    },
    async close() {
      await send('Browser.close');
      ws.close();
      await wait(800);
      if (proc.exitCode === null) proc.kill();
      try {
        rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {}
    },
  };
}

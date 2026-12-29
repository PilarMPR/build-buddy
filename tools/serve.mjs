// Opens the app on this computer. Run: node tools/serve.mjs, then go to http://127.0.0.1:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = normalize(fileURLToPath(new URL('..', import.meta.url)));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
export const serve = (port) =>
  new Promise((done, fail) => {
    const server = createServer(async (req, res) => {
      try {
        const name = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        const file = normalize(join(root, name.endsWith('/') ? name + 'index.html' : name));
        if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error('outside the app');
        const type = TYPES[extname(file)];
        if (!type) throw new Error('not part of the app');
        const body = await readFile(file);
        res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end('Not found');
      }
    });
    server.once('error', fail);
    server.listen(port, '127.0.0.1', () => done(server));
  });

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const port = +process.argv[2] || 8080;
  await serve(port);
  console.log(`Build buddy is at http://127.0.0.1:${port}. Press Ctrl+C to stop.`);
}

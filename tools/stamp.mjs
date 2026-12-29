// Lists every file of the app and its version in sw.js, so phones know when to update.
// Run: node tools/stamp.mjs          update sw.js
//      node tools/stamp.mjs --check  only say whether it is up to date
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const files = ['index.html', 'legal.html', 'manifest.webmanifest']
  .concat(['css', 'data', 'fonts', 'icons', 'js'].flatMap((d) => walk(join(root, d)).map((p) => relative(root, p).split(sep).join('/'))))
  .filter((f) => /\.(html|css|js|json|svg|png|woff2|webmanifest)$/.test(f)) // a stray system file would stop every install
  .sort();

const text = /\.(html|css|js|json|svg|webmanifest)$/;
const hash = createHash('sha256');
for (const f of files) {
  const body = readFileSync(join(root, f));
  // Git may change line endings, which must not count as a new version
  hash.update(f).update(text.test(f) ? body.toString('utf8').replace(/\r\n/g, '\n') : body);
}
const version = hash.digest('hex').slice(0, 12);

const path = join(root, 'sw.js');
const old = readFileSync(path, 'utf8');
const now = old
  .replace(/^const VERSION = .*$/m, `const VERSION = '${version}';`)
  .replace(/^const FILES = \[[\s\S]*?\];$/m, `const FILES = ${JSON.stringify(['./', ...files])};`);
if (process.argv.includes('--check')) {
  if (now !== old) {
    console.error('sw.js is out of date. Run: node tools/stamp.mjs');
    process.exit(1);
  }
  console.log('sw.js is up to date', version);
} else {
  writeFileSync(path, now);
  console.log(`sw.js: version ${version}, ${files.length} files`);
}

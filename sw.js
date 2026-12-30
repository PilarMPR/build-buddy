// Keeps a copy of the app on the device so it opens without internet.
// Run "node tools/stamp.mjs" after changing any file: it updates the next two lines, and phones then fetch the new version.
const VERSION = '044a0c5f63d3';
const FILES = ["./","css/base.css","css/components.css","css/home.css","css/overview.css","css/screens.css","css/tokens.css","data/costs.json","data/def.json","data/dmg.json","data/dots.json","data/extras.json","data/gems.json","data/items.json","data/tree.json","data/words.json","fonts/alegreya-sans-400.woff2","fonts/alegreya-sans-500.woff2","fonts/alegreya-sans-700.woff2","fonts/grenze-600.woff2","icons/chart.svg","icons/frame.svg","icons/icon-192.png","icons/icon-512.png","icons/icon-maskable.png","icons/icon.svg","icons/parchment.svg","icons/rule.svg","index.html","js/calc/export.js","js/calc/formula.js","js/calc/sheets.js","js/calc/xlsx.js","js/core/app.js","js/core/change.js","js/core/clean.js","js/core/cyclone.js","js/core/dom.js","js/core/past.js","js/core/store.js","js/engine/answers.js","js/engine/craft.js","js/engine/damage-engine.js","js/engine/defence-engine.js","js/engine/dots.js","js/engine/ideas.js","js/engine/loot.js","js/engine/mana.js","js/engine/match.js","js/engine/numbers.js","js/engine/passives.js","js/engine/paste.js","js/engine/photo.js","js/engine/plan.js","js/engine/pob.js","js/engine/rules.js","js/engine/stats.js","js/engine/story.js","js/engine/things.js","js/engine/together.js","js/engine/uses.js","js/engine/words.js","js/main.js","js/screens/calculator.js","js/screens/compare-view.js","js/screens/craft.js","js/screens/damage-view.js","js/screens/damage.js","js/screens/defence-view.js","js/screens/finds.js","js/screens/fix.js","js/screens/gear.js","js/screens/home.js","js/screens/ideas.js","js/screens/later.js","js/screens/look.js","js/screens/loot.js","js/screens/mana-view.js","js/screens/more.js","js/screens/overview.js","js/screens/photo.js","js/screens/plan.js","js/screens/skills.js","js/screens/story.js","js/screens/totals.js","js/screens/tree-map.js","js/screens/tree.js","js/screens/uses.js","js/theme.js","js/ui/actions.js","js/ui/ask.js","js/ui/events.js","js/ui/explain.js","js/ui/icons.js","js/ui/picker.js","js/ui/shell.js","legal.html","manifest.webmanifest"];

const PREFIX = 'build-buddy-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (e) => {
  // Other sites of the same GitHub account share this storage, so only touch our own copies
  e.waitUntil(
    caches
      .keys()
      .then((l) => Promise.all(l.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});

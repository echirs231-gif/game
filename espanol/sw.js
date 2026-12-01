// Сохраняет приложение на телефоне, чтобы оно открывалось без интернета.
const VERSION = 'espanol-v6';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/data.js',
  'js/translit.js',
  'js/store.js',
  'js/speech.js',
  'js/pronounce.js',
  'js/words.js',
  'js/ui.js',
  'js/content.js',
  'js/stats.js',
  'js/sfx.js',
  'js/lesson.js',
  'js/speak.js',
  'js/glossary.js',
  'js/native-data.js',
  'js/detail.js',
  'js/dialogues.js',
  'js/dialog.js',
  'js/grammar.js',
  'js/grammar-view.js',
  'js/mastery.js',
  'js/step.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'fonts/unbounded-latin-500-normal.woff2',
  'fonts/unbounded-latin-700-normal.woff2',
  'fonts/unbounded-cyrillic-500-normal.woff2',
  'fonts/unbounded-cyrillic-700-normal.woff2',
  'fonts/golos-text-latin-400-normal.woff2',
  'fonts/golos-text-latin-600-normal.woff2',
  'fonts/golos-text-cyrillic-400-normal.woff2',
  'fonts/golos-text-cyrillic-600-normal.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Сначала берём из сети (чтобы получать обновления), без сети — из сохранённого.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))),
  );
});

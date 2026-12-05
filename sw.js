/* RetroBox Service Worker · 离线可用 */
var CACHE = 'retrobox-v1';
var CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/app.css',
  './assets/js/app.js',
  './assets/data/games.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './games/_shared/game.css',
  './games/_shared/game.js',
  './games/snake/index.html', './games/snake/game.js',
  './games/g2048/index.html', './games/g2048/game.js',
  './games/tetris/index.html', './games/tetris/game.js',
  './games/breakout/index.html', './games/breakout/game.js',
  './games/shooter/index.html', './games/shooter/game.js',
  './games/memory/index.html', './games/memory/game.js',
  './games/minesweeper/index.html', './games/minesweeper/game.js',
  './games/gomoku/index.html', './games/gomoku/game.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(CORE.map(function (u) {
        return c.add(u).catch(function () { return null; });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;

  e.respondWith(
    caches.match(req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && res.status === 200 && res.type === 'basic') {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    })
  );
});

/* 마비노기 듀얼: 에린 아레나 — PWA 서비스 워커
   · 앱 셸(HTML·매니페스트·CSS·JS·아이콘)을 캐시해 설치 요건을 충족하고 오프라인에서도 열리게 한다.
   · 페이지 이동은 네트워크 우선(실패 시 캐시된 index.html), 정적 자산은 캐시 우선.
   · /api/* 는 페이지 안의 web-api.js(fetch 가로채기)가 처리하므로 여기까지 오지 않는다.
   · 파일을 고쳐 다시 배포할 때는 아래 CACHE 이름의 버전을 올려 주세요. */
const CACHE = 'mabinogi-duel-v51';
const CORE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/style.css',
  './assets/css/orig-theme.css',
  './assets/js/data.js',
  './assets/js/orig-data.js',
  './assets/js/classic-map.js',
  './assets/js/engine.js',
  './assets/js/fx.js',
  './assets/js/audio.js',
  './assets/js/battlefx.js',
  './assets/js/core.js',
  './assets/js/dom.js',
  './assets/js/packs.js',
  './assets/js/battle.js',
  './assets/js/screens.js',
  './assets/js/orig-ui.js',
  './assets/js/orig-quest.js',
  './assets/js/orig-arena.js',
  './assets/js/orig-social.js',
  './assets/js/screens2.js',
  './assets/js/web-api.js',
  './assets/js/web-ui.js',
  './assets/js/web-stats.js',
  './vendor/mqtt.min.js',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-192-maskable.png',
  './assets/icons/icon-512-maskable.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png',
  './assets/bg/bg_lobby.webp',
  './assets/bg/bg_arena.webp',
  './assets/bg/cardback.webp',
  './assets/bg/emblem.webp',
  './assets/classic/bg/bg_lobby.webp',
  './assets/classic/bg/bg_arena.webp',
  './assets/classic/bg/cardback.webp',
  './assets/classic/bg/emblem.webp'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(CORE); })
      .catch(function () { })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;        /* MQTT(WSS)·외부 자원은 그대로 통과 */
  if (url.pathname.indexOf('/api/') >= 0) return;          /* 백엔드 API 자리 — 건드리지 않는다 */

  /* 페이지 이동: 네트워크 우선, 실패하면 캐시된 앱 셸 */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(function (res) {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
          }
          return res;
        })
        .catch(function () {
          return caches.match('./index.html').then(function (hit) { return hit || caches.match('./'); });
        })
    );
    return;
  }

  /* 이미지·CSS·JS 등 정적 자산: 캐시 우선(없으면 받아서 캐시)
     v51: index.html 자산 ?v=51 쿼리와 CORE 캐시(쿼리 없음)를 함께 매칭하도록 ignoreSearch 사용 */
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && /\.(png|jpg|jpeg|svg|webp|css|js|json|webmanifest)$/.test(url.pathname)) {
          const copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return res;
      });
    })
  );
});

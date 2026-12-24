/* 필갬 서비스워커 — 오프라인 캐시
   index.html과 같은 폴더(루트)에 두면 페이지 전체를 제어한다.
   assets/ 안에 있을 때도 동작하도록 캐시 경로는 위치 기준으로 계산한다. */
"use strict";

var CACHE = "pilgam-v3";
/* 루트에 있을 때와 assets/ 안에 있을 때 모두 앱 루트를 가리키도록 */
var BASE = self.location.pathname.indexOf("/assets/") > -1 ? "../" : "./";
var SHELL = [
  BASE,
  BASE + "index.html",
  BASE + "assets/manifest.webmanifest",
  BASE + "assets/icon-192.png",
  BASE + "assets/icon-512.png",
  BASE + "assets/apple-touch-icon.png",
  BASE + "assets/sample-tokyo.jpg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      /* 하나가 없어도 나머지는 캐시되도록 개별 추가 */
      return Promise.all(SHELL.map(function (url) {
        return cache.add(url).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

/* 페이지의 업데이트 알림 클릭이 새 워커를 즉시 활성화할 때 보낸다 */
self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* 폰트 CDN 등은 네트워크에 맡긴다 */
  /* 버전 확인 응답은 캐시하면 업데이트 알림이 잘못 뜨거나 안 사라지므로 항상 네트워크로 */
  if (url.pathname.slice(-12) === "version.json") return;

  if (req.mode === "navigate") {
    /* 페이지는 네트워크 우선 + HTTP 캐시 재검증 — 캐시에 남은 옛 index.html이
       새로고침 뒤에도 다시 뜨지 않게 하고, 오프라인이면 캐시로 연다 */
    event.respondWith(
      fetch(req.url, { cache: "no-cache" }).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(BASE + "index.html", copy); });
        }
        return res;
      }).catch(function () {
        return caches.match(BASE + "index.html").then(function (cached) {
          return cached || caches.match(BASE);
        });
      })
    );
    return;
  }

  /* 정적 자산은 캐시 우선 + 백그라운드 갱신 */
  event.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return cached; });
      return cached || network;
    })
  );
});

/* ============================================================================
   Escudo Digital Ecuador — Service Worker «Modo Cero Megas» (100% Offline)
   Cachea únicamente assets locales del mismo origen y feeds JSON versionados.
   Nunca intercepta ni almacena consultas externas DoH/RDAP.
   ============================================================================ */

const CACHE_NAME = "escudo-ec-latitud0-v2";
const PRECACHE_URLS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/owl-dark.png",
  "./assets/owl-light.png",
  "./assets/favicon-32.png",
  "./assets/icon-192.png",
  "./data/official_domains_ec.json",
  "./data/scam_rules_ec.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  // Network-first para los JSON de reglas y dominios (actualiza apenas haya Wi-Fi/datos)
  if (reqUrl.pathname.includes("/data/")) {
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          if (resp.ok) {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return resp;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Cache-first con actualización en segundo plano para la aplicación
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request)
        .then((resp) => {
          if (resp.ok) {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return resp;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});

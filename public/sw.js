const CACHE_NAME = "qiraah-static-v6";
const PRECACHE_URLS = [
  "/",
  "/fonts/MeQuran.woff2",
  "/fonts/AmiriQuran.ttf",
  "/fonts/UthmanicHafs1Ver18.woff2",
  "/data/chapters.json",
  "/data/surah-1.json",
  "/data/surah-18.json",
  "/data/surah-67.json",
  "/data/roots-index.json",
  "/data/morph/1.json",
  "/data/morph/18.json",
  "/data/morph/67.json",
  "/icons/icon.svg",
  "/icons/icon-192.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Cache-first for local static assets (fonts, data bundles, icons)
  if (
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/fonts/") ||
      url.pathname.startsWith("/data/") ||
      url.pathname.startsWith("/icons/"))
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((c) => c.put(request, copy));
            }
            return response;
          })
      )
    );
    return;
  }

  // Network-first with cache fallback for same-origin pages
  if (url.origin === self.location.origin && request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((c) => c.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request).then((c) => c || caches.match("/")))
    );
  }
});

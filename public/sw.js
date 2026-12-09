// Jariyah service worker: keeps a part readable where the signal is weak.
// It stores what the reader has already been served by Quran Foundation's
// APIs (page text, page fonts) and never anything about other people.

const VERSION = "v1";
const PAGES = `jariyah-pages-${VERSION}`;
const STATIC = `jariyah-static-${VERSION}`;
const SHELL = `jariyah-shell-${VERSION}`;
const KEEP = new Set([PAGES, STATIC, SHELL]);

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name.startsWith("jariyah-") && !KEEP.has(name)).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

const cacheFirst = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  const held = await cache.match(request);
  if (held) {
    return held;
  }

  const response = await fetch(request);
  if (response.ok) {
    cache.put(request, response.clone());
  }

  return response;
};

const networkFirst = async (request, cacheName) => {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(request, response.clone());
    }

    return response;
  } catch (error) {
    const held = await cache.match(request, { ignoreSearch: true });
    if (held) {
      return held;
    }

    throw error;
  }
};

const READING_SCREEN = /^\/m\/[a-z0-9]+\/(read\/\d+|dua)\/?$/;

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (url.hostname === "verses.quran.foundation" && url.pathname.startsWith("/fonts/")) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }

  if (url.origin !== self.location.origin) {
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/art/")) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }

  if (url.pathname.startsWith("/api/qf/page/") || url.pathname === "/api/qf/duas") {
    event.respondWith(cacheFirst(request, PAGES));
    return;
  }

  // The reading and dua screens fall back to the copy last seen on this device.
  const wantsPage = request.mode === "navigate" || (request.headers.get("accept") || "").includes("text/html");
  if (wantsPage && READING_SCREEN.test(url.pathname)) {
    event.respondWith(networkFirst(request, SHELL));
  }
});

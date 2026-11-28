const PREFIX = "scpper-mc-";
const CACHE = PREFIX + "v9";
const SHELL = ["/", "/index.html", "/pages.html", "/users.html", "/forum.html", "/recent.html", "/assets/common.js", "/assets/scpper.css"];
const FILES = new Set([...SHELL, "/assets/fulltext-worker.js", "/assets/read-only.css", "/wiki/articles.json"]);

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([...SHELL, "/data/home-index.json.gz", "/data/sync-version.json"]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const isData = url.pathname.startsWith("/data/") && /\.json(?:\.gz)?$/.test(url.pathname);
  const isArticle = /^\/wiki\/[^/]+\.html$/.test(url.pathname);
  if (!isData && !isArticle && !FILES.has(url.pathname)) return;
  event.respondWith(serve(request, url, isData));
});

async function serve(request, url, isData) {
  let cache;
  try { cache = await caches.open(CACHE); } catch (_) { return fetch(request); }
  const versioned = isData && url.searchParams.has("v") && !["/data/sync-version.json", "/data/contest-live.json"].includes(url.pathname);
  // Static HTML is shared by all filters, pages and detail links.
  const key = versioned ? request : url.pathname;
  const cached = await cache.match(key);
  if (versioned && cached) return cached;

  let response;
  try {
    response = await fetch(request);
  } catch (_) {
    if (cached) return cached;
    if (url.pathname === "/data/home-index.json.gz") return (await cache.match(url.pathname)) || Response.error();
    return Response.error();
  }
  if (response.status >= 500 && cached) return cached;
  if (response.ok) {
    try {
      if (versioned) {
        // Retain the previous version for open tabs, bound older copies per shard.
        const previous = await cache.keys(key, { ignoreSearch: true });
        for (const old of previous.slice(0, -1)) {
          if (old.url !== url.href) await cache.delete(old);
        }
      }
      await cache.put(key, response.clone());
    } catch (_) { /* A storage quota failure should still return the network response. */ }
  }
  return response;
}

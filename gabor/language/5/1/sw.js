const cacheId = "d9db65713b264795b4c4de8b3abe0e5e";
const old = ["1dcb17c390fecb0958fdd6360a7893c8", "874f35e4dea74f2b71f985def14f0b69", "bfc4cae387e431b8fa31449cb5880909"];
const assets = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "180.png",
  "192.png",
  "512.png",
  "style.css",
  "app.js",
  "storage.js",
  "speech.js",
  "dictionary.js",
  "semantics.js",
  "grammar.js",
  "pairs.json",
  "inventory.json",
  "report.js",
  "stats.js",
  "worker.js",
  "readme.html",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheId)
      .then((c) =>
        c.addAll(
          assets.map(
            (path) =>
              new Request(new URL(path, self.registration.scope), {
                cache: "reload",
              }),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(Promise.all([...old.map(cleanLegacy), self.clients.claim()])),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    !e.request.url.startsWith(self.registration.scope)
  )
    return;
  if (new URL(e.request.url).pathname.endsWith("/manifest.webmanifest")) {
    e.respondWith(
      fetch(e.request, { cache: "no-store" }).catch(async () =>
        (await caches.open(cacheId)).match(e.request),
      ),
    );
    return;
  }
  e.respondWith(
    caches
      .open(cacheId)
      .then(
        async (c) =>
          (await c.match(e.request, { ignoreSearch: true })) ||
          fetch(e.request),
      ),
  );
});
async function cleanLegacy(id) {
  if (!(await caches.has(id))) return;
  const cache = await caches.open(id),
    keys = await cache.keys();
  if (
    keys.some((k) => k.url === self.registration.scope + "dictionary.js") &&
    keys.every((k) => k.url.startsWith(self.registration.scope))
  )
    await caches.delete(id);
}

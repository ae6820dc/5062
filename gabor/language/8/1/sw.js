const cacheId = "5ccdfc8f7a3846db8d2064ba7580fe86";
const old = ["7710b3827414d9c0bc5a77a59aa51a91", "178f29deb8240ba6ef9d2c5ed50937ab", "9b817687eda3b5c4ae0e9be30e099f66"];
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

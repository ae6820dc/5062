const cacheId = "78ad3713233145c5bd8fb487937fbe35";
const old = ["2ef027602b9266f8c8a4dab5bbf90a51", "097708265d14a6381a5291adf78b0b9b", "c2e9997d731884133b6a9bd026983ec5"];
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

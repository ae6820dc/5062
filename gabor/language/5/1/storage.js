// The original keys remain readable. A stamped copy selects the newest durable
// record after a browser restart, even if localStorage is full or disabled.
const valid = (r) => r && Number.isFinite(r.stamp) &&
  r.value && typeof r.value === "object" && !Array.isArray(r.value);
function bounded(work, fallback = null) {
  let timer;
  return Promise.race([
    Promise.resolve().then(work).catch(() => fallback),
    new Promise((resolve) => { timer = setTimeout(() => resolve(fallback), 1800); }),
  ]).finally(() => clearTimeout(timer));
}
export function createStore(namespace, onSaved = () => {}) {
  const name = "sentence-state-" + namespace;
  const mirror = (key) => key + ":state-v1";
  const request = (key) => new URL("./__sentence-state__/" + key, location.href).href;
  let database, clock = 0;
  const latest = new Map(), pending = new Map();
  function db() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        const open = indexedDB.open(name, 1);
        open.onupgradeneeded = () => open.result.createObjectStore("state");
        open.onsuccess = () => {
          const result = open.result;
          result.onversionchange = () => { result.close(); database = null; };
          resolve(result);
        };
        open.onerror = () => reject(open.error);
        open.onblocked = () => reject(new Error("Database blocked"));
      });
      database.catch(() => { database = null; });
    }
    return database;
  }
  async function idbRead(key) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction("state", "readonly");
      const r = t.objectStore("state").get(key);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      t.onabort = () => reject(t.error);
    });
  }
  async function idbWrite(key, record) {
    const d = await db();
    return new Promise((resolve, reject) => {
      let t;
      try { t = d.transaction("state", "readwrite", { durability: "strict" }); }
      catch { t = d.transaction("state", "readwrite"); }
      const s = t.objectStore("state"), r = s.get(key);
      r.onsuccess = () => {
        if (!valid(r.result) || r.result.stamp <= record.stamp) s.put(record, key);
      };
      t.oncomplete = () => resolve(true);
      t.onabort = t.onerror = () => reject(t.error);
    });
  }
  function localRead(key) {
    try {
      const record = JSON.parse(localStorage.getItem(mirror(key)));
      if (valid(record)) return record;
    } catch {}
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return { value, stamp: 0 };
    } catch { return null; }
  }
  function localWrite(key, record) {
    let ok = false;
    try {
      localStorage.setItem(mirror(key), JSON.stringify(record));
      ok = true;
    } catch {}
    try {
      localStorage.setItem(key, JSON.stringify(record.value));
      // Legacy readers retain the old format. The stamped write is required
      // before considering this copy current relative to a database backup.
    } catch {}
    return ok;
  }
  async function cacheRead(key) {
    if (!(await caches.has(name))) return null;
    const r = await (await caches.open(name)).match(request(key));
    return r ? r.json() : null;
  }
  async function cacheWrite(key, record) {
    const c = await caches.open(name), url = request(key);
    const before = await c.match(url);
    const old = before ? await before.json().catch(() => null) : null;
    if (!valid(old) || old.stamp <= record.stamp)
      await c.put(url, new Response(JSON.stringify(record), {
        headers: {"Content-Type": "application/json"},
      }));
    return true;
  }
  return {
    async load(key) {
      const [local, idb, cache] = await Promise.all([
        localRead(key), bounded(() => idbRead(key)), bounded(() => cacheRead(key)),
      ]);
      const records = [local, idb, cache].filter(valid).sort((a,b) => b.stamp - a.stamp);
      if (!records.length) return null;
      clock = Math.max(clock, records[0].stamp);
      return records[0].value;
    },
    save(key, value) {
      // Snapshot before the next sentence or speech checkpoint mutates usage.
      const record = {value: JSON.parse(JSON.stringify(value)), stamp: clock = Math.max(Date.now(), clock + 1)};
      latest.set(key, record.stamp);
      const local = localWrite(key, record);
      if (local) onSaved(key, true);
      // Serialize async writes independently for each settings/usage key.
      const task = (pending.get(key) || Promise.resolve()).catch(() => {}).then(async () => {
        const idb = await bounded(() => idbWrite(key, record), false);
        const cache = !idb && !local ? await bounded(() => cacheWrite(key, record), false) : false;
        const ok = local || idb || cache;
        if (latest.get(key) === record.stamp) onSaved(key, ok);
        return ok;
      });
      pending.set(key, task);
      task.finally(() => { if (pending.get(key) === task) pending.delete(key); });
      return task;
    },
  };
}

// Everything lives on this phone, in IndexedDB. Falls back to memory if storage is unavailable or hung.
const STORES = ['kv', 'lights', 'mail', 'questions', 'posts', 'slips'];
const openOnce = (name, ms) => new Promise((ok, no) => {
  let done = false;
  const finish = (f, v) => { if (done) return; done = true; clearTimeout(t); f(v); };
  const t = setTimeout(() => finish(no, new Error('db open timeout')), ms);
  try {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => STORES.forEach(s => r.result.objectStoreNames.contains(s) || r.result.createObjectStore(s));
    r.onblocked = () => finish(no, new Error('open elsewhere'));
    r.onsuccess = () => { const d = r.result; d.onversionchange = () => { try { d.close(); } catch { } }; finish(ok, d); };
    r.onerror = () => finish(no, r.error);
  } catch (e) { finish(no, e); }
});
export async function openDb(name = 'nekuno3') {
  const mem = Object.fromEntries(STORES.map(s => [s, new Map()])); let db = null, stuck = false;
  if (typeof indexedDB !== 'undefined') {
    try { db = await openOnce(name, 2500); } catch {
      try { db = await openOnce(name, 2000); } catch (e) { stuck = /timeout|elsewhere/.test(String(e && e.message)); }
    }
  }
  if (!db) return { get: async (s, k) => mem[s].get(k), put: async (s, k, v) => { mem[s].set(k, v); }, del: async (s, k) => { mem[s].delete(k); }, all: async s => [...mem[s]], wipe: async () => STORES.forEach(s => mem[s].clear()), memory: true, stuck };
  const run = (s, mode, f) => new Promise((ok, no) => { const t = db.transaction(s, mode), r = f(t.objectStore(s)); t.oncomplete = () => ok(r && r.result); t.onerror = t.onabort = () => no(t.error); });
  return {
    get: (s, k) => run(s, 'readonly', o => o.get(k)), put: (s, k, v) => run(s, 'readwrite', o => o.put(v, k)), del: (s, k) => run(s, 'readwrite', o => o.delete(k)),
    all: s => new Promise((ok, no) => { const out = [], r = db.transaction(s, 'readonly').objectStore(s).openCursor(); r.onsuccess = () => { const c = r.result; if (c) { out.push([c.key, c.value]); c.continue(); } else ok(out); }; r.onerror = () => no(r.error); }),
    wipe: () => new Promise((ok, no) => { const t = db.transaction(STORES, 'readwrite'); STORES.forEach(s => t.objectStore(s).clear()); t.oncomplete = ok; t.onerror = () => no(t.error); }),
  };
}

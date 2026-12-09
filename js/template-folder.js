// ============================================================
//  TEMPLATE FOLDER
//  Keeps the saved template bases as .json files in a folder you choose
//  (Chrome / Edge: File System Access API). The browser's own storage stays
//  the working copy; the folder is a mirror that survives cache clearing and
//  can be shared (e.g. a network folder colleagues all point to).
//  Every browser can also export / import bases as .json files by hand.
// ============================================================
const TplFolder = (() => {
  const supported = typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  let handle = null, state = 'none';      // none | linked | needs-permission | error
  let files = new Map();                  // base id → file name in the folder
  let hooks = { getBases: () => [], setBases: () => {}, migrate: b => b, onChange: () => {} };

  // --- remember the folder handle between visits (IndexedDB) ---
  const idb = (mode, fn) => new Promise((res, rej) => {
    const rq = indexedDB.open('dieline-generator', 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore('kv');
    rq.onsuccess = () => { const tx = rq.result.transaction('kv', mode), st = tx.objectStore('kv'), r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); };
    rq.onerror = () => rej(rq.error);
  });
  const saveHandle = h => idb('readwrite', st => h ? st.put(h, 'folder') : st.delete('folder'));
  const loadHandle = () => idb('readonly', st => st.get('folder'));

  const slug = s => String(s).replace(/[^\p{L}\p{N} _.-]/gu, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'base';
  const fileName = b => `${slug(b.name)}_${b.id}.json`;
  const setState = s => { state = s; hooks.onChange(); };

  async function scan() {
    const found = [];
    files = new Map();
    for await (const [name, entry] of handle.entries()) {
      if (entry.kind !== 'file' || !/\.json$/i.test(name)) continue;
      try {
        const data = JSON.parse(await (await entry.getFile()).text());
        for (const b of (Array.isArray(data) ? data : [data])) if (b && b.id && b.tplId) { found.push(b); if (!Array.isArray(data)) files.set(b.id, name); }
      } catch (e) { /* not one of ours — ignore */ }
    }
    return found;
  }
  async function write(b) {
    if (state !== 'linked') return;
    try {
      const name = fileName(b), old = files.get(b.id);
      const fh = await handle.getFileHandle(name, { create: true }), w = await fh.createWritable();
      await w.write(JSON.stringify(b, null, 2)); await w.close();
      if (old && old !== name) await handle.removeEntry(old).catch(() => {});
      files.set(b.id, name);
    } catch (e) { console.warn(e); setState('error'); }
  }
  async function remove(b) {
    if (state !== 'linked') return;
    const name = files.get(b.id); if (!name) return;
    try { await handle.removeEntry(name); files.delete(b.id); } catch (e) { console.warn(e); }
  }
  // merge folder ↔ browser: newer copy of each base wins, anything missing on either side is copied over
  async function sync() {
    if (!handle) return;
    try {
      const inFolder = (await scan()).map(b => hooks.migrate(b)), local = hooks.getBases().slice();
      const byId = new Map(local.map(b => [b.id, b]));
      let changed = false;
      for (const fb of inFolder) {
        const lb = byId.get(fb.id);
        if (!lb) { local.push(fb); byId.set(fb.id, fb); changed = true; }
        else if ((fb.saved || 0) > (lb.saved || 0)) { Object.assign(lb, fb); changed = true; }
      }
      state = 'linked';
      for (const b of local) { const fb = inFolder.find(x => x.id === b.id); if (!fb || (b.saved || 0) > (fb.saved || 0)) await write(b); }
      if (changed) hooks.setBases(local);
      hooks.onChange();
      return true;
    } catch (e) { console.warn(e); setState('error'); return false; }
  }

  return {
    supported,
    get state() { return state; },
    get folderName() { return handle ? handle.name : ''; },
    async init(h) {
      hooks = Object.assign(hooks, h);
      if (!supported) return;
      try { handle = await loadHandle(); } catch (e) { handle = null; }
      if (!handle) return;
      const p = await handle.queryPermission({ mode: 'readwrite' }).catch(() => 'denied');
      if (p === 'granted') await sync(); else setState('needs-permission');
    },
    async connect() {                       // pick (or change) the folder — needs a click
      try { handle = await window.showDirectoryPicker({ id: 'dieline-templates', mode: 'readwrite' }); }
      catch (e) { return false; }           // cancelled
      await saveHandle(handle).catch(() => {});
      return sync();
    },
    async reconnect() {                     // browsers ask again after a restart — one click
      if (!handle) return false;
      const p = await handle.requestPermission({ mode: 'readwrite' }).catch(() => 'denied');
      if (p !== 'granted') { setState('needs-permission'); return false; }
      return sync();
    },
    async disconnect() { handle = null; files = new Map(); await saveHandle(null).catch(() => {}); setState('none'); },
    sync, write, remove,
    // --- manual export / import (any browser) ---
    exportJSON(list) { return JSON.stringify(list, null, 2); },
    async importFiles(fileList) {
      const out = [];
      for (const f of fileList) {
        try { const data = JSON.parse(await f.text()); for (const b of (Array.isArray(data) ? data : [data])) if (b && b.id && b.tplId) out.push(hooks.migrate(b)); }
        catch (e) { /* skip unreadable files */ }
      }
      return out;
    },
  };
})();

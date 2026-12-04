// =====================================================================
//  storage.js: where projects are kept in the browser
// ---------------------------------------------------------------------
//  Retronium Advance has no server: your projects live in this browser,
//  in a small database called IndexedDB (it can hold far more than the
//  older localStorage, which matters once a game has maps and samples).
//  Each project is one record: { id, name, updated, data } where data is
//  the same JSON that "Save project file" downloads.
//
//  Clearing the browser's site data deletes these, so the app nudges you
//  to download a project file now and then.
// =====================================================================

const DB_NAME = 'retronium-advance';
const STORE = 'projects';
let dbPromise = null;

function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function tx(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const newId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Every saved project, newest first: [{ id, name, updated, size }]. */
export async function listProjects() {
  const all = await tx('readonly', (s) => s.getAll());
  return all.map((p) => ({ id: p.id, name: p.name, updated: p.updated, size: p.size || 0 }))
    .sort((a, b) => b.updated - a.updated);
}

export async function loadProject(id) {
  const rec = await tx('readonly', (s) => s.get(id));
  return rec ? rec.data : null;
}

export async function saveProject(id, data) {
  const size = JSON.stringify(data).length;
  await tx('readwrite', (s) => s.put({ id, name: data.name, updated: Date.now(), size, data }));
  return size;
}

export async function deleteProject(id) {
  await tx('readwrite', (s) => s.delete(id));
}

// Which project was open last time.
const CURRENT = 'rna.current';
export const getCurrentId = () => { try { return localStorage.getItem(CURRENT); } catch { return null; } };
export const setCurrentId = (id) => { try { localStorage.setItem(CURRENT, id); } catch { /* private mode */ } };

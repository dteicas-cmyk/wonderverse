// Guardado de los cambios del mundo, trozo a trozo (ver docs/MUNDO.md). Sin red: todo en el propio iPad.
// - IndexedDB (mucho sitio, asíncrono): un registro por trozo cambiado { k: 'home:3,-2', w, cx, cz, e: [i, id, i, id...], t }
//   (i = índice local del bloque dentro del trozo, id = bloque que hay ahora; e vacío = el trozo vuelve a ser el generado).
// - Diario en localStorage (síncrono, al momento de cada cambio): los trozos aún sin confirmar en IndexedDB.
//   Una recarga inmediata o un cierre brusco no pierden nada: al arrancar se aplica el diario.
// - Si IndexedDB falla, los trozos van a localStorage (copia de emergencia) y se pasan a IndexedDB cuando vuelva a ir.
// Orden de confianza al cargar: diario > copia de emergencia > IndexedDB.
import { CH, BLOCKS, ckey } from './world.js';

const DBN = 'wonderverse-mundo', OS = 'trozos', JOURNAL = 'wonderverse-diario', FALLBACK = 'wonderverse-trozos', WAIT = 400;
const pending = new Map(); // k -> registro aún sin confirmar en IndexedDB
const listeners = new Set();
let dbp = null, timer = null, flushing = null, fails = 0;

const lsGet = (key) => { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
const lsSet = (key, v) => { try { if (!v || !Object.keys(v).length) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; } };
const valid = r => r && typeof r.k === 'string' && typeof r.w === 'string' && Number.isInteger(r.cx) && Number.isInteger(r.cz) && Array.isArray(r.e);

function openDB() {
  if (dbp) return dbp;
  dbp = new Promise(res => {
    let done = false;
    const fin = db => { if (done) { try { db?.close(); } catch {} return; } done = true; if (!db) dbp = null; res(db); };
    try {
      const rq = indexedDB.open(DBN, 1);
      rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains(OS)) rq.result.createObjectStore(OS, { keyPath: 'k' }); };
      rq.onsuccess = () => { const db = rq.result; db.onclose = () => { dbp = null; }; db.onversionchange = () => { db.close(); dbp = null; }; fin(db); };
      rq.onerror = () => fin(null); rq.onblocked = () => fin(null);
    } catch { fin(null); }
    setTimeout(() => fin(null), 4000); // a veces iOS no contesta: entonces se usa localStorage y se reintenta luego
  });
  return dbp;
}
// Una transacción entera; se resuelve cuando está escrita de verdad (oncomplete).
function tx(db, mode, fn) {
  return new Promise((res, rej) => {
    let t; try { t = db.transaction(OS, mode); } catch (e) { rej(e); return; }
    const r = fn(t.objectStore(OS));
    t.oncomplete = () => res(r?.result); t.onerror = t.onabort = () => rej(t.error || new Error('abort'));
  });
}

// Avisos de "guardado" (para el iconito del disquete).
export function onSaved(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const emit = () => listeners.forEach(f => { try { f(); } catch {} });

function writeJournal() { lsSet(JOURNAL, Object.fromEntries(pending)); }
function schedule(ms = WAIT) { clearTimeout(timer); timer = setTimeout(flush, ms); }

// Un trozo ha cambiado: se apunta en el diario al momento y se escribe en IndexedDB al poco (400 ms sin cambios).
export function touch(world, cx, cz) {
  const k = `${world.id}:${cx},${cz}`, em = world.edits.get(ckey(cx, cz)), e = [];
  if (em) for (const [i, id] of em) e.push(i, id);
  pending.set(k, { k, w: world.id, cx, cz, e, t: Date.now() });
  writeJournal(); schedule();
}

// Escribe ya lo pendiente. Devuelve una promesa (true si quedó guardado en IndexedDB o en la copia de emergencia).
export function flush() {
  clearTimeout(timer); timer = null;
  if (flushing) return flushing.then(() => (pending.size ? flush() : true));
  if (!pending.size) return Promise.resolve(true);
  const batch = [...pending.values()];
  flushing = (async () => {
    let ok = false;
    for (let attempt = 0; attempt < 2 && !ok; attempt++) {
      const db = await openDB(); if (!db) break;
      try { await tx(db, 'readwrite', s => { for (const r of batch) r.e.length ? s.put(r) : s.delete(r.k); }); ok = true; }
      catch { dbp = null; try { db.close(); } catch {} } // conexión perdida (pasa en iOS al volver de segundo plano): se reabre una vez
    }
    if (ok) { const fb = lsGet(FALLBACK); let ch = false; for (const r of batch) if (fb[r.k]) { delete fb[r.k]; ch = true; } if (ch) lsSet(FALLBACK, fb); }
    else { const fb = lsGet(FALLBACK); for (const r of batch) fb[r.k] = r; ok = lsSet(FALLBACK, fb); } // copia de emergencia (con marcas de trozo vacío)
    if (ok) { for (const r of batch) if (pending.get(r.k) === r) pending.delete(r.k); writeJournal(); fails = 0; emit(); }
    else fails++;
    return ok;
  })().finally(() => { flushing = null; if (pending.size) schedule(fails ? 5000 : WAIT); });
  return flushing;
}

const toMap = (e) => { const m = new Map(); for (let j = 0; j + 1 < e.length; j += 2) { const i = e[j], id = e[j + 1]; if (Number.isInteger(i) && i >= 0 && i < CH && Number.isInteger(id) && id >= 0 && id < BLOCKS.length) m.set(i, id); } return m; };

// Todos los registros de un mundo (o de todos, w = null), ya mezclados por orden de confianza: Map(k -> registro).
async function records(w) {
  const out = new Map(), db = await openDB();
  if (db) {
    try {
      const all = await tx(db, 'readonly', s => w ? s.getAll(IDBKeyRange.bound(w + ':', w + ':￿')) : s.getAll());
      for (const r of all || []) if (valid(r)) out.set(r.k, r);
    } catch {}
  }
  for (const r of Object.values(lsGet(FALLBACK))) if (valid(r) && (!w || r.w === w)) { out.set(r.k, r); if (db && !pending.has(r.k)) pending.set(r.k, r); } // se pasan a IndexedDB
  for (const r of pending.values()) if (!w || r.w === w) out.set(r.k, r);
  if (pending.size) { writeJournal(); schedule(); }
  return out;
}

// Cambios guardados de un mundo: Map(clave de trozo -> Map(índice -> id)).
export async function load(w) {
  const edits = new Map();
  for (const r of (await records(w)).values()) { if (!r.e.length) continue; const m = toMap(r.e); if (m.size) edits.set(ckey(r.cx, r.cz), m); }
  return edits;
}

// Para la copia de seguridad: { mundo: { 'cx,cz': [i, id, ...] } } con todos los mundos.
export async function exportAll() {
  await flush();
  const out = {};
  for (const r of (await records(null)).values()) if (r.e.length) (out[r.w] ||= {})[`${r.cx},${r.cz}`] = r.e;
  return out;
}

// Borra todos los cambios de todos los mundos (partida nueva).
export async function clearAll() {
  clearTimeout(timer); pending.clear(); writeJournal(); lsSet(FALLBACK, null);
  if (flushing) await flushing.catch(() => {});
  const db = await openDB();
  if (db) { try { await tx(db, 'readwrite', s => s.clear()); } catch { return false; } }
  return true;
}

// Recupera una copia: sustituye todo por lo que trae (formato de exportAll).
export async function importAll(obj) {
  await clearAll();
  if (!obj || typeof obj !== 'object') return true;
  const t = Date.now();
  for (const [w, chunks] of Object.entries(obj)) {
    if (!chunks || typeof chunks !== 'object') continue;
    for (const [key, e] of Object.entries(chunks)) {
      const [cx, cz] = key.split(',').map(Number);
      if (!Number.isInteger(cx) || !Number.isInteger(cz) || !Array.isArray(e)) continue;
      const m = toMap(e), clean = []; for (const [i, id] of m) clean.push(i, id);
      if (clean.length) pending.set(`${w}:${cx},${cz}`, { k: `${w}:${cx},${cz}`, w, cx, cz, e: clean, t });
    }
  }
  writeJournal();
  return flush();
}

export const pendingCount = () => pending.size;

// Lo que quedó en el diario de la vez anterior (recarga o cierre brusco) se escribe en cuanto se pueda.
for (const r of Object.values(lsGet(JOURNAL))) if (valid(r)) pending.set(r.k, r);
if (pending.size) schedule(0);
// Al ocultar o cerrar la app, se escribe ya (el diario ya está en localStorage por si no da tiempo).
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
window.addEventListener('pagehide', () => { flush(); });

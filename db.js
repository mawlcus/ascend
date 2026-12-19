// IndexedDB persistence with a synchronous in-memory cache.
// Stores: items (all records, indexed by type), kv (settings/state), blobs (photos).
import { uid, blobToDataURL, dataURLToBlob } from './util.js';

const DB_NAME = 'ascend-hq';
const DB_VER = 1;
let db;
const cache = new Map();          // id -> record
const kvCache = new Map();
const listeners = new Set();

function req(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function tx(store, mode = 'readonly') { return db.transaction(store, mode).objectStore(store); }

export async function openDB() {
  db = await new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('items')) d.createObjectStore('items', { keyPath: 'id' }).createIndex('type', 'type');
      if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');
      if (!d.objectStoreNames.contains('blobs')) d.createObjectStore('blobs');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const items = await req(tx('items').getAll());
  items.forEach((it) => cache.set(it.id, it));
  const keys = await req(tx('kv').getAllKeys());
  const vals = await req(tx('kv').getAll());
  keys.forEach((k, i) => kvCache.set(k, vals[i]));
  try { if (navigator.storage?.persist) await navigator.storage.persist(); } catch {}
  return db;
}

export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = (what) => listeners.forEach((f) => { try { f(what); } catch (e) { console.error(e); } });

// ---- items ----
export const get = (id) => cache.get(id);
export function all(type, filter) {
  const out = [];
  for (const v of cache.values()) if (v.type === type && (!filter || filter(v))) out.push(v);
  return out;
}
export function byDate(type, desc = false) {
  return all(type).sort((a, b) => (a.date || '').localeCompare(b.date || '') * (desc ? -1 : 1) || (a.created || 0) - (b.created || 0));
}
export async function put(rec) {
  if (!rec.id) rec.id = uid(rec.type || 'rec');
  if (!rec.created) rec.created = Date.now();
  rec.updated = Date.now();
  cache.set(rec.id, rec);
  await req(tx('items', 'readwrite').put(rec));
  emit(rec.type);
  return rec;
}
export async function putMany(recs) {
  const s = tx('items', 'readwrite');
  for (const r of recs) { if (!r.id) r.id = uid(r.type); r.created ||= Date.now(); r.updated = Date.now(); cache.set(r.id, r); s.put(r); }
  await new Promise((res, rej) => { s.transaction.oncomplete = res; s.transaction.onerror = () => rej(s.transaction.error); });
  emit('*');
}
export async function del(id) {
  const r = cache.get(id); cache.delete(id);
  await req(tx('items', 'readwrite').delete(id));
  emit(r?.type || '*');
}

// ---- kv ----
export const kv = (k, def) => (kvCache.has(k) ? kvCache.get(k) : def);
export async function setKV(k, v) { kvCache.set(k, v); await req(tx('kv', 'readwrite').put(v, k)); emit('kv:' + k); }

// ---- blobs ----
export const putBlob = (k, blob) => req(tx('blobs', 'readwrite').put(blob, k));
export const getBlob = (k) => req(tx('blobs').get(k));
export const delBlob = (k) => req(tx('blobs', 'readwrite').delete(k));

// ---- backup / restore ----
export async function exportAll({ includePhotos = true } = {}) {
  const out = { app: 'Ascend HQ', version: 1, exported: new Date().toISOString(), items: [...cache.values()], kv: Object.fromEntries(kvCache), blobs: {} };
  if (includePhotos) {
    const keys = await req(tx('blobs').getAllKeys());
    for (const k of keys) { const b = await getBlob(k); if (b) out.blobs[k] = await blobToDataURL(b); }
  } else out.items = out.items.filter((i) => i.type !== 'photo');
  return out;
}
export async function importAll(data, mode = 'merge') {
  if (!data || data.app !== 'Ascend HQ' || !Array.isArray(data.items)) throw new Error('This file is not an Ascend HQ backup.');
  if (mode === 'replace') {
    await req(tx('items', 'readwrite').clear()); await req(tx('kv', 'readwrite').clear()); await req(tx('blobs', 'readwrite').clear());
    cache.clear(); kvCache.clear();
  }
  const s = tx('items', 'readwrite');
  for (const it of data.items) {
    const cur = cache.get(it.id);
    if (mode === 'merge' && cur && (cur.updated || 0) > (it.updated || 0)) continue;
    cache.set(it.id, it); s.put(it);
  }
  await new Promise((r) => (s.transaction.oncomplete = r));
  for (const [k, v] of Object.entries(data.kv || {})) if (mode === 'replace' || !kvCache.has(k) || k === 'settings') { kvCache.set(k, v); await req(tx('kv', 'readwrite').put(v, k)); }
  for (const [k, u] of Object.entries(data.blobs || {})) await putBlob(k, await dataURLToBlob(u));
  emit('*');
  return data.items.length;
}
export async function wipe() {
  await req(tx('items', 'readwrite').clear()); await req(tx('kv', 'readwrite').clear()); await req(tx('blobs', 'readwrite').clear());
  cache.clear(); kvCache.clear(); emit('*');
}
export const stats = () => { const c = {}; for (const v of cache.values()) c[v.type] = (c[v.type] || 0) + 1; return c; };

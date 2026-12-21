// Almacén de fotos del seguimiento visual (IndexedDB: localStorage no aguanta imágenes).
// Todo se queda en el dispositivo.
const DB = 'cc-photos', STORE = 'photos';
let dbp = null;

function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => { dbp = null; rej(r.error); };
    });
  }
  return dbp;
}

async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out?.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('No se pudo guardar la foto'));
  });
}

export const putPhoto = (key, blob) => tx('readwrite', s => s.put(blob, key));
export const getPhoto = key => tx('readonly', s => s.get(key));
export const deletePhotos = keys => tx('readwrite', s => keys.forEach(k => s.delete(k)));
export const clearPhotos = () => tx('readwrite', s => s.clear());
// Solo las del seguimiento visual: las del diario llevan el prefijo «d-»
export async function clearTracking() {
  const keys = await tx('readonly', s => s.getAllKeys());
  await deletePhotos(keys.filter(k => !String(k).startsWith('d-')));
}

// URLs de las miniaturas, cacheadas mientras la app está abierta
const urls = new Map();
export async function photoURL(key) {
  if (urls.has(key)) return urls.get(key);
  const blob = await getPhoto(key);
  if (!blob) return null;
  const u = URL.createObjectURL(blob);
  urls.set(key, u);
  return u;
}
export function forgetURLs(keys) {
  for (const k of keys || [...urls.keys()]) { const u = urls.get(k); if (u) { URL.revokeObjectURL(u); urls.delete(k); } }
}

// Rellena los <img data-photo="clave"> de un contenedor
export function hydrate(root) {
  root.querySelectorAll('img[data-photo]').forEach(async img => {
    try {
      const u = await photoURL(img.dataset.photo);
      if (u) img.src = u; else img.classList.add('missing');
    } catch { img.classList.add('missing'); }
  });
}

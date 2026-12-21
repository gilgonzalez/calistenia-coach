// Fotos y vídeos del diario: reduce, crea la miniatura y guarda en el móvil. Los archivos llevan el prefijo «d-».
import * as PDB from './photo-db.js';
import * as J from './journal.js';
import { uid } from './coach.js';

const MAX_SIDE = 1600, THUMB = 360;

function toJpeg(src, w, h, side, q = 0.86) {
  const k = Math.min(1, side / Math.max(w, h));
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(w * k)); cv.height = Math.max(1, Math.round(h * k));
  cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
  return new Promise((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error('No se pudo leer esa imagen.'))), 'image/jpeg', q));
}

// Fotograma y duración de un vídeo. Si el navegador no lo consigue, se guarda igual, sin miniatura
function peek(file) {
  return new Promise(res => {
    const v = document.createElement('video'), url = URL.createObjectURL(file);
    let secs = null, over = false;
    const end = async ok => {
      if (over) return;
      over = true; clearTimeout(timer);
      let thumb = null;
      try { if (ok && v.videoWidth) thumb = await toJpeg(v, v.videoWidth, v.videoHeight, 900, 0.8); } catch { /* sin miniatura */ }
      URL.revokeObjectURL(url);
      res({ secs, thumb });
    };
    const timer = setTimeout(() => end(false), 8000);
    v.muted = true; v.playsInline = true; v.preload = 'auto';
    v.onloadeddata = () => { if (Number.isFinite(v.duration)) secs = Math.round(v.duration); v.currentTime = Math.min(0.5, (secs || 0) / 2) || 0.01; };
    v.onseeked = () => end(true);
    v.onerror = () => end(false);
    v.src = url;
  });
}

const friendly = e => (e?.name === 'QuotaExceededError' ? new Error('No queda espacio en el móvil. Puedes borrar vídeos en Perfil, Cuenta.') : e instanceof Error ? e : new Error('No se pudo guardar el archivo.'));

// Guarda un archivo en la página de un día. Primero el archivo y después la referencia: si falla, no queda nada a medias
export async function saveFile(getState, file, { day, analysisId = null }) {
  const id = uid(), key = `d-${id}`, video = file.type.startsWith('video/');
  if (!video && !file.type.startsWith('image/')) throw new Error('Solo se pueden añadir fotos y vídeos.');
  if (video && file.size > J.MAX_VIDEO) throw new Error('Ese vídeo pasa de 150 MB. Recórtalo un poco y vuelve a añadirlo.');
  let blob = file, thumb = null, secs = null;
  if (video) ({ secs, thumb } = await peek(file));
  else {
    let bmp;
    try { bmp = await createImageBitmap(file); } catch { throw new Error('No se pudo leer esa imagen.'); }
    blob = await toJpeg(bmp, bmp.width, bmp.height, MAX_SIDE);
    thumb = await toJpeg(bmp, bmp.width, bmp.height, THUMB, 0.8);
    bmp.close?.();
  }
  const tkey = thumb ? `${key}-t` : null;
  try {
    await PDB.putPhoto(key, blob);
    if (thumb) await PDB.putPhoto(tkey, thumb);
  } catch (e) {
    PDB.deletePhotos([key, `${key}-t`]).catch(() => { /* nada que limpiar */ });
    throw friendly(e);
  }
  navigator.storage?.persist?.();
  return J.addMedia(getState(), { id, day, type: video ? 'video' : 'photo', key, thumb: tkey, secs, analysisId });
}

export async function dropMedia(st, ids) {
  const keys = ids.map(id => J.removeMedia(st, id)).filter(Boolean).flatMap(J.mediaKeys);
  await PDB.deletePhotos(keys).catch(() => { /* ya no está */ });
  PDB.forgetURLs(keys);
}

const all = st => st.journal?.media || [];
export const videos = st => all(st).filter(m => m.type === 'video');
export async function usage(st) {
  const sum = async list => {
    let n = 0;
    for (const m of list) for (const k of J.mediaKeys(m)) n += (await PDB.getPhoto(k).catch(() => null))?.size || 0;
    return n;
  };
  const vs = videos(st), ps = all(st).filter(m => m.type !== 'video');
  return { photos: ps.length, videos: vs.length, photoBytes: await sum(ps), videoBytes: await sum(vs) };
}

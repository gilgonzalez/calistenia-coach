// Voces naturales (neuronales) para los entrenadores: modelos Piper en español que se descargan
// una vez y se ejecutan en el propio móvil (js/voice-worker.js). Si algo falla, la app sigue
// usando la voz del sistema.

// Modelos de https://huggingface.co/rhasspy/piper-voices (motor Piper, MIT). Licencia de cada voz = la de su dataset.
export const MODELS = {
  davefx: {
    id: 'davefx', path: 'es/es_ES/davefx/medium/es_ES-davefx-medium', bytes: 63221984,
    label: 'David · España', license: 'CC0 (dominio público)', credit: 'davefx (OHF-Voice voice-datasets)',
  },
  sharvard: {
    id: 'sharvard', path: 'es/es_ES/sharvard/medium/es_ES-sharvard-medium', bytes: 76753841,
    label: 'Sharvard · España (voz de hombre y de mujer)', license: 'CC BY 3.0', credit: 'Corpus Sharvard, Universidad de Edimburgo',
  },
  claude: {
    id: 'claude', path: 'es/es_MX/claude/high/es_MX-claude-high', bytes: 63122309,
    label: 'Claude · México', license: 'Apache-2.0', credit: 'HirCoir (Piper-TTS-Spanish)',
  },
  ald: {
    id: 'ald', path: 'es/es_MX/ald/medium/es_MX-ald-medium', bytes: 63221984,
    label: 'Ald · México', license: 'Unlicense (dominio público)', credit: 'rmcpantoja (Ald Mexican Spanish)',
  },
};
export const mb = id => Math.round(MODELS[id].bytes / 1e6);

const CACHE = 'cc-voices';
const HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/';
export const supported = () => typeof window !== 'undefined' && 'Worker' in window && 'caches' in window && typeof WebAssembly === 'object'
  && !!(window.AudioContext || window.webkitAudioContext);

// ---------- Estado de cada modelo: 'none' | 'downloading' | 'ready' ----------
const status = {};
let dl = null; // { model, pct, mb, totalMb, err }
const listeners = new Set();
export const onChange = fn => listeners.add(fn);
const changed = () => listeners.forEach(f => f());
export const statusOf = id => status[id] || 'none';
export const ready = id => status[id] === 'ready';
export const download = () => dl;

export async function refresh() {
  if (!supported()) return;
  try {
    const c = await caches.open(CACHE);
    await Promise.all(Object.values(MODELS).map(async m => {
      if (status[m.id] === 'downloading') return;
      status[m.id] = (await c.match(HF + m.path + '.onnx')) ? 'ready' : 'none';
    }));
  } catch { /* sin Cache Storage */ }
  changed();
}

// ---------- Worker ----------
let worker = null, seq = 0;
const pending = new Map();
function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./voice-worker.js', import.meta.url));
  worker.onmessage = e => {
    const m = e.data;
    if (m.t === 'progress') { if (dl) { Object.assign(dl, { pct: m.pct, mb: m.mb, totalMb: m.totalMb }); changed(); } return; }
    const p = pending.get(m.id);
    if (!p) return;
    pending.delete(m.id);
    if (m.t === 'error') p.reject(new Error(m.msg)); else p.resolve(m);
  };
  worker.onerror = e => { pending.forEach(p => p.reject(new Error(e.message || 'Fallo del motor de voz'))); pending.clear(); worker = null; };
  return worker;
}
function call(msg) {
  const id = ++seq;
  return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); getWorker().postMessage({ ...msg, id }); });
}

// Descarga (una vez) el motor y el modelo, con progreso
export async function install(id) {
  const m = MODELS[id];
  if (!m || dl) return;
  dl = { model: id, pct: 0, mb: 0, totalMb: Math.round((m.bytes + 30e6) / 1e6) };
  status[id] = 'downloading'; changed();
  try {
    navigator.storage?.persist?.();
    await call({ t: 'load', model: m, download: true });
    status[id] = 'ready'; dl = null; changed();
  } catch (e) {
    status[id] = 'none'; dl = { ...dl, err: e.message }; changed();
    setTimeout(() => { if (dl?.err) { dl = null; changed(); } }, 8000);
    throw e;
  }
}

export async function removeAll() {
  stop();
  worker?.terminate(); worker = null;
  pending.forEach(p => p.reject(new Error('Voces borradas'))); pending.clear();
  clips.clear();
  try { await caches.delete(CACHE); } catch { /* nada */ }
  Object.keys(status).forEach(k => { status[k] = 'none'; });
  changed();
}

// Carga el modelo en memoria por adelantado para que la primera frase no tarde
export function warmUp(id) {
  if (ready(id)) call({ t: 'load', model: MODELS[id], download: false }).catch(() => { /* se usará la voz del sistema */ });
}

// ---------- Reproducción ----------
let ctx = null, current = null, gen = 0;
function audioCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  return ctx;
}
// Los navegadores solo dejan sonar audio tras un toque: se llama desde los gestos del usuario
export function unlock() {
  try { const c = audioCtx(); if (c.state !== 'running') c.resume().catch(() => {}); } catch { /* sin audio */ }
}

// Frases repetidas (cuentas atrás, «¡vamos!») se guardan ya sintetizadas
const clips = new Map();
const CLIP_MAX = 80;
async function clip(text, cfg, length) {
  const key = `${cfg.model}|${cfg.sid || 0}|${length.toFixed(3)}|${text}`;
  if (clips.has(key)) { const v = clips.get(key); clips.delete(key); clips.set(key, v); return v; }
  const r = await call({ t: 'synth', model: MODELS[cfg.model], text, sid: cfg.sid || 0, length });
  const v = { pcm: r.pcm, sr: r.sr };
  clips.set(key, v);
  if (clips.size > CLIP_MAX) clips.delete(clips.keys().next().value);
  return v;
}

function play(c, rate, my) {
  return new Promise(resolve => {
    if (my !== gen) { resolve(); return; }
    const ac = audioCtx();
    const buf = ac.createBuffer(1, c.pcm.length, c.sr);
    buf.copyToChannel(c.pcm, 0);
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    src.connect(ac.destination);
    src.onended = () => { if (current === src) current = null; resolve(); };
    current = src;
    src.start();
  });
}

export function stop() {
  gen++;
  try { current?.stop(); } catch { /* ya parado */ }
  current = null;
}

// Habla las frases en orden, sintetizando la siguiente mientras suena la actual.
// cfg: { model, sid, pitch, speed }. Si falla, rechaza con err.from = índice de la frase que no sonó.
export async function speak(parts, cfg, hooks = {}) {
  stop();
  const my = gen;
  const ac = audioCtx();
  if (ac.state !== 'running') {
    await Promise.race([ac.resume().catch(() => {}), new Promise(r => setTimeout(r, 300))]);
    if (ac.state !== 'running') throw Object.assign(new Error('Audio bloqueado hasta tocar la pantalla'), { from: 0 });
  }
  // El tono se sube o baja con la velocidad de reproducción; la duración se compensa al sintetizar
  const rate = cfg.pitch || 1;
  const length = rate / (cfg.speed || 1);
  let i = 0;
  try {
    let next = clip(parts[0], cfg, length);
    for (; i < parts.length; i++) {
      const c = await next;
      if (my !== gen) return;
      next = i + 1 < parts.length ? clip(parts[i + 1], cfg, length) : null;
      next?.catch(() => { /* se gestiona al esperarla */ });
      if (i === 0) hooks.onstart?.();
      await play(c, rate, my);
      if (my !== gen) return;
    }
    hooks.onend?.();
  } catch (e) {
    hooks.onend?.();
    throw Object.assign(e, { from: i });
  }
}

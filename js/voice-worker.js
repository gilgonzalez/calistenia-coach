// Voz natural: síntesis neuronal Piper (VITS) en un worker, para no bloquear la interfaz.
// Motor: onnxruntime-web + fonemizador eSpeak-NG en WebAssembly. Todo se descarga una vez
// a Cache Storage ('cc-voices') y después funciona sin conexión. Nada sale del móvil.
/* global ort, createPiperPhonemize */
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.18.0/dist/';
const PHON = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/piper_phonemize';
const HF = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/';
const CACHE = 'cc-voices';
// Tamaños aproximados (bytes) para la barra de progreso global
const ENGINE_FILES = [
  [ORT + 'ort.min.js', 540716], [ORT + 'ort-wasm-simd.wasm', 10595041],
  [PHON + '.js', 120714], [PHON + '.wasm', 635212], [PHON + '.data', 18077249],
];

let engine = null; // { phonModule, phonData }
let model = null;  // { id, session, cfg }
let progress = null;

const post = (m, transfer) => self.postMessage(m, transfer || []);

async function cached(url, { download, expected = 0 }) {
  const c = await caches.open(CACHE);
  const hit = await c.match(url);
  if (hit) { progress?.add(url, expected, expected); return hit.blob(); }
  if (!download) throw new Error('Voz no descargada');
  const res = await fetch(url);
  if (!res.ok) throw new Error(`No se pudo descargar (${res.status})`);
  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); loaded += value.length;
    progress?.add(url, loaded, expected);
  }
  const blob = new Blob(chunks, { type: res.headers.get('Content-Type') || 'application/octet-stream' });
  await c.put(url, new Response(blob, { headers: { 'Content-Type': blob.type } }));
  return blob;
}

function makeProgress(files) {
  const done = new Map();
  const total = files.reduce((a, [, s]) => a + s, 0);
  let last = 0;
  return {
    add(url, loaded, expected) {
      done.set(url, Math.min(loaded, expected || loaded));
      const now = Date.now();
      if (now - last < 150) return;
      last = now;
      const got = [...done.values()].reduce((a, b) => a + b, 0);
      post({ t: 'progress', pct: Math.min(0.99, got / total), mb: Math.round(got / 1e6), totalMb: Math.round(total / 1e6) });
    },
  };
}

async function loadEngine(download) {
  if (engine) return engine;
  const [ortJs, ortWasm, phonJs, phonWasm, phonData] = await Promise.all(ENGINE_FILES.map(([u, s]) => cached(u, { download, expected: s })));
  importScripts(URL.createObjectURL(ortJs));
  ort.env.wasm.numThreads = 1; // sin aislamiento entre orígenes no hay hilos
  ort.env.wasm.wasmPaths = { 'ort-wasm-simd.wasm': URL.createObjectURL(ortWasm) };
  importScripts(URL.createObjectURL(phonJs));
  engine = {
    phonModule: await WebAssembly.compile(await phonWasm.arrayBuffer()),
    phonData: await phonData.arrayBuffer(),
  };
  return engine;
}

async function loadModel(m, download) {
  if (model?.id === m.id) return model;
  const files = [[HF + m.path + '.onnx.json', 7000], [HF + m.path + '.onnx', m.bytes]];
  const [cfgBlob, onnx] = await Promise.all(files.map(([u, s]) => cached(u, { download, expected: s })));
  const cfg = JSON.parse(await cfgBlob.text());
  model = null; // libera el anterior antes de cargar otro
  const session = await ort.InferenceSession.create(new Uint8Array(await onnx.arrayBuffer()), { executionProviders: ['wasm'] });
  model = { id: m.id, session, cfg };
  return model;
}

// Texto → ids de fonemas. Una instancia nueva del fonemizador por frase (como hace Piper),
// reutilizando el wasm ya compilado y los datos de eSpeak en memoria.
function phonemize(text, lang) {
  return new Promise((resolve, reject) => {
    let ids = null, err = '';
    createPiperPhonemize({
      instantiateWasm: (imports, receive) => {
        WebAssembly.instantiate(engine.phonModule, imports).then(inst => receive(inst, engine.phonModule), reject);
        return {};
      },
      getPreloadedPackage: () => engine.phonData,
      locateFile: f => f,
      print: line => { try { ids = JSON.parse(line).phoneme_ids; } catch { /* otra salida */ } },
      printErr: line => { err += line + '\n'; },
    }).then(mod => {
      mod.callMain(['-l', lang, '--input', JSON.stringify([{ text }]), '--espeak_data', '/espeak-ng-data']);
      if (ids?.length) resolve(ids); else reject(new Error(err.trim() || 'Sin fonemas'));
    }, reject);
  });
}

async function synth({ text, sid = 0, length = 1 }) {
  const ids = await phonemize(text, model.cfg.espeak.voice);
  const inf = model.cfg.inference;
  const feeds = {
    input: new ort.Tensor('int64', BigInt64Array.from(ids, x => BigInt(x)), [1, ids.length]),
    input_lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(ids.length)]), [1]),
    scales: new ort.Tensor('float32', Float32Array.from([inf.noise_scale, inf.length_scale * length, inf.noise_w]), [3]),
  };
  if (Object.keys(model.cfg.speaker_id_map || {}).length) feeds.sid = new ort.Tensor('int64', BigInt64Array.from([BigInt(sid)]), [1]);
  const { output } = await model.session.run(feeds);
  const pcm = new Float32Array(output.data);
  // Mismo volumen en todas las voces (unas salen casi saturadas y otras a la mitad)
  let peak = 0;
  for (let i = 0; i < pcm.length; i++) { const v = Math.abs(pcm[i]); if (v > peak) peak = v; }
  if (peak > 0) { const g = Math.min(2, 0.85 / peak); for (let i = 0; i < pcm.length; i++) pcm[i] *= g; }
  return { pcm, sr: model.cfg.audio.sample_rate };
}

// Las peticiones se atienden de una en una (una sesión ONNX no admite ejecuciones simultáneas)
let chain = Promise.resolve();
self.onmessage = e => {
  const m = e.data;
  chain = chain.then(async () => {
    try {
      if (m.t === 'load') {
        progress = m.download ? makeProgress([...ENGINE_FILES, [m.model.path, m.model.bytes]]) : null;
        await loadEngine(m.download);
        await loadModel(m.model, m.download);
        progress = null;
        post({ t: 'ready', id: m.id, model: m.model.id });
      } else if (m.t === 'synth') {
        await loadEngine(false);
        if (model?.id !== m.model.id) await loadModel(m.model, false);
        const clip = await synth(m);
        post({ t: 'audio', id: m.id, pcm: clip.pcm, sr: clip.sr }, [clip.pcm.buffer]);
      }
    } catch (err) {
      progress = null;
      post({ t: 'error', id: m.id, msg: err?.message || String(err) });
    }
  });
};

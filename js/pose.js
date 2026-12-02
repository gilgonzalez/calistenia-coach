// Análisis de técnica por vídeo, 100% en el dispositivo (MediaPipe Pose Landmarker).
// Flujo: vídeo → landmarks por fotograma → señales (ángulos, alineaciones) → repeticiones → reglas de técnica.

const VER = '0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
const FPS = 12;
const MAX_SECS = 60;

let landmarker = null;
let tsBase = 0;

export async function getLandmarker() {
  if (landmarker) return landmarker;
  const vision = await import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}/vision_bundle.mjs`);
  const fileset = await vision.FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VER}/wasm`);
  const opts = delegate => ({
    baseOptions: { modelAssetPath: MODEL, delegate },
    runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
  });
  try { landmarker = await vision.PoseLandmarker.createFromOptions(fileset, opts('GPU')); }
  catch { landmarker = await vision.PoseLandmarker.createFromOptions(fileset, opts('CPU')); }
  return landmarker;
}

const seek = (v, t) => new Promise(res => {
  let done = false;
  const fin = () => { if (!done) { done = true; v.removeEventListener('seeked', fin); res(); } };
  v.addEventListener('seeked', fin);
  setTimeout(fin, 1500);
  v.currentTime = t;
});

export async function extractPoses(video, onProgress) {
  const lm = await getLandmarker();
  const dur = Math.min(video.duration || 0, MAX_SECS);
  const frames = [];
  for (let t = 0.001; t <= dur; t += 1 / FPS) {
    await seek(video, t);
    tsBase += Math.round(1000 / FPS);
    const r = lm.detectForVideo(video, tsBase);
    frames.push({ t, lm: r.landmarks?.[0] || null });
    onProgress?.(t / dur);
  }
  return { frames, w: video.videoWidth, h: video.videoHeight, fps: FPS, truncated: (video.duration || 0) > MAX_SECS };
}

// ---------- Geometría ----------

const IDX = {
  L: { ear: 7, sh: 11, el: 13, wr: 15, hip: 23, kn: 25, an: 27, heel: 29, toe: 31 },
  R: { ear: 8, sh: 12, el: 14, wr: 16, hip: 24, kn: 26, an: 28, heel: 30, toe: 32 },
};
export const CONNECTIONS = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 29], [29, 31], [27, 31], [28, 30], [30, 32], [28, 32]];

function angle(a, b, c) {
  const v1 = [a.x - b.x, a.y - b.y], v2 = [c.x - b.x, c.y - b.y];
  const d = Math.hypot(...v1) * Math.hypot(...v2);
  if (!d) return null;
  return Math.acos(Math.max(-1, Math.min(1, (v1[0] * v2[0] + v1[1] * v2[1]) / d))) * 180 / Math.PI;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
// Desviación perpendicular de P respecto a la recta A→B, normalizada por |AB|. Positivo = P por debajo (y mayor en imagen).
function lineDev(a, b, p) {
  const len = dist(a, b);
  if (!len) return null;
  const cross = ((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / len;
  // orientamos el signo para que "abajo" (gravedad) sea positivo sea cual sea el sentido de la recta
  return (b.x >= a.x ? cross : -cross) / len;
}
// Ángulo de un segmento respecto a la vertical (0 = vertical)
const fromVertical = (a, b) => { const d = Math.abs(Math.atan2(b.x - a.x, b.y - a.y) * 180 / Math.PI); return Math.min(d, 180 - d); };
const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * (s.length - 1))))]; };
const avg = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

function smooth(series, k = 1) {
  return series.map((p, i) => {
    if (p.v == null) return p;
    const win = series.slice(Math.max(0, i - k), i + k + 1).filter(q => q.v != null).map(q => q.v);
    return { t: p.t, v: avg(win) };
  });
}

// Prepara accesores en píxeles para el lado más visible (o ambos)
function prep(data) {
  const { frames, w, h } = data;
  const vis = side => avg(frames.filter(f => f.lm).map(f => avg(Object.values(IDX[side]).map(i => f.lm[i].visibility ?? 0)))) || 0;
  const side = vis('L') >= vis('R') ? 'L' : 'R';
  const pt = (f, i) => f.lm ? { x: f.lm[i].x * w, y: f.lm[i].y * h, v: f.lm[i].visibility ?? 0 } : null;
  const J = (f, name, s = side) => pt(f, IDX[s][name]);
  const detected = frames.filter(f => f.lm).length / Math.max(1, frames.length);
  // Vista: anchura de hombros frente a longitud del tronco
  const ratios = frames.filter(f => f.lm).map(f => dist(pt(f, 11), pt(f, 12)) / Math.max(1, dist(J(f, 'sh'), J(f, 'hip'))));
  const ratio = ratios.length ? pct(ratios, 0.5) : 0;
  const view = ratio > 0.55 ? 'front' : ratio < 0.35 ? 'side' : 'diagonal';
  return { ...data, side, J, pt, detected, view, sideVis: vis(side) };
}

// Repeticiones como ciclos alto → bajo → alto de una señal (ángulo)
function detectReps(series, minRange = 35) {
  const vals = series.filter(p => p.v != null).map(p => p.v);
  if (vals.length < 6) return [];
  const hi = pct(vals, 0.92), lo = pct(vals, 0.08);
  if (hi - lo < minRange) return [];
  // umbrales generosos para no perder repeticiones cortas (que son justo las que hay que corregir)
  const upTh = lo + 0.75 * (hi - lo), downTh = lo + 0.5 * (hi - lo);
  const reps = [];
  let phase = null, leaveT = null, cur = null;
  for (const p of series) {
    if (p.v == null) continue;
    if (phase === null) { phase = p.v >= upTh ? 'up' : 'wait'; }
    if (phase === 'wait' && p.v >= upTh) phase = 'up';
    if (phase === 'up') {
      if (p.v >= upTh) leaveT = p.t;
      else if (p.v <= downTh) { phase = 'down'; cur = { t0: leaveT ?? p.t, bottomT: p.t, minV: p.v }; }
    } else if (phase === 'down') {
      if (p.v < cur.minV) { cur.minV = p.v; cur.bottomT = p.t; }
      if (p.v >= upTh) { cur.t1 = p.t; reps.push(cur); phase = 'up'; leaveT = p.t; }
    }
  }
  // Cima antes/después de cada rep (para el bloqueo de brazos/piernas)
  const maxIn = (a, b) => { const v = series.filter(p => p.v != null && p.t >= a && p.t <= b).map(p => p.v); return v.length ? Math.max(...v) : null; };
  reps.forEach((r, i) => {
    const prevB = i ? reps[i - 1].bottomT : series[0].t;
    const nextB = i < reps.length - 1 ? reps[i + 1].bottomT : series[series.length - 1].t;
    r.topBefore = maxIn(prevB, r.bottomT);
    r.topAfter = maxIn(r.bottomT, nextB);
    r.lock = Math.min(r.topBefore ?? 180, r.topAfter ?? 180);
    r.down = r.bottomT - r.t0;
    r.up = r.t1 - r.bottomT;
  });
  return reps;
}

const inRep = (d, r, fn) => d.frames.filter(f => f.lm && f.t >= r.t0 - 0.1 && f.t <= r.t1 + 0.1).map(fn).filter(v => v != null);
const atT = (d, t) => d.frames.reduce((best, f) => (f.lm && Math.abs(f.t - t) < Math.abs((best?.t ?? 1e9) - t) ? f : best), null);

// ---------- Resultado común ----------

function issue(level, title, detail, fix, reps = []) { return { level, title, detail, fix, reps }; }

function result(d, { reps = [], issues = [], chart, hold = null, notes = [] }) {
  const bad = issues.filter(i => i.level === 'bad').length;
  const warn = issues.filter(i => i.level === 'warn').length;
  const score = Math.max(0, Math.min(100, 100 - bad * 22 - warn * 9));
  if (!issues.some(i => i.level !== 'good') && (reps.length || hold)) {
    issues.unshift(issue('good', 'Técnica sólida', 'No he detectado errores relevantes en lo que puedo medir desde este ángulo.', 'Sigue así y graba de nuevo cuando subas de nivel.'));
  }
  return { reps: reps.map((r, i) => ({ i: i + 1, t0: r.t0, t1: r.t1, bottomT: r.bottomT, flags: r.flags || [] })), repCount: reps.length, issues, chart, hold, notes, score, view: d.view };
}

function flagReps(reps, test, flag) {
  const ids = [];
  reps.forEach((r, i) => { if (test(r)) { (r.flags = r.flags || []).push(flag); ids.push(i + 1); } });
  return ids;
}

function fatigue(reps, key, worseIsHigher = true) {
  if (reps.length < 5) return null;
  const n = Math.max(2, Math.floor(reps.length / 3));
  const first = avg(reps.slice(0, n).map(r => r[key])), last = avg(reps.slice(-n).map(r => r[key]));
  return worseIsHigher ? last - first : first - last;
}

function noReps(d, what) {
  return result(d, {
    issues: [issue('warn', 'No he detectado repeticiones', `No veo un movimiento claro de ${what}.`, 'Asegúrate de que el cuerpo entero sale en el plano, con buena luz, y de grabar al menos 3 repeticiones completas.')],
    chart: null,
  });
}

// ---------- Analizadores ----------

const A = {};

// Flexiones y variantes. o.anchor = 'an' (pies) | 'kn' (rodillas). o.pike = flexión pike (cadera alta intencionada)
A.pushup = (d, o = {}) => {
  const anchor = o.anchor || 'an';
  const series = smooth(d.frames.map(f => ({ t: f.t, v: f.lm ? angle(d.J(f, 'sh'), d.J(f, 'el'), d.J(f, 'wr')) : null })));
  const reps = detectReps(series, 30);
  if (!reps.length) return noReps(d, 'flexión de codos');
  const issues = [];
  reps.forEach(r => {
    r.sag = Math.max(...inRep(d, r, f => lineDev(d.J(f, 'sh'), d.J(f, anchor), d.J(f, 'hip'))), -1);
    r.pike = Math.min(...inRep(d, r, f => lineDev(d.J(f, 'sh'), d.J(f, anchor), d.J(f, 'hip'))), 1);
    r.hipAng = Math.max(...inRep(d, r, f => angle(d.J(f, 'sh'), d.J(f, 'hip'), d.J(f, 'an'))), 0);
    r.head = Math.max(...inRep(d, r, f => lineDev(d.J(f, 'hip'), d.J(f, 'sh'), d.J(f, 'ear'))), -1);
  });
  const depthLimit = o.depth || 100;
  let ids = flagReps(reps, r => r.minV > depthLimit, 'rango');
  if (ids.length) issues.push(issue(ids.length > reps.length / 2 ? 'bad' : 'warn', 'Rango incompleto', `En ${ids.length} de ${reps.length} repeticiones el codo no baja de ${depthLimit}° (tu mejor repetición: ${Math.round(Math.min(...reps.map(r => r.minV)))}°).`, o.pike ? 'Baja hasta que la cabeza casi toque el suelo formando un triángulo con las manos.' : 'Baja hasta que el pecho casi toque el suelo (o el apoyo). Medias repeticiones = medio progreso.', ids));
  ids = flagReps(reps, r => r.lock < 150, 'bloqueo');
  if (ids.length) issues.push(issue('warn', 'No extiendes del todo arriba', `En ${ids.length} repeticiones los brazos no llegan a estirarse (menos de 150°).`, 'Termina cada repetición con los codos estirados y empujando el suelo (escápulas separadas).', ids));
  if (o.pike) {
    ids = flagReps(reps, r => r.hipAng > 125, 'cadera baja');
    if (ids.length) issues.push(issue('bad', 'La cadera baja: se convierte en flexión normal', `El ángulo de cadera se abre hasta ${Math.round(Math.max(...reps.map(r => r.hipAng)))}°.`, 'Mantén la cadera alta en V invertida; los hombros deben quedar por encima de las manos.', ids));
  } else {
    ids = flagReps(reps, r => r.sag > 0.06, 'cadera hundida');
    const idsW = flagReps(reps, r => r.sag > 0.035 && r.sag <= 0.06, 'cadera algo baja');
    if (ids.length) issues.push(issue('bad', 'Cadera hundida', `La cadera cae por debajo de la línea hombro-${anchor === 'kn' ? 'rodilla' : 'tobillo'} (arco lumbar) en ${ids.length} repeticiones.`, 'Aprieta glúteos y mete el ombligo hacia la columna antes de bajar. Si no lo mantienes, baja un nivel.', ids));
    else if (idsW.length) issues.push(issue('warn', 'Cadera ligeramente baja', `Pequeña caída de cadera en ${idsW.length} repeticiones.`, 'Activa glúteos y abdomen durante toda la serie.', idsW));
    ids = flagReps(reps, r => r.pike < -0.08, 'cadera alta');
    if (ids.length) issues.push(issue('warn', 'Cadera demasiado alta', `La cadera sube por encima de la línea del cuerpo en ${ids.length} repeticiones.`, 'Cuerpo recto como una tabla: ni arriba ni abajo.', ids));
    ids = flagReps(reps, r => r.head > 0.12, 'cabeza');
    if (ids.length) issues.push(issue('warn', 'Cabeza colgando', 'La cabeza cae por delante de la línea del tronco.', 'Mira al suelo un poco por delante de las manos y mantén el cuello neutro.', ids));
  }
  const fast = reps.filter(r => r.down < 0.6).length;
  if (fast > reps.length / 2) issues.push(issue('warn', 'Bajada demasiado rápida', `Bajada media de ${avg(reps.map(r => r.down)).toFixed(1)} s.`, 'Controla la bajada en 1,5-2 s: más tensión, más fuerza y menos riesgo.'));
  const fd = fatigue(reps, 'minV');
  if (fd != null && fd > 15) issues.push(issue('warn', 'La técnica se rompe al final', `En las últimas repeticiones bajas ${Math.round(fd)}° menos que en las primeras.`, 'Corta la serie 1-2 repeticiones antes de que pase esto.'));
  return result(d, { reps, issues, chart: { label: 'Ángulo del codo', unit: '°', series, ref: depthLimit } });
};

// Sentadillas y variantes. o.unilateral, o.jump, o.box
A.squat = (d, o = {}) => {
  // pierna de trabajo = la que más se flexiona
  const kneeAng = (f, s) => angle(d.J(f, 'hip', s), d.J(f, 'kn', s), d.J(f, 'an', s));
  const minOf = s => Math.min(...d.frames.filter(f => f.lm).map(f => kneeAng(f, s) ?? 180));
  const leg = o.unilateral ? (minOf('L') <= minOf('R') ? 'L' : 'R') : d.side;
  const series = smooth(d.frames.map(f => ({ t: f.t, v: f.lm ? kneeAng(f, leg) : null })));
  const reps = detectReps(series, 35);
  if (!reps.length) return noReps(d, 'flexión de rodillas');
  const issues = [];
  const stand = d.frames.filter(f => f.lm).slice(0, 5);
  const heelBase = avg(stand.map(f => d.J(f, 'heel', leg).y));
  reps.forEach(r => {
    const fb = atT(d, r.bottomT);
    const thigh = dist(d.J(fb, 'hip', leg), d.J(fb, 'kn', leg));
    r.hipBelow = (d.J(fb, 'hip', leg).y - d.J(fb, 'kn', leg).y) / thigh;
    r.lean = fromVertical(d.J(fb, 'hip', d.side), d.J(fb, 'sh', d.side));
    const shin = dist(d.J(fb, 'kn', leg), d.J(fb, 'an', leg));
    r.heel = (heelBase - d.J(fb, 'heel', leg).y) / shin;
    if (d.view === 'front') {
      const kw = Math.abs(d.pt(fb, 25).x - d.pt(fb, 26).x), aw = Math.abs(d.pt(fb, 27).x - d.pt(fb, 28).x);
      r.valgus = aw ? kw / aw : null;
    }
  });
  const depthTarget = o.box ? 110 : 95;
  if (d.view !== 'front') {
    const ids = flagReps(reps, r => r.minV > depthTarget && r.hipBelow < -0.15, 'profundidad');
    if (ids.length) issues.push(issue(ids.length > reps.length / 2 ? 'bad' : 'warn', 'Falta profundidad', `En ${ids.length} de ${reps.length} repeticiones la rodilla no baja de ${depthTarget}° (tu mejor: ${Math.round(Math.min(...reps.map(r => r.minV)))}°).`, o.box ? 'Toca la silla en cada repetición.' : 'Baja al menos hasta que el muslo quede paralelo al suelo.', ids));
    const leanMax = o.unilateral ? 55 : 50;
    const idsL = flagReps(reps, r => r.lean > leanMax, 'tronco');
    if (idsL.length) issues.push(issue('warn', 'Mucha inclinación del tronco', `El tronco se inclina hasta ${Math.round(Math.max(...reps.map(r => r.lean)))}° respecto a la vertical.`, 'Pecho orgulloso y mirada al frente. Suele indicar falta de movilidad de tobillo: trabaja la sentadilla profunda sostenida.', idsL));
    const idsH = flagReps(reps, r => r.heel > 0.1, 'talón');
    if (idsH.length) issues.push(issue('warn', 'Se levantan los talones', `En ${idsH.length} repeticiones el talón se despega.`, 'Reparte el peso en todo el pie, sobre todo talón y medio pie.', idsH));
  }
  if (d.view === 'front') {
    const ids = flagReps(reps, r => r.valgus != null && r.valgus < 0.8, 'rodillas dentro');
    if (ids.length) issues.push(issue('bad', 'Rodillas hacia dentro (valgo)', `Abajo, las rodillas se acercan más que los tobillos en ${ids.length} repeticiones.`, 'Empuja las rodillas hacia fuera, en la dirección de las puntas de los pies.', ids));
    else issues.push(issue('good', 'Rodillas bien alineadas', 'Las rodillas siguen la línea de los pies.', 'Para medir profundidad e inclinación del tronco, graba también de lado.'));
  }
  if (!o.jump) {
    const fast = reps.filter(r => r.down < 0.8).length;
    if (fast > reps.length / 2) issues.push(issue('warn', 'Bajada demasiado rápida', `Bajada media de ${avg(reps.map(r => r.down)).toFixed(1)} s.`, 'Baja en unos 2 segundos con control; sube con intención.'));
  }
  const fd = fatigue(reps, 'minV', true);
  if (fd != null && fd > 15) issues.push(issue('warn', 'Pierdes profundidad al cansarte', `Las últimas repeticiones son ${Math.round(fd)}° menos profundas.`, 'Mejor menos repeticiones y todas completas.'));
  return result(d, { reps, issues, chart: { label: `Ángulo de rodilla${o.unilateral ? ' (pierna de trabajo)' : ''}`, unit: '°', series, ref: depthTarget } });
};

// Dominadas, chin-ups y negativas
A.pullup = (d, o = {}) => {
  const el = f => { const a = angle(d.J(f, 'sh', 'L'), d.J(f, 'el', 'L'), d.J(f, 'wr', 'L')), b = angle(d.J(f, 'sh', 'R'), d.J(f, 'el', 'R'), d.J(f, 'wr', 'R')); return a != null && b != null ? (a + b) / 2 : a ?? b; };
  const series = smooth(d.frames.map(f => ({ t: f.t, v: f.lm ? el(f) : null })));
  const reps = detectReps(series, 40);
  if (!reps.length) return noReps(d, 'tirón');
  const issues = [];
  reps.forEach(r => {
    const ft = atT(d, r.bottomT);
    const mouthY = (d.pt(ft, 9).y + d.pt(ft, 10).y) / 2;
    const wristY = (d.pt(ft, 15).y + d.pt(ft, 16).y) / 2;
    const fore = dist(d.pt(ft, 13), d.pt(ft, 15));
    r.chin = (wristY - mouthY) / fore; // >0: boca por encima de las manos
    const torso = dist(d.J(ft, 'sh'), d.J(ft, 'hip'));
    const swing = inRep(d, r, f => (d.J(f, 'an').x - d.J(f, 'sh').x) / torso);
    r.swing = swing.length ? Math.max(...swing) - Math.min(...swing) : 0;
    const kn = inRep(d, r, f => angle(d.J(f, 'hip'), d.J(f, 'kn'), d.J(f, 'an')));
    r.kick = kn.length ? Math.max(...kn) - Math.min(...kn) : 0;
    if (d.view === 'front') {
      const fm = atT(d, (r.t0 + r.bottomT) / 2);
      const l = angle(d.pt(fm, 11), d.pt(fm, 13), d.pt(fm, 15)), rr = angle(d.pt(fm, 12), d.pt(fm, 14), d.pt(fm, 16));
      r.asym = l != null && rr != null ? Math.abs(l - rr) : 0;
    }
  });
  let ids = flagReps(reps, r => r.chin < -0.05, 'barbilla');
  if (ids.length) issues.push(issue(ids.length > reps.length / 2 ? 'bad' : 'warn', 'La barbilla no supera la barra', `En ${ids.length} de ${reps.length} repeticiones la boca queda por debajo de las manos.`, 'Termina con la barbilla claramente por encima de la barra. Si no llegas, haz negativas o baja un nivel.', ids));
  ids = flagReps(reps, r => r.lock < 150, 'sin extensión');
  if (ids.length) issues.push(issue('warn', 'No estiras los brazos abajo', `En ${ids.length} repeticiones no llegas a colgarte con los brazos estirados.`, 'Cada repetición empieza y acaba con brazos estirados (hombros activos, no colgando pasivo).', ids));
  ids = flagReps(reps, r => r.swing > 0.45 || r.kick > 50, 'balanceo');
  if (ids.length) issues.push(issue('warn', 'Balanceo o patadas (kipping)', `Movimiento de piernas/cadera para ayudarte en ${ids.length} repeticiones.`, 'Piernas juntas y abdomen activo (ligero hollow). La fuerza debe venir de la espalda.', ids));
  ids = flagReps(reps, r => (r.asym || 0) > 20, 'asimetría');
  if (ids.length) issues.push(issue('warn', 'Tiras más con un brazo', 'Los codos no se flexionan igual a la vez.', 'Piensa en llevar los dos codos hacia los bolsillos a la vez. Grábate otra vez de frente para comprobarlo.', ids));
  if (o.negative) {
    ids = flagReps(reps, r => r.up < 3, 'bajada rápida');
    issues.push(ids.length
      ? issue(ids.length > reps.length / 2 ? 'bad' : 'warn', 'Bajada demasiado rápida', `Bajada media de ${avg(reps.map(r => r.up)).toFixed(1)} s (objetivo: 5 s).`, 'Cuenta en voz alta 5 segundos. Si no aguantas, la bajada es lo que te hace fuerte: no la regales.', ids)
      : issue('good', 'Buenas negativas', `Bajada media de ${avg(reps.map(r => r.up)).toFixed(1)} s.`, 'Cuando aguantes 5 s × 5 repeticiones, intenta tu primera dominada.'));
  } else if (reps.filter(r => r.up < 0.8).length > reps.length / 2) {
    issues.push(issue('warn', 'Te dejas caer', `Bajada media de ${avg(reps.map(r => r.up)).toFixed(1)} s.`, 'Baja controlando en 1,5-2 s: la fase de bajada también construye fuerza.'));
  }
  const fd = fatigue(reps, 'minV', true);
  if (fd != null && fd > 15) issues.push(issue('warn', 'Las últimas repeticiones son más cortas', `Subes ${Math.round(fd)}° menos al final de la serie.`, 'Para la serie cuando la barbilla ya no supere la barra.'));
  return result(d, { reps, issues, chart: { label: 'Ángulo del codo (media)', unit: '°', series } });
};

// Remo australiano / bajo mesa
A.row = d => {
  const series = smooth(d.frames.map(f => ({ t: f.t, v: f.lm ? angle(d.J(f, 'sh'), d.J(f, 'el'), d.J(f, 'wr')) : null })));
  const reps = detectReps(series, 30);
  if (!reps.length) return noReps(d, 'tirón');
  const issues = [];
  reps.forEach(r => {
    r.sag = Math.max(...inRep(d, r, f => lineDev(d.J(f, 'sh'), d.J(f, 'an'), d.J(f, 'hip'))), -1);
  });
  let ids = flagReps(reps, r => r.minV > 95, 'recorrido');
  if (ids.length) issues.push(issue(ids.length > reps.length / 2 ? 'bad' : 'warn', 'No llevas el pecho al apoyo', `El codo no se flexiona lo suficiente en ${ids.length} repeticiones (tu mejor: ${Math.round(Math.min(...reps.map(r => r.minV)))}°).`, 'Tira hasta que el pecho toque la barra o el borde, juntando los omóplatos.', ids));
  ids = flagReps(reps, r => r.sag > 0.06, 'cadera');
  if (ids.length) issues.push(issue('bad', 'Cadera caída', `La cadera se descuelga en ${ids.length} repeticiones.`, 'Cuerpo rígido de talones a cabeza: aprieta glúteos. Si no puedes, dobla las rodillas.', ids));
  ids = flagReps(reps, r => r.lock < 150, 'extensión');
  if (ids.length) issues.push(issue('warn', 'No estiras los brazos abajo', 'Las repeticiones no empiezan desde brazos estirados.', 'Baja del todo en cada repetición.', ids));
  return result(d, { reps, issues, chart: { label: 'Ángulo del codo', unit: '°', series, ref: 95 } });
};

// Fondos (paralelas, banco, barra) y flexiones en pino
A.press = (d, o = {}) => {
  const series = smooth(d.frames.map(f => ({ t: f.t, v: f.lm ? angle(d.J(f, 'sh'), d.J(f, 'el'), d.J(f, 'wr')) : null })));
  const reps = detectReps(series, 30);
  if (!reps.length) return noReps(d, 'flexión de codos');
  const issues = [];
  const target = o.depth || 95;
  reps.forEach(r => {
    const fb = atT(d, r.bottomT);
    const ua = dist(d.J(fb, 'sh'), d.J(fb, 'el'));
    r.shDrop = (d.J(fb, 'sh').y - d.J(fb, 'el').y) / ua; // >0 hombro por debajo del codo
  });
  let ids = flagReps(reps, r => r.minV > target + 10, 'rango');
  if (ids.length) issues.push(issue(ids.length > reps.length / 2 ? 'bad' : 'warn', 'Rango incompleto', `El codo no baja de ${target + 10}° en ${ids.length} repeticiones (tu mejor: ${Math.round(Math.min(...reps.map(r => r.minV)))}°).`, o.hspu ? 'Baja hasta que la cabeza toque el cojín.' : 'Baja hasta que el codo forme unos 90°.', ids));
  if (o.dips) {
    ids = flagReps(reps, r => r.shDrop > 0.3, 'demasiado profundo');
    if (ids.length) issues.push(issue('warn', 'Bajas demasiado', 'El hombro cae claramente por debajo del codo: mucho estrés en la parte delantera del hombro.', 'Para cuando el codo esté a 90° o el hombro a la altura del codo.', ids));
  }
  ids = flagReps(reps, r => r.lock < 150, 'bloqueo');
  if (ids.length) issues.push(issue('warn', 'No bloqueas arriba', `En ${ids.length} repeticiones no estiras los brazos del todo.`, 'Termina cada repetición con los codos estirados y los hombros abajo.', ids));
  if (reps.filter(r => r.down < 0.7).length > reps.length / 2) issues.push(issue('warn', 'Bajada demasiado rápida', `Bajada media de ${avg(reps.map(r => r.down)).toFixed(1)} s.`, 'Controla la bajada en 2 s.'));
  const fd = fatigue(reps, 'minV');
  if (fd != null && fd > 15) issues.push(issue('warn', 'Pierdes rango al cansarte', `Las últimas repeticiones son ${Math.round(fd)}° más cortas.`, 'Corta la serie antes de que se acorte el recorrido.'));
  return result(d, { reps, issues, chart: { label: 'Ángulo del codo', unit: '°', series, ref: target } });
};

// Elevaciones de piernas/rodillas colgado
A.legraise = (d, o = {}) => {
  const series = smooth(d.frames.map(f => ({ t: f.t, v: f.lm ? angle(d.J(f, 'sh'), d.J(f, 'hip'), d.J(f, 'kn')) : null })));
  const reps = detectReps(series, 35);
  if (!reps.length) return noReps(d, 'elevación de piernas');
  const issues = [];
  reps.forEach(r => {
    const torso = dist(d.J(atT(d, r.t0), 'sh'), d.J(atT(d, r.t0), 'hip'));
    const sw = inRep(d, r, f => (d.J(f, 'hip').x - d.J(f, 'sh').x) / torso);
    r.swing = sw.length ? Math.max(...sw) - Math.min(...sw) : 0;
    r.knee = angle(d.J(atT(d, r.bottomT), 'hip'), d.J(atT(d, r.bottomT), 'kn'), d.J(atT(d, r.bottomT), 'an'));
  });
  const target = o.straight ? 95 : 80;
  let ids = flagReps(reps, r => r.minV > target, 'altura');
  if (ids.length) issues.push(issue('warn', 'No subes lo suficiente', `La cadera no se flexiona más allá de ${target}° en ${ids.length} repeticiones.`, o.straight ? 'Sube las piernas al menos hasta la horizontal.' : 'Lleva las rodillas al pecho e inclina la pelvis al final.', ids));
  ids = flagReps(reps, r => r.swing > 0.35, 'balanceo');
  if (ids.length) issues.push(issue('warn', 'Balanceo', 'Usas impulso del cuerpo para subir las piernas.', 'Para el balanceo entre repeticiones y baja en 2 s.', ids));
  if (o.straight) {
    ids = flagReps(reps, r => r.knee != null && r.knee < 150, 'rodillas');
    if (ids.length) issues.push(issue('warn', 'Doblas las rodillas', 'Las piernas no se mantienen estiradas arriba.', 'Aprieta cuádriceps. Si no puedes, sigue con elevaciones de rodillas un tiempo.', ids));
  }
  return result(d, { reps, issues, chart: { label: 'Ángulo de cadera', unit: '°', series, ref: target } });
};

// ---------- Isométricos ----------

function holdStats(d, okFn) {
  const fr = d.frames.filter(f => f.lm);
  const ok = fr.map(okFn).filter(v => v != null);
  const good = ok.filter(Boolean).length;
  const dur = fr.length / FPS;
  return { duration: Math.round(dur), goodPct: ok.length ? Math.round((good / ok.length) * 100) : 0, goodSecs: Math.round(good / FPS) };
}

A.plank = d => {
  const series = d.frames.map(f => ({ t: f.t, v: f.lm ? lineDev(d.J(f, 'sh'), d.J(f, 'an'), d.J(f, 'hip')) * 100 : null }));
  const vals = series.filter(p => p.v != null).map(p => p.v);
  if (vals.length < 10) return noReps(d, 'plancha');
  const issues = [];
  const sag = pct(vals, 0.8), pike = pct(vals, 0.2);
  if (sag > 6) issues.push(issue('bad', 'Cadera hundida', `Durante buena parte de la plancha la cadera cae (${sag.toFixed(0)}% por debajo de la línea).`, 'Aprieta glúteos y mete el ombligo. Mejor 20 s perfectos que 60 s colgando de la lumbar.'));
  else if (sag > 3.5) issues.push(issue('warn', 'Cadera ligeramente baja', 'Pequeña caída de cadera.', 'Activa glúteos durante todo el tiempo.'));
  if (pike < -8) issues.push(issue('warn', 'Cadera demasiado alta', 'Subes la cadera para descansar.', 'Cuerpo recto de cabeza a talones.'));
  const first = avg(vals.slice(0, Math.floor(vals.length / 3))), last = avg(vals.slice(-Math.floor(vals.length / 3)));
  if (last - first > 3) issues.push(issue('warn', 'La cadera cae con la fatiga', 'Al final de la plancha la cadera baja respecto al principio.', 'Termina la serie cuando empiece a caer.'));
  const hold = holdStats(d, f => { const v = lineDev(d.J(f, 'sh'), d.J(f, 'an'), d.J(f, 'hip')); return v == null ? null : v < 0.05 && v > -0.08; });
  return result(d, { issues, chart: { label: 'Cadera respecto a la línea (+ = hundida)', unit: '%', series, ref: 5 }, hold });
};

A.handstand = d => {
  const series = d.frames.map(f => {
    if (!f.lm) return { t: f.t, v: null };
    return { t: f.t, v: Math.abs(lineDev(d.J(f, 'wr'), d.J(f, 'an'), d.J(f, 'hip')) * 100) };
  });
  const fr = d.frames.filter(f => f.lm && d.J(f, 'an').y < d.J(f, 'wr').y);
  if (fr.length < 10) return noReps(d, 'pino (no te veo invertido)');
  const issues = [];
  const banana = pct(fr.map(f => Math.abs(lineDev(d.J(f, 'wr'), d.J(f, 'an'), d.J(f, 'hip')))), 0.5) * 100;
  const shoulder = pct(fr.map(f => angle(d.J(f, 'hip'), d.J(f, 'sh'), d.J(f, 'wr'))), 0.5);
  const tilt = pct(fr.map(f => fromVertical(d.J(f, 'wr'), d.J(f, 'an'))), 0.5);
  if (banana > 8) issues.push(issue('bad', 'Espalda en plátano', `La cadera se sale ${banana.toFixed(0)}% de la línea muñeca-tobillo.`, 'Aprieta glúteos, mete costillas y empuja el suelo. Practica de cara a la pared.'));
  else if (banana > 4.5) issues.push(issue('warn', 'Línea mejorable', 'Ligero arco en la espalda o cadera fuera de línea.', 'Glúteos y abdomen apretados; piensa en hacerte largo.'));
  if (shoulder < 160) issues.push(issue('warn', 'Hombros cerrados', `El ángulo de hombro es de ${Math.round(shoulder)}° (ideal ~180°).`, 'Empuja el suelo llevando los hombros hacia las orejas. Trabaja la movilidad con dislocaciones y puente.'));
  if (tilt > 15) issues.push(issue('warn', 'Cuerpo inclinado', `El cuerpo está ${Math.round(tilt)}° fuera de la vertical.`, 'Acerca las manos a la pared o reparte el peso hacia los dedos.'));
  const hold = holdStats(d, f => (d.J(f, 'an').y < d.J(f, 'wr').y ? Math.abs(lineDev(d.J(f, 'wr'), d.J(f, 'an'), d.J(f, 'hip'))) < 0.06 : null));
  return result(d, { issues, chart: { label: 'Desviación de la línea', unit: '%', series, ref: 6 }, hold });
};

A.lsit = (d, o = {}) => {
  const series = d.frames.map(f => ({ t: f.t, v: f.lm ? angle(d.J(f, 'sh'), d.J(f, 'hip'), d.J(f, 'kn')) : null }));
  const fr = d.frames.filter(f => f.lm);
  if (fr.length < 10) return noReps(d, 'L-sit');
  const issues = [];
  const hip = pct(fr.map(f => angle(d.J(f, 'sh'), d.J(f, 'hip'), d.J(f, 'kn'))), 0.5);
  const elbow = pct(fr.map(f => angle(d.J(f, 'sh'), d.J(f, 'el'), d.J(f, 'wr'))), 0.3);
  if (elbow < 155) issues.push(issue('bad', 'Brazos doblados', `Los codos se flexionan (${Math.round(elbow)}°).`, 'Bloquea los codos y empuja el apoyo hacia abajo.'));
  if (o.full) {
    const knee = pct(fr.map(f => angle(d.J(f, 'hip'), d.J(f, 'kn'), d.J(f, 'an'))), 0.5);
    const legDrop = pct(fr.map(f => (d.J(f, 'an').y - d.J(f, 'hip').y) / dist(d.J(f, 'hip'), d.J(f, 'an'))), 0.5);
    if (knee < 160) issues.push(issue('warn', 'Rodillas dobladas', `Rodilla a ${Math.round(knee)}°.`, 'Aprieta cuádriceps y estira puntas. Si no puedes, vuelve al tuck L-sit o a una pierna estirada.'));
    if (legDrop > 0.25) issues.push(issue('warn', 'Las piernas caen', 'Los pies quedan claramente por debajo de la cadera.', 'Mantén las piernas paralelas al suelo; trabaja la compresión (elevaciones sentado).'));
  } else if (hip > 100) {
    issues.push(issue('warn', 'Rodillas bajas', 'Las rodillas no están recogidas hacia el pecho.', 'Sube las rodillas al pecho y redondea un poco la espalda.'));
  }
  const hold = holdStats(d, f => { const e = angle(d.J(f, 'sh'), d.J(f, 'el'), d.J(f, 'wr')); return e == null ? null : e > 155 && d.J(f, 'hip').y < d.J(f, 'wr').y + dist(d.J(f, 'sh'), d.J(f, 'el')) * 0.5; });
  return result(d, { issues, chart: { label: 'Ángulo de cadera', unit: '°', series, ref: 90 }, hold });
};

// ---------- Catálogo: ejercicio → analizador ----------

const SIDE = 'De lado, cámara a la altura de la cadera, a 2-3 m, con todo el cuerpo en el plano.';
const FRONT = 'De frente o de espaldas, cuerpo entero visible incluidas manos y barra.';
export const ANALYSIS = {
  push0: ['pushup', { depth: 110 }, SIDE], push1: ['pushup', {}, SIDE], push2: ['pushup', { anchor: 'kn' }, SIDE],
  push3: ['pushup', {}, SIDE], push4: ['pushup', {}, SIDE], push5: ['pushup', {}, SIDE], push6: ['pushup', { depth: 110 }, SIDE],
  push7: ['pushup', {}, SIDE], push8: ['pushup', { depth: 110 }, SIDE],
  pull0b: ['row', {}, SIDE], pull1b: ['row', {}, SIDE], pull2: ['row', {}, SIDE], pull3b: ['row', {}, SIDE], pull4b: ['row', {}, SIDE],
  pull3: ['pullup', { negative: true }, FRONT], pull4: ['pullup', {}, FRONT], pull5: ['pullup', {}, FRONT], pull6: ['pullup', {}, FRONT], pull7: ['pullup', {}, FRONT],
  legs0: ['squat', { box: true }, SIDE], legs1: ['squat', {}, SIDE], legs2: ['squat', { unilateral: true }, SIDE], legs3: ['squat', { unilateral: true }, SIDE],
  legs4: ['squat', { jump: true }, SIDE], legs5: ['squat', { unilateral: true }, SIDE], legs6: ['squat', { unilateral: true }, SIDE], legs7: ['squat', { unilateral: true }, SIDE],
  core0: ['plank', {}, SIDE], core4: ['legraise', {}, SIDE], core6: ['legraise', { straight: true }, SIDE], core4b: ['legraise', {}, SIDE], core6b: ['legraise', { straight: true }, SIDE],
  core5: ['lsit', {}, SIDE], core5b: ['lsit', {}, SIDE], core7: ['lsit', { full: true }, SIDE], core7b: ['lsit', { full: true }, SIDE],
  dips0: ['press', { dips: true }, SIDE], dips1: ['press', { dips: true }, SIDE], dips2b: ['press', { dips: true }, SIDE], dips3: ['press', { dips: true }, SIDE],
  dips3b: ['press', { dips: true }, SIDE], dips4: ['press', { dips: true }, SIDE], dips4b: ['press', { dips: true }, SIDE], dips5: ['press', { dips: true }, SIDE], dips6: ['press', { dips: true }, SIDE],
  hs0: ['pushup', { pike: true, depth: 100 }, SIDE], hs3: ['pushup', { pike: true, depth: 100 }, SIDE],
  hs1: ['handstand', {}, SIDE], hs2: ['handstand', {}, SIDE], hs4: ['handstand', {}, SIDE], hs6: ['handstand', {}, SIDE],
  hs5: ['press', { hspu: true, depth: 90 }, SIDE], hs7: ['press', { hspu: true, depth: 90 }, SIDE],
};

export function analyze(data, exId) {
  const [key, opts] = ANALYSIS[exId];
  const d = prep(data);
  const notes = [];
  if (d.detected < 0.5) {
    return { ...result(d, { issues: [issue('bad', 'No te detecto bien', `Solo te veo en el ${Math.round(d.detected * 100)}% del vídeo.`, 'Graba con buena luz, ropa que contraste con el fondo y el cuerpo entero dentro del plano.')] }), score: 0, failed: true };
  }
  if (d.sideVis < 0.55) notes.push('Visibilidad baja de algunas articulaciones: los resultados pueden ser menos precisos.');
  const wantsSide = ANALYSIS[exId][2] === SIDE;
  if (wantsSide && d.view === 'front') notes.push('Parece que has grabado de frente. Para este ejercicio mido mejor de lado.');
  if (data.truncated) notes.push(`Solo he analizado los primeros ${MAX_SECS} s.`);
  const res = A[key](d, opts);
  res.notes = [...notes, ...(res.notes || [])];
  return res;
}

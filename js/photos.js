// Seguimiento visual: poses guiadas, siluetas y cuándo toca hacerse fotos.
// Lógica pura (sin DOM): las fotos en sí viven en IndexedDB (js/photo-db.js).

export const PHOTO_EVERY_DEFAULT = 28; // días entre seguimientos que sugiere el coach
export const PHOTO_EVERY_OPTIONS = [[14, '2 semanas'], [28, '4 semanas'], [56, '8 semanas']];

// Siluetas en un lienzo de 200 × 400. Cada forma: elipse {e: [cx, cy, rx, ry]}, miembro {l: [x1, y1, x2, y2, grosor]} o trazado {p}.
const limbs = arr => arr.map(l => ({ l }));
const mirror = arr => arr.flatMap(s => {
  if (s.l) { const [x1, y1, x2, y2, w] = s.l; return [s, { l: [200 - x1, y1, 200 - x2, y2, w] }]; }
  if (s.e) { const [cx, cy, rx, ry] = s.e; return cx === 100 ? [s] : [s, { e: [200 - cx, cy, rx, ry] }]; }
  return [s];
});

const HEAD = [{ e: [100, 42, 21, 26] }, { l: [100, 60, 100, 84, 20] }];
const TORSO = [
  { p: 'M56,88 Q100,74 144,88 L141,128 Q134,172 136,206 L64,206 Q66,172 59,128 Z' },
  { p: 'M64,200 L136,200 Q142,226 141,250 L59,250 Q58,226 64,200 Z' },
];
const LEGS = mirror([...limbs([[81, 240, 78, 318, 34], [78, 318, 77, 380, 24]]), { e: [74, 388, 15, 8] }]);

export const SILHOUETTES = {
  // De frente, brazos ligeramente separados (posición en A)
  front: [...HEAD, ...TORSO, ...mirror([...limbs([[62, 94, 46, 168, 22], [46, 168, 38, 236, 18]]), { e: [36, 250, 10, 13] }]), ...LEGS],
  // Doble bíceps
  flex: [...HEAD, ...TORSO, ...mirror([...limbs([[60, 94, 20, 104, 24], [20, 104, 26, 44, 20]]), { e: [28, 32, 12, 12] }]), ...LEGS],
  // De perfil, mirando a la izquierda, brazo pegado al cuerpo
  side: [
    { e: [96, 42, 20, 26] }, { e: [78, 48, 6, 8] }, { l: [100, 60, 102, 84, 18] },
    { p: 'M80,88 Q104,78 124,92 L122,136 Q118,176 124,206 L78,206 Q82,176 76,134 Z' },
    { p: 'M78,200 L124,200 Q132,228 126,250 L76,250 Q72,226 78,200 Z' },
    ...limbs([[104, 96, 106, 168, 22], [106, 168, 102, 236, 18]]), { e: [101, 250, 10, 13] },
    ...limbs([[100, 240, 98, 318, 38], [98, 318, 100, 380, 26]]), { e: [92, 388, 20, 8] },
  ],
};

// Zona de la silueta que llena el visor: [x, y, ancho, alto]
const FULL = [0, 0, 200, 400];

export const POSES = {
  front: {
    name: 'Frente', icon: '🧍', sil: 'front', crop: FULL, timer: 10,
    steps: ['Apoya el móvil a la altura del pecho, a unos 2–3 metros.', 'Mira a la cámara, pies a la anchura de las caderas.', 'Brazos relajados y algo separados del cuerpo. Sin hinchar ni meter tripa.'],
  },
  side: {
    name: 'Perfil', icon: '🚶', sil: 'side', crop: FULL, timer: 10,
    steps: ['Gírate 90°: hombro hacia la cámara, mirando a la izquierda.', 'Brazos colgando a lo largo del cuerpo, postura natural.', 'Mira al frente, no a la cámara.'],
  },
  back: {
    name: 'Espalda', icon: '🔙', sil: 'front', crop: FULL, timer: 10,
    steps: ['De espaldas a la cámara, a la misma distancia que en la de frente.', 'Pies a la anchura de las caderas, brazos algo separados.', 'Cabeza recta, hombros relajados.'],
  },
  arms: {
    name: 'Brazos', icon: '💪', sil: 'flex', crop: [0, 10, 200, 150], timer: 5, part: true,
    steps: ['Encuadra de la cintura hacia arriba.', 'Sube los brazos en doble bíceps: codos a la altura de los hombros.', 'Aprieta fuerte mientras salta la foto.'],
  },
  chest: {
    name: 'Pecho y hombros', icon: '🛡️', sil: 'front', crop: [30, 15, 140, 150], timer: 5, part: true,
    steps: ['Encuadra de la cintura a la cabeza.', 'Hombros abajo y atrás, brazos relajados a los lados.', 'Respira normal, sin sacar pecho.'],
  },
  abs: {
    name: 'Abdomen', icon: '🔲', sil: 'front', crop: [45, 80, 110, 175], timer: 5, part: true,
    steps: ['Encuadra del pecho a la cadera.', 'Luz desde arriba o de frente, nunca desde abajo.', 'Abdomen relajado, sin meter tripa: así se compara de verdad.'],
  },
  lat: {
    name: 'Espalda (dorsales)', icon: '🦅', sil: 'flex', crop: [0, 10, 200, 240], timer: 10, part: true,
    steps: ['De espaldas a la cámara, encuadre de la cadera a la cabeza.', 'Doble bíceps de espaldas: abre los dorsales.', 'Junta un poco los omóplatos al apretar.'],
  },
  legs: {
    name: 'Piernas', icon: '🦵', sil: 'front', crop: [40, 195, 120, 205], timer: 10, part: true,
    steps: ['Encuadra de la cintura a los pies.', 'Pies a la anchura de las caderas, puntas un poco hacia fuera.', 'Tensa los cuádriceps cuando salte la foto.'],
  },
};

export const FULL_POSES = ['front', 'side', 'back'];
export const PART_POSES = Object.keys(POSES).filter(k => POSES[k].part);

export const TIPS = [
  ['💡', 'Misma luz siempre: mejor luz natural de frente o la misma lámpara.'],
  ['📍', 'Mismo sitio, misma distancia y el móvil a la misma altura (apóyalo, no lo sujetes).'],
  ['🕗', 'Mejor por la mañana, en ayunas y antes de entrenar: así se comparan de verdad.'],
  ['🩳', 'Misma ropa (o ropa ajustada) para ver los cambios del cuerpo, no los de la ropa.'],
  ['🔒', 'Las fotos se guardan solo en este móvil. Nunca se suben a ningún sitio.'],
];

const svgShape = s => s.e ? `<ellipse cx="${s.e[0]}" cy="${s.e[1]}" rx="${s.e[2]}" ry="${s.e[3]}"/>`
  : s.l ? `<line x1="${s.l[0]}" y1="${s.l[1]}" x2="${s.l[2]}" y2="${s.l[3]}" stroke-width="${s.l[4]}"/>`
  : `<path d="${s.p}"/>`;

// Recorte de la silueta ajustado a la proporción del visor (ancho/alto)
export function fitCrop([x, y, w, h], frame) {
  if (w / h > frame) { const nh = w / frame; return [x, y - (nh - h) / 2, w, nh]; }
  const nw = h * frame;
  return [x - (nw - w) / 2, y, nw, h];
}

let seq = 0;
// SVG de la silueta de una pose: relleno tenue + contorno naranja
export function silhouetteSVG(poseId, { frame = 3 / 4, cls = 'sil' } = {}) {
  const pose = POSES[poseId];
  if (!pose) return '';
  const vb = fitCrop(pose.crop, frame).map(n => n.toFixed(1)).join(' ');
  const id = `silf${++seq}`;
  const shapes = SILHOUETTES[pose.sil].map(svgShape).join('');
  return `<svg class="${cls}" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <defs><filter id="${id}" x="-10%" y="-10%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="2.2" result="d"/><feComposite in="d" in2="SourceAlpha" operator="out" result="o"/><feFlood flood-color="#ff7a1a"/><feComposite in2="o" operator="in"/></filter></defs>
    <g fill="#fff" stroke="#fff" stroke-linecap="round" opacity=".14">${shapes}</g>
    <g fill="#fff" stroke="#fff" stroke-linecap="round" filter="url(#${id})">${shapes}</g>
  </svg>`;
}

const DAY = 864e5;
const daysSince = (iso, now) => Math.floor((now - Date.parse(iso)) / DAY);

// ¿Toca hacerse fotos? El coach pide las de inicio y luego cada `photoEvery` días.
export function photoDue(state, now = Date.now()) {
  const every = state.settings?.photoEvery || PHOTO_EVERY_DEFAULT;
  const list = state.photos || [];
  const last = list[list.length - 1];
  const snoozed = !!state.settings?.photoSnooze && Date.parse(state.settings.photoSnooze) > now;
  if (!last) {
    // Fotos de inicio: en cuanto haya un entreno hecho o pasados 2 días desde que empezó
    const started = state.profile?.createdAt ? daysSince(state.profile.createdAt, now) : 0;
    const trained = (state.workouts || []).some(w => w.kind === 'training');
    return { due: !snoozed && (trained || started >= 2), first: true, every, since: null, days: 0, snoozed };
  }
  const since = daysSince(last.date, now);
  return { due: !snoozed && since >= every, first: false, every, since, days: every - since, last, snoozed };
}

// Para comparar: la sesión más antigua y la más reciente que tengan esa pose
export function comparablePair(state, poseId) {
  const withPose = (state.photos || []).filter(s => s.shots.some(x => x.pose === poseId));
  if (withPose.length < 2) return null;
  return [withPose[0], withPose[withPose.length - 1]];
}

// Poses que se pueden comparar (aparecen en 2 o más sesiones)
export const comparablePoses = state => Object.keys(POSES).filter(p => comparablePair(state, p));

export const shotOf = (session, poseId) => session?.shots.find(x => x.pose === poseId) || null;

// Última foto de una pose (para usarla de guía fantasma y repetir el encuadre)
export function lastShot(state, poseId) {
  const list = state.photos || [];
  for (let i = list.length - 1; i >= 0; i--) { const s = shotOf(list[i], poseId); if (s) return s; }
  return null;
}

// Peso registrado más cercano a la fecha (±3 días)
export function weightNear(state, iso) {
  const t = Date.parse(iso);
  let best = null;
  for (const b of state.body || []) {
    const d = Math.abs(Date.parse(b.date) - t);
    if (d <= 3 * DAY && (!best || d < best.d)) best = { d, w: b.weight };
  }
  return best ? best.w : null;
}

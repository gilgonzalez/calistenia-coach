// Persistencia local. Todo vive en este dispositivo.
import { defaults as defaultChallenges, burpees, MAX_CHALLENGES } from './challenges.js';

const KEY = 'calistenia-coach-v1';

export const defaultState = () => ({
  version: 1,
  profile: null,
  levels: { push: 0, pull: 0, legs: 0, core: 0, dips: 0, handstand: 0 },
  progress: {},   // sesiones consecutivas cumpliendo el checkpoint por track
  struggle: {},   // sesiones muy por debajo del objetivo por track
  levelUps: 0,
  workouts: [],
  tests: [],
  body: [],
  analyses: [],
  sleep: [],      // noches: horas, puntuación y fases de su reloj (js/sleep.js)
  activities: [], // otros deportes contados en el chat (js/activities.js)
  challenges: defaultChallenges(), // retos diarios (js/challenges.js)
  photos: [],     // seguimiento visual: { id, date, mode, shots: [{ pose, key }], weight }; las imágenes en IndexedDB
  xp: 0,
  achievements: {},
  active: null,
  lastTemplate: null,
  program: null,  // programa por etapas (js/program.js)
  journal: { notes: [], media: [] }, // diario (js/journal.js); las fotos y vídeos, en IndexedDB
  routines: { week: {}, dates: {} }, // rutinas acordadas en el chat (js/routines.js)
  settings: { reminders: false, reminderHour: 19, voice: true },
});

// Voz v2: los ajustes antiguos (tono forzado a grave, voces robóticas) se reinician una vez
function migrate(s) {
  if ((s.settings.voiceV || 1) < 3) {
    // v3: cada mascota tiene su voz; solo queda la velocidad (voiceSpeed) a gusto del usuario
    delete s.settings.voicePitch; delete s.settings.voiceRate; delete s.settings.voiceName;
    s.settings.voiceV = 3;
  }
  // El reto de burpees se añade una sola vez a quien ya tenía otros; si luego lo borra, no vuelve
  if (!s.settings.burpees) {
    s.settings.burpees = true;
    const l = s.challenges;
    if (l?.length && l.length < MAX_CHALLENGES && !l.some(c => /burpee/i.test(c.name))) l.push(burpees());
  }
  return s;
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const d = defaultState();
      const s = JSON.parse(raw);
      return migrate({ ...d, ...s, levels: { ...d.levels, ...s.levels }, settings: { ...d.settings, ...s.settings } });
    }
  } catch (e) { console.error(e); }
  return migrate(defaultState()); // estado nuevo: ya nace en voz v2
}

export function save(state) {
  localStorage.setItem(KEY, JSON.stringify(state));
  syncMeta(state);
}

// El service worker no puede leer localStorage: le dejamos un resumen en Cache Storage
async function syncMeta(state) {
  if (!('caches' in window)) return;
  try {
    const training = state.workouts.filter(w => w.kind === 'training');
    const meta = {
      name: state.profile?.name || '',
      tone: state.profile?.tone || 'duro',
      trainingDays: state.profile?.trainingDays || [],
      planDates: Object.fromEntries(Object.entries(state.routines?.dates || {}).map(([k, r]) => [k, !r.rest])),
      lastWorkout: training.length ? training[training.length - 1].date : null,
      lastActivity: state.activities?.length ? state.activities[state.activities.length - 1].date : null,
      reminders: state.settings.reminders,
      reminderHour: state.settings.reminderHour,
    };
    const c = await caches.open('cc-meta');
    await c.put(new URL('__meta.json', location.href).href, new Response(JSON.stringify(meta), { headers: { 'Content-Type': 'application/json' } }));
  } catch { /* sin caché disponible */ }
}

export function exportData(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `calistenia-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function parseImport(text) {
  const s = JSON.parse(text);
  if (!s || typeof s !== 'object' || !Array.isArray(s.workouts) || !s.levels) throw new Error('Archivo no válido');
  const d = defaultState();
  return migrate({ ...d, ...s, levels: { ...d.levels, ...s.levels }, settings: { ...d.settings, ...s.settings } });
}

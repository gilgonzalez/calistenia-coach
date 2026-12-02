// Capa de "entrenador personal": objetivo, revisión semanal, disposición diaria, consejos y voz.
import { TRACKS, GOALS, TIPS } from './data.js';
import { training, dayKey, daysBetween, exerciseFor, weekStreak } from './coach.js';

const weekStart = d => { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return dayKey(x); };

// Disposición 0-100 a partir del check-in
export function readiness(ck) {
  const maxSore = Math.max(0, ...Object.values(ck.soreness || {}));
  const base = ((ck.energy + ck.sleep + ck.motivation) / 15) * 70;
  const sore = ((3 - maxSore) / 3) * 20;
  const pain = ck.pain?.length ? 0 : 10;
  const score = Math.round(base + sore + pain);
  const label = score >= 80 ? 'Óptima' : score >= 60 ? 'Buena' : score >= 40 ? 'Justa' : 'Baja';
  return { score, label };
}

// Progreso hacia el objetivo y fecha estimada
export function goalInfo(state) {
  const goal = GOALS.find(g => g.id === state.profile?.goal);
  if (!goal || !goal.track) return goal ? { goal, general: true } : null;
  const cur = state.levels[goal.track];
  const remaining = Math.max(0, goal.level - cur);
  const log = (state.levelLog || []).filter(l => l.track === goal.track);
  let pace = 2.5; // semanas por nivel por defecto
  if (log.length >= 2) {
    const weeks = daysBetween(dayKey(log[0].date), dayKey(log[log.length - 1].date)) / 7;
    pace = Math.min(6, Math.max(1, weeks / (log.length - 1)));
  }
  // Si no estás cumpliendo los días, todo tarda más
  const target = state.profile.trainingDays.length || 3;
  const recent = training(state).filter(w => daysBetween(dayKey(w.date), dayKey()) <= 28).length / 4;
  const adherence = Math.min(1, Math.max(0.35, recent / target || 0.35));
  const etaWeeks = remaining ? Math.round((remaining * pace) / adherence) : 0;
  const eta = new Date(); eta.setDate(eta.getDate() + etaWeeks * 7);
  const prog = state.progress[goal.track] || 0;
  return {
    goal, cur, remaining, done: remaining === 0, etaWeeks, eta, adherence,
    pct: Math.min(1, (cur + prog / 2) / goal.level),
    current: exerciseFor(state, goal.track, cur).name,
    target: TRACKS[goal.track].levels[goal.level].name,
    checkpoint: prog,
  };
}

// Revisión de la semana anterior (una vez por semana)
export function weeklyReview(state) {
  const thisWeek = weekStart(new Date());
  const prevD = new Date(); prevD.setDate(prevD.getDate() - 7);
  const prevWeek = weekStart(prevD);
  if (state.lastReview === thisWeek) return null;
  const created = state.profile?.createdAt;
  if (!created || weekStart(created) >= thisWeek) return null;
  const ws = state.workouts.filter(w => weekStart(w.date) === prevWeek);
  const tr = ws.filter(w => w.kind === 'training');
  const target = state.profile.trainingDays.length;
  const ratio = tr.length / target;
  const reps = tr.reduce((a, w) => a + (w.reps || 0), 0);
  const prs = tr.reduce((a, w) => a + (w.prs || 0), 0);
  const ups = tr.flatMap(w => w.levelUps || []);
  const minutes = tr.reduce((a, w) => a + (w.duration || 0), 0);
  const avgEnergy = tr.length ? tr.reduce((a, w) => a + (w.checkin?.energy || 3), 0) / tr.length : null;
  let verdict, level;
  if (ratio >= 1) { level = 'good'; verdict = prs || ups.length ? 'Semana impecable: cumpliste todo y encima progresaste. Así se construye.' : 'Semana cumplida al 100%. El progreso llegará: la constancia ya la tienes.'; }
  else if (ratio >= 0.6) { level = 'warn'; verdict = `Buena semana, pero te dejaste ${target - tr.length} ${target - tr.length === 1 ? 'sesión' : 'sesiones'}. Esta semana, todas.`; }
  else if (tr.length) { level = 'bad'; verdict = `Semana floja: ${tr.length} de ${target}. Con esta frecuencia el cuerpo no tiene motivos para cambiar.`; }
  else { level = 'bad'; verdict = 'Semana en blanco. Cero sesiones. Esta semana empieza de nuevo, y empieza hoy.'; }
  const focus = avgEnergy != null && avgEnergy <= 2.5
    ? 'Llegas cansado a menudo: prioriza dormir 7-8 h esta semana.'
    : ratio < 1 ? 'Objetivo de la semana: no fallar ni un día planificado.'
      : 'Objetivo de la semana: mantener el ritmo y grabar un ejercicio para revisar técnica.';
  return { week: thisWeek, done: tr.length, target, reps, prs, ups, minutes, mobility: ws.length - tr.length, verdict, level, focus, streak: weekStreak(state) };
}

export function tipOfDay() {
  const d = new Date();
  const idx = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5);
  return TIPS[idx % TIPS.length];
}

// ---------- Voz ----------
// Bruno es un gorila: buscamos una voz masculina en español y la hacemos más grave.
const MALE = ['jorge', 'diego', 'juan', 'carlos', 'pablo', 'enrique', 'miguel', 'alvaro', 'andres', 'antonio', 'raul', 'sergio', 'rocko', 'eddy', 'reed', 'grandpa', 'male', 'hombre', 'masculin', 'es-es-x-eed', 'es-es-x-eef', 'es-us-x-esd', 'es-us-x-esf'];
const FEMALE = ['monica', 'paulina', 'marisol', 'lucia', 'helena', 'laura', 'elvira', 'esperanza', 'sabina', 'isabela', 'francisca', 'soledad', 'angelica', 'female', 'mujer', 'grandma', 'flo', 'sandy', 'shelley'];
const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const prefs = { name: null, pitch: 0.75, rate: 0.95 };
export const configureVoice = p => { Object.assign(prefs, p || {}); voice = null; };

export function spanishVoices() {
  if (typeof speechSynthesis === 'undefined') return [];
  return speechSynthesis.getVoices().filter(v => v.lang?.toLowerCase().startsWith('es'));
}
const score = v => {
  const n = plain(`${v.name} ${v.voiceURI}`);
  let s = 0;
  if (MALE.some(m => n.includes(m))) s += 10;
  if (FEMALE.some(f => n.includes(f))) s -= 10;
  if (n.includes('jorge')) s += 3; // la voz masculina de España más común en iPhone/Mac
  if (v.lang === 'es-ES' || v.lang === 'es_ES') s += 2;
  if (v.localService) s += 1;
  return s;
};
export function recommendedVoice() {
  const vs = spanishVoices();
  return vs.length ? [...vs].sort((a, b) => score(b) - score(a))[0] : null;
}
export const isMaleVoice = v => v && score(v) >= 10;

let voice = null;
function pickVoice() {
  if (voice || typeof speechSynthesis === 'undefined') return voice;
  const vs = spanishVoices();
  voice = (prefs.name && vs.find(v => v.name === prefs.name)) || recommendedVoice();
  return voice;
}
const voiceListeners = new Set();
export const onVoices = fn => voiceListeners.add(fn);
if (typeof speechSynthesis !== 'undefined') speechSynthesis.onvoiceschanged = () => { voice = null; pickVoice(); voiceListeners.forEach(f => f()); };

export function say(text, enabled = true) {
  if (!enabled || typeof speechSynthesis === 'undefined' || !text) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'es-ES';
    const v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; }
    // Si la voz no es claramente masculina, la bajamos un poco más
    u.pitch = Math.max(0.1, prefs.pitch - (v && !isMaleVoice(v) ? 0.1 : 0));
    u.rate = prefs.rate;
    // Bruno mueve la boca mientras habla
    const talking = on => typeof document !== 'undefined' && document.body.classList.toggle('bruno-talking', on);
    u.onstart = () => talking(true);
    u.onend = u.onerror = () => talking(false);
    speechSynthesis.speak(u);
  } catch { /* sin voz */ }
}

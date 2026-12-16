// Otros deportes que el usuario cuenta en el chat (spinning, pádel, fútbol, HIIT…).
// Son carga y trabajo cardiovascular que el entrenador tiene en cuenta, pero no cuentan como
// sesiones de calistenia: no tocan rachas, niveles, récords ni XP, ni cambian la sesión por sí solos.
import { dayKey, daysBetween, uid } from './coach.js';

const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ICONS = [[/spinning|cicl|bici|btt/, '🚴'], [/padel|tenis|squash|badminton/, '🎾'], [/futbol|futsal/, '⚽'], [/hiit|crossfit|funcional|tabata/, '🔥'], [/correr|running|carrera|trail/, '🏃'], [/nada|natacion/, '🏊'], [/camina|senderismo|paseo/, '🥾'], [/basket|baloncesto/, '🏀'], [/boxeo|kick|judo|karate|mma/, '🥊'], [/yoga|pilates/, '🧘'], [/escalada|boulder/, '🧗']];
export const icon = sport => ICONS.find(([re]) => re.test(plain(sport)))?.[1] || '🏅';
export const LEVELS = { 1: 'suave', 2: 'medio', 3: 'intenso' };

export const all = st => st.activities || [];
export const on = (st, k) => all(st).filter(a => dayKey(a.date) === k);
export const text = a => `${a.sport} · ${a.minutes} min${a.level ? ` · nivel ${a.level}` : ''}`;
// Carga sencilla y comparable entre deportes: minutos × nivel (sin nivel, se supone medio)
export const load = a => a.minutes * (a.level || 2);

const ago = (a, today = dayKey()) => daysBetween(dayKey(a.date), today);
export const within = (st, days) => all(st).filter(a => ago(a) >= 0 && ago(a) < days);
export const lastOne = st => all(st)[all(st).length - 1] || null;
export const whenText = a => { const n = ago(a); return n === 0 ? 'hoy' : n === 1 ? 'ayer' : n === 2 ? 'anteayer' : `hace ${n} días`; };

export const valid = i => typeof i.sport === 'string' && i.sport.trim().length > 1 && i.sport.length <= 40
  && Number.isInteger(i.minutes) && i.minutes >= 1 && i.minutes <= 900
  && (i.level == null || [1, 2, 3].includes(i.level))
  && (i.date == null || typeof i.date === 'string') && (i.note == null || typeof i.note === 'string') && (i.id == null || typeof i.id === 'string');

// Registra una actividad o, con id, corrige una ya registrada
export function log(st, i) {
  const today = dayKey();
  const old = i.id ? all(st).find(a => a.id === i.id) : null;
  if (i.id && !old) return { out: 'No existe esa actividad. Mira los ids en la lista de otros deportes.', error: true };
  const k = i.date || (old ? dayKey(old.date) : today);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || Number.isNaN(Date.parse(`${k}T12:00`)) || dayKey(`${k}T12:00`) !== k) return { out: 'Fecha no válida: usa AAAA-MM-DD.', error: true };
  if (k > today) return { out: 'Esa fecha es futura: solo se registra lo que ya ha hecho.', error: true };
  if (daysBetween(k, today) > 366) return { out: 'Solo se registran actividades del último año.', error: true };
  const raw = i.sport.trim();
  const sport = raw[0].toUpperCase() + raw.slice(1);
  const twin = all(st).find(a => a !== old && dayKey(a.date) === k && plain(a.sport) === plain(sport) && a.minutes === i.minutes && (i.level == null || a.level === i.level));
  if (twin) return { out: `Ya estaba registrada [${twin.id}]: no la dupliques.` };
  const sameDay = old && dayKey(old.date) === k;
  const a = {
    id: old?.id || uid(), sport, minutes: i.minutes, level: i.level ?? old?.level ?? null,
    note: (i.note ?? old?.note ?? '').slice(0, 240),
    date: sameDay ? old.date : k === today ? new Date().toISOString() : new Date(`${k}T12:00`).toISOString(),
  };
  st.activities = [...all(st).filter(x => x !== old), a].sort((x, y) => Date.parse(x.date) - Date.parse(y.date));
  return { out: `${old ? 'Corregida' : 'Registrada'} [${a.id}]: ${text(a)}, ${k}.${a.level ? '' : ' Falta el nivel (1-3).'}\n${summary(st)}`, changed: true, did: `${icon(sport)} ${text(a)} (${whenText(a)})` };
}

export function remove(st, id) {
  const a = all(st).find(x => x.id === id);
  if (!a) return { out: 'No existe esa actividad.', error: true };
  st.activities = all(st).filter(x => x !== a);
  return { out: `Borrada: ${text(a)}.`, changed: true, did: `Borrado: ${text(a)}` };
}

// Última semana frente a la media de las cuatro anteriores
export function trend(st) {
  const week = within(st, 7);
  const before = all(st).filter(a => ago(a) >= 7 && ago(a) < 35);
  const sum = (l, f) => l.reduce((n, a) => n + f(a), 0);
  return { sessions: week.length, minutes: sum(week, a => a.minutes), load: sum(week, load), usual: Math.round(sum(before, load) / 4) };
}

export function summary(st) {
  const t = trend(st);
  return `Últimos 7 días: ${t.sessions} ${t.sessions === 1 ? 'sesión' : 'sesiones'}, ${t.minutes} min, carga ${t.load} (minutos × nivel). Media semanal de las 4 semanas anteriores: ${t.usual}.`;
}

export const line = a => `[${a.id}] ${dayKey(a.date)}: ${text(a)}${a.level ? ` (${LEVELS[a.level]})` : ''}${a.note ? `. ${a.note}` : ''}`;
// Para el entrenador: las dos últimas semanas en detalle
export function promptText(st) {
  if (!all(st).length) return '(ninguno registrado)';
  const recent = within(st, 14);
  return `${summary(st)}\n${recent.map(line).join('\n') || 'Nada en las dos últimas semanas.'}`;
}

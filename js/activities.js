// Otros deportes que el usuario cuenta en el chat (spinning, pádel, fútbol, HIIT…).
// Son carga y trabajo cardiovascular que el entrenador tiene en cuenta, pero no cuentan como
// sesiones de calistenia: no tocan rachas, niveles, récords ni XP, ni cambian la sesión por sí solos.
import { dayKey, daysBetween, uid } from './coach.js';
import * as SP from './sports.js';

const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ICONS = [[/spinning|cicl|bici|btt/, '🚴'], [/padel|tenis|squash|badminton/, '🎾'], [/futbol|futsal|futbito|pachanga/, '⚽'], [/hiit|crossfit|funcional|tabata/, '🔥'], [/correr|running|carrera|trail/, '🏃'], [/nada|natacion/, '🏊'], [/camina|senderismo|paseo/, '🥾'], [/basket|baloncesto/, '🏀'], [/boxeo|kick|judo|karate|mma/, '🥊'], [/yoga|pilates/, '🧘'], [/escalada|boulder/, '🧗']];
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
  && (i.date == null || typeof i.date === 'string') && (i.note == null || typeof i.note === 'string') && (i.id == null || typeof i.id === 'string')
  && (i.reply == null || typeof i.reply === 'string') && true; // los datos propios los ordena SP.details; de lo que no entienda se avisa en la respuesta

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// Registra una actividad o, con id, corrige una ya registrada. whole: los datos propios sustituyen a los que había
export function log(st, i, { whole = false } = {}) {
  const today = dayKey();
  const old = i.id ? all(st).find(a => a.id === i.id) : null;
  if (i.id && !old) return { out: 'No existe esa actividad. Mira los ids en la lista de otros deportes.', error: true };
  const k = i.date || (old ? dayKey(old.date) : today);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || Number.isNaN(Date.parse(`${k}T12:00`)) || dayKey(`${k}T12:00`) !== k) return { out: 'Fecha no válida: usa AAAA-MM-DD.', error: true };
  if (k > today) return { out: 'Esa fecha es futura: solo se registra lo que ya ha hecho.', error: true };
  if (daysBetween(k, today) > 366) return { out: 'Solo se registran actividades del último año.', error: true };
  const raw = i.sport.trim();
  const sport = raw[0].toUpperCase() + raw.slice(1);
  // Lo que venga suelto en la nota rellena los huecos de la ficha
  const hint = whole ? {} : SP.fromNote(sport, i.note, i.mode ?? old?.mode);
  if (i.result && SP.fromScore(hint) && SP.fromScore(hint) !== i.result) { delete hint.sets; delete hint.score; }
  const own = SP.details(sport, { ...hint, ...(old && !whole ? old : {}), ...Object.fromEntries(SP.FIELDS.filter(f => i[f] != null).map(f => [f, i[f]])), ...(old && !whole && i.result && !i.sets && !i.score && SP.fromScore(old) !== i.result ? { sets: undefined, score: undefined } : {}) }); // un resultado que contradice el marcador guardado lo sustituye
  const twin = all(st).find(a => a !== old && dayKey(a.date) === k && plain(a.sport) === plain(sport) && a.minutes === i.minutes && (i.level == null || a.level === i.level) && SP.FIELDS.every(f => own[f] == null || a[f] == null || same(own[f], a[f])));
  if (twin) return { out: `Ya estaba registrada [${twin.id}]: no la dupliques. Para añadirle datos, repite con ese id.` };
  const sameDay = old && dayKey(old.date) === k;
  const a = {
    id: old?.id || uid(), sport, minutes: i.minutes, level: i.level ?? (whole ? null : old?.level) ?? null,
    read: true, note: (i.note ?? old?.note ?? '').slice(0, 240), reply: (i.reply ?? old?.reply ?? '').replace(/\s+/g, ' ').trim().slice(0, 200),
    ...own, ...(old?.asked ? { asked: old.asked } : {}),
    date: sameDay ? old.date : k === today ? new Date().toISOString() : new Date(`${k}T12:00`).toISOString(),
  };
  st.activities = [...all(st).filter(x => x !== old), a].sort((x, y) => Date.parse(x.date) - Date.parse(y.date));
  const q = SP.question(a), miss = SP.lost(sport, i, a);
  return { out: `${old ? 'Corregida' : 'Registrada'} ${line(a)}\n${miss.length ? `NO se ha guardado: ${miss.map(f => `${f} ${JSON.stringify(i[f])}`).join(', ')}. Corrígelo con este id si es un dato bueno; no digas que está apuntado.\n` : ''}${q ? `La app le pregunta ahora con botones: «${q.ask}» No se lo preguntes tú.\n` : ''}${summary(st)}`, changed: true, act: a.id, did: `${icon(sport)} ${text(a)} (${whenText(a)})` };
}

// Actividades apuntadas con una versión anterior: el marcador y los nombres estaban solo en la nota
export function recover(st) {
  let n = 0;
  for (const a of all(st)) {
    if (a.read) continue;
    a.read = true;
    const own = SP.details(a.sport, { ...SP.fromNote(a.sport, a.note, a.mode), ...a });
    if (SP.FIELDS.some(f => own[f] != null && a[f] == null)) { Object.assign(a, own); n++; }
  }
  return n;
}

// Respuesta a una pregunta de la ficha. value null: la salta; all: no preguntar más
export function reply(st, id, q, value, { all: stop = false } = {}) {
  const a = all(st).find(x => x.id === id);
  if (!a) return { out: 'Esa actividad ya no está.', error: true };
  if (value == null) { a.asked = [...(a.asked || []), stop ? '*' : q]; return { changed: true }; }
  const got = SP.answer(a, q, value);
  if (got.error) return { out: got.error, error: true };
  if (got.level) a.level = got.level;
  else {
    const own = SP.details(a.sport, { ...a, ...got });
    for (const f of SP.FIELDS) delete a[f];
    Object.assign(a, own);
  }
  return { changed: true };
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

export const line = a => `[${a.id}] ${dayKey(a.date)}: ${text(a)}${a.level ? ` (${LEVELS[a.level]})` : ''}${SP.summary(a) ? `. ${SP.summary(a)}` : ''}${a.note ? `. ${a.note}` : ''}`;
// Para el entrenador: las dos últimas semanas en detalle
export function promptText(st) {
  if (!all(st).length) return '(ninguno registrado)';
  const recent = within(st, 14);
  return `${summary(st)}\n${recent.map(line).join('\n') || 'Nada en las dos últimas semanas.'}`;
}

// Diario: compone la página de cada día con lo que la app ya guarda (sesiones, retos, deportes, fotos…).
// Lo único propio son las notas y las referencias a las fotos y vídeos añadidos (los archivos, en js/photo-db.js).
import { TRACKS, ACHIEVEMENTS, PAIN_ZONES } from './data.js';
import { STAGES } from './program.js';
import * as C from './coach.js';
import * as CL from './challenges.js';
import * as AC from './activities.js';
import * as SP from './sports.js';
import * as SL from './sleep.js';

const { dayKey, daysBetween, uid } = C;
// sleep: cómo durmió, contado con palabras; dream: algo que soñó y recuerda
export const KINDS = ['anecdote', 'sleep', 'dream', 'pain', 'mood', 'other'];
export const MAX_TEXT = 2000;
export const MAX_VIDEO = 150 * 1024 * 1024;

export function jr(st) {
  if (!st.journal) st.journal = {};
  st.journal.notes ||= [];
  st.journal.media ||= [];
  return st.journal;
}
const notesOf = st => st.journal?.notes || [];
const mediaOf = st => st.journal?.media || [];

// ---------- Fechas ----------
const at = k => new Date(`${k}T12:00`);
export const validDay = k => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !Number.isNaN(at(k).getTime()) && dayKey(at(k)) === k;
export const shift = (k, n) => { const d = at(k); d.setDate(d.getDate() + n); return dayKey(d); };
// Mismo día n meses después; si ese mes no lo tiene (31), el último
export function plusMonths(k, n) {
  const [y, m, d] = k.split('-').map(Number);
  const last = new Date(y, m + n, 0).getDate();
  return dayKey(new Date(y, m - 1 + n, Math.min(d, last), 12));
}
export const dayText = k => {
  const n = daysBetween(k, dayKey());
  return n === 0 ? 'hoy' : n === 1 ? 'ayer' : at(k).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', ...(k.slice(0, 4) === dayKey().slice(0, 4) ? {} : { year: 'numeric' }) });
};

// ---------- Notas ----------
const fail = out => ({ out, error: true });
const clean = t => String(t ?? '').replace(/\r/g, '').trim().slice(0, MAX_TEXT);
const badDay = k => (!validDay(k) ? 'Fecha no válida: usa AAAA-MM-DD.' : k > dayKey() ? 'Ese día aún no ha llegado.' : null);

export function addNote(st, { text, day = dayKey(), kind = 'other', via = 'user', reply = '' }) {
  const t = clean(text), bad = badDay(day);
  if (!t) return fail('La nota está vacía.');
  if (bad) return fail(bad);
  const twin = notesOf(st).find(n => n.day === day && n.text === t);
  if (twin) return { out: `Ya estaba en el diario [${twin.id}].`, day, note: twin };
  const note = { id: uid(), day, at: new Date().toISOString(), text: t, kind: KINDS.includes(kind) ? kind : 'other', via, reply: clean(reply).slice(0, 240) };
  jr(st).notes.push(note);
  return { out: `Apuntado en el diario [${note.id}], ${day}.`, changed: true, did: `Apuntado en tu diario, ${dayText(day)}`, day, note };
}
export function editNote(st, id, { text, reply, day }) {
  const n = notesOf(st).find(x => x.id === id);
  if (!n) return fail('No existe esa nota.');
  if (day != null && badDay(day)) return fail(badDay(day));
  if (text != null && !clean(text)) return fail('La nota está vacía.');
  if (text != null) n.text = clean(text);
  if (reply != null) n.reply = clean(reply).slice(0, 240);
  if (day != null) n.day = day;
  return { out: `Nota corregida [${id}], ${n.day}: ${n.text}`, changed: true, did: `Diario corregido, ${dayText(n.day)}`, day: n.day, note: n };
}
export function removeNote(st, id) {
  const n = notesOf(st).find(x => x.id === id);
  if (!n) return fail('No existe esa nota.');
  jr(st).notes = notesOf(st).filter(x => x !== n);
  return { out: 'Nota borrada del diario.', changed: true, did: `Nota del diario borrada, ${dayText(n.day)}`, day: n.day };
}

// Botón del chat que abre la página
export const pageButton = day => ({ label: '📔 Ver la página', go: `journal/${day}` });

// «Apunta en el diario que…» → el texto de la nota
export function parseNote(raw) {
  const m = String(raw).match(/^\s*(?:por favor,?\s+)?(?:ap[uú]nta(?:me|lo)?|an[oó]ta(?:me|lo)?|escr[ií]be(?:me|lo)?|p[oó]n(?:me|lo)?|gu[aá]rda(?:me|lo)?|a[ñn]ade(?:me)?)\s+(?:esto\s+)?en\s+(?:el|mi)\s+diario\s*(?:que\s+|:\s*|,\s*)?([\s\S]+)$/i);
  const t = m && m[1].trim();
  return t ? t[0].toUpperCase() + t.slice(1) : null;
}

// Sin IA: ¿lo que cuenta en el chat es un mal sueño o una molestia de hoy? Devuelve el tipo de nota
export function dayKind(raw) {
  const t = String(raw).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/[?¿]/.test(t) || t.length < 8) return null;
  if (/(he dormido|dormi) (muy |bastante |super)?(mal|fatal|poco|regular|fatal)|no he (dormido|pegado ojo)|noche (mala|horrible|fatal)|mala noche/.test(t)) return 'sleep';
  if (/(me (duele|molesta|duelen|molestan)|tengo (molestias?|dolor|un pinchazo)|noto (molestias?|dolor|un pinchazo))/.test(t)) return 'pain';
  return null;
}

// ---------- Fotos y vídeos ----------
export function addMedia(st, m) {
  if (badDay(m.day)) return null;
  const item = { id: uid(), at: new Date().toISOString(), caption: '', ...m };
  jr(st).media.push(item);
  return item;
}
export function removeMedia(st, id) {
  const m = mediaOf(st).find(x => x.id === id);
  if (!m) return null;
  jr(st).media = mediaOf(st).filter(x => x !== m);
  return m;
}
export const mediaKeys = m => [m.key, m.thumb].filter(Boolean);
// Todas las imágenes de un día: las añadidas y las del seguimiento visual
function mediaOn(st, k) {
  const shots = (st.photos || []).filter(p => dayKey(p.date) === k).flatMap(p => p.shots.map(x => ({ id: `${p.id}:${x.pose}`, day: k, type: 'photo', key: x.key, pose: x.pose, track: true })));
  return [...mediaOf(st).filter(m => m.day === k), ...shots];
}

// ---------- Momentos destacados ----------
const RUNS = [7, 30, 100];
const isRound = n => [1, 10, 25, 50].includes(n) || (n > 0 && n % 100 === 0);
const MAX_MOMENTS = 3;

// { día: { medals, moments } }. rank: cuanto más bajo, menos frecuente
export function highlights(st) {
  const out = {}, today = dayKey();
  const on = k => (out[k] ||= { medals: [], moments: [] });
  const moment = (k, m) => { if (k <= today) on(k).moments.push(m); };
  const medal = (iso, a) => on(dayKey(iso)).medals.push({ icon: a.icon, tier: a.tier, name: a.name, desc: a.desc });

  for (const a of ACHIEVEMENTS) if (st.achievements?.[a.id]) medal(st.achievements[a.id], a);

  const perfectDays = {};
  for (const c of CL.all(st)) {
    for (const m of CL.medals(c)) if (m.date) medal(m.date, { ...m, name: `${c.name}: ${m.name}` });
    const what = c.name.toLowerCase();
    const list = Object.keys(c.days).filter(k => k <= today).sort().map(k => CL.day(c, k)).filter(d => d.n > 0);
    let met = 0, max = 0, doubled = false, run = 0, prev = null;
    list.forEach((d, i) => {
      const found = [];
      // short: en la página del día, donde la cifra ya está al lado
      const add = (rank, title, text, short) => found.push({ kind: 'challenge', ref: c.id, icon: c.icon, title, text, short, rank });
      if (d.met) {
        met++;
        run = prev && daysBetween(prev, d.k) === 1 ? run + 1 : 1;
        prev = d.k;
        (perfectDays[d.k] ||= []).push(c.id);
        if (met === 1) add(2, 'Primera vez', `${CL.num(d.n)} ${what} en un día: reto cumplido por primera vez`, 'Reto cumplido por primera vez');
        if (RUNS.includes(run)) add(run === 7 ? 3 : 0, `${run} días seguidos`, `${run} días sin fallar al reto de ${what}`, `${run} días sin fallar`);
      }
      if (!doubled && d.n >= d.goal * 2) { doubled = true; add(1, 'El doble', `${CL.num(d.n)} ${what}, el doble del objetivo`, 'El doble del objetivo'); }
      if (i >= 2 && d.n > max && d.n > d.goal) add(5, 'Tu mejor marca', `${CL.num(d.n)} ${what} en un día, más que nunca`, 'Más que nunca en un día');
      max = Math.max(max, d.n);
      // De un mismo reto, solo lo más especial del día
      if (found.length) moment(d.k, found.sort((a, b) => a.rank - b.rank)[0]);
    });
  }
  const total = CL.all(st).length;
  if (total > 1) Object.keys(perfectDays).sort().filter(k => perfectDays[k].length === total).forEach((k, i) => {
    if (isRound(i + 1)) moment(k, { kind: 'challenge', icon: '🎯', title: 'Pleno', text: i ? `Todos los retos en un día, y ya van ${i + 1}` : 'Todos los retos cumplidos el mismo día', rank: 1 });
  });

  for (const { day, ...m } of SP.moments(AC.all(st))) moment(day, m);

  const ws = C.training(st).map(w => dayKey(w.date)).sort();
  ws.forEach((k, i) => {
    const n = i + 1, gap = i ? daysBetween(ws[i - 1], k) : 0;
    if (isRound(n)) moment(k, { kind: 'milestone', icon: '🚩', title: n === 1 ? 'Primer entreno' : `Entreno número ${n}`, text: n === 1 ? 'Aquí empezó todo' : `${n} entrenos desde que empezaste`, rank: n === 1 || n >= 50 ? 0 : 2 });
    if (gap >= 7) moment(k, { kind: 'milestone', icon: '🔁', title: 'De vuelta', text: `Volviste a entrenar tras ${gap} días`, rank: 4 });
  });
  for (const l of st.levelLog || []) {
    if (!TRACKS[l.track]?.levels[l.to]) continue;
    const ex = C.exerciseFor(st, l.track, l.to);
    moment(dayKey(l.date), { kind: 'level', icon: '🔓', title: 'Ejercicio desbloqueado', text: ex.name, exId: ex.id, rank: 2 });
  }
  for (const c of st.program?.completed || []) {
    const s = STAGES.find(x => x.id === c.id);
    if (s && !c.skipped && c.date) moment(dayKey(c.date), { kind: 'milestone', icon: s.icon, title: 'Etapa completada', text: s.name, rank: 0 });
  }
  const firstOf = (list, title, text) => { if (list?.length) moment(list.map(x => dayKey(x.date)).sort()[0], { kind: 'milestone', icon: '🚩', title, text, rank: 3 }); };
  firstOf(st.tests, 'Primera evaluación', 'Tu punto de partida, medido');
  firstOf(st.photos, 'Primeras fotos', 'Con estas te vas a comparar');

  const start = st.profile?.createdAt ? dayKey(st.profile.createdAt) : ws[0];
  if (start) for (const n of [1, 3, 6, ...Array.from({ length: 50 }, (_, i) => (i + 1) * 12)]) {
    const k = plusMonths(start, n);
    if (k > today) break;
    const y = n / 12;
    moment(k, { kind: 'milestone', icon: '🎂', title: n < 12 ? (n === 1 ? 'Un mes' : `${n} meses`) : y === 1 ? 'Un año' : `${y} años`, text: 'desde que empezaste', rank: n >= 12 ? 0 : 1 });
  }
  for (const h of Object.values(out)) h.moments = h.moments.sort((a, b) => a.rank - b.rank).slice(0, MAX_MOMENTS);
  return out;
}

// ---------- Páginas ----------
export function pageOf(st, k, hl = highlights(st)) {
  const same = x => dayKey(x.date) === k;
  const workouts = (st.workouts || []).filter(same);
  const ck = workouts.map(w => w.checkin).find(c => c && (c.sleep <= 2 || c.pain?.length));
  const p = {
    day: k,
    media: mediaOn(st, k),
    notes: notesOf(st).filter(n => n.day === k).sort((a, b) => a.at.localeCompare(b.at)),
    sessions: workouts.map(w => ({
      id: w.id, mobility: w.kind !== 'training', title: w.kind === 'training' ? w.title || w.templateName || C.modeInfo(w.mode).label : 'Movilidad',
      duration: w.duration || null, imported: !!w.imported, comment: w.coachNote || '',
      rows: (w.blocks || []).filter(b => !b.skipped).map(b => ({ name: b.name, unit: b.type === 'time' ? ' s' : '', sets: ((b.logs || []).some(v => v > 0) ? b.logs : w.imported ? b.targets || [] : []).filter(v => v > 0) })).filter(r => r.sets.length),
    })),
    sports: AC.on(st, k),
    challenges: CL.all(st).map(c => ({ id: c.id, name: c.name, icon: c.icon, ...CL.day(c, k) })).filter(d => d.n > 0),
    tech: (st.analyses || []).filter(same),
    weight: (st.body || []).filter(same).pop()?.weight ?? null,
    sleep: SL.on(st, k),
    checkin: ck ? { badSleep: ck.sleep <= 2, pain: (ck.pain || []).map(z => PAIN_ZONES[z] || z) } : null,
    medals: hl[k]?.medals || [], moments: hl[k]?.moments || [],
  };
  p.empty = !p.media.length && !p.notes.length && !p.sessions.length && !p.sports.length && !p.challenges.length && !p.tech.length && p.weight == null && !p.sleep && !p.medals.length && !p.moments.length;
  return p;
}

// Marcas de cada día para la semana y el mes: s sesión, p foto o vídeo, n nota, met reto cumplido, star momento
export function marks(st, hl = highlights(st)) {
  const out = {}, today = dayKey();
  const on = (k, m) => { if (k <= today) { out[k] ||= {}; if (m) out[k][m] = true; } };
  (st.workouts || []).forEach(w => on(dayKey(w.date), 's'));
  AC.all(st).forEach(a => on(dayKey(a.date), 's'));
  (st.photos || []).forEach(p => on(dayKey(p.date), 'p'));
  mediaOf(st).forEach(m => on(m.day, 'p'));
  notesOf(st).forEach(n => on(n.day, 'n'));
  SL.all(st).forEach(n => on(n.day));
  for (const c of CL.all(st)) for (const k of Object.keys(c.days)) { const d = CL.day(c, k); if (d.n) on(k, d.met && 'met'); }
  (st.analyses || []).forEach(a => on(dayKey(a.date)));
  (st.body || []).forEach(b => on(dayKey(b.date)));
  for (const [k, h] of Object.entries(hl)) on(k, (h.moments.length || h.medals.length) && 'star');
  return out;
}
export const days = (st, mk = marks(st)) => [...new Set([...Object.keys(mk), dayKey()])].sort();
export const monthMoments = (st, ym, hl = highlights(st)) => Object.keys(hl).filter(k => k.startsWith(ym)).sort()
  .flatMap(k => (hl[k].moments.length ? hl[k].moments : hl[k].medals.slice(0, 1).map(m => ({ icon: m.icon, title: m.name, text: m.desc }))).map(m => ({ day: k, ...m })));

// Una nota de hace justo 1, 3, 6 o 12 meses
export function echo(st, today = dayKey()) {
  for (const n of [12, 6, 3, 1]) {
    const k = plusMonths(today, -n), note = notesOf(st).find(x => x.day === k);
    if (note) return { months: n, day: k, text: note.text };
  }
  return null;
}

// ---------- Antes y ahora ----------
export function ruler(st, all = days(st)) {
  const today = dayKey(), first = all[0], span = daysBetween(first, today);
  if (span < 14) return { stops: [], first, ready: shift(first, 14) };
  const stops = [];
  if (span < 90) for (let k = first; daysBetween(k, today) >= 7; k = shift(k, 7)) stops.push({ from: k, to: shift(k, 6), label: at(k).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '') });
  else for (let k = `${first.slice(0, 7)}-01`; k.slice(0, 7) < today.slice(0, 7); k = plusMonths(k, 1)) stops.push({ from: k < first ? first : k, to: shift(plusMonths(k, 1), -1), label: at(k).toLocaleDateString('es-ES', { month: 'short' }).replace('.', '') });
  return { unit: span < 90 ? 'week' : 'month', stops, first };
}

// Mejor serie de una escalera entre dos días; si no hubo, la última vez anterior
function bestSet(st, track, from, to) {
  const list = C.training(st).map(w => ({ k: dayKey(w.date), w })).filter(x => x.k <= to).sort((a, b) => a.k.localeCompare(b.k))
    .flatMap(({ k, w }) => (w.blocks || []).filter(b => b.track === track && b.intent !== 'recovery' && !b.skipped).map(b => ({ k, exId: b.exId, name: b.name, level: b.level ?? -1, unit: b.type === 'time' ? ' s' : '', best: Math.max(0, ...(b.logs || []).filter(v => v != null)) })))
    .filter(b => b.best > 0);
  if (!list.length) return null;
  const inside = list.filter(b => b.k >= from), pool = inside.length ? inside : list.filter(b => b.k === list[list.length - 1].k);
  return pool.sort((a, b) => b.level - a.level || b.best - a.best)[0];
}
const lastUntil = (list, k) => (list || []).filter(x => dayKey(x.date) <= k).sort((a, b) => Date.parse(a.date) - Date.parse(b.date)).pop();

export function compare(st, stop) {
  const today = dayKey(), rows = [];
  let ex = [null, null];
  for (const [track, label] of [['push', 'Empuje'], ['pull', 'Tirón']]) {
    const a = bestSet(st, track, stop.from, stop.to), b = bestSet(st, track, shift(today, -30), today);
    if (!a || !b) continue;
    if (!ex[0]) ex = [a.exId, b.exId];
    rows.push(a.exId === b.exId ? { label: a.name, a: a.best + a.unit, b: b.best + b.unit } : { label, a: a.best + a.unit, b: b.best + b.unit, subA: a.name, subB: b.name });
    if (a.level >= 0 && b.level >= 0 && a.level !== b.level) rows.push({ label: `Peldaño de ${label.toLowerCase()}`, a: String(a.level + 1), b: String(b.level + 1) });
  }
  const wa = lastUntil(st.body, stop.to), wb = lastUntil(st.body, today);
  if (wa && wb) rows.push({ label: 'Peso', a: `${String(wa.weight).replace('.', ',')} kg`, b: `${String(wb.weight).replace('.', ',')} kg` });
  const written = days(st);
  rows.push({ label: 'Días en el diario', a: String(written.filter(k => k <= stop.to).length), b: String(written.length) });

  // Fotos: la misma pose en las dos fechas si la hay; si no, la más cercana de cada una
  const near = k => Math.min(Math.abs(daysBetween(k, stop.from)), Math.abs(daysBetween(k, stop.to))) * (k >= stop.from && k <= stop.to ? 0 : 1);
  const sessions = (st.photos || []).map(p => ({ k: dayKey(p.date), shots: p.shots }));
  const last = sessions[sessions.length - 1];
  let pair = null;
  for (const s of sessions.slice(0, -1).filter(s => near(s.k) <= 21).sort((a, b) => near(a.k) - near(b.k))) {
    const x = s.shots.find(a => last.shots.some(b => b.pose === a.pose));
    if (x) { pair = [{ key: x.key, day: s.k }, { key: last.shots.find(b => b.pose === x.pose).key, day: last.k }]; break; }
  }
  if (!pair) {
    const all = [...mediaOf(st).filter(m => m.type === 'photo').map(m => ({ key: m.key, day: m.day })), ...sessions.flatMap(s => s.shots.slice(0, 1).map(x => ({ key: x.key, day: s.k })))].sort((a, b) => a.day.localeCompare(b.day));
    const now = all[all.length - 1], then = all.filter(x => x !== now && near(x.day) <= 21).sort((a, b) => near(a.day) - near(b.day))[0];
    if (then) pair = [then, now];
  }
  const inStop = notesOf(st).filter(n => n.day >= stop.from && n.day <= stop.to);
  return { rows, before: pair ? pair[0] : { exId: ex[0] }, now: pair ? pair[1] : { exId: ex[1] }, note: inStop.find(n => n.kind === 'anecdote') || inStop[0] || null };
}

// ---------- Para el entrenador ----------
const noteLine = n => `[${n.id}] ${n.day}${n.kind === 'dream' ? ' (un sueño)' : ''}: ${n.text}${n.reply ? ` (tu comentario: ${n.reply})` : ''}`;
export const promptText = st => [...notesOf(st)].sort((a, b) => a.day.localeCompare(b.day)).slice(-8).map(noteLine).join('\n') || '(sin notas todavía)';
export function fullText(st) {
  const hl = highlights(st), notes = [...notesOf(st)].sort((a, b) => a.day.localeCompare(b.day)).slice(-150);
  const special = Object.keys(hl).sort().slice(-40).map(k => `${k}: ${[...hl[k].moments.map(m => `${m.title}, ${m.text}`), ...hl[k].medals.map(m => `medalla ${m.name}`)].join('; ')}`);
  return `Notas:\n${notes.map(noteLine).join('\n') || '(ninguna)'}\nMomentos destacados:\n${special.join('\n') || '(ninguno)'}\nFotos y vídeos añadidos: ${mediaOf(st).slice(-60).map(m => `${m.day} ${m.type === 'video' ? 'vídeo' : 'foto'}`).join(', ') || 'ninguno'} (no puedes ver las imágenes).`;
}

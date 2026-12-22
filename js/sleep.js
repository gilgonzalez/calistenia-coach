// Sueño: una noche por día (el día en que se despierta), con los datos que dé su reloj.
// Solo lo que cuente: horas, puntuación, fases, despertares y a qué hora se acostó y se levantó.
import { dayKey, daysBetween, uid } from './coach.js';

export const all = st => st.sleep || [];
export const on = (st, k) => all(st).find(n => n.day === k) || null;

// ---------- Datos ----------
const int = (a, b) => v => (Number.isInteger(v) && v >= a && v <= b ? v : undefined);
const clock = v => {
  const m = typeof v === 'string' && v.trim().match(/^(\d{1,2})[:.h](\d{2})$/);
  return m && +m[1] < 24 && +m[2] < 60 ? `${m[1].padStart(2, '0')}:${m[2]}` : undefined;
};
const CLEAN = {
  minutes: int(30, 960), score: int(0, 100), deep: int(0, 720), light: int(0, 720), rem: int(0, 720), awake: int(0, 600), wakes: int(0, 60),
  bed: clock, up: clock, note: v => (typeof v === 'string' && v.trim() ? v.replace(/\s+/g, ' ').trim().slice(0, 240) : undefined),
};
export const FIELDS = Object.keys(CLEAN);
export const LABELS = { minutes: 'tiempo dormido', score: 'puntuación', deep: 'sueño profundo', light: 'sueño ligero', rem: 'REM', awake: 'despierto', wakes: 'despertares', bed: 'a la cama', up: 'en pie', note: 'nota' };
// Solo los campos válidos; lo que no valga, fuera
export const clean = i => Object.fromEntries(FIELDS.map(f => [f, i?.[f] == null || i[f] === '' ? undefined : CLEAN[f](i[f])]).filter(([, v]) => v !== undefined));

export const valid = i => !!i && typeof i === 'object' && (i.date == null || typeof i.date === 'string') && FIELDS.some(f => i[f] != null);

// ---------- Texto ----------
export const hm = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
export const hours = m => String(Math.round(m / 6) / 10).replace('.', ',');
const wakesText = n => (n === 1 ? '1 despertar' : `${n} despertares`);
export function text(n) {
  return [n.minutes && hm(n.minutes), n.score != null && `puntuación ${n.score}`, n.deep != null && `profundo ${hm(n.deep)}`, n.light != null && `ligero ${hm(n.light)}`, n.rem != null && `REM ${hm(n.rem)}`,
    n.awake != null && `despierto ${hm(n.awake)}`, n.wakes != null && wakesText(n.wakes), n.bed && `a la cama ${n.bed}`, n.up && `en pie ${n.up}`].filter(Boolean).join(', ');
}
export const line = n => `${n.day}: ${text(n)}${n.note ? `. ${n.note}` : ''}`;

// Cómo durmió, de 1 (fatal) a 5 (genial), como en el check-in
export function rating(n) {
  if (!n) return null;
  if (n.score != null) return n.score >= 85 ? 5 : n.score >= 72 ? 4 : n.score >= 58 ? 3 : n.score >= 45 ? 2 : 1;
  if (n.minutes) return n.minutes >= 480 ? 5 : n.minutes >= 420 ? 4 : n.minutes >= 375 ? 3 : n.minutes >= 315 ? 2 : 1;
  return null;
}

// ---------- Registrar ----------
const badDay = k => (typeof k !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(k) || dayKey(new Date(`${k}T12:00`)) !== k ? 'Fecha no válida: usa AAAA-MM-DD.'
  : k > dayKey() ? 'Esa noche aún no ha llegado.' : daysBetween(k, dayKey()) > 366 ? 'Solo se apuntan noches del último año.' : null);

// Apunta la noche de un día (el de despertarse). Si ya había una, la completa; whole: sustituye todos sus datos
export function log(st, i, { whole = false } = {}) {
  const k = i.date || dayKey(), bad = badDay(k);
  if (bad) return { out: bad, error: true };
  const got = clean(i), lost = FIELDS.filter(f => i[f] != null && i[f] !== '' && got[f] === undefined);
  if (!Object.keys(got).length && !whole) return { out: `Ningún dato válido${lost.length ? `: revisa ${lost.join(', ')}` : ''}.`, error: true };
  const old = on(st, k), from = i.id ? all(st).find(n => n.id === i.id) : null;
  const base = whole ? {} : { ...(from || {}), ...(old || {}) };
  const n = { id: old?.id || from?.id || uid(), day: k, ...Object.fromEntries(FIELDS.map(f => [f, base[f]]).filter(([, v]) => v != null)), ...got };
  if (!FIELDS.some(f => n[f] != null)) return { out: 'Sin datos: para quitar la noche, bórrala.', error: true };
  const same = old && JSON.stringify(old) === JSON.stringify(n);
  if (same) return { out: `Esa noche ya estaba así: ${line(old)}`, night: k };
  st.sleep = [...all(st).filter(x => x !== old && x !== from), n].sort((a, b) => a.day.localeCompare(b.day));
  return {
    out: `${old ? 'Completada' : 'Apuntada'} la noche del ${line(n)}${lost.length ? `\nNO se ha guardado (fuera de rango): ${lost.join(', ')}.` : ''}\n${summary(st)}`,
    changed: true, night: k, did: `😴 Noche ${old ? 'completada' : 'apuntada'}: ${text(n)}`,
  };
}
export function remove(st, ref) {
  const n = all(st).find(x => x.id === ref || x.day === ref);
  if (!n) return { out: 'No hay ninguna noche apuntada ese día.', error: true };
  st.sleep = all(st).filter(x => x !== n);
  return { out: `Borrada la noche del ${n.day}.`, changed: true, did: `Noche del ${n.day} borrada`, day: n.day };
}

// ---------- Para el entrenador ----------
const avg = (l, f) => { const v = l.map(f).filter(x => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
const ago = n => daysBetween(n.day, dayKey());
export function trend(st) {
  const week = all(st).filter(n => ago(n) < 7), before = all(st).filter(n => ago(n) >= 7 && ago(n) < 35);
  return { nights: week.length, minutes: avg(week, n => n.minutes), score: avg(week, n => n.score), usualMinutes: avg(before, n => n.minutes), usualScore: avg(before, n => n.score) };
}
export function summary(st) {
  const t = trend(st);
  if (!t.nights) return 'Sin noches apuntadas en los últimos 7 días.';
  const usual = [t.usualMinutes && hm(t.usualMinutes), t.usualScore != null && `puntuación ${t.usualScore}`].filter(Boolean).join(', ');
  return `Últimos 7 días: ${t.nights} ${t.nights === 1 ? 'noche' : 'noches'}${t.minutes ? `, media ${hm(t.minutes)}` : ''}${t.score != null ? `, puntuación media ${t.score}` : ''}.${usual ? ` Las 4 semanas anteriores: ${usual}.` : ''}`;
}
export function promptText(st) {
  if (!all(st).length) return '(ninguna apuntada)';
  const recent = all(st).filter(n => ago(n) < 7);
  return `${summary(st)}\n${recent.map(line).join('\n')}`;
}
export const fullText = st => (all(st).length ? `${summary(st)}\n${all(st).slice(-120).map(line).join('\n')}` : 'Sin noches apuntadas.');

// Resumen de un mes para el diario: { nights, minutes, score, best }
export function month(st, ym) {
  const l = all(st).filter(n => n.day.startsWith(ym));
  if (!l.length) return null;
  const best = [...l].sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || (b.minutes || 0) - (a.minutes || 0))[0];
  return { nights: l.length, minutes: avg(l, n => n.minutes), score: avg(l, n => n.score), best };
}

// ---------- Sin IA: «he dormido 7 horas y media, puntuación 82, REM 1 hora 30, 2 despertares» ----------
const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const WORDS = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, quince: 15, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50 };
const N = `(\\d+(?:[.,]\\d+)?|${Object.keys(WORDS).join('|')})`;
const num = s => (s in WORDS ? WORDS[s] : Number(s.replace(',', '.')));
// «7 horas y 20», «7h20», «7 horas y media», «45 minutos», «1:30»
function duration(t) {
  let m = t.match(new RegExp(`^\\s*(?:de\\s+|en\\s+)?${N}\\s*(?:horas?|h)(?![a-z])(?:\\s*(?:y\\s+)?(media|cuarto|${N.slice(1, -1)})(?:\\s*(?:minutos?|min)(?![a-z]))?)?`));
  if (m) {
    const h = num(m[1]), extra = m[2] === 'media' ? 30 : m[2] === 'cuarto' ? 15 : m[2] ? num(m[2]) : 0;
    return Number.isFinite(h) && Number.isFinite(extra) && extra < 60 ? Math.round(h * 60 + extra) : null;
  }
  m = t.match(new RegExp(`^\\s*(?:de\\s+|en\\s+)?${N}\\s*(?:minutos?|min)(?![a-z])`));
  if (m) return Math.round(num(m[1]));
  m = t.match(/^\s*(?:de\s+)?(\d{1,2})[:.](\d{2})\b/);
  return m ? +m[1] * 60 + +m[2] : null;
}
const after = (t, re) => { const m = t.match(re); return m ? t.slice(m.index + m[0].length) : null; };
export function parse(raw) {
  const t = plain(raw);
  if (/[?¿]/.test(t) || !/(dormid|dormi|sueno|noche|despert|rem\b|puntuacion)/.test(t)) return null;
  const out = {};
  const slept = after(t, /(?:he dormido|dormi|dormido|sueno total|horas de sueno|total)\s*(?:unas?\s+|solo\s+|casi\s+)?/);
  if (slept != null) { const v = duration(slept); if (v) out.minutes = v; }
  const score = t.match(new RegExp(`(?:puntuacion|nota|score)(?:\\s+de(?:l)?(?:\\s+sueno)?)?\\s*(?:de\\s+|:\\s*)?${N}`));
  if (score) out.score = Math.round(num(score[1]));
  for (const [f, re] of [['deep', /(?:sueno\s+)?profundo\s*(?:de\s+|:\s*)?/], ['light', /(?:sueno\s+)?ligero\s*(?:de\s+|:\s*)?/], ['rem', /(?:sueno\s+)?\brem\b\s*(?:de\s+|:\s*)?/], ['awake', /despierto\s*(?:de\s+|:\s*)?/]]) {
    const rest = after(t, re), v = rest != null && duration(rest);
    if (v) out[f] = v;
  }
  const wakes = t.match(new RegExp(`${N}\\s+(?:despertares|veces)`)) || t.match(new RegExp(`(?:despertares|me he despertado|me desperte)\\s*(?::\\s*)?${N}(?!\\s*(?:horas?|h|min))`));
  if (wakes && /despert/.test(t)) out.wakes = Math.round(num(wakes[1]));
  else if (/sin despertar(me|se)?|ningun despertar|0 despertares/.test(t)) out.wakes = 0;
  const got = clean(out);
  return got.minutes != null || got.score != null ? got : null;
}

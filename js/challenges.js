// Retos diarios: un objetivo de repeticiones al día (100 flexiones, 50 dominadas…) que se va
// sumando a ratos. Cada día se guarda con su fecha, así que el contador empieza de cero a medianoche
// sin perder nada. Las medallas viven dentro del reto: si se borra el reto, se van con él.
// Van aparte de las sesiones: no tocan XP, niveles, récords ni la racha de entrenos.
import { dayKey, daysBetween, uid } from './coach.js';

// Estado: { id, name, icon, goal, base, createdAt, days: { 'AAAA-MM-DD': { goal, adds: [10, 25] } }, medals: { id: fecha } }
// base: objetivo con el que se creó; fija las medallas de repeticiones aunque luego cambies el objetivo.
const build = (id, name, icon, goal) => ({ id, name, icon, goal, base: goal, createdAt: new Date().toISOString(), days: {}, medals: {} });
export const defaults = () => [build('flexiones', 'Flexiones', '💪', 100), build('dominadas', 'Dominadas', '🧗', 50), burpees()];
// Se estrenó después que los otros dos: a quien ya tenía retos se le añade una sola vez (js/store.js)
export const burpees = () => build('burpees', 'Burpees', '⚡', 30);

export const IDEAS = [['Flexiones', 100], ['Dominadas', 50], ['Sentadillas', 100], ['Fondos', 50], ['Abdominales', 100], ['Burpees', 30]];
export const QUICK = [5, 10, 15, 20, 25]; // como los discos de un gimnasio
export const MAX_GOAL = 5000, MAX_ADD = 2000, MAX_CHALLENGES = 10;

const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
const ICONS = [[/flexion|push/, '💪'], [/dominada|pull|remo/, '🧗'], [/sentadilla|zancada|squat|pierna/, '🦵'], [/fondo|dips/, '🔻'], [/abdominal|crunch|core/, '🎯'], [/burpee|salto|comba/, '⚡']];
const iconFor = name => ICONS.find(([re]) => re.test(plain(name)))?.[1] || '🔥';
// Ficha (js/exinfo.js) cuyo muñeco hace el ejercicio del reto
const FIGS = [[/flexion|push/, 'push3'], [/dominada|pull/, 'pull5'], [/remo/, 'pull2'], [/sentadilla|squat/, 'legs1'], [/zancada/, 'legs2'], [/fondo|dips/, 'dips4'], [/abdominal|crunch/, 'core4b'], [/burpee/, 'burpee'], [/salto/, 'legs4']];
export const figId = c => FIGS.find(([re]) => re.test(plain(c.name)))?.[1] || null;
export const num = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

export const all = st => st.challenges || [];
export const find = (st, id) => all(st).find(c => c.id === id) || null;
const sum = adds => adds.reduce((n, x) => n + x, 0);

// Lo hecho un día. El objetivo es el que había ese día; hoy, siempre el actual
export function day(c, k = dayKey()) {
  const e = c.days[k];
  const n = e ? sum(e.adds) : 0;
  const goal = k === dayKey() ? c.goal : e?.goal || c.goal;
  return { k, n, goal, adds: e?.adds || [], met: n >= goal, pct: Math.min(1, n / goal), extra: Math.max(0, n - goal), left: Math.max(0, goal - n) };
}

export function stats(c) {
  const today = dayKey();
  const days = Object.keys(c.days).sort().map(k => day(c, k));
  let run = 0, best = 0, prev = null;
  for (const d of days) {
    if (!d.met) continue;
    run = prev && daysBetween(prev, d.k) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d.k;
  }
  // Hoy aún está en juego: la racha sigue viva si ayer cumpliste
  const streak = prev && daysBetween(prev, today) <= 1 ? run : 0;
  const top = days.reduce((t, d) => (d.n > (t?.n || 0) ? d : t), null);
  return { total: days.reduce((n, d) => n + d.n, 0), met: days.filter(d => d.met).length, streak, best, top, double: days.some(d => d.n >= d.goal * 2) };
}

// ---------- Medallas ----------
const REPS = [[10, '🔢', 'bronze', 'Primer montón'], [50, '📈', 'silver', 'Suma y sigue'], [100, '🏔️', 'gold', 'Montaña'], [250, '🌋', 'gold', 'Fuera de escala']];
export function medals(c) {
  const list = [
    { id: 'd1', icon: '🤝', tier: 'bronze', name: 'Reto aceptado', desc: 'Cumple el reto un día.', of: 'met', need: 1 },
    { id: 'd10', icon: '📌', tier: 'bronze', name: 'Palabra cumplida', desc: 'Cumple el reto 10 días.', of: 'met', need: 10 },
    { id: 'd30', icon: '📜', tier: 'silver', name: 'Compromiso serio', desc: 'Cumple el reto 30 días.', of: 'met', need: 30 },
    { id: 'd100', icon: '🎖️', tier: 'gold', name: 'Palabra de honor', desc: 'Cumple el reto 100 días.', of: 'met', need: 100 },
    { id: 's3', icon: '🔥', tier: 'bronze', name: 'Tres de tres', desc: '3 días seguidos cumpliendo.', of: 'best', need: 3 },
    { id: 's7', icon: '⚡', tier: 'silver', name: 'Semana entera', desc: '7 días seguidos cumpliendo.', of: 'best', need: 7 },
    { id: 's30', icon: '🛡️', tier: 'gold', name: 'Mes de hierro', desc: '30 días seguidos cumpliendo.', of: 'best', need: 30 },
    { id: 's100', icon: '👑', tier: 'gold', name: 'Cien sin fallar', desc: '100 días seguidos cumpliendo.', of: 'best', need: 100 },
    ...REPS.map(([x, icon, tier, name]) => ({ id: `t${x}`, icon, tier, name, desc: `${num(c.base * x)} ${c.name.toLowerCase()} en total.`, of: 'total', need: c.base * x })),
    { id: 'x2', icon: '🚀', tier: 'silver', name: 'El doble', desc: 'Haz el doble del objetivo en un día.', of: 'double', need: 1 },
  ];
  const s = stats(c);
  return list.map(m => { const now = Number(s[m.of]); return { ...m, now: Math.min(now, m.need), ok: now >= m.need, date: c.medals[m.id] || null }; });
}
export const won = c => medals(c).filter(m => m.date).length;
// La que tiene más cerca
export const nextMedal = c => medals(c).filter(m => !m.date).sort((a, b) => b.now / b.need - a.now / a.need)[0] || null;

// Da las medallas ganadas y retira las que una corrección haya dejado sin base
function settle(c) {
  const fresh = [];
  for (const m of medals(c)) {
    if (m.ok && !m.date) { c.medals[m.id] = new Date().toISOString(); fresh.push({ ...m, name: `${c.name}: ${m.name}` }); }
    else if (!m.ok && m.date) delete c.medals[m.id];
  }
  return fresh;
}

// ---------- Cambios ----------
const fail = out => ({ out, error: true });
const okInt = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const badDay = k => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || Number.isNaN(Date.parse(`${k}T12:00`)) || dayKey(`${k}T12:00`) !== k) return 'Fecha no válida: usa AAAA-MM-DD.';
  return k > dayKey() ? 'Ese día aún no ha llegado.' : null;
};
const dayText = k => { const n = daysBetween(k, dayKey()); return n === 0 ? 'hoy' : n === 1 ? 'ayer' : new Date(`${k}T12:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' }); };

// change(adds) devuelve las cantidades nuevas del día; what(c) cuenta el cambio
function edit(st, id, k, change, what) {
  const c = find(st, id);
  if (!c) return fail('No existe ese reto.');
  const bad = badDay(k);
  if (bad) return fail(bad);
  const before = day(c, k);
  const adds = change(before.adds);
  if (adds.length) c.days[k] = { goal: before.goal, adds }; else delete c.days[k];
  const fresh = settle(c);
  const now = day(c, k);
  return {
    c, now, medals: fresh, justMet: !before.met && now.met, changed: true,
    did: `${c.icon} ${what(c)} · ${dayText(k)} ${num(now.n)}/${num(now.goal)}${fresh.map(m => ` · 🏅 ${m.name}`).join('')}`,
    out: `${what(c)}. Día ${k}: ${now.n} de ${now.goal}${now.met ? ', reto cumplido' : ''}.${fresh.length ? ` Medallas nuevas: ${fresh.map(m => m.name).join(', ')}.` : ''}\n${line(c)}`,
  };
}

export function add(st, id, n, k = dayKey()) {
  if (!okInt(n, 1, MAX_ADD)) return fail(`Escribe una cantidad entre 1 y ${num(MAX_ADD)}.`);
  return edit(st, id, k, a => [...a, n], c => `+${n} ${c.name.toLowerCase()}`);
}
export const removeAdd = (st, id, i, k = dayKey()) => edit(st, id, k, a => a.filter((_, j) => j !== i), c => `${c.name}: cantidad quitada`);
export function setTotal(st, id, n, k = dayKey()) {
  if (!okInt(n, 0, 10000)) return fail('Cantidad no válida.');
  return edit(st, id, k, () => (n ? [n] : []), c => `${c.name}: total corregido`);
}

// «10 flexiones para el reto», «apunta 20 flexiones y 5 dominadas»… → [{ id, n }]. Solo si la frase
// entera va de eso; ante cualquier palabra de más (ayer, quita, rutina…) devuelve null y decide el entrenador.
const WORDS = { cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, veinte: 20, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50, cien: 100 };
const FILL = new Set('he hecho hice acabo de hacer suma sumame sumale sumar anade anademe agrega agregame agregar apunta apuntame apuntar pon ponme mete registra registrame para el al a la los las del en mi reto retos diario diarios mas otras otros y e hoy ahora repeticiones reps por favor porfa oye coach vale venga'.split(' '));
export function parseAdd(st, text, needReto = false) {
  const t = plain(text).replace(/[^a-z0-9]+/g, ' ').trim();
  const said = /\bretos?\b/.test(t);
  if (!t || (needReto && !said) || /\bretos?( diarios?)? de (\d|[a-z]+ (flex|domi))/.test(t)) return null;
  const nums = [], ids = [];
  for (const w of t.split(' ')) {
    const n = /^\d+$/.test(w) ? +w : WORDS[w];
    if (n) { nums.push(n); continue; }
    const c = all(st).find(x => { const stem = plain(x.name).split(' ')[0].replace(/(es|s)$/, ''); return w.startsWith(stem) && w.length - stem.length <= 2; });
    if (c) { if (ids[ids.length - 1] !== c.id) ids.push(c.id); } else if (!FILL.has(w)) return null;
  }
  if (said && !ids.length && all(st).length === 1) ids.push(all(st)[0].id);
  if (!nums.length || nums.length !== ids.length || new Set(ids).size !== ids.length || nums.some(n => !okInt(n, 1, MAX_ADD))) return null;
  return ids.map((id, i) => ({ id, n: nums[i] }));
}

export function saveChallenge(st, { id, name, goal }) {
  const old = id ? find(st, id) : null;
  if (id && !old) return fail('No existe ese reto.');
  const label = String(name ?? old?.name ?? '').trim().replace(/\s+/g, ' ');
  const daily = goal ?? old?.goal;
  if (label.length < 2 || label.length > 24) return fail('Ponle un nombre de 2 a 24 letras.');
  if (!okInt(daily, 1, MAX_GOAL)) return fail(`El objetivo diario va de 1 a ${num(MAX_GOAL)}.`);
  if (all(st).some(c => c !== old && plain(c.name) === plain(label))) return fail(`Ya tienes un reto de ${label.toLowerCase()}.`);
  if (!old && all(st).length >= MAX_CHALLENGES) return fail(`Como mucho, ${MAX_CHALLENGES} retos a la vez.`);
  const nice = label[0].toUpperCase() + label.slice(1);
  let c = old;
  if (old) {
    Object.assign(old, { name: nice, icon: iconFor(nice), goal: daily });
    const t = old.days[dayKey()];
    if (t) t.goal = daily;
    settle(old);
  } else {
    c = build(uid(), nice, iconFor(nice), daily);
    st.challenges = [...all(st), c];
  }
  return { c, changed: true, out: `Reto ${old ? 'actualizado' : 'creado'}. ${line(c)}`, did: `${c.icon} Reto ${old ? 'actualizado' : 'nuevo'}: ${num(c.goal)} ${nice.toLowerCase()} al día` };
}

export function remove(st, id) {
  const c = find(st, id);
  if (!c) return fail('No existe ese reto.');
  st.challenges = all(st).filter(x => x !== c);
  return { changed: true, out: `Reto de ${c.name.toLowerCase()} borrado, con su historial y sus medallas.`, did: `Reto borrado: ${c.name}` };
}

// Reiniciar progreso: los retos siguen, con contadores y medallas a cero
export const restart = st => all(st).map(c => build(c.id, c.name, c.icon, c.goal));

// Cantidad del botón rápido: la última que usaste
export function lastAdd(c) {
  const k = Object.keys(c.days).sort().pop();
  return k ? c.days[k].adds[c.days[k].adds.length - 1] : 10;
}

// Mes en semanas que empiezan en lunes; null = hueco
export function month(c, ym) {
  const [y, m] = ym.split('-').map(Number);
  const gap = (new Date(y, m - 1, 1).getDay() + 6) % 7;
  const days = [...Array(new Date(y, m, 0).getDate())].map((_, i) => day(c, `${ym}-${String(i + 1).padStart(2, '0')}`));
  return { cells: [...Array(gap).fill(null), ...days], total: days.reduce((n, d) => n + d.n, 0), met: days.filter(d => d.met).length };
}
export const firstMonth = c => [dayKey(c.createdAt), ...Object.keys(c.days)].sort()[0].slice(0, 7);

// ---------- Para el entrenador ----------
export function line(c) {
  const t = day(c), s = stats(c);
  return `[${c.id}] ${c.name}, objetivo ${c.goal} al día. Hoy ${t.n}${t.met ? ' (cumplido)' : `, le faltan ${t.left}`}. Racha ${s.streak} días (mejor ${s.best}), ${s.met} días cumplidos, ${s.total} en total, ${won(c)} medallas.`;
}
export const promptText = st => all(st).map(line).join('\n') || '(ninguno)';
export const fullText = st => all(st).map(c => {
  const ks = Object.keys(c.days).sort().slice(-60);
  return `${line(c)}\nMedallas: ${medals(c).filter(m => m.date).map(m => m.name).join(', ') || 'ninguna'}.\nDías: ${ks.map(k => { const d = day(c, k); return `${k}: ${d.n}/${d.goal}`; }).join('; ') || 'sin registros'}`;
}).join('\n\n') || 'No tiene retos diarios.';

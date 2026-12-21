// Lo propio de cada deporte: qué datos guarda, qué pregunta la app cuando faltan y qué se suma al mes.
import { dayKey } from './coach.js';

const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const cap = s => s[0].toUpperCase() + s.slice(1);
const OTHER = /basket|baloncesto|tenis|voley|balonmano|hockey|rugby|sala de/;
export function kindOf(sport) {
  const t = plain(sport);
  if (/padel/.test(t)) return 'padel';
  if (/futbol|futsal|futbito/.test(t) || (/pachanga/.test(t) && !OTHER.test(t))) return 'football';
  if (/spinning|ciclo ?indoor/.test(t)) return 'spinning';
  if (/hiit|tabata/.test(t)) return 'hiit';
  return 'other';
}

// ---------- Datos ----------
// En pádel solo hay partidos amistosos y clases; en fútbol, pachangas y competición
export const MODES = { padel: { match: 'Partido amistoso', class: 'Clase' }, football: { casual: 'Pachanga', competition: 'Competición' } };
export const RESULTS = { won: 'Ganado', lost: 'Perdido', drawn: 'Empatado' };
const int = (a, b) => v => (Number.isInteger(v) && v >= a && v <= b ? v : undefined);
const text = n => v => (typeof v === 'string' && v.trim() ? v.replace(/\s+/g, ' ').trim().slice(0, n) : undefined);
const names = n => v => { const l = Array.isArray(v) ? v.map(text(30)).filter(Boolean).slice(0, n) : []; return l.length ? l : undefined; };
const pair = max => v => (Array.isArray(v) && v.length === 2 && v.every(x => int(0, max)(x) !== undefined) ? [...v] : undefined);
const CLEAN = {
  mode: text(20), result: v => (RESULTS[v] ? v : undefined),
  partners: names(10), rivals: names(4), teacher: text(30), title: text(40), topic: text(60), round: text(40), position: text(30),
  sets: v => { const l = Array.isArray(v) ? v.map(pair(30)).filter(Boolean).slice(0, 5) : []; return l.length ? l : undefined; },
  score: pair(99), goals: int(0, 50), assists: int(0, 50), rating: int(1, 5),
  km: v => (typeof v === 'number' && v > 0 && v <= 500 ? Math.round(v * 100) / 100 : undefined),
  watts: int(1, 2000), rounds: int(1, 200), work: int(1, 3600), rest: int(0, 3600), exercises: names(12),
  pulse: int(30, 240), pulseMax: int(30, 240), kcal: int(1, 10000),
};
export const FIELDS = Object.keys(CLEAN);
const COMMON = ['pulse', 'pulseMax', 'kcal'];
const OWN = {
  'padel:match': ['mode', 'sets', 'result', 'partners', 'rivals'], 'padel:class': ['mode', 'topic', 'teacher'], 'padel:': ['mode'],
  'football:competition': ['mode', 'score', 'result', 'rivals', 'round', 'goals', 'assists', 'position'],
  'football:casual': ['mode', 'score', 'result', 'partners', 'rivals', 'goals', 'assists', 'position'], 'football:': ['mode', 'score', 'result', 'partners', 'rivals', 'goals', 'assists', 'position'],
  'spinning:': ['rating', 'teacher', 'title', 'km', 'watts'], 'hiit:': ['rounds', 'work', 'rest', 'exercises', 'teacher'], 'other:': ['km', 'partners', 'title', 'teacher', 'result', 'rating'],
};
export const fieldsFor = (kind, mode) => [...(OWN[`${kind}:${mode || ''}`] || OWN[`${kind}:`]), ...COMMON];

// Acepta las formas en que puede llegar un dato («6-3», { a: 6, b: 3 }, "140", «Marta y Luis») y lo pasa a la suya
const NUMERIC = ['goals', 'assists', 'rating', 'km', 'watts', 'rounds', 'work', 'rest', 'pulse', 'pulseMax', 'kcal'];
const toPair = x => (typeof x === 'string' ? pairs(x)[0] : x && typeof x === 'object' && !Array.isArray(x) ? Object.values(x) : x);
const numeric = l => (Array.isArray(l) ? l.map(n => (typeof n === 'string' && n.trim() !== '' ? Number(n) : n)) : l);
function shape(f, x) {
  if (x == null) return x;
  if (NUMERIC.includes(f)) return typeof x === 'string' && x.trim() ? Number(x.trim().replace(',', '.')) : x;
  if (['partners', 'rivals', 'exercises'].includes(f)) return typeof x === 'string' ? splitNames(x) : Array.isArray(x) ? x.map(n => (n && typeof n === 'object' ? n.name || n.nombre : n)) : x;
  if (f === 'score') return numeric(toPair(x));
  if (f === 'sets') { const l = typeof x === 'string' ? pairs(x) : Array.isArray(x) ? (x.length === 2 && x.every(n => typeof n === 'number') ? [x] : x) : x; return Array.isArray(l) ? l.map(s => numeric(toPair(s))) : l; }
  return x;
}
// Datos recibidos que no se han podido guardar, para decírselo al coach
export const lost = (sport, raw, saved) => FIELDS.filter(f => raw[f] != null && raw[f] !== '' && !(Array.isArray(raw[f]) && !raw[f].length) && saved[f] == null);

// Deja solo datos válidos y propios del deporte; deduce el tipo y el resultado cuando se puede
export function details(sport, raw) {
  const kind = kindOf(sport), d = {};
  for (const f of FIELDS) { const x = CLEAN[f](shape(f, raw[f])); if (x !== undefined) d[f] = x; }
  if (MODES[kind]) {
    if (!MODES[kind][d.mode]) delete d.mode;
    if (!d.mode && kind === 'padel') d.mode = d.sets || d.result || d.partners || d.rivals ? 'match' : d.topic || d.teacher ? 'class' : undefined;
    if (!d.mode && kind === 'football') d.mode = d.round ? 'competition' : /pachanga/.test(plain(sport)) ? 'casual' : undefined;
    if (!d.mode) delete d.mode;
  }
  const own = fieldsFor(kind, d.mode), out = Object.fromEntries(own.filter(f => d[f] !== undefined).map(f => [f, d[f]]));
  const r = fromScore(out);
  if (r) out.result = r;
  return out;
}
export function fromScore({ sets, score }) {
  const [a, b] = sets ? sets.reduce(([x, y], [p, q]) => [x + (p > q), y + (q > p)], [0, 0]) : score || [];
  return a == null ? null : a > b ? 'won' : a < b ? 'lost' : 'drawn';
}

// ---------- En palabras ----------
const list = l => (l.length > 1 ? `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}` : l[0]);
export const nameList = list;
export const n1 = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const dec = n => String(n).replace('.', ',');
export const setsText = s => s.map(x => x.join('-')).join(' ');
export const pace = a => { const s = Math.round((a.minutes * 60) / a.km); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const interval = a => [a.rounds && n1(a.rounds, 'ronda'), a.work && `${a.work} s fuerte${a.rest ? ` y ${a.rest} s suave` : ''}`].filter(Boolean).join(' de ');
export function summary(a) {
  const k = kindOf(a.sport);
  return [
    a.mode && MODES[k]?.[a.mode], a.title, a.topic && `de ${a.topic}`, a.round,
    a.result && `${RESULTS[a.result]}${a.sets ? ` ${setsText(a.sets)}` : a.score ? ` ${a.score.join('-')}` : ''}`,
    a.teacher && `profe: ${a.teacher}`, a.partners && `con ${list(a.partners)}`, a.rivals && `contra ${list(a.rivals)}`,
    a.goals != null && n1(a.goals, 'gol', 'goles'), a.assists != null && n1(a.assists, 'asistencia'), a.position,
    a.rating && `le gustó ${a.rating} de 5`, interval(a), a.exercises && list(a.exercises),
    a.km && `${dec(a.km)} km`, a.watts && `${a.watts} W`, a.pulse && `pulso medio ${a.pulse}`, a.pulseMax && `pulso máximo ${a.pulseMax}`, a.kcal && `${a.kcal} kcal`,
  ].filter(Boolean).join(', ');
}

// ---------- Preguntas ----------
const opt = (label, v = label) => ({ label, v });
const pairs = t => [...String(t).matchAll(/(\d{1,2})\s*[-–—/:]\s*(\d{1,2})/g)].map(m => [+m[1], +m[2]]);
const whole = t => { const m = String(t).trim().match(/^(\d{1,3})$/); return m ? +m[1] : null; };
export const splitNames = t => String(t).split(/\s*,\s*|\s+y\s+|\s+e\s+(?=[IH])/).map(x => x.trim()).filter(Boolean).map(cap);
const nameOf = f => t => (t.trim() ? { [f]: cap(t.trim()) } : null);

// Cada pregunta: when (¿toca?), opciones de un toque y cómo se lee lo escrito. read devuelve los campos o null
const Q = {
  mode: { ask: a => (kindOf(a.sport) === 'padel' ? '¿Partido o clase?' : '¿Pachanga o competición?'), options: a => Object.entries(MODES[kindOf(a.sport)]).map(([v, l]) => opt(l, v)), read: (t, a) => (MODES[kindOf(a.sport)][t] ? { mode: t } : null) },
  sets: { ask: () => '¿Cómo quedó el partido?', options: () => [opt('Ganamos', 'won'), opt('Perdimos', 'lost')], place: 'Sets: 6-4 6-3', done: a => a.result, read: t => (RESULTS[t] ? { result: t } : pairs(t).length ? { sets: pairs(t) } : null), help: 'Escribe los sets con los tuyos primero, como 6-4 6-3.' },
  partners: { ask: () => '¿Con quién jugaste?', options: (a, all) => recent(all, a, 'partners').map(x => opt(x)), place: 'Nombre', read: t => (splitNames(t).length ? { partners: splitNames(t) } : null) },
  topic: { ask: () => '¿De qué iba la clase?', options: (a, all) => [...new Set([...recent(all, a, 'topic').slice(0, 2), 'Volea', 'Bandeja', 'Remate', 'Salida de pared', 'Táctica'])].slice(0, 6).map(x => opt(x)), place: 'Otro tema', read: nameOf('topic') },
  score: { ask: () => '¿Cómo quedasteis?', options: () => [opt('Ganamos', 'won'), opt('Empatamos', 'drawn'), opt('Perdimos', 'lost')], place: 'Marcador: 4-2', done: a => a.result, read: t => (RESULTS[t] ? { result: t } : pairs(t).length === 1 ? { score: pairs(t)[0] } : null), help: 'Escribe el marcador con vuestros goles primero, como 4-2.' },
  goals: { ask: () => '¿Cuántos goles metiste?', options: () => ['0', '1', '2', '3', '4'].map(x => opt(x)), place: 'Más', num: true, read: t => (whole(t) != null ? { goals: whole(t) } : null) },
  assists: { ask: () => '¿Y asistencias?', options: () => ['0', '1', '2', '3'].map(x => opt(x)), place: 'Más', num: true, read: t => (whole(t) != null ? { assists: whole(t) } : null) },
  rating: { ask: () => '¿Cuánto te gustó la clase?', stars: true, options: () => [1, 2, 3, 4, 5].map(x => opt('★', String(x))), read: t => (/^[1-5]$/.test(t) ? { rating: +t } : null) },
  teacher: { ask: () => 'De las que hay que repetir. ¿Quién la daba?', when: a => a.rating >= 4, options: (a, all) => recent(all, a, 'teacher').map(x => opt(x)), place: 'Nombre', read: nameOf('teacher') },
  title: { ask: () => '¿Cómo se llamaba la sesión?', when: a => a.rating >= 4, options: (a, all) => recent(all, a, 'title').map(x => opt(x)), place: 'Nombre de la sesión', read: nameOf('title') },
  work: { ask: () => '¿Qué intervalos? Trabajo y descanso', options: () => ['20/10', '30/15', '40/20', '45/15'].map(x => opt(`${x} s`, x)), place: 'Otros: 50/10', read: t => (pairs(t).length === 1 && pairs(t)[0][0] ? { work: pairs(t)[0][0], rest: pairs(t)[0][1] } : null), help: 'Escríbelo en segundos, como 40/20.' },
  rounds: { ask: () => '¿Cuántas rondas en total?', options: () => ['8', '12', '16', '20', '24'].map(x => opt(x)), place: 'Otra cifra', num: true, read: t => (whole(t) ? { rounds: whole(t) } : null) },
  level: { ask: () => '¿Cómo de intenso fue?', options: () => [opt('Suave', '1'), opt('Medio', '2'), opt('Intenso', '3')], read: t => (/^[1-3]$/.test(t) ? { level: +t } : null) },
};
const PLAN = {
  'padel:': ['mode'], 'padel:match': ['sets', 'partners'], 'padel:class': ['topic'],
  'football:': ['mode'], 'football:competition': ['score', 'goals', 'assists'], 'football:casual': ['goals'],
  'spinning:': ['rating', 'teacher', 'title'], 'hiit:': ['work', 'rounds'], 'other:': [],
};
function recent(all, a, f) {
  const k = kindOf(a.sport), l = [...all].reverse().filter(x => x.id !== a.id && kindOf(x.sport) === k).flatMap(x => x[f] || []);
  return [...new Set(l)].slice(0, 4);
}
export function pending(a) {
  const asked = a.asked || [];
  if (asked.includes('*')) return [];
  return [...PLAN[`${kindOf(a.sport)}:${a.mode || ''}`], 'level'].filter(q => !asked.includes(q) && (Q[q].done ? !Q[q].done(a) : a[q] == null) && (!Q[q].when || Q[q].when(a)));
}
export function question(a, all = []) {
  const left = pending(a);
  if (!left.length) return null;
  const q = Q[left[0]];
  return { id: left[0], ask: q.ask(a), options: q.options(a, all), place: q.place || null, num: !!q.num, stars: !!q.stars, more: left.length > 1 };
}
// Campos que salen de una respuesta, o { error } con cómo escribirla
export function answer(a, id, value) {
  const got = Q[id]?.read(String(value ?? '').trim().slice(0, 120), a);
  return got || { error: Q[id]?.help || 'No lo he entendido. Escríbelo de otra forma.' };
}

// ---------- Datos que han quedado escritos en la nota ----------
const NAMES = '\\p{Lu}[\\p{L}]+(?:(?:,\\s*|\\s+[ye]\\s+)\\p{Lu}[\\p{L}]+)*';
const namesAfter = (re, t) => { const m = t.match(new RegExp(`(?<![\\p{L}])(?:${re})\\s+(${NAMES})`, 'u')); return m ? splitNames(m[1]) : undefined; };
export function fromNote(sport, note, mode) {
  const kind = kindOf(sport), raw = String(note || ''), t = plain(raw), out = {}, ps = pairs(raw);
  if (kind !== 'padel' && kind !== 'football') return out;
  if (kind === 'padel') {
    if (mode === 'class' || (/\bclase/.test(t) && !ps.length)) { out.mode = 'class'; const w = namesAfter('[Cc]on', raw); if (w) out.teacher = w[0]; return out; }
    if (ps.length && ps.length <= 5 && ps.every(p => Math.max(...p) >= 6 && Math.max(...p) <= 20)) out.sets = ps;
  } else {
    if (ps.length === 1) out.score = ps[0];
    const g = t.match(/(\d{1,2}|un|dos|tres) gol(?:es)?\b/); if (g) out.goals = NUMS[g[1]] || +g[1];
  }
  const w = namesAfter('[Cc]on|[Pp]areja(?:\\s+(?:fue|era|de|con))?|[Cc]ompañer[oa](?:\\s+(?:fue|era))?', raw), v = namesAfter('[Cc]ontra', raw);
  if (w) out.partners = w; if (v) out.rivals = v;
  return out;
}

// ---------- Sin IA: «pádel 90 minutos 6-3 6-4 con Marta» ----------
const NUMS = { un: 1, una: 1, dos: 2, tres: 3 };
export function minutesIn(raw) {
  const t = plain(raw);
  let m = t.match(/(\d{1,3})\s*(?:min|minutos?|')(?![a-z])/);
  const h = t.match(/(?:(\d{1,2}(?:[.,]\d+)?|un|una|dos|tres)\s*)?(?:horas?|h)(?![a-z])\s*(?:y\s*)?(media|cuarto|tres cuartos|\d{1,2})?/);
  if (/media hora/.test(t) && !/\d\s*h|horas/.test(t)) return 30;
  if (h && (h[1] || /\bhora y\b/.test(t))) {
    const base = h[1] ? NUMS[h[1]] || parseFloat(h[1].replace(',', '.')) : 1;
    return Math.round(base * 60) + (h[2] === 'media' ? 30 : h[2] === 'cuarto' ? 15 : h[2] === 'tres cuartos' ? 45 : +h[2] || 0);
  }
  return m ? +m[1] : null;
}
const SPORTS = [[/padel/, 'Pádel'], [/futbol sala|futsal/, 'Fútbol sala'], [/futbol 7/, 'Fútbol 7'], [/futbol|futbito|pachanga/, 'Fútbol'], [/spinning|ciclo ?indoor/, 'Spinning'], [/hiit|tabata/, 'HIIT']];
// Devuelve los datos, { sport, minutes: null } si falta la duración, o null si no cuenta un deporte ya hecho
export function parse(raw, today = dayKey()) {
  const t = plain(raw), s = SPORTS.find(([re]) => re.test(t));
  if (!s || OTHER.test(t) || /[?¿]/.test(raw) || /\b(manana|voy a|vamos a|quiero|tengo que|tocaria|me toca|no he|no fui|cancel|si juego|cuando)/.test(t)) return null;
  const minutes = minutesIn(raw), did = /\b(he |hemos |jugue|jugado|hice|hecho|fui|ayer|anteayer|hoy|acabo de)/.test(t);
  if (!minutes) return did ? { sport: s[1], minutes: null } : null;
  if (minutes > 900) return null;
  const kind = kindOf(s[1]), out = { sport: s[1], minutes }, ps = pairs(raw);
  const back = /\banteayer\b/.test(t) ? 2 : /\bayer\b/.test(t) ? 1 : 0;
  if (back) { const d = new Date(`${today}T12:00`); d.setDate(d.getDate() - back); out.date = dayKey(d); }
  if (/muy intens|a tope|\bintens[oa]|a muerte/.test(t)) out.level = 3; else if (/\bsuave|tranquil|flojit/.test(t)) out.level = 1;
  if (kind === 'padel') { if (/\bclase/.test(t)) out.mode = 'class'; else if (ps.length) out.sets = ps; else if (/partido/.test(t)) out.mode = 'match'; }
  if (kind === 'football') {
    out.mode = /pachanga/.test(t) ? 'casual' : /liga|competici|torneo|jornada/.test(t) ? 'competition' : undefined;
    if (ps.length === 1) out.score = ps[0];
    const g = t.match(/(\d{1,2}|un|dos|tres) gol(?:es)?\b/); if (g) out.goals = NUMS[g[1]] || +g[1];
  }
  if (kind === 'hiit' && ps.length === 1) { out.work = ps[0][0]; out.rest = ps[0][1]; }
  if (!out.result && !ps.length && kind !== 'spinning' && kind !== 'hiit' && out.mode !== 'class') { if (/\b(gane|ganado|ganamos|victoria)\b/.test(t)) out.result = 'won'; else if (/\b(perdi|perdido|perdimos|derrota)\b/.test(t)) out.result = 'lost'; }
  const who = String(raw).match(/\bcon\s+(\p{Lu}[\p{L}]+(?:(?:,\s*|\s+y\s+)\p{Lu}[\p{L}]+)*)/u);
  if (who) { if (kind === 'spinning' || out.mode === 'class') out.teacher = who[1]; else out.partners = splitNames(who[1]); }
  return out;
}

// ---------- Mes y momentos ----------
const wins = (l, r) => l.filter(a => a.result === r).length;
const sum = (l, f) => l.reduce((n, a) => n + (a[f] || 0), 0);
// Una línea por deporte: { icon lo pone la vista } sport, count, text
export function totals(all) {
  const groups = {};
  for (const a of all) { const k = kindOf(a.sport), id = k === 'other' ? plain(a.sport) : k; (groups[id] ||= { kind: k, sport: k === 'football' ? 'Fútbol' : k === 'padel' ? 'Pádel' : k === 'hiit' ? 'HIIT' : k === 'spinning' ? 'Spinning' : a.sport, list: [] }).list.push(a); }
  return Object.values(groups).sort((a, b) => b.list.length - a.list.length).map(({ kind, sport, list: l }) => {
    const time = `${sum(l, 'minutes')} minutos`, res = [wins(l, 'won') && n1(wins(l, 'won'), 'ganado'), wins(l, 'drawn') && n1(wins(l, 'drawn'), 'empatado'), wins(l, 'lost') && n1(wins(l, 'lost'), 'perdido')].filter(Boolean);
    if (kind === 'padel') {
      const cl = l.filter(a => a.mode === 'class').length, m = l.length - cl;
      return { sport, count: list([m && n1(m, 'partido'), cl && n1(cl, 'clase')].filter(Boolean)), text: res.length ? list(res) : time };
    }
    if (kind === 'football') {
      const g = [sum(l, 'goals') && n1(sum(l, 'goals'), 'gol', 'goles'), sum(l, 'assists') && n1(sum(l, 'assists'), 'asistencia')].filter(Boolean);
      return { sport, count: n1(l.length, 'partido'), text: [res.length && list(res), g.length && list(g)].filter(Boolean).join('; ') || time };
    }
    if (kind === 'spinning') {
      const best = [...l].reverse().filter(a => a.rating >= 4).sort((a, b) => b.rating - a.rating)[0];
      return { sport, count: n1(l.length, 'clase'), text: best?.title || best?.teacher ? `La mejor, ${[best.title, best.teacher && `con ${best.teacher}`].filter(Boolean).join(' ')}` : time };
    }
    return { sport, count: n1(l.length, 'sesión', 'sesiones'), text: [time, sum(l, 'km') && `${dec(Math.round(sum(l, 'km') * 10) / 10)} km`].filter(Boolean).join(', ') };
  });
}
export const favourites = all => [...all].reverse().filter(a => kindOf(a.sport) === 'spinning' && a.rating === 5 && (a.title || a.teacher))
  .filter((a, i, l) => l.findIndex(b => plain(`${b.title}|${b.teacher}`) === plain(`${a.title}|${a.teacher}`)) === i).slice(0, 2);

// all, por orden de fecha. Un partido sin resultado corta la racha: no se presume de lo que no se sabe
export function moments(all) {
  const out = [];
  for (const [kind, name] of [['padel', 'pádel'], ['football', 'fútbol']]) {
    let run = 0, first = true;
    for (const a of all.filter(x => kindOf(x.sport) === kind && x.mode !== 'class')) {
      const day = dayKey(a.date), add = (rank, icon, title, text) => out.some(m => m.day === day && m.title === title && m.name === name) || out.push({ name, day, kind: 'sport', icon, title, text, rank });
      run = a.result === 'won' ? run + 1 : 0;
      if (a.goals >= 3) add(1, '⚽', a.goals === 3 ? 'Triplete' : `${a.goals} goles`, a.goals === 3 ? 'Tres goles en un partido' : 'en un solo partido');
      if (run && first) { first = false; add(2, '🏆', 'Primera victoria', `apuntada al ${name}`); }
      if ([3, 5, 10].includes(run) || (run && run % 20 === 0)) add(run === 3 ? 3 : 1, '🔥', `${run} victorias seguidas`, `al ${name}`);
    }
  }
  return out;
}

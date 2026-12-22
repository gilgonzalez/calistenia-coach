// Voz de Bruno: texto que suena hablado y elección de la voz más natural del dispositivo.
// Sin dependencias del navegador: se prueba en Node.

const NUM = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'];
const ORD = ['primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava', 'novena', 'décima'];
export const ordinal = i => ORD[i] || `número ${i + 1}`;
const num = n => NUM[n] || String(n);

// Convierte texto de pantalla en texto para decir en voz alta
export function naturalize(text) {
  return String(text || '')
    .replace(/\p{Extended_Pictographic}(️|‍\p{Extended_Pictographic})*/gu, '')
    .replace(/[\u{1F1E6}-\u{1F1FF}️]/gu, '')
    .replace(/\*\*|__|[*_`#]/g, '')
    .replace(/[«»"“”]/g, '')
    .replace(/(\d)\.(\d)/g, '$1,$2')
    .replace(/\s*\/\s*kg\b/g, ' por kilo')
    .replace(/\s*\(([^)]*)\)\s*/g, (m, inner) => (inner.trim() ? `, ${inner.trim()}, ` : ' '))
    .replace(/\s*(→|->)\s*/g, ', ')
    .replace(/(\d+)\s*[×x]\s*(\d+)/g, '$1 series de $2')
    .replace(/(\d+(?:,\d+)?)\s*-\s*(\d+(?:,\d+)?)(?=\s*(g|kg|h|min|s|horas|días|semanas|minutos|segundos|reps|repeticiones)\b)/g, 'de $1 a $2')
    .replace(/(\d+)\s*\/\s*(\d+)/g, '$1 de $2')
    .replace(/(\d)\s*kg\b/g, '$1 kilos')
    .replace(/(\d)\s*g\b/g, '$1 gramos')
    .replace(/(\d)\s*h\b/g, '$1 horas')
    .replace(/(\d)\s*min\b/g, '$1 minutos')
    .replace(/(\d)\s*s\b/g, '$1 segundos')
    .replace(/\breps\b/g, 'repeticiones')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([,;:])(?=[,;:.!?])/g, '')
    .replace(/,\s*$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const ABBR = /(?:^|\s)(p|ej|etc|aprox|sr|sra|dr|núm|pág|vs)\.$/i;

// Trozos por frase (los navegadores cortan las frases largas y las pausas entre frases suenan más humanas)
export function splitSpeech(text, max = 220) {
  const t = String(text || '').trim();
  if (!t) return [];
  // corta tras . ! ? seguidos de espacio (no en decimales) y nunca tras abreviaturas
  const sentences = [];
  let acc = '';
  for (const piece of t.split(/(?<=[.!?])\s+/)) {
    acc = acc ? `${acc} ${piece}` : piece;
    if (!ABBR.test(acc)) { sentences.push(acc); acc = ''; }
  }
  if (acc) sentences.push(acc);
  const out = [];
  for (const s of sentences) {
    const pieces = s.length <= max ? [s] : cut(s, max);
    for (const p of pieces) {
      const last = out[out.length - 1];
      if (last && last.length < 40 && last.length + p.length + 1 <= max) out[out.length - 1] = `${last} ${p}`;
      else out.push(p);
    }
  }
  return out;
}
function cut(s, max) {
  const out = [];
  let cur = '';
  for (const w of s.split(/(?<=[,;:])\s+|\s+/)) {
    if (cur && cur.length + w.length + 1 > max) { out.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out;
}

// ---------- Elegir voz ----------
const plain = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
// Voces neuronales/mejoradas: Edge «Online (Natural)», iOS «mejorada/premium», Android «network», Google
const NATURAL = ['natural', 'neural', 'online', 'premium', 'enhanced', 'mejorada', 'network', 'wavenet', 'studio'];
// Voces de novedad o sintetizadores antiguos que suenan robóticos
const ROBOTIC = ['eddy', 'rocko', 'reed', 'grandpa', 'grandma', 'flo', 'sandy', 'shelley', 'compact', 'espeak', 'eloquence'];
const MALE = ['tomas', 'gonzalo', 'alonso', 'arnau', 'dario', 'emilio', 'federico', 'gerardo', 'alvaro', 'jorge', 'diego', 'juan', 'carlos', 'pablo', 'enrique', 'miguel', 'andres', 'antonio', 'raul', 'sergio', 'gerardo', 'jorge', 'male', 'hombre', 'masculin', 'es-es-x-eed', 'es-es-x-eef', 'es-us-x-esd', 'es-us-x-esf'];
const FEMALE = ['elena', 'ximena', 'salome', 'paloma', 'camila', 'valentina', 'renata', 'catalina', 'elvira', 'monica', 'paulina', 'marisol', 'lucia', 'helena', 'laura', 'esperanza', 'sabina', 'isabela', 'francisca', 'soledad', 'angelica', 'dalia', 'female', 'mujer'];

export function isMale(v) {
  if (!v) return false;
  const n = plain(`${v.name} ${v.voiceURI}`);
  if (FEMALE.some(f => n.includes(f))) return false;
  return MALE.some(m => (m === 'male' ? /(^|[^a-z])male([^a-z]|$)/.test(n) : n.includes(m)));
}

export const isFemale = v => !!v && FEMALE.some(f => plain(`${v.name} ${v.voiceURI}`).includes(f));

// female: el entrenador elegido es entrenadora (Raya, Kira): a igual calidad, voz femenina
export function voiceScore(v, female = false, langs = null) {
  const n = plain(`${v.name} ${v.voiceURI}`);
  let s = 0;
  if (NATURAL.some(k => n.includes(k))) s += 40;
  else if (n.includes('google')) s += 25; // voces en red de Chrome: decentes
  if (ROBOTIC.some(k => n.includes(k))) s -= 50;
  if (female ? isFemale(v) : isMale(v)) s += 10;
  const lang = String(v.lang || '').replace('_', '-').toLowerCase();
  const li = (langs || ['es-ES']).findIndex(l => lang === l.toLowerCase());
  if (li === 0) s += 12; else if (li > 0) s += 6;
  else if (lang === 'es-es') s += 2;
  return s;
}

// La mejor voz para una mascota: { female, langs }. La naturalidad pesa más que el acento.
export function bestVoice(voices, { female = false, langs = ['es-ES'] } = {}) {
  if (!voices?.length) return null;
  return [...voices].sort((a, b) => voiceScore(b, female, langs) - voiceScore(a, female, langs))[0];
}

// ---------- Frases del entreno ----------
const variant = (opts, rnd) => opts[Math.floor(rnd() * opts.length) % opts.length];

// Anuncio de una serie: { name, set (0..), sets, target, unit: 'reps'|'time', side?, prev? }
export function setLine({ name, set, sets, target, unit, side, prev }, rnd = Math.random) {
  const what = `${target} ${unit === 'time' ? 'segundos' : 'repeticiones'}${side ? ' por lado' : ''}`;
  if (set === 0) {
    const intro = sets > 1 ? `${num(sets)} series` : 'Una serie';
    const memo = prev ? ` La última vez hiciste ${prev}${unit === 'time' ? ' segundos' : ''}; a por ello.` : '';
    return `${name}. ${intro[0].toUpperCase()}${intro.slice(1)} de ${what}.${memo}`;
  }
  if (set >= ORD.length) return `Serie ${set + 1} de ${sets}. ${what}.`;
  if (set === sets - 1) return variant([`Última serie. ${what}, con todo.`, `Vamos con la última: ${what}.`, `Última. ${what}, y terminas.`], rnd);
  return variant([`${ordinal(set)[0].toUpperCase()}${ordinal(set).slice(1)} serie: ${what}.`, `Vamos con la ${ordinal(set)}. ${what}.`, `Serie ${set + 1} de ${sets}. ${what}.`], rnd);
}

export const lines = {
  go: ['¡Ya!', '¡Vamos!', '¡Dale!'],
  target: ['¡Objetivo cumplido! Si puedes, aguanta un poco más.', '¡Ahí está! Aguanta si puedes.', '¡Conseguido! Cada segundo extra suma.'],
  rest10: ['Diez segundos. Prepárate.', 'Quedan diez segundos.', 'Diez segundos y seguimos.'],
  countdown: ['Tres, dos, uno.'],
  start: ['Vamos allá. Empezamos con el calentamiento.', 'Venga, a calentar primero.', 'Empezamos. Primero, calentamiento.'],
};
export const line = (key, rnd = Math.random) => variant(lines[key], rnd);

// ---------- Dictado ----------
// El reconocimiento de voz del navegador no pone comas ni puntos, y «no, me encuentro bien» se queda en
// «no me encuentro bien». Lo único que conserva es el ritmo al que llegan las palabras: una pausa clara entre
// dos palabras se marca con una coma. Es una pista, no una certeza; el coach sabe que el texto viene dictado.
const word = w => plain(w).replace(/[^a-z0-9ñ]/g, '');
export function pauses(gap = 750) {
  let prev = [], changed = null;
  const cuts = new Set();
  return {
    // txt: la transcripción acumulada en cada resultado; now: milisegundos
    feed(txt, now) {
      const words = String(txt).trim().split(/\s+/).filter(Boolean);
      if (words.join(' ') === prev.join(' ')) return;
      // Solo si lo ya dicho sigue igual (la última palabra puede corregirse) y llegan palabras nuevas tras el silencio
      const kept = prev.slice(0, -1).every((w, i) => word(w) === word(words[i] || ''));
      if (changed != null && prev.length && words.length > prev.length && kept && now - changed >= gap) cuts.add(prev.length);
      prev = words; changed = now;
    },
    text: txt => punctuate(txt, cuts),
  };
}
export function punctuate(txt, cuts = []) {
  const words = String(txt).trim().split(/\s+/).filter(Boolean);
  for (const c of cuts) if (c > 0 && c < words.length && !/[,.;:!?¿¡]$/.test(words[c - 1])) words[c - 1] += ',';
  const out = words.join(' ');
  return out ? out[0].toUpperCase() + out.slice(1) : '';
}

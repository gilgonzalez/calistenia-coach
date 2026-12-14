// Memoria de Bruno: recuerda lo que le cuentas, aprende de tus check-ins y entrenos,
// hace seguimiento de tus molestias y te propone un foco de mejora cada día.
import { TRACKS, WEEKDAYS_LONG, GOALS } from './data.js';
import * as C from './coach.js';

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ\s.,-]/g, ' ').replace(/\s+/g, ' ').trim();
const today = () => C.dayKey();
const addDays = (n, d = new Date()) => { const x = new Date(d); x.setDate(x.getDate() + n); return C.dayKey(x); };
const uid = () => Math.random().toString(36).slice(2, 9);

export const ZONE_ART = { wrist: 'la muñeca', shoulder: 'el hombro', elbow: 'el codo', knee: 'la rodilla', lower_back: 'la zona lumbar', neck: 'el cuello', ankle: 'el tobillo' };
const you = v => v.toLowerCase().replace(/\bponerme\b/, 'ponerte');
export const ZONE_NAMES = { wrist: 'muñeca', shoulder: 'hombro', elbow: 'codo', knee: 'rodilla', lower_back: 'zona lumbar', neck: 'cuello', ankle: 'tobillo' };
const ZONE_RE = [[/muneca/, 'wrist'], [/hombro/, 'shoulder'], [/codo/, 'elbow'], [/rodilla/, 'knee'], [/(espalda|lumbar|riñon|rinon)/, 'lower_back'], [/cuello/, 'neck'], [/tobillo/, 'ankle']];
const zoneIn = t => (ZONE_RE.find(([re]) => re.test(t)) || [])[1];

export function mem(state) {
  if (!state.bruno) state.bruno = { facts: [], followups: [], asked: {}, qDate: null, focus: null, firstMet: new Date().toISOString(), talks: 0, lastOpen: null };
  return state.bruno;
}

// ---------- Hechos ----------
function upsert(state, f) {
  const m = mem(state);
  const ex = m.facts.find(x => x.cat === f.cat && x.key === f.key);
  const now = new Date().toISOString();
  if (ex) { Object.assign(ex, f, { updated: now, count: (ex.count || 1) + (f.inc ? 1 : 0) }); delete ex.inc; return ex; }
  const nf = { id: uid(), date: now, updated: now, count: 1, active: true, ...f };
  delete nf.inc;
  m.facts.push(nf);
  return nf;
}
export const facts = (state, cat) => mem(state).facts.filter(f => !cat || f.cat === cat);
export const fact = (state, cat, key) => mem(state).facts.find(f => f.cat === cat && f.key === key);
export function forget(state, id) { const m = mem(state); m.facts = m.facts.filter(f => f.id !== id); }

function addFollowup(state, zone, days = 2) {
  const m = mem(state);
  if (m.followups.some(f => f.zone === zone)) return;
  m.followups.push({ id: uid(), kind: 'pain', zone, due: addDays(days), created: today() });
}

// Aprende de lo que escribes en el chat. Devuelve lo que ha apuntado (para confirmártelo).
export function learnFromMessage(state, raw) {
  const t = norm(raw);
  const learned = [];
  let m;
  if ((m = raw.match(/^\s*(recuerda|apunta|acuérdate de|acuerdate de|no olvides)\s+(que\s+)?(.+)/i))) {
    upsert(state, { cat: 'note', key: uid(), text: m[3].trim().replace(/\.$/, '') });
    learned.push(`que ${m[3].trim().replace(/\.$/, '')}`);
    return learned;
  }
  const z = zoneIn(t);
  if (z && /(duele|dolor|molest|lesion|tendinitis|pinchazo|esguince|me he hecho dano)/.test(t)) {
    const f = upsert(state, { cat: 'pain', key: z, text: `Molestias en ${ZONE_NAMES[z]}`, active: true, last: today(), inc: true });
    addFollowup(state, z);
    learned.push(f.count > 1 ? `que tu ${ZONE_NAMES[z]} vuelve a dar guerra (${f.count}ª vez)` : `tu molestia de ${ZONE_NAMES[z]}; te preguntaré en un par de días`);
  }
  if (/(operad|operacion|rotura|me rompi|cirugia)/.test(t) && z) {
    upsert(state, { cat: 'pain', key: z, text: `Lesión antigua de ${ZONE_NAMES[z]}`, chronic: true, active: true });
    learned.push(`tu lesión antigua de ${ZONE_NAMES[z]}`);
  }
  if (/(estres|estresad|agobiad|ansiedad|mucho trabajo|mala racha|quemad)/.test(t)) {
    upsert(state, { cat: 'life', key: 'stress', text: 'Épocas de estrés o agobio', last: today(), inc: true });
    learned.push('que estás pasando una época de estrés');
  }
  if ((m = t.match(/duermo (unas |sobre |solo )?(\d{1,2}) horas/))) {
    upsert(state, { cat: 'sleep', key: 'hours', text: `Duerme unas ${m[2]} horas`, value: +m[2] });
    learned.push(`que duermes unas ${m[2]} horas`);
  } else if (/(duermo mal|insomnio|no duermo|duermo poco)/.test(t)) {
    upsert(state, { cat: 'sleep', key: 'bad', text: 'Suele dormir mal', inc: true });
    learned.push('que sueles dormir mal');
  }
  if ((m = t.match(/(entreno|prefiero entrenar|suelo entrenar|entrenare)\s+(por la |a la |al )?(manana|mediodia|tarde|noche)/))) {
    const w = { manana: 'por la mañana', mediodia: 'a mediodía', tarde: 'por la tarde', noche: 'por la noche' }[m[3]];
    upsert(state, { cat: 'schedule', key: 'time', text: `Entrena ${w}`, value: m[3] });
    learned.push(`que entrenas ${w}`);
  }
  if ((m = t.match(/(solo tengo|tengo|dispongo de) (\d{2}) min/))) {
    upsert(state, { cat: 'schedule', key: 'minutes', text: `Suele tener ${m[2]} minutos`, value: +m[2] });
    learned.push(`que sueles tener ${m[2]} minutos`);
  }
  if ((m = t.match(/(me encanta|me encantan|me gusta|me gustan|disfruto con|disfruto) (el |la |los |las |hacer )?(.{3,40})/)) && !/no me gust/.test(t)) {
    upsert(state, { cat: 'pref', key: 'like:' + m[3].trim(), text: `Le gusta: ${m[3].trim()}` });
    learned.push(`que te gusta ${m[3].trim()}`);
  }
  if ((m = t.replace(/ nada /, ' ').match(/(odio|no me gusta|no me gustan|detesto|me aburre|me aburren|no soporto) (el |la |los |las |hacer )?(.{3,40})/))) {
    upsert(state, { cat: 'pref', key: 'dislike:' + m[3].trim(), text: `No le gusta: ${m[3].trim()}` });
    learned.push(`que no te gusta ${m[3].trim()}`);
  }
  if (/(vegetarian|vegan|no como carne)/.test(t)) { upsert(state, { cat: 'diet', key: 'veg', text: 'Dieta vegetariana o vegana' }); learned.push('que no comes carne'); }
  if ((m = t.match(/(alergic[oa]|intolerante) (a |al |a la )?(\w+)/))) { upsert(state, { cat: 'diet', key: 'allergy:' + m[3], text: `Alergia/intolerancia: ${m[3]}` }); learned.push(`tu intolerancia a ${m[3]}`); }
  if ((m = t.match(/(quiero|me gustaria|mi sueno es|mi objetivo es) (conseguir |hacer |llegar a |lograr |aprender )?(.{4,60})/))) {
    upsert(state, { cat: 'goal', key: m[3].trim(), text: `Quiere: ${m[3].trim()}` });
    learned.push(`que quieres ${m[3].trim()}`);
  }
  if ((m = t.match(/(peso|pesaba|estoy en) (\d{2,3}([.,]\d)?) ?(kg|kilos)/))) {
    const w = parseFloat(m[2].replace(',', '.'));
    if (w > 30 && w < 250) { state.body.push({ date: new Date().toISOString(), weight: w }); learned.push(`tu peso: ${w} kg`); }
  }
  return learned;
}

// Aprende de cada check-in (antes de entrenar)
export function observeCheckin(state, ck) {
  for (const z of ck.pain || []) {
    upsert(state, { cat: 'pain', key: z, text: `Molestias en ${ZONE_NAMES[z]}`, active: true, last: today(), inc: true });
    addFollowup(state, z);
  }
}

// ---------- Preguntas para conocerte (una al día) ----------
export const QUESTIONS = [
  { id: 'why', q: '¿Por qué empezaste con la calistenia? Me ayuda a saber cómo empujarte.', every: 0, options: ['Ponerme en forma', 'Perder peso', 'Conseguir skills', 'Salud y espalda'],
    learn: (st, v) => { upsert(st, { cat: 'motivation', key: 'why', text: `Empezó para: ${you(v)}`, value: you(v) }); return `Me lo apunto: empezaste para ${you(v)}. Te lo recordaré los días que flojees.`; } },
  { id: 'sleep', q: '¿Cuántas horas sueles dormir entre semana?', every: 30, options: ['Menos de 6', '6-7', '7-8', 'Más de 8'],
    learn: (st, v) => { upsert(st, { cat: 'sleep', key: 'hours', text: `Duerme ${v.toLowerCase()} horas`, value: v }); return v === 'Menos de 6' ? 'Poco. Sin sueño no hay músculo: ese es el primer frente a mejorar.' : v === '6-7' ? 'Justito. Si consigues media hora más, lo vas a notar en la barra.' : 'Bien. El sueño es tu mejor suplemento, cuídalo.'; } },
  { id: 'hardest', q: '¿Qué parte te cuesta más ahora mismo?', every: 21, options: ['Empuje', 'Tirón', 'Piernas', 'Core'],
    learn: (st, v) => { const k = { Empuje: 'push', Tirón: 'pull', Piernas: 'legs', Core: 'core' }[v]; upsert(st, { cat: 'pref', key: 'weak', text: `Le cuesta más: ${v.toLowerCase()}`, value: k }); return `Vale. Le pondré especial atención a ${v.toLowerCase()} en tus focos diarios.`; } },
  { id: 'time', q: '¿A qué hora sueles poder entrenar?', every: 45, options: ['Mañana', 'Mediodía', 'Tarde', 'Noche'],
    learn: (st, v) => { const h = { Mañana: 8, Mediodía: 13, Tarde: 18, Noche: 21 }[v]; upsert(st, { cat: 'schedule', key: 'time', text: `Entrena por la ${v.toLowerCase()}`, value: v }); st.settings.reminderHour = h; return `Perfecto. He movido tus recordatorios a las ${h}:00 para que te pille a tiempo.`; } },
  { id: 'job', q: '¿Cómo es tu día a día?', every: 0, options: ['Sentado casi todo el día', 'De pie o en movimiento', 'Trabajo físico duro', 'Variable'],
    learn: (st, v) => { upsert(st, { cat: 'life', key: 'job', text: `Día a día: ${v.toLowerCase()}`, value: v }); return v.startsWith('Sentado') ? 'Entonces caderas y espalda alta van a estar rígidas: añadiré movilidad de cadera y torácica al calentamiento.' : v.startsWith('Trabajo físico') ? 'Ojo con la fatiga acumulada: si llegas reventado, dímelo en el check-in.' : 'Apuntado.'; } },
  { id: 'injury', q: '¿Arrastras alguna lesión o molestia antigua?', every: 0, options: ['Ninguna', 'Hombro', 'Rodilla', 'Espalda', 'Muñeca'],
    learn: (st, v) => { if (v === 'Ninguna') { upsert(st, { cat: 'pain', key: 'none', text: 'Sin lesiones antiguas', active: false }); return 'Genial. Vamos a mantenerlo así: calentamiento siempre.'; } const z = { Hombro: 'shoulder', Rodilla: 'knee', Espalda: 'lower_back', Muñeca: 'wrist' }[v]; upsert(st, { cat: 'pain', key: z, text: `Lesión antigua de ${ZONE_NAMES[z]}`, chronic: true, active: true }); return `Entendido. Añadiré trabajo preventivo de ${ZONE_NAMES[z]} a tus calentamientos y lo vigilaré.`; } },
  { id: 'food', q: '¿Qué tal comes, siendo sincero?', every: 30, options: ['Bastante bien', 'Regular', 'Mal, lo reconozco'],
    learn: (st, v) => { upsert(st, { cat: 'diet', key: 'quality', text: `Alimentación: ${v.toLowerCase()}`, value: v }); return v === 'Bastante bien' ? 'Así me gusta. Asegúrate de llegar a la proteína.' : 'Sin dramas: empezamos por una cosa. Proteína en cada comida. Solo eso, esta semana.'; } },
  { id: 'stress', q: '¿Cómo va tu nivel de estrés esta semana?', every: 7, options: ['Bajo', 'Normal', 'Alto'],
    learn: (st, v) => { upsert(st, { cat: 'life', key: 'stress_week', text: `Estrés reciente: ${v.toLowerCase()}`, value: v, last: today() }); return v === 'Alto' ? 'Entrenar te va a ayudar a soltarlo, pero esta semana prioriza dormir. Si llegas fundido, dímelo en el check-in y ajusto.' : 'Bien. Aprovecha para apretar.'; } },
  { id: 'enjoy', q: '¿Estás disfrutando los entrenos?', every: 14, options: ['Mucho', 'Normal', 'Poco'],
    learn: (st, v) => { upsert(st, { cat: 'motivation', key: 'enjoy', text: `Disfrute: ${v.toLowerCase()}`, value: v, last: today() }); return v === 'Poco' ? 'Gracias por la sinceridad. Los días que marques pocas ganas cambiaré el formato a pirámides y retos para romper la monotonía. Y si hay algún ejercicio que odies, dímelo.' : '¡Eso es lo que quiero oír!'; } },
];

export function nextQuestion(state) {
  const m = mem(state);
  if (m.qDate === today()) return null;
  return QUESTIONS.find(q => {
    const last = m.asked[q.id];
    if (!last) return true;
    return q.every && C.daysBetween(last, today()) >= q.every;
  }) || null;
}

export function answerQuestion(state, qid, value) {
  const m = mem(state);
  const q = QUESTIONS.find(x => x.id === qid);
  if (!q) return null;
  m.asked[qid] = today();
  m.qDate = today();
  return q.learn(state, value);
}

// ---------- Seguimiento de molestias ----------
export function dueFollowup(state) {
  return mem(state).followups.find(f => f.due <= today()) || null;
}

export function answerFollowup(state, id, v) {
  const m = mem(state);
  const f = m.followups.find(x => x.id === id);
  if (!f) return null;
  m.followups = m.followups.filter(x => x.id !== id);
  const pf = fact(state, 'pain', f.zone);
  const zn = ZONE_NAMES[f.zone];
  if (v === 'Mejor') {
    if (pf && !pf.chronic) pf.active = false;
    return `¡Me alegro! Seguimos, pero con calentamiento de ${zn} incluido unos días más.`;
  }
  m.followups.push({ ...f, id: uid(), due: addDays(3) });
  if (v === 'Igual') return `Vale. Sigue marcándolo en el check-in para que adapte los ejercicios. Si en una semana no mejora, que lo vea un fisioterapeuta. Te vuelvo a preguntar en unos días.`;
  return `Eso no me gusta. Si va a peor, para los ejercicios que lo cargan y pide cita con un fisioterapeuta o médico: yo no puedo diagnosticarte. Mientras, márcalo en el check-in y lo esquivo.`;
}

// ---------- Aprendizaje a partir de tu historial ----------
export function insights(state) {
  const ws = C.training(state);
  const out = [];
  const recent = ws.filter(w => C.daysBetween(C.dayKey(w.date), today()) <= 42);

  // Energía por día de la semana
  const byDay = {};
  recent.forEach(w => { if (w.checkin?.energy) { const d = new Date(w.date).getDay(); (byDay[d] = byDay[d] || []).push(w.checkin.energy); } });
  for (const [d, arr] of Object.entries(byDay)) {
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
    if (arr.length >= 2 && avg <= 2.5) out.push({ id: 'energy-' + d, icon: '🪫', day: +d, text: `Los ${WEEKDAYS_LONG[d]} sueles llegar con poca energía (media ${avg.toFixed(1)}/5).`, focus: 'energy' });
  }

  // Días planificados que sueles fallar
  const planned = state.profile.trainingDays;
  const missed = {};
  const created = state.profile.createdAt ? C.dayKey(state.profile.createdAt) : null;
  for (let i = 1; i <= 42; i++) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const k = C.dayKey(d);
    if (created && k < created) break;
    if (!planned.includes(d.getDay())) continue;
    const trained = ws.some(w => C.dayKey(w.date) === k || C.daysBetween(k, C.dayKey(w.date)) === 1);
    if (!trained) missed[d.getDay()] = (missed[d.getDay()] || 0) + 1;
  }
  for (const [d, n] of Object.entries(missed)) {
    if (n >= 3) out.push({ id: 'miss-' + d, icon: '📅', text: `Sueles fallar los ${WEEKDAYS_LONG[d]} (${n} veces en 6 semanas). Quizá ese día no te encaja: plantéate moverlo en tu perfil.`, focus: 'schedule' });
  }

  // Sueño
  const sleeps = recent.map(w => w.checkin?.sleep).filter(Boolean);
  if (sleeps.length >= 4 && sleeps.reduce((a, b) => a + b, 0) / sleeps.length <= 2.6) out.push({ id: 'sleep', icon: '😴', text: 'Llegas a menudo habiendo dormido mal. Es lo que más está frenando tu progreso ahora mismo.', focus: 'sleep' });

  // Molestias recurrentes
  const pains = {};
  recent.forEach(w => (w.checkin?.pain || []).forEach(z => { pains[z] = (pains[z] || 0) + 1; }));
  facts(state, 'pain').filter(f => f.active && f.key !== 'none').forEach(f => { pains[f.key] = Math.max(pains[f.key] || 0, f.chronic ? 2 : f.count || 1); });
  for (const [z, n] of Object.entries(pains)) if (n >= 2) out.push({ id: 'pain-' + z, icon: '🩹', zone: z, text: `Tu ${ZONE_NAMES[z]} se queja a menudo. Le estoy dando trabajo preventivo en cada calentamiento.`, focus: 'prehab' });

  // Esfuerzo
  const last5 = ws.slice(-5).flatMap(w => w.blocks.filter(b => b.rpe).map(b => b.rpe));
  if (last5.length >= 6) {
    const fail = last5.filter(r => r >= 10).length / last5.length;
    const avg = last5.reduce((a, b) => a + b, 0) / last5.length;
    if (fail > 0.3) out.push({ id: 'failure', icon: '⚠️', text: `En el ${Math.round(fail * 100)}% de tus ejercicios recientes vas al fallo. Progresarás más dejando 1-2 repeticiones en reserva.`, focus: 'rpe' });
    else if (avg <= 6.5) out.push({ id: 'easy', icon: '🪶', text: `Tus últimas sesiones te parecen fáciles (esfuerzo medio ${avg.toFixed(1)}/10). Puedes apretar más.`, focus: 'rpe' });
  }

  // Ejercicios que te saltas
  const skipped = {};
  ws.slice(-8).forEach(w => w.blocks.filter(b => b.skipped).forEach(b => { skipped[b.name] = (skipped[b.name] || 0) + 1; }));
  for (const [n, c] of Object.entries(skipped)) if (c >= 2) out.push({ id: 'skip-' + n, icon: '🚫', text: `Te has saltado «${n}» ${c} veces últimamente. Lo que evitas suele ser lo que más necesitas.`, focus: 'skip' });

  // Progresión por track
  const log = state.levelLog || [];
  const ups = {};
  log.filter(l => C.daysBetween(C.dayKey(l.date), today()) <= 42).forEach(l => { ups[l.track] = (ups[l.track] || 0) + 1; });
  const best = Object.entries(ups).sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] >= 2) out.push({ id: 'best', icon: '🚀', text: `${TRACKS[best[0]].name} es tu punto fuerte: ${best[1]} niveles en 6 semanas.`, positive: true });
  const stuck = Object.keys(state.struggle || {}).find(t => state.struggle[t] >= 2);
  if (stuck) out.push({ id: 'stuck-' + stuck, icon: '🧱', track: stuck, text: `En ${TRACKS[stuck].name.toLowerCase()} llevas varias sesiones lejos del objetivo.`, focus: 'track' });

  // Técnica repetida en vídeos
  const an = (state.analyses || []).slice(-6);
  const issueCount = {};
  an.forEach(a => (a.issues || []).forEach(i => { const k = `${a.name}|${i.title}`; issueCount[k] = (issueCount[k] || 0) + 1; }));
  for (const [k, n] of Object.entries(issueCount)) if (n >= 2) { const [name, title] = k.split('|'); out.push({ id: 'tech-' + k, icon: '📹', text: `En ${name} repites el mismo fallo: ${title.toLowerCase()}.`, focus: 'tech', name, title }); }

  return out;
}

// ---------- Foco de mejora del día ----------
const PREHAB = {
  wrist: { name: 'Fortalecimiento de muñecas (flexión y extensión con puño)', reps: 12, desc: 'Antebrazo apoyado en el muslo, abre y cierra el puño y mueve la muñeca arriba y abajo despacio. Con una botella de agua como peso si es fácil.' },
  shoulder: { name: 'Rotación externa con toalla', secs: 30, desc: 'Codos pegados al cuerpo a 90°, tira de una toalla hacia fuera con las dos manos sin dolor. Fortalece el manguito rotador.' },
  elbow: { name: 'Excéntricos de muñeca para el codo', reps: 12, desc: 'Antebrazo apoyado, palma hacia abajo, baja la mano lentamente en 4 s y súbela ayudándote con la otra mano.' },
  knee: { name: 'Isométrico de sentadilla en pared (corto)', secs: 30, desc: 'Espalda en la pared, rodillas a unos 60° (no bajes del todo). Sin dolor. Calienta el tendón rotuliano.' },
  lower_back: { name: 'Bird dog', reps: 8, side: true, desc: 'A cuatro patas, extiende brazo y pierna contrarios sin mover la cadera. Estabiliza la zona lumbar.' },
  neck: { name: 'Retracciones de barbilla', reps: 10, desc: 'Lleva la barbilla hacia atrás como haciendo papada, sin inclinar la cabeza. 2 s cada una.' },
  ankle: { name: 'Elevaciones de talón lentas', reps: 12, desc: 'De pie, sube a puntillas en 2 s y baja en 3 s.' },
};
const SITTING = { name: 'Movilidad de cadera y torácica (escritorio)', reps: 8, side: true, desc: 'Zancada con rodilla al suelo, aprieta el glúteo de atrás y gira el tronco hacia la pierna delantera abriendo el brazo al techo.' };

export function dailyFocus(state) {
  const m = mem(state);
  if (m.focus?.date === today()) return m.focus;
  const ins = insights(state);
  const by = f => ins.find(i => i.focus === f);
  const weak = fact(state, 'pref', 'weak')?.value;
  const goal = GOALS.find(g => g.id === state.profile?.goal);
  const cands = [];
  const p = by('prehab'); if (p) cands.push({ icon: '🩹', title: `Cuidar tu ${ZONE_NAMES[p.zone]}`, why: p.text, how: 'Haz el ejercicio preventivo del calentamiento con calma y marca cualquier molestia en el check-in.' });
  const tq = by('tech'); if (tq) cands.push({ icon: '📹', title: `Técnica en ${tq.name.toLowerCase()}`, why: tq.text, how: 'Antes de cada serie de ese ejercicio, repite mentalmente la corrección. Y grábate de nuevo esta semana.' });
  const r = by('rpe'); if (r) cands.push({ icon: r.id === 'failure' ? '🎯' : '🔥', title: r.id === 'failure' ? 'Dejar 1-2 repeticiones en reserva' : 'Apretar más', why: r.text, how: r.id === 'failure' ? 'Hoy termina cada serie cuando sientas que te quedan 2. Calidad por encima de todo.' : 'Hoy, si una serie te sobra, apunta las repeticiones reales: subiré los objetivos.' });
  const sk = by('skip'); if (sk) cands.push({ icon: '🚫', title: 'No saltarte nada', why: sk.text, how: 'Hoy completas todos los ejercicios, aunque sea con menos repeticiones.' });
  const sl = by('sleep'); if (sl) cands.push({ icon: '😴', title: 'Dormir mejor esta noche', why: sl.text, how: 'Pantallas fuera 30 minutos antes de dormir y a la cama a la misma hora.' });
  const sc = by('schedule'); if (sc) cands.push({ icon: '📅', title: 'Cumplir los días planificados', why: sc.text, how: 'Mira tu semana y bloquea la hora de entrenar en tu agenda como si fuera una reunión.' });
  const st = by('track'); if (st) cands.push({ icon: '🧱', title: `Desatascar ${TRACKS[st.track].name.toLowerCase()}`, why: st.text, how: 'Valora bajar un nivel en Progreso y hacerlo perfecto: retroceder para avanzar.' });
  if (weak) cands.push({ icon: '💪', title: `Mejorar tu ${TRACKS[weak].name.toLowerCase()}`, why: 'Me dijiste que es lo que más te cuesta.', how: `Hoy en ${C.exerciseFor(state, weak, state.levels[weak]).name.toLowerCase()} céntrate en la bajada lenta (3 s): ahí se construye la fuerza.` });
  if (goal?.track) { const ex = C.exerciseFor(state, goal.track, state.levels[goal.track]); cands.push({ icon: '🎯', title: `Tu objetivo: ${goal.name.toLowerCase()}`, why: `Tu ejercicio clave ahora es ${ex.name.toLowerCase()}.`, how: ex.cues?.[0] ? `La clave de hoy: ${ex.cues[0].toLowerCase()}.` : 'Máxima calidad en cada repetición.' }); }
  cands.push({ icon: '✨', title: 'Técnica impecable', why: 'Cada repetición perfecta cuenta más que dos regulares.', how: 'Hoy controla la bajada en 2 s en todos los ejercicios.' });
  // Rota entre candidatos para no repetir siempre el mismo
  const dayN = Math.floor(Date.now() / 864e5);
  const top = cands.slice(0, Math.min(cands.length, 3));
  const pickC = top[dayN % top.length];
  m.focus = { date: today(), ...pickC };
  return m.focus;
}

// ---------- Aplicar lo aprendido a la sesión ----------
export function applyMemory(state, session) {
  const notes = [];
  const zones = new Set();
  facts(state, 'pain').filter(f => f.active && PREHAB[f.key]).forEach(f => zones.add(f.key));
  insights(state).filter(i => i.zone && PREHAB[i.zone]).forEach(i => zones.add(i.zone));
  for (const z of zones) {
    session.warmup.push({ ...PREHAB[z] });
    notes.push(`tu ${ZONE_NAMES[z]} ha dado guerra: añado «${PREHAB[z].name.toLowerCase()}» al calentamiento`);
  }
  if (/^Sentado/.test(fact(state, 'life', 'job')?.value || '')) {
    session.warmup.push({ ...SITTING });
    notes.push('pasas el día sentado: añado movilidad de cadera y torácica');
  }
  const dow = new Date().getDay();
  const tired = insights(state).find(i => i.focus === 'energy' && i.day === dow);
  if (tired && session.checkin.energy >= 4) notes.push(`los ${WEEKDAYS_LONG[dow]} sueles llegar cansado, pero hoy vienes con energía: aprovéchalo`);
  const dislikes = facts(state, 'pref').filter(f => f.key.startsWith('dislike:')).map(f => norm(f.key.slice(8)));
  const hated = session.blocks.find(b => dislikes.some(d => d.length > 3 && norm(b.name).includes(d)));
  if (hated) notes.push(`sé que no te gusta ${hated.name.toLowerCase()}, pero es justo lo que te hace progresar`);
  if (notes.length) session.notes.push({ icon: '🧠', text: `Recuerdo que ${notes.join('; ')}.` });
  const f = dailyFocus(state);
  session.notes.push({ icon: f.icon, text: `Foco del día: ${f.title}. ${f.how}` });
  return session;
}

// ---------- Evolución contigo ----------
export function journey(state) {
  const m = mem(state);
  const days = C.daysBetween(C.dayKey(state.profile?.createdAt || m.firstMet), today());
  const t = state.tests;
  const first = t[0], last = t[t.length - 1];
  const bits = [];
  if (first && last && first !== last) {
    if ((last.results.pushups || 0) > (first.results.pushups || 0)) bits.push(`flexiones: de ${first.results.pushups || 0} a ${last.results.pushups}`);
    if ((last.results.pullups || 0) > (first.results.pullups || 0)) bits.push(`dominadas: de ${first.results.pullups || 0} a ${last.results.pullups}`);
    if (last.score > first.score) bits.push(`índice: de ${first.score} a ${last.score}`);
  }
  const ups = (state.levelLog || []).length;
  return { days, bits, ups, workouts: C.training(state).length };
}

// ---------- Memoria escrita por la IA (Claude) ----------
export const MEMORY_CATS = ['pain', 'pref', 'motivation', 'life', 'schedule', 'diet', 'sleep', 'progress', 'note'];
// Guarda (o actualiza) un recuerdo. Las molestias usan la zona como clave para que el motor de sesiones las respete.
export function remember(state, { cat, text, zone, key }) {
  const c = MEMORY_CATS.includes(cat) ? cat : 'note';
  const z = c === 'pain' && ZONE_NAMES[zone] ? zone : null;
  const k = z || key || `ai:${norm(text).split(' ').slice(0, 6).join('-')}`;
  const f = upsert(state, { cat: c, key: k, text: String(text).slice(0, 240), active: true, last: today(), by: 'ai' });
  if (z) addFollowup(state, z);
  return f;
}
export function forgetFact(state, id) {
  const m = mem(state);
  const before = m.facts.length;
  m.facts = m.facts.filter(f => f.id !== id);
  return m.facts.length < before;
}
// Memoria con identificadores, para que la IA pueda actualizar u olvidar recuerdos concretos
export const memoryList = state => facts(state).filter(f => f.active !== false && f.key !== 'none')
  .map(f => `- [${f.id}] (${f.cat}) ${f.text}${f.count > 1 ? ` (${f.count} veces)` : ''} · ${String(f.updated || f.date).slice(0, 10)}`).join('\n');

// Resumen de memoria para la IA
export function memorySummary(state) {
  const fs = facts(state).filter(f => f.active !== false && f.key !== 'none').map(f => `- ${f.text}${f.count > 1 ? ` (${f.count} veces)` : ''}`);
  const ins = insights(state).map(i => `- ${i.text}`);
  const f = dailyFocus(state);
  const j = journey(state);
  return [
    fs.length ? `Lo que sabes de él/ella:\n${fs.join('\n')}` : '',
    ins.length ? `Patrones que has detectado en sus entrenos:\n${ins.join('\n')}` : '',
    `Foco de mejora de hoy: ${f.title}. ${f.how}`,
    `Lleváis ${j.days} días entrenando juntos, ${j.workouts} entrenos y ${j.ups} niveles superados.${j.bits.length ? ` Progreso desde el inicio: ${j.bits.join(', ')}.` : ''}`,
  ].filter(Boolean).join('\n');
}

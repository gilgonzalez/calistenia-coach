// Cerebro de Bruno.
// 1) Respuestas instantáneas con los datos reales del usuario (sin conexión, sin IA).
// 2) IA local opcional (WebLLM + WebGPU) para conversación libre, con el contexto del usuario.
import * as AC from './activities.js';
import * as CL from './challenges.js';
import * as G from './guided.js';
import { TRACKS, TRACK_ORDER, TEMPLATES, MOBILITY, RECOVERY, EXTRA, FINISHERS, VARIETY, PAIN_SWAP, YT, GOALS, WEEKDAYS_LONG } from './data.js';
import * as C from './coach.js';
import * as T from './trainer.js';
import * as M from './memory.js';
import { coachOf, coachName, coachHi, coachThanks } from './coaches.js';

export { coachName };

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ\s-]/g, ' ').replace(/\s+/g, ' ').trim();
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const duro = st => (st.profile?.tone || 'duro') === 'duro';

// ---------- Catálogo de ejercicios para "¿cómo se hace…?" ----------
let catalog = null;
function getCatalog() {
  if (catalog) return catalog;
  const items = [];
  const add = (ex, id) => ex?.name && items.push({ ...ex, id: id || ex.id, keys: norm(`${ex.name} ${YT[id || ex.id] || ex.yt || ''}`) });
  for (const t of TRACK_ORDER) TRACKS[t].levels.forEach(l => { add(l); if (l.alt) add(l.alt); });
  [...G.items(), ...MOBILITY, ...VARIETY].forEach(x => add(x));
  Object.values(RECOVERY).flat().forEach(x => add(x));
  Object.values(EXTRA).forEach(x => add(x));
  Object.values(FINISHERS).flat().forEach(x => add(x));
  Object.values(PAIN_SWAP).forEach(z => Object.values(z).forEach(x => x.name && add(x)));
  catalog = items;
  return items;
}
const STOP = new Set(['como', 'hace', 'hago', 'que', 'del', 'las', 'los', 'una', 'uno', 'para', 'con', 'por', 'explica', 'explicame', 'ejercicio', 'tecnica', 'hacer', 'bien', 'correctamente', 'sobre', 'esto', 'eso']);
export function findExercise(text) {
  const words = norm(text).split(' ').filter(w => w.length > 2 && !STOP.has(w));
  if (!words.length) return null;
  let best = null, bestScore = 0;
  for (const it of getCatalog()) {
    const keyWords = new Set(it.keys.split(' '));
    let hit = 0;
    for (const w of words) if ([...keyWords].some(k => k === w || (w.length > 4 && k.length > 3 && (k.startsWith(w.slice(0, -1)) || w.startsWith(k.slice(0, -1)))))) hit++;
    const nameLen = norm(it.name).split(' ').filter(w => w.length > 2 && !STOP.has(w)).length || 1;
    const score = hit / Math.max(words.length, 1) * 0.6 + hit / nameLen * 0.4;
    if (score > bestScore) { bestScore = score; best = it; }
  }
  return bestScore >= 0.45 ? best : null;
}

// ---------- Respuestas con datos reales ----------
function trackFromText(t) {
  if (/empuj|flexion|push/.test(t)) return 'push';
  if (/tiron|dominad|remo|pull|chin/.test(t)) return 'pull';
  if (/piern|sentadill|pistol|zancad|squat/.test(t)) return 'legs';
  if (/core|abdom|plancha|hollow|l ?sit/.test(t)) return 'core';
  if (/fondo|dips|paralela/.test(t)) return 'dips';
  if (/pino|handstand|vertical/.test(t)) return 'handstand';
  return null;
}

function todayPlan(st) {
  const h = C.analyzeHistory(st);
  const trained = C.training(st).some(w => C.dayKey(w.date) === C.dayKey());
  if (trained) return { text: `Hoy ya has entrenado, ${st.profile.name}. Ahora toca recuperar: comer bien, hidratarte y dormir. Si te apetece, 10 minutos de movilidad.`, mood: 'happy' };
  const tpl = C.nextTemplate(st);
  const cyc = C.cycleInfo(st);
  const list = TEMPLATES[tpl].tracks.map(t => C.exerciseFor(st, t, st.levels[t]).name.toLowerCase());
  const g = T.goalInfo(st);
  const train = C.isTrainingDay(st);
  const intro = train ? 'Hoy toca entrenar.' : 'Hoy es día de descanso según tu plan, pero si quieres entrenar, esto es lo que haríamos:';
  const gtxt = g && !g.general && !g.done ? ` Empezaríamos por tu objetivo: ${C.exerciseFor(st, g.goal.track, st.levels[g.goal.track]).name.toLowerCase()}.` : '';
  const ctxt = st.tests.length ? ` Estás en la semana ${cyc.week} del ciclo (${cyc.name.toLowerCase()}): ${cyc.desc.toLowerCase()}` : '';
  return { text: `${intro} ${TEMPLATES[tpl].name}: ${list.join(', ')}.${gtxt}${ctxt} Antes de empezar te preguntaré cómo estás y lo ajusto.${h.daysSince >= 3 ? ` Y por cierto: ${h.daysSince} días sin entrenar. Ni un día más.` : ''}`, mood: h.daysSince >= 3 ? 'serious' : 'happy', action: train ? { label: '💪 Empezar check-in', go: 'checkin' } : null };
}

function goalReply(st) {
  const g = T.goalInfo(st);
  if (!g) return { text: 'Aún no tienes un objetivo principal. Elige uno en tu perfil (primera dominada, pino, pistol…) y te hago la hoja de ruta.', mood: 'thinking', action: { label: '🎯 Elegir objetivo', go: 'profile/plan' } };
  if (g.general) return { text: 'Tu objetivo ahora es fuerza y hábito general. Buen punto de partida. Cuando quieras algo concreto, como tu primera dominada, cámbialo en el perfil y lo priorizo.', mood: 'happy' };
  if (g.done) return { text: `¡Ya lo conseguiste: ${g.goal.name}! Toca elegir un objetivo nuevo, que aquí no se para.`, mood: 'proud', action: { label: '🎯 Nuevo objetivo', go: 'profile/plan' } };
  return {
    text: `Objetivo: ${g.goal.name}. Ahora estás en «${g.current}» y la meta es «${g.target}». ${g.remaining === 1 ? 'Te falta 1 checkpoint' : `Te faltan ${g.remaining} checkpoints`}; a tu ritmo actual, unas ${g.etaWeeks} semanas (hacia el ${g.eta.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })}).${g.adherence < 0.9 ? ' Si cumples todos tus días, llegarás antes. Así de simple.' : ' Vas a buen ritmo: no aflojes.'}`,
    mood: g.adherence < 0.6 ? 'serious' : 'happy',
  };
}

function progressReply(st) {
  const ws = C.training(st);
  const s = C.computeStats(st);
  const wk = new Date(); wk.setDate(wk.getDate() - ((wk.getDay() + 6) % 7));
  const done = ws.filter(w => C.dayKey(w.date) >= C.dayKey(wk)).length;
  const target = st.profile.trainingDays.length;
  const h = C.analyzeHistory(st);
  const ups = (st.levelLog || []).slice(-3).map(l => `${TRACKS[l.track].name.toLowerCase()} (nivel ${l.to + 1})`);
  let txt = `Esta semana llevas ${done} de ${target} sesiones. En total: ${s.workouts} ${s.workouts === 1 ? 'entreno' : 'entrenos'}, ${s.totalReps} repeticiones y ${s.weekStreak} ${s.weekStreak === 1 ? 'semana cumplida' : 'semanas cumplidas'} seguidas.`;
  if (ups.length) txt += ` Últimos checkpoints: ${ups.join(', ')}.`;
  const sp = AC.trend(st);
  if (sp.sessions) txt += ` Además, ${sp.minutes} minutos de otros deportes en los últimos 7 días, que también cuentan como trabajo.`;
  if (h.daysSince != null && h.daysSince >= 3 && sp.sessions) txt += ` Eso sí, ${h.daysSince} días sin calistenia.`;
  else if (h.daysSince != null && h.daysSince >= 3) txt += duro(st) ? ` Pero llevas ${h.daysSince} días sin entrenar y eso lo tira todo abajo.` : ` Llevas ${h.daysSince} días sin entrenar: toca retomar.`;
  else if (done >= target) txt += ' Semana cumplida. Así me gusta.';
  return { text: txt, mood: done >= target ? 'proud' : h.daysSince >= 3 && !sp.sessions ? 'angry' : 'happy' };
}

function challengesReply(st) {
  const action = { label: '🎯 Ver mis retos', go: 'profile/challenges' };
  const cs = CL.all(st);
  if (!cs.length) return { text: 'No tienes ningún reto diario. Crea uno en tu perfil y lo vas sumando a ratos durante el día.', mood: 'thinking', action };
  const left = cs.filter(c => !CL.day(c).met);
  return {
    text: `${cs.map(c => { const d = CL.day(c), s = CL.stats(c); return `${c.name}: ${d.n} de ${d.goal} hoy${s.streak > 1 ? `, ${s.streak} días seguidos` : ''}`; }).join('. ')}. ${left.length ? (duro(st) ? 'El día no ha terminado: ciérralo.' : 'Aún queda día para completarlo.') : 'Todo cumplido. Así se hace.'}`,
    mood: left.length ? 'serious' : 'proud', action,
  };
}

function recordsReply(st) {
  const prs = Object.values(st.prs || {}).sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
  if (!prs.length) return { text: 'Todavía no tienes récords registrados. Entrena y los iré apuntando: cada serie que superes la celebraré.', mood: 'thinking' };
  return { text: `Tus récords más recientes: ${prs.map(p => `${p.name}: ${p.best}${p.type === 'time' ? ' s' : ' reps'}`).join('; ')}. A por más.`, mood: 'proud' };
}

function levelReply(st, track) {
  const lv = st.levels[track];
  const ex = C.exerciseFor(st, track, lv);
  const next = TRACKS[track].levels[lv + 1];
  const prog = st.progress[track] || 0;
  return { text: `${TRACKS[track].name}: nivel ${lv + 1} de ${TRACKS[track].levels.length}, «${ex.name}». Para pasar al siguiente checkpoint necesitas ${ex.sets}×${ex.target}${ex.type === 'time' ? ' s' : ''}${ex.side ? ' por lado' : ''} en 2 sesiones (llevas ${prog}/2).${next ? ` Después viene «${next.name}».` : ' Es el último nivel: eres una bestia.'}`, mood: 'happy' };
}

function testReply(st) {
  const td = C.testDue(st);
  if (!st.tests.length) return { text: 'No tienes ninguna evaluación. Hazla para saber desde dónde partimos.', mood: 'serious', action: { label: '📏 Evaluarme', go: 'test' } };
  const last = st.tests[st.tests.length - 1];
  return td.due
    ? { text: `Tienes la evaluación pendiente (la última fue hace ${td.since} días, con un índice de ${last.score}). Hazla en tu próximo día de entreno.`, mood: 'serious', action: { label: '📏 Hacerla ahora', go: 'test' } }
    : { text: `Tu última evaluación dio un índice de ${last.score}. La siguiente toca en ${-td.days} días, al final de la semana de descarga.`, mood: 'happy' };
}

export function howToReply(ex) {
  const parts = [`${ex.name}: ${ex.desc || ''}`];
  if (ex.cues?.length) parts.push(`Claves: ${ex.cues.join('; ').toLowerCase()}.`);
  if (ex.mistakes?.length) parts.push(`Evita: ${ex.mistakes.join('; ').toLowerCase()}.`);
  const q = encodeURIComponent((YT[ex.id] || ex.yt || ex.name) + ' técnica');
  return { text: parts.join(' '), mood: 'thinking', link: { label: '▶ Ver ejemplo en vídeo', href: `https://www.youtube.com/results?search_query=${q}` } };
}

const ZONES = { muneca: 'muñeca', hombro: 'hombro', codo: 'codo', rodilla: 'rodilla', espalda: 'espalda', lumbar: 'zona lumbar', cuello: 'cuello', tobillo: 'tobillo' };
function painReply(st, t) {
  const z = Object.keys(ZONES).find(k => t.includes(k));
  const where = z ? ZONES[z] : 'esa zona';
  return {
    text: `Con el dolor no se juega. Si el dolor de ${where} es agudo o punzante, hay hinchazón, pérdida de fuerza o no mejora en unos días, para y que te vea un fisioterapeuta o un médico: yo no puedo diagnosticarte. Si es una molestia leve, márcala en el check-in antes de entrenar y cambiaré los ejercicios que cargan esa zona por otros que no la carguen, sin dejar de entrenar el resto. Regla de oro: entrenar con molestia leve que no empeora, vale; con dolor que va a más, nunca.`,
    mood: 'worried',
  };
}

function nutritionReply(st, t) {
  const w = st.body[st.body.length - 1]?.weight;
  const prot = w ? `${Math.round(w * 1.6)}-${Math.round(w * 2)} g de proteína al día (con tus ${w} kg)` : '1,6-2 g de proteína por kilo de peso al día';
  if (/creatina|suplement/.test(t)) return { text: 'Suplementos: el único con evidencia sólida para fuerza es la creatina monohidrato, 3-5 g al día, todos los días, a cualquier hora. La proteína en polvo es comida, no magia: úsala si no llegas con la dieta. El resto, casi todo marketing. Si tienes algún problema de salud, consúltalo antes con tu médico.', mood: 'thinking' };
  if (/despues|post/.test(t)) return { text: `Después de entrenar: una comida con proteína (huevos, carne, pescado, yogur griego, legumbres…) e hidratos en las 2 horas siguientes. No hace falta obsesionarse con la "ventana": lo que importa es el total del día, ${prot}.`, mood: 'happy' };
  if (/antes|pre/.test(t)) return { text: 'Antes de entrenar: algo ligero con hidratos 1-2 horas antes (plátano, tostadas, avena). Si entrenas nada más levantarte, un plátano basta. Evita comidas copiosas justo antes.', mood: 'happy' };
  return { text: `Lo básico que funciona: ${prot}, fruta y verdura en cada comida, hidratos alrededor del entreno y agua abundante. Para perder grasa, un déficit suave; para ganar músculo, un ligero superávit. La constancia en la cocina vale tanto como en la barra.`, mood: 'happy' };
}

function motivationReply(st) {
  const n = st.profile.name;
  const h = C.analyzeHistory(st);
  const hard = [
    `${n}, las ganas no vienen antes de entrenar: vienen después. Haz solo el calentamiento. Si después de 5 minutos quieres parar, para. Spoiler: no vas a querer.`,
    `¿Sabes quién tiene ganas todos los días? Nadie. Los que progresan son los que entrenan igual. Hoy no te pido un entreno perfecto, te pido que aparezcas.`,
    `Piensa en la versión de ti que hace dominadas como si nada. Esa versión no se salta días como hoy. Venga, check-in y a la barra.`,
  ];
  const soft = [
    `Es normal no tener ganas, ${n}. Hagamos un trato: haz solo el calentamiento y decides después. Lo difícil es empezar.`,
    `Los días sin ganas son los que más cuentan. Si hoy marcas "pocas ganas" en el check-in, te cambio el formato a pirámide para que sea más llevadero.`,
  ];
  const why = M.fact(st, 'motivation', 'why')?.value;
  return { text: pick(duro(st) ? hard : soft) + (why ? ` Me dijiste que empezaste para ${why.toLowerCase()}. Eso no se consigue desde el sofá.` : '') + ` ${coachOf(st).push}` + (h.count > 1 ? ` Ya llevas ${h.count} entrenos: no tires eso por la borda.` : ''), mood: duro(st) ? 'angry' : 'happy', action: { label: '💪 Vamos', go: 'checkin' } };
}

// Operación, reposo o baja médica: nada de broncas, manda el médico
function medicalRestReply(st) {
  const n = st.profile.name;
  const paused = st.program && !st.program.active;
  return {
    text: `Aquí no se juzga a nadie, ${n}. Después de una operación, el reposo es parte del entrenamiento: ahora tu trabajo es recuperarte, y quien manda es tu médico o tu cirujano, no yo. Haz exactamente lo que te hayan indicado, duerme, come bien con proteína suficiente y no pruebes nada por tu cuenta. Cuando te den el alta para hacer ejercicio, volvemos con calma, empezando por debajo de donde lo dejaste, y te lo ajusto todo. ${paused ? 'Tu programa ya está en pausa y te espera.' : 'Si quieres, pausa el programa en la pestaña Programa y nada se perderá.'} Ánimo, que de esta sales.`,
    mood: 'worried',
    action: st.program?.active ? { label: '⏸️ Ir a Programa', go: 'program' } : null,
  };
}

const RULES = [
  // Sin Claude no puedo entender qué cambiar: lo digo claro en vez de fingir
  { re: /\b(cambia(me|r)?|modifica(me|r)?|ajusta(me|r)?|quita(me|r)?|anade(me)?|anadir|sustituye(me)?|sustituir|hazme|preparame|creame|mueve(me)?)\b.*\b(rutinas?|entrenos?|entrenamientos?|sesion|ejercicios?|calentamientos?|estiramientos?)\b/, fn: () => ({ text: 'Para cambiar tus rutinas hablando necesito estar conectado a Claude. Conéctame en tu perfil con tu clave de API y te las preparo, las cambio o muevo días desde aquí mismo.', mood: 'thinking', action: { label: '🧠 Conectar a Claude', go: 'profile/coach' } }) },
  { re: /(operad|me opere|operarme|operacion|cirugia|intervencion quirurgica|reposo|baja medica|convalecen|postoperatorio|me han dado puntos)/, fn: medicalRestReply },
  { re: /^(hola|buenas|hey|ey|que tal|buenos dias|buenas tardes|buenas noches|holi)\b/, fn: st => {
    const m = C.coachMessage(st);
    return { text: `${coachHi(st)} ${m.text}`, mood: m.level === 'bad' ? 'angry' : m.level === 'warn' ? 'serious' : 'happy' };
  } },
  { re: /\b(gracias|grande|crack|eres (el|la) mejor|te quiero)\b/, fn: st => ({ text: coachThanks(st), mood: 'proud' }) },
  { re: /(quien eres|que puedes hacer|ayuda|como funcionas|que sabes)/, fn: st => ({ text: `${coachOf(st).intro} Me sé tu historial entero: puedo decirte qué toca hoy, cuánto te falta para tu objetivo, cómo vas, tus récords, cómo se hace cualquier ejercicio, y aconsejarte sobre descanso, molestias, comida y motivación. Y si me activas el cerebro IA, charlamos de lo que quieras sobre entrenamiento.`, mood: 'happy' }) },
  { re: /\bretos?\b/, fn: challengesReply },
  { re: /(que|cual) (toca|entreno|hago|hacemos|sesion)|toca hoy|entreno de hoy|sesion de hoy|plan de hoy|que hago hoy/, fn: todayPlan },
  { re: /(objetivo|meta|cuanto (me )?falta|me falta (mucho|poco)|cuanto (me )?queda|cuando (conseguire|lograre|hare|llegare)|hoja de ruta)/, fn: goalReply },
  { re: /(como voy|mi progreso|progreso|esta semana|resumen|estadistic|como lo llevo|voy bien)/, fn: progressReply },
  { re: /(record|mejor marca|mis marcas)/, fn: recordsReply },
  { re: /(evaluacion|test|medirme|cuando me evaluo)/, fn: testReply },
  { re: /(dolor|duele|lesion|lesionado|molestia|me he hecho dano|tendinitis|pinchazo)/, fn: painReply },
  { re: /(agujeta)/, fn: () => ({ text: 'Las agujetas son microdaño muscular por un estímulo nuevo, no una medalla. Si son leves, entrena: el movimiento suave las alivia. Si son fuertes, márcalo en el check-in y trasladaré el trabajo a las zonas frescas. Dormir, proteína y caminar ayudan más que cualquier crema.', mood: 'thinking' }) },
  { re: /(motiva|no tengo ganas|pereza|vago|desanim|no me apetece|dejarlo|abandonar|rendir|no puedo mas|me aburre)/, fn: motivationReply },
  { re: /(creatina|suplement|proteina|comer|comida|dieta|nutric|desayun|cenar|batido|hidratos|calorias|(que|cuanto) (como|ceno|desayuno)|(despues|antes) de entrenar)/, fn: nutritionReply },
  { re: /(dormir|sueno|duermo|insomnio)/, fn: () => ({ text: 'El músculo se construye durmiendo. 7-9 horas, horario regular, habitación oscura y fresca, y nada de pantallas la última media hora. Si duermes mal, márcalo en el check-in: ese día cambio a tempo lento y técnica en vez de fuerza máxima.', mood: 'sleepy' }) },
  { re: /(descanso|descansar|todos los dias|dias seguidos|entrenar manana)/, fn: st => ({ text: `El músculo crece descansando, no entrenando. Cada patrón necesita unas 48 h; por eso roto sesiones A, B y C. Tus días son ${st.profile.trainingDays.map(d => WEEKDAYS_LONG[d]).join(', ')}. En los días libres: camina, haz movilidad y duerme bien. Entrenar fuerte todos los días es el camino rápido a estancarte o lesionarte.`, mood: 'thinking' }) },
  { re: /(adelgaz|perder (peso|grasa|barriga)|ganar (musculo|masa|peso)|definir|volumen)/, fn: st => {
    const b = st.body; const last = b[b.length - 1]; const first = b[0];
    const trend = last && first && b.length > 1 ? ` Desde tu primer registro has pasado de ${first.weight} a ${last.weight} kg.` : ' Registra tu peso en el check-in para que vea la tendencia.';
    return { text: `La calistenia construye músculo; la grasa se pierde en la cocina. Para perder grasa: déficit suave (300-500 kcal), mucha proteína y sigue entrenando fuerte para no perder músculo. Para ganar: ligero superávit y dormir bien.${trend}`, mood: 'thinking' };
  } },
  { re: /(calentamiento|calentar)/, fn: () => ({ text: `Nunca te lo saltes: 5-7 minutos que preparan articulaciones y sistema nervioso. Siempre lleva algo para subir pulsaciones, hombros, columna y piernas, y movilidad de muñecas o escápulas según lo que vayamos a cargar. Los ejercicios cambian de un entreno a otro. En el entreno te lo guío con temporizador.`, mood: 'serious' }) },
];

export function ruleReply(st, text) {
  const t = norm(text);
  if (!t) return null;
  // "cómo se hace X" / "qué es X" / "explícame X"
  if (/(como (se )?hace|como hago|como se hacen|que es (el |la |un |una )?|explica|tecnica de|tecnica del|como hacer)/.test(t)) {
    const ex = findExercise(t);
    if (ex) return howToReply(ex);
  }
  const tr = /(nivel|como voy en|en que nivel)/.test(t) ? trackFromText(t) : null;
  if (tr) return levelReply(st, tr);
  for (const r of RULES) if (r.re.test(t)) return r.fn(st, t);
  const ex = findExercise(t);
  if (ex && t.split(' ').length <= 4) return howToReply(ex);
  return null;
}

export const SUGGESTIONS = ['¿Qué toca hoy?', '¿Cuánto me falta para mi objetivo?', '¿Cómo voy?', '¿Cómo se hace el hollow body?', 'No tengo ganas', '¿Qué como después de entrenar?', 'Me duele el hombro', 'Mis récords'];

export function fallback(st, llmState) {
  return {
    text: llmState === 'ready'
      ? 'Se me ha cruzado un cable. Pregúntamelo de otra forma.'
      : `Eso no sé responderlo sin mi cerebro IA. ${llmState === 'unsupported' ? 'Tu navegador no permite ejecutarlo, pero' : 'Puedes activarlo arriba, o'} pregúntame por tu entreno de hoy, tu objetivo, tu progreso, cómo se hace un ejercicio, dolor, nutrición, descanso o motivación.`,
    mood: 'thinking',
    fallback: true,
  };
}

// ---------- Contexto para la IA ----------
export function buildContext(st) {
  const p = st.profile;
  const h = C.analyzeHistory(st);
  const g = T.goalInfo(st);
  const cyc = C.cycleInfo(st);
  const ws = C.training(st);
  const lines = [
    `Nombre: ${p.name}${p.age ? `, ${p.age} años` : ''}${st.body.length ? `, ${st.body[st.body.length - 1].weight} kg` : ''}${p.height ? `, ${p.height} cm` : ''}.`,
    `Material: ${p.equip.bar ? 'barra de dominadas' : 'sin barra'}, ${p.equip.dips ? 'paralelas' : 'sin paralelas'}.`,
    `Días de entreno: ${p.trainingDays.map(d => WEEKDAYS_LONG[d]).join(', ')}. Hoy es ${WEEKDAYS_LONG[new Date().getDay()]} (${C.isTrainingDay(st) ? 'día de entreno' : 'día de descanso'}).`,
    `Niveles actuales: ${TRACK_ORDER.map(t => `${TRACKS[t].name} nivel ${st.levels[t] + 1} (${C.exerciseFor(st, t, st.levels[t]).name})`).join('; ')}.`,
    g && !g.general ? `Objetivo: ${g.goal.name}; ${g.done ? 'conseguido' : `faltan ${g.remaining} checkpoints, unas ${g.etaWeeks} semanas`}.` : 'Objetivo: fuerza y hábito general.',
    st.tests.length ? `Ciclo: semana ${cyc.week} de 4 (${cyc.name}). Última evaluación: índice ${st.tests[st.tests.length - 1].score}/100.` : 'Sin evaluaciones.',
    `Entrenos totales: ${ws.length}. ${h.daysSince == null ? 'Nunca ha entrenado.' : `Días desde el último entreno: ${h.daysSince}.`} Semanas cumplidas seguidas: ${C.weekStreak(st)}.`,
    ws.length ? `Últimos entrenos: ${ws.slice(-3).map(w => w.imported
      ? `${new Date(w.date).toLocaleDateString('es-ES')} en la app MyGym: «${w.title}», ${w.duration} min${w.blocks?.length ? `, ${w.blocks.map(b => b.name).slice(0, 6).join(', ')}` : ''}${w.feeling ? `, acabó ${w.feeling}` : ''}`
      : `${new Date(w.date).toLocaleDateString('es-ES')} (${w.title ? `«${w.title}», ` : ''}${w.reps} reps, ${w.duration} min${w.checkin ? `, energía ${w.checkin.energy}/5` : ''})`).join('; ')}.` : '',
    Object.keys(st.prs || {}).length ? `Récords: ${Object.values(st.prs).slice(-5).map(x => `${x.name} ${x.best}${x.type === 'time' ? 's' : ''}`).join('; ')}.` : '',
    st.analyses?.length ? `Último análisis de vídeo: ${st.analyses[st.analyses.length - 1].name}, nota ${st.analyses[st.analyses.length - 1].score}/100${st.analyses[st.analyses.length - 1].issues[0] ? `, fallo principal: ${st.analyses[st.analyses.length - 1].issues[0].title}` : ''}.` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

function systemPrompt(st) {
  return `Eres ${coachName(st)}, ${coachOf(st).persona}. Eres entrenador personal experto en calistenia. Entrenas a ${st.profile.name}, que empezó desde cero.
Tono: ${duro(st) ? 'exigente y sin piedad con las excusas, pero siempre motivador' : 'firme pero amable y cercano'}. Mantén siempre tu carácter de ${coachOf(st).animal}.
Responde SIEMPRE en español de España, en 2-5 frases cortas, como un entrenador hablando en persona. Sin listas largas ni formato markdown.
Usa los datos del usuario cuando sean relevantes y NO inventes datos que no estén aquí.
Seguridad: no diagnostiques lesiones ni recomiendes medicamentos. Ante dolor agudo, persistente, hinchazón o pérdida de fuerza, recomienda parar y consultar a un fisioterapeuta o médico.
Si te preguntan algo ajeno a entrenamiento, salud, descanso, nutrición o motivación, responde en una frase y reconduce al entrenamiento.

DATOS DEL USUARIO:
${buildContext(st)}

OTROS DEPORTES QUE PRACTICA (niveles de intensidad 1 a 3):
${AC.promptText(st)}

RETOS DIARIOS (repeticiones que va sumando a ratos, aparte de sus sesiones):
${CL.promptText(st)}

TU MEMORIA (úsala para personalizar, sin recitarla entera):
${M.memorySummary(st)}`;
}

// ---------- IA local (WebLLM) ----------
const WEBLLM = 'https://cdn.jsdelivr.net/npm/@mlc-ai/web-llm@0.2.88/+esm';
export const MODELS = [
  { id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', label: 'Básico', size: '~300 MB', desc: 'Para móviles con poca memoria. Respuestas simples y a veces torpes.' },
  { id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC', label: 'Recomendado', size: '~900 MB', desc: 'Mucho mejores respuestas. Para móviles de gama media-alta (6 GB de RAM o más).' },
];

const llm = { state: 'idle', engine: null, model: null, progress: 0, text: '', err: null, listeners: new Set() };
const emit = () => llm.listeners.forEach(f => f({ ...llm }));
export const onLLM = fn => { llm.listeners.add(fn); return () => llm.listeners.delete(fn); };
export const llmState = () => (!('gpu' in navigator) ? 'unsupported' : llm.state);
export const llmInfo = () => ({ ...llm, state: llmState() });

export async function loadLLM(modelId) {
  if (!('gpu' in navigator)) { llm.state = 'unsupported'; emit(); return false; }
  if (llm.state === 'loading' || (llm.state === 'ready' && llm.model === modelId)) return llm.state === 'ready';
  llm.state = 'loading'; llm.progress = 0; llm.text = 'Preparando…'; llm.err = null; llm.model = modelId; emit();
  try {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error('Este dispositivo no tiene una GPU compatible con WebGPU.');
    const webllm = await import(WEBLLM);
    if (llm.engine) { try { await llm.engine.unload(); } catch { /* nada */ } }
    llm.engine = await webllm.CreateMLCEngine(modelId, {
      initProgressCallback: r => { llm.progress = r.progress ?? 0; llm.text = r.text || ''; emit(); },
    });
    llm.state = 'ready'; llm.progress = 1; emit();
    return true;
  } catch (e) {
    console.error(e);
    llm.state = 'error'; llm.err = e?.message || String(e); emit();
    return false;
  }
}

export async function deleteLLM(modelId) {
  try {
    if (llm.engine) { await llm.engine.unload(); llm.engine = null; }
    const webllm = await import(WEBLLM);
    await webllm.deleteModelAllInfoInCache(modelId);
  } catch (e) { console.warn(e); }
  llm.state = 'idle'; llm.model = null; emit();
}

// La IA falló al responder: se descarta el motor para que «Reintentar» lo cargue de nuevo
export function llmFailed(e) {
  const eng = llm.engine;
  llm.engine = null;
  llm.state = 'error';
  llm.err = `Falló al responder: ${e?.message || e}`.slice(0, 200);
  emit();
  try { eng?.unload?.()?.catch?.(() => {}); } catch { /* ya estaba roto */ }
}

export async function llmReply(st, history, onToken) {
  if (!llm.engine) throw new Error('La IA no está cargada');
  // Ejemplos de estilo: a los modelos pequeños les ayuda mucho ver cómo habla Bruno
  const shots = [
    { role: 'user', content: '¿Puedo entrenar si he dormido poco?' },
    { role: 'assistant', content: duro(st) ? 'Puedes y debes, pero con cabeza. Marca el sueño en el check-in y te cambio la sesión a tempo lento y técnica: mismo trabajo, menos riesgo. Y esta noche, a la cama pronto, que el músculo se construye durmiendo.' : 'Sí, pero adaptando. Márcalo en el check-in y haremos una sesión de técnica a tempo lento. Esta noche intenta dormir más, que ahí es donde se recupera el cuerpo.' },
  ];
  const messages = [
    { role: 'system', content: systemPrompt(st) },
    ...shots,
    ...history.filter(m => !m.fallback && m.text).slice(-6).map(m => ({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text })),
  ];
  const stream = await llm.engine.chat.completions.create({ messages, stream: true, temperature: 0.5, top_p: 0.9, max_tokens: 220 });
  let out = '';
  for await (const chunk of stream) {
    const d = chunk.choices?.[0]?.delta?.content || '';
    if (d) { out += d; onToken?.(out); }
  }
  return out.trim();
}

// Estado de ánimo aproximado para una respuesta libre de la IA
export function moodOf(text) {
  const t = norm(text);
  if (/(enhorabuena|genial|bestia|orgullo|increible|bravo|muy bien)/.test(t)) return 'proud';
  if (/(excusa|ni un dia|levanta|vago|inaceptable|sin piedad)/.test(t)) return 'angry';
  if (/(dolor|medico|fisio|cuidado|para )/.test(t)) return 'worried';
  return 'happy';
}

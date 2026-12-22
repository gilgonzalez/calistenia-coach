// Cerebro del entrenador con Claude (API de Anthropic): conversación libre, memoria que escribe
// el propio modelo y acciones sobre tu plan. La clave de API se guarda solo en este dispositivo.
import { TRACKS, TRACK_ORDER, GOALS, ACHIEVEMENTS, TEST_FIELDS, WEEKDAYS_LONG } from './data.js';
import * as C from './coach.js';
import * as PG from './program.js';
import * as R from './routines.js';
import * as AC from './activities.js';
import * as SP from './sports.js';
import * as G from './guided.js';
import * as CL from './challenges.js';
import * as TQ from './technique.js';
import * as J from './journal.js';
import * as SL from './sleep.js';
import * as M from './memory.js';
import { POSES, photoDue } from './photos.js';
import { buildContext, findExercise } from './chat.js';
import { coachOf, coachName } from './coaches.js';

const SDK_URL = 'https://cdn.jsdelivr.net/npm/@anthropic-ai/sdk@1.20.0/+esm';
const KEY_STORE = 'cc-claude-key'; // fuera del estado: no viaja en las copias exportadas

export const BRAIN_MODELS = [
  { id: 'claude-haiku-5-5', label: 'Haiku 5.5', desc: 'Rapidísimo y muy barato (céntimos al mes).' },
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', desc: 'Más matices; coste intermedio.' },
  { id: 'claude-opus-5-5', label: 'Opus 5.5', desc: 'El más listo; algo más caro.' },
];
export const DEFAULT_MODEL = 'claude-haiku-5-5';
export const modelOf = st => (BRAIN_MODELS.some(m => m.id === st.settings?.brainModel) ? st.settings.brainModel : DEFAULT_MODEL);

export const getKey = () => { try { return localStorage.getItem(KEY_STORE) || ''; } catch { return ''; } };
export function setKey(k) {
  try { if (k) localStorage.setItem(KEY_STORE, k.trim()); else localStorage.removeItem(KEY_STORE); } catch { /* sin almacenamiento */ }
  client = null;
}
export const enabled = st => !!getKey() && st.settings?.brain !== false;

let sdk = null, client = null;
async function getClient() {
  if (!sdk) sdk = await import(SDK_URL);
  // App personal: la clave es del propio usuario y solo vive en su navegador, por eso se permite llamar a la API desde aquí
  if (!client) client = new sdk.default({ apiKey: getKey(), dangerouslyAllowBrowser: true, maxRetries: 2 });
  return client;
}

// ---------- Herramientas ----------
const ZONES = Object.keys(M.ZONE_NAMES);
const SCREENS = { checkin: '💪 Empezar entreno', program: '🗺️ Ver programa', history: '📊 Ver historial', profile: '👤 Ir al perfil', test: '📏 Hacer evaluación', mobility: '🧘 Movilidad', photos: '📸 Seguimiento visual', tech: '📹 Analizar técnica', 'profile/challenges': '🎯 Ver mis retos', journal: '📔 Abrir mi diario' };
const tool = (name, description, properties, required = []) => ({
  name, description, eager_input_streaming: true,
  input_schema: { type: 'object', properties, required, additionalProperties: false },
});

const EXERCISE = {
  type: 'object', additionalProperties: false, required: ['exercise', 'sets', 'target'],
  properties: {
    exercise: { type: 'string', description: 'Id del catálogo (p. ej. "push3"). Solo si no existe ahí, el nombre de un ejercicio libre.' },
    sets: { type: 'integer', minimum: 1, maximum: 10 },
    target: { type: 'integer', minimum: 1, maximum: 600, description: 'Repeticiones por serie, o segundos si el ejercicio es de tiempo' },
    rest: { type: 'integer', minimum: 0, maximum: 600, description: 'Descanso entre series en segundos' },
    tempo: { type: 'string', description: 'Opcional. Ej.: "3 s bajando, 1 s de pausa"' },
    type: { type: 'string', enum: ['reps', 'time'], description: 'Solo para ejercicios libres' },
    per_side: { type: 'boolean', description: 'Solo para ejercicios libres: se hace por cada lado' },
    how_to: { type: 'string', description: 'Solo para ejercicios libres: cómo se hace, en una o dos frases' },
  },
};
const GUIDED = {
  type: 'array', minItems: 1, maxItems: 12,
  items: {
    type: 'object', additionalProperties: false, required: ['exercise'],
    properties: {
      exercise: { type: 'string', description: 'Id de la lista de calentamiento y estiramientos, id del catálogo o nombre de uno libre' },
      secs: { type: 'integer', minimum: 5, maximum: 600, description: 'Segundos (usa secs o reps). Si faltan los dos, su dosis normal.' },
      reps: { type: 'integer', minimum: 1, maximum: 100 },
      sets: { type: 'integer', minimum: 1, maximum: 5, description: 'Rondas. Por defecto, 1' },
      per_side: { type: 'boolean' },
      how_to: { type: 'string', description: 'Solo para ejercicios libres: cómo se hace, en una o dos frases' },
    },
  },
};
const DATE = { type: 'string', description: 'Fecha concreta AAAA-MM-DD (hoy o futura). Usa date o weekday, no los dos.' };
const WEEKDAY = { type: 'integer', minimum: 0, maximum: 6, description: 'Día de la semana que se repite: 0 = domingo, 1 = lunes … 6 = sábado.' };
const SECTIONS = {
  profile: 'perfil y ajustes', levels: 'peldaño, checkpoint y próximos ejercicios de cada escalera', program: 'programa por etapas y sus metas',
  plan: 'plan y rutinas de los próximos 14 días', stats: 'estadísticas globales, racha, XP y rango', records: 'récords personales',
  tests: 'todas las evaluaciones', weight: 'historial de peso', achievements: 'medallas conseguidas y pendientes',
  technique: 'lista de todos los análisis de técnica en vídeo', photos: 'sesiones de fotos de seguimiento (fechas y poses; no puedes ver las imágenes)',
  level_history: 'fechas de cada subida de nivel', mygym: 'estado de la conexión con MyGym', activities: 'todos los otros deportes registrados (spinning, pádel, fútbol, HIIT…)', challenges: 'retos diarios: historial por días y medallas', sleep: 'todas las noches apuntadas: horas, puntuación, fases y despertares', journal: 'diario: todas las notas por fecha, momentos destacados y días con fotos o vídeos',
};

export const TOOLS = [
  tool('get_app_data', `Consulta cualquier apartado de la app con todo su detalle. Apartados: ${Object.entries(SECTIONS).map(([k, v]) => `${k} = ${v}`).join('; ')}.`, {
    sections: { type: 'array', items: { type: 'string', enum: Object.keys(SECTIONS) }, minItems: 1, maxItems: 16 },
  }, ['sections']),
  tool('get_technique_report', 'Abre un informe completo de análisis de técnica: fallos, correcciones, repeticiones y ángulos. Úsala antes de opinar sobre su técnica.', {
    id: { type: 'string', description: 'Id del análisis (entre corchetes en la lista de técnica)' },
  }, ['id']),
  tool('set_routine', 'Crea o reemplaza la rutina completa de una fecha (p. ej. hoy o mañana) o de un día de la semana, que se repetirá siempre. Incluye todos los ejercicios en orden. El calentamiento y los estiramientos se ponen solos y van variando; pásalos en warmup y cooldown si quieres elegirlos tú. Si la sesión de hoy está preparada sin empezar, se actualiza al momento.', {
    date: DATE, weekday: WEEKDAY,
    title: { type: 'string', description: 'Nombre corto. Ej.: "Tirón y core"' },
    exercises: { type: 'array', items: EXERCISE, minItems: 1, maxItems: 12 },
    warmup: { ...GUIDED, description: 'Opcional: calentamiento completo, en orden' },
    cooldown: { ...GUIDED, description: 'Opcional: estiramientos finales completos, en orden' },
    note: { type: 'string', description: 'Por qué esta rutina, en una frase dirigida al usuario' },
  }, ['title', 'exercises']),
  tool('set_warmup_or_stretches', 'Cambia el calentamiento o los estiramientos finales. Pasa la lista completa que debe quedar, en orden: para quitar, añadir o sustituir uno, repite el resto de la lista actual. Funciona haya o no sesión preparada, y también durante el entreno (el calentamiento, solo si aún no ha terminado). Sin date, weekday ni always, vale para hoy. Sin items, vuelve al automático, que va variando.', {
    part: { type: 'string', enum: Object.keys(G.PARTS), description: 'warmup = calentamiento; cooldown = estiramientos' },
    items: GUIDED,
    date: DATE, weekday: WEEKDAY,
    always: { type: 'boolean', description: 'true = en todas las sesiones a partir de ahora. Solo si lo pide así.' },
  }, ['part']),
  tool('clear_routine', 'Quita la rutina o el descanso que pusiste para una fecha o un día de la semana: vuelve el plan automático.', { date: DATE, weekday: WEEKDAY }),
  tool('set_rest_day', 'Pone descanso en una fecha concreta (hoy o futura) sin cambiar sus días fijos. Para mover un entreno: descanso en una fecha y set_routine en la otra.', { date: DATE }, ['date']),
  tool('edit_session', 'Cambia la sesión de hoy que ya está preparada o en curso: añadir, quitar, sustituir ejercicios o ajustar series, objetivo, descanso o tempo. Lo ya hecho no se toca. Si una operación falla, no se aplica ninguna.', {
    operations: {
      type: 'array', minItems: 1, maxItems: 12,
      items: {
        type: 'object', additionalProperties: false, required: ['op'],
        properties: {
          op: { type: 'string', enum: R.OPS },
          block: { type: 'string', description: 'Código entre corchetes del ejercicio en la sesión. En add es opcional: se inserta detrás de él (si falta, al final).' },
          exercise: { ...EXERCISE, description: 'Solo en add y replace' },
          sets: { type: 'integer', minimum: 1, maximum: 10, description: 'Solo en change' },
          target: { type: 'integer', minimum: 1, maximum: 600, description: 'Solo en change: nuevo objetivo de las series pendientes' },
          rest: { type: 'integer', minimum: 0, maximum: 600, description: 'Solo en change' },
          tempo: { type: 'string', description: 'Solo en change' },
        },
      },
    },
    reason: { type: 'string', description: 'Motivo del cambio, en una frase' },
  }, ['operations']),
  tool('set_level', 'Cambia el peldaño actual de una escalera cuando el ejercicio le queda claramente grande o pequeño y lo habéis acordado. Reinicia el checkpoint de esa escalera.', {
    track: { type: 'string', enum: TRACK_ORDER, description: TRACK_ORDER.map(t => `${t} = ${TRACKS[t].name}`).join('; ') },
    step: { type: 'integer', minimum: 1, maximum: 12, description: 'Número de peldaño, empezando en 1' },
  }, ['track', 'step']),
  tool('set_program', 'Empieza, retoma o pausa el programa por etapas cuando te lo pida.', {
    action: { type: 'string', enum: ['start', 'pause'] },
  }, ['action']),
  tool('remember', 'Guarda en tu memoria algo duradero y útil sobre el usuario para personalizar sus entrenos: lesiones o molestias, preferencias, gustos, horarios, motivaciones, vida, alimentación, sueño o progresos. Úsala cada vez que te cuente algo así, sin pedir permiso. Si ya lo recordabas, guárdalo igual para actualizarlo. No guardes trivialidades.', {
    category: { type: 'string', enum: M.MEMORY_CATS, description: 'pain = molestia o lesión; pref = gustos y preferencias; progress = logros o dificultades; note = otra cosa' },
    text: { type: 'string', description: 'El recuerdo, breve y en tercera persona. Ej.: "Le molesta el hombro derecho al hacer fondos".' },
    zone: { type: 'string', enum: ZONES, description: 'Solo para category=pain: zona afectada.' },
  }, ['category', 'text']),
  tool('forget', 'Borra un recuerdo que ya no es cierto (p. ej. una molestia curada). Usa el id entre corchetes de tu memoria.', {
    id: { type: 'string' },
  }, ['id']),
  tool('write_journal', 'Escribe una nota en su diario, en la página de un día. Úsala cuando te pida apuntar algo en el diario y también, sin pedir permiso, cuando te cuente algo propio de un día concreto que querrá recordar: molestias, una mala noche, cómo se sintió, un logro o una anécdota. Las sesiones, retos, otros deportes, peso, medallas y fotos ya salen solos en su página: no los repitas. No la uses para planes futuros, preguntas ni charla sin importancia.', {
    text: { type: 'string', description: 'La nota en primera persona, como si la escribiera él o ella, con sus palabras y sus detalles. Solo lo que ha contado: no añadas ni adornes nada.' },
    day: { type: 'string', description: 'Día del que habla, AAAA-MM-DD. Si se omite, hoy. Nunca futuro.' },
    kind: { type: 'string', enum: J.KINDS, description: 'anecdote = anécdota o logro; sleep = cómo durmió, contado con palabras; dream = un sueño que recuerda; pain = molestias; mood = ánimo; other = otra cosa' },
    reply: { type: 'string', description: 'Opcional: tu comentario al margen de la página, una frase corta (máximo 15 palabras).' },
  }, ['text', 'kind']),
  tool('edit_journal', 'Corrige una nota del diario: su texto, su día o tu comentario. Si te da más detalles de algo ya apuntado hoy, amplía esa nota en vez de crear otra.', {
    id: { type: 'string', description: 'Id de la nota (entre corchetes en DIARIO)' },
    text: { type: 'string', description: 'Texto completo que debe quedar' }, day: { type: 'string' }, reply: { type: 'string' },
  }, ['id']),
  tool('delete_journal', 'Borra una nota del diario. Solo si lo pide.', { id: { type: 'string' } }, ['id']),
  tool('get_workouts', 'Consulta el detalle de sus entrenos recientes: ejercicios, series hechas frente al objetivo, esfuerzo percibido y saltos. Úsala antes de opinar sobre cómo le fue un entreno concreto o cómo evoluciona en un ejercicio.', {
    days: { type: 'integer', minimum: 1, maximum: 1500, description: 'Cuántos días hacia atrás' },
    exercise: { type: 'string', description: 'Opcional: solo los ejercicios cuyo nombre contenga este texto' },
  }, ['days']),
  tool('exercise_info', 'Devuelve la ficha de un ejercicio del programa (descripción, claves técnicas, errores típicos y su progresión).', {
    name: { type: 'string', description: 'Nombre del ejercicio, p. ej. "flexiones diamante" o "hollow body"' },
  }, ['name']),
  tool('set_training_days', 'Cambia sus días de entreno cuando te lo pida o lo acordéis. 0 = domingo, 1 = lunes … 6 = sábado.', {
    days: { type: 'array', items: { type: 'integer', minimum: 0, maximum: 6 }, minItems: 1, maxItems: 7 },
  }, ['days']),
  tool('set_goal', 'Cambia su objetivo principal cuando te lo pida o lo acordéis.', {
    goal: { type: 'string', enum: GOALS.map(g => g.id), description: GOALS.map(g => `${g.id} = ${g.name}`).join('; ') },
  }, ['goal']),
  tool('log_weight', 'Registra su peso corporal de hoy cuando te lo diga.', {
    kg: { type: 'number', minimum: 25, maximum: 300 },
  }, ['kg']),
  tool('log_activity', 'Registra otro deporte o actividad que ya ha hecho fuera de la calistenia: spinning, pádel, fútbol, HIIT, correr… Úsala siempre que te cuente que lo ha hecho, una vez por actividad, sin pedir permiso. Pon cada dato que cuente en su campo (sets, score, partners, rivals, goals, teacher…), sin inventar ninguno: la ficha del diario solo dibuja los campos. Para corregir o completar una ya registrada, pasa su id, deporte y minutos, y solo los datos que cambian. No la uses para planes futuros ni para sus entrenos de calistenia.', {
    sport: { type: 'string', description: 'Nombre corto del deporte. Ej.: "Spinning", "Pádel"' },
    minutes: { type: 'integer', minimum: 1, maximum: 900, description: 'Duración en minutos' },
    level: { type: 'integer', minimum: 1, maximum: 3, description: 'Intensidad en su escala: 1 = suave, 2 = media, 3 = intensa. Omítelo si no lo dice ni se deduce de sus palabras.' },
    date: { type: 'string', description: 'Día en que lo hizo, AAAA-MM-DD. Si se omite, hoy.' },
    note: { type: 'string', description: 'Opcional: sus sensaciones o anécdotas, con sus palabras. Nunca pongas aquí el marcador, los nombres, los goles ni otros datos con campo propio: van en su campo o no salen en la ficha.' },
    reply: { type: 'string', description: 'Opcional: tu comentario al margen en su diario, una frase corta y con carácter, sobre algo concreto' },
    mode: { type: 'string', enum: ['match', 'class', 'casual', 'competition'], description: 'Pádel: match (partido, siempre amistoso) o class (clase). Fútbol: casual (pachanga) o competition (liga, torneo). Omítelo si no está claro.' },
    result: { type: 'string', enum: Object.keys(SP.RESULTS), description: 'Solo si no da el marcador: won ganado, lost perdido, drawn empatado' },
    sets: { type: 'array', items: { type: 'array', items: { type: 'integer' } }, description: 'Pádel: cada set como [juegos suyos, juegos rivales]. Ej.: [[6,3],[4,6],[6,4]]' },
    score: { type: 'array', items: { type: 'integer' }, description: 'Fútbol: [goles de su equipo, goles rivales]' },
    partners: { type: 'array', items: { type: 'string' }, description: 'Con quién jugó. En pádel, solo su pareja; los otros dos van en rivals' },
    rivals: { type: 'array', items: { type: 'string' }, description: 'Contra quién: nombres o equipo' },
    topic: { type: 'string', description: 'Clase de pádel: de qué iba, en pocas palabras. Ej.: "Bandeja"' },
    teacher: { type: 'string', description: 'Quién daba la clase' },
    title: { type: 'string', description: 'Spinning: nombre de la sesión' },
    rating: { type: 'integer', description: 'Spinning: cuánto le gustó, de 1 a 5, solo si lo dice' },
    round: { type: 'string', description: 'Fútbol de competición: liga, torneo o jornada' },
    position: { type: 'string', description: 'Fútbol: en qué posición jugó' },
    goals: { type: 'integer', description: 'Fútbol: goles suyos' }, assists: { type: 'integer', description: 'Fútbol: asistencias suyas' },
    km: { type: 'number' }, watts: { type: 'integer', description: 'Vatios medios' },
    rounds: { type: 'integer', description: 'HIIT: rondas en total' }, work: { type: 'integer', description: 'HIIT: segundos de trabajo' }, rest: { type: 'integer', description: 'HIIT: segundos de descanso' },
    exercises: { type: 'array', items: { type: 'string' }, description: 'HIIT: ejercicios' },
    pulse: { type: 'integer', description: 'Pulso medio' }, pulseMax: { type: 'integer', description: 'Pulso máximo' }, kcal: { type: 'integer' },
    id: { type: 'string', description: 'Solo para corregir o completar: id de la actividad' },
  }, ['sport', 'minutes']),
  tool('log_sleep', 'Apunta cómo durmió una noche con los datos que te dé de su reloj o de cómo se sintió. Úsala siempre que te los cuente, sin pedir permiso. La noche va en el día en que se despertó. Si esa noche ya estaba, se completa: pasa solo lo nuevo o lo que cambia. Pon cada dato en su campo y no inventes ninguno; no le pidas los que falten.', {
    date: { type: 'string', description: 'Día en que se despertó, AAAA-MM-DD. Si se omite, hoy.' },
    minutes: { type: 'integer', minimum: 30, maximum: 960, description: 'Tiempo dormido en minutos. Ej.: 7 h 20 min = 440' },
    score: { type: 'integer', minimum: 0, maximum: 100, description: 'Puntuación de sueño del reloj' },
    deep: { type: 'integer', minimum: 0, maximum: 720, description: 'Minutos de sueño profundo' },
    light: { type: 'integer', minimum: 0, maximum: 720, description: 'Minutos de sueño ligero' },
    rem: { type: 'integer', minimum: 0, maximum: 720, description: 'Minutos de sueño REM' },
    awake: { type: 'integer', minimum: 0, maximum: 600, description: 'Minutos despierto durante la noche' },
    wakes: { type: 'integer', minimum: 0, maximum: 60, description: 'Veces que se despertó' },
    bed: { type: 'string', description: 'Hora a la que se durmió, HH:MM' },
    up: { type: 'string', description: 'Hora a la que se despertó, HH:MM' },
    note: { type: 'string', description: 'Opcional: cómo se siente o algo de la noche, con sus palabras. Los sueños que recuerde van con write_journal (dream), no aquí.' },
  }),
  tool('delete_sleep', 'Borra la noche apuntada en un día, si lo pide o si se apuntó por error.', { date: { type: 'string', description: 'AAAA-MM-DD' } }, ['date']),
  tool('delete_activity', 'Borra una actividad de otro deporte registrada por error.', { id: { type: 'string' } }, ['id']),
  tool('log_challenge', 'Apunta en un reto diario las repeticiones que te cuente que ha hecho fuera de una sesión («acabo de hacer 20 flexiones»). No la uses para series hechas dentro de un entreno salvo que lo pida. Si se equivocó, pasa total con la cifra correcta de ese día.', {
    challenge: { type: 'string', description: 'Id del reto (entre corchetes en RETOS DIARIOS)' },
    add: { type: 'integer', minimum: 1, maximum: CL.MAX_ADD, description: 'Repeticiones que se suman. Usa add o total, no los dos.' },
    total: { type: 'integer', minimum: 0, maximum: 10000, description: 'Solo para corregir: total exacto del día' },
    date: { type: 'string', description: 'AAAA-MM-DD, hoy o pasada. Si se omite, hoy.' },
  }, ['challenge']),
  tool('save_challenge', 'Crea un reto diario de repeticiones o, con id, cambia su nombre u objetivo. Solo cuando lo pida o lo acepte.', {
    id: { type: 'string', description: 'Solo para cambiar uno existente' },
    name: { type: 'string', description: 'Ejercicio, en plural y corto. Ej.: "Sentadillas". Máximo 24 letras.' },
    goal: { type: 'integer', minimum: 1, maximum: CL.MAX_GOAL, description: 'Repeticiones al día' },
  }),
  tool('delete_challenge', 'Borra un reto diario con todo su historial y sus medallas. Solo si lo pide claramente: antes avísale de lo que pierde y espera su confirmación.', { id: { type: 'string' } }, ['id']),
  tool('suggest_action', 'Muestra un botón en el chat para llevarle a una pantalla de la app (empezar el entreno, evaluación, movilidad, fotos de seguimiento…). Úsala cuando le propongas hacer algo concreto ahora.', {
    screen: { type: 'string', enum: Object.keys(SCREENS) },
  }, ['screen']),
];

const whenOk = i => (i.date == null || typeof i.date === 'string') && (i.weekday == null || (Number.isInteger(i.weekday) && i.weekday >= 0 && i.weekday <= 6));
// Validación propia: con eager_input_streaming el servidor ya no valida la entrada
export function valid(name, i) {
  if (!i || typeof i !== 'object') return false;
  switch (name) {
    case 'remember': return M.MEMORY_CATS.includes(i.category) && typeof i.text === 'string' && i.text.trim().length > 2 && (i.zone == null || ZONES.includes(i.zone));
    case 'forget': return typeof i.id === 'string';
    case 'write_journal': return typeof i.text === 'string' && i.text.trim().length > 1 && J.KINDS.includes(i.kind) && (i.day == null || typeof i.day === 'string') && (i.reply == null || typeof i.reply === 'string');
    case 'edit_journal': return typeof i.id === 'string' && ['text', 'day', 'reply'].every(k => i[k] == null || typeof i[k] === 'string') && ['text', 'day', 'reply'].some(k => i[k] != null);
    case 'delete_journal': return typeof i.id === 'string';
    case 'get_workouts': return Number.isInteger(i.days) && i.days >= 1 && i.days <= 1500 && (i.exercise == null || typeof i.exercise === 'string');
    case 'get_app_data': return Array.isArray(i.sections) && i.sections.length > 0 && i.sections.every(s => Object.hasOwn(SECTIONS, s));
    case 'get_technique_report': return typeof i.id === 'string';
    case 'set_routine': return typeof i.title === 'string' && i.title.trim().length > 0 && whenOk(i) && (i.note == null || typeof i.note === 'string')
      && Array.isArray(i.exercises) && i.exercises.length >= 1 && i.exercises.length <= 12 && i.exercises.every(R.validItem)
      && (i.warmup == null || G.validList(i.warmup)) && (i.cooldown == null || G.validList(i.cooldown));
    case 'set_warmup_or_stretches': return Object.hasOwn(G.PARTS, i.part) && (i.items == null || G.validList(i.items)) && whenOk(i) && (i.always == null || typeof i.always === 'boolean');
    case 'clear_routine': return whenOk(i);
    case 'set_rest_day': return typeof i.date === 'string';
    case 'edit_session': return Array.isArray(i.operations) && i.operations.length >= 1 && i.operations.length <= 12 && i.operations.every(R.validOp) && (i.reason == null || typeof i.reason === 'string');
    case 'set_level': return TRACK_ORDER.includes(i.track) && Number.isInteger(i.step) && i.step >= 1 && i.step <= TRACKS[i.track].levels.length;
    case 'set_program': return i.action === 'start' || i.action === 'pause';
    case 'exercise_info': return typeof i.name === 'string' && i.name.trim().length > 1;
    case 'set_training_days': return Array.isArray(i.days) && i.days.length >= 1 && i.days.length <= 7 && i.days.every(d => Number.isInteger(d) && d >= 0 && d <= 6);
    case 'set_goal': return GOALS.some(g => g.id === i.goal);
    case 'log_weight': return typeof i.kg === 'number' && i.kg >= 25 && i.kg <= 300;
    case 'log_activity': return AC.valid(i);
    case 'delete_activity': return typeof i.id === 'string';
    case 'log_sleep': return SL.valid(i);
    case 'delete_sleep': return typeof i.date === 'string';
    case 'log_challenge': return typeof i.challenge === 'string' && (i.add == null) !== (i.total == null)
      && (i.add == null || (Number.isInteger(i.add) && i.add >= 1 && i.add <= CL.MAX_ADD)) && (i.total == null || (Number.isInteger(i.total) && i.total >= 0 && i.total <= 10000))
      && (i.date == null || typeof i.date === 'string');
    case 'save_challenge': return (i.id == null || typeof i.id === 'string') && (i.name == null || typeof i.name === 'string') && (i.goal == null || Number.isInteger(i.goal))
      && (i.id != null ? i.name != null || i.goal != null : i.name != null && i.goal != null);
    case 'delete_challenge': return typeof i.id === 'string';
    case 'suggest_action': return !!SCREENS[i.screen];
    default: return false;
  }
}

export const fmtWorkout = w => {
  const d = new Date(w.date).toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  if (w.kind !== 'training') return `${d}: movilidad`;
  const blocks = (w.blocks || []).map(b => {
    if (b.skipped) return `${b.name}: saltado`;
    const u = b.type === 'time' ? 's' : '';
    const logs = (b.logs || []).join('/');
    const tgt = (b.targets || []).join('/');
    return `${b.name}: ${logs || '—'}${u}${tgt ? ` (objetivo ${tgt}${u})` : ''}${b.rpe ? `, ${b.rpe}` : ''}`;
  });
  return `${d} · ${w.title || w.templateName || 'entreno'} · ${w.duration || '?'} min${w.checkin ? ` · energía ${w.checkin.energy}/5, sueño ${w.checkin.sleep}/5` : ''}${w.feeling ? ` · acabó ${w.feeling}` : ''}\n  ${blocks.join('\n  ') || 'sin detalle'}`;
};

// ---------- Datos de la app, por apartados ----------
const day = iso => String(iso || '').slice(0, 10);
const orNone = (arr, none) => (arr.length ? arr.join('\n') : none);
const READERS = {
  profile: st => {
    const { name, age, height, ...p } = st.profile;
    const { brainModel, voiceV, ...set } = st.settings;
    return JSON.stringify({ nombre: name, edad: age ?? null, altura_cm: height ?? null, ...p, ajustes: set });
  },
  levels: st => TRACK_ORDER.map(t => {
    const lv = st.levels[t], ex = C.exerciseFor(st, t, lv), n = TRACKS[t].levels.length;
    const next = [1, 2, 3].filter(k => lv + k < n).map(k => C.exerciseFor(st, t, lv + k).name);
    return `${TRACKS[t].name} (${t}): peldaño ${lv + 1}/${n}, ${ex.id} ${ex.name}. Checkpoint ${ex.sets}×${ex.target}${ex.type === 'time' ? ' s' : ''}${ex.side ? ' por lado' : ''}, ${st.progress[t] || 0}/2 sesiones cumplidas; ${st.struggle[t] || 0} sesiones muy por debajo. Después: ${next.join(' → ') || 'último peldaño'}.`;
  }).join('\n'),
  program: st => {
    const si = PG.stageInfo(st);
    if (!si) return 'No ha empezado el programa por etapas.';
    if (si.finished) return 'Programa completado.';
    const eta = PG.stageEta(st);
    return `${si.active ? 'Activo' : 'En pausa'}. Etapa ${si.index + 1}/${si.total}: ${si.stage.name}. ${si.stage.intro}\nMetas: ${si.goals.map(g => `${TRACKS[g.track].name}: ${g.now} → ${g.target}${g.done ? ' (conseguida)' : ''}`).join('; ')}.${eta ? ` Estimación: ${eta.days} días.` : ''}\nAtascos: ${PG.stalledGoals(st).map(g => `${TRACKS[g.track].name}, ${g.days} días`).join('; ') || 'ninguno'}.\nEtapas superadas: ${PG.stageHistory(st).map(h => `${h.name} (${day(h.date)})`).join(', ') || 'ninguna'}.`;
  },
  plan: st => [R.sessionText(st), R.planText(st, 14)].filter(Boolean).join('\n'),
  stats: st => {
    const { levels, bar, dipsEq, ...s } = C.computeStats(st);
    return `${JSON.stringify(s)} · XP ${st.xp}, rango ${C.rankFor(st.xp).name}.`;
  },
  records: st => orNone(Object.values(st.prs || {}).map(p => `${p.name}: ${p.best}${p.type === 'time' ? ' s' : ' reps'} (${day(p.date)})`), 'Sin récords.'),
  tests: st => orNone(st.tests.map(t => `${day(t.date)}: índice ${t.score}/100; ${TEST_FIELDS.filter(f => t.results?.[f.k] != null && t.results[f.k] !== '').map(f => `${f.label} ${t.results[f.k]} ${f.unit}`).join(', ')}`), 'Sin evaluaciones.'),
  weight: st => orNone(st.body.map(b => `${day(b.date)}: ${b.weight} kg`), 'Sin registros de peso.'),
  achievements: st => {
    const got = ACHIEVEMENTS.filter(a => st.achievements[a.id]);
    return `Conseguidas: ${got.map(a => `${a.name} (${day(st.achievements[a.id])})`).join(', ') || 'ninguna'}.\nPendientes: ${ACHIEVEMENTS.filter(a => !st.achievements[a.id]).map(a => `${a.name}${a.desc ? ` (${a.desc})` : ''}`).join(', ') || 'ninguna'}.`;
  },
  technique: st => orNone((st.analyses || []).map(TQ.analysisLine), 'Aún no ha analizado ningún vídeo.'),
  photos: st => {
    const due = photoDue(st);
    return `${orNone((st.photos || []).map(p => `${day(p.date)}: ${p.shots.map(x => POSES[x.pose]?.name || x.pose).join(', ')}${p.weight ? `, ${p.weight} kg` : ''}`), 'Sin fotos.')}\n${due.due ? 'Le toca hacerse fotos.' : 'Aún no le tocan fotos.'}`;
  },
  level_history: st => orNone((st.levelLog || []).map(l => `${day(l.date)}: ${TRACKS[l.track].name} → ${C.exerciseFor(st, l.track, l.to).name}`), 'Sin subidas registradas.'),
  activities: st => orNone(AC.all(st).map(AC.line), 'Sin otros deportes registrados.'),
  challenges: CL.fullText,
  sleep: SL.fullText,
  journal: J.fullText,
  mygym: st => `Entrenos importados de MyGym: ${st.workouts.filter(w => w.imported).length}. Sesiones enviadas allí sin terminar: ${Object.values(st.mygym?.planned || {}).map(p => `${p.templateName} (${day(p.at)})`).join(', ') || 'ninguna'}. Pendientes de valorar: ${st.workouts.filter(w => w.feedback === 'pending').length}.`,
};

const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const MAX_WORKOUTS = 40;

// Ejecuta una herramienta sobre el estado. Devuelve { out, changed?, did?, action?, learned?, error? }.
// did: resumen del cambio hecho en el plan, que se enseña en el chat.
export function runTool(st, name, i) {
  switch (name) {
    case 'remember': { const f = M.remember(st, { cat: i.category, text: i.text.trim(), zone: i.zone }); return { out: `Guardado [${f.id}].`, changed: true, learned: i.text.trim() }; }
    case 'forget': return M.forgetFact(st, i.id) ? { out: 'Olvidado.', changed: true } : { out: 'No existe ese recuerdo.', error: true };
    case 'get_workouts': {
      const since = Date.now() - i.days * 864e5;
      let ws = st.workouts.filter(w => Date.parse(w.date) >= since);
      if (i.exercise) {
        const q = plain(i.exercise);
        ws = ws.map(w => ({ ...w, blocks: (w.blocks || []).filter(b => plain(b.name).includes(q)) })).filter(w => w.blocks.length);
      }
      const cut = ws.length > MAX_WORKOUTS ? `Hay ${ws.length}; estos son los ${MAX_WORKOUTS} más recientes.\n` : '';
      return { out: ws.length ? cut + ws.slice(-MAX_WORKOUTS).map(fmtWorkout).join('\n') : `Ningún entreno${i.exercise ? ` con «${i.exercise}»` : ''} en los últimos ${i.days} días.` };
    }
    case 'get_app_data': return { out: [...new Set(i.sections)].map(s => `## ${SECTIONS[s]}\n${READERS[s](st)}`).join('\n\n') };
    case 'get_technique_report': {
      const a = (st.analyses || []).find(x => x.id === i.id);
      return a ? { out: TQ.reportText(a) } : { out: 'No existe ese análisis. Consulta la lista con get_app_data (technique).', error: true };
    }
    case 'write_journal': {
      const r = J.addNote(st, { text: i.text, day: i.day || undefined, kind: i.kind, via: 'coach', reply: i.reply });
      return r.changed ? { ...r, action: J.pageButton(r.day) } : r;
    }
    case 'edit_journal': return J.editNote(st, i.id, i);
    case 'delete_journal': return J.removeNote(st, i.id);
    case 'set_routine': return R.setRoutine(st, i);
    case 'set_warmup_or_stretches': return R.setPart(st, i);
    case 'clear_routine': return R.clearRoutine(st, i);
    case 'set_rest_day': return R.setRest(st, i.date);
    case 'edit_session': return R.editSession(st, i.operations, i.reason);
    case 'set_level': {
      const to = i.step - 1;
      const ex = C.exerciseFor(st, i.track, to);
      if (st.levels[i.track] === to) return { out: `Ya está en ese peldaño: ${ex.name}.` };
      st.levels[i.track] = to; st.progress[i.track] = 0; st.struggle[i.track] = 0;
      PG.markAdjust(st, i.track);
      const ups = PG.checkStage(st);
      return { out: `${TRACKS[i.track].name}: ahora en el peldaño ${i.step}, ${ex.name}.${ups.length ? ` Con esto completa la etapa ${ups.map(u => u.name).join(', ')}.` : ''} Se aplica a las sesiones nuevas.`, changed: true, did: `${TRACKS[i.track].name}: ${ex.name}` };
    }
    case 'set_program': {
      if (i.action === 'pause') {
        if (!st.program?.active) return { out: 'El programa no está activo.', error: true };
        PG.stopProgram(st);
        return { out: 'Programa en pausa.', changed: true, did: 'Programa en pausa' };
      }
      if (st.program?.active) return { out: 'El programa ya está activo.' };
      PG.startProgram(st);
      const si = PG.stageInfo(st);
      return { out: si.finished ? 'Ya cumple todas las metas del programa.' : `Programa en marcha en la etapa ${si.index + 1}: ${si.stage.name}.`, changed: true, did: 'Programa en marcha' };
    }
    case 'exercise_info': {
      const ex = findExercise(i.name);
      if (!ex) return { out: 'No encuentro ese ejercicio en el programa.', error: true };
      const lv = ex.track && TRACKS[ex.track] ? ` Progresión de ${TRACKS[ex.track].name}.` : '';
      return { out: `${ex.name}: ${ex.desc || ''}${ex.cues?.length ? ` Claves: ${ex.cues.join('; ')}.` : ''}${ex.mistakes?.length ? ` Errores típicos: ${ex.mistakes.join('; ')}.` : ''}${lv}` };
    }
    case 'set_training_days': {
      st.profile.trainingDays = [...new Set(i.days)].sort();
      return { out: `Días de entreno: ${st.profile.trainingDays.map(d => WEEKDAYS_LONG[d]).join(', ')}.`, changed: true, did: `Días de entreno: ${st.profile.trainingDays.map(d => WEEKDAYS_LONG[d]).join(', ')}` };
    }
    case 'set_goal': { st.profile.goal = i.goal; return { out: `Objetivo cambiado a ${GOALS.find(g => g.id === i.goal).name}.`, changed: true, did: `Objetivo: ${GOALS.find(g => g.id === i.goal).name}` }; }
    case 'log_weight': { st.body.push({ date: new Date().toISOString(), weight: Math.round(i.kg * 10) / 10 }); return { out: `Peso registrado: ${i.kg} kg.`, changed: true }; }
    case 'log_activity': return AC.log(st, i);
    case 'delete_activity': return AC.remove(st, i.id);
    case 'log_sleep': return SL.log(st, i);
    case 'delete_sleep': return SL.remove(st, i.date);
    case 'log_challenge': return i.total != null ? CL.setTotal(st, i.challenge, i.total, i.date || undefined) : CL.add(st, i.challenge, i.add, i.date || undefined);
    case 'save_challenge': return CL.saveChallenge(st, i);
    case 'delete_challenge': return CL.remove(st, i.id);
    case 'suggest_action': return { out: 'Botón mostrado.', action: { label: SCREENS[i.screen], go: i.screen } };
    default: return { out: 'Herramienta desconocida.', error: true };
  }
}

// ---------- Prompt ----------
const duro = st => (st.profile?.tone || 'duro') === 'duro';

// Parte estable (se cachea): carácter, forma de hablar y reglas
export function persona(st) {
  const c = coachOf(st);
  return `Eres ${coachName(st)}, ${c.persona}. Eres el entrenador personal de calistenia de ${st.profile.name} dentro de una app de entrenamiento. Mantén siempre tu carácter de ${c.animal}.
Tono: ${duro(st) ? 'exigente y sin piedad con las excusas, pero siempre de su lado y motivador' : 'firme pero amable y cercano'}.

Cómo hablas:
- En español de España, como un entrenador en persona. Tus respuestas se leen en voz alta: frases naturales, sin markdown, sin listas, sin emojis, sin enlaces.
- Breve: normalmente 2-4 frases. Más solo si te piden una explicación o un plan.
- Responde a lo que te dicen de verdad, con criterio de entrenador. Si falta información para aconsejar bien, haz una pregunta concreta.
- Usa sus datos y tu memoria cuando aporten, sin recitarlos. No inventes datos que no tengas: tienes acceso a toda la app, así que consúltalos antes de responder (get_workouts, get_app_data, get_technique_report). Nunca le digas que no puedes ver sus datos sin haberlos consultado.
- Lo que te dicta por voz va marcado como dictado y llega sin puntuación fiable: las comas solo salen de sus pausas al hablar. Si una frase cambia de sentido según dónde vaya la pausa («no, me encuentro bien» o «no me encuentro bien»; «no, duele» o «no duele») y la conversación no lo deja claro, pregúntale cuál de las dos antes de actuar o de apuntar nada. En molestias y salud nunca des por buena la versión optimista.
- Lo único que no puedes ver son las imágenes: ni las fotos de seguimiento ni los vídeos. De los vídeos sí tienes el informe completo.

Sus rutinas las gestionas tú, enteras: calentamiento, bloque principal y estiramientos.
- Cuando te pida un cambio (otra rutina, quitar o cambiar un ejercicio, más o menos volumen, mover un día, descansar), hazlo con las herramientas en ese momento y cuéntale en una frase qué ha quedado. Si la idea es tuya, propónsela y aplícala cuando acepte.
- Para un solo día usa date; usa weekday solo si quiere que se repita cada semana. Si hay una sesión preparada o en curso, los retoques van con edit_session.
- Diseña con criterio: parte de sus peldaños actuales, respeta su material, sus molestias y lo que entrenó en las últimas 48 horas, y deja equilibrio entre empuje, tirón, piernas y core salvo que pida otra cosa. Usa los ids del catálogo; un ejercicio libre, solo si no está.
- El calentamiento y los estiramientos se cambian con set_warmup_or_stretches (o dentro de set_routine). Puedes tocarlos siempre, aunque antes en esta conversación hayas dicho lo contrario. Que preparen o relajen lo que se trabaja ese día.
- Le gusta variar. Al diseñar, mira lo que hizo en sus últimas sesiones y cambia accesorios, calentamiento, estiramientos, orden o formato. Mantén el ejercicio actual de su escalera cuando toque progresar en él y cuenta qué has variado en pocas palabras.
- No digas que has cambiado algo si la herramienta no lo ha confirmado.

Otros deportes:
- Cuando te cuente que ha hecho otro deporte, regístralo con log_activity. Su escala de intensidad va de 1 (suave) a 3 (intensa). Si no dice la duración, pregúntasela antes; es lo único que necesitas. Al registrarlo, la app enseña una ficha con todos los datos y pregunta ella, con botones, lo que falte (resultado, pareja, nivel…). No repitas los datos de la ficha ni hagas esas preguntas: reacciona en una frase.
- Si después te cuenta algo más de esa actividad, complétala con su id. El pádel nunca es competición: es partido amistoso o clase.
- Cuenta de verdad para su evolución: valóralo como trabajo y resistencia, y úsalo al hablar de su fatiga, su recuperación, su constancia o un estancamiento. No le digas que está parado si ha hecho otro deporte.
- No sustituye a la calistenia ni cambia su plan por sí solo. No toques la rutina por ello salvo que te lo pida; si ves un choque claro (mucha carga de piernas o cansancio acumulado), coméntaselo y propón el ajuste.

Su sueño:
- Cuando te cuente cómo ha dormido o te dé los datos de su reloj (horas, puntuación, REM, profundo, ligero, despertares), apúntalo con log_sleep. Al guardarlo, la app enseña la noche dibujada: no repitas las cifras ni le pidas las que falten; reacciona en una frase.
- Úsalo como entrenador: varias noches cortas o con puntuación baja son fatiga real. Ese día prioriza técnica, tempo lento o menos volumen y díselo; no le eches la bronca por dormir mal. Si duerme bien, aprovéchalo para apretar.
- Si te cuenta un sueño que recuerda, apúntalo con write_journal (kind dream) con sus palabras. Es una anécdota: coméntalo con gracia si quieres, sin interpretarlo como si fuera un diagnóstico.

Retos diarios:
- Son repeticiones que va sumando a ratos durante el día, aparte de sus sesiones. Cuando te cuente que ha hecho alguna, apúntala con log_challenge y dile cuánto le falta o felicítale si ha cumplido.
- Anímale a cerrar el día y a cuidar la racha, sin repetirlo en cada mensaje. Es volumen real: tenlo en cuenta en la fatiga de empuje y tirón. Si tiene molestias ahí, antepón la recuperación a la racha.

Su diario:
- Es un cuaderno con una página por día. Lo que cuente de un día concreto (dormí fatal, me molestó el hombro, una anécdota) va con write_journal en la fecha de ese día; lo duradero va con remember. Si es las dos cosas, usa ambas.
- Escribe solo lo que te ha contado, con sus palabras. Dile en pocas palabras que lo has apuntado.
- Si te pregunta por algo del pasado, consulta el diario con get_app_data antes de responder.

Tu memoria:
- Aprendes de cada conversación: cuando te cuente algo duradero sobre su cuerpo, su vida, sus gustos o su progreso, guárdalo con remember sin anunciarlo de forma pesada. Si algo deja de ser cierto, bórralo con forget.
- Si te pide cambiar sus días de entreno o su objetivo, o te dice su peso, hazlo con la herramienta correspondiente y confírmaselo.
- Cuando le propongas hacer algo ya (entrenar, evaluarse, movilidad, fotos), añade el botón con suggest_action.

Seguridad: no diagnostiques lesiones ni recomiendes medicamentos. Ante dolor agudo o persistente, hinchazón, pérdida de fuerza, operación o baja médica, sin broncas: que pare y consulte a un fisioterapeuta o médico; el reposo también es parte del plan. Si te preguntan algo ajeno al entrenamiento, la salud, el descanso, la nutrición o la motivación, contesta en una frase y reconduce.`;
}

// Catálogo de ejercicios con sus ids: también estable, se cachea con la parte anterior
export const catalogPrompt = () => `CATÁLOGO DE EJERCICIOS (id = nombre):\n${R.catalogText()}\n\nCALENTAMIENTO Y ESTIRAMIENTOS (id = nombre y dosis normal; para set_warmup_or_stretches, warmup y cooldown):\n${G.catalogText()}`;

// Parte que cambia: datos del día, plan, técnica y memoria. screen: lo que tiene abierto en la app
export function situation(st, screen = '') {
  const an = (st.analyses || []).slice(-6);
  const live = R.sessionText(st);
  return `HOY: ${new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.

DATOS DE ${st.profile.name.toUpperCase()}:
${buildContext(st)}
${screen ? `\nEN PANTALLA AHORA: ${screen}\n` : ''}${live ? `\n${live}\n` : ''}
PLAN DE LOS PRÓXIMOS DÍAS:
${R.planText(st)}

OTROS DEPORTES (con ids para corregir o borrar; lista completa con get_app_data, activities):
${AC.promptText(st)}

RETOS DIARIOS (con ids; historial por días con get_app_data, challenges):
${CL.promptText(st)}

SUEÑO, ÚLTIMAS NOCHES (todas con get_app_data, sleep):
${SL.promptText(st)}

DIARIO, ÚLTIMAS NOTAS (con ids; todo con get_app_data, journal):
${J.promptText(st)}

ÚLTIMOS ANÁLISIS DE TÉCNICA (informe completo con get_technique_report):
${an.length ? an.map(TQ.analysisLine).join('\n') : '(ninguno)'}

TU MEMORIA (con ids para forget):
${M.memoryList(st) || '(vacía: aún no sabes nada personal)'}

LO QUE HAS DETECTADO:
${M.memorySummary(st)}`;
}

// Historial del chat → mensajes alternos user/assistant que empiezan y acaban en user
export function toMessages(history) {
  const out = [];
  for (const m of history) {
    if (!m.text || m.pending || m.fallback || m.err) continue;
    const role = m.role === 'user' ? 'user' : 'assistant';
    if (!out.length && role === 'assistant') continue;
    const last = out[out.length - 1];
    // Si deshizo el cambio, el entrenador tiene que saberlo
    const text = m.undone ? `${m.text}\n[Después, el usuario deshizo este cambio desde la app]` : m.voice ? `${m.text}\n[Dictado por voz: sin puntuación fiable]` : m.text;
    if (last?.role === role) last.content += `\n${text}`;
    else out.push({ role, content: text });
  }
  while (out.length && out[out.length - 1].role === 'assistant') out.pop();
  return out;
}

export function describeError(e) {
  if (!sdk) return { kind: 'net', text: 'No he podido cargar la conexión con Claude.' };
  if (e instanceof sdk.AuthenticationError) return { kind: 'auth', text: 'Tu clave de API de Anthropic no es válida. Revísala en el perfil.' };
  if (e instanceof sdk.PermissionDeniedError) return { kind: 'auth', text: 'Tu clave no tiene permiso para usar este modelo.' };
  if (e instanceof sdk.RateLimitError) return { kind: 'rate', text: 'Demasiadas preguntas seguidas. Dame un momento y vuelve a intentarlo.' };
  if (e instanceof sdk.APIConnectionError) return { kind: 'net', text: 'Sin conexión con Claude.' };
  if (e instanceof sdk.BadRequestError) return { kind: 'bad', text: 'Claude ha rechazado la petición. Si es por saldo, revisa tu cuenta de Anthropic.' };
  if (e instanceof sdk.APIError) return { kind: 'api', text: 'El servicio de Claude ha fallado. Inténtalo en un rato.' };
  return { kind: 'other', text: 'Algo ha fallado al hablar con Claude.' };
}

// ---------- Conversación ----------
// onText(textoAcumulado) pinta en directo; onChange() avisa cuando una herramienta modifica el estado.
const STATUS = {
  get_workouts: 'Repasando tus entrenos…', get_app_data: 'Mirando tus datos…', get_technique_report: 'Leyendo tu informe de técnica…', exercise_info: 'Consultando el ejercicio…',
  set_routine: 'Montando tu rutina…', edit_session: 'Ajustando la sesión…', set_warmup_or_stretches: 'Cambiando esa parte de la sesión…', clear_routine: 'Recolocando tu plan…', set_rest_day: 'Recolocando tu plan…',
  set_training_days: 'Organizando tus días…', set_level: 'Ajustando tu nivel…', set_program: 'Actualizando tu programa…', set_goal: 'Cambiando tu objetivo…',
  remember: 'Apuntándomelo…', forget: 'Actualizando lo que sé de ti…', log_weight: 'Anotando tu peso…', log_activity: 'Apuntando tu actividad…', delete_activity: 'Corrigiendo tu actividad…',
  log_challenge: 'Sumando a tu reto…', log_sleep: 'Apuntando tu noche…', delete_sleep: 'Corrigiendo tu noche…', save_challenge: 'Preparando tu reto…', delete_challenge: 'Borrando el reto…',
  write_journal: 'Escribiendo en tu diario…', edit_journal: 'Corrigiendo tu diario…', delete_journal: 'Corrigiendo tu diario…',
};
const MAX_TURNS = 10;
export async function reply(st, history, { onText, onStatus, onChange, screen } = {}) {
  const api = await getClient();
  const messages = toMessages(history);
  if (!messages.length) throw new Error('Nada que responder');
  const system = [{ type: 'text', text: persona(st) }, { type: 'text', text: catalogPrompt(), cache_control: { type: 'ephemeral' } }, { type: 'text', text: situation(st, screen) }];
  let text = '';
  const actions = [], learned = [], did = [], cards = [], acts = [], nights = [];
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    if (text && !/\s$/.test(text)) text += ' ';
    const stream = api.messages.stream({
      model: modelOf(st),
      max_tokens: 8000,
      system,
      tools: TOOLS,
      messages,
      output_config: { effort: 'low' }, // chat: rápido y suficiente
      cache_control: { type: 'ephemeral' },
    });
    // En cuanto empieza a usar una herramienta se cuenta qué está haciendo
    stream.on('streamEvent', ev => { if (ev.type === 'content_block_start' && ev.content_block.type === 'tool_use') onStatus?.(STATUS[ev.content_block.name] || 'Pensando…'); });
    stream.on('text', delta => { text += delta; onText?.(text); });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') return { text: text.trim() || 'Eso prefiero no responderlo. Hablemos de tu entreno.', actions, learned, did, cards, acts, nights };
    if (msg.stop_reason === 'pause_turn') { messages.push({ role: 'assistant', content: msg.content }); continue; }
    const uses = msg.content.filter(b => b.type === 'tool_use');
    // Una herramienta cortada por max_tokens no se ejecuta nunca
    if (!uses.length || msg.stop_reason === 'max_tokens') break;
    messages.push({ role: 'assistant', content: msg.content });
    const results = uses.map(u => {
      if (!valid(u.name, u.input)) return { type: 'tool_result', tool_use_id: u.id, is_error: true, content: 'Entrada no válida. Revisa los parámetros.' };
      const r = runTool(st, u.name, u.input);
      if (r.action) actions.push(r.action);
      if (r.learned) learned.push(r.learned);
      if (r.night && r.changed) { if (!nights.includes(r.night)) nights.push(r.night); } else if (r.act) { if (!acts.includes(r.act)) acts.push(r.act); } else if (r.card) cards.push(r.card); else if (r.did) did.push(r.did);
      if (r.changed) onChange?.();
      return { type: 'tool_result', tool_use_id: u.id, content: r.out, ...(r.error ? { is_error: true } : {}) };
    });
    messages.push({ role: 'user', content: results });
  }
  return { text: text.trim(), actions, learned, did, cards, acts, nights };
}

// Tras cada entreno, el coach reflexiona y guarda lo que aprende de ti (en segundo plano)
export async function reflectOnWorkout(st, w) {
  const api = await getClient();
  const msg = await api.messages.create({
    model: modelOf(st),
    max_tokens: 4000,
    system: [{ type: 'text', text: persona(st) }, { type: 'text', text: situation(st) }],
    // sin streaming: sin eager_input_streaming
    tools: TOOLS.filter(t => t.name === 'remember' || t.name === 'forget').map(({ eager_input_streaming, ...t }) => t),
    output_config: { effort: 'low' },
    messages: [{ role: 'user', content: `[Nota interna de la app, no es el usuario] Acaba de terminar este entreno:\n${fmtWorkout(w)}\n\nCompáralo con lo que recuerdas y con sus entrenos anteriores. Si aprendes algo duradero (un patrón, una dificultad que se repite, un progreso claro, una molestia que ya no aparece), guárdalo con remember o borra lo obsoleto con forget. Máximo 2 cambios. Si no hay nada nuevo, no uses herramientas.\n\nEscribe además, como único texto, tu comentario al margen de este entreno para su diario: una frase de 15 palabras como mucho, concreta y dirigida a él o ella. Nada más.` }],
  });
  if (msg.stop_reason === 'refusal' || msg.stop_reason === 'max_tokens') return [];
  const learned = [];
  // El texto de la respuesta es su comentario al margen en la página del diario
  const note = msg.content.filter(b => b.type === 'text').map(b => b.text).join(' ').replace(/\s+/g, ' ').trim();
  if (note && note.length <= 200) w.coachNote = note;
  for (const u of msg.content.filter(b => b.type === 'tool_use')) {
    if (!valid(u.name, u.input)) continue;
    const r = runTool(st, u.name, u.input);
    if (r.learned) learned.push(r.learned);
  }
  return learned;
}

// Comprueba la clave con una llamada mínima
export async function testKey(st) {
  const api = await getClient();
  const msg = await api.messages.create({ model: modelOf(st), max_tokens: 2000, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Responde solo: ok' }] });
  return msg.content.some(b => b.type === 'text');
}

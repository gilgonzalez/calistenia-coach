// Cerebro del entrenador con Claude (API de Anthropic): conversación libre, memoria que escribe
// el propio modelo y acciones sobre tu plan. La clave de API se guarda solo en este dispositivo.
import { TRACKS, GOALS, WEEKDAYS_LONG } from './data.js';
import * as M from './memory.js';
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
const SCREENS = { checkin: '💪 Empezar entreno', program: '🗺️ Ver programa', history: '📊 Ver historial', profile: '👤 Ir al perfil', test: '📏 Hacer evaluación', mobility: '🧘 Movilidad', photos: '📸 Seguimiento visual', tech: '📹 Analizar técnica' };
const tool = (name, description, properties, required = []) => ({
  name, description, eager_input_streaming: true,
  input_schema: { type: 'object', properties, required, additionalProperties: false },
});

export const TOOLS = [
  tool('remember', 'Guarda en tu memoria algo duradero y útil sobre el usuario para personalizar sus entrenos: lesiones o molestias, preferencias, gustos, horarios, motivaciones, vida, alimentación, sueño o progresos. Úsala cada vez que te cuente algo así, sin pedir permiso. Si ya lo recordabas, guárdalo igual para actualizarlo. No guardes trivialidades.', {
    category: { type: 'string', enum: M.MEMORY_CATS, description: 'pain = molestia o lesión; pref = gustos y preferencias; progress = logros o dificultades; note = otra cosa' },
    text: { type: 'string', description: 'El recuerdo, breve y en tercera persona. Ej.: "Le molesta el hombro derecho al hacer fondos".' },
    zone: { type: 'string', enum: ZONES, description: 'Solo para category=pain: zona afectada.' },
  }, ['category', 'text']),
  tool('forget', 'Borra un recuerdo que ya no es cierto (p. ej. una molestia curada). Usa el id entre corchetes de tu memoria.', {
    id: { type: 'string' },
  }, ['id']),
  tool('get_workouts', 'Consulta el detalle de sus entrenos recientes: ejercicios, series hechas frente al objetivo, esfuerzo percibido y saltos. Úsala antes de opinar sobre cómo le fue un entreno concreto.', {
    days: { type: 'integer', minimum: 1, maximum: 120, description: 'Cuántos días hacia atrás' },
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
  tool('suggest_action', 'Muestra un botón en el chat para llevarle a una pantalla de la app (empezar el entreno, evaluación, movilidad, fotos de seguimiento…). Úsala cuando le propongas hacer algo concreto ahora.', {
    screen: { type: 'string', enum: Object.keys(SCREENS) },
  }, ['screen']),
];

// Validación propia: con eager_input_streaming el servidor ya no valida la entrada
export function valid(name, i) {
  if (!i || typeof i !== 'object') return false;
  switch (name) {
    case 'remember': return M.MEMORY_CATS.includes(i.category) && typeof i.text === 'string' && i.text.trim().length > 2 && (i.zone == null || ZONES.includes(i.zone));
    case 'forget': return typeof i.id === 'string';
    case 'get_workouts': return Number.isInteger(i.days) && i.days >= 1 && i.days <= 120;
    case 'exercise_info': return typeof i.name === 'string' && i.name.trim().length > 1;
    case 'set_training_days': return Array.isArray(i.days) && i.days.length >= 1 && i.days.length <= 7 && i.days.every(d => Number.isInteger(d) && d >= 0 && d <= 6);
    case 'set_goal': return GOALS.some(g => g.id === i.goal);
    case 'log_weight': return typeof i.kg === 'number' && i.kg >= 25 && i.kg <= 300;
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

// Ejecuta una herramienta sobre el estado. Devuelve { out, changed?, action?, learned?, error? }.
export function runTool(st, name, i) {
  switch (name) {
    case 'remember': { const f = M.remember(st, { cat: i.category, text: i.text.trim(), zone: i.zone }); return { out: `Guardado [${f.id}].`, changed: true, learned: i.text.trim() }; }
    case 'forget': return M.forgetFact(st, i.id) ? { out: 'Olvidado.', changed: true } : { out: 'No existe ese recuerdo.', error: true };
    case 'get_workouts': {
      const since = Date.now() - i.days * 864e5;
      const ws = st.workouts.filter(w => Date.parse(w.date) >= since).slice(-15);
      return { out: ws.length ? ws.map(fmtWorkout).join('\n') : `Ningún entreno en los últimos ${i.days} días.` };
    }
    case 'exercise_info': {
      const ex = findExercise(i.name);
      if (!ex) return { out: 'No encuentro ese ejercicio en el programa.', error: true };
      const lv = ex.track && TRACKS[ex.track] ? ` Progresión de ${TRACKS[ex.track].name}.` : '';
      return { out: `${ex.name}: ${ex.desc || ''}${ex.cues?.length ? ` Claves: ${ex.cues.join('; ')}.` : ''}${ex.mistakes?.length ? ` Errores típicos: ${ex.mistakes.join('; ')}.` : ''}${lv}` };
    }
    case 'set_training_days': {
      st.profile.trainingDays = [...new Set(i.days)].sort();
      return { out: `Días de entreno: ${st.profile.trainingDays.map(d => WEEKDAYS_LONG[d]).join(', ')}.`, changed: true };
    }
    case 'set_goal': { st.profile.goal = i.goal; return { out: `Objetivo cambiado a ${GOALS.find(g => g.id === i.goal).name}.`, changed: true }; }
    case 'log_weight': { st.body.push({ date: new Date().toISOString(), weight: Math.round(i.kg * 10) / 10 }); return { out: `Peso registrado: ${i.kg} kg.`, changed: true }; }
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
- Usa sus datos y tu memoria cuando aporten, sin recitarlos. No inventes datos que no tengas: si necesitas el detalle de sus entrenos, consúltalo con get_workouts.

Tu memoria:
- Aprendes de cada conversación: cuando te cuente algo duradero sobre su cuerpo, su vida, sus gustos o su progreso, guárdalo con remember sin anunciarlo de forma pesada. Si algo deja de ser cierto, bórralo con forget.
- Si te pide cambiar sus días de entreno o su objetivo, o te dice su peso, hazlo con la herramienta correspondiente y confírmaselo.
- Cuando le propongas hacer algo ya (entrenar, evaluarse, movilidad, fotos), añade el botón con suggest_action.

Seguridad: no diagnostiques lesiones ni recomiendes medicamentos. Ante dolor agudo o persistente, hinchazón, pérdida de fuerza, operación o baja médica, sin broncas: que pare y consulte a un fisioterapeuta o médico; el reposo también es parte del plan. Si te preguntan algo ajeno al entrenamiento, la salud, el descanso, la nutrición o la motivación, contesta en una frase y reconduce.`;
}

// Parte que cambia: datos del día y memoria
export function situation(st) {
  return `HOY: ${new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}.

DATOS DE ${st.profile.name.toUpperCase()}:
${buildContext(st)}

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
    if (last?.role === role) last.content += `\n${m.text}`;
    else out.push({ role, content: m.text });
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
export async function reply(st, history, { onText, onChange } = {}) {
  const api = await getClient();
  const messages = toMessages(history);
  if (!messages.length) throw new Error('Nada que responder');
  const system = [{ type: 'text', text: persona(st) }, { type: 'text', text: situation(st) }];
  let text = '';
  const actions = [], learned = [];
  for (let turn = 0; turn < 5; turn++) {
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
    stream.on('text', delta => { text += delta; onText?.(text); });
    const msg = await stream.finalMessage();
    if (msg.stop_reason === 'refusal') return { text: text.trim() || 'Eso prefiero no responderlo. Hablemos de tu entreno.', actions, learned };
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
      if (r.changed) onChange?.();
      return { type: 'tool_result', tool_use_id: u.id, content: r.out, ...(r.error ? { is_error: true } : {}) };
    });
    messages.push({ role: 'user', content: results });
  }
  return { text: text.trim(), actions, learned };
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
    messages: [{ role: 'user', content: `[Nota interna de la app, no es el usuario] Acaba de terminar este entreno:\n${fmtWorkout(w)}\n\nCompáralo con lo que recuerdas y con sus entrenos anteriores. Si aprendes algo duradero (un patrón, una dificultad que se repite, un progreso claro, una molestia que ya no aparece), guárdalo con remember o borra lo obsoleto con forget. Máximo 2 cambios. Si no hay nada nuevo, no uses herramientas. No escribas texto.` }],
  });
  if (msg.stop_reason === 'refusal' || msg.stop_reason === 'max_tokens') return [];
  const learned = [];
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

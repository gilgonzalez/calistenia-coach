// Traducción entre el formato de MyGym (workouts con secciones) y el de este coach (sesiones con bloques).
// Sin red ni DOM: todo lo que toca Supabase vive en mygym.js.
import { TRACKS, WARMUP, COOLDOWN } from './data.js';

const rid = () => Math.random().toString(36).slice(2, 10);
const posInt = (v, def) => (Number.isFinite(+v) && +v > 0 ? Math.round(+v) : def);

// Identificadores estables para que reintentar una subida nunca duplique nada en MyGym
export const externalWorkoutId = sessionId => `cc:${sessionId}`;
export const externalLogId = workoutId => `cc:${workoutId}`;
export const importedId = logId => `mg-${logId}`;

// ---------- MyGym → sesión del coach ----------

// Un ejercicio de MyGym convertido en bloque del motor de sesiones.
// No cuenta para la progresión por escaleras (track null, counts false): eso solo lo decide el coach.
function exerciseBlock(ex) {
  const timed = ex.type === 'time';
  const emom = ex.type === 'emom';
  const sets = posInt(ex.sets, 1);
  const target = timed ? posInt(ex.duration, 30) : posInt(ex.reps, 10);
  // EMOM: al acabar las reps se descansa lo que quede del minuto (aprox. 3 s por repetición)
  const rest = emom ? Math.max(10, posInt(ex.duration, 60) - target * 3) : Math.max(0, Math.round(+ex.rest || 0)) || (timed ? 30 : 60);
  const steps = ex.tutorial?.steps || [];
  return {
    uid: rid(), track: null, level: 0, intent: 'extra', exId: `mg:${ex.id}`, name: ex.name || 'Ejercicio',
    type: timed ? 'time' : 'reps', side: false,
    desc: ex.description || '', cues: steps.map(s => s.title).filter(Boolean), mistakes: [], joints: [],
    isAlt: false, needs: null, targets: Array(sets).fill(target), baseTarget: target, baseSets: sets,
    rest, tempo: null, counts: false, tag: emom ? 'EMOM' : null, logs: [], rpe: null, skipped: false,
  };
}

// workout: la forma que devuelve fetchWorkout (secciones ordenadas con sus ejercicios)
export function workoutToSession(workout, { now = new Date() } = {}) {
  const blocks = [];
  const sections = [];
  for (const sec of workout.sections || []) {
    const idx = [];
    for (const ex of sec.exercises || []) { idx.push(blocks.length); blocks.push(exerciseBlock(ex)); }
    if (idx.length) sections.push({ name: sec.name || '', order: sec.type === 'linear' ? 'linear' : 'single', blocks: idx });
  }
  const author = workout.user?.name || workout.user?.username || null;
  return {
    id: rid(), createdAt: now.toISOString(), template: null, templateName: workout.title,
    source: 'mygym', mgWorkoutId: workout.id, title: workout.title, author,
    mode: 'mygym', format: 'normal', cycle: null, checkin: null,
    notes: [{ icon: '🏋️', text: `Rutina de MyGym${author ? ` creada por ${author}` : ''}. Yo te guío; tú registra cada serie como siempre.` }],
    // Las rutinas de MyGym no traen calentamiento: el coach no deja entrenar en frío
    warmup: [...WARMUP.general], blocks, sections, cooldown: COOLDOWN,
  };
}

// Orden de las series de una sesión con secciones de MyGym:
// 'single' = todas las series de un ejercicio antes del siguiente; 'linear' = circuito por rondas.
export function sectionSteps(session) {
  const steps = [];
  for (const sec of session.sections) {
    if (sec.order === 'linear') {
      const rounds = Math.max(...sec.blocks.map(i => session.blocks[i].targets.length));
      for (let s = 0; s < rounds; s++) {
        sec.blocks.forEach(i => { const b = session.blocks[i]; if (s < b.targets.length) steps.push({ b: i, s, rest: b.rest }); });
      }
    } else {
      sec.blocks.forEach(i => session.blocks[i].targets.forEach((_, s) => steps.push({ b: i, s, rest: session.blocks[i].rest })));
    }
  }
  return steps;
}

// ---------- Sesión del coach → workout de MyGym ----------

const exerciseInput = b => {
  const timed = b.type === 'time';
  const top = Math.max(1, ...(b.targets || [1]));
  return {
    name: b.name,
    description: b.desc || '',
    type: timed ? 'time' : 'reps',
    sets: Math.max(1, (b.targets || []).length),
    reps: timed ? null : top,
    duration: timed ? top * (b.side ? 2 : 1) : null,
    rest: Number.isFinite(b.rest) ? b.rest : 90,
    muscle_groups: b.track && TRACKS[b.track] ? [TRACKS[b.track].name] : [],
    equipment: [],
  };
};

const routineInput = it => ({
  name: it.name,
  description: it.desc || '',
  type: it.reps ? 'reps' : 'time',
  sets: posInt(it.sets, 1),
  reps: it.reps ? posInt(it.reps, 10) : null,
  duration: it.reps ? null : posInt(it.secs, 30) * (it.side ? 2 : 1),
  rest: 0,
  muscle_groups: [],
  equipment: [],
});

export function estimateMinutes(s) {
  const work = (s.blocks || []).reduce((a, b) => {
    const top = Math.max(1, ...(b.targets || [1]));
    return a + (b.targets || []).length * ((b.type === 'time' ? top : top * 3) + (Number.isFinite(b.rest) ? b.rest : 90));
  }, 0);
  const extra = [...(s.warmup || []), ...(s.cooldown || [])].reduce((a, it) => a + posInt(it.secs, 30) * (it.side ? 2 : 1) * posInt(it.sets, 1), 0);
  return Math.max(5, Math.round((work + extra) / 60));
}

// s: sesión planificada (buildSession) o entreno terminado (state.workouts); coach: nombre del entrenador
export function sessionToWorkoutInput(s, { coach = 'Bruno', title } = {}) {
  const blocks = (s.blocks || []).filter(b => !b.skipped);
  const sections = [];
  if (s.warmup?.length) sections.push({ name: 'Calentamiento', orderType: 'single', exercises: s.warmup.map(routineInput) });
  if (s.format === 'superset') {
    // Superseries: cada pareja es un mini circuito
    for (let i = 0; i < blocks.length; i += 2) {
      sections.push({ name: `Superserie ${i / 2 + 1}`, orderType: 'linear', exercises: blocks.slice(i, i + 2).map(exerciseInput) });
    }
  } else if (blocks.length) {
    sections.push({ name: 'Bloque principal', orderType: 'single', exercises: blocks.map(exerciseInput) });
  }
  if (s.cooldown?.length) sections.push({ name: 'Vuelta a la calma', orderType: 'single', exercises: s.cooldown.map(routineInput) });

  const minutes = s.duration || estimateMinutes(s);
  const notes = (s.notes || []).map(n => `${n.icon} ${n.text}`).join('\n');
  const levels = blocks.map(b => b.level || 0);
  const avg = levels.length ? levels.reduce((a, v) => a + v, 0) / levels.length : 0;
  return {
    title: title || `${coach}: ${s.templateName || 'Sesión de calistenia'}`,
    description: `Rutina creada por ${coach} en Calistenia Coach.${notes ? `\n\n${notes}` : ''}`,
    difficulty: avg >= 6 ? 'advanced' : avg >= 3 ? 'intermediate' : 'beginner',
    tags: ['Calisthenics', 'Strength'],
    visibility: 'private',
    estimated_time: minutes * 60, // MyGym lo guarda en segundos
    exp_earned: minutes * 10, // misma fórmula base que el editor de MyGym

    audio: [],
    sections,
  };
}

// Detalle de un entreno terminado para workout_logs.details (series hechas frente a objetivo)
export const logDetails = w => ({
  app: 'calistenia-coach',
  mode: w.mode, format: w.format, sets: w.sets, reps: w.reps, secs: w.secs, perfect: !!w.perfect,
  blocks: (w.blocks || []).map(b => ({ name: b.name, type: b.type, track: b.track, targets: b.targets, logs: b.logs, rpe: b.rpe, skipped: !!b.skipped })),
});

// ---------- Registro de MyGym → historial del coach ----------

export function logToWorkout(log) {
  return {
    id: importedId(log.id), date: log.completed_at, kind: 'training', source: 'mygym', imported: true,
    mode: 'mygym', format: 'normal', template: null, checkin: null,
    title: log.workouts?.title || 'Entreno en MyGym', mgWorkoutId: log.workout_id || null, mgLogId: log.id,
    duration: Math.max(1, Math.round((log.duration_seconds || 0) / 60)),
    sets: 0, reps: 0, secs: 0, perfect: false, attemptsHit: 0, prs: 0, levelUps: [],
    blocks: [], xp: Math.max(0, Math.min(1000, log.xp_earned || 0)),
    notes: log.notes || null, feeling: log.feeling || null,
  };
}

// Mezcla en el estado los registros nuevos de MyGym. Devuelve los añadidos.
export function mergeLogs(state, logs) {
  const have = new Set(state.workouts.map(w => w.id));
  const added = [];
  for (const log of logs) {
    if (!log?.id || !log.completed_at || log.source === 'calistenia' || have.has(importedId(log.id))) continue;
    const w = logToWorkout(log);
    state.workouts.push(w);
    have.add(w.id);
    added.push(w);
  }
  if (added.length) {
    state.workouts.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    state.xp += added.reduce((a, w) => a + w.xp, 0);
  }
  return added;
}

// Entrenos hechos aquí que aún no están en MyGym
export const pendingUploads = state => state.workouts.filter(w => w.kind === 'training' && !w.imported && !w.mg?.logId);

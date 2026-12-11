// Programa por etapas: un camino de 7 etapas que se avanza cumpliendo metas.
// Una meta = alcanzar un nivel en una escalera. Los niveles suben con los checkpoints del motor.
import { exerciseFor } from './coach.js';

const S = (A, B, C) => ({ A, B, C });

export const STAGES = [
  {
    id: 'cimientos', icon: '🧱', name: 'Cimientos',
    intro: 'Aprendes los cuatro patrones básicos (empujar, tirar, piernas y core) con buena técnica y sin dolor.',
    sessions: S(['pull', 'push', 'legs', 'core'], ['legs', 'pull', 'core', 'push'], ['push', 'legs', 'pull', 'core']),
    goals: [{ track: 'push', level: 2 }, { track: 'pull', level: 2 }, { track: 'legs', level: 1 }, { track: 'core', level: 2 }],
  },
  {
    id: 'base', icon: '🪵', name: 'Base sólida',
    intro: 'Flexiones de verdad, primeras negativas en barra y preparas los hombros para los fondos.',
    sessions: S(['pull', 'push', 'legs', 'core'], ['legs', 'dips', 'pull', 'core'], ['push', 'pull', 'dips', 'legs', 'core']),
    goals: [{ track: 'push', level: 3 }, { track: 'pull', level: 3 }, { track: 'legs', level: 2 }, { track: 'core', level: 3 }, { track: 'dips', level: 2 }],
  },
  {
    id: 'dominada', icon: '🧗', name: 'Primera dominada',
    intro: 'La tracción manda: la entrenas en todas las sesiones hasta sacar tus primeras dominadas.',
    sessions: S(['pull', 'dips', 'legs', 'core'], ['pull', 'push', 'legs', 'core'], ['pull', 'dips', 'core', 'legs']),
    goals: [{ track: 'pull', level: 4 }, { track: 'dips', level: 3 }, { track: 'legs', level: 3 }, { track: 'core', level: 4 }],
  },
  {
    id: 'empuje', icon: '⬇️', name: 'Empuje fuerte',
    intro: 'Fondos completos en paralelas, flexiones avanzadas y primer contacto con el pino.',
    sessions: S(['dips', 'pull', 'legs', 'core'], ['push', 'handstand', 'pull', 'core'], ['dips', 'push', 'handstand', 'legs', 'core']),
    goals: [{ track: 'dips', level: 4 }, { track: 'push', level: 5 }, { track: 'handstand', level: 1 }, { track: 'core', level: 5 }],
  },
  {
    id: 'fuerza', icon: '📈', name: 'Fuerza real',
    intro: 'Dominadas pronas, piernas a una pierna y pino contra la pared con confianza.',
    sessions: S(['pull', 'dips', 'legs', 'core'], ['legs', 'push', 'pull', 'handstand', 'core'], ['handstand', 'pull', 'legs', 'core']),
    goals: [{ track: 'pull', level: 5 }, { track: 'legs', level: 5 }, { track: 'handstand', level: 3 }, { track: 'core', level: 6 }],
  },
  {
    id: 'habilidades', icon: '🤸', name: 'Habilidades',
    intro: 'L-sit, negativas en pino y fondos en barra recta: empiezan los movimientos que impresionan.',
    sessions: S(['handstand', 'pull', 'dips', 'core'], ['push', 'legs', 'pull', 'core'], ['handstand', 'core', 'dips', 'push']),
    goals: [{ track: 'handstand', level: 5 }, { track: 'core', level: 7 }, { track: 'push', level: 6 }, { track: 'dips', level: 6 }],
  },
  {
    id: 'maestria', icon: '👑', name: 'Maestría',
    intro: 'Muscle-up, pistol, flexiones en pino y flexión a una mano. El final del camino.',
    sessions: S(['pull', 'push', 'legs', 'core'], ['handstand', 'pull', 'legs', 'dips'], ['pull', 'handstand', 'push', 'legs', 'core']),
    goals: [{ track: 'pull', level: 8 }, { track: 'legs', level: 7 }, { track: 'handstand', level: 7 }, { track: 'push', level: 8 }],
  },
];

const lvl = (state, t) => state.levels?.[t] ?? 0;
const stageMet = (state, i) => STAGES[i].goals.every(g => lvl(state, g.track) >= g.level);
const active = state => !!state.program?.active;

export function startProgram(state) {
  const now = new Date().toISOString();
  const prev = state.program;
  // Al retomar, el tiempo de pausa no cuenta: se desplazan las fechas de inicio
  const shift = prev?.pausedAt ? Math.max(0, Date.parse(now) - Date.parse(prev.pausedAt)) : 0;
  const move = d => (d ? new Date(Date.parse(d) + shift).toISOString() : now);
  state.program = { active: true, stage: prev?.stage ?? 0, startedAt: move(prev?.startedAt), stageStartedAt: move(prev?.stageStartedAt), completed: prev?.completed || [], adjusted: prev?.adjusted };
  let skipped = 0;
  while (state.program.stage < STAGES.length && stageMet(state, state.program.stage)) {
    state.program.completed.push({ id: STAGES[state.program.stage].id, date: now, skipped: true });
    state.program.stage++;
    state.program.stageStartedAt = now;
    skipped++;
  }
  return { skipped };
}

export function stopProgram(state) {
  if (state.program?.active) { state.program.active = false; state.program.pausedAt = new Date().toISOString(); }
}

export function checkStage(state) {
  if (!active(state)) return [];
  const ups = [];
  const now = new Date().toISOString();
  while (state.program.stage < STAGES.length && stageMet(state, state.program.stage)) {
    const st = STAGES[state.program.stage];
    state.program.completed.push({ id: st.id, date: now });
    ups.push({ id: st.id, name: st.name, icon: st.icon });
    state.program.stage++;
    state.program.stageStartedAt = now;
  }
  return ups;
}

export function stageInfo(state) {
  if (!state.program) return null;
  const index = state.program.stage;
  const finished = index >= STAGES.length;
  const stage = finished ? null : STAGES[index];
  const goals = (stage?.goals || []).map(g => {
    const cur = lvl(state, g.track);
    const done = cur >= g.level;
    const cp = done ? 0 : state.progress?.[g.track] || 0; // sesiones del checkpoint (0-1 de 2)
    return {
      track: g.track, level: g.level, cur, done, cp,
      now: exerciseFor(state, g.track, cur).name,
      target: exerciseFor(state, g.track, g.level).name,
      pct: done ? 1 : Math.min(1, (cur + cp / 2) / g.level),
    };
  });
  return { index, total: STAGES.length, stage, goals, done: goals.filter(g => g.done).length, finished, active: active(state) };
}

export function sessionTracks(state, tpl, now = Date.now()) {
  if (!active(state) || state.program.stage >= STAGES.length) return null;
  const base = STAGES[state.program.stage].sessions[tpl];
  if (!base) return null;
  // Las metas atascadas pasan al principio de la sesión, cuando estás más fresco
  const stuck = stalledGoals(state, now).map(g => g.track).filter(t => base.includes(t));
  return [...stuck, ...base.filter(t => !stuck.includes(t))];
}

// ---------- Estancamiento ----------
const DAY = 864e5;
export const STALL_DAYS = 21;
export const STALL_SESSIONS = 4;

const lastUp = (state, track) => Math.max(Date.parse(state.program?.adjusted?.[track]) || 0,
  ...(state.levelLog || []).filter(l => l.track === track).map(l => Date.parse(l.date) || 0));

// Cambio de peldaño a mano: el reloj de estancamiento de esa escalera vuelve a empezar
export function markAdjust(state, track, now = Date.now()) {
  if (state.program) (state.program.adjusted = state.program.adjusted || {})[track] = new Date(now).toISOString();
}

// Metas de la etapa actual que llevan 3+ semanas sin subir de peldaño pese a entrenarlas.
// advice: 'close' (a una sesión del checkpoint), 'deload' (muy por debajo: bajar un peldaño), 'focus' (priorizarla)
export function stalledGoals(state, now = Date.now()) {
  if (!active(state) || state.program.stage >= STAGES.length) return [];
  const stageStart = Date.parse(state.program.stageStartedAt) || now;
  return STAGES[state.program.stage].goals.flatMap(g => {
    if (lvl(state, g.track) >= g.level) return [];
    const since = Math.max(stageStart, lastUp(state, g.track));
    const days = Math.floor((now - since) / DAY);
    // Los entrenos de MyGym no trabajan el peldaño de la escalera: no cuentan para el estancamiento
    const sessions = (state.workouts || []).filter(w => w.kind === 'training' && !w.imported && Date.parse(w.date) > since
      && w.blocks?.some(b => b.track === g.track && !b.skipped && b.intent !== 'recovery')).length;
    if (days < STALL_DAYS || sessions < STALL_SESSIONS) return [];
    const advice = (state.struggle?.[g.track] || 0) >= 2 ? 'deload' : (state.progress?.[g.track] || 0) >= 1 ? 'close' : 'focus';
    return [{ track: g.track, level: g.level, days, sessions, advice }];
  });
}

// ---------- Historial y estimación ----------
export function stageHistory(state) {
  const p = state.program;
  if (!p) return [];
  let prev = Date.parse(p.startedAt) || 0;
  return (p.completed || []).map(c => {
    const st = STAGES.find(s => s.id === c.id);
    const t = Date.parse(c.date) || prev;
    const days = Math.max(0, Math.round((t - prev) / DAY));
    prev = t;
    return { id: c.id, name: st?.name || c.id, icon: st?.icon || '🏁', days, skipped: !!c.skipped, date: c.date };
  });
}

// Días estimados para terminar la etapa actual, según tu ritmo de subidas desde que empezaste el programa.
export function stageEta(state, now = Date.now()) {
  const info = stageInfo(state);
  if (!info?.active || info.finished) return null;
  const start = Date.parse(state.program.startedAt) || now;
  const ups = (state.levelLog || []).filter(l => Date.parse(l.date) >= start);
  const elapsed = Math.max(1, (now - start) / DAY);
  const tracks = new Set(ups.map(l => l.track)).size;
  // días por peldaño en una escalera: las escaleras avanzan en paralelo
  const pace = ups.length >= 3 ? Math.min(42, Math.max(5, (elapsed / ups.length) * tracks)) : 14;
  const left = Math.max(0, ...info.goals.filter(g => !g.done).map(g => g.level - g.cur - g.cp / 2));
  const days = Math.round(left * pace);
  return { days, weeks: Math.max(1, Math.round(days / 7)), pace: Math.round(pace) };
}

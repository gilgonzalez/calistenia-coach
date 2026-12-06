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
  state.program = { active: true, stage: prev?.stage ?? 0, startedAt: prev?.startedAt || now, stageStartedAt: now, completed: prev?.completed || [] };
  let skipped = 0;
  while (state.program.stage < STAGES.length && stageMet(state, state.program.stage)) {
    state.program.completed.push({ id: STAGES[state.program.stage].id, date: now, skipped: true });
    state.program.stage++;
    skipped++;
  }
  return { skipped };
}

export function stopProgram(state) {
  if (state.program) state.program.active = false;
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
    return {
      track: g.track, level: g.level, cur, done: cur >= g.level,
      now: exerciseFor(state, g.track, cur).name,
      target: exerciseFor(state, g.track, g.level).name,
      pct: Math.min(1, cur / g.level),
    };
  });
  return { index, total: STAGES.length, stage, goals, done: goals.filter(g => g.done).length, finished, active: active(state) };
}

export function sessionTracks(state, tpl) {
  if (!active(state) || state.program.stage >= STAGES.length) return null;
  return STAGES[state.program.stage].sessions[tpl] || null;
}

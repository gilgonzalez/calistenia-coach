import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../js/data.js';
import { STAGES, stageInfo, startProgram, checkStage, stopProgram, sessionTracks } from '../js/program.js';

const mkState = (levels = {}, equip = { bar: true, dips: true }) => ({
  profile: { equip },
  levels: { push: 0, pull: 0, legs: 0, core: 0, dips: 0, handstand: 0, ...levels },
  program: null,
});
const meet = (state, stage) => { for (const g of STAGES[stage].goals) state.levels[g.track] = Math.max(state.levels[g.track], g.level); };

test('7 etapas con metas y sesiones válidas', () => {
  assert.equal(STAGES.length, 7);
  for (const s of STAGES) {
    assert.ok(s.id && s.name && s.icon && s.intro);
    assert.ok(s.goals.length >= 3 && s.goals.length <= 5);
    for (const g of s.goals) {
      assert.ok(TRACKS[g.track], g.track);
      assert.ok(g.level < TRACKS[g.track].levels.length, `${s.id} ${g.track} ${g.level}`);
    }
    for (const k of ['A', 'B', 'C']) {
      const ts = s.sessions[k];
      assert.ok(ts.length >= 4 && ts.length <= 5, `${s.id} ${k}`);
      ts.forEach(t => assert.ok(TRACKS[t], t));
    }
  }
});

test('startProgram desde cero empieza en la etapa 0', () => {
  const st = mkState();
  const r = startProgram(st);
  assert.equal(r.skipped, 0);
  assert.equal(st.program.active, true);
  assert.equal(st.program.stage, 0);
  assert.deepEqual(st.program.completed, []);
});

test('startProgram salta las etapas ya cumplidas sin celebrarlas', () => {
  const st = mkState();
  meet(st, 0); meet(st, 1);
  const r = startProgram(st);
  assert.equal(r.skipped, 2);
  assert.equal(st.program.stage, 2);
  assert.equal(st.program.completed.length, 2);
  assert.ok(st.program.completed.every(c => c.skipped));
});

test('checkStage avanza varias etapas en una llamada', () => {
  const st = mkState();
  startProgram(st);
  assert.deepEqual(checkStage(st), []);
  meet(st, 0); meet(st, 1);
  const ups = checkStage(st);
  assert.equal(ups.length, 2);
  assert.equal(ups[0].id, STAGES[0].id);
  assert.equal(st.program.stage, 2);
});

test('bajar de nivel no retrocede etapas', () => {
  const st = mkState();
  startProgram(st);
  meet(st, 0);
  checkStage(st);
  st.levels.push = 0;
  assert.deepEqual(checkStage(st), []);
  assert.equal(st.program.stage, 1);
});

test('stageInfo muestra la alternativa sin barra', () => {
  const st = mkState({}, {});
  startProgram(st);
  const info = stageInfo(st);
  const pull = info.goals.find(g => g.track === 'pull');
  const lv = TRACKS.pull.levels[pull.level];
  assert.equal(pull.target, lv.alt ? lv.alt.name : lv.name);
  assert.equal(pull.done, false);
  assert.ok(pull.pct >= 0 && pull.pct < 1);
  assert.equal(info.index, 0);
  assert.equal(info.total, 7);
});

test('al completar la última etapa el programa termina', () => {
  const st = mkState();
  startProgram(st);
  STAGES.forEach((_, i) => meet(st, i));
  assert.equal(checkStage(st).length, 7);
  assert.equal(stageInfo(st).finished, true);
  assert.equal(sessionTracks(st, 'A'), null);
});

test('sessionTracks y stopProgram', () => {
  const st = mkState();
  assert.equal(sessionTracks(st, 'A'), null);
  assert.equal(stageInfo(st), null);
  startProgram(st);
  assert.deepEqual(sessionTracks(st, 'B'), STAGES[0].sessions.B);
  stopProgram(st);
  assert.equal(st.program.active, false);
  assert.equal(sessionTracks(st, 'A'), null);
});

// ---- Mejoras: progreso dentro del nivel, estancamiento, historial ----
import { stalledGoals, stageHistory, stageEta } from '../js/program.js';

const DAY = 864e5;
const iso = ms => new Date(ms).toISOString();
const wk = (ms, tracks) => ({ kind: 'training', date: iso(ms), blocks: tracks.map(t => ({ track: t, intent: 'main' })) });

test('stageInfo cuenta las sesiones del checkpoint dentro del peldaño', () => {
  const st = mkState();
  startProgram(st);
  const before = stageInfo(st).goals.find(g => g.track === 'push');
  st.progress = { push: 1 };
  const after = stageInfo(st).goals.find(g => g.track === 'push');
  assert.equal(after.cp, 1);
  assert.ok(after.pct > before.pct, 'la barra avanza con 1/2 sesiones');
  assert.equal(after.pct, 0.25); // (0 + 1/2) / 2
});

test('stalledGoals detecta una meta sin avanzar 3 semanas entrenándola', () => {
  const now = Date.UTC(2026, 11, 1);
  const st = mkState();
  startProgram(st);
  st.program.stageStartedAt = iso(now - 30 * DAY);
  st.workouts = [0, 1, 2, 3, 4].map(i => wk(now - (25 - i * 5) * DAY, ['pull', 'core']));
  st.levelLog = [{ date: iso(now - 5 * DAY), track: 'core', to: 1 }];
  const s = stalledGoals(st, now);
  assert.deepEqual(s.map(g => g.track), ['pull']);
  assert.ok(s[0].days >= 21);
  assert.equal(s[0].sessions, 5);
  assert.equal(s[0].advice, 'focus');
});

test('stalledGoals: pocas sesiones o poco tiempo no es estancamiento', () => {
  const now = Date.UTC(2026, 11, 1);
  const st = mkState();
  startProgram(st);
  st.program.stageStartedAt = iso(now - 30 * DAY);
  st.workouts = [wk(now - 20 * DAY, ['pull']), wk(now - 10 * DAY, ['pull'])];
  assert.deepEqual(stalledGoals(st, now), []);
  st.program.stageStartedAt = iso(now - 10 * DAY);
  st.workouts = [1, 2, 3, 4, 5].map(i => wk(now - i * DAY, ['pull']));
  assert.deepEqual(stalledGoals(st, now), []);
});

test('stalledGoals aconseja según el estado del checkpoint', () => {
  const now = Date.UTC(2026, 11, 1);
  const st = mkState();
  startProgram(st);
  st.program.stageStartedAt = iso(now - 30 * DAY);
  st.workouts = [1, 2, 3, 4].map(i => wk(now - i * 5 * DAY, ['pull', 'push']));
  st.struggle = { pull: 2 };
  st.progress = { push: 1 };
  const s = stalledGoals(st, now);
  assert.equal(s.find(g => g.track === 'pull').advice, 'deload');
  assert.equal(s.find(g => g.track === 'push').advice, 'close');
});

test('sessionTracks pone primero la meta atascada', () => {
  const now = Date.now();
  const st = mkState();
  startProgram(st);
  st.program.stageStartedAt = iso(now - 30 * DAY);
  st.workouts = [1, 2, 3, 4].map(i => wk(now - i * 5 * DAY, ['core']));
  const A = sessionTracks(st, 'A');
  assert.equal(A[0], 'core');
  assert.equal(A.length, STAGES[0].sessions.A.length);
  assert.deepEqual([...A].sort(), [...STAGES[0].sessions.A].sort());
});

test('stageHistory da la duración de cada etapa completada', () => {
  const t0 = Date.UTC(2026, 0, 1);
  const st = mkState();
  st.program = { active: true, stage: 2, startedAt: iso(t0), stageStartedAt: iso(t0 + 35 * DAY),
    completed: [{ id: 'cimientos', date: iso(t0 + 14 * DAY) }, { id: 'base', date: iso(t0 + 35 * DAY) }] };
  const h = stageHistory(st);
  assert.deepEqual(h.map(x => [x.id, x.days]), [['cimientos', 14], ['base', 21]]);
  assert.equal(h[0].name, 'Cimientos');
  st.program.completed[0].skipped = true;
  assert.equal(stageHistory(st)[0].skipped, true);
});

test('stageEta estima lo que queda con el ritmo de subidas', () => {
  const now = Date.UTC(2026, 5, 1);
  const st = mkState({ push: 1, pull: 1, legs: 0, core: 1 });
  startProgram(st);
  st.program.startedAt = iso(now - 60 * DAY);
  // 6 subidas en 60 días = 10 días por subida; la meta más lejana (legs 0→1, push 1→2...) = 1 peldaño
  st.levelLog = [1, 2, 3, 4, 5, 6].map(i => ({ date: iso(now - i * 9 * DAY), track: 'push', to: 1 }));
  const e = stageEta(st, now);
  assert.equal(e.days, 10);
  // sin historial: 14 días por peldaño
  st.levelLog = [];
  assert.equal(stageEta(st, now).days, 14);
});

test('revisión: cambiar el peldaño a mano reinicia el reloj de estancamiento', async () => {
  const { markAdjust } = await import('../js/program.js');
  const now = Date.now();
  const st = mkState();
  startProgram(st);
  st.program.stageStartedAt = iso(now - 30 * DAY);
  st.workouts = [1, 2, 3, 4].map(i => wk(now - i * 5 * DAY, ['pull']));
  assert.equal(stalledGoals(st, now).length, 1);
  markAdjust(st, 'pull', now);
  assert.deepEqual(stalledGoals(st, now), []);
});

test('revisión: pausar y retomar no reinicia la etapa', () => {
  const now = Date.now();
  const st = mkState();
  startProgram(st);
  st.program.stageStartedAt = iso(now - 30 * DAY);
  st.program.startedAt = iso(now - 30 * DAY);
  stopProgram(st);
  st.program.pausedAt = iso(now - 60 * DAY); // pausa de 60 días
  st.program.stageStartedAt = iso(now - 90 * DAY);
  st.program.startedAt = iso(now - 90 * DAY);
  startProgram(st);
  const d = (now - Date.parse(st.program.stageStartedAt)) / DAY;
  assert.ok(d > 29 && d < 31, `días en la etapa: ${d}`);
  assert.ok((now - Date.parse(st.program.startedAt)) / DAY < 31);
  assert.equal(st.program.pausedAt, undefined);
});

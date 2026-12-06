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

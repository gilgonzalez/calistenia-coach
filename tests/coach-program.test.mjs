import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES } from '../js/data.js';
import { buildSession, finishSession } from '../js/coach.js';
import { STAGES, startProgram } from '../js/program.js';
import { defaultState } from '../js/store.js';

const ck = { energy: 3, sleep: 3, motivation: 3, time: 45, pain: [], soreness: {} };
const mk = () => ({ ...defaultState(), profile: { name: 'T', equip: { bar: true, dips: true } } });
const mainTracks = s => s.blocks.filter(b => b.intent === 'main').map(b => b.track);

test('defaultState trae program: null', () => {
  assert.equal(defaultState().program, null);
});

test('sin programa la sesión usa las plantillas de siempre', () => {
  const st = mk();
  const s = buildSession(st, ck);
  assert.deepEqual(mainTracks(s), TEMPLATES[s.template].tracks);
  assert.ok(!s.notes.some(n => n.icon === '🗺️'));
});

test('con programa la sesión usa la etapa actual', () => {
  const st = mk();
  startProgram(st);
  const s = buildSession(st, ck);
  assert.deepEqual(mainTracks(s), STAGES[0].sessions[s.template]);
  assert.ok(s.notes.some(n => n.icon === '🗺️'));
});

test('finishSession informa de la etapa completada', () => {
  const st = mk();
  Object.assign(st.levels, { push: 1, pull: 2, legs: 1, core: 2 });
  st.progress.push = 1;
  startProgram(st);
  const s = buildSession(st, ck);
  for (const b of s.blocks) b.logs = [...b.targets];
  const res = finishSession(st, s, s.createdAt);
  assert.equal(st.levels.push, 2);
  assert.equal(res.stageUps.length, 1);
  assert.equal(res.stageUps[0].id, 'cimientos');
  assert.equal(st.program.stage, 1);
});

test('finishSession sin programa devuelve stageUps vacío', () => {
  const st = mk();
  const s = buildSession(st, ck);
  const res = finishSession(st, s, s.createdAt);
  assert.deepEqual(res.stageUps, []);
});

test('meta atascada: va primero y la sesión lo explica', () => {
  const st = mk();
  startProgram(st);
  const now = Date.now();
  st.program.stageStartedAt = new Date(now - 30 * 864e5).toISOString();
  st.workouts = [1, 2, 3, 4].map(i => ({ kind: 'training', date: new Date(now - i * 5 * 864e5).toISOString(), blocks: [{ track: 'core', intent: 'main' }] }));
  const s = buildSession(st, ck);
  assert.equal(mainTracks(s)[0], 'core');
  assert.ok(s.notes.some(n => n.icon === '🎯'));
});

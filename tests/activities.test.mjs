import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as AC from '../js/activities.js';
import * as BR from '../js/brain.js';
import * as C from '../js/coach.js';
import * as CH from '../js/chat.js';
import * as R from '../js/routines.js';
import { defaultState } from '../js/store.js';

const ck = { energy: 3, sleep: 3, motivation: 3, soreness: {}, pain: [], time: 40 };
const key = n => { const d = new Date(); d.setDate(d.getDate() + n); return C.dayKey(d); };
const state = () => {
  const st = defaultState();
  st.profile = { name: 'Ana', tone: 'duro', trainingDays: [0, 1, 2, 3, 4, 5, 6], equip: { bar: true, dips: false }, goal: 'general', createdAt: new Date(Date.now() - 40 * 864e5).toISOString() };
  return st;
};
const run = (st, name, input) => { assert.ok(BR.valid(name, input)); return BR.runTool(st, name, input); };
const spin = { sport: 'spinning', minutes: 45, level: 3 };

test('el spinning del chat queda registrado y el coach lo ve', () => {
  const st = state();
  const r = run(st, 'log_activity', spin);
  assert.match(r.did, /Spinning · 45 min · nivel 3 \(hoy\)/);
  assert.equal(AC.trend(st).load, 135);
  assert.match(BR.situation(st), /Spinning · 45 min · nivel 3/);
  assert.match(run(st, 'get_app_data', { sections: ['activities'] }).out, /Spinning/);
});

test('cuenta como carga, pero no cambia la sesión, la racha ni el XP', () => {
  const a = state(), b = state();
  run(b, 'log_activity', spin);
  const sa = C.buildSession(a, ck), sb = C.buildSession(b, ck);
  const shape = s => s.blocks.map(x => [x.exId, x.targets, x.rest]);
  assert.deepEqual(shape(sb), shape(sa));
  assert.equal(sb.mode, sa.mode);
  assert.ok(sb.notes.some(n => /Spinning/.test(n.text)));
  assert.equal(b.xp, 0);
  assert.equal(C.computeStats(b).workouts, 0);
});

test('no duplica, corrige por id, borra y rechaza fechas futuras o datos malos', () => {
  const st = state();
  run(st, 'log_activity', spin);
  assert.ok(!run(st, 'log_activity', spin).changed);
  const id = st.activities[0].id;
  run(st, 'log_activity', { ...spin, minutes: 60, date: key(-1), id });
  assert.equal(st.activities.length, 1);
  assert.deepEqual([st.activities[0].minutes, C.dayKey(st.activities[0].date)], [60, key(-1)]);
  assert.ok(run(st, 'log_activity', { ...spin, date: key(1) }).error);
  assert.ok(run(st, 'log_activity', { ...spin, date: '2026-02-31' }).error);
  for (const bad of [{ level: 4 }, { minutes: 0 }, { sport: '' }]) assert.equal(BR.valid('log_activity', { ...spin, ...bad }), false);
  run(st, 'delete_activity', { id });
  assert.equal(st.activities.length, 0);
});

test('compara la última semana con la media de las anteriores', () => {
  const st = state();
  run(st, 'log_activity', { sport: 'Pádel', minutes: 90, level: 2, date: key(-10) });
  run(st, 'log_activity', { sport: 'Fútbol', minutes: 60, date: key(-3) });
  assert.deepEqual(AC.trend(st), { sessions: 1, minutes: 60, load: 120, usual: 45 });
});

test('sin bronca por inactividad si ha hecho otro deporte', () => {
  const st = state();
  st.workouts.push({ id: 'w', kind: 'training', date: new Date(Date.now() - 8 * 864e5).toISOString(), blocks: [], reps: 10, duration: 20 });
  assert.equal(C.coachMessage(st).level, 'bad');
  run(st, 'log_activity', { ...spin, date: key(-1) });
  assert.match(C.coachMessage(st).text, /Spinning, 45 min ayer/);
  assert.notEqual(C.coachMessage(st).level, 'bad');
  assert.doesNotMatch(CH.ruleReply(st, '¿cómo voy?').text, /tira todo abajo/);
});

test('deshacer quita la actividad', () => {
  const st = state();
  const snap = R.planSnapshot(st);
  run(st, 'log_activity', spin);
  R.restorePlan(st, snap);
  assert.deepEqual(st.activities, []);
});

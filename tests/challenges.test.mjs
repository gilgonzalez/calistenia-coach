import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as CL from '../js/challenges.js';
import * as BR from '../js/brain.js';
import * as C from '../js/coach.js';
import * as CH from '../js/chat.js';
import * as R from '../js/routines.js';
import { defaultState, parseImport } from '../js/store.js';

const key = n => { const d = new Date(); d.setDate(d.getDate() + n); return C.dayKey(d); };
const state = () => {
  const st = defaultState();
  st.profile = { name: 'Ana', tone: 'duro', trainingDays: [1, 3, 5], equip: { bar: true, dips: false }, goal: 'general', createdAt: new Date().toISOString() };
  return st;
};
const push = st => CL.find(st, 'flexiones');
const run = (st, name, input) => { assert.ok(BR.valid(name, input)); return BR.runTool(st, name, input); };

test('vienen flexiones (100), dominadas (50) y burpees (30), también en copias antiguas; si los borra, no vuelven', () => {
  assert.deepEqual(CL.all(state()).map(c => [c.name, c.goal]), [['Flexiones', 100], ['Dominadas', 50], ['Burpees', 30]]);
  const old = state(); delete old.challenges;
  assert.equal(parseImport(JSON.stringify(old)).challenges.length, 3);
  assert.equal(parseImport(JSON.stringify({ ...state(), challenges: [] })).challenges.length, 0);
});

test('se suma a ratos, se puede superar y cada día empieza de cero', () => {
  const st = state();
  CL.add(st, 'flexiones', 60, key(-1));
  for (const n of [10, 25, 15]) CL.add(st, 'flexiones', n);
  assert.equal(CL.day(push(st)).n, 50);
  assert.equal(CL.day(push(st)).left, 50);
  assert.equal(CL.day(push(st), key(-1)).n, 60);
  assert.equal(CL.add(st, 'flexiones', 70).justMet, true);
  assert.equal(CL.add(st, 'flexiones', 5).justMet, false);
  assert.equal(CL.day(push(st)).extra, 25);
  assert.equal(CL.stats(push(st)).total, 185);
  assert.equal(CL.stats(CL.find(st, 'dominadas')).total, 0);
});

test('rechaza cantidades y fechas imposibles', () => {
  const st = state();
  for (const n of [0, -5, 1.5, NaN, 99999]) assert.ok(CL.add(st, 'flexiones', n).error);
  assert.ok(CL.add(st, 'flexiones', 10, key(1)).error);
  assert.ok(CL.add(st, 'flexiones', 10, '2026-02-31').error);
  assert.ok(CL.add(st, 'nada', 10).error);
  assert.equal(CL.stats(push(st)).total, 0);
});

test('la racha aguanta hasta que acaba el día y se rompe con un hueco', () => {
  const st = state();
  for (const n of [-6, -5, -4, -2, -1]) CL.add(st, 'flexiones', 100, key(n));
  const s = CL.stats(push(st));
  assert.deepEqual([s.streak, s.best, s.met], [2, 3, 5]);
  CL.add(st, 'flexiones', 100);
  assert.equal(CL.stats(push(st)).streak, 3);
  const b = state();
  CL.add(b, 'flexiones', 100, key(-2));
  assert.equal(CL.stats(push(b)).streak, 0);
});

test('medallas: se ganan una vez, se retiran al corregir y desaparecen con el reto', () => {
  const st = state();
  assert.deepEqual(CL.add(st, 'flexiones', 200).medals.map(m => m.id), ['d1', 'x2']);
  assert.equal(CL.add(st, 'flexiones', 10).medals.length, 0);
  CL.removeAdd(st, 'flexiones', 0);
  assert.equal(CL.won(push(st)), 0);
  assert.deepEqual(CL.add(st, 'flexiones', 990).medals.map(m => m.id), ['d1', 't10', 'x2']);
  assert.equal(st.xp, 0);
  CL.remove(st, 'flexiones');
  assert.equal(push(st), null);
  assert.doesNotMatch(JSON.stringify(st), /"t10"/);
});

test('cambiar el objetivo no reescribe los días pasados', () => {
  const st = state();
  CL.add(st, 'flexiones', 100, key(-1));
  CL.add(st, 'flexiones', 100);
  CL.saveChallenge(st, { id: 'flexiones', goal: 150 });
  assert.equal(CL.day(push(st), key(-1)).met, true);
  assert.equal(CL.day(push(st)).met, false);
  assert.match(CL.medals(push(st)).find(m => m.id === 't10').desc, /1\.000/);
});

test('crear: valida nombre, objetivo y repetidos', () => {
  const st = state();
  assert.equal(CL.saveChallenge(st, { name: 'sentadillas', goal: 80 }).c.name, 'Sentadillas');
  for (const bad of [{ name: 'SENTADILLAS', goal: 5 }, { name: 'x', goal: 5 }, { name: 'Fondos', goal: 0 }]) assert.ok(CL.saveChallenge(st, bad).error);
  assert.equal(CL.all(st).length, 4);
});

test('el mes empieza en lunes y cuadra con los días', () => {
  const st = state();
  CL.add(st, 'flexiones', 30, '2026-02-10');
  const m = CL.month(push(st), '2026-02'); // el 1 de febrero de 2026 cae en domingo
  assert.equal(m.cells.filter(x => !x).length, 6);
  assert.equal(m.cells.length, 34);
  assert.equal(m.total, 30);
  assert.equal(CL.firstMonth(push(st)), '2026-02');
});

test('reiniciar el progreso deja los retos a cero', () => {
  const st = state();
  CL.saveChallenge(st, { name: 'Fondos', goal: 40 });
  CL.add(st, 'flexiones', 100);
  const cs = CL.restart(st);
  assert.deepEqual(cs.map(c => c.name), ['Flexiones', 'Dominadas', 'Burpees', 'Fondos']);
  assert.ok(cs.every(c => !Object.keys(c.days).length && !Object.keys(c.medals).length));
});

test('el coach los ve, los apunta, los corrige y se puede deshacer', () => {
  const st = state();
  const before = R.planSnapshot(st);
  assert.match(run(st, 'log_challenge', { challenge: 'flexiones', add: 20 }).did, /\+20 flexiones · hoy 20\/100/);
  assert.match(BR.situation(st), /\[flexiones\] Flexiones, objetivo 100 al día\. Hoy 20, le faltan 80/);
  run(st, 'log_challenge', { challenge: 'flexiones', total: 30 });
  assert.equal(CL.day(push(st)).n, 30);
  assert.match(run(st, 'get_app_data', { sections: ['challenges'] }).out, /30\/100/);
  assert.equal(BR.valid('log_challenge', { challenge: 'flexiones' }), false);
  assert.equal(BR.valid('log_challenge', { challenge: 'flexiones', add: 5, total: 5 }), false);
  assert.ok(run(st, 'save_challenge', { name: 'Sentadillas', goal: 60 }).changed);
  assert.ok(run(st, 'delete_challenge', { id: 'dominadas' }).changed);
  R.restorePlan(st, before);
  assert.equal(R.planSnapshot(st), before);
  assert.match(CH.ruleReply(st, '¿cómo van mis retos?').text, /Flexiones: 0 de 100/);
});

test('«10 flexiones para el reto» se entiende sin Claude; lo dudoso se deja al entrenador', () => {
  const st = state();
  const p = t => CL.parseAdd(st, t)?.map(x => `${x.id}:${x.n}`).join() ?? null;
  for (const t of ['10 flexiones para el reto', 'Agrega 10 flexiones al reto', 'he hecho 10 flexiones', 'Acabo de hacer diez flexiones más.', 'para el reto de flexiones, suma 10', '+10 flexiones', 'apunta 10 flexión']) assert.equal(p(t), 'flexiones:10', t);
  assert.equal(p('20 flexiones y 5 dominadas para el reto'), 'flexiones:20,dominadas:5');
  for (const t of ['ayer hice 10 flexiones', 'quita 10 flexiones', 'tengo que hacer 10 flexiones', 'hazme un reto de 10 flexiones', 'reto diario de 10 flexiones', '10 para el reto', 'no he hecho 10 flexiones', '3 series de 10 flexiones', '¿cómo hago flexiones?', '0 flexiones', 'llevo 40 flexiones']) assert.equal(p(t), null, t);
  assert.equal(CL.parseAdd(st, '10 flexiones', true), null);
  CL.remove(st, 'dominadas'); CL.remove(st, 'burpees');
  assert.equal(p('10 para el reto'), 'flexiones:10');
});

test('burpees se añade una sola vez a quien ya tenía retos, sin tocar los suyos', () => {
  const old = state();
  CL.remove(old, 'burpees');
  CL.add(old, 'flexiones', 40);
  delete old.settings.burpees;
  const st = parseImport(JSON.stringify(old));
  assert.deepEqual(CL.all(st).map(c => c.id), ['flexiones', 'dominadas', 'burpees']);
  assert.equal(CL.day(push(st)).n, 40);
  assert.equal(CL.parseAdd(st, '10 burpees para el reto')[0].id, 'burpees');
  CL.remove(st, 'burpees');
  assert.equal(CL.all(parseImport(JSON.stringify(st))).length, 2);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as BR from '../js/brain.js';
import * as R from '../js/routines.js';
import * as C from '../js/coach.js';
import * as CH from '../js/chat.js';
import { defaultState } from '../js/store.js';

const ck = { energy: 3, sleep: 3, motivation: 3, soreness: {}, pain: [], time: 40 };
const today = C.dayKey();
const plus = n => { const d = new Date(); d.setDate(d.getDate() + n); return C.dayKey(d); };
const state = () => {
  const st = defaultState();
  st.profile = { name: 'Ana', tone: 'duro', trainingDays: [1, 3, 5], equip: { bar: true, dips: false }, goal: 'general', createdAt: new Date(Date.now() - 20 * 864e5).toISOString() };
  st.levels.push = 3;
  return st;
};
const run = (st, name, input) => { assert.ok(BR.valid(name, input), `entrada válida para ${name}`); return BR.runTool(st, name, input); };
const list = [{ exercise: 'push3', sets: 3, target: 10 }, { exercise: 'core0', sets: 2, target: 20, rest: 45 }, { exercise: 'Saltos a la comba', type: 'time', sets: 3, target: 60 }];

test('la rutina de hoy creada en el chat es la que se entrena', () => {
  const st = state();
  const r = run(st, 'set_routine', { date: today, title: 'Empuje corto', exercises: list });
  assert.ok(r.changed && r.did && !r.error, r.out);
  assert.match(r.out, /ejercicio libre.*Saltos a la comba/);
  assert.equal(C.isTrainingDay(st), true);
  const s = C.buildSession(st, ck);
  assert.equal(s.mode, 'coach');
  assert.deepEqual(s.blocks.map(b => b.exId), ['push3', 'core0', 'custom:saltos-a-la-comba']);
  assert.equal(s.blocks[0].counts, true, 'su peldaño con la dosis del checkpoint puntúa');
  assert.equal(s.blocks[1].rest, 45);
  s.blocks.forEach(b => { b.logs = [...b.targets]; });
  st.lastTemplate = 'A';
  const res = C.finishSession(st, s, new Date().toISOString());
  assert.equal(res.perfect, true);
  assert.equal(st.progress.push, 1);
  assert.equal(st.lastTemplate, 'A', 'no mueve la rotación');
});

test('una dosis menor o un peldaño distinto no altera los niveles', () => {
  const st = state();
  assert.equal(R.itemToBlock(st, { exercise: 'push3', sets: 2, target: 10 }).counts, false);
  assert.equal(R.itemToBlock(st, { exercise: 'push5', sets: 5, target: 30 }).counts, false);
});

test('rutina semanal: añade el día y la fecha concreta manda sobre ella', () => {
  const st = state();
  const wd = new Date().getDay();
  st.profile.trainingDays = [(wd + 1) % 7];
  run(st, 'set_routine', { weekday: wd, title: 'Semanal', exercises: list });
  assert.ok(st.profile.trainingDays.includes(wd));
  assert.equal(R.routineFor(st).title, 'Semanal');
  run(st, 'set_rest_day', { date: today });
  assert.equal(C.isTrainingDay(st), false);
  run(st, 'clear_routine', { date: today });
  assert.equal(C.isTrainingDay(st), true);
  run(st, 'clear_routine', { weekday: wd });
  assert.equal(R.routineFor(st), null);
  assert.ok(C.buildSession(st, ck).template, 'vuelve el plan automático');
});

test('fechas pasadas, inexistentes o ambiguas se rechazan', () => {
  const st = state();
  for (const w of [{ date: plus(-1) }, { date: '2027-02-30' }, { date: today, weekday: 1 }, {}]) {
    assert.ok(run(st, 'set_routine', { ...w, title: 'x', exercises: list }).error);
  }
  assert.equal(BR.valid('set_routine', { date: today, title: 'x', exercises: [{ exercise: 'push3', sets: 0, target: 5 }] }), false);
  assert.equal(BR.valid('edit_session', { operations: [{ op: 'replace', block: 'x' }] }), false);
});

test('las molestias del check-in siguen protegiendo en una rutina acordada', () => {
  const st = state();
  run(st, 'set_routine', { date: today, title: 'Empuje', exercises: list });
  const s = C.buildSession(st, { ...ck, pain: ['wrist'] });
  assert.ok(['Sustituido', 'Adaptado'].includes(s.blocks[0].tag));
});

test('la sesión ya preparada se actualiza al cambiar la rutina de hoy', () => {
  const st = state();
  st.active = { session: C.buildSession(st, ck), started: false, step: 0, phase: 'warmup' };
  run(st, 'set_routine', { date: today, title: 'Nueva', exercises: list });
  assert.equal(st.active.session.title, 'Nueva');
});

test('edita la sesión en curso sin tocar lo hecho', () => {
  const st = state();
  run(st, 'set_routine', { date: today, title: 'Hoy', exercises: list });
  st.active = { session: C.buildSession(st, ck), started: true, step: 1, phase: 'work' };
  const [a, b, c] = st.active.session.blocks;
  a.logs = [10];
  const ok = run(st, 'edit_session', { operations: [
    { op: 'change', block: a.uid, target: 6 }, { op: 'replace', block: b.uid, exercise: { exercise: 'legs1', sets: 3, target: 12 } },
    { op: 'remove', block: c.uid }, { op: 'add', exercise: { exercise: 'core1', sets: 2, target: 15 } }] });
  assert.ok(ok.changed, ok.out);
  const bl = st.active.session.blocks;
  assert.deepEqual(bl.map(x => x.exId), ['push3', 'legs1', 'core1']);
  assert.deepEqual(bl[0].targets, [10, 6, 6]);
  assert.equal(bl[0].counts, false);
  // todo o nada
  const snap = JSON.stringify(bl);
  const ko = run(st, 'edit_session', { operations: [{ op: 'remove', block: bl[2].uid }, { op: 'remove', block: a.uid }] });
  assert.ok(ko.error);
  assert.equal(JSON.stringify(st.active.session.blocks), snap);
  // insertar por delante de lo hecho descuadraría el paso actual en superseries
  st.active.session.format = 'superset'; st.active.step = 2; bl[0].logs = [10, 8]; bl[1].logs = [12];
  assert.ok(run(st, 'edit_session', { operations: [{ op: 'add', block: bl[0].uid, exercise: list[0] }] }).error);
});

test('sin sesión preparada, edit_session lo explica', () => {
  assert.ok(run(state(), 'edit_session', { operations: [{ op: 'remove', block: 'x' }] }).error);
});

test('cambia de peldaño y pausa el programa', () => {
  const st = state();
  run(st, 'set_level', { track: 'push', step: 3 });
  assert.equal(st.levels.push, 2);
  assert.equal(BR.valid('set_level', { track: 'push', step: 12 }), false);
  run(st, 'set_program', { action: 'start' });
  assert.equal(st.program.active, true);
  run(st, 'set_program', { action: 'pause' });
  assert.equal(st.program.active, false);
});

test('todos los apartados de la app se pueden consultar, vacíos y con datos', () => {
  const sections = BR.TOOLS.find(t => t.name === 'get_app_data').input_schema.properties.sections.items.enum;
  const st = state();
  assert.ok(run(st, 'get_app_data', { sections }).out.length > 500);
  st.tests.push({ date: new Date().toISOString(), score: 40, results: { pushups: 12 } });
  st.body.push({ date: new Date().toISOString(), weight: 70 });
  st.photos.push({ date: new Date().toISOString(), shots: [{ pose: 'front', key: 'k' }] });
  st.prs = { push3: { best: 14, date: new Date().toISOString(), name: 'Flexiones completas', type: 'reps' } };
  st.levelLog = [{ date: new Date().toISOString(), track: 'push', to: 3 }];
  st.achievements.w1 = new Date().toISOString();
  run(st, 'set_program', { action: 'start' });
  const out = run(st, 'get_app_data', { sections }).out;
  for (const re of [/Flexiones completas seguidas 12/, /70 kg/, /Frente/, /14 reps/, /Primer paso/, /Etapa/]) assert.match(out, re);
});

test('el prompt lleva el plan, la sesión en curso, la pantalla y el catálogo', () => {
  const st = state();
  st.active = { session: C.buildSession(st, ck), started: false, step: 0, phase: 'warmup' };
  const sit = BR.situation(st, 'programa');
  assert.match(sit, /SESIÓN DE HOY YA PREPARADA/);
  assert.match(sit, new RegExp(`\\[${st.active.session.blocks[0].uid}\\]`));
  assert.match(sit, /EN PANTALLA AHORA: programa/);
  assert.match(BR.catalogPrompt(), /push3 = Flexiones completas/);
});

test('sin Claude, pedir un cambio de rutina lo dice claro', () => {
  assert.match(CH.ruleReply(state(), 'Cámbiame la rutina de hoy').text, /Claude/);
  assert.doesNotMatch(CH.ruleReply(state(), '¿Qué entreno toca hoy?').text, /conectado a Claude/);
});

test('deshacer deja el plan exactamente como estaba', () => {
  const st = state();
  st.active = { session: C.buildSession(st, ck), started: false, step: 0, phase: 'warmup' };
  const before = R.planSnapshot(st);
  const r = run(st, 'set_routine', { date: today, title: 'Nueva', exercises: list });
  assert.deepEqual(r.card.items[1], { id: 'core0', name: 'Plancha frontal', dose: '2×20 s' });
  assert.equal(r.card.today, true);
  run(st, 'set_training_days', { days: [2] });
  run(st, 'set_level', { track: 'push', step: 1 });
  R.restorePlan(st, before);
  assert.equal(R.planSnapshot(st), before);
  assert.deepEqual(st.profile.trainingDays, [1, 3, 5]);
});

test('el entrenador se entera de que deshiciste su cambio', () => {
  const m = BR.toMessages([{ role: 'user', text: 'cambia' }, { role: 'bruno', text: 'Hecho.', undone: true }, { role: 'user', text: 'otra' }]);
  assert.match(m[1].content, /deshizo/);
});

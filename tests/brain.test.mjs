import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as BR from '../js/brain.js';
import * as M from '../js/memory.js';
import { defaultState } from '../js/store.js';

const state = () => {
  const st = defaultState();
  st.profile = { name: 'Ana', tone: 'duro', trainingDays: [1, 3, 5], equip: { bar: true, dips: false }, goal: 'general', createdAt: new Date(Date.now() - 20 * 864e5).toISOString() };
  return st;
};

test('el historial del chat se convierte en turnos alternos que empiezan y acaban en el usuario', () => {
  const msgs = BR.toMessages([
    { role: 'bruno', text: '¡Hola! Soy tu coach.' },
    { role: 'user', text: 'Hola' },
    { role: 'user', text: '¿qué tal?' },
    { role: 'bruno', text: 'Bien.', err: 'fallo' },
    { role: 'bruno', text: 'Vamos allá.' },
    { role: 'user', text: 'Me duele el hombro' },
    { role: 'bruno', text: '', pending: true },
  ]);
  assert.deepEqual(msgs.map(m => m.role), ['user', 'assistant', 'user']);
  assert.equal(msgs[0].content, 'Hola\n¿qué tal?');
  assert.equal(msgs[1].content, 'Vamos allá.');
});

test('las herramientas validan su entrada antes de tocar nada', () => {
  assert.ok(BR.valid('remember', { category: 'pain', text: 'Le molesta el hombro', zone: 'shoulder' }));
  assert.ok(!BR.valid('remember', { category: 'inventada', text: 'x y z' }));
  assert.ok(!BR.valid('remember', { category: 'pain', text: 'ok', zone: 'oreja' }));
  assert.ok(BR.valid('set_training_days', { days: [1, 3, 5] }));
  assert.ok(!BR.valid('set_training_days', { days: [7] }));
  assert.ok(!BR.valid('log_weight', { kg: '70' }));
  assert.ok(!BR.valid('set_goal', { goal: 'volar' }));
  assert.ok(!BR.valid('borrar_todo', {}));
  for (const t of BR.TOOLS) assert.equal(typeof BR.valid(t.name, {}), 'boolean');
});

test('el coach escribe y borra su propia memoria', () => {
  const st = state();
  const r = BR.runTool(st, 'remember', { category: 'pain', text: 'Le molesta el hombro derecho en los fondos', zone: 'shoulder' });
  assert.ok(r.changed && r.learned);
  const f = M.fact(st, 'pain', 'shoulder');
  assert.ok(f && f.by === 'ai');
  assert.ok(M.mem(st).followups.some(x => x.zone === 'shoulder'), 'una molestia programa un seguimiento');
  assert.match(M.memoryList(st), new RegExp(`\\[${f.id}\\]`));
  BR.runTool(st, 'remember', { category: 'pref', text: 'Odia las sentadillas búlgaras' });
  assert.equal(M.facts(st, 'pref').length, 1);
  assert.equal(BR.runTool(st, 'forget', { id: f.id }).changed, true);
  assert.equal(M.fact(st, 'pain', 'shoulder'), undefined);
  assert.ok(BR.runTool(st, 'forget', { id: 'nope' }).error);
});

test('el coach puede ajustar el plan y registrar el peso', () => {
  const st = state();
  BR.runTool(st, 'set_training_days', { days: [5, 1, 1, 3] });
  assert.deepEqual(st.profile.trainingDays, [1, 3, 5]);
  BR.runTool(st, 'set_goal', { goal: 'pullup' });
  assert.equal(st.profile.goal, 'pullup');
  BR.runTool(st, 'log_weight', { kg: 72.46 });
  assert.equal(st.body[st.body.length - 1].weight, 72.5);
  assert.deepEqual(BR.runTool(st, 'suggest_action', { screen: 'checkin' }).action, { label: '💪 Empezar entreno', go: 'checkin' });
});

test('consulta el detalle real de los entrenos', () => {
  const st = state();
  assert.match(BR.runTool(st, 'get_workouts', { days: 7 }).out, /Ningún entreno/);
  st.workouts.push({ id: 'w1', kind: 'training', date: new Date().toISOString(), title: 'Empuje', duration: 35, checkin: { energy: 4, sleep: 3 },
    blocks: [{ name: 'Flexiones', type: 'reps', logs: [10, 9, 7], targets: [10, 10, 10], rpe: 'duro' }, { name: 'Plancha', type: 'time', skipped: true }] });
  const out = BR.runTool(st, 'get_workouts', { days: 7 }).out;
  assert.match(out, /Flexiones: 10\/9\/7 \(objetivo 10\/10\/10\), duro/);
  assert.match(out, /Plancha: saltado/);
});

test('el prompt lleva el carácter del entrenador, sus datos y su memoria', () => {
  const st = state();
  st.settings.coach = 'raya';
  M.remember(st, { cat: 'life', text: 'Trabaja a turnos de noche' });
  assert.match(BR.persona(st), /Raya/);
  assert.match(BR.persona(st), /tigresa/);
  const sit = BR.situation(st);
  assert.match(sit, /Trabaja a turnos de noche/);
  assert.match(sit, /DATOS DE ANA/);
  assert.equal(BR.modelOf(st), 'claude-haiku-5-5');
  st.settings.brainModel = 'claude-opus-5-5';
  assert.equal(BR.modelOf(st), 'claude-opus-5-5');
  st.settings.brainModel = 'gpt-loquesea';
  assert.equal(BR.modelOf(st), 'claude-haiku-5-5');
});

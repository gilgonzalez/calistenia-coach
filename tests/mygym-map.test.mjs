import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as MAP from '../js/mygym-map.js';
import * as C from '../js/coach.js';
import { defaultState } from '../js/store.js';

const mgWorkout = {
  id: 'w-1', title: 'Pierna y core', user: { name: 'Coach Ana' },
  sections: [
    { name: 'Fuerza', type: 'single', exercises: [
      { id: 'e1', name: 'Sentadilla búlgara', type: 'reps', sets: 3, reps: 8, rest: 90, tutorial: { steps: [{ title: 'Rodilla alineada' }] } },
      { id: 'e2', name: 'Plancha', type: 'time', sets: 2, duration: 40, rest: 30 },
    ] },
    { name: 'Finisher', type: 'linear', exercises: [
      { id: 'e3', name: 'Burpees', type: 'emom', sets: 3, reps: 10, duration: 60 },
      { id: 'e4', name: 'Hollow', type: 'time', sets: 2, duration: 20, rest: 15 },
    ] },
    { name: 'Vacía', type: 'single', exercises: [] },
  ],
};

test('una rutina de MyGym se convierte en sesión ejecutable sin tocar la progresión', () => {
  const s = MAP.workoutToSession(mgWorkout);
  assert.equal(s.source, 'mygym');
  assert.equal(s.mgWorkoutId, 'w-1');
  assert.equal(s.blocks.length, 4);
  assert.equal(s.sections.length, 2); // la sección vacía se descarta
  assert.ok(s.warmup.length > 0, 'siempre con calentamiento');
  const [buls, plank, burpees] = s.blocks;
  assert.deepEqual(buls.targets, [8, 8, 8]);
  assert.deepEqual(buls.cues, ['Rodilla alineada']);
  assert.equal(plank.type, 'time');
  assert.deepEqual(plank.targets, [40, 40]);
  assert.equal(burpees.tag, 'EMOM');
  assert.equal(burpees.rest, 30); // 60 s de ventana − 10 reps × 3 s
  assert.ok(s.blocks.every(b => b.track === null && b.counts === false));
});

test('orden de series: sección normal por ejercicio, circuito por rondas', () => {
  const s = MAP.workoutToSession(mgWorkout);
  const steps = C.buildSteps(s).map(x => `${x.b}.${x.s}`);
  assert.deepEqual(steps, ['0.0', '0.1', '0.2', '1.0', '1.1', '2.0', '3.0', '2.1', '3.1', '2.2']);
});

test('terminar una rutina de MyGym la guarda con su origen y no mueve la rotación A/B/C', () => {
  const st = defaultState();
  st.profile = { name: 'Test', trainingDays: [1, 3, 5], equip: {} };
  st.lastTemplate = 'B';
  const s = MAP.workoutToSession(mgWorkout);
  s.blocks.forEach(b => { b.logs = [...b.targets]; });
  C.finishSession(st, s, new Date(Date.now() - 30 * 60000).toISOString());
  const w = st.workouts.at(-1);
  assert.equal(w.source, 'mygym');
  assert.equal(w.mgWorkoutId, 'w-1');
  assert.equal(w.title, 'Pierna y core');
  assert.equal(st.lastTemplate, 'B');
  assert.deepEqual(st.levels, defaultState().levels);
  assert.equal(MAP.pendingUploads(st).length, 1);
});

test('una sesión del coach se publica como workout privado válido para MyGym', () => {
  const session = {
    id: 's1', templateName: 'Empuje + core', format: 'normal',
    notes: [{ icon: '🔥', text: 'Día de ataque' }],
    warmup: [{ name: 'Círculos de brazos', secs: 30 }, { name: 'Sentadillas', reps: 10 }],
    blocks: [
      { name: 'Flexiones', type: 'reps', track: 'push', level: 2, targets: [10, 10, 10], rest: 90 },
      { name: 'Hollow hold', type: 'time', track: 'core', level: 1, targets: [20, 20], rest: 60, side: false },
      { name: 'Saltado', type: 'reps', targets: [5], skipped: true },
    ],
    cooldown: [{ name: 'Estiramiento', secs: 30, side: true }],
  };
  const w = MAP.sessionToWorkoutInput(session, { coach: 'Bruno' });
  assert.equal(w.title, 'Bruno: Empuje + core');
  assert.equal(w.visibility, 'private');
  assert.ok(w.tags.includes('Calisthenics'));
  assert.deepEqual(w.sections.map(x => x.name), ['Calentamiento', 'Bloque principal', 'Vuelta a la calma']);
  const main = w.sections[1].exercises;
  assert.equal(main.length, 2, 'los bloques saltados no se publican');
  assert.deepEqual(main[0], { name: 'Flexiones', description: '', type: 'reps', sets: 3, reps: 10, duration: null, rest: 90, muscle_groups: ['Empuje'], equipment: [] });
  assert.equal(main[1].type, 'time');
  assert.equal(main[1].duration, 20);
  assert.equal(w.sections[2].exercises[0].duration, 60, 'por lado = el doble');
  assert.equal(w.estimated_time % 60, 0, 'MyGym guarda segundos');
  assert.ok(['beginner', 'intermediate', 'advanced'].includes(w.difficulty));
});

test('las superseries se publican como circuitos por parejas', () => {
  const b = (name, track) => ({ name, type: 'reps', track, targets: [8, 8], rest: 60 });
  const w = MAP.sessionToWorkoutInput({ id: 'x', format: 'superset', blocks: [b('A', 'push'), b('B', 'pull'), b('C', 'legs')] });
  assert.deepEqual(w.sections.map(s => [s.name, s.orderType, s.exercises.length]), [['Superserie 1', 'linear', 2], ['Superserie 2', 'linear', 1]]);
});

test('los registros de MyGym se importan una sola vez y suman XP', () => {
  const st = defaultState();
  st.workouts.push({ id: 'local', date: '2026-12-01T10:00:00.000Z', kind: 'training', blocks: [] });
  const logs = [
    { id: 'L1', workout_id: 'w-1', completed_at: '2026-12-03T18:00:00.000Z', duration_seconds: 1800, xp_earned: 200, source: 'mygym', workouts: { title: 'Pierna y core' } },
    { id: 'L2', completed_at: '2026-11-28T18:00:00.000Z', duration_seconds: 600, xp_earned: 100, source: 'mygym' },
    { id: 'L3', completed_at: '2026-12-04T18:00:00.000Z', source: 'calistenia', xp_earned: 50 },
    { id: 'L4', completed_at: null, xp_earned: 50 },
  ];
  const added = MAP.mergeLogs(st, logs);
  assert.equal(added.length, 2);
  assert.equal(st.xp, 300);
  assert.deepEqual(st.workouts.map(w => w.id), ['mg-L2', 'local', 'mg-L1'], 'ordenado por fecha');
  const imp = st.workouts.find(w => w.id === 'mg-L1');
  assert.equal(imp.title, 'Pierna y core');
  assert.equal(imp.duration, 30);
  assert.equal(imp.imported, true);
  assert.equal(MAP.mergeLogs(st, logs).length, 0, 'segunda vez no duplica');
  assert.equal(st.xp, 300);
  assert.equal(MAP.pendingUploads(st).map(w => w.id).join(), 'local', 'lo importado no se vuelve a subir');
});

test('los ids externos son estables: publicar y terminar la misma sesión apuntan al mismo workout', () => {
  assert.equal(MAP.externalWorkoutId('abc'), 'cc:abc');
  assert.equal(MAP.externalLogId('abc'), 'cc:abc');
});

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
  assert.deepEqual(main[0], { catalog_id: null, name: 'Flexiones', description: '', type: 'reps', sets: 3, reps: 10, duration: null, rest: 90, muscle_groups: ['Empuje'], equipment: [] });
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

// ---------- Lo hecho en MyGym lo tiene en cuenta el coach ----------

test('los ejercicios de MyGym se asignan a la escalera correcta (ES/EN)', () => {
  const cases = [
    ['Flexiones diamante', [], 'push'], ['Push-up', [], 'push'], ['Press militar', [], 'push'],
    ['Dominadas', [], 'pull'], ['Australian row', [], 'pull'], ['Remo con banda', [], 'pull'],
    ['Sentadilla búlgara', [], 'legs'], ['Walking lunges', [], 'legs'], ['Peso muerto rumano', [], 'legs'],
    ['Plancha lateral', [], 'core'], ['Hollow body hold', [], 'core'], ['Mountain climbers', [], 'core'],
    ['Fondos en paralelas', [], 'dips'], ['Handstand push-up', [], 'handstand'],
    ['Ejercicio raro', ['Chest', 'Triceps'], 'push'], ['Burpees', [], null],
  ];
  for (const [name, mg, want] of cases) assert.equal(MAP.trackOf(name, mg), want, name);
});

const se = (name, sets, reps, i = 0, muscle_group = []) => ({ order_index: i, type: 'reps', sets, reps, exercises: { name, muscle_group } });
const legLog = (id, hoursAgo, feeling = 'normal') => ({
  id, workout_id: 'w-legs', completed_at: new Date(Date.now() - hoursAgo * 36e5).toISOString(), duration_seconds: 2700, xp_earned: 150, source: 'mygym', feeling,
  workouts: { title: 'Pierna explosiva', workout_sections: [{ order_index: 0, sections: { section_exercises: [se('Sentadilla con salto', 4, 12, 0), se('Zancadas', 4, 10, 1), se('Plancha', 2, 30, 2)] } }] },
});

test('un entreno importado trae sus ejercicios y la sensación como esfuerzo', () => {
  const w = MAP.logToWorkout(legLog('A', 5, 'tired'));
  assert.deepEqual(w.blocks.map(b => [b.name, b.track, b.targets.length]), [['Sentadilla con salto', 'legs', 4], ['Zancadas', 'legs', 4], ['Plancha', 'core', 2]]);
  assert.equal(w.sets, 10);
  assert.equal(w.effort, 9);
});

test('los importados antiguos (sin ejercicios) se completan sin volver a sumar XP', () => {
  const st = defaultState();
  MAP.mergeLogs(st, [{ id: 'A', completed_at: '2026-12-01T10:00:00Z', xp_earned: 150, source: 'mygym' }]);
  st.workouts[0].mgV = undefined; st.workouts[0].blocks = [];
  const xp = st.xp;
  assert.equal(MAP.mergeLogs(st, [{ ...legLog('A', 5), completed_at: '2026-12-01T10:00:00Z' }]).length, 0);
  assert.equal(st.workouts.length, 1);
  assert.equal(st.workouts[0].blocks.length, 3);
  assert.equal(st.xp, xp);
});

test('carga externa: solo cuenta lo de las últimas 36 h', () => {
  const st = defaultState();
  MAP.mergeLogs(st, [legLog('A', 20), legLog('B', 60)]);
  const ext = MAP.externalLoad(st);
  assert.equal(ext.items.length, 1);
  assert.deepEqual(ext.regions, { upper: 0, lower: 8, core: 2 });
  assert.equal(ext.tired, false);
});

const profile = () => ({ name: 'Test', trainingDays: [1, 2, 3, 4, 5, 6, 0], equip: { bar: true, dips: true }, goal: 'general', createdAt: new Date().toISOString() });
const fine = { energy: 4, sleep: 4, motivation: 4, soreness: { upper: 0, lower: 0, core: 0 }, pain: [], time: 40 };

test('el coach ajusta la sesión si ayer hiciste piernas en MyGym', () => {
  const st = defaultState();
  st.profile = profile();
  st.lastTemplate = 'A'; // toca B
  MAP.mergeLogs(st, [legLog('A', 18)]);
  const s = C.buildSession(st, fine);
  assert.ok(s.notes.some(n => n.icon === '🏋️' && /Pierna explosiva/.test(n.text) && /piernas/.test(n.text)), 'lo menciona');
  const legs = s.blocks.filter(b => b.track === 'legs');
  assert.ok(legs.every(b => b.intent !== 'main'), 'piernas no van a tope');
  assert.notEqual(s.mode, 'attack');
  assert.deepEqual(fine.soreness, { upper: 0, lower: 0, core: 0 }, 'no toca el check-in');
});

test('si acabaste agotado en MyGym, hoy toca calidad', () => {
  const st = defaultState();
  st.profile = profile();
  MAP.mergeLogs(st, [legLog('A', 10, 'tired')]);
  assert.equal(C.buildSession(st, fine).mode, 'quality');
});

test('sin nada reciente en MyGym la sesión no cambia', () => {
  const st = defaultState();
  st.profile = profile();
  MAP.mergeLogs(st, [legLog('A', 80)]);
  assert.ok(!C.buildSession(st, fine).notes.some(n => n.icon === '🏋️'));
});

// ---------- Sesiones del coach hechas en MyGym ----------

import { CATALOG_BY_ID } from '../js/mygym-catalog.js';
import { workoutLinks } from '../js/mygym.js';

const daySession = () => {
  const st = defaultState();
  st.profile = { name: 'Test', trainingDays: [1, 2, 3, 4, 5, 6, 0], equip: { bar: true, dips: true }, goal: 'general', createdAt: new Date().toISOString() };
  return { st, s: C.buildSession(st, { energy: 3, sleep: 3, motivation: 3, soreness: { upper: 0, lower: 0, core: 0 }, pain: [], time: 40 }) };
};

test('la rutina enviada a MyGym usa los ejercicios de su catálogo cuando hay equivalente', () => {
  const { s } = daySession();
  const w = MAP.sessionToWorkoutInput(s, { coach: 'Bruno' });
  const all = w.sections.flatMap(x => x.exercises);
  const main = w.sections.find(x => x.name === 'Bloque principal').exercises;
  assert.ok(all.filter(e => e.catalog_id).length >= main.length, 'la mayoría con ejercicio de MyGym');
  for (const b of s.blocks) if (CATALOG_BY_ID[b.exId]) assert.ok(main.some(e => e.catalog_id === CATALOG_BY_ID[b.exId]), b.name);
  assert.ok(Object.values(CATALOG_BY_ID).every(id => /^[0-9a-f-]{36}$/.test(id)));
});

test('al volver de MyGym la sesión se vincula, avanza la rotación y espera valoración', () => {
  const { st, s } = daySession();
  st.lastTemplate = 'C';
  st.mygym = { planned: { [s.id]: MAP.planEntry(s, 'wk-1') } };
  const added = MAP.mergeLogs(st, [{ id: 'L9', workout_id: 'wk-1', completed_at: new Date().toISOString(), duration_seconds: 2400, xp_earned: 200, source: 'mygym', workouts: { title: 'Bruno: x' } }]);
  const linked = MAP.linkPlanned(st, added);
  assert.equal(linked.length, 1);
  const w = linked[0];
  assert.equal(w.feedback, 'pending');
  assert.equal(st.lastTemplate, s.template);
  assert.deepEqual(w.blocks.map(b => b.track), s.blocks.map(b => b.track));
  assert.deepEqual(st.mygym.planned, {});
});

test('valorar "cumplí todo" dos veces sube de nivel como si se hubiera hecho aquí', () => {
  const { st, s } = daySession();
  const track = s.blocks.find(b => b.counts).track;
  const before = st.levels[track];
  for (const id of ['A', 'B']) {
    const w = { id, date: new Date().toISOString(), kind: 'training', imported: true, xp: 0, feedback: 'pending', blocks: MAP.planEntry(s, 'x').blocks };
    st.workouts.push(w);
    assert.ok(C.applyExternalFeedback(st, w, 'all'));
    assert.equal(w.feedback, 'all');
    assert.equal(C.applyExternalFeedback(st, w, 'all'), null, 'solo una vez');
  }
  assert.equal(st.levels[track], before + 1);
});

test('valorar "muy lejos" no sube y acumula dificultad', () => {
  const { st, s } = daySession();
  const track = s.blocks.find(b => b.counts).track;
  const w = { id: 'A', date: new Date().toISOString(), kind: 'training', imported: true, xp: 0, feedback: 'pending', blocks: MAP.planEntry(s, 'x').blocks };
  st.workouts.push(w);
  C.applyExternalFeedback(st, w, 'hard');
  assert.equal(st.progress[track], 0);
  assert.equal(st.struggle[track], 1);
});

test('enlaces: Android e iOS abren la app nativa; escritorio, la web', () => {
  const a = workoutLinks('abc', 'Mozilla/5.0 (Linux; Android 14)');
  assert.ok(a.app && a.open.startsWith('intent://workout/abc#Intent;scheme=mygym;package=com.mygym.app'));
  assert.ok(a.open.includes(encodeURIComponent('https://mygymgigo.vercel.app/workout/abc')));
  const i = workoutLinks('abc', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)');
  assert.equal(i.app, true);
  assert.equal(i.open, 'mygym://workout/abc');
  const d = workoutLinks('abc', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
  assert.equal(d.app, false);
  assert.equal(d.open, 'https://mygymgigo.vercel.app/workout/abc');
});

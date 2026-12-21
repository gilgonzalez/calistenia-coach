import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as J from '../js/journal.js';
import * as CL from '../js/challenges.js';
import * as C from '../js/coach.js';
import * as R from '../js/routines.js';
import { defaultState, parseImport } from '../js/store.js';

const key = n => { const d = new Date(); d.setDate(d.getDate() + n); return C.dayKey(d); };
const iso = n => new Date(`${key(n)}T12:00`).toISOString();
const state = (since = 0) => {
  const st = defaultState();
  st.profile = { name: 'Ana', tone: 'duro', trainingDays: [1, 3, 5], equip: { bar: true, dips: false }, goal: 'general', createdAt: iso(since) };
  return st;
};
const workout = (n, best = 8, o = {}) => ({ id: `w${n}`, date: iso(n), kind: 'training', title: 'Empuje', duration: 40, checkin: { sleep: 4, energy: 4, pain: [] }, blocks: [{ exId: 'push3', track: 'push', level: 3, intent: 'main', name: 'Flexiones completas', type: 'reps', targets: [10], logs: [best] }], ...o });
const titles = (st, n) => (J.highlights(st)[key(n)]?.moments || []).map(m => m.title);
const reps = (st, n, x, id = 'flexiones') => { CL.find(st, id).days[key(n)] = { goal: CL.find(st, id).goal, adds: [x] }; };

test('la página reúne sesión, reto, deporte, peso, fotos, nota y check-in', () => {
  const st = state(-3);
  st.workouts.push(workout(-1, 8, { checkin: { sleep: 1, energy: 3, pain: ['shoulder'] }, blocks: [...workout(0).blocks, { name: 'Plancha', type: 'time', skipped: true, logs: [], targets: [30] }] }));
  reps(st, -1, 104);
  st.activities.push({ id: 'a', sport: 'Pádel', minutes: 60, level: 2, note: '', date: iso(-1) });
  st.body.push({ date: iso(-1), weight: 78.5 });
  st.photos.push({ id: 'p', date: iso(-1), shots: [{ pose: 'front', key: 'p-front' }] });
  assert.equal(J.addNote(st, { text: ' Dormí fatal ', day: key(-1), kind: 'sleep' }).changed, true);
  const p = J.pageOf(st, key(-1));
  assert.deepEqual([p.sessions[0].rows, p.sessions[0].title], [[{ name: 'Flexiones completas', unit: '', sets: [8] }], 'Empuje']);
  assert.deepEqual([p.challenges[0].n, p.challenges[0].met, p.sports.length, p.weight, p.media[0].key, p.notes[0].text], [104, true, 1, 78.5, 'p-front', 'Dormí fatal']);
  assert.deepEqual(p.checkin, { badSleep: true, pain: ['Hombros'] });
  assert.deepEqual(J.marks(st)[key(-1)], { s: true, p: true, n: true, met: true, star: true });
});

test('hoy siempre tiene página y el primer día de uso no falla', () => {
  const st = state();
  assert.deepEqual(J.days(st), [key(0)]);
  assert.equal(J.pageOf(st, key(0)).empty, true);
  assert.deepEqual(J.ruler(st).stops, []);
  assert.equal(J.echo(st), null);
});

test('un entreno acabado tras medianoche sale solo en el día en que terminó', () => {
  const st = state(-3);
  st.workouts.push({ ...workout(-1), date: new Date(`${key(-1)}T00:10`).toISOString() });
  assert.equal(J.pageOf(st, key(-1)).sessions.length, 1);
  assert.equal(J.pageOf(st, key(-2)).sessions.length, 0);
});

test('notas: ni vacías, ni futuras, ni duplicadas; se editan y se borran', () => {
  const st = state();
  assert.ok(J.addNote(st, { text: '  ' }).error);
  assert.ok(J.addNote(st, { text: 'x', day: key(1) }).error);
  assert.ok(J.addNote(st, { text: 'x', day: '2026-02-31' }).error);
  const { note } = J.addNote(st, { text: 'Hola <b> & 💪' });
  assert.equal(J.addNote(st, { text: 'Hola <b> & 💪' }).changed, undefined);
  assert.equal(J.editNote(st, note.id, { text: 'Adiós', day: key(-1) }).day, key(-1));
  assert.ok(J.editNote(st, note.id, { text: ' ' }).error);
  assert.equal(J.removeNote(st, note.id).changed, true);
  assert.ok(J.removeNote(st, note.id).error);
});

test('copias antiguas sin diario se importan, y las notas viajan en la copia', () => {
  const old = state(); delete old.journal;
  const st = parseImport(JSON.stringify(old));
  assert.equal(J.pageOf(st, key(0)).empty, true);
  J.addNote(st, { text: 'Hola' });
  assert.equal(parseImport(JSON.stringify(st)).journal.notes.length, 1);
});

test('retos memorables: primera vez, mejor marca desde el tercer día, doble y rachas', () => {
  const st = state(-40);
  reps(st, -20, 100); reps(st, -19, 120); reps(st, -18, 130); reps(st, -17, 90); reps(st, -16, 210);
  assert.deepEqual(titles(st, -20), ['Primera vez']);
  assert.deepEqual(titles(st, -19), []); // segundo día: aún no cuenta como mejor marca
  assert.deepEqual(titles(st, -18), ['Tu mejor marca']);
  assert.deepEqual(titles(st, -17), []);
  assert.deepEqual(titles(st, -16), ['El doble']); // un solo momento por reto y día
  for (let i = -10; i <= -4; i++) reps(st, i, 100);
  assert.deepEqual(titles(st, -4), ['7 días seguidos']);
  delete CL.find(st, 'flexiones').days[key(-7)];
  assert.deepEqual(titles(st, -4), []); // al corregir el dato, desaparece
});

test('pleno: solo con todos los retos cumplidos, y no se repite cada día', () => {
  const st = state(-40);
  for (const n of [-6, -4]) { reps(st, n, 100); reps(st, n, 50, 'dominadas'); }
  assert.ok(!titles(st, -6).includes('Pleno'));
  for (const n of [-6, -4]) reps(st, n, 30, 'burpees');
  assert.equal(J.highlights(st)[key(-6)].moments[0].title, 'Pleno');
  assert.ok(!titles(st, -4).includes('Pleno'));
});

test('hitos: entrenos redondos, regreso, nivel, primera evaluación y aniversarios', () => {
  const st = state(-40);
  for (let i = 0; i < 9; i++) st.workouts.push(workout(-39 + i));
  st.workouts.push(workout(-20));
  st.levelLog = [{ date: iso(-20), track: 'push', to: 4 }];
  st.tests.push({ date: iso(-39), results: {}, score: 10 });
  assert.deepEqual(titles(st, -39), ['Primer entreno', 'Primera evaluación']);
  assert.deepEqual(titles(st, -20).sort(), ['De vuelta', 'Ejercicio desbloqueado', 'Entreno número 10'].sort());
  assert.ok(J.highlights(st)[J.plusMonths(key(-40), 1)].moments.some(m => m.title === 'Un mes'));
  assert.equal(J.plusMonths('2026-01-31', 1), '2026-02-28');
  assert.ok(Object.values(J.highlights(st)).every(h => h.moments.length <= 3));
});

test('medallas de logros y de retos, juntas en su día', () => {
  const st = state(-5);
  st.achievements.w1 = iso(-2);
  CL.add(st, 'flexiones', 100, key(-2));
  CL.find(st, 'flexiones').medals.d1 = iso(-2);
  assert.deepEqual(J.pageOf(st, key(-2)).medals.map(m => m.name), ['Primer paso', 'Flexiones: Reto aceptado']);
});

test('antes y ahora: solo filas con dato en las dos fechas', () => {
  const st = state(-200);
  st.workouts.push(workout(-190, 6, { blocks: [{ exId: 'push1', track: 'push', level: 1, intent: 'main', name: 'Flexiones inclinadas', type: 'reps', targets: [8], logs: [6, 9] }] }), workout(-1, 20));
  const r = J.ruler(st);
  assert.equal(r.unit, 'month');
  assert.ok(r.stops.length >= 6 && r.stops.every((s, i) => s.from <= s.to && (!i || s.from > r.stops[i - 1].to)));
  const c = J.compare(st, r.stops[0]);
  assert.deepEqual(c.rows.slice(0, 2), [{ label: 'Empuje', a: '9', b: '20', subA: 'Flexiones inclinadas', subB: 'Flexiones completas' }, { label: 'Peldaño de empuje', a: '2', b: '4' }]);
  assert.ok(!c.rows.some(x => x.label === 'Peso' || x.label === 'Tirón'));
  assert.deepEqual([c.before.exId, c.now.exId], ['push1', 'push3']);
  assert.equal(J.ruler({ ...state(-30), workouts: [workout(-30)] }).unit, 'week');
});

test('antes y ahora: compara la misma pose', () => {
  const st = state(-200);
  st.photos.push({ id: 'a', date: iso(-199), shots: [{ pose: 'side', key: 'a-side' }, { pose: 'front', key: 'a-front' }] }, { id: 'b', date: iso(-2), shots: [{ pose: 'front', key: 'b-front' }] });
  const c = J.compare(st, J.ruler(st).stops[0]);
  assert.deepEqual([c.before.key, c.now.key], ['a-front', 'b-front']);
});

test('«apunta en el diario…» se entiende; otras frases no', () => {
  assert.equal(J.parseNote('Apunta en el diario que hoy me ha salido el pino'), 'Hoy me ha salido el pino');
  assert.equal(J.parseNote('anótame en mi diario: qué risa'), 'Qué risa');
  assert.equal(J.parseNote('apunta 20 flexiones'), null);
  assert.equal(J.parseNote('¿qué hay en el diario?'), null);
});

test('deshacer un cambio del chat también deshace la nota', () => {
  const st = state(), before = R.planSnapshot(st);
  J.addNote(st, { text: 'Hola' });
  assert.notEqual(R.planSnapshot(st), before);
  R.restorePlan(st, before);
  assert.equal(J.pageOf(st, key(0)).notes.length, 0);
});

test('un año de datos se compone rápido', () => {
  const st = state(-365);
  for (let i = -365; i < 0; i++) { st.workouts.push(workout(i)); reps(st, i, 100); J.addNote(st, { text: `Nota ${i}`, day: key(i) }); }
  const t = performance.now();
  J.pageOf(st, key(-100)); J.marks(st);
  assert.ok(performance.now() - t < 200);
});

test('sin IA, detecta malas noches y molestias de hoy, no preguntas', () => {
  assert.equal(J.dayKind('Hoy he dormido fatal'), 'sleep');
  assert.equal(J.dayKind('me molesta un poco el hombro'), 'pain');
  assert.equal(J.dayKind('¿qué hago si me duele el hombro?'), null);
  assert.equal(J.dayKind('quiero dormir mejor'), null);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as SP from '../js/sports.js';
import * as SV from '../js/sports-view.js';
import * as AC from '../js/activities.js';
import * as BR from '../js/brain.js';
import * as J from '../js/journal.js';
import * as C from '../js/coach.js';
import { defaultState } from '../js/store.js';

const key = n => J.shift(C.dayKey(), n);
const state = () => { const st = defaultState(); st.profile = { name: 'Ana', tone: 'duro', trainingDays: [1], equip: {}, goal: 'general', createdAt: new Date().toISOString() }; return st; };
const log = (st, i) => { assert.ok(BR.valid('log_activity', i), JSON.stringify(i)); const r = BR.runTool(st, 'log_activity', i); assert.ok(!r.error, r.out); return AC.all(st).find(a => a.id === r.act); };

test('pádel: nunca competición; los sets dan el resultado y la clase pregunta de qué iba', () => {
  const st = state();
  const a = log(st, { sport: 'Pádel', minutes: 90, mode: 'competition', sets: [[6, 3], [4, 6], [6, 4]], partners: ['Marta'], goals: 3 });
  assert.equal(a.mode, 'match'); assert.equal(a.result, 'won'); assert.equal(a.goals, undefined);
  assert.deepEqual(SP.pending(a), ['level']);
  const b = log(st, { sport: 'Pádel', minutes: 60 });
  const ids = []; for (const v of ['class', 'bandeja', '2']) { const q = SP.question(b, AC.all(st)); ids.push(q.id); assert.ok(AC.reply(st, b.id, q.id, v).changed); }
  assert.deepEqual(ids, ['mode', 'topic', 'level']); assert.equal(b.topic, 'Bandeja'); assert.equal(b.level, 2); assert.equal(SP.question(b), null);
});

test('spinning: profesor y sesión solo si gustó, y se pueden saltar', () => {
  const st = state(), a = log(st, { sport: 'spinning', minutes: 50, level: 3 }), b = log(st, { sport: 'spinning', minutes: 45, level: 2 });
  AC.reply(st, a.id, 'rating', '3'); assert.equal(SP.question(a), null);
  AC.reply(st, b.id, 'rating', '5'); assert.deepEqual(SP.pending(b), ['teacher', 'title']);
  AC.reply(st, b.id, 'teacher', 'javi'); AC.reply(st, b.id, 'title', null); assert.equal(b.teacher, 'Javi'); assert.equal(SP.question(b), null);
  const c = log(st, { sport: 'spinning', minutes: 40 }); AC.reply(st, c.id, 'rating', '4');
  assert.deepEqual(SP.question(c, AC.all(st)).options.map(o => o.v), ['Javi']);
  AC.reply(st, c.id, 'teacher', null, { all: true }); assert.equal(SP.question(c), null);
});

test('una respuesta que no se entiende explica cómo escribirla y no cambia nada', () => {
  const st = state(), a = log(st, { sport: 'Pádel', minutes: 90, mode: 'match' });
  const r = AC.reply(st, a.id, 'sets', 'fue bien'); assert.ok(r.error && /6-4/.test(r.out)); assert.equal(a.sets, undefined);
  AC.reply(st, a.id, 'sets', '3-6 6-4 2-6'); assert.equal(a.result, 'lost');
});

test('completar con el id conserva lo que ya había; el formulario lo sustituye entero', () => {
  const st = state(), a = log(st, { sport: 'Fútbol', minutes: 60, mode: 'competition', score: [4, 2], goals: 2, level: 3 });
  let b = log(st, { id: a.id, sport: 'Fútbol', minutes: 60, assists: 1, result: 'won' });
  assert.deepEqual([b.score, b.goals, b.assists, b.level], [[4, 2], 2, 1, 3]);
  b = log(st, { id: a.id, sport: 'Fútbol', minutes: 60, result: 'lost' }); assert.equal(b.score, undefined); assert.equal(b.result, 'lost');
  AC.log(st, { id: a.id, sport: 'Fútbol', minutes: 60, mode: 'casual' }, { whole: true }); b = AC.all(st)[0];
  assert.deepEqual([b.goals, b.level, b.mode], [undefined, null, 'casual']); assert.equal(AC.all(st).length, 1);
});

test('datos imposibles se descartan o se rechazan', () => {
  const r = BR.runTool(state(), 'log_activity', { sport: 'Pádel', minutes: 90, sets: 'x', partners: 3 });
  assert.ok(r.changed && /NO se ha guardado: .*partners 3.*sets "x"/.test(r.out), r.out);
  assert.deepEqual(SP.details('Pádel', { sets: [[6], ['a', 2]], pulse: 999 }), {});
});

test('da igual cómo mande Claude el marcador y los nombres', () => {
  for (const sets of ['6-3 4-6 6-4', ['6-3', '4-6', '6-4'], [['6', '3'], ['4', '6'], ['6', '4']], [{ own: 6, rival: 3 }, { own: 4, rival: 6 }, { own: 6, rival: 4 }]]) {
    const a = log(state(), { sport: 'Pádel', minutes: 90, sets, partners: 'Marta', rivals: 'Luis y Dani', pulse: '141' });
    assert.deepEqual([a.sets, a.partners, a.rivals, a.pulse, a.result], [[[6, 3], [4, 6], [6, 4]], ['Marta'], ['Luis', 'Dani'], 141, 'won']);
  }
  assert.deepEqual(log(state(), { sport: 'Fútbol', minutes: 60, score: '4-2' }).score, [4, 2]);
  assert.deepEqual(log(state(), { sport: 'Pádel', minutes: 60, sets: [6, 3] }).sets, [[6, 3]]);
});

test('lo que quedó escrito en la nota pasa a la ficha, y solo una vez', () => {
  const st = state(), base = { sport: 'Pádel', minutes: 90, level: 3, date: new Date().toISOString() };
  st.activities = [{ ...base, id: 'a', note: 'Partido con Marta contra Luis y Dani. Ganaron 6-3 4-6 6-4.' }, { ...base, id: 'b', note: 'Con viento y mucho calor, el 21-12' }, { ...base, id: 'c', note: 'Clase con Toni, bandeja' }];
  assert.equal(AC.recover(st), 2);
  const [a, b, c] = st.activities;
  assert.deepEqual([a.mode, a.sets, a.partners, a.rivals, a.result], ['match', [[6, 3], [4, 6], [6, 4]], ['Marta'], ['Luis', 'Dani'], 'won']); assert.ok(a.note.startsWith('Partido'));
  assert.equal(b.sets, undefined); assert.equal(b.partners, undefined); assert.deepEqual([c.mode, c.teacher], ['class', 'Toni']);
  delete a.sets; assert.equal(AC.recover(st), 0);
  const n = log(state(), { sport: 'Pádel', minutes: 90, result: 'lost', note: 'Con Marta. 6-3 6-4 para ellos' }); assert.equal(n.result, 'lost'); assert.equal(n.sets, undefined);
});

test('sin IA entiende frases sencillas y no confunde planes ni preguntas', () => {
  const p = t => JSON.parse(JSON.stringify(SP.parse(t)));
  assert.deepEqual(p('Pádel 90 minutos 6-3 4-6 6-4 con Marta, muy intenso'), { sport: 'Pádel', minutes: 90, level: 3, sets: [[6, 3], [4, 6], [6, 4]], partners: ['Marta'] });
  assert.deepEqual(p('ayer clase de pádel, una hora'), { sport: 'Pádel', minutes: 60, date: key(-1), mode: 'class' });
  assert.deepEqual(p('pachanga de hora y media, 2 goles'), { sport: 'Fútbol', minutes: 90, mode: 'casual', goals: 2 });
  assert.equal(p('He hecho HIIT 40/20 media hora').work, 40);
  assert.equal(p('he jugado al pádel').minutes, null);
  for (const t of ['mañana pádel 90 minutos', '¿cuento el pádel de 90 minutos?', 'voy a jugar al fútbol una hora', 'pachanga de basket 60 min', 'me gusta el pádel']) assert.equal(p(t), null, t);
  assert.deepEqual(['1h30', '2 horas', 'una hora y cuarto', '45 min', '1,5 h', 'media hora'].map(SP.minutesIn), [90, 120, 75, 45, 90, 30]);
});

test('momentos: primera victoria, racha que se corta y triplete', () => {
  const st = state();
  ['won', 'won', null, 'won', 'won', 'won'].forEach((result, i) => log(st, { sport: 'Pádel', minutes: 90, mode: 'match', ...(result ? { result } : {}), date: key(i - 10) }));
  log(st, { sport: 'Fútbol', minutes: 60, goals: 3, date: key(-1) });
  const m = SP.moments(AC.all(st)).map(x => `${x.day} ${x.title}`);
  assert.deepEqual(m, [`${key(-10)} Primera victoria`, `${key(-5)} 3 victorias seguidas`, `${key(-1)} Triplete`]);
  assert.ok(J.pageOf(st, key(-1)).moments.some(x => x.title === 'Triplete'));
});

test('el mes suma por deporte', () => {
  const st = state();
  log(st, { sport: 'Pádel', minutes: 90, result: 'won' }); log(st, { sport: 'Pádel', minutes: 60, mode: 'class' });
  log(st, { sport: 'Fútbol', minutes: 60, goals: 2, assists: 1 }); log(st, { sport: 'Spinning', minutes: 50, rating: 5, title: 'Rock', teacher: 'Javi' });
  const t = Object.fromEntries(SP.totals(AC.all(st)).map(x => [x.sport, `${x.count}: ${x.text}`]));
  assert.deepEqual(t, { 'Pádel': '1 partido y 1 clase: 1 ganado', 'Fútbol': '1 partido: 2 goles y 1 asistencia', Spinning: '1 clase: La mejor, Rock con Javi' });
  assert.equal(SP.favourites(AC.all(st)).length, 1);
});

test('las fichas escapan el texto y salen con cualquier dato que falte, también las antiguas', () => {
  const x = '<img src=x>';
  for (const a of [{ sport: 'Pádel' }, { sport: 'Pádel', mode: 'class', topic: x, teacher: x }, { sport: 'Pádel', mode: 'match', partners: [x], rivals: [x], sets: [[6, 4]] }, { sport: 'Fútbol' }, { sport: 'Fútbol', mode: 'competition', rivals: [x], round: x }, { sport: 'Spinning', title: x, teacher: x }, { sport: 'HIIT', exercises: [x] }, { sport: x }, { sport: 'Correr', km: 6.2 }]) {
    const h = SV.card({ id: 'a', minutes: 60, level: null, note: '', date: new Date().toISOString(), ...a }, 'data-x="1"');
    assert.ok(!h.includes('<img') && !/undefined|null|NaN/.test(h), h);
  }
});

test('el formulario lee y valida', () => {
  assert.deepEqual(SV.read({ mode: 'match', sets: '6-4, 6-3', partners: 'marta y Luis' }, 'Pádel'), { mode: 'match', sets: [[6, 4], [6, 3]], partners: ['Marta', 'Luis'] });
  assert.ok(SV.read({ mode: 'match', sets: 'seis' }, 'Pádel').error); assert.ok(SV.read({ km: '-3' }, 'Correr').error); assert.ok(SV.read({ pulse: '900' }, 'HIIT').error);
});

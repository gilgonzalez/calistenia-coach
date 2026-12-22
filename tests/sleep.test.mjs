import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as SL from '../js/sleep.js';
import * as SLV from '../js/sleep-view.js';
import * as BR from '../js/brain.js';
import * as J from '../js/journal.js';
import * as C from '../js/coach.js';
import * as R from '../js/routines.js';
import { pauses, punctuate } from '../js/speech.js';
import { defaultState } from '../js/store.js';

const key = n => J.shift(C.dayKey(), n);
const state = () => { const st = defaultState(); st.profile = { name: 'Ana', tone: 'duro', trainingDays: [1], equip: {}, goal: 'general', createdAt: new Date().toISOString() }; return st; };
const tool = (st, name, i) => { assert.ok(BR.valid(name, i), JSON.stringify(i)); return BR.runTool(st, name, i); };

test('el coach apunta la noche y la completa sin duplicarla', () => {
  const st = state();
  const r = tool(st, 'log_sleep', { minutes: 440, score: 82, rem: 95, deep: 60 });
  assert.equal(r.changed, true); assert.equal(r.night, key(0));
  tool(st, 'log_sleep', { wakes: 2, light: 250, bed: '23:40', up: '7:10' });
  assert.equal(SL.all(st).length, 1);
  assert.deepEqual(SL.on(st, key(0)), { id: SL.all(st)[0].id, day: key(0), minutes: 440, score: 82, deep: 60, light: 250, rem: 95, wakes: 2, bed: '23:40', up: '07:10' });
  // fuera de rango no se guarda y se avisa
  const bad = tool(st, 'log_sleep', { date: key(-1), minutes: 420, score: 140 });
  assert.match(bad.out, /NO se ha guardado.*score/);
  assert.equal(SL.on(st, key(-1)).score, undefined);
  assert.equal(tool(st, 'log_sleep', { date: key(1), minutes: 400 }).error, true);
  assert.equal(BR.valid('log_sleep', {}), false);
  assert.equal(tool(st, 'delete_sleep', { date: key(-1) }).changed, true);
  assert.equal(SL.all(st).length, 1);
});

test('la noche sale en el diario, en el prompt y en el resumen del mes, y se puede deshacer', () => {
  const st = state();
  const before = R.planSnapshot(st);
  SL.log(st, { date: key(-1), minutes: 380, score: 55 });
  SL.log(st, { minutes: 470, score: 88 });
  assert.notEqual(R.planSnapshot(st), before); // entra en el «Deshacer» del chat
  const p = J.pageOf(st, key(-1));
  assert.equal(p.sleep.minutes, 380); assert.equal(p.empty, false);
  assert.ok(J.days(st).includes(key(-1)));
  const sit = BR.situation(st);
  assert.match(sit, /SUEÑO, ÚLTIMAS NOCHES/); assert.match(sit, /puntuación 88/); assert.match(sit, /media 7 h 5 min/);
  assert.match(BR.runTool(st, 'get_app_data', { sections: ['sleep'] }).out, /6 h 20 min, puntuación 55/);
  const m = SL.month(st, key(0).slice(0, 7));
  if (key(-1).slice(0, 7) === key(0).slice(0, 7)) assert.deepEqual([m.nights, m.best.day], [2, key(0)]);
  assert.deepEqual([SL.rating({ score: 88 }), SL.rating({ score: 55 }), SL.rating({ minutes: 300 }), SL.rating(null)], [5, 2, 1, null]);
});

test('la ficha solo dibuja lo que hay', () => {
  const full = SLV.card({ day: key(0), minutes: 440, score: 82, deep: 60, light: 250, rem: 95, wakes: 2, bed: '23:40', up: '07:10' });
  assert.match(full, /7 h 20 min/); assert.match(full, /82/); assert.match(full, /sl-bar/); assert.match(full, /2 despertares/); assert.match(full, /23:40 a 07:10/);
  const bare = SLV.card({ day: key(0), minutes: 400 });
  assert.doesNotMatch(bare, /sl-ring|sl-bar|sl-legend|despertar/);
  assert.doesNotMatch(SLV.card({ day: key(0), minutes: 400, rem: 80 }), /sl-bar/); // una fase sola no hace barra
});

test('el formulario entiende horas y minutos', () => {
  assert.deepEqual([SLV.dur('7:20', true), SLV.dur('7h20'), SLV.dur('7', true), SLV.dur('7,5', true), SLV.dur('55'), SLV.dur('1:05')], [440, 440, 420, 450, 55, 65]);
  assert.deepEqual(SLV.read({ minutes: '7:20', score: '82', rem: '1:30', wakes: '2', bed: '23:40', note: ' Descansado ' }), { minutes: 440, score: 82, rem: 90, wakes: 2, bed: '23:40', note: 'Descansado' });
  assert.match(SLV.read({ score: '120' }).error, /Puntuación/);
  assert.match(SLV.read({}).error, /al menos/);
});

test('sin IA entiende la noche contada en una frase', () => {
  assert.deepEqual(SL.parse('dormí 6h30 con una puntuación de sueño de 74, REM 1 hora 30, profundo 55 minutos, ligero 4 horas, 3 despertares'), { minutes: 390, score: 74, deep: 55, light: 240, rem: 90, wakes: 3 });
  assert.deepEqual(SL.parse('esta noche he dormido siete horas y media'), { minutes: 450 });
  assert.deepEqual(SL.parse('he dormido 8 horas sin despertarme'), { minutes: 480, wakes: 0 });
  assert.equal(SL.parse('he dormido fatal'), null);
  assert.equal(SL.parse('¿cuánto he dormido esta semana?'), null);
  assert.equal(SL.parse('pádel 90 minutos'), null);
});

test('un sueño que recuerda va al diario como sueño', () => {
  const st = state();
  const r = tool(st, 'write_journal', { text: 'Soñé que hacía una plancha en la Luna', kind: 'dream' });
  assert.equal(r.note.kind, 'dream');
  assert.match(J.promptText(st), /\(un sueño\): Soñé que hacía/);
});

test('dictado: las pausas largas se convierten en comas y el coach sabe que es voz', () => {
  const p = pauses(750);
  p.feed('no', 0); p.feed('no me', 900); p.feed('no me encuentro', 1100); p.feed('no me encuentro bien', 1300);
  assert.equal(p.text('no me encuentro bien'), 'No, me encuentro bien');
  const q = pauses(750);
  q.feed('no', 0); q.feed('no me', 200); q.feed('no me encuentro bien', 500);
  assert.equal(q.text('no me encuentro bien'), 'No me encuentro bien');
  // la última palabra se puede corregir sin perder la pausa
  const c = pauses(750);
  c.feed('vale pero', 0); c.feed('vale pero', 400); c.feed('vale per me duele', 1500);
  assert.equal(c.text('vale pero me duele'), 'Vale pero, me duele');
  assert.equal(punctuate('hola, que tal', [1]), 'Hola, que tal');
  const msgs = BR.toMessages([{ role: 'user', text: 'No me encuentro bien', voice: true }]);
  assert.match(msgs[0].content, /Dictado por voz/);
  assert.match(BR.persona(state()), /no, me encuentro bien/);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { naturalize, splitSpeech, voiceScore, setLine, ordinal } from '../js/speech.js';

test('naturalize quita emojis, comillas y abreviaturas', () => {
  assert.equal(naturalize('💪 ¡Vamos! «Flexiones» 3×10'), '¡Vamos! Flexiones 3 series de 10');
  assert.equal(naturalize('Aguanta 30 s por lado'), 'Aguanta 30 segundos por lado');
  assert.equal(naturalize('Hiciste 12 reps y 45 min'), 'Hiciste 12 repeticiones y 45 minutos');
  assert.equal(naturalize('creatina, 3-5 g al día; duerme 7-8 h'), 'creatina, de 3 a 5 gramos al día; duerme de 7 a 8 horas');
  assert.equal(naturalize('llevas 1/2 sesiones'), 'llevas 1 de 2 sesiones');
  assert.equal(naturalize('Lento (sin prisa) y bien'), 'Lento, sin prisa, y bien');
  assert.ok(!/[«»()→👉🏁]/u.test(naturalize('👉 Ahora → «meta» (🏁).')));
  assert.equal(naturalize('pesa 70 kg'), 'pesa 70 kilos');
  assert.equal(naturalize('**negrita** y _cursiva_'), 'negrita y cursiva');
});

test('splitSpeech parte por frases y une las cortas', () => {
  const parts = splitSpeech('Hola. Esto es una frase bastante larga que sigue y sigue para probar el corte. ¿Vale? ¡Vamos!');
  assert.ok(parts.length >= 2);
  assert.equal(parts.join(' '), 'Hola. Esto es una frase bastante larga que sigue y sigue para probar el corte. ¿Vale? ¡Vamos!');
  assert.ok(parts.every(p => p.length <= 220));
  const long = Array.from({ length: 40 }, (_, i) => `palabra${i}`).join(', ');
  assert.ok(splitSpeech(long).every(p => p.length <= 220));
  assert.deepEqual(splitSpeech(''), []);
});

test('voiceScore prefiere voces naturales y evita las robóticas', () => {
  const v = (name, lang = 'es-ES', localService = true, voiceURI = name) => ({ name, lang, localService, voiceURI });
  const natural = v('Microsoft Alvaro Online (Natural) - Spanish (Spain)', 'es-ES', false);
  const sapi = v('Microsoft Pablo - Spanish (Spain)');
  const google = v('Google español', 'es-ES', false);
  const eddy = v('Eddy (español (España))');
  const jorgeHQ = v('Jorge (mejorada)');
  const jorge = v('Jorge');
  const female = v('Microsoft Elvira Online (Natural) - Spanish (Spain)', 'es-ES', false);
  assert.ok(voiceScore(natural) > voiceScore(google));
  assert.ok(voiceScore(google) > voiceScore(sapi));
  assert.ok(voiceScore(sapi) > voiceScore(eddy));
  assert.ok(voiceScore(jorgeHQ) > voiceScore(jorge));
  assert.ok(voiceScore(female) > voiceScore(sapi), 'una voz natural femenina gana a una robótica masculina');
  assert.ok(voiceScore(natural) > voiceScore(female), 'a igual calidad, masculina');
});

test('setLine anuncia la serie de forma natural', () => {
  const first = setLine({ name: 'Flexiones', set: 0, sets: 3, target: 10, unit: 'reps', prev: 8 }, () => 0);
  assert.match(first, /^Flexiones\./);
  assert.match(first, /tres series/i);
  assert.match(first, /10 repeticiones/);
  assert.match(first, /8/);
  const mid = setLine({ name: 'Flexiones', set: 1, sets: 3, target: 10, unit: 'reps' }, () => 0);
  assert.match(mid, /segunda/i);
  const last = setLine({ name: 'Plancha', set: 2, sets: 3, target: 30, unit: 'time', side: true }, () => 0);
  assert.match(last, /última/i);
  assert.match(last, /30 segundos por lado/);
  assert.equal(ordinal(0), 'primera');
  assert.equal(ordinal(4), 'quinta');
});

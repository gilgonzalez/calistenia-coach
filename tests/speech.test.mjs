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

test('revisión: decimales y abreviaturas no parten la frase', () => {
  const t = naturalize('Toma 1.6 g/kg de proteína, p. ej. con huevos. Apunta a 1,6-2 g/kg al día.');
  assert.ok(t.includes('1,6 gramos por kilo'), t);
  assert.ok(t.includes('de 1,6 a 2 gramos por kilo'), t);
  const parts = splitSpeech('Toma 1.6 gramos, p. ej. huevos, etc. y listo. Segunda frase bastante más larga para no unirla con la anterior.');
  assert.equal(parts.length, 2, JSON.stringify(parts));
});

test('revisión: una voz femenina nunca cuenta como masculina', async () => {
  const { isMale } = await import('../js/speech.js');
  assert.equal(isMale({ name: 'Google español', voiceURI: 'Google español female' }), false);
  assert.equal(isMale({ name: 'Voz', voiceURI: 'es-es-male-1' }), true);
});

test('revisión: más de 10 series se anuncian con número', () => {
  for (let i = 0; i < 20; i++) {
    const l = setLine({ name: 'X', set: 10, sets: 12, target: 5, unit: 'reps' }, () => i / 20);
    assert.ok(!/número/i.test(l), l);
  }
});

test('entrenadora: a igual calidad se prefiere voz femenina', () => {
  const v = (name) => ({ name, lang: 'es-ES', voiceURI: name });
  const alvaro = v('Microsoft Alvaro Online (Natural) - Spanish (Spain)');
  const elvira = v('Microsoft Elvira Online (Natural) - Spanish (Spain)');
  assert.ok(voiceScore(alvaro) > voiceScore(elvira));
  assert.ok(voiceScore(elvira, true) > voiceScore(alvaro, true));
});

test('cada mascota elige la voz de su acento y género, sin sacrificar naturalidad', async () => {
  const { bestVoice } = await import('../js/speech.js');
  const v = (name, lang) => ({ name, lang, voiceURI: name });
  const vs = [
    v('Microsoft Alvaro Online (Natural) - Spanish (Spain)', 'es-ES'),
    v('Microsoft Elvira Online (Natural) - Spanish (Spain)', 'es-ES'),
    v('Microsoft Jorge Online (Natural) - Spanish (Mexico)', 'es-MX'),
    v('Microsoft Dalia Online (Natural) - Spanish (Mexico)', 'es-MX'),
    v('Microsoft Tomas Online (Natural) - Spanish (Argentina)', 'es-AR'),
    v('Eddy (español (México))', 'es-MX'),
  ];
  assert.equal(bestVoice(vs, { female: false, langs: ['es-MX'] }).name, vs[2].name);
  assert.equal(bestVoice(vs, { female: true, langs: ['es-MX'] }).name, vs[3].name);
  assert.equal(bestVoice(vs, { female: false, langs: ['es-AR'] }).name, vs[4].name);
  assert.equal(bestVoice(vs, { female: true, langs: ['es-ES'] }).name, vs[1].name);
  // sin voz natural del acento pedido, mejor una natural de otro acento que una robótica
  assert.equal(bestVoice([vs[0], vs[5]], { female: false, langs: ['es-MX'] }).name, vs[0].name);
  assert.equal(bestVoice([], { langs: ['es-ES'] }), null);
});

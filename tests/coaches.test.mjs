import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COACHES, COACH_IDS, coachName, coachHi, coachOf } from '../js/coaches.js';
import { LOOKS, mascot } from '../js/mascot.js';
import * as CH from '../js/chat.js';
import { defaultState } from '../js/store.js';

const state = coach => {
  const st = defaultState();
  st.profile = { name: 'Ana', tone: 'duro', trainingDays: [1, 3, 5], equip: {}, goal: 'general' };
  if (coach) st.settings.coach = coach;
  return st;
};

test('hay 9 entrenadores, cada uno con su dibujo y sus textos', () => {
  assert.equal(COACH_IDS.length, 9);
  for (const id of COACH_IDS) {
    const c = COACHES[id];
    assert.ok(LOOKS[id], `dibujo de ${id}`);
    for (const k of ['name', 'animal', 'emoji', 'tagline', 'persona', 'intro', 'push']) assert.ok(c[k], `${id}.${k}`);
    assert.ok(c.hi.length >= 2 && c.thanks.length >= 2, id);
    assert.match(mascot('happy', { coach: id }), new RegExp(`coach-${id}`));
  }
});

test('sin elegir, entrena Bruno; con uno desconocido, también', () => {
  assert.equal(coachName(state()), 'Bruno');
  assert.equal(coachName(state('dragon')), 'Bruno');
  assert.equal(coachName(state('kira')), 'Kira');
});

test('el chat habla con el nombre y el carácter del entrenador elegido', () => {
  const st = state('octavio');
  assert.match(coachHi(st, () => 0), /Ana/);
  assert.match(CH.ruleReply(st, '¿quién eres?').text, /Octavio/);
  assert.ok(COACHES.octavio.thanks.includes(CH.ruleReply(st, 'gracias').text));
  assert.ok(CH.ruleReply(st, 'no tengo ganas').text.includes(coachOf(st).push));
});

test('cada mascota tiene su voz: género, acento, tono y velocidad', () => {
  for (const id of COACH_IDS) {
    const vc = COACHES[id].voice;
    assert.ok(vc && vc.langs.length && vc.pitch >= 0.75 && vc.pitch <= 1.25 && vc.rate >= 0.8 && vc.rate <= 1.2, id);
    assert.equal(vc.female, !!COACHES[id].female, id);
  }
  const sig = id => JSON.stringify(COACHES[id].voice);
  assert.equal(new Set(COACH_IDS.map(sig)).size, COACH_IDS.length, 'no hay dos voces iguales');
});

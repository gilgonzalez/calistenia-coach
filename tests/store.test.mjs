import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseImport, defaultState } from '../js/store.js';

test('importar una copia antigua reinicia la voz robótica', () => {
  const old = { ...defaultState(), settings: { voice: true, voicePitch: 0.4, voiceRate: 0.9, voiceName: 'Eddy' } };
  const s = parseImport(JSON.stringify(old));
  assert.equal(s.settings.voicePitch, undefined);
  assert.equal(s.settings.voiceName, undefined);
  assert.equal(s.settings.voiceV, 3);
  // v2 tenía voz y tono elegidos a mano: en v3 los pone la mascota y se conserva la velocidad
  const v2 = parseImport(JSON.stringify({ ...defaultState(), settings: { voiceV: 2, voicePitch: 0.9, voiceName: 'X', voiceSpeed: 1.2 } }));
  assert.equal(v2.settings.voicePitch, undefined);
  assert.equal(v2.settings.voiceName, undefined);
  assert.equal(v2.settings.voiceSpeed, 1.2);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseImport, defaultState } from '../js/store.js';

test('importar una copia antigua reinicia la voz robótica', () => {
  const old = { ...defaultState(), settings: { voice: true, voicePitch: 0.4, voiceRate: 0.9, voiceName: 'Eddy' } };
  const s = parseImport(JSON.stringify(old));
  assert.equal(s.settings.voicePitch, undefined);
  assert.equal(s.settings.voiceName, undefined);
  assert.equal(s.settings.voiceV, 2);
  const nuevo = parseImport(JSON.stringify({ ...defaultState(), settings: { voiceV: 2, voicePitch: 0.9 } }));
  assert.equal(nuevo.settings.voicePitch, 0.9);
});

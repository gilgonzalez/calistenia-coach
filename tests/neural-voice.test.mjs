import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COACHES, COACH_IDS } from '../js/coaches.js';
import { MODELS, mb } from '../js/neural-voice.js';

// Locutores de mujer por modelo (medido: sharvard 1 ≈ 208 Hz, claude ≈ 202 Hz; el resto 119–144 Hz)
const FEMALE = { davefx: [], sharvard: [1], claude: [0], ald: [] };

test('cada entrenador tiene una voz natural de su mismo género', () => {
  for (const id of COACH_IDS) {
    const c = COACHES[id];
    const n = c.voice.neural;
    assert.ok(n && MODELS[n.model], `${id} sin voz natural`);
    assert.equal(FEMALE[n.model].includes(n.sid), !!c.female, `${id}: género de la voz`);
    assert.ok(n.pitch >= 0.88 && n.pitch <= 1.12, `${id}: tono fuera de rango natural`);
    assert.ok(n.speed >= 0.85 && n.speed <= 1.15, `${id}: ritmo fuera de rango`);
  }
});

test('los modelos apuntan a voces Piper en español con su licencia', () => {
  for (const m of Object.values(MODELS)) {
    assert.match(m.path, /^es\/es_[A-Z]{2}\/\w+\/(medium|high)\/es_[A-Z]{2}-\w+-(medium|high)$/);
    assert.ok(m.license && m.credit);
    assert.ok(mb(m.id) > 20 && mb(m.id) < 150);
  }
});

test('los entrenadores no suenan todos igual', () => {
  const combos = new Set(COACH_IDS.map(id => JSON.stringify(COACHES[id].voice.neural)));
  assert.equal(combos.size, COACH_IDS.length);
});

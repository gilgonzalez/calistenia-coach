import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as CH from '../js/chat.js';

test('si la IA falla al responder queda marcada como caída y no se vuelve a usar', async () => {
  CH.llmFailed(new Error('Device was lost'));
  assert.equal(CH.llmInfo().err.includes('Device was lost'), true);
  assert.equal(CH.llmInfo().engine, null);
  await assert.rejects(() => CH.llmReply({ profile: { name: 'x' } }, []), /no está cargada/);
});

test('operación o reposo médico: Bruno no juzga y manda el médico', async () => {
  const { defaultState } = await import('../js/store.js');
  const st = defaultState();
  st.profile = { name: 'Ana', tone: 'duro', trainingDays: [1, 3, 5], equip: {}, goal: 'general' };
  for (const q of ['Acabo de operarme y tengo que guardar reposo, por eso no estoy haciendo ejercicio, no me juzgues', 'estoy de baja médica', 'me han operado de la rodilla']) {
    const r = CH.ruleReply(st, q);
    assert.ok(r, q);
    assert.match(r.text, /médic|cirujan/i, q);
    assert.doesNotMatch(r.text, /excusa|ni un día|sofá/i, q);
  }
});

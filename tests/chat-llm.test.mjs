import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as CH from '../js/chat.js';

test('si la IA falla al responder queda marcada como caída y no se vuelve a usar', async () => {
  CH.llmFailed(new Error('Device was lost'));
  assert.equal(CH.llmInfo().err.includes('Device was lost'), true);
  assert.equal(CH.llmInfo().engine, null);
  await assert.rejects(() => CH.llmReply({ profile: { name: 'x' } }, []), /no está cargada/);
});

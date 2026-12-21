import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as BR from '../js/brain.js';
import * as J from '../js/journal.js';
import * as C from '../js/coach.js';
import { defaultState } from '../js/store.js';

const state = () => { const st = defaultState(); st.profile = { name: 'Ana', tone: 'duro', trainingDays: [1], equip: { bar: true }, goal: 'general', createdAt: new Date().toISOString() }; return st; };
const run = (st, name, input) => { assert.ok(BR.valid(name, input)); return BR.runTool(st, name, input); };

test('el coach apunta, corrige y borra; el cambio se confirma en el chat', () => {
  const st = state();
  const r = run(st, 'write_journal', { text: 'He dormido fatal', kind: 'sleep', reply: 'Hoy, suave.' });
  assert.deepEqual([r.changed, r.did], [true, 'Apuntado en tu diario, hoy']);
  const n = J.pageOf(st, C.dayKey()).notes[0];
  assert.deepEqual([n.via, n.reply], ['coach', 'Hoy, suave.']);
  assert.match(BR.runTool(st, 'get_app_data', { sections: ['journal'] }).out, /He dormido fatal/);
  assert.match(BR.situation(st), new RegExp(`\\[${n.id}\\]`));
  assert.equal(run(st, 'edit_journal', { id: n.id, text: 'He dormido regular' }).changed, true);
  assert.equal(run(st, 'delete_journal', { id: n.id }).changed, true);
  assert.equal(J.pageOf(st, C.dayKey()).notes.length, 0);
});

test('entradas no válidas y días futuros se rechazan', () => {
  const st = state(), t = new Date(); t.setDate(t.getDate() + 1);
  assert.equal(BR.valid('write_journal', { text: '', kind: 'sleep' }), false);
  assert.equal(BR.valid('write_journal', { text: 'Hola', kind: 'x' }), false);
  assert.equal(BR.valid('edit_journal', { id: 'a' }), false);
  assert.ok(run(st, 'write_journal', { text: 'Hola', kind: 'other', day: C.dayKey(t) }).error);
  assert.ok(run(st, 'edit_journal', { id: 'no', text: 'x' }).error);
});

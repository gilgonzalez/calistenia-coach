import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../js/guided.js';
import * as BR from '../js/brain.js';
import * as C from '../js/coach.js';
import * as R from '../js/routines.js';
import { defaultState } from '../js/store.js';

const ck = { energy: 3, sleep: 3, motivation: 3, soreness: {}, pain: [], time: 40 };
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
const state = () => {
  const st = defaultState();
  st.profile = { name: 'Ana', tone: 'duro', trainingDays: [0, 1, 2, 3, 4, 5, 6], equip: { bar: true, dips: false }, goal: 'general', createdAt: day(-40).toISOString() };
  return st;
};
const run = (st, name, input) => { assert.ok(BR.valid(name, input)); return BR.runTool(st, name, input); };
const names = l => l.map(x => x.name);
const list = [{ exercise: 'push3', sets: 3, target: 10 }, { exercise: 'core0', sets: 2, target: 20 }];
const warm = [{ exercise: 'w_rope' }, { exercise: 'w_cat', reps: 12 }, { exercise: 'Baile libre', secs: 90, how_to: 'Muévete como quieras.' }];

test('dos entrenos seguidos no repiten calentamiento ni estiramientos', () => {
  const tracks = new Set(['push', 'pull', 'legs', 'dips', 'handstand', 'core']);
  for (let t = 0; t < 30; t++) for (const auto of [G.autoWarmup, G.autoCooldown]) {
    const next = names(auto(tracks, t + 1));
    assert.deepEqual(names(auto(tracks, t)).filter(x => next.includes(x)), []);
  }
});

test('con molestias evita lo que carga esa zona, en cualquier turno', () => {
  for (let t = 0; t < 12; t++) for (const z of ['wrist', 'knee', 'shoulder', 'lower_back', 'elbow']) {
    const l = [...G.autoWarmup(new Set(['push', 'pull', 'legs', 'handstand']), t, [z]), ...G.autoCooldown(new Set(['push', 'pull', 'legs']), t, [z])];
    assert.ok(l.every(x => x.name && (x.secs || x.reps) && !x.joints?.includes(z)));
  }
});

test('los ids no se repiten y todos tienen dosis y explicación', () => {
  const l = G.items();
  assert.equal(new Set(names(l)).size, l.length);
  assert.ok(l.every(x => x.id && x.desc && !!x.secs !== !!x.reps));
});

test('el coach cambia el calentamiento de hoy, con y sin sesión preparada', () => {
  const st = state();
  const r = run(st, 'set_warmup_or_stretches', { part: 'warmup', items: warm });
  assert.equal(r.card.items.length, 3);
  const want = ['Comba imaginaria', 'Gato-camello (cat-cow)', 'Baile libre'];
  const s = C.buildSession(st, ck);
  assert.deepEqual(names(s.warmup), want);
  assert.equal(s.warmup[1].reps, 12);
  st.active = { session: s, started: false, step: 0, phase: 'warmup' };
  const main = JSON.stringify(s.blocks);
  run(st, 'set_warmup_or_stretches', { part: 'cooldown', items: [{ exercise: 's_fig4' }] });
  assert.deepEqual(names(st.active.session.cooldown), ['Figura 4 tumbado (glúteo)']);
  assert.equal(JSON.stringify(st.active.session.blocks), main);
  assert.match(R.sessionText(st), /Calentamiento.*w_rope/);
  run(st, 'set_warmup_or_stretches', { part: 'warmup' });
  assert.notDeepEqual(names(st.active.session.warmup), want);
});

test('en pleno entreno: estiramientos siempre, calentamiento solo si no ha acabado', () => {
  const st = state();
  st.active = { session: C.buildSession(st, ck), started: true, step: 0, phase: 'warmup', routine: { idx: 2 } };
  assert.ok(run(st, 'set_warmup_or_stretches', { part: 'warmup', items: warm }).changed);
  assert.equal(st.active.routine, undefined);
  st.active.phase = 'work';
  assert.ok(run(st, 'set_warmup_or_stretches', { part: 'warmup', items: warm }).error);
  assert.ok(run(st, 'set_warmup_or_stretches', { part: 'cooldown', items: [{ exercise: 's_twist' }] }).changed);
  const before = JSON.stringify(st.active.session.warmup);
  assert.ok(run(st, 'set_warmup_or_stretches', { part: 'warmup', always: true }).changed);
  assert.equal(JSON.stringify(st.active.session.warmup), before);
});

test('para siempre, para un día de la semana o para una fecha: manda lo más concreto', () => {
  const st = state();
  const put = (id, w) => run(st, 'set_warmup_or_stretches', { part: 'cooldown', items: [{ exercise: id }], ...w });
  const got = n => R.partFor(st, 'cooldown', day(n))?.[0].id;
  put('s_child', { always: true }); put('s_twist', { weekday: day(1).getDay() }); put('s_ham', { date: C.dayKey(day(2)) });
  assert.deepEqual([got(0), got(1), got(2), got(8)], ['s_child', 's_twist', 's_ham', 's_twist']);
  assert.ok(run(st, 'set_warmup_or_stretches', { part: 'cooldown', always: true, weekday: 1 }).error);
  run(st, 'clear_routine', { date: C.dayKey(day(2)) });
  assert.equal(got(2), 's_child');
});

test('una rutina puede llevar su propio calentamiento y estiramientos', () => {
  const st = state();
  const r = run(st, 'set_routine', { date: C.dayKey(), title: 'Hoy', exercises: list, warmup: warm, cooldown: [{ exercise: 's_sphinx' }] });
  assert.equal(r.card.items.length, 6);
  let s = C.buildSession(st, ck);
  assert.equal(s.warmup[0].name, 'Comba imaginaria');
  assert.deepEqual(names(s.cooldown), ['Esfinge']);
  run(st, 'set_warmup_or_stretches', { part: 'cooldown', items: [{ exercise: 's_twist' }] });
  s = C.buildSession(st, ck);
  assert.deepEqual(names(s.cooldown), ['Torsión tumbado']);
  assert.equal(s.blocks.length, 2);
});

test('rechaza listas mal formadas', () => {
  const v = items => BR.valid('set_warmup_or_stretches', { part: 'warmup', items });
  assert.equal(v([]), false);
  assert.equal(v([{ exercise: 'w_cat', secs: 10, reps: 5 }]), false);
  assert.equal(v([{ exercise: 'w_cat', secs: 9999 }]), false);
  assert.equal(BR.valid('set_warmup_or_stretches', { part: 'blocks', items: warm }), false);
});

test('la sesión automática añade un ejercicio distinto cada vez, sin contar para el nivel', () => {
  const extra = n => {
    const st = state();
    for (let i = n; i > 0; i--) st.workouts.push({ id: `w${i}`, kind: 'training', date: day(-1).toISOString(), blocks: [], duration: 30 });
    return C.buildSession(st, ck).blocks.find(b => b.tag === 'Para variar');
  };
  assert.notEqual(extra(1).name, extra(2).name);
  assert.equal(extra(1).counts, false);
});

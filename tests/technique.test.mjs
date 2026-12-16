import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as TQ from '../js/technique.js';
import * as BR from '../js/brain.js';
import { defaultState } from '../js/store.js';

const res = {
  score: 69, repCount: 2, hold: null, view: 'side', notes: ['Visibilidad baja'],
  reps: [{ i: 1, t0: 0.5, t1: 2.5, bottomT: 1.5, flags: [] }, { i: 2, t0: 3, t1: 5, bottomT: 4, flags: ['cadera'] }],
  issues: [{ level: 'bad', title: 'Cadera hundida', detail: 'Cae en 1 repetición.', fix: 'Aprieta glúteos.', reps: [2] }, { level: 'good', title: 'Buen rango', detail: 'Completo.', fix: 'Sigue.', reps: [] }],
  chart: { label: 'Ángulo del codo', unit: '°', ref: 95, series: [{ t: 0, v: 170.2 }, { t: 0.5, v: null }, { t: 1, v: 88.5 }] },
};

test('un informe guardado se recupera idéntico', () => {
  const a = TQ.makeAnalysis({ id: 'a1', exId: 'push3', name: 'Flexiones completas', res });
  assert.deepEqual(TQ.expand(JSON.parse(JSON.stringify(a))), res);
  assert.equal(a.issues.length, 1, 'el resumen solo lleva fallos');
});

test('los análisis antiguos también se abren', () => {
  const x = TQ.expand({ id: 'v', name: 'Plancha', score: 91, reps: 0, hold: { duration: 20, goodSecs: 18, goodPct: 90 }, date: '2026-12-01T10:00:00Z', issues: [{ level: 'warn', title: 'T', fix: 'F' }] });
  assert.ok(x.legacy);
  assert.deepEqual(x.issues[0].reps, []);
});

test('el entrenador lee el informe completo', () => {
  const st = defaultState();
  TQ.addAnalysis(st, TQ.makeAnalysis({ id: 'a1', exId: 'push3', name: 'Flexiones completas', res }));
  const { out } = BR.runTool(st, 'get_technique_report', { id: 'a1' });
  for (const re of [/69\/100/, /Cadera hundida/, /Aprieta glúteos/, /repeticiones 2/, /88\.5/]) assert.match(out, re);
  assert.ok(BR.runTool(st, 'get_technique_report', { id: 'zz' }).error);
});

test('solo los informes más antiguos pierden la gráfica', () => {
  const st = defaultState();
  for (let i = 0; i <= TQ.MAX_CHARTS; i++) TQ.addAnalysis(st, TQ.makeAnalysis({ id: `a${i}`, exId: 'push3', name: 'x', res }));
  assert.equal(st.analyses[0].report.chart, null);
  assert.equal(st.analyses[0].report.issues.length, 2);
  assert.ok(st.analyses[1].report.chart);
});

test('compara con el análisis anterior del mismo ejercicio', () => {
  const an = (id, exId, score, ...t) => ({ id, exId, score, date: '2026-12-01T10:00:00Z', issues: t.map(title => ({ title })) });
  const st = { analyses: [an('1', 'push3', 60, 'A', 'B'), an('x', 'core0', 99), an('2', 'push3', 75, 'B', 'C')] };
  assert.equal(TQ.compare(st, st.analyses[0]), null);
  const c = TQ.compare(st, st.analyses[2]);
  assert.deepEqual([c.delta, c.best, c.fixed, c.still, c.fresh], [15, true, ['A'], ['B'], ['C']]);
});

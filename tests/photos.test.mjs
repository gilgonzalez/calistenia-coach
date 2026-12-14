import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PH from '../js/photos.js';
import { coachMessage } from '../js/coach.js';
import { defaultState } from '../js/store.js';

const DAY = 864e5;
const NOW = Date.parse('2026-12-14T10:00:00Z');
const ago = d => new Date(NOW - d * DAY).toISOString();
const state = () => {
  const st = defaultState();
  st.profile = { name: 'Ana', tone: 'duro', trainingDays: [1, 3, 5], equip: {}, goal: 'general', createdAt: ago(0) };
  return st;
};
const session = (id, d, poses, weight = null) => ({ id, date: ago(d), mode: 'full', shots: poses.map(pose => ({ pose, key: `${id}-${pose}` })), weight });

test('las fotos de inicio se piden tras el primer entreno o a los 2 días', () => {
  const st = state();
  assert.equal(PH.photoDue(st, NOW).due, false);
  st.workouts.push({ id: 'w', kind: 'training', date: ago(0) });
  const d = PH.photoDue(st, NOW);
  assert.equal(d.due, true);
  assert.equal(d.first, true);
  const st2 = state();
  st2.profile.createdAt = ago(2);
  assert.equal(PH.photoDue(st2, NOW).due, true);
});

test('después se piden cada 4 semanas, o la frecuencia elegida', () => {
  const st = state();
  st.photos = [session('a', 27, ['front'])];
  let d = PH.photoDue(st, NOW);
  assert.equal(d.due, false);
  assert.equal(d.days, 1);
  st.photos = [session('a', 28, ['front'])];
  assert.equal(PH.photoDue(st, NOW).due, true);
  st.settings.photoEvery = 56;
  d = PH.photoDue(st, NOW);
  assert.equal(d.due, false);
  assert.equal(d.days, 28);
});

test('«recuérdamelo en 3 días» aplaza el aviso hasta esa fecha', () => {
  const st = state();
  st.photos = [session('a', 40, ['front'])];
  st.settings.photoSnooze = new Date(NOW + 3 * DAY).toISOString();
  assert.equal(PH.photoDue(st, NOW).due, false);
  assert.equal(PH.photoDue(st, NOW + 3 * DAY + 1).due, true);
});

test('el coach lo sugiere en su mensaje cuando toca', () => {
  // coachMessage usa la fecha real: las sesiones se fechan respecto a hoy
  const real = d => ({ ...session('a', 0, ['front']), date: new Date(Date.now() - d * DAY).toISOString() });
  const st = state();
  st.photos = [real(30)];
  const m = coachMessage(st);
  assert.ok(m.extra.some(e => e.includes('desde tus últimas fotos')), m.extra.join(' | '));
  st.photos = [real(2)];
  assert.ok(!coachMessage(st).extra.some(e => e.includes('fotos')));
});

test('comparación: primera y última sesión que tengan la pose', () => {
  const st = state();
  st.photos = [session('a', 90, ['front', 'side', 'back']), session('b', 60, ['arms']), session('c', 30, ['front', 'side', 'back']), session('d', 1, ['arms', 'abs'])];
  assert.deepEqual(PH.comparablePair(st, 'front').map(s => s.id), ['a', 'c']);
  assert.deepEqual(PH.comparablePair(st, 'arms').map(s => s.id), ['b', 'd']);
  assert.equal(PH.comparablePair(st, 'abs'), null);
  assert.deepEqual(PH.comparablePoses(st), ['front', 'side', 'back', 'arms']);
  assert.equal(PH.lastShot(st, 'front').key, 'c-front');
  assert.equal(PH.lastShot(st, 'legs'), null);
});

test('el peso se anota si hay un registro cercano (±3 días)', () => {
  const st = state();
  st.body = [{ date: ago(10), weight: 80 }, { date: ago(2), weight: 78.5 }];
  assert.equal(PH.weightNear(st, new Date(NOW).toISOString()), 78.5);
  st.body = [{ date: ago(10), weight: 80 }];
  assert.equal(PH.weightNear(st, new Date(NOW).toISOString()), null);
});

test('cada pose tiene indicaciones y una silueta que encaja en el visor 3:4', () => {
  for (const [id, p] of Object.entries(PH.POSES)) {
    assert.ok(p.steps.length >= 2, id);
    assert.ok(PH.SILHOUETTES[p.sil], id);
    const svg = PH.silhouetteSVG(id);
    assert.match(svg, /^<svg/);
    const [, , w, h] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    assert.ok(Math.abs(w / h - 3 / 4) < 0.01, `${id}: ${w}/${h}`);
  }
  assert.deepEqual(PH.FULL_POSES, ['front', 'side', 'back']);
  assert.ok(PH.PART_POSES.length >= 4);
  assert.equal(PH.silhouetteSVG('nope'), '');
});

test('el recorte de la silueta se amplía sin cortar la zona pedida', () => {
  const [x, y, w, h] = PH.fitCrop([40, 195, 120, 205], 3 / 4);
  assert.ok(x <= 40 && y <= 195 && x + w >= 160 && y + h >= 400);
});

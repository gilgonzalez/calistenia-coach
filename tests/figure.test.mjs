import { test } from 'node:test';
import assert from 'node:assert/strict';
import { figureSVG, poseAt, PROPS } from '../js/figure.js';

const stand = { x: 100, y: 90, t: -90, ua: [90, 90], fa: [90, 90], th: [90, 90], sh: [90, 90] };
const squat = { x: 90, y: 112, t: -60, ua: [0, 0], fa: [0, 0], th: [10, 10], sh: [110, 110] };

test('figureSVG devuelve un svg sin NaN', () => {
  const s = figureSVG({ a: stand });
  assert.ok(s.startsWith('<svg'));
  assert.ok(!s.includes('NaN'));
  assert.ok(!s.includes('undefined'));
});

test('dibuja cada prop pedido', () => {
  for (const k of Object.keys(PROPS)) {
    const s = figureSVG({ a: stand, props: [k] });
    assert.ok(s.includes(`fp-${k}`), k);
  }
  const s = figureSVG({ a: stand, props: [{ k: 'bar', x: 120, y: 30 }] });
  assert.ok(s.includes('fp-bar'));
  assert.ok(!s.includes('NaN'));
});

test('animación solo con pose b y animate', () => {
  assert.ok(figureSVG({ a: stand, b: squat }, { animate: true }).includes('data-pose-b'));
  assert.ok(!figureSVG({ a: stand, b: squat }).includes('data-pose-b'));
  assert.ok(!figureSVG({ a: stand }, { animate: true }).includes('data-pose-b'));
});

test('poseAt interpola por el camino corto', () => {
  const p = poseAt({ ...stand, t: 170 }, { ...stand, t: -170 }, 0.5);
  assert.equal(Math.round(Math.abs(p.t)), 180);
  assert.equal(poseAt(stand, squat, 0).x, 100);
  assert.equal(poseAt(stand, squat, 1).y, 112);
});

test('ik coloca manos y pies donde se piden (si llegan)', async () => {
  const { ik, joints } = await import('../js/figure.js');
  const p = ik({ hip: [100, 82], t: -90, hands: [[120, 60], [118, 62]], feet: [[104, 137], [96, 137]] });
  const J = joints(p);
  assert.ok(Math.hypot(J.hand[0][0] - 120, J.hand[0][1] - 60) < 0.5);
  assert.ok(Math.hypot(J.ankle[1][0] - 96, J.ankle[1][1] - 137) < 0.5);
  const far = ik({ hip: [100, 82], t: -90, hands: [[100, 300], [100, 300]], feet: [[100, 300], [100, 300]] });
  assert.ok(!JSON.stringify(far).includes('null'));
});

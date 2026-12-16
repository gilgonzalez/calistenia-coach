import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXINFO } from '../js/exinfo.js';
import { figureSVG, joints, poseAt } from '../js/figure.js';
import * as CL from '../js/challenges.js';

const pairs = p => (p.seq ? p.seq.map((a, i) => [a, p.seq[(i + 1) % p.seq.length]]) : p.b ? [[p.a, p.b]] : []);

test('todas las figuras se dibujan sin valores rotos, en cualquier punto del movimiento', () => {
  for (const [id, { pose }] of Object.entries(EXINFO)) {
    assert.doesNotMatch(figureSVG(pose, { animate: true }), /NaN|undefined|null/, id);
    for (const [a, b] of pairs(pose)) for (const k of [0, 0.3, 0.7, 1]) assert.doesNotMatch(figureSVG({ ...pose, a: poseAt(a, b, k) }), /NaN|undefined/, id);
  }
});

test('nadie atraviesa el suelo al moverse', () => {
  for (const [id, { pose }] of Object.entries(EXINFO)) {
    if (pose.a.back || !pose.props.includes('floor')) continue;
    for (const [a, b] of pairs(pose)) for (let k = 0; k <= 1; k += 0.1) {
      const J = joints(poseAt(a, b, k));
      for (const [x, y] of [J.head, J.sho, J.hip, ...J.elbow, ...J.hand, ...J.knee, ...J.ankle, ...J.toe]) assert.ok(y < 142, `${id} en ${k.toFixed(1)}: ${x.toFixed()},${y.toFixed(1)}`);
    }
  }
});

test('cada reto sugerido tiene su figura', () => {
  for (const [name] of CL.IDEAS) assert.ok(EXINFO[CL.figId({ name })]?.pose, name);
});

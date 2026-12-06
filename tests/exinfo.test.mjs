import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../js/data.js';
import { EXINFO, exInfo } from '../js/exinfo.js';
import { figureSVG } from '../js/figure.js';

const ids = Object.values(TRACKS).flatMap(t => t.levels.flatMap(l => (l.alt ? [l, l.alt] : [l])));

test('cada ejercicio de las escaleras tiene ficha completa', () => {
  for (const ex of ids) {
    const f = EXINFO[ex.id];
    assert.ok(f, `falta ${ex.id}`);
    assert.ok(f.aim?.length > 10, `${ex.id} aim`);
    assert.ok(f.steps?.length >= 3 && f.steps.length <= 4, `${ex.id} steps`);
    assert.ok(f.fix?.length > 10, `${ex.id} fix`);
    assert.ok(f.variant?.length > 10, `${ex.id} variant`);
    assert.ok(f.pose?.a, `${ex.id} pose`);
    const svg = figureSVG(f.pose, { animate: true });
    assert.ok(!svg.includes('NaN') && !svg.includes('undefined'), `${ex.id} svg`);
  }
});

test('exInfo mezcla los datos del ejercicio', () => {
  const i = exInfo('push3');
  assert.equal(i.name, 'Flexiones completas');
  assert.equal(i.track, 'push');
  assert.equal(i.index, 3);
  assert.ok(i.cues.length && i.mistakes.length && i.steps.length);
  const alt = exInfo('pull0b');
  assert.equal(alt.track, 'pull');
  assert.equal(alt.index, 0);
  assert.equal(alt.isAlt, true);
  assert.equal(exInfo('nope'), null);
});

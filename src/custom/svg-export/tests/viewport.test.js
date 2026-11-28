// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { viewportMatrix } from '../viewport.js';
const box = { x: -2, y: 3, width: 10, height: 20 };
test('root without viewBox keeps viewport pixel coordinates', () => {
  assert.deepEqual(viewportMatrix(1, 1, null), [1, 0, 0, 1, 0, 0]);
});
test('matching viewBox and viewport preserve the original scale', () => {
  assert.deepEqual(viewportMatrix(100, 200, box), [10, 0, 0, 10, 20, -30]);
});
test('preserveAspectRatio none keeps independent x/y scales', () => {
  assert.deepEqual(viewportMatrix(200, 200, box, 1), [20, 0, 0, 10, 40, -30]);
});
test('centered meet preserves letterboxing', () => {
  assert.deepEqual(viewportMatrix(200, 200, box, 6), [10, 0, 0, 10, 70, -30]);
});
test('bottom-right slice keeps original alignment', () => {
  assert.deepEqual(viewportMatrix(200, 200, box, 10, 2), [20, 0, 0, 20, 40, -260]);
});
test('invalid viewport cannot silently produce broken SVG', () => {
  assert.throws(() => viewportMatrix(0, 200, box), /Invalid/);
});

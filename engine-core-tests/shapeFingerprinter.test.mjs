import test from 'node:test';
import assert from 'node:assert/strict';
import { computeShape, fingerprint } from '../api/engine/shapeFingerprinter.js';

test('computeShape ignores key order', () => {
  const a = computeShape({ id: 1, name: 'x' });
  const b = computeShape({ name: 'x', id: 1 });
  assert.equal(a, b);
});

test('computeShape ignores primitive values, only records type', () => {
  const a = computeShape({ id: 1, name: 'alice' });
  const b = computeShape({ id: 999, name: 'bob' });
  assert.equal(a, b);
});

test('computeShape distinguishes integer vs string vs boolean', () => {
  assert.equal(computeShape(1), 'integer');
  assert.equal(computeShape(1.5), 'number');
  assert.equal(computeShape('x'), 'string');
  assert.equal(computeShape(true), 'boolean');
  assert.equal(computeShape(null), 'null');
});

test('computeShape distinguishes different object shapes', () => {
  const a = computeShape({ id: 1, name: 'x' });
  const b = computeShape({ id: 1, title: 'x' });
  assert.notEqual(a, b);
});

test('computeShape of empty array is stable', () => {
  assert.equal(computeShape([]), '[]');
});

test('computeShape of homogeneous array collapses to one variant', () => {
  const shape = computeShape([{ id: 1 }, { id: 2 }, { id: 3 }]);
  assert.equal(shape, '[{"id":integer}]');
});

test('computeShape of heterogeneous array reports multiple variants, sorted', () => {
  const shape = computeShape([1, 'x', true]);
  assert.equal(shape, '[boolean|integer|string]');
});

test('fingerprint returns a stable hash for identical shapes and differing hash for different shapes', () => {
  const f1 = fingerprint({ id: 1, name: 'a' });
  const f2 = fingerprint({ name: 'zzz', id: 42 });
  const f3 = fingerprint({ id: 1, title: 'a' });
  assert.equal(f1.hash, f2.hash);
  assert.notEqual(f1.hash, f3.hash);
});

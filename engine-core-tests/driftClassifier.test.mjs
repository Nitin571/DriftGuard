import test from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../api/engine/driftClassifier.js';

function sig(overrides) {
  return {
    category: 'DOCUMENTATION_GAP', type: 'UNDOCUMENTED_PATH', method: 'get', pathTemplate: '/x',
    statusCode: null, paramName: null, jsonPath: null, expected: 'documented operation', actual: 'GET /x',
    httpStatus: 200, observedAt: '2026-01-01T00:00:00.000Z', evidence: { observedPath: '/x' },
    ...overrides,
  };
}

test('classify: aggregates repeated occurrences into a single finding with a count (no double counting)', () => {
  const findings = classify([sig(), sig(), sig()]);
  assert.equal(findings.length, 1);
  assert.equal(findings[0].count, 3);
});

test('classify: distinct issues never merge into one finding', () => {
  const findings = classify([sig({ pathTemplate: '/a' }), sig({ pathTemplate: '/b' })]);
  assert.equal(findings.length, 2);
});

test('classify: UNDOCUMENTED_PATH requires at least one successful (< 400) occurrence', () => {
  const onlyFailures = classify([sig({ httpStatus: 404 }), sig({ httpStatus: 500 })]);
  assert.equal(onlyFailures.length, 0);

  const oneSuccess = classify([sig({ httpStatus: 404 }), sig({ httpStatus: 200 })]);
  assert.equal(oneSuccess.length, 1);
  assert.equal(oneSuccess[0].count, 2); // both occurrences still counted once confirmed real
});

test('classify: assigns expected severities per type', () => {
  const [missingReq] = classify([sig({ category: 'REQUEST_VIOLATION', type: 'MISSING_REQUIRED_FIELD', jsonPath: '$.name' })]);
  assert.equal(missingReq.severity, 'HIGH');

  const [extra] = classify([sig({ category: 'REQUEST_VIOLATION', type: 'UNEXPECTED_ADDITIONAL_PROPERTY', jsonPath: '$.extra' })]);
  assert.equal(extra.severity, 'LOW');

  const [notEval] = classify([sig({ category: 'NOT_EVALUATED', type: 'NOT_EVALUATED_SCHEMA', jsonPath: '$.author' })]);
  assert.equal(notEval.severity, 'INFO');
});

test('classify: caps stored evidence samples but keeps true count', () => {
  const many = Array.from({ length: 10 }, () => sig());
  const [finding] = classify(many, { maxEvidence: 3 });
  assert.equal(finding.count, 10);
  assert.equal(finding.evidence.length, 3);
});

test('classify: request vs response violations stay in separate categories even with the same jsonPath', () => {
  const findings = classify([
    sig({ category: 'REQUEST_VIOLATION', type: 'TYPE_MISMATCH', jsonPath: '$.age', expected: 'integer', pathTemplate: '/tasks' }),
    sig({ category: 'RESPONSE_VIOLATION', type: 'TYPE_MISMATCH', jsonPath: '$.age', expected: 'integer', pathTemplate: '/tasks' }),
  ]);
  assert.equal(findings.length, 2);
  const categories = findings.map((f) => f.category).sort();
  assert.deepEqual(categories, ['REQUEST_VIOLATION', 'RESPONSE_VIOLATION']);
});

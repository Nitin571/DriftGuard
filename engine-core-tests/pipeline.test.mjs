import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAnalysis } from '../api/engine/pipeline.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const specText = fs.readFileSync(path.join(__dirname, '../public/fixtures/openapi.yaml'), 'utf8');
const harText = fs.readFileSync(path.join(__dirname, '../public/fixtures/traffic.har'), 'utf8');

test('runAnalysis: end-to-end on the demo fixture produces the expected finding types', () => {
  const { summary, findings } = runAnalysis({ specText, specFilename: 'openapi.yaml', harText, harFilename: 'traffic.har' });

  assert.equal(summary.totalEntries, 13);
  assert.ok(summary.matchedEntries > 0);

  const types = new Set(findings.map((f) => f.type));
  assert.ok(types.has('UNDOCUMENTED_QUERY_PARAM'), 'expected an undocumented query param finding');
  assert.ok(types.has('UNDOCUMENTED_STATUS_CODE'), 'expected an undocumented status code finding');
  assert.ok(types.has('UNDOCUMENTED_PATH'), 'expected an undocumented path finding');
  assert.ok(types.has('MISSING_REQUIRED_FIELD'), 'expected a missing required field finding');
  assert.ok(types.has('TYPE_MISMATCH'), 'expected a type mismatch finding');
  assert.ok(types.has('UNEXPECTED_ADDITIONAL_PROPERTY'), 'expected an additional property finding');
  assert.ok(types.has('NULL_NOT_ALLOWED'), 'expected a null-not-allowed finding');
  assert.ok(types.has('NOT_EVALUATED_SCHEMA'), 'expected a not-evaluated finding (oneOf author field)');

  // The /tasks/99999/bogus path only ever 404s -> must NOT appear as UNDOCUMENTED_PATH.
  const undocPaths = findings.filter((f) => f.type === 'UNDOCUMENTED_PATH').map((f) => f.pathTemplate);
  assert.ok(!undocPaths.includes('/v1/tasks/99999/bogus'));
  assert.ok(undocPaths.includes('/v1/tasks/42/history'));

  // No finding should ever have a zero or negative count.
  for (const f of findings) assert.ok(f.count >= 1);
});

test('runAnalysis: redacts secrets in stored evidence', () => {
  const { findings } = runAnalysis({ specText, specFilename: 'openapi.yaml', harText, harFilename: 'traffic.har' });
  const withEvidence = findings.filter((f) => f.evidence && f.evidence.length > 0);
  const serialized = JSON.stringify(withEvidence);
  assert.ok(!serialized.includes('hunter2'), 'raw password must never appear in evidence');
  assert.ok(!serialized.includes('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0'), 'raw JWT must never appear in evidence');
});

test('runAnalysis: rejects a non-OpenAPI-3.0 document', () => {
  assert.throws(() => runAnalysis({ specText: 'openapi: 2.0\npaths: {}', specFilename: 'x.yaml', harText: '{"log":{"entries":[]}}', harFilename: 'x.har' }));
});

test('runAnalysis: rejects malformed HAR', () => {
  assert.throws(() => runAnalysis({ specText, specFilename: 'openapi.yaml', harText: '{"not":"a har"}', harFilename: 'x.har' }));
});

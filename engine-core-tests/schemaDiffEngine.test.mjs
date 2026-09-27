import test from 'node:test';
import assert from 'node:assert/strict';
import { diffBody } from '../api/engine/schemaDiffEngine.js';

test('diffBody: detects a missing required field', () => {
  const schema = { type: 'object', required: ['id', 'name'], properties: { id: { type: 'integer' }, name: { type: 'string' } } };
  const violations = diffBody(schema, { id: 1 }, {});
  assert.equal(violations.length, 1);
  assert.equal(violations[0].type, 'MISSING_REQUIRED_FIELD');
  assert.equal(violations[0].jsonPath, '$.name');
});

test('diffBody: detects a type mismatch and does not cascade further errors from that node', () => {
  const schema = { type: 'object', properties: { age: { type: 'integer' } } };
  const violations = diffBody(schema, { age: 'thirty' }, {});
  assert.equal(violations.length, 1);
  assert.equal(violations[0].type, 'TYPE_MISMATCH');
  assert.equal(violations[0].expected, 'integer');
  assert.equal(violations[0].actual, 'string');
});

test('diffBody: integer schema rejects non-integer numbers', () => {
  const schema = { type: 'object', properties: { count: { type: 'integer' } } };
  const violations = diffBody(schema, { count: 1.5 }, {});
  assert.equal(violations[0].type, 'TYPE_MISMATCH');
});

test('diffBody: additionalProperties false flags unexpected keys', () => {
  const schema = { type: 'object', additionalProperties: false, properties: { title: { type: 'string' } } };
  const violations = diffBody(schema, { title: 'x', extra: 'y' }, {});
  assert.equal(violations.length, 1);
  assert.equal(violations[0].type, 'UNEXPECTED_ADDITIONAL_PROPERTY');
  assert.equal(violations[0].jsonPath, '$.extra');
});

test('diffBody: additionalProperties true (default) allows unknown keys silently', () => {
  const schema = { type: 'object', properties: { title: { type: 'string' } } };
  const violations = diffBody(schema, { title: 'x', extra: 'y' }, {});
  assert.equal(violations.length, 0);
});

test('diffBody: nullable:true allows null, nullable:false (default) flags it', () => {
  const nullableSchema = { type: 'object', properties: { note: { type: 'string', nullable: true } } };
  assert.equal(diffBody(nullableSchema, { note: null }, {}).length, 0);

  const strictSchema = { type: 'object', properties: { note: { type: 'string' } } };
  const violations = diffBody(strictSchema, { note: null }, {});
  assert.equal(violations[0].type, 'NULL_NOT_ALLOWED');
});

test('diffBody: resolves local $ref through components', () => {
  const components = { Widget: { type: 'object', required: ['id'], properties: { id: { type: 'integer' } } } };
  const schema = { $ref: '#/components/schemas/Widget' };
  const violations = diffBody(schema, {}, components);
  assert.equal(violations[0].type, 'MISSING_REQUIRED_FIELD');
});

test('diffBody: blocks external $ref as NOT_EVALUATED_SCHEMA', () => {
  const schema = { $ref: 'https://example.com/other.json#/Widget' };
  const violations = diffBody(schema, { anything: true }, {});
  assert.equal(violations[0].type, 'NOT_EVALUATED_SCHEMA');
  assert.equal(violations[0].expected, 'external_ref_blocked');
});

test('diffBody: oneOf/anyOf are marked NOT_EVALUATED_SCHEMA, not silently passed or falsely failed', () => {
  const schema = { oneOf: [{ type: 'string' }, { type: 'object' }] };
  const violations = diffBody(schema, 'either works', {});
  assert.equal(violations[0].type, 'NOT_EVALUATED_SCHEMA');
});

test('diffBody: array items are checked, capped at 20 elements', () => {
  const schema = { type: 'array', items: { type: 'integer' } };
  const violations = diffBody(schema, ['not-a-number', 2, 3], {});
  assert.equal(violations.length, 1);
  assert.equal(violations[0].jsonPath, '$[0]');
});

test('diffBody: allOf merges required + properties from all branches', () => {
  const schema = {
    allOf: [
      { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] },
      { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] },
    ],
  };
  const violations = diffBody(schema, { id: 1 }, {});
  assert.equal(violations.length, 1);
  assert.equal(violations[0].jsonPath, '$.name');
});

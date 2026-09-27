import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSegments, matchTemplate, resolveOperationForRequest, stripBasePath } from '../api/engine/pathMatcher.js';

function op(method, pathTemplate) {
  return { method, pathTemplate, segments: parseSegments(pathTemplate) };
}

test('parseSegments strips leading/trailing slashes and handles root', () => {
  assert.deepEqual(parseSegments('/users/42'), ['users', '42']);
  assert.deepEqual(parseSegments('/users/42/'), ['users', '42']);
  assert.deepEqual(parseSegments('/'), []);
});

test('matchTemplate: literal segments must match exactly', () => {
  assert.equal(matchTemplate(['users', 'me'], ['users', 'me']).literalScore, 2);
  assert.equal(matchTemplate(['users', 'me'], ['users', 'you']), null);
});

test('matchTemplate: param segments match any non-empty value', () => {
  const result = matchTemplate(['users', '{id}'], ['users', '42']);
  assert.equal(result.literalScore, 1);
  assert.equal(result.paramCount, 1);
});

test('matchTemplate: rejects empty path-param segment', () => {
  assert.equal(matchTemplate(['users', '{id}'], ['users', '']), null);
});

test('matchTemplate: different segment counts never match', () => {
  assert.equal(matchTemplate(['users', '{id}'], ['users']), null);
  assert.equal(matchTemplate(['users'], ['users', '42']), null);
});

test('resolveOperationForRequest: prefers literal route over parameterized route', () => {
  const operations = [op('get', '/users/{id}'), op('get', '/users/me')];
  const match = resolveOperationForRequest('get', '/users/me', [''], operations);
  assert.equal(match.pathTemplate, '/users/me');
});

test('resolveOperationForRequest: falls back to parameterized route for other values', () => {
  const operations = [op('get', '/users/{id}'), op('get', '/users/me')];
  const match = resolveOperationForRequest('get', '/users/42', [''], operations);
  assert.equal(match.pathTemplate, '/users/{id}');
});

test('resolveOperationForRequest: matches HTTP method, not just path', () => {
  const operations = [op('get', '/tasks'), op('post', '/tasks')];
  const match = resolveOperationForRequest('post', '/tasks', [''], operations);
  assert.equal(match.method, 'post');
});

test('resolveOperationForRequest: ignores query strings implicitly (caller strips them)', () => {
  // The HAR parser separates query params before this function ever sees the path,
  // so passing a path without "?..." must still match cleanly.
  const operations = [op('get', '/tasks')];
  const match = resolveOperationForRequest('get', '/tasks', [''], operations);
  assert.ok(match);
});

test('resolveOperationForRequest: returns null for genuinely undocumented paths', () => {
  const operations = [op('get', '/tasks')];
  const match = resolveOperationForRequest('get', '/tasks/42/history', [''], operations);
  assert.equal(match, null);
});

test('stripBasePath: strips a server basePath prefix, rejects non-matching prefixes', () => {
  assert.equal(stripBasePath('/v1/tasks', '/v1'), '/tasks');
  assert.equal(stripBasePath('/v1', '/v1'), '/');
  assert.equal(stripBasePath('/v2/tasks', '/v1'), null);
});

test('resolveOperationForRequest: tries multiple server basePaths', () => {
  const operations = [op('get', '/tasks')];
  const match = resolveOperationForRequest('get', '/v1/tasks', ['', '/v1'], operations);
  assert.ok(match);
});

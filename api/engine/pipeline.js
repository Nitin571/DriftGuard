// pipeline.js — orchestrates a single DriftGuard analysis run.
// Pure function of (specText, harText) -> {summary, findings[]}. No Spring,
// no database, no Express — just plain data in, plain data out, which is
// what makes PathMatcher/ShapeFingerprinter/SchemaDiffEngine/DriftClassifier
// independently unit-testable (see engine-core-tests/).

import { parseSpecText } from './openApiLoader.js';
import { parseHarText } from './harParser.js';
import { resolveOperationForRequest } from './pathMatcher.js';
import { diffBody } from './schemaDiffEngine.js';
import { classify } from './driftClassifier.js';
import { redactObjectDeep, redactHeaders, redactValue } from './redact.js';

function pickContentSchema(content, mimeType) {
  if (!content) return null;
  if (mimeType && content[mimeType] && content[mimeType].schema) return content[mimeType].schema;
  if (content['application/json'] && content['application/json'].schema) return content['application/json'].schema;
  const key = Object.keys(content).find((k) => k.includes('json'));
  return key ? content[key].schema : null;
}

function buildEvidence(entry) {
  return {
    observedPath: entry.path,
    observedStatus: entry.status,
    capturedAt: entry.startedDateTime,
    redactedRequest: {
      headers: redactHeaders(entry.requestHeaders),
      query: entry.query.map((q) => ({ name: q.name, value: redactValue(q.name, q.value) })),
      body: entry.requestBody.available ? redactObjectDeep(entry.requestBody.value) : null,
      bodyAvailable: entry.requestBody.available,
      bodyUnavailableReason: entry.requestBody.available ? null : entry.requestBody.reason,
    },
    redactedResponse: {
      headers: redactHeaders(entry.responseHeaders),
      body: entry.responseBody.available ? redactObjectDeep(entry.responseBody.value) : null,
      bodyAvailable: entry.responseBody.available,
      bodyUnavailableReason: entry.responseBody.available ? null : entry.responseBody.reason,
    },
  };
}

function countBy(arr, field) {
  const out = {};
  for (const item of arr) out[item[field]] = (out[item[field]] || 0) + 1;
  return out;
}

export function runAnalysis({ specText, specFilename, harText, harFilename }) {
  const spec = parseSpecText(specText, specFilename);
  const entries = parseHarText(harText, harFilename);

  const signals = [];
  let matchedCount = 0;
  let bodiesUnavailable = 0;

  const unmatchedGroups = new Map(); // "method|path" -> {method, path, entries[]}
  const matchedOpEntries = new Map(); // "method|template" -> {op, entries[]}

  for (const entry of entries) {
    const op = resolveOperationForRequest(entry.method, entry.path, spec.basePaths, spec.operations);
    if (!op) {
      const key = `${entry.method}|${entry.path}`;
      if (!unmatchedGroups.has(key)) unmatchedGroups.set(key, { method: entry.method, path: entry.path, entries: [] });
      unmatchedGroups.get(key).entries.push(entry);
      continue;
    }
    matchedCount++;
    const opKey = `${op.method}|${op.pathTemplate}`;
    if (!matchedOpEntries.has(opKey)) matchedOpEntries.set(opKey, { op, entries: [] });
    matchedOpEntries.get(opKey).entries.push(entry);
  }

  // --- Documentation gap: undocumented paths ---
  for (const group of unmatchedGroups.values()) {
    for (const entry of group.entries) {
      signals.push({
        category: 'DOCUMENTATION_GAP',
        type: 'UNDOCUMENTED_PATH',
        method: group.method,
        pathTemplate: group.path,
        statusCode: null,
        paramName: null,
        jsonPath: null,
        expected: 'documented operation',
        actual: `${group.method.toUpperCase()} ${group.path}`,
        httpStatus: entry.status,
        observedAt: entry.startedDateTime,
        evidence: buildEvidence(entry),
      });
    }
  }

  // --- Matched operations: query params, status codes, request/response schema ---
  for (const { op, entries: opEntries } of matchedOpEntries.values()) {
    for (const entry of opEntries) {
      for (const q of entry.query) {
        if (!op.queryParams.has(q.name)) {
          signals.push({
            category: 'DOCUMENTATION_GAP',
            type: 'UNDOCUMENTED_QUERY_PARAM',
            method: op.method,
            pathTemplate: op.pathTemplate,
            statusCode: null,
            paramName: q.name,
            jsonPath: null,
            expected: 'declared query parameter',
            actual: q.name,
            httpStatus: entry.status,
            observedAt: entry.startedDateTime,
            evidence: buildEvidence(entry),
          });
        }
      }

      const hasExactStatus = Object.prototype.hasOwnProperty.call(op.responses, String(entry.status));
      const hasDefaultStatus = Object.prototype.hasOwnProperty.call(op.responses, 'default');
      if (!hasExactStatus && !hasDefaultStatus) {
        signals.push({
          category: 'DOCUMENTATION_GAP',
          type: 'UNDOCUMENTED_STATUS_CODE',
          method: op.method,
          pathTemplate: op.pathTemplate,
          statusCode: entry.status,
          paramName: null,
          jsonPath: null,
          expected: 'documented status code',
          actual: String(entry.status),
          httpStatus: entry.status,
          observedAt: entry.startedDateTime,
          evidence: buildEvidence(entry),
        });
      }

      if (op.requestBody) {
        if (entry.requestBody.available) {
          const contentSchema = pickContentSchema(op.requestBody.content, entry.requestBody.mimeType);
          if (contentSchema) {
            const violations = diffBody(contentSchema, entry.requestBody.value, spec.components);
            for (const v of violations) {
              signals.push({
                category: v.type === 'NOT_EVALUATED_SCHEMA' ? 'NOT_EVALUATED' : 'REQUEST_VIOLATION',
                type: v.type,
                method: op.method,
                pathTemplate: op.pathTemplate,
                statusCode: null,
                paramName: null,
                jsonPath: v.jsonPath,
                expected: v.expected,
                actual: v.actual,
                httpStatus: entry.status,
                observedAt: entry.startedDateTime,
                evidence: buildEvidence(entry),
              });
            }
          }
        } else {
          bodiesUnavailable++;
        }
      }

      const respSchemaEntry = op.responses[String(entry.status)] || op.responses['default'];
      if (respSchemaEntry) {
        if (entry.responseBody.available) {
          const contentSchema = pickContentSchema(respSchemaEntry.content, entry.responseBody.mimeType);
          if (contentSchema) {
            const violations = diffBody(contentSchema, entry.responseBody.value, spec.components);
            for (const v of violations) {
              signals.push({
                category: v.type === 'NOT_EVALUATED_SCHEMA' ? 'NOT_EVALUATED' : 'RESPONSE_VIOLATION',
                type: v.type,
                method: op.method,
                pathTemplate: op.pathTemplate,
                statusCode: entry.status,
                paramName: null,
                jsonPath: v.jsonPath,
                expected: v.expected,
                actual: v.actual,
                httpStatus: entry.status,
                observedAt: entry.startedDateTime,
                evidence: buildEvidence(entry),
              });
            }
          }
        } else {
          bodiesUnavailable++;
        }
      }
    }
  }

  const findings = classify(signals);

  const summary = {
    totalOperations: spec.operations.length,
    totalEntries: entries.length,
    matchedEntries: matchedCount,
    unmatchedEntries: entries.length - matchedCount,
    bodiesUnavailable,
    byCategory: countBy(findings, 'category'),
    bySeverity: countBy(findings, 'severity'),
  };

  return { summary, findings };
}

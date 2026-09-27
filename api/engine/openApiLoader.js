// openApiLoader.js — defensive OpenAPI 3.0.x loader/normalizer.
// Parses YAML/JSON with a restricted schema (no custom tags / arbitrary
// object instantiation), enforces size & nesting bounds, and flattens the
// document into a flat operations[] list that PathMatcher/SchemaDiffEngine
// can consume without knowing anything about YAML or $ref syntax.

import * as yaml from 'js-yaml';

export const MAX_SPEC_BYTES = 2 * 1024 * 1024; // 2MB
const MAX_NODE_COUNT = 200000;
const MAX_NESTING_DEPTH = 40;
const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

export class ValidationError extends Error {}

function assertBoundedSize(node, depth, counter) {
  if (depth > MAX_NESTING_DEPTH) throw new ValidationError('OpenAPI document nesting is too deep');
  counter.n++;
  if (counter.n > MAX_NODE_COUNT) throw new ValidationError('OpenAPI document is too large/complex to process');
  if (node && typeof node === 'object') {
    for (const v of Object.values(node)) assertBoundedSize(v, depth + 1, counter);
  }
}

function extractBasePaths(doc) {
  const servers = Array.isArray(doc.servers) ? doc.servers : [];
  const bases = new Set(['']);
  for (const s of servers) {
    try {
      const u = s.url || '';
      const path = u.startsWith('http') ? new URL(u).pathname : u;
      bases.add(path && path !== '/' ? path.replace(/\/$/, '') : '');
    } catch {
      bases.add('');
    }
  }
  return Array.from(bases);
}

function parseSegments(pathTemplate) {
  return pathTemplate.split('/').filter((s) => s.length > 0);
}

function normalizeSpec(doc) {
  const components = (doc.components && doc.components.schemas) || {};
  const basePaths = extractBasePaths(doc);
  const operations = [];

  for (const [pathTemplate, pathItem] of Object.entries(doc.paths || {})) {
    if (!pathItem || typeof pathItem !== 'object') continue;
    const pathLevelParams = Array.isArray(pathItem.parameters) ? pathItem.parameters : [];
    for (const method of METHODS) {
      const op = pathItem[method];
      if (!op) continue;
      const allParams = [...pathLevelParams, ...(Array.isArray(op.parameters) ? op.parameters : [])];
      const queryParams = new Set(allParams.filter((p) => p.in === 'query').map((p) => p.name));
      const pathParams = new Set(allParams.filter((p) => p.in === 'path').map((p) => p.name));

      let requestBody = null;
      if (op.requestBody && op.requestBody.content) {
        requestBody = { required: !!op.requestBody.required, content: op.requestBody.content };
      }

      const responses = {};
      for (const [code, respObj] of Object.entries(op.responses || {})) {
        responses[code] = { content: (respObj && respObj.content) || {} };
      }

      operations.push({
        method,
        pathTemplate,
        segments: parseSegments(pathTemplate),
        queryParams,
        pathParams,
        requestBody,
        responses,
        operationId: op.operationId || null,
      });
    }
  }

  return { basePaths, operations, components, raw: doc };
}

export function parseSpecText(text, filename) {
  if (typeof text !== 'string' || text.length === 0) {
    throw new ValidationError('OpenAPI file is empty');
  }
  if (Buffer.byteLength(text, 'utf8') > MAX_SPEC_BYTES) {
    throw new ValidationError('OpenAPI file exceeds the 2MB size limit');
  }
  const lower = (filename || '').toLowerCase();
  if (!(lower.endsWith('.yaml') || lower.endsWith('.yml') || lower.endsWith('.json'))) {
    throw new ValidationError('OpenAPI file must be .yaml, .yml, or .json');
  }

  let doc;
  try {
    if (lower.endsWith('.json')) {
      doc = JSON.parse(text);
    } else {
      // JSON_SCHEMA disables YAML's custom tag/type system (no arbitrary
      // object/class instantiation, no anchors-based billion-laughs blowup
      // beyond what json-schema parsing allows).
      doc = yaml.load(text, { schema: yaml.JSON_SCHEMA, json: true });
    }
  } catch (e) {
    throw new ValidationError('Failed to parse OpenAPI file: ' + e.message);
  }

  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) {
    throw new ValidationError('OpenAPI file must be a YAML/JSON object');
  }
  if (!doc.openapi || !String(doc.openapi).startsWith('3.0')) {
    throw new ValidationError('Only OpenAPI 3.0.x documents are supported');
  }

  assertBoundedSize(doc, 0, { n: 0 });
  return normalizeSpec(doc);
}

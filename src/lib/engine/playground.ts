// Client-side educational mirror of the server engine (api/engine/*.js).
// This runs entirely in the browser for the Learn page's "try it yourself"
// panels. It intentionally implements the exact same algorithms as the
// authoritative server engine so what you see here matches what powers real
// analyses — but this copy is not used for persisted reports.

export function parseSegments(path: string): string[] {
  return path.split('/').filter((s) => s.length > 0);
}

export interface MatchResult {
  literalScore: number;
  paramCount: number;
}

export function matchTemplate(templateSegments: string[], observedSegments: string[]): MatchResult | null {
  if (templateSegments.length !== observedSegments.length) return null;
  let literalScore = 0;
  for (let i = 0; i < templateSegments.length; i++) {
    const t = templateSegments[i];
    const o = observedSegments[i];
    const isParam = t.startsWith('{') && t.endsWith('}');
    if (isParam) {
      if (o.length === 0) return null;
      continue;
    }
    if (t !== o) return null;
    literalScore++;
  }
  return { literalScore, paramCount: templateSegments.length - literalScore };
}

export function findBestTemplate(observedPath: string, templates: string[]): { template: string; score: number } | null {
  const observedSegments = parseSegments(observedPath);
  let best: { template: string; score: number } | null = null;
  for (const template of templates) {
    const result = matchTemplate(parseSegments(template), observedSegments);
    if (!result) continue;
    if (!best || result.literalScore > best.score) best = { template, score: result.literalScore };
  }
  return best;
}

const DEFAULT_MAX_ARRAY_VARIANTS = 5;

export function computeShape(value: any, maxArrayVariants = DEFAULT_MAX_ARRAY_VARIANTS): string {
  function helper(v: any): string {
    if (v === null) return 'null';
    if (Array.isArray(v)) {
      if (v.length === 0) return '[]';
      const variants = new Set<string>();
      for (const el of v) variants.add(helper(el));
      const sorted = Array.from(variants).sort();
      const shown = sorted.slice(0, maxArrayVariants);
      const suffix = sorted.length > maxArrayVariants ? ',...' : '';
      return `[${shown.join('|')}${suffix}]`;
    }
    const t = typeof v;
    if (t === 'object') {
      const keys = Object.keys(v).sort();
      return `{${keys.map((k) => `${JSON.stringify(k)}:${helper(v[k])}`).join(',')}}`;
    }
    if (t === 'number') return Number.isInteger(v) ? 'integer' : 'number';
    return t;
  }
  return helper(value);
}

export interface DiffViolation {
  jsonPath: string;
  type: string;
  expected: string;
  actual: string;
}

function typeOfValue(v: any): string {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v;
}

function isJsonTypeMatch(declared: string, value: any): boolean {
  const actual = typeOfValue(value);
  if (declared === 'integer') return actual === 'number' && Number.isInteger(value);
  if (declared === 'number') return actual === 'number';
  if (declared === 'string') return actual === 'string';
  if (declared === 'boolean') return actual === 'boolean';
  if (declared === 'object') return actual === 'object';
  if (declared === 'array') return actual === 'array';
  return false;
}

export function diffValue(schema: any, value: any, path: string, violations: DiffViolation[]): void {
  if (!schema) {
    violations.push({ jsonPath: path, type: 'NOT_EVALUATED_SCHEMA', expected: 'missing_schema', actual: typeOfValue(value) });
    return;
  }
  if (schema.oneOf || schema.anyOf || schema.not || schema.$ref) {
    violations.push({ jsonPath: path, type: 'NOT_EVALUATED_SCHEMA', expected: 'unsupported_construct', actual: typeOfValue(value) });
    return;
  }
  if (value === null) {
    if (schema.nullable) return;
    if (!schema.type) {
      violations.push({ jsonPath: path, type: 'NOT_EVALUATED_SCHEMA', expected: 'untyped_schema', actual: 'null' });
      return;
    }
    violations.push({ jsonPath: path, type: 'NULL_NOT_ALLOWED', expected: schema.type, actual: 'null' });
    return;
  }
  let declared = schema.type;
  if (!declared) {
    if (schema.properties || schema.additionalProperties !== undefined) declared = 'object';
    else if (schema.items) declared = 'array';
    else {
      violations.push({ jsonPath: path, type: 'NOT_EVALUATED_SCHEMA', expected: 'untyped_schema', actual: typeOfValue(value) });
      return;
    }
  }
  if (!isJsonTypeMatch(declared, value)) {
    violations.push({ jsonPath: path, type: 'TYPE_MISMATCH', expected: declared, actual: typeOfValue(value) });
    return;
  }
  if (declared === 'object') {
    const props = schema.properties || {};
    const required: string[] = schema.required || [];
    for (const reqKey of required) {
      if (!(reqKey in value)) {
        violations.push({ jsonPath: `${path}.${reqKey}`, type: 'MISSING_REQUIRED_FIELD', expected: reqKey, actual: 'absent' });
      }
    }
    const additionalAllowed = schema.additionalProperties !== false;
    const additionalSchema = schema.additionalProperties && typeof schema.additionalProperties === 'object' ? schema.additionalProperties : null;
    for (const key of Object.keys(value)) {
      if (Object.prototype.hasOwnProperty.call(props, key)) {
        diffValue(props[key], value[key], `${path}.${key}`, violations);
      } else if (additionalSchema) {
        diffValue(additionalSchema, value[key], `${path}.${key}`, violations);
      } else if (!additionalAllowed) {
        violations.push({ jsonPath: `${path}.${key}`, type: 'UNEXPECTED_ADDITIONAL_PROPERTY', expected: 'not_present', actual: key });
      }
    }
  } else if (declared === 'array') {
    const itemSchema = schema.items;
    if (itemSchema) {
      const cap = Math.min(value.length, 20);
      for (let i = 0; i < cap; i++) diffValue(itemSchema, value[i], `${path}[${i}]`, violations);
    }
  }
}

export function diffBody(schema: any, value: any): DiffViolation[] {
  const violations: DiffViolation[] = [];
  diffValue(schema, value, '$', violations);
  return violations;
}

// schemaDiffEngine.js — SchemaDiffEngine
//
// Recursively compares a parsed JSON value against an OpenAPI 3.0.x schema
// node, producing a flat violation list. Supports: primitives, objects,
// arrays, required[], nullable, additionalProperties (bool|schema), allOf,
// and *local* $ref ("#/components/schemas/X"). Anything else unsupported
// (oneOf/anyOf/not, external $ref, untyped/refless schema) is reported as
// NOT_EVALUATED_SCHEMA rather than silently skipped or falsely flagged.

function typeOfValue(v) {
  if (v === null) return 'null';
  if (Array.isArray(v)) return 'array';
  return typeof v; // 'object' | 'string' | 'number' | 'boolean'
}

function isJsonTypeMatch(declared, value) {
  const actual = typeOfValue(value);
  if (declared === 'integer') return actual === 'number' && Number.isInteger(value);
  if (declared === 'number') return actual === 'number';
  if (declared === 'string') return actual === 'string';
  if (declared === 'boolean') return actual === 'boolean';
  if (declared === 'object') return actual === 'object';
  if (declared === 'array') return actual === 'array';
  return false;
}

const MAX_REF_DEPTH = 20;
const MAX_ARRAY_ITEMS_CHECKED = 20;

/** Resolves $ref / allOf / oneOf-anyOf-not down to a concrete usable schema, or an {unsupported} marker. */
export function resolveSchema(schema, components, depth = 0) {
  if (!schema) return { schema: null, unsupported: 'missing_schema' };
  if (depth > MAX_REF_DEPTH) return { schema: null, unsupported: 'ref_cycle_or_too_deep' };

  if (schema.$ref) {
    if (typeof schema.$ref !== 'string' || !schema.$ref.startsWith('#/components/schemas/')) {
      return { schema: null, unsupported: 'external_ref_blocked' };
    }
    const name = schema.$ref.slice('#/components/schemas/'.length);
    const target = components ? components[name] : undefined;
    if (!target) return { schema: null, unsupported: 'unresolvable_local_ref' };
    return resolveSchema(target, components, depth + 1);
  }

  if (schema.oneOf || schema.anyOf || schema.not) {
    return { schema: null, unsupported: 'oneOf_anyOf_not_unsupported' };
  }

  if (schema.allOf) {
    const merged = { type: 'object', properties: {}, required: [] };
    for (const sub of schema.allOf) {
      const r = resolveSchema(sub, components, depth + 1);
      if (r.unsupported) return r;
      const s = r.schema;
      if (s.type) merged.type = s.type;
      Object.assign(merged.properties, s.properties || {});
      merged.required.push(...(s.required || []));
      if (s.additionalProperties !== undefined) merged.additionalProperties = s.additionalProperties;
      if (s.items) merged.items = s.items;
      if (s.nullable) merged.nullable = true;
    }
    return { schema: merged };
  }

  return { schema };
}

/** Recursively diffs `value` against `rawSchema`, pushing violations. */
export function diffValue(rawSchema, value, path, components, violations) {
  const { schema, unsupported } = resolveSchema(rawSchema, components);
  if (unsupported) {
    violations.push({ jsonPath: path, type: 'NOT_EVALUATED_SCHEMA', expected: unsupported, actual: typeOfValue(value) });
    return;
  }

  if (value === null) {
    if (schema.nullable) return; // ok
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
    return; // wrong type already reported; don't cascade further errors from this node
  }

  if (declared === 'object') {
    const props = schema.properties || {};
    const required = schema.required || [];
    for (const reqKey of required) {
      if (!(reqKey in value)) {
        violations.push({ jsonPath: `${path}.${reqKey}`, type: 'MISSING_REQUIRED_FIELD', expected: reqKey, actual: 'absent' });
      }
    }
    const additionalAllowed = schema.additionalProperties !== false;
    const additionalSchema = (schema.additionalProperties && typeof schema.additionalProperties === 'object')
      ? schema.additionalProperties : null;
    for (const key of Object.keys(value)) {
      if (Object.prototype.hasOwnProperty.call(props, key)) {
        diffValue(props[key], value[key], `${path}.${key}`, components, violations);
      } else if (additionalSchema) {
        diffValue(additionalSchema, value[key], `${path}.${key}`, components, violations);
      } else if (!additionalAllowed) {
        violations.push({ jsonPath: `${path}.${key}`, type: 'UNEXPECTED_ADDITIONAL_PROPERTY', expected: 'not_present', actual: key });
      }
      // additionalAllowed === true with no explicit schema: extra keys are permitted by the spec, nothing to flag.
    }
  } else if (declared === 'array') {
    const itemSchema = schema.items;
    if (itemSchema) {
      const cap = Math.min(value.length, MAX_ARRAY_ITEMS_CHECKED);
      for (let i = 0; i < cap; i++) {
        diffValue(itemSchema, value[i], `${path}[${i}]`, components, violations);
      }
    }
  }
}

/** Convenience wrapper: diff a full body against a schema, returns violations[]. */
export function diffBody(schema, value, components) {
  const violations = [];
  diffValue(schema, value, '$', components, violations);
  return violations;
}

// redact.js — Redaction utilities.
// Goal: never persist or log secrets/PII. Applied to every evidence sample
// BEFORE it is written to the database.

const SENSITIVE_KEY_PATTERN = /(password|passwd|secret|token|api[-_]?key|access[-_]?token|refresh[-_]?token|authorization|private[-_]?key|ssn|social[-_]?security|credit[-_]?card|card[-_]?number|cvv|cvc|pin)/i;

const SENSITIVE_HEADERS = new Set([
  'authorization', 'cookie', 'set-cookie', 'x-api-key', 'api-key',
  'proxy-authorization', 'x-auth-token',
]);

const JWT_REGEX = /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const CARD_REGEX = /^\d{13,19}$/;

const MAX_STRING_LEN = 500;
const MAX_ARRAY_ITEMS = 50;
const MAX_DEPTH = 10;

/** Redacts a single scalar value given the key it was found under. */
export function redactValue(key, value) {
  if (value === null || value === undefined) return value;
  if (typeof key === 'string' && SENSITIVE_KEY_PATTERN.test(key)) return '[REDACTED]';
  if (typeof value === 'string') {
    if (JWT_REGEX.test(value)) return '[REDACTED_JWT]';
    if (CARD_REGEX.test(value.replace(/[\s-]/g, ''))) return '[REDACTED_NUMBER]';
    if (value.length > MAX_STRING_LEN) return value.slice(0, MAX_STRING_LEN) + '...[TRUNCATED]';
  }
  return value;
}

/** Recursively redacts an object/array/scalar. Bounded depth + array length. */
export function redactObjectDeep(obj, depth = 0) {
  if (depth > MAX_DEPTH) return '[TRUNCATED_DEPTH]';
  if (obj === null || obj === undefined) return obj ?? null;
  if (Array.isArray(obj)) {
    const capped = obj.slice(0, MAX_ARRAY_ITEMS);
    const out = capped.map((v) => redactObjectDeep(v, depth + 1));
    if (obj.length > MAX_ARRAY_ITEMS) out.push(`...(${obj.length - MAX_ARRAY_ITEMS} more)`);
    return out;
  }
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      const rv = redactValue(k, v);
      out[k] = (rv !== null && typeof rv === 'object') ? redactObjectDeep(rv, depth + 1) : rv;
    }
    return out;
  }
  return redactValue(undefined, obj);
}

/** Redacts a HAR-style headers array [{name,value}] into a plain object. */
export function redactHeaders(headers) {
  const out = {};
  for (const h of headers || []) {
    const name = (h.name || '').toLowerCase();
    out[h.name] = SENSITIVE_HEADERS.has(name) ? '[REDACTED]' : h.value;
  }
  return out;
}

// shapeFingerprinter.js — ShapeFingerprinter
//
// Produces a *structural* fingerprint of a JSON value: same shape regardless
// of key order or the actual primitive values. Two payloads with identical
// field names/types fingerprint identically even if the data differs.
// Used to (a) dedupe/aggregate evidence samples and (b) give humans a
// readable summary of "what did the body look like".

const DEFAULT_MAX_ARRAY_VARIANTS = 5;

export function computeShape(value, opts = {}) {
  const maxVariants = opts.maxArrayVariants ?? DEFAULT_MAX_ARRAY_VARIANTS;

  function helper(v) {
    if (v === null) return 'null';
    if (Array.isArray(v)) {
      if (v.length === 0) return '[]';
      const variants = new Set();
      for (const el of v) {
        variants.add(helper(el));
      }
      const sorted = Array.from(variants).sort();
      const shown = sorted.slice(0, maxVariants);
      const suffix = sorted.length > maxVariants ? ',...' : '';
      return `[${shown.join('|')}${suffix}]`;
    }
    const t = typeof v;
    if (t === 'object') {
      // Sorting keys is what makes this order-independent.
      const keys = Object.keys(v).sort();
      return `{${keys.map((k) => `${JSON.stringify(k)}:${helper(v[k])}`).join(',')}}`;
    }
    if (t === 'number') return Number.isInteger(v) ? 'integer' : 'number';
    return t; // 'string' | 'boolean'
  }

  return helper(value);
}

// Small, fast, dependency-free 64-bit-ish string hash (two 32-bit FNV/xorshift
// mixes combined). Not cryptographic — we only need low collision odds for
// grouping evidence within a single report, not security guarantees.
function shortHash(str) {
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export function fingerprint(value, opts) {
  const shape = computeShape(value, opts);
  return { shape, hash: shortHash(shape) };
}

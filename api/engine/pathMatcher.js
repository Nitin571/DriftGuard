// pathMatcher.js — PathMatcher
//
// Matches an observed request (method + concrete path) against the set of
// operations declared in an OpenAPI document. Query strings are ignored
// entirely for path matching. When multiple templates could match the same
// concrete path (e.g. literal "/users/me" vs parameterized "/users/{id}"),
// the literal route always wins — this mirrors how real routers
// (Express, Spring MVC) resolve ambiguity.

export function parseSegments(path) {
  return path.split('/').filter((s) => s.length > 0);
}

/**
 * Compares a template's segments against an observed path's segments.
 * Returns null if they cannot match (different length or a literal segment
 * differs), otherwise a specificity score object.
 */
export function matchTemplate(templateSegments, observedSegments) {
  if (templateSegments.length !== observedSegments.length) return null;
  let literalScore = 0;
  for (let i = 0; i < templateSegments.length; i++) {
    const t = templateSegments[i];
    const o = observedSegments[i];
    const isParam = t.startsWith('{') && t.endsWith('}');
    if (isParam) {
      if (o.length === 0) return null; // path params can't be empty
      continue;
    }
    if (t !== o) return null;
    literalScore++;
  }
  return { literalScore, paramCount: templateSegments.length - literalScore };
}

/** Strips a server basePath prefix from an observed path. Returns null if it doesn't match. */
export function stripBasePath(path, basePath) {
  if (!basePath) return path;
  if (path === basePath) return '/';
  if (path.startsWith(basePath + '/')) return path.slice(basePath.length) || '/';
  return null;
}

function findBestOperationScored(method, observedPath, operations) {
  const observedSegments = parseSegments(observedPath);
  const m = method.toLowerCase();
  let best = null;
  for (const op of operations) {
    if (op.method !== m) continue;
    const result = matchTemplate(op.segments, observedSegments);
    if (!result) continue;
    // Prefer the highest literal-segment count (most specific / most literal).
    if (!best || result.literalScore > best.result.literalScore) {
      best = { op, result };
    }
  }
  return best;
}

/**
 * Resolves the best-matching operation for an observed request, trying each
 * declared server basePath in turn (OpenAPI 3 puts basePaths inside
 * `servers[].url` rather than a top-level `basePath` field like Swagger 2).
 */
export function resolveOperationForRequest(method, rawPath, basePaths, operations) {
  let best = null;
  for (const bp of basePaths) {
    const stripped = stripBasePath(rawPath, bp);
    if (stripped === null) continue;
    const candidate = findBestOperationScored(method, stripped, operations);
    if (candidate && (!best || candidate.result.literalScore > best.result.literalScore)) {
      best = candidate;
    }
  }
  return best ? best.op : null;
}

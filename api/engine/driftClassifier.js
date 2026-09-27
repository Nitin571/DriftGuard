// driftClassifier.js — DriftClassifier
//
// Takes a flat list of raw "signals" (one per observed occurrence of a
// potential issue) and:
//   1. Groups them into a single Finding per distinct issue identity
//      (so reports never double-count the same drift as N separate rows).
//   2. Assigns severity per finding type.
//   3. Applies the "failed requests don't prove undocumented endpoints" rule:
//      an UNDOCUMENTED_PATH group is only reported if at least one occurrence
//      succeeded (HTTP status < 400). A pile of 404s to a typo'd URL is not
//      evidence of a real, reachable, undocumented endpoint.
//   4. Caps stored evidence samples per finding (evidence volume is bounded
//      independently of `count`, which reflects the true occurrence total).

const SEVERITY = {
  UNDOCUMENTED_PATH: 'HIGH',
  UNDOCUMENTED_QUERY_PARAM: 'MEDIUM',
  UNDOCUMENTED_STATUS_CODE: 'MEDIUM',
  MISSING_REQUIRED_FIELD: 'HIGH',
  TYPE_MISMATCH: 'MEDIUM',
  UNEXPECTED_ADDITIONAL_PROPERTY: 'LOW',
  NULL_NOT_ALLOWED: 'MEDIUM',
  NOT_EVALUATED_SCHEMA: 'INFO',
};

function groupKey(s) {
  return [s.category, s.type, s.method, s.pathTemplate, s.statusCode, s.paramName, s.jsonPath, s.expected]
    .map((x) => (x === undefined || x === null ? '' : String(x)))
    .join('||');
}

function summarizeActuals(occurrences) {
  const set = new Set(occurrences.map((o) => o.actual).filter((a) => a !== undefined && a !== null));
  return Array.from(set).slice(0, 5).join(', ');
}

export function classify(signals, opts = {}) {
  const maxEvidence = opts.maxEvidence ?? 3;
  const groups = new Map();

  for (const s of signals) {
    const key = groupKey(s);
    if (!groups.has(key)) {
      groups.set(key, { ...s, count: 0, occurrences: [], firstSeen: s.observedAt, lastSeen: s.observedAt });
    }
    const g = groups.get(key);
    g.count += 1;
    g.occurrences.push(s);
    if (s.observedAt < g.firstSeen) g.firstSeen = s.observedAt;
    if (s.observedAt > g.lastSeen) g.lastSeen = s.observedAt;
  }

  const findings = [];
  for (const g of groups.values()) {
    if (g.type === 'UNDOCUMENTED_PATH') {
      const hasSuccess = g.occurrences.some((o) => typeof o.httpStatus === 'number' && o.httpStatus < 400);
      if (!hasSuccess) continue; // rule: failed-only traffic never proves an undocumented endpoint
    }
    const evidence = g.occurrences.slice(0, maxEvidence).map((o) => o.evidence).filter(Boolean);
    findings.push({
      category: g.category,
      type: g.type,
      severity: SEVERITY[g.type] || 'INFO',
      method: g.method ?? null,
      pathTemplate: g.pathTemplate ?? null,
      statusCode: g.statusCode ?? null,
      paramName: g.paramName ?? null,
      jsonPath: g.jsonPath ?? null,
      expected: g.expected ?? null,
      actual: summarizeActuals(g.occurrences),
      count: g.count,
      firstSeen: g.firstSeen,
      lastSeen: g.lastSeen,
      evidence,
    });
  }
  return findings;
}

import { useMemo, useState } from 'react';
import { GraduationCap, ChevronDown, FlaskConical } from 'lucide-react';
import { computeShape, diffBody, findBestTemplate } from '../lib/engine/playground';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-12">
      <h2 className="text-xl font-bold text-white mb-4 border-b border-slate-800 pb-2">{title}</h2>
      <div className="space-y-4 text-sm text-slate-300 leading-relaxed">{children}</div>
    </section>
  );
}

function Code({ children }: { children: string }) {
  return <pre className="text-xs bg-black/50 border border-slate-800 rounded-lg p-4 overflow-x-auto text-emerald-300/90">{children}</pre>;
}

function QA({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-900/40">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-medium text-slate-200">
        {q}
        <ChevronDown size={16} className={`transition-transform text-slate-500 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-4 pb-4 text-sm text-slate-400 leading-relaxed">{a}</div>}
    </div>
  );
}

const QAS = [
  {
    q: 'Why is PathMatcher tested completely separately from the database/HTTP layer?',
    a: 'It is a pure function of (method, path, operations) → operation | null. That means the entire routing-ambiguity logic (literal vs. parameterized) can be unit tested in milliseconds with plain objects — no Spring context, no Postgres, no HTTP server. This is the single biggest lever for making an engine "small and understandable": push all I/O to the edges, keep the core pure.',
  },
  {
    q: 'How do you decide between /users/me (literal) and /users/{id} (parameterized) when both could match?',
    a: 'Score every candidate template by how many segments matched *literally*. /users/me vs. observed "/users/me" scores 2 literal matches; /users/{id} scores 1 (only "users" is literal, {id} always "matches" anything). Highest literal score wins. This mirrors how real routers like Spring MVC and Express resolve the same ambiguity — most specific route wins.',
  },
  {
    q: 'Why can a pile of 404s never prove an endpoint is "undocumented"?',
    a: 'A 404 (or any 4xx/5xx) only proves the client tried a URL — it says nothing about whether that URL is a real, working, unlisted endpoint versus a typo, a stale bookmark, or a broken client. If we flagged every unmatched 404 as "undocumented", every fat-fingered URL would inflate the report. DriftClassifier requires at least one occurrence with a status below 400 (i.e., proof the server actually handled it) before it will emit an UNDOCUMENTED_PATH finding.',
  },
  {
    q: 'Why "not evaluated" instead of just skipping oneOf/anyOf and external $ref?',
    a: "Silently skipping would be indistinguishable from 'we checked and it's fine' — a false sense of coverage. Silently failing (treating anything unsupported as a violation) would flood reports with noise on totally valid specs. NOT_EVALUATED_SCHEMA is a third, explicit signal: 'the engine has an honest blind spot here', which is safer for a correctness tool.",
  },
  {
    q: 'How does ShapeFingerprinter differ from a plain JSON.stringify comparison?',
    a: 'JSON.stringify is sensitive to key order and to the actual values ({"a":1} !== {"a":2} as strings). ShapeFingerprinter sorts keys and replaces every primitive with its type name (integer/number/string/boolean/null), so two payloads that only differ in data — not structure — fingerprint identically. That is what lets DriftGuard aggregate 500 near-identical evidence samples into one finding with count=500 instead of 500 rows.',
  },
  {
    q: 'What happens when a HAR entry has a truncated or missing body?',
    a: 'It is marked `available:false` with a reason (missing/empty/too_large/non_json_content_type/invalid_or_truncated_json) and the schema diff step is skipped entirely for that entry\'s body — never flagged as a violation, never counted as evidence of correctness either. "Unavailable" is a third state, distinct from "matches" and "violates".',
  },
  {
    q: "Why doesn't DriftGuard double-count findings?",
    a: 'Every raw signal (one per occurrence) is grouped by a stable identity key: category + type + method + path template + status code + param name + json path + expected value. All occurrences that share that key become ONE finding with a `count` field — never N separate rows for the same underlying issue.',
  },
  {
    q: 'How would you extend SchemaDiffEngine to support oneOf without over-engineering it?',
    a: 'Try each branch independently (recursion with a fresh violations array per branch) and accept the value if ANY branch produces zero violations; if all branches fail, report the branch with the fewest violations as the "closest match" plus a note that this is a best-effort oneOf evaluation. This is a reasonable v2 — the MVP intentionally keeps it as NOT_EVALUATED rather than guessing.',
  },
];

const EXERCISES = [
  {
    title: 'Exercise 1 — Extend PathMatcher for trailing wildcards',
    body: 'OpenAPI does not support catch-all segments, but some frameworks accept /files/{path*}. Modify matchTemplate to treat a segment literally named "{*}" as "consume all remaining segments". What test cases would you add to prove it still prefers literal routes first?',
  },
  {
    title: 'Exercise 2 — Add enum support to SchemaDiffEngine',
    body: 'Given `{"type":"string","enum":["low","medium","high"]}`, extend diffValue to flag a new violation type ENUM_MISMATCH when the value is well-typed but not in the allowed set. Where should this slot into the existing type-mismatch short-circuit logic?',
  },
  {
    title: 'Exercise 3 — Rate-based severity',
    body: 'Right now severity is a static lookup table per finding type. Design a scheme where severity also scales with `count` relative to `matchedEntries` (e.g. a type mismatch hit on 90% of requests is worse than one hit once). What edge cases break a naive percentage (e.g. very low traffic volumes)?',
  },
  {
    title: 'Exercise 4 — Detect drifted enums as a documentation gap',
    body: 'If every observed value for a string field belongs to a small closed set not declared as `enum` in the spec, that is arguably an undocumented contract, not a violation. Sketch how you would detect this without false-positiving on genuinely free-form strings (like task titles).',
  },
];

export default function LearnPage() {
  const [shapeA, setShapeA] = useState('{"id": 1, "name": "Ada", "tags": ["a", "b"]}');
  const [shapeB, setShapeB] = useState('{"tags": ["x"], "name": "Grace", "id": 42}');

  const [schemaText, setSchemaText] = useState(
    '{\n  "type": "object",\n  "required": ["id", "title"],\n  "additionalProperties": false,\n  "properties": {\n    "id": { "type": "integer" },\n    "title": { "type": "string" },\n    "done": { "type": "boolean", "nullable": true }\n  }\n}'
  );
  const [valueText, setValueText] = useState('{\n  "id": "42",\n  "done": null,\n  "extra": true\n}');

  const [templatesText, setTemplatesText] = useState('/users/me\n/users/{id}\n/users/{id}/orders/{orderId}');
  const [observedPath, setObservedPath] = useState('/users/me');

  const shapeResult = useMemo(() => {
    try {
      const a = computeShape(JSON.parse(shapeA));
      const b = computeShape(JSON.parse(shapeB));
      return { a, b, match: a === b, error: null as string | null };
    } catch (e: any) {
      return { a: '', b: '', match: false, error: e.message };
    }
  }, [shapeA, shapeB]);

  const diffResult = useMemo(() => {
    try {
      const schema = JSON.parse(schemaText);
      const value = JSON.parse(valueText);
      return { violations: diffBody(schema, value), error: null as string | null };
    } catch (e: any) {
      return { violations: [], error: e.message };
    }
  }, [schemaText, valueText]);

  const matchResult = useMemo(() => {
    const templates = templatesText.split('\n').map((t) => t.trim()).filter(Boolean);
    return findBestTemplate(observedPath.split('?')[0], templates);
  }, [templatesText, observedPath]);

  return (
    <div className="max-w-4xl mx-auto px-6 py-14">
      <div className="mb-10">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2"><GraduationCap size={22} className="text-emerald-400" /> Interview kit</h1>
        <p className="text-slate-400 text-sm mt-1">Algorithms, edge cases, trade-offs, sample interview questions, and small exercises — everything below runs live in your browser using a client-side mirror of the exact engine that powers real reports.</p>
      </div>

      <Section title="1. PathMatcher">
        <p>Matches an observed <code className="text-emerald-300">(method, path)</code> against declared OpenAPI operations. Query strings are stripped before this runs. Segment-by-segment comparison: literal segments must match exactly; <code>{'{param}'}</code> segments match any single non-empty segment. When multiple templates match, the one with the most literal (non-parameter) segments wins.</p>
        <Code>{`function matchTemplate(templateSegments, observedSegments) {
  if (templateSegments.length !== observedSegments.length) return null;
  let literalScore = 0;
  for (let i = 0; i < templateSegments.length; i++) {
    const isParam = templateSegments[i].startsWith('{');
    if (isParam) { if (!observedSegments[i]) return null; continue; }
    if (templateSegments[i] !== observedSegments[i]) return null;
    literalScore++;
  }
  return { literalScore };
}`}</Code>
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
          <p className="text-xs font-semibold text-slate-400 mb-2 flex items-center gap-1.5"><FlaskConical size={13} /> Try it — one template per line, most specific wins</p>
          <textarea value={templatesText} onChange={(e) => setTemplatesText(e.target.value)} rows={3} className="w-full font-mono text-xs bg-black/40 border border-slate-800 rounded-md p-2 text-slate-200 mb-2" />
          <input value={observedPath} onChange={(e) => setObservedPath(e.target.value)} className="w-full font-mono text-xs bg-black/40 border border-slate-800 rounded-md p-2 text-slate-200 mb-2" />
          <p className="text-xs text-slate-400">Best match: {matchResult ? <span className="text-emerald-400 font-mono">{matchResult.template}</span> : <span className="text-red-400">none (undocumented)</span>}</p>
        </div>
      </Section>

      <Section title="2. ShapeFingerprinter">
        <p>Produces a structural signature of a JSON value: object keys are sorted (order-independent) and every primitive is replaced by its type name (values don't matter). Two objects with identical fields/types fingerprint identically — this is what lets the engine aggregate hundreds of near-duplicate evidence samples into one finding with a count.</p>
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
          <p className="text-xs font-semibold text-slate-400 mb-2 flex items-center gap-1.5"><FlaskConical size={13} /> Try it — different values, same shape?</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
            <textarea value={shapeA} onChange={(e) => setShapeA(e.target.value)} rows={3} className="font-mono text-xs bg-black/40 border border-slate-800 rounded-md p-2 text-slate-200" />
            <textarea value={shapeB} onChange={(e) => setShapeB(e.target.value)} rows={3} className="font-mono text-xs bg-black/40 border border-slate-800 rounded-md p-2 text-slate-200" />
          </div>
          {shapeResult.error ? (
            <p className="text-xs text-red-400">{shapeResult.error}</p>
          ) : (
            <>
              <p className={`text-xs font-semibold ${shapeResult.match ? 'text-emerald-400' : 'text-red-400'}`}>{shapeResult.match ? '✓ Identical shape' : '✗ Different shape'}</p>
              <pre className="text-xs text-slate-400 mt-1 overflow-x-auto">{shapeResult.a}</pre>
            </>
          )}
        </div>
      </Section>

      <Section title="3. SchemaDiffEngine">
        <p>Recursively walks a JSON value against an OpenAPI 3.0.x schema node: primitives, objects, arrays, <code>required</code>, <code>nullable</code>, <code>additionalProperties</code> (bool or schema), <code>allOf</code>, and local <code>$ref</code>. Anything unsupported (external <code>$ref</code>, <code>oneOf</code>/<code>anyOf</code>/<code>not</code>, untyped schema) is reported as <code>NOT_EVALUATED_SCHEMA</code> rather than guessed at.</p>
        <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
          <p className="text-xs font-semibold text-slate-400 mb-2 flex items-center gap-1.5"><FlaskConical size={13} /> Try it — edit the schema or the value</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2">
            <textarea value={schemaText} onChange={(e) => setSchemaText(e.target.value)} rows={9} className="font-mono text-xs bg-black/40 border border-slate-800 rounded-md p-2 text-slate-200" />
            <textarea value={valueText} onChange={(e) => setValueText(e.target.value)} rows={9} className="font-mono text-xs bg-black/40 border border-slate-800 rounded-md p-2 text-slate-200" />
          </div>
          {diffResult.error ? (
            <p className="text-xs text-red-400">{diffResult.error}</p>
          ) : diffResult.violations.length === 0 ? (
            <p className="text-xs text-emerald-400">✓ No violations</p>
          ) : (
            <ul className="space-y-1">
              {diffResult.violations.map((v, i) => (
                <li key={i} className="text-xs font-mono text-amber-300">{v.jsonPath} — {v.type} (expected {v.expected}, got {v.actual})</li>
              ))}
            </ul>
          )}
        </div>
      </Section>

      <Section title="4. DriftClassifier">
        <p>Groups raw per-occurrence signals into deduplicated findings by identity key, assigns severity, and applies the "failed requests don't prove undocumented endpoints" rule. Findings are split into three non-overlapping buckets — <code className="text-fuchsia-300">DOCUMENTATION_GAP</code> (spec vs. traffic shape mismatches), <code className="text-orange-300">REQUEST_VIOLATION</code>, and <code className="text-cyan-300">RESPONSE_VIOLATION</code> — plus the informational <code className="text-slate-300">NOT_EVALUATED</code> bucket.</p>
      </Section>

      <Section title="Edge cases & trade-offs">
        <ul className="list-disc list-inside space-y-2">
          <li><strong>Ambiguous routes:</strong> literal beats parameterized; ties beyond that are resolved by first-declared order (logged, not silently arbitrary).</li>
          <li><strong>Multiple servers/basePaths:</strong> every declared server URL path is tried as a prefix; the highest-scoring match across all of them wins.</li>
          <li><strong>Arrays capped at 20 elements checked</strong> for schema diff and 5 distinct shape variants for fingerprinting — bounded cost on pathological payloads, at the expense of possibly missing a violation buried in element #21.</li>
          <li><strong>allOf</strong> is merged property-by-property (best-effort); conflicting types across branches take the last branch's type rather than erroring.</li>
          <li><strong>oneOf / anyOf / not / external $ref</strong> are explicitly out of scope for v1 — marked NOT_EVALUATED, never guessed.</li>
          <li><strong>Missing/truncated bodies</strong> are "unavailable", a third state distinct from pass/fail — never inferred as a violation.</li>
        </ul>
      </Section>

      <Section title="Interview Q&A">
        <div className="space-y-2">{QAS.map((qa) => <QA key={qa.q} {...qa} />)}</div>
      </Section>

      <Section title="Learning exercises">
        <div className="space-y-3">
          {EXERCISES.map((ex) => (
            <div key={ex.title} className="rounded-lg border border-slate-800 bg-slate-900/40 p-4">
              <p className="text-sm font-semibold text-slate-200 mb-1">{ex.title}</p>
              <p className="text-xs text-slate-400 leading-relaxed">{ex.body}</p>
            </div>
          ))}
        </div>
      </Section>
    </div>
  );
}

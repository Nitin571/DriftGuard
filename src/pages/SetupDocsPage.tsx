import { Wrench, CheckCircle2, AlertTriangle, Terminal, FolderTree } from 'lucide-react';

function Section({ title, icon: Icon, children }: { title: string; icon: any; children: React.ReactNode }) {
  return (
    <section className="mb-10">
      <h2 className="text-lg font-bold text-white mb-3 flex items-center gap-2"><Icon size={18} className="text-emerald-400" /> {title}</h2>
      <div className="space-y-3 text-sm text-slate-300 leading-relaxed">{children}</div>
    </section>
  );
}

function Code({ children }: { children: string }) {
  return <pre className="text-xs bg-black/50 border border-slate-800 rounded-lg p-4 overflow-x-auto text-slate-300">{children}</pre>;
}

export default function SetupDocsPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-14">
      <div className="mb-10">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2"><Wrench size={22} className="text-emerald-400" /> Setup, verification &amp; limitations</h1>
        <p className="text-slate-400 text-sm mt-1">An honest account of what was actually built, actually run, and what is explicitly out of scope.</p>
      </div>

      <Section title="Two engine implementations, on purpose" icon={FolderTree}>
        <p>
          The brief asked for a Java 21 / Spring Boot / Maven / JPA / Flyway backend. This sandbox has no JDK or
          Maven installed, so that backend is provided as a complete, readable <code className="text-emerald-300">backend/</code> source
          tree (Maven project, JPA entities, Flyway migration, REST controllers, and JUnit 5 tests for all four engine
          classes) — but it was <strong>not compiled or executed here</strong>. Treat it as the reference implementation
          matching the requested stack exactly; run <code>mvn test</code> locally to verify it.
        </p>
        <p>
          The live app you are using is powered by a second, algorithmically identical port of the same four engine
          modules written in plain Node.js (<code className="text-emerald-300">api/engine/*.js</code>), wired to Vercel
          serverless functions and Supabase Postgres — because that is what this platform can actually deploy and run.
          Both implementations share the same design: framework-independent, dependency-free engine core; database and
          HTTP layers only at the edges.
        </p>
      </Section>

      <Section title="What was actually verified in this environment" icon={CheckCircle2}>
        <p>Node.js <em>is</em> available here, so the JS/TS side has real, executed proof, not claims:</p>
        <ul className="list-disc list-inside space-y-1.5">
          <li><code className="text-emerald-300">node --test engine-core-tests/</code> → <strong>41 passed, 0 failed</strong> across PathMatcher, ShapeFingerprinter, SchemaDiffEngine, DriftClassifier, and a full pipeline integration test.</li>
          <li>The seeded demo report (id 1, "TaskFlow API — demo fixture run") is the literal JSON output of <code>runAnalysis()</code> against <code>public/fixtures/openapi.yaml</code> + <code>traffic.har</code> — copied into Postgres via insert calls, not hand-typed.</li>
          <li><code className="text-emerald-300">npm run build</code> (tsc + vite) completed with no type errors before deploy.</li>
        </ul>
        <Code>{`$ node --test engine-core-tests/
# tests 41
# pass 41
# fail 0`}</Code>
      </Section>

      <Section title="Run the Java backend locally" icon={Terminal}>
        <Code>{`cd backend
docker run --name driftguard-pg -e POSTGRES_DB=driftguard \\
  -e POSTGRES_PASSWORD=driftguard -p 5432:5432 -d postgres:16

mvn test                 # runs PathMatcherTest, ShapeFingerprinterTest,
                          # SchemaDiffEngineTest, DriftClassifierTest
mvn spring-boot:run       # applies Flyway migrations, starts REST API on :8080`}</Code>
        <p className="text-slate-400">See <code className="text-emerald-300">backend/README.md</code> for the full walkthrough, folder layout, and endpoint list.</p>
      </Section>

      <Section title="Run the JS engine tests yourself" icon={Terminal}>
        <Code>{`node --test engine-core-tests/     # 41 unit + integration tests
node scripts/run-demo.mjs          # re-runs the pipeline against the demo fixture`}</Code>
      </Section>

      <Section title="Known limitations (please read before any public deployment)" icon={AlertTriangle}>
        <ul className="list-disc list-inside space-y-1.5">
          <li><strong>No authentication or ownership checks.</strong> This MVP is single-user/local by design per the brief — every report is visible to anyone with the URL. Add Supabase Auth + a <code>user_id</code> column + RLS policies before exposing this beyond a local demo.</li>
          <li><strong>Schema support is intentionally partial:</strong> no <code>oneOf</code>/<code>anyOf</code>/<code>not</code>, no external <code>$ref</code>, no <code>discriminator</code>. These are flagged <code>NOT_EVALUATED_SCHEMA</code>, never guessed.</li>
          <li><strong>No live traffic capture / proxy.</strong> DriftGuard only analyzes HAR files you already captured (e.g. via browser DevTools "Save all as HAR").</li>
          <li><strong>No AI, no vector search, no Redis/pgvector, no GitHub integration, no spec auto-editing, no microservices/Kubernetes</strong> — all explicitly out of scope per the brief.</li>
          <li><strong>Bounded, not exhaustive:</strong> arrays are checked up to 20 elements and 5 distinct shape variants; documents are capped at 2MB (spec) / 5MB (HAR) / 5000 HAR entries — deliberate limits to keep a single serverless invocation fast and predictable, not silent data loss without explanation.</li>
        </ul>
      </Section>
    </div>
  );
}

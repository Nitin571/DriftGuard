import { Link } from 'react-router-dom';
import { ShieldCheck, Upload, GraduationCap, GitCompare, Database, Lock, ArrowRight } from 'lucide-react';

const pillars = [
  {
    icon: GitCompare,
    title: 'Four independent engine stages',
    body: 'PathMatcher, ShapeFingerprinter, SchemaDiffEngine, and DriftClassifier are plain, framework-free functions — no Spring, no database — so each is unit-testable in isolation.',
  },
  {
    icon: ShieldCheck,
    title: 'Three cleanly separated buckets',
    body: 'Documentation gaps, request violations, and response violations never mix. Unsupported schema constructs are labeled "not evaluated", never silently passed or falsely failed.',
  },
  {
    icon: Database,
    title: 'Real, aggregated persistence',
    body: 'Every analysis writes aggregated findings with counts, first/last-seen timestamps, and capped redacted evidence to Postgres. No localStorage, no mock data.',
  },
  {
    icon: Lock,
    title: 'Redaction by default',
    body: 'Secrets, tokens, cookies, and card-like numbers are stripped before anything is persisted or logged. Raw uploads are processed in memory and discarded.',
  },
];

export default function HomePage() {
  return (
    <div>
      <section className="max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400 mb-6">
          <ShieldCheck size={14} /> Built for placement interviews — small, tested, understandable
        </div>
        <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white mb-5">
          DriftGuard catches the gap between your <span className="text-emerald-400">OpenAPI spec</span> and your <span className="text-cyan-400">real traffic</span>.
        </h1>
        <p className="text-slate-400 text-lg max-w-2xl mx-auto mb-8">
          Upload an OpenAPI 3.0.x document and a HAR capture. DriftGuard matches documented
          operations against observed requests and responses, then reports undocumented
          paths, params and status codes, plus request/response schema violations — with
          redacted, aggregated evidence you can export as JSON.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link to="/upload" className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-5 py-2.5 rounded-lg transition-colors">
            <Upload size={16} /> Analyze a report
          </Link>
          <Link to="/learn" className="inline-flex items-center gap-2 border border-slate-700 hover:border-slate-500 text-slate-200 font-semibold px-5 py-2.5 rounded-lg transition-colors">
            <GraduationCap size={16} /> Interview kit
          </Link>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-6 pb-20 grid grid-cols-1 sm:grid-cols-2 gap-5">
        {pillars.map(({ icon: Icon, title, body }) => (
          <div key={title} className="rounded-xl border border-slate-800 bg-slate-900/50 p-6">
            <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800 text-emerald-400 mb-4">
              <Icon size={18} />
            </div>
            <h3 className="font-semibold text-white mb-2">{title}</h3>
            <p className="text-sm text-slate-400 leading-relaxed">{body}</p>
          </div>
        ))}
      </section>

      <section className="max-w-5xl mx-auto px-6 pb-24">
        <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 to-slate-950 p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="text-xl font-semibold text-white mb-1">Already have a report from the demo fixture?</h2>
            <p className="text-sm text-slate-400">
              The database is seeded with a real run of the engine against a sanitized "TaskFlow API" fixture — not invented numbers.
            </p>
          </div>
          <Link to="/reports" className="inline-flex items-center gap-2 flex-shrink-0 bg-slate-800 hover:bg-slate-700 text-white font-medium px-4 py-2.5 rounded-lg transition-colors">
            View reports <ArrowRight size={16} />
          </Link>
        </div>
      </section>
    </div>
  );
}

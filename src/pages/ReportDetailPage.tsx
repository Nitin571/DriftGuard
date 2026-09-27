import { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Download, ArrowLeft, SearchX } from 'lucide-react';
import { fetchReport } from '../lib/api';
import type { ReportDetail, Finding } from '../lib/types';
import { Loading, ErrorBanner } from '../components/Loading';
import { SeverityBadge, CategoryBadge, MethodBadge } from '../components/Badge';
import EvidenceDrawer from '../components/EvidenceDrawer';

const CATEGORIES = ['DOCUMENTATION_GAP', 'REQUEST_VIOLATION', 'RESPONSE_VIOLATION', 'NOT_EVALUATED'];
const SEVERITIES = ['HIGH', 'MEDIUM', 'LOW', 'INFO'];

export default function ReportDetailPage() {
  const { id } = useParams();
  const [report, setReport] = useState<ReportDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState('ALL');
  const [severity, setSeverity] = useState('ALL');
  const [method, setMethod] = useState('ALL');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Finding | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const data = await fetchReport(id!);
        if (!cancelled) setReport(data);
      } catch (e: any) {
        if (!cancelled) setError(e.message || 'Failed to load report');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [id]);

  const methods = useMemo(() => {
    const set = new Set<string>();
    (report?.findings || []).forEach((f) => f.method && set.add(f.method));
    return Array.from(set).sort();
  }, [report]);

  const filtered = useMemo(() => {
    if (!report) return [];
    const q = search.trim().toLowerCase();
    return report.findings.filter((f) => {
      if (category !== 'ALL' && f.category !== category) return false;
      if (severity !== 'ALL' && f.severity !== severity) return false;
      if (method !== 'ALL' && f.method !== method) return false;
      if (q) {
        const haystack = `${f.type} ${f.path_template} ${f.json_path} ${f.param_name} ${f.expected} ${f.actual}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [report, category, severity, method, search]);

  function handleExport() {
    if (!report) return;
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `driftguard-report-${report.id}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  if (loading) return <Loading label="Loading report…" />;
  if (error) return <div className="max-w-3xl mx-auto px-6 py-14"><ErrorBanner message={error} /></div>;
  if (!report) return null;

  const s = report.summary;

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <Link to="/reports" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 mb-6">
        <ArrowLeft size={14} /> All reports
      </Link>

      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white">{report.name}</h1>
          <p className="text-xs text-slate-500 font-mono mt-1">{report.spec_filename} + {report.har_filename} · {new Date(report.created_at).toLocaleString()}</p>
        </div>
        <button onClick={handleExport} className="inline-flex items-center gap-2 border border-slate-700 hover:border-emerald-500/50 text-slate-200 text-sm font-medium px-4 py-2 rounded-lg transition-colors flex-shrink-0">
          <Download size={15} /> Export JSON
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 mb-8">
        <StatCard label="Operations" value={s.totalOperations} />
        <StatCard label="Traffic entries" value={s.totalEntries} />
        <StatCard label="Matched" value={s.matchedEntries} />
        <StatCard label="Unmatched" value={s.unmatchedEntries} />
        <StatCard label="Bodies unavailable" value={s.bodiesUnavailable} />
        <StatCard label="Findings" value={report.findings.length} accent />
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-sm text-slate-200">
          <option value="ALL">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c.replace(/_/g, ' ')}</option>)}
        </select>
        <select value={severity} onChange={(e) => setSeverity(e.target.value)} className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-sm text-slate-200">
          <option value="ALL">All severities</option>
          {SEVERITIES.map((sv) => <option key={sv} value={sv}>{sv}</option>)}
        </select>
        <select value={method} onChange={(e) => setMethod(e.target.value)} className="rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-sm text-slate-200">
          <option value="ALL">All methods</option>
          {methods.map((m) => <option key={m} value={m}>{m.toUpperCase()}</option>)}
        </select>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search path, json path, param…"
          className="flex-1 min-w-[200px] rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-sm text-slate-200 placeholder-slate-600"
        />
        <span className="text-xs text-slate-500">{filtered.length} / {report.findings.length} shown</span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 p-12 text-center text-slate-500 flex flex-col items-center gap-2">
          <SearchX size={22} />
          No findings match these filters.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((f) => (
            <button
              key={f.id}
              onClick={() => setSelected(f)}
              className="w-full text-left rounded-xl border border-slate-800 bg-slate-900/50 hover:border-slate-700 hover:bg-slate-900 transition-colors p-4 flex flex-col sm:flex-row sm:items-center gap-3"
            >
              <div className="flex items-center gap-2 flex-shrink-0">
                <SeverityBadge severity={f.severity} />
                <CategoryBadge category={f.category} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <MethodBadge method={f.method} />
                  <span className="font-mono text-sm text-slate-200 truncate">{f.path_template || '—'}</span>
                  {f.status_code !== null && <span className="text-xs text-slate-500">status {f.status_code}</span>}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {f.type.replace(/_/g, ' ')}
                  {f.param_name && <> · param <span className="font-mono">{f.param_name}</span></>}
                  {f.json_path && <> · <span className="font-mono">{f.json_path}</span></>}
                </p>
              </div>
              <div className="flex-shrink-0 text-right text-xs text-slate-500">
                <div className="font-semibold text-slate-300">×{f.count}</div>
                <div>{f.last_seen ? new Date(f.last_seen).toLocaleDateString() : ''}</div>
              </div>
            </button>
          ))}
        </div>
      )}

      {selected && <EvidenceDrawer finding={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${accent ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-slate-800 bg-slate-900/50'}`}>
      <div className={`text-xl font-bold ${accent ? 'text-emerald-400' : 'text-white'}`}>{value}</div>
      <div className="text-[11px] text-slate-500 mt-0.5">{label}</div>
    </div>
  );
}

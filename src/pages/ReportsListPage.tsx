import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileStack, Upload, Trash2, ArrowRight } from 'lucide-react';
import { fetchReports, deleteReport } from '../lib/api';
import type { ReportListItem } from '../lib/types';
import { Loading, ErrorBanner } from '../components/Loading';

export default function ReportsListPage() {
  const [reports, setReports] = useState<ReportListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setReports(await fetchReports());
    } catch (e: any) {
      setError(e.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleDelete(id: number) {
    if (!confirm('Delete this report and all its findings/evidence? This cannot be undone.')) return;
    setDeletingId(id);
    try {
      await deleteReport(id);
      await load();
    } catch (e: any) {
      setError(e.message || 'Failed to delete report');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-6 py-14">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2"><FileStack size={22} className="text-emerald-400" /> Reports</h1>
          <p className="text-slate-400 text-sm mt-1">Every analysis you run is persisted here — findings and evidence live in Postgres, not the browser.</p>
        </div>
        <Link to="/upload" className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold px-4 py-2 rounded-lg text-sm transition-colors">
          <Upload size={15} /> New analysis
        </Link>
      </div>

      {error && <div className="mb-5"><ErrorBanner message={error} /></div>}
      {loading ? (
        <Loading label="Loading reports…" />
      ) : reports.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 p-12 text-center text-slate-500">
          No reports yet. <Link to="/upload" className="text-emerald-400 hover:underline">Run your first analysis</Link>.
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((r) => {
            const gaps = r.summary?.byCategory?.DOCUMENTATION_GAP || 0;
            const reqV = r.summary?.byCategory?.REQUEST_VIOLATION || 0;
            const resV = r.summary?.byCategory?.RESPONSE_VIOLATION || 0;
            const notEval = r.summary?.byCategory?.NOT_EVALUATED || 0;
            return (
              <div key={r.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 flex flex-col sm:flex-row sm:items-center gap-4 hover:border-slate-700 transition-colors">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Link to={`/reports/${r.id}`} className="font-semibold text-white hover:text-emerald-400 truncate">{r.name}</Link>
                    <span className="text-xs text-slate-600">#{r.id}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1 font-mono truncate">{r.spec_filename} + {r.har_filename}</div>
                  <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-400">
                    <span>{r.total_operations} operations</span>
                    <span>{r.total_entries} traffic entries</span>
                    <span className="text-fuchsia-400">{gaps} doc gaps</span>
                    <span className="text-orange-400">{reqV} request violations</span>
                    <span className="text-cyan-400">{resV} response violations</span>
                    <span className="text-slate-500">{notEval} not evaluated</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-xs text-slate-500">{new Date(r.created_at).toLocaleString()}</span>
                  <Link to={`/reports/${r.id}`} className="inline-flex items-center gap-1 text-sm text-emerald-400 hover:text-emerald-300 font-medium px-3 py-1.5 rounded-md hover:bg-slate-800">
                    View <ArrowRight size={14} />
                  </Link>
                  <button
                    onClick={() => handleDelete(r.id)}
                    disabled={deletingId === r.id}
                    className="inline-flex items-center justify-center h-8 w-8 rounded-md text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                    title="Delete report"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

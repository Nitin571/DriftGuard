import { X } from 'lucide-react';
import type { Finding } from '../lib/types';
import { SeverityBadge, CategoryBadge, MethodBadge } from './Badge';

export default function EvidenceDrawer({ finding, onClose }: { finding: Finding; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-30 flex justify-end">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative w-full max-w-xl h-full bg-slate-950 border-l border-slate-800 overflow-y-auto shadow-2xl">
        <div className="sticky top-0 bg-slate-950/95 backdrop-blur border-b border-slate-800 px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1.5">
              <SeverityBadge severity={finding.severity} />
              <CategoryBadge category={finding.category} />
              {finding.method && <MethodBadge method={finding.method} />}
            </div>
            <h2 className="text-white font-semibold text-sm">{finding.type.replace(/_/g, ' ')}</h2>
            <p className="text-xs text-slate-500 font-mono mt-0.5">{finding.path_template}</p>
          </div>
          <button onClick={onClose} className="flex-shrink-0 h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-500 hover:text-white hover:bg-slate-800">
            <X size={18} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div><dt className="text-slate-500 mb-0.5">Occurrences</dt><dd className="text-slate-200 font-medium">{finding.count}</dd></div>
            <div><dt className="text-slate-500 mb-0.5">Status code</dt><dd className="text-slate-200 font-medium">{finding.status_code ?? '—'}</dd></div>
            <div><dt className="text-slate-500 mb-0.5">Param name</dt><dd className="text-slate-200 font-medium font-mono">{finding.param_name ?? '—'}</dd></div>
            <div><dt className="text-slate-500 mb-0.5">JSON path</dt><dd className="text-slate-200 font-medium font-mono truncate">{finding.json_path ?? '—'}</dd></div>
            <div><dt className="text-slate-500 mb-0.5">Expected</dt><dd className="text-slate-200 font-medium">{finding.expected ?? '—'}</dd></div>
            <div><dt className="text-slate-500 mb-0.5">Actual</dt><dd className="text-slate-200 font-medium">{finding.actual ?? '—'}</dd></div>
            <div><dt className="text-slate-500 mb-0.5">First seen</dt><dd className="text-slate-200 font-medium">{finding.first_seen ? new Date(finding.first_seen).toLocaleString() : '—'}</dd></div>
            <div><dt className="text-slate-500 mb-0.5">Last seen</dt><dd className="text-slate-200 font-medium">{finding.last_seen ? new Date(finding.last_seen).toLocaleString() : '—'}</dd></div>
          </dl>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
              Redacted evidence samples ({finding.evidence_samples?.length || 0} of {finding.count} occurrence{finding.count === 1 ? '' : 's'} stored)
            </h3>
            <div className="space-y-4">
              {(finding.evidence_samples || []).map((ev) => (
                <div key={ev.id} className="rounded-lg border border-slate-800 bg-slate-900/60 p-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                    <span className="font-mono truncate">{ev.observed_path}</span>
                    <span>{ev.observed_status ?? '—'} · {ev.captured_at ? new Date(ev.captured_at).toLocaleString() : '—'}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-slate-600 mb-1">Request</p>
                      <pre className="text-xs bg-black/40 rounded-md p-2.5 overflow-x-auto text-emerald-300/90 max-h-40 overflow-y-auto">{JSON.stringify(ev.redacted_request, null, 2)}</pre>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wide text-slate-600 mb-1">Response</p>
                      <pre className="text-xs bg-black/40 rounded-md p-2.5 overflow-x-auto text-cyan-300/90 max-h-40 overflow-y-auto">{JSON.stringify(ev.redacted_response, null, 2)}</pre>
                    </div>
                  </div>
                </div>
              ))}
              {(!finding.evidence_samples || finding.evidence_samples.length === 0) && (
                <p className="text-xs text-slate-600 italic">No evidence samples stored for this finding.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

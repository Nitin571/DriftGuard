const SEVERITY_STYLES: Record<string, string> = {
  HIGH: 'bg-red-500/15 text-red-400 ring-1 ring-red-500/40',
  MEDIUM: 'bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/40',
  LOW: 'bg-sky-500/15 text-sky-400 ring-1 ring-sky-500/40',
  INFO: 'bg-slate-500/15 text-slate-400 ring-1 ring-slate-500/40',
};

const CATEGORY_STYLES: Record<string, string> = {
  DOCUMENTATION_GAP: 'bg-fuchsia-500/15 text-fuchsia-300 ring-1 ring-fuchsia-500/30',
  REQUEST_VIOLATION: 'bg-orange-500/15 text-orange-300 ring-1 ring-orange-500/30',
  RESPONSE_VIOLATION: 'bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/30',
  NOT_EVALUATED: 'bg-slate-500/15 text-slate-300 ring-1 ring-slate-500/30',
};

export function SeverityBadge({ severity }: { severity: string }) {
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${SEVERITY_STYLES[severity] || SEVERITY_STYLES.INFO}`}>
      {severity}
    </span>
  );
}

export function CategoryBadge({ category }: { category: string }) {
  const label = category.replace(/_/g, ' ');
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold ${CATEGORY_STYLES[category] || CATEGORY_STYLES.NOT_EVALUATED}`}>
      {label}
    </span>
  );
}

export function MethodBadge({ method }: { method: string | null }) {
  if (!method) return null;
  const colors: Record<string, string> = {
    get: 'text-emerald-400 bg-emerald-500/10',
    post: 'text-blue-400 bg-blue-500/10',
    put: 'text-amber-400 bg-amber-500/10',
    patch: 'text-purple-400 bg-purple-500/10',
    delete: 'text-red-400 bg-red-500/10',
  };
  return (
    <span className={`font-mono text-xs font-bold uppercase px-1.5 py-0.5 rounded ${colors[method] || 'text-slate-400 bg-slate-500/10'}`}>
      {method}
    </span>
  );
}

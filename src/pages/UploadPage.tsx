import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileJson, FileCode2, Sparkles, Loader2 } from 'lucide-react';
import { analyze } from '../lib/api';
import { ErrorBanner } from '../components/Loading';

const MAX_SPEC_BYTES = 2 * 1024 * 1024;
const MAX_HAR_BYTES = 5 * 1024 * 1024;

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsText(file);
  });
}

export default function UploadPage() {
  const navigate = useNavigate();
  const [reportName, setReportName] = useState('');
  const [specFile, setSpecFile] = useState<File | null>(null);
  const [harFile, setHarFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ spec?: string; har?: string; name?: string }>({});
  const specInputRef = useRef<HTMLInputElement>(null);
  const harInputRef = useRef<HTMLInputElement>(null);

  function validateSpec(file: File | null): string | undefined {
    if (!file) return 'An OpenAPI file is required';
    const lower = file.name.toLowerCase();
    if (!(lower.endsWith('.yaml') || lower.endsWith('.yml') || lower.endsWith('.json'))) {
      return 'Must be .yaml, .yml, or .json';
    }
    if (file.size > MAX_SPEC_BYTES) return 'Exceeds 2MB limit';
    return undefined;
  }

  function validateHar(file: File | null): string | undefined {
    if (!file) return 'A HAR file is required';
    const lower = file.name.toLowerCase();
    if (!(lower.endsWith('.har') || lower.endsWith('.json'))) return 'Must be .har or .json';
    if (file.size > MAX_HAR_BYTES) return 'Exceeds 5MB limit';
    return undefined;
  }

  async function runAnalysis(spec: File, har: File, name: string) {
    setLoading(true);
    setError(null);
    try {
      const [specText, harText] = await Promise.all([readFileAsText(spec), readFileAsText(har)]);
      const result = await analyze({
        reportName: name || `Report — ${new Date().toLocaleString()}`,
        specText,
        specFilename: spec.name,
        harText,
        harFilename: har.name,
      });
      navigate(`/reports/${result.reportId}`);
    } catch (e: any) {
      setError(e.message || 'Analysis failed');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const specErr = validateSpec(specFile);
    const harErr = validateHar(harFile);
    setFieldErrors({ spec: specErr, har: harErr });
    if (specErr || harErr || !specFile || !harFile) return;
    await runAnalysis(specFile, harFile, reportName);
  }

  async function handleLoadDemo() {
    setLoadingDemo(true);
    setError(null);
    try {
      const [specRes, harRes] = await Promise.all([
        fetch('/fixtures/openapi.yaml'),
        fetch('/fixtures/traffic.har'),
      ]);
      const [specText, harText] = await Promise.all([specRes.text(), harRes.text()]);
      const result = await analyze({
        reportName: `TaskFlow demo — ${new Date().toLocaleTimeString()}`,
        specText,
        specFilename: 'openapi.yaml',
        harText,
        harFilename: 'traffic.har',
      });
      navigate(`/reports/${result.reportId}`);
    } catch (e: any) {
      setError(e.message || 'Could not load demo fixtures');
    } finally {
      setLoadingDemo(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto px-6 py-14">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Upload size={22} className="text-emerald-400" /> Upload &amp; analyze
        </h1>
        <p className="text-slate-400 text-sm mt-1">
          Upload an OpenAPI 3.0.x document (.yaml/.yml/.json, max 2MB) and a HAR capture (.har/.json, max 5MB).
          Both files are parsed in memory — the raw uploads are never stored, only the aggregated, redacted result.
        </p>
      </div>

      {error && <div className="mb-5"><ErrorBanner message={error} /></div>}

      <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/50 p-6">
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">Report name (optional)</label>
          <input
            type="text"
            value={reportName}
            onChange={(e) => setReportName(e.target.value)}
            placeholder="e.g. Checkout API — staging run"
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">OpenAPI document</label>
          <button
            type="button"
            onClick={() => specInputRef.current?.click()}
            className="w-full flex items-center gap-3 rounded-lg border border-dashed border-slate-700 hover:border-emerald-500/50 bg-slate-950/50 px-4 py-4 text-left transition-colors"
          >
            <FileCode2 size={20} className="text-slate-500 flex-shrink-0" />
            <span className="text-sm text-slate-300 truncate">{specFile ? specFile.name : 'Choose .yaml, .yml, or .json'}</span>
          </button>
          <input
            ref={specInputRef}
            type="file"
            accept=".yaml,.yml,.json"
            className="hidden"
            onChange={(e) => { setSpecFile(e.target.files?.[0] || null); setFieldErrors((f) => ({ ...f, spec: undefined })); }}
          />
          {fieldErrors.spec && <p className="mt-1 text-xs text-red-400">{fieldErrors.spec}</p>}
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300 mb-1.5">HAR traffic capture</label>
          <button
            type="button"
            onClick={() => harInputRef.current?.click()}
            className="w-full flex items-center gap-3 rounded-lg border border-dashed border-slate-700 hover:border-emerald-500/50 bg-slate-950/50 px-4 py-4 text-left transition-colors"
          >
            <FileJson size={20} className="text-slate-500 flex-shrink-0" />
            <span className="text-sm text-slate-300 truncate">{harFile ? harFile.name : 'Choose .har or .json'}</span>
          </button>
          <input
            ref={harInputRef}
            type="file"
            accept=".har,.json"
            className="hidden"
            onChange={(e) => { setHarFile(e.target.files?.[0] || null); setFieldErrors((f) => ({ ...f, har: undefined })); }}
          />
          {fieldErrors.har && <p className="mt-1 text-xs text-red-400">{fieldErrors.har}</p>}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 font-semibold px-5 py-2.5 rounded-lg transition-colors"
        >
          {loading ? <><Loader2 size={16} className="animate-spin" /> Analyzing…</> : 'Run drift analysis'}
        </button>
      </form>

      <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-5 flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-slate-200 flex items-center gap-1.5"><Sparkles size={14} className="text-amber-400" /> No files handy?</p>
          <p className="text-xs text-slate-500 mt-0.5">Run the sanitized "TaskFlow API" demo fixture — it exercises every finding type.</p>
        </div>
        <button
          onClick={handleLoadDemo}
          disabled={loadingDemo}
          className="flex-shrink-0 inline-flex items-center gap-2 border border-slate-700 hover:border-emerald-500/50 text-slate-200 text-sm font-medium px-4 py-2 rounded-lg transition-colors disabled:opacity-60"
        >
          {loadingDemo ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          Load demo fixtures
        </button>
      </div>
    </div>
  );
}

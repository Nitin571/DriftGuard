import supabase from './db-client.js';
import { runAnalysis } from './engine/pipeline.js';
import { ValidationError as SpecError, MAX_SPEC_BYTES } from './engine/openApiLoader.js';
import { ValidationError as HarError, MAX_HAR_BYTES } from './engine/harParser.js';

export const config = {
  api: { bodyParser: { sizeLimit: '10mb' } },
};

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const { reportName, specText, specFilename, harText, harFilename } = req.body || {};

    if (!specText || !harText) {
      return res.status(400).json({ error: 'Both an OpenAPI file and a HAR file are required' });
    }
    if (typeof specText !== 'string' || typeof harText !== 'string') {
      return res.status(400).json({ error: 'Uploaded file contents must be text' });
    }
    if (Buffer.byteLength(specText, 'utf8') > MAX_SPEC_BYTES) {
      return res.status(400).json({ error: 'OpenAPI file exceeds the 2MB size limit' });
    }
    if (Buffer.byteLength(harText, 'utf8') > MAX_HAR_BYTES) {
      return res.status(400).json({ error: 'HAR file exceeds the 5MB size limit' });
    }
    const specLower = (specFilename || '').toLowerCase();
    if (!(specLower.endsWith('.yaml') || specLower.endsWith('.yml') || specLower.endsWith('.json'))) {
      return res.status(400).json({ error: 'OpenAPI file must be .yaml, .yml, or .json' });
    }
    const harLower = (harFilename || '').toLowerCase();
    if (!(harLower.endsWith('.har') || harLower.endsWith('.json'))) {
      return res.status(400).json({ error: 'HAR file must be .har or .json' });
    }

    let result;
    try {
      result = runAnalysis({ specText, specFilename, harText, harFilename });
    } catch (e) {
      if (e instanceof SpecError || e instanceof HarError) {
        return res.status(400).json({ error: e.message });
      }
      throw e;
    }

    const { summary, findings } = result;

    // Persist report (aggregated summary only — the raw upload is never stored).
    const { data: report, error: reportErr } = await supabase
      .from('reports')
      .insert({
        name: reportName || `Report ${new Date().toISOString()}`,
        spec_filename: specFilename || null,
        har_filename: harFilename || null,
        total_operations: summary.totalOperations,
        total_entries: summary.totalEntries,
        matched_entries: summary.matchedEntries,
        unmatched_entries: summary.unmatchedEntries,
        bodies_unavailable: summary.bodiesUnavailable,
        summary,
      })
      .select()
      .single();
    if (reportErr) throw reportErr;

    let findingRows = [];
    if (findings.length > 0) {
      const toInsert = findings.map((f) => ({
        report_id: report.id,
        category: f.category,
        type: f.type,
        severity: f.severity,
        method: f.method,
        path_template: f.pathTemplate,
        status_code: f.statusCode,
        param_name: f.paramName,
        json_path: f.jsonPath,
        expected: f.expected,
        actual: f.actual,
        count: f.count,
        first_seen: f.firstSeen,
        last_seen: f.lastSeen,
      }));
      const { data: inserted, error: findErr } = await supabase.from('findings').insert(toInsert).select();
      if (findErr) throw findErr;
      findingRows = inserted;

      const evidenceRows = [];
      findingRows.forEach((row, idx) => {
        const src = findings[idx];
        for (const ev of src.evidence || []) {
          evidenceRows.push({
            finding_id: row.id,
            observed_path: ev.observedPath,
            observed_status: ev.observedStatus,
            captured_at: ev.capturedAt,
            redacted_request: ev.redactedRequest,
            redacted_response: ev.redactedResponse,
          });
        }
      });
      if (evidenceRows.length > 0) {
        const { error: evErr } = await supabase.from('evidence_samples').insert(evidenceRows);
        if (evErr) throw evErr;
      }
    }

    return res.status(201).json({ reportId: report.id, summary });
  } catch (err) {
    console.error('API error (analyze):', err);
    return res.status(500).json({ error: err.message });
  }
}

// harParser.js — defensive HAR (HTTP Archive) loader/normalizer.
// Produces a flat list of {method, path, query, status, bodies...} entries.
// Missing, empty, non-JSON, or oversized bodies are marked `available:false`
// rather than guessed at — callers must treat unavailable bodies as simply
// "nothing to check", never as a violation.

export const MAX_HAR_BYTES = 5 * 1024 * 1024; // 5MB
export const MAX_HAR_ENTRIES = 5000;
const MAX_BODY_BYTES_CHECKED = 200000;

export class ValidationError extends Error {}

function safeUrlParse(url) {
  try {
    const u = new URL(url);
    return { path: u.pathname, query: Array.from(u.searchParams.entries()).map(([name, value]) => ({ name, value })) };
  } catch {
    const qIdx = url.indexOf('?');
    if (qIdx === -1) return { path: url, query: [] };
    const path = url.slice(0, qIdx);
    const query = url.slice(qIdx + 1).split('&').filter(Boolean).map((kv) => {
      const [name, value = ''] = kv.split('=');
      try {
        return { name: decodeURIComponent(name || ''), value: decodeURIComponent(value || '') };
      } catch {
        return { name: name || '', value: value || '' };
      }
    });
    return { path, query };
  }
}

function extractBody(contentObj) {
  if (!contentObj) return { available: false, reason: 'missing' };
  if (contentObj._error) return { available: false, reason: 'har_capture_error' };
  if (contentObj.text === undefined || contentObj.text === null || contentObj.text === '') {
    return { available: false, reason: 'empty' };
  }
  if (typeof contentObj.bodySize === 'number' && contentObj.bodySize > MAX_BODY_BYTES_CHECKED) {
    return { available: false, reason: 'too_large' };
  }
  let text = contentObj.text;
  if (contentObj.encoding === 'base64') {
    try {
      text = Buffer.from(text, 'base64').toString('utf8');
    } catch {
      return { available: false, reason: 'decode_error' };
    }
  }
  const mimeType = contentObj.mimeType || '';
  if (!mimeType.includes('json')) return { available: false, reason: 'non_json_content_type', mimeType };
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { available: false, reason: 'invalid_or_truncated_json', mimeType };
  }
  return { available: true, mimeType, value: parsed };
}

function normalizeEntry(entry) {
  try {
    const req = entry.request || {};
    const res = entry.response || {};
    const { path, query } = safeUrlParse(req.url || '');
    return {
      method: (req.method || 'GET').toLowerCase(),
      path,
      query,
      status: typeof res.status === 'number' ? res.status : 0,
      requestHeaders: req.headers || [],
      responseHeaders: res.headers || [],
      requestBody: extractBody(req.postData),
      responseBody: extractBody(res.content),
      startedDateTime: entry.startedDateTime || new Date(0).toISOString(),
    };
  } catch {
    return null;
  }
}

export function parseHarText(text, filename) {
  if (typeof text !== 'string' || text.length === 0) {
    throw new ValidationError('HAR file is empty');
  }
  if (Buffer.byteLength(text, 'utf8') > MAX_HAR_BYTES) {
    throw new ValidationError('HAR file exceeds the 5MB size limit');
  }
  const lower = (filename || '').toLowerCase();
  if (!(lower.endsWith('.har') || lower.endsWith('.json'))) {
    throw new ValidationError('HAR file must be .har or .json');
  }
  let doc;
  try {
    doc = JSON.parse(text);
  } catch (e) {
    throw new ValidationError('Failed to parse HAR file: invalid JSON - ' + e.message);
  }
  const entries = doc && doc.log && doc.log.entries;
  if (!Array.isArray(entries)) {
    throw new ValidationError('HAR file is missing log.entries[]');
  }
  return entries.slice(0, MAX_HAR_ENTRIES).map(normalizeEntry).filter(Boolean);
}

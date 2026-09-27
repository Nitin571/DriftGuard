export type Category = 'DOCUMENTATION_GAP' | 'REQUEST_VIOLATION' | 'RESPONSE_VIOLATION' | 'NOT_EVALUATED';
export type Severity = 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

export interface EvidenceSample {
  id: number;
  finding_id: number;
  observed_path: string | null;
  observed_status: number | null;
  captured_at: string | null;
  redacted_request: any;
  redacted_response: any;
  created_at: string;
}

export interface Finding {
  id: number;
  report_id: number;
  category: Category;
  type: string;
  severity: Severity;
  method: string | null;
  path_template: string | null;
  status_code: number | null;
  param_name: string | null;
  json_path: string | null;
  expected: string | null;
  actual: string | null;
  count: number;
  first_seen: string | null;
  last_seen: string | null;
  created_at: string;
  evidence_samples?: EvidenceSample[];
}

export interface ReportSummary {
  totalOperations: number;
  totalEntries: number;
  matchedEntries: number;
  unmatchedEntries: number;
  bodiesUnavailable: number;
  byCategory: Record<string, number>;
  bySeverity: Record<string, number>;
}

export interface ReportListItem {
  id: number;
  name: string;
  spec_filename: string | null;
  har_filename: string | null;
  total_operations: number;
  total_entries: number;
  matched_entries: number;
  unmatched_entries: number;
  bodies_unavailable: number;
  summary: ReportSummary;
  created_at: string;
}

export interface ReportDetail extends ReportListItem {
  findings: Finding[];
}

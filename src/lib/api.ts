import type { ReportDetail, ReportListItem } from './types';

async function asJson(res: Response) {
  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const message = (data && data.error) || `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return data;
}

export async function fetchReports(): Promise<ReportListItem[]> {
  const res = await fetch('/api/reports');
  return asJson(res);
}

export async function fetchReport(id: number | string): Promise<ReportDetail> {
  const res = await fetch(`/api/report?id=${id}`);
  return asJson(res);
}

export async function deleteReport(id: number): Promise<void> {
  const res = await fetch('/api/reports', {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
  });
  await asJson(res);
}

export interface AnalyzePayload {
  reportName: string;
  specText: string;
  specFilename: string;
  harText: string;
  harFilename: string;
}

export async function analyze(payload: AnalyzePayload): Promise<{ reportId: number; summary: any }> {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return asJson(res);
}

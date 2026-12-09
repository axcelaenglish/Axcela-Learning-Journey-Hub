import { CheckpointKey, QCStatus, SheetDataset, SkillScores } from '../types/lj';
import { DEFAULT_GAS_API_URL, DEFAULT_MASTER_SHEET_ID } from '../data/mockData';

const STORAGE_KEY = 'AXCELA_GAS_API_URL';
const PORTAL_BASE_STORAGE_KEY = 'AXCELA_PORTAL_BASE_URL';
const MASTER_SHEET_STORAGE_KEY = 'AXCELA_MASTER_SHEET_ID';
const NETLIFY_URL_STORAGE_KEY = 'AXCELA_NETLIFY_SCHEDULE_URL';

export function getSavedGasUrl(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || DEFAULT_GAS_API_URL;
  } catch {
    return DEFAULT_GAS_API_URL;
  }
}

export function saveGasUrl(url: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, url.trim());
  } catch {
    // ignore storage errors
  }
}

export function getSavedMasterSheetId(): string {
  try {
    return localStorage.getItem(MASTER_SHEET_STORAGE_KEY) || DEFAULT_MASTER_SHEET_ID;
  } catch {
    return DEFAULT_MASTER_SHEET_ID;
  }
}

export function saveMasterSheetId(sheetId: string): void {
  try {
    localStorage.setItem(MASTER_SHEET_STORAGE_KEY, sheetId.trim());
  } catch {
    // ignore storage errors
  }
}

export function getSavedNetlifyUrl(): string {
  try {
    return localStorage.getItem(NETLIFY_URL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveNetlifyUrl(url: string): void {
  try {
    const cleaned = url.trim();
    if (cleaned) {
      localStorage.setItem(NETLIFY_URL_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(NETLIFY_URL_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getSavedPortalBaseUrl(): string {
  try {
    const saved = localStorage.getItem(PORTAL_BASE_STORAGE_KEY)?.trim();
    if (saved) return saved.replace(/\/+$/, '');
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    return window.location.origin.replace(/\/+$/, '');
  }
  return '';
}

export function savePortalBaseUrl(url: string): void {
  try {
    const cleaned = url.trim().replace(/\/+$/, '');
    if (cleaned) {
      localStorage.setItem(PORTAL_BASE_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(PORTAL_BASE_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function buildCleanReportUrl(baseUrl: string, reportId: string): string {
  const cleanBase = (baseUrl || getSavedPortalBaseUrl()).replace(/\/+$/, '');
  const slug = reportId.replace('_', '-');
  return `${cleanBase}/axcela-report/${encodeURIComponent(slug)}`;
}

export async function syncNetlifySchedule(params: {
  url?: string;
  rawScheduleText?: string;
}): Promise<{
  success: boolean;
  totalMappings: number;
  diagnostic?: string;
  needsManualPasteOrApi?: boolean;
  samples?: Array<{
    studentId?: string;
    classCode?: string;
    studentName?: string;
    teacherEmail?: string;
    coachEmail?: string;
  }>;
}> {
  const response = await fetch('/api/netlify/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const json = (await response.json()) as {
    success?: boolean;
    totalMappings?: number;
    diagnostic?: string;
    needsManualPasteOrApi?: boolean;
    samples?: Array<{
      studentId?: string;
      classCode?: string;
      studentName?: string;
      teacherEmail?: string;
      coachEmail?: string;
    }>;
    error?: string;
  };
  if (!response.ok && !json.needsManualPasteOrApi) {
    throw new Error(json.error || `HTTP ${response.status}`);
  }
  return {
    success: Boolean(json.success),
    totalMappings: json.totalMappings || 0,
    diagnostic: json.diagnostic,
    needsManualPasteOrApi: json.needsManualPasteOrApi,
    samples: json.samples,
  };
}

export async function fetchLiveMasterSheet(
  sheetId: string = getSavedMasterSheetId(),
  includeRecentForm = true,
  netlifyUrl: string = getSavedNetlifyUrl()
): Promise<SheetDataset> {
  const params = new URLSearchParams({
    sheetId: sheetId.trim() || DEFAULT_MASTER_SHEET_ID,
    includeRecentForm: includeRecentForm ? '1' : '0',
  });
  if (netlifyUrl.trim()) {
    params.set('netlifyUrl', netlifyUrl.trim());
  }
  const response = await fetch(`/api/sheets/sync?${params.toString()}`);
  const json = (await response.json()) as {
    success?: boolean;
    data?: SheetDataset;
    error?: string;
  };
  if (!response.ok || !json.success || !json.data) {
    throw new Error(json.error || `HTTP ${response.status}`);
  }
  return json.data;
}

async function postToGas<T>(gasUrl: string, payload: Record<string, unknown>): Promise<T> {
  // Use text/plain to avoid CORS preflight OPTIONS failure against Google Apps Script Web Apps
  const response = await fetch(gasUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

export async function fetchAllDataFromGas(gasUrl: string): Promise<SheetDataset> {
  const separator = gasUrl.includes('?') ? '&' : '?';
  const response = await fetch(`${gasUrl}${separator}action=getAllData`);
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = (await response.json()) as SheetDataset;
  if (!data || !Array.isArray(data.students) || !Array.isArray(data.reports)) {
    throw new Error('Invalid GAS payload');
  }
  return data;
}

export async function syncAndGenerateDriveViaGas(gasUrl: string): Promise<SheetDataset> {
  try {
    const res = await postToGas<{ success: boolean; data?: SheetDataset; error?: string }>(gasUrl, {
      action: 'syncAndGenerateDrive',
    });
    if (res.success && res.data) return res.data;
    throw new Error(res.error || 'Sync failed');
  } catch {
    return await fetchAllDataFromGas(gasUrl);
  }
}

export async function updateQCAndFeedbackViaGas(
  gasUrl: string,
  params: {
    reportId: string;
    studentId: string;
    checkpoint: CheckpointKey;
    strengths: string;
    improvements: string;
    qcStatus: QCStatus;
    scores: SkillScores;
  }
): Promise<{ synced: boolean; data?: SheetDataset }> {
  try {
    const res = await postToGas<{ success: boolean; data?: SheetDataset }>(gasUrl, {
      action: 'updateQCAndFeedback',
      ...params,
    });
    return { synced: Boolean(res.success), data: res.data };
  } catch {
    return { synced: false };
  }
}

export async function batchApproveQcViaGas(
  gasUrl: string,
  items: {
    reportId: string;
    studentId: string;
    checkpoint: CheckpointKey;
    qcStatus: QCStatus;
  }[]
): Promise<{ synced: boolean; data?: SheetDataset }> {
  try {
    const res = await postToGas<{ success: boolean; data?: SheetDataset }>(gasUrl, {
      action: 'batchApproveQC',
      items,
    });
    return { synced: Boolean(res.success), data: res.data };
  } catch {
    return { synced: false };
  }
}

export interface EmailOverridePayload {
  subject?: string;
  intro?: string;
  closing?: string;
  toEmail?: string;
  ccEmails?: string[];
  reportUrl?: string;
}

export async function sendEmailViaGas(
  gasUrl: string,
  params: {
    reportId?: string;
    reportIds?: string[];
    customFrontendUrl: string;
    batch?: boolean;
    customOverrides?: Record<string, EmailOverridePayload>;
  }
): Promise<{ synced: boolean; sentCount?: number; data?: SheetDataset }> {
  try {
    const action = params.reportIds?.length
      ? 'sendSelectedEmails'
      : params.batch
      ? 'batchSendEmails'
      : 'sendEmail';
    const res = await postToGas<{ success: boolean; sentCount?: number; data?: SheetDataset }>(
      gasUrl,
      {
        action,
        reportId: params.reportId,
        reportIds: params.reportIds,
        customFrontendUrl: params.customFrontendUrl,
        customOverrides: params.customOverrides,
      }
    );
    return { synced: Boolean(res.success), sentCount: res.sentCount, data: res.data };
  } catch {
    return { synced: false };
  }
}

export async function markZaloViaGas(
  gasUrl: string,
  reportId: string
): Promise<{ synced: boolean; status?: string; data?: SheetDataset }> {
  try {
    const res = await postToGas<{ success: boolean; status?: string; data?: SheetDataset }>(gasUrl, {
      action: 'markZalo',
      reportId,
    });
    return { synced: Boolean(res.success), status: res.status, data: res.data };
  } catch {
    return { synced: false };
  }
}

export async function submitEvaluationViaGas(
  gasUrl: string,
  params: {
    studentId: string;
    checkpoint: CheckpointKey;
    teacher: string;
    teacherEmail?: string;
    coachEmail?: string;
    fluency: number;
    coherence: number;
    vocabulary: number;
    grammar: number;
    pronunciation: number;
    strengths: string;
    improvements: string;
    recording: string;
  }
): Promise<{ synced: boolean; data?: SheetDataset }> {
  try {
    const res = await postToGas<{ success: boolean; data?: SheetDataset }>(gasUrl, {
      action: 'submitEvaluation',
      ...params,
    });
    return { synced: Boolean(res.success), data: res.data };
  } catch {
    return { synced: false };
  }
}

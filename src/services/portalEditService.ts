import { CheckpointKey, DetailedCriterionFeedback } from '../types/lj';
import { getLarkWebhookUrl } from './larkNotifier';
import { DEFAULT_GAS_API_URL } from '../data/mockData';

async function dispatchLarkCardViaAllChannels(
  card: Record<string, any>,
  explicitWebhookUrl?: string
): Promise<{ success: boolean; message: string }> {
  const webhookUrl = (explicitWebhookUrl || getLarkWebhookUrl() || '').trim();

  // Channel 1: Local Express / Vite proxy (/api/notify-lark — có sẵn fallback larkConfig.json trên server)
  try {
    const res = await fetch('/api/notify-lark', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ webhookUrl, card }),
    });
    if (res.ok) {
      const json = await res.json().catch(() => ({}));
      if (json.success && (!json.data?.code || json.data?.code === 0)) {
        return { success: true, message: 'Đã gửi thẻ thông báo đến nhóm Lark (Learning journey bot)!' };
      }
    }
  } catch {
    // try next channel
  }

  // Channel 2: Netlify Function (/.netlify/functions/notify-lark)
  if (webhookUrl) {
    try {
      const res = await fetch('/.netlify/functions/notify-lark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl, card }),
      });
      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        if (!json.error) {
          return { success: true, message: 'Đã gửi thẻ thông báo đến nhóm Lark qua Netlify!' };
        }
      }
    } catch {
      // try next channel
    }
  }

  // Channel 3: Google Apps Script Gateway (dùng luôn CONFIG.LARK_WEBHOOK_URL của Learning journey bot)
  try {
    const gasUrl = (
      (typeof localStorage !== 'undefined' ? localStorage.getItem('axcela_gas_api_url') : '') ||
      DEFAULT_GAS_API_URL
    ).trim();
    if (gasUrl) {
      const gasRes = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'notifyLark',
          webhookUrl,
          card,
        }),
      });
      if (gasRes.ok) {
        const json = await gasRes.json().catch(() => ({}));
        if (json.success || json.code === 0) {
          return { success: true, message: 'Đã gửi thẻ thông báo đến nhóm Lark qua Apps Script (Learning journey bot)!' };
        }
      }
    }
  } catch {
    // fall through
  }

  return {
    success: false,
    message: 'Chưa cấu hình Lark Webhook URL trong tab Setup hoặc Apps Script.',
  };
}

export type AppConfirmStatus = 'idle' | 'pending_app_team' | 'confirmed';
export type FinalTestStatus = 'passed' | 'not_passed' | 'not_attended' | 'none';

export interface FinalReportData {
  isReady: boolean; // Admin tick Ready -> hiển thị Final Report cho học viên
  finalTestStatus: FinalTestStatus;
  finalTestScoreNote?: string;
  dateFrom?: string;
  dateTo?: string;
  teacherStrengths: string;
  teacherImprovements: string;
  teacherOverall: string;
  coachStrengths: string;
  coachImprovements: string;
  coachOverall: string;
  closingNote: string;
  readyMarkedAt?: string;
}

export interface PortalEditRecord {
  fullName?: string;
  email?: string;
  startDate?: string;
  projectedEndDate?: string;
  classCode?: string;
  level?: string;
  fAttended?: number;
  fTotal?: number;
  cAttended?: number;
  cTotal?: number;
  appCompleted?: number;
  appTarget?: number;
  currentWeek?: number;
  totalWeek?: number;
  prevCriterionOverrides?: Partial<DetailedCriterionFeedback>;
  criterionOverrides?: Partial<DetailedCriterionFeedback>;
  prevScores?: Partial<Record<keyof DetailedCriterionFeedback, number>>;
  currScores?: Partial<Record<keyof DetailedCriterionFeedback, number>>;
  midtermScores?: {
    reading?: number;
    listening?: number;
    writing?: number;
    speaking?: number;
  };
  generalAttitude?: string;
  improvements?: string;
  recommendedFocus?: string;
  appConfirmStatus?: AppConfirmStatus;
  appConfirmRequestedAt?: string;
  appConfirmedAt?: string;
  appConfirmedBy?: string;
  appConfirmNote?: string;
  finalReport?: FinalReportData;
  updatedAt?: string;
}

const STORAGE_KEY = 'axcela_portal_inline_edits_v1';

export function buildPortalEditKey(
  studentId: string,
  classCode: string | undefined,
  checkpoint: CheckpointKey
): string {
  const sid = (studentId || '').trim().toUpperCase();
  const cls = (classCode || '').trim().toUpperCase();
  return cls ? `${sid}|${cls}|${checkpoint}` : `${sid}|${checkpoint}`;
}

export function loadAllPortalEditsLocal(): Record<string, PortalEditRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

export function loadPortalEditLocal(key: string): PortalEditRecord | null {
  const all = loadAllPortalEditsLocal();
  return all[key] || null;
}

export function savePortalEditLocal(key: string, patch: Partial<PortalEditRecord>): PortalEditRecord {
  const all = loadAllPortalEditsLocal();
  const merged: PortalEditRecord = {
    ...(all[key] || {}),
    ...patch,
    prevCriterionOverrides: {
      ...(all[key]?.prevCriterionOverrides || {}),
      ...(patch.prevCriterionOverrides || {}),
    },
    criterionOverrides: {
      ...(all[key]?.criterionOverrides || {}),
      ...(patch.criterionOverrides || {}),
    },
    prevScores: {
      ...(all[key]?.prevScores || {}),
      ...(patch.prevScores || {}),
    },
    currScores: {
      ...(all[key]?.currScores || {}),
      ...(patch.currScores || {}),
    },
    midtermScores: {
      ...(all[key]?.midtermScores || {}),
      ...(patch.midtermScores || {}),
    },
    updatedAt: new Date().toISOString(),
  };
  all[key] = merged;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore
  }
  return merged;
}

export async function fetchPortalEditFromServer(key: string): Promise<PortalEditRecord | null> {
  try {
    const res = await fetch(`/api/portal-edits?key=${encodeURIComponent(key)}`);
    if (!res.ok) return null;
    const json = await res.json();
    if (json.success && json.data) {
      savePortalEditLocal(key, json.data);
      return json.data as PortalEditRecord;
    }
  } catch {
    // offline fallback
  }
  return null;
}

export async function persistPortalEdit(
  key: string,
  patch: Partial<PortalEditRecord>
): Promise<PortalEditRecord> {
  const merged = savePortalEditLocal(key, patch);
  try {
    await fetch('/api/portal-edits', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, patch: merged }),
    });
  } catch {
    // local save already succeeded
  }
  return merged;
}

export async function fineTuneFieldWithGemini(params: {
  text: string;
  fieldLabel: string;
  studentName: string;
  honorific: string;
  lang: 'vi' | 'en';
  level: string;
  checkpoint: CheckpointKey;
}): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch('/api/gemini/fine-tune-field', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: controller.signal,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) {
      throw new Error(json.error || `Gemini Fine-tune lỗi (HTTP ${res.status})`);
    }
    return String(json.text || params.text);
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw new Error('Gemini phản hồi quá lâu (>30s). Vui lòng bấm thử lại!');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Tính tuần báo cáo & mốc chốt dữ liệu RS App (hết Chủ Nhật liền trước Thứ 2 của tuần hiện tại).
 * VD: Hôm nay Thứ 4 09/12/2026 -> Tuần báo cáo: Tuần 07/12/2026 -> Data chốt đến hết Chủ Nhật 06/12/2026.
 */
export function getRsAppDataCutoffInfo(now: Date = new Date()): {
  weekMondayStr: string;
  cutoffSundayStr: string;
  updatedAtStr: string;
} {
  const pad = (n: number) => String(n).padStart(2, '0');
  const fmtDate = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
  const day = now.getDay(); // 0=CN, 1=T2, ..., 6=T7
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday);
  const prevSunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 1);
  const updatedAtStr = `${pad(now.getHours())}:${pad(now.getMinutes())} · ${fmtDate(now)}`;
  return {
    weekMondayStr: fmtDate(monday),
    cutoffSundayStr: fmtDate(prevSunday),
    updatedAtStr,
  };
}

export async function sendAppConfirmRequestToLark(params: {
  studentId: string;
  studentName: string;
  classCode?: string;
  level: string;
  checkpoint: CheckpointKey;
  appCompleted: number;
  appTarget: number;
  appTeamPortalUrl: string;
  webhookUrl?: string;
}): Promise<{ success: boolean; message: string }> {
  const cutoff = getRsAppDataCutoffInfo();
  const card = {
    config: { wide_screen_mode: true },
    header: {
      title: {
        tag: 'plain_text',
        content: `📱 [NHỜ TEAM APP CONFIRM · Tuần ${cutoff.weekMondayStr}] ${params.studentName} (${params.checkpoint})`,
      },
      template: 'blue',
    },
    elements: [
      {
        tag: 'div',
        text: {
          tag: 'lark_md',
          content:
            `**🎓 Học viên:** ${params.studentName} (\`${params.studentId}\`)\n` +
            `**📚 Mã lớp / Trình độ:** ${params.classCode || 'N/A'} · ${params.level} · **${params.checkpoint}**\n` +
            `**📅 Kỳ dữ liệu:** **Tuần ${cutoff.weekMondayStr}** *(Data RS App tính đến hết Chủ Nhật **${cutoff.cutoffSundayStr}**)*\n` +
            `**📱 Số RS App hiện tại trên Portal:** **${params.appCompleted}/${params.appTarget}** bài\n` +
            `**⏰ Gửi yêu cầu lúc:** ${cutoff.updatedAtStr}\n\n` +
            `👉 Nhờ **Team App** đối chiếu số bài RS App học viên đã hoàn thành **tính đến hết Chủ Nhật ${cutoff.cutoffSundayStr}**. Nếu số bị lệch, bấm nút bên dưới để **sửa trực tiếp số đúng trên Portal và bấm Confirmed** giúp Admin nhé!`,
        },
      },
      {
        tag: 'action',
        actions: [
          {
            tag: 'button',
            text: {
              tag: 'plain_text',
              content: '✅ Mở Portal kiểm tra & Confirm số RS App',
            },
            type: 'primary',
            url: params.appTeamPortalUrl,
          },
        ],
      },
    ],
  };

  const result = await dispatchLarkCardViaAllChannels(card, params.webhookUrl);
  if (result.success) {
    return {
      success: true,
      message: `Đã gửi yêu cầu confirm số RS App (${params.appCompleted}/${params.appTarget} · chốt hết CN ${cutoff.cutoffSundayStr}) cho Team App qua Lark!`,
    };
  }
  return result;
}

export async function sendAppConfirmedNotifyToAdminLark(params: {
  studentId: string;
  studentName: string;
  classCode?: string;
  checkpoint: CheckpointKey;
  previousAppCompleted: number;
  confirmedAppCompleted: number;
  confirmedAppTarget: number;
  confirmedBy: string;
  note?: string;
  portalUrl: string;
  webhookUrl?: string;
}): Promise<{ success: boolean; message: string }> {
  const cutoff = getRsAppDataCutoffInfo();
  const changedText =
    params.previousAppCompleted !== params.confirmedAppCompleted
      ? `*(Đã cập nhật từ ${params.previousAppCompleted} → **${params.confirmedAppCompleted}**)*`
      : '*(Khớp số ban đầu)*';

  const card = {
    config: { wide_screen_mode: true },
    header: {
      title: {
        tag: 'plain_text',
        content: `✅ [TEAM APP CONFIRMED · Tuần ${cutoff.weekMondayStr}] ${params.studentName} (${params.checkpoint})`,
      },
      template: 'green',
    },
    elements: [
      {
        tag: 'div',
        text: {
          tag: 'lark_md',
          content:
            `**🎓 Học viên:** ${params.studentName} (\`${params.studentId}\`${params.classCode ? ` · ${params.classCode}` : ''})\n` +
            `**📅 Kỳ dữ liệu RS App:** **Tuần ${cutoff.weekMondayStr}** *(Chốt đến hết Chủ Nhật **${cutoff.cutoffSundayStr}**)*\n` +
            `**📱 Số RS App đã chốt:** **${params.confirmedAppCompleted}/${params.confirmedAppTarget}** ${changedText}\n` +
            `**👤 Xác nhận bởi (Team App):** ${params.confirmedBy || 'App Team'}\n` +
            `**⏰ Cập nhật lúc:** ${cutoff.updatedAtStr}\n` +
            (params.note ? `**💬 Ghi chú:** ${params.note}\n` : '') +
            `\n👉 **Admin đã có thể kiểm tra & gửi Email báo cáo cho học viên!**`,
        },
      },
      {
        tag: 'action',
        actions: [
          {
            tag: 'button',
            text: {
              tag: 'plain_text',
              content: '📧 Mở Portal kiểm tra & Gửi Email',
            },
            type: 'primary',
            url: params.portalUrl,
          },
        ],
      },
    ],
  };

  return dispatchLarkCardViaAllChannels(card, params.webhookUrl);
}

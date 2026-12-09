import { ReportRecord, StudentRecord } from '../types/lj';
import { CheckpointEligibility } from '../utils/formatters';

export type WeeklyDispatchStatus = 'not_sent' | 'sent' | 'send_later' | 'pending_update';

export interface WeeklyDispatchEntry {
  status: WeeklyDispatchStatus;
  weekStartIso: string; // YYYY-MM-DD (Thứ 2 đầu tuần, vd: 2026-12-07)
  updatedAt: string;
  note?: string;
}

export const WEEKLY_DISPATCH_META: Record<
  WeeklyDispatchStatus,
  {
    label: string;
    shortLabel: string;
    badgeClass: string;
    selectClass: string;
  }
> = {
  not_sent: {
    label: 'Chưa gửi',
    shortLabel: 'Chưa gửi',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
    selectClass: 'bg-slate-50 text-slate-700 border-slate-300',
  },
  sent: {
    label: 'Đã gửi',
    shortLabel: 'Đã gửi',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    selectClass: 'bg-emerald-50 text-emerald-800 border-emerald-300 font-semibold',
  },
  send_later: {
    label: 'Gửi sau',
    shortLabel: 'Gửi sau',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-300',
    selectClass: 'bg-sky-50 text-sky-800 border-sky-300 font-semibold',
  },
  pending_update: {
    label: 'Pending update KQ',
    shortLabel: 'Pending KQ',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-300',
    selectClass: 'bg-amber-50 text-amber-800 border-amber-300 font-semibold',
  },
};

const STORAGE_KEY = 'axcela_weekly_dispatch_map_v1';
const SYNC_EVENT = 'axcela:weekly-dispatch-changed';

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseIsoDate(iso: string): Date | null {
  if (!iso) return null;
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

export function parseFlexibleDate(raw?: string): Date | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  // ISO YYYY-MM-DD
  const iso = parseIsoDate(s);
  if (iso) return iso;
  // DD/MM/YYYY or D/M/YYYY
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (dmy) {
    const a = Number(dmy[1]);
    const b = Number(dmy[2]);
    const y = Number(dmy[3]);
    // Nếu a > 12 chắc chắn là DD/MM/YYYY; mặc định chuẩn VN DD/MM/YYYY
    const day = a > 12 ? a : b > 12 ? b : a;
    const month = a > 12 ? b : b > 12 ? a : b;
    const d = new Date(y, month - 1, day);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Lấy ngày Thứ 2 đầu tuần (00:00:00 local) của một ngày bất kỳ */
export function getWeekMonday(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay(); // 0 = CN, 1 = T2, ..., 6 = T7
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

export function getCurrentWeekMondayIso(now = new Date()): string {
  return toIsoDate(getWeekMonday(now));
}

export function shiftWeekIso(mondayIso: string, deltaWeeks: number): string {
  const base = parseIsoDate(mondayIso) || getWeekMonday(new Date());
  const shifted = new Date(base.getFullYear(), base.getMonth(), base.getDate() + deltaWeeks * 7);
  return toIsoDate(getWeekMonday(shifted));
}

export function formatViDate(date: Date): string {
  return `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)}/${date.getFullYear()}`;
}

export function formatWeekRangeLabel(mondayIso: string): string {
  const mon = parseIsoDate(mondayIso);
  if (!mon) return mondayIso;
  const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
  return `${formatViDate(mon)} – ${formatViDate(sun)}`;
}

export function formatWeekShortStart(mondayIso: string): string {
  const mon = parseIsoDate(mondayIso);
  return mon ? formatViDate(mon) : mondayIso;
}

const VI_WEEKDAYS = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

export function formatLiveTodayVi(now: Date): string {
  const weekday = VI_WEEKDAYS[now.getDay()];
  return `${weekday}, ${formatViDate(now)} · ${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
}

export function loadWeeklyDispatchMap(): Record<string, WeeklyDispatchEntry> {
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

export function saveWeeklyDispatchEntry(
  key: string,
  status: WeeklyDispatchStatus,
  weekStartIso: string,
  note?: string
): Record<string, WeeklyDispatchEntry> {
  const map = loadWeeklyDispatchMap();
  map[key] = {
    status,
    weekStartIso,
    updatedAt: new Date().toISOString(),
    note: note ?? map[key]?.note,
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(SYNC_EVENT));
    }
  } catch {
    // ignore
  }
  return map;
}

export function subscribeWeeklyDispatchChanges(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => cb();
  window.addEventListener(SYNC_EVENT, handler);
  window.addEventListener('storage', handler);
  return () => {
    window.removeEventListener(SYNC_EVENT, handler);
    window.removeEventListener('storage', handler);
  };
}

export function buildStudentDispatchKey(student: StudentRecord, nextCp?: string | null): string {
  const cp = nextCp || 'CP';
  const cls = (student.classCode || '').trim().toUpperCase();
  return cls ? `${student.studentId}|${cls}|${cp}` : `${student.studentId}|${cp}`;
}

export function buildReportDispatchKey(report: ReportRecord, student?: StudentRecord): string {
  const cls = (student?.classCode || '').trim().toUpperCase();
  return cls ? `${report.studentId}|${cls}|${report.checkpoint}` : `${report.studentId}|${report.checkpoint}`;
}

/**
 * Tính tuần đến hạn gửi Report (Thứ 2 đầu tuần ISO) cho 1 học viên dựa vào tiến độ hiện tại:
 * - Đang đến hạn (due) hoặc quá hạn (overdue) -> cần gửi đúng hạn trong TUẦN HIỆN TẠI
 * - Sắp tới (upcoming: còn 1 buổi nữa) -> lượt TUẦN TỚI (+1 tuần)
 * - Đang theo lộ trình (on_track) -> ước tính cộng số tuần còn thiếu tới mốc kế tiếp
 */
export function computeDueWeekIsoForStudent(
  student: StudentRecord,
  eligibility: CheckpointEligibility,
  now = new Date(),
  savedEntry?: WeeklyDispatchEntry
): string {
  if (savedEntry?.weekStartIso) return savedEntry.weekStartIso;

  const thisMonday = getCurrentWeekMondayIso(now);
  if (eligibility.status === 'due' || eligibility.status === 'overdue') {
    return thisMonday;
  }
  if (eligibility.status === 'upcoming') {
    return shiftWeekIso(thisMonday, 1);
  }
  if (eligibility.status === 'all_done') {
    return thisMonday;
  }

  // on_track: ước tính số buổi còn lại tới mốc kế tiếp
  const completed = student.fAttended > 0 ? student.fAttended : Math.max(0, student.currentWeek || 0);
  const total = Math.max(6, student.totalWeek || 24);
  const targetSession =
    total < 20
      ? 6
      : eligibility.nextCp === 'CP1'
        ? 6
        : eligibility.nextCp === 'CP2'
          ? 11
          : 18;
  const weeksLeft = Math.max(1, targetSession - completed);
  return shiftWeekIso(thisMonday, weeksLeft);
}

export function computeReportWeekIso(
  report: ReportRecord,
  student?: StudentRecord,
  now = new Date(),
  savedEntry?: WeeklyDispatchEntry
): string {
  if (savedEntry?.weekStartIso) return savedEntry.weekStartIso;
  const submitted = parseFlexibleDate(report.submittedAt);
  if (submitted) {
    return toIsoDate(getWeekMonday(submitted));
  }
  const cpTs = student?.checkpoints[report.checkpoint]?.timestamp;
  const parsedCp = parseFlexibleDate(cpTs);
  if (parsedCp) {
    return toIsoDate(getWeekMonday(parsedCp));
  }
  return getCurrentWeekMondayIso(now);
}

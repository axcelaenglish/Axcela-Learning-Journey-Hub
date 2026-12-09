import * as XLSX from 'xlsx';
import {
  CheckpointKey,
  CheckpointRecord,
  GenderType,
  HonorificOption,
  QCStatus,
  ReportRecord,
  SheetDataset,
  StudentRecord,
} from '../types/lj';
import { loadStudentDirectory, StudentDirectoryItem } from './studentDirectory';
import { cleanStudentFullName, inferHonorific } from '../utils/formatters';

export interface ClassAttendanceRow {
  employeeId: string;
  classId: string;
  className: string;
  studentName: string;
  entryLevel: string;
  studyLevel: string;
  startDate: string;
  totalSession: number;
  currentSession: number;
  remainSession: number;
  attended: number;
  absent: number;
  reschedule: number;
  rescheduleByTeacher: number;
  rescheduleByStudent: number;
  rescheduleByHoliday: number;
  rescheduleByAxcela: number;
}

export interface CoachAttendanceRow {
  employeeId: string;
  classId: string;
  className: string;
  studentName: string;
  entryLevel: string;
  studyLevel: string;
  startDate: string;
  totalSession: number;
  currentSession: number;
  remainSession: number;
  attended: number;
  absent: number;
  reschedule: number;
  rescheduleByCoach: number;
  rescheduleByStudent: number;
  rescheduleByHoliday: number;
  rescheduleByAxcela: number;
  attendedPlusAbsent: number;
  coachingRatio: string;
  coachingPct: string;
}

export interface TeacherFeedbackRow {
  classId: string;
  className: string;
  studentName?: string;
  teacherName?: string;
  speakingScore?: number;
  contentFeedback?: string;
  studyLevel: string;
  startDate: string;
  lesson: number;
  strengths: string;
  grammarNeedToImprove: string;
  grammarHowToImprove: string;
  pronunciationNeedToImprove: string;
  pronunciationHowToImprove: string;
  vocabulary: string;
}

export interface ActiveCourseRecord {
  studentId: string;
  studentLastName: string;
  studentFirstName: string;
  fullName: string;
  status: string;
  classId: string;
  type: string;
  classLevel: string;
  classLabel: string;
  classStart: string;
  studentEmail: string;
  programRaw: string;
  hasApp: boolean;
  programType: 'App' | 'Cam';
  totalFoundationSessions: number; // Cột L: Total Teaching
  totalCoachingSessions: number;   // Cột M: Total Coaching
  totalWeeks: number;              // Cột N: Total Week
  structure: string;
}

export const DEFAULT_ACTIVE_COURSES_SHEET_ID = '1dhrXpYo2fwofYErk_6aDbsbWTFdn3ym_DNlnugUr4KM';
export const DEFAULT_ACTIVE_COURSES_SHEET_NAME = 'active';
const ACTIVE_COURSES_STORAGE_KEY = 'axcela_active_courses_sheet_v1';

export function loadActiveCoursesCache(): { syncedAt: string; data: ActiveCourseRecord[] } {
  try {
    const raw = localStorage.getItem(ACTIVE_COURSES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.data)) {
        return { syncedAt: parsed.syncedAt || '', data: parsed.data };
      }
    }
  } catch {}
  return { syncedAt: '', data: [] };
}

export function saveActiveCoursesCache(data: ActiveCourseRecord[], syncedAt?: string): void {
  try {
    localStorage.setItem(
      ACTIVE_COURSES_STORAGE_KEY,
      JSON.stringify({ syncedAt: syncedAt || new Date().toISOString(), data })
    );
  } catch (e) {
    console.error('Failed to save active courses cache:', e);
  }
}

export async function fetchAndSyncActiveCourses(
  sheetId = DEFAULT_ACTIVE_COURSES_SHEET_ID,
  sheetName = DEFAULT_ACTIVE_COURSES_SHEET_NAME
): Promise<{ syncedAt: string; count: number; fromCache?: boolean; data: ActiveCourseRecord[] }> {
  // 1. Ưu tiên gọi backend API (/api/sheets/active-courses) để tránh CORS và có cache server
  try {
    const res = await fetch(
      `/api/sheets/active-courses?sheetId=${encodeURIComponent(sheetId)}&sheetName=${encodeURIComponent(sheetName)}`
    );
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        saveActiveCoursesCache(json.data, json.syncedAt);
        return {
          syncedAt: json.syncedAt || new Date().toISOString(),
          count: json.data.length,
          fromCache: Boolean(json.fromCache),
          data: json.data,
        };
      }
    }
  } catch {
    // fallback to direct gviz fetch
  }

  // 2. Fallback gọi trực tiếp Google Sheets gviz (dành cho static build không có server)
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
  const gvizRes = await fetch(url);
  if (!gvizRes.ok) {
    throw new Error(`Không thể kết nối Google Sheet tab '${sheetName}' (HTTP ${gvizRes.status})`);
  }
  const text = await gvizRes.text();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error(`Dữ liệu gviz từ tab '${sheetName}' không hợp lệ`);
  }
  const parsedJson = JSON.parse(text.slice(start, end + 1));
  const rows: any[] = parsedJson?.table?.rows || [];
  const cell = (row: any, idx: number): string => {
    const c = row?.c?.[idx];
    if (!c) return '';
    if (typeof c.f === 'string' && c.f.trim()) return c.f.trim();
    if (c.v === null || c.v === undefined) return '';
    return String(c.v).trim();
  };

  const data: ActiveCourseRecord[] = [];
  for (const row of rows) {
    const studentId = cell(row, 0);
    const studentLastName = cell(row, 1);
    const studentFirstName = cell(row, 2);
    const status = cell(row, 3);
    const classId = cell(row, 4);
    const type = cell(row, 5);
    const classLevel = cell(row, 6);
    const classLabel = cell(row, 7);
    const classStart = cell(row, 8);
    const studentEmail = cell(row, 9);
    const programRaw = cell(row, 10);
    const totalFoundationSessions = Number(cell(row, 11).replace(/[^\d.]/g, '')) || 0;
    const totalCoachingSessions = Number(cell(row, 12).replace(/[^\d.]/g, '')) || 0;
    const totalWeeks = Number(cell(row, 13).replace(/[^\d.]/g, '')) || 0;
    const structure = cell(row, 14);

    if (!studentId && !classId) continue;
    if (studentId.toLowerCase() === 'student_id' || classId.toLowerCase() === 'class_id') continue;

    const fullName = [studentLastName, studentFirstName].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    const hasApp = /rs\s*app/i.test(programRaw) && !/no\s*app/i.test(programRaw);

    data.push({
      studentId,
      studentLastName,
      studentFirstName,
      fullName,
      status,
      classId,
      type,
      classLevel,
      classLabel,
      classStart,
      studentEmail,
      programRaw,
      hasApp,
      programType: hasApp ? 'App' : 'Cam',
      totalFoundationSessions,
      totalCoachingSessions,
      totalWeeks,
      structure,
    });
  }

  const syncedAt = new Date().toISOString();
  saveActiveCoursesCache(data, syncedAt);
  return { syncedAt, count: data.length, fromCache: false, data };
}

export interface CoachFeedbackRow {
  classId: string;
  className: string;
  studentName?: string;
  entryLevel?: string;
  studyLevel?: string;
  startDate?: string;
  lesson?: number;
  date?: string;
  strengths?: string;
  grammarNeedToImprove?: string;
  grammarHowToImprove?: string;
  pronunciationNeedToImprove?: string;
  pronunciationHowToImprove?: string;
  vocabulary?: string;
  improvements?: string;
  coachNotes?: string;
}

export interface RawIngestionDataset {
  classAttendance: ClassAttendanceRow[];
  coachAttendance: CoachAttendanceRow[];
  coachFeedback: CoachFeedbackRow[];
  teacherFeedback: TeacherFeedbackRow[];
  lastUpdated: string;
}

const RAW_INGESTION_STORAGE_KEY = 'axcela_raw_ingestion_v1';
const APP_PROGRESS_STORAGE_KEY = 'axcela_app_progress_manual_v1';

export function getSavedAppProgressMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(APP_PROGRESS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveAppProgress(classOrStudentId: string, value: string): void {
  try {
    const current = getSavedAppProgressMap();
    current[classOrStudentId] = value.trim();
    localStorage.setItem(APP_PROGRESS_STORAGE_KEY, JSON.stringify(current));
  } catch {}
}

export function loadRawIngestionDataset(): RawIngestionDataset {
  try {
    const raw = localStorage.getItem(RAW_INGESTION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RawIngestionDataset;
      if (Array.isArray(parsed.classAttendance)) {
        return parsed;
      }
    }
  } catch {}

  // Fallback to preloaded raw files if available
  try {
    const classData = require('../data/rawClassAttendance.json') || [];
    const coachData = require('../data/rawCoachAttendance.json') || [];
    const teacherData = require('../data/rawTeacherFeedback.json') || [];
    return {
      classAttendance: classData,
      coachAttendance: coachData,
      coachFeedback: [],
      teacherFeedback: teacherData,
      lastUpdated: new Date().toISOString(),
    };
  } catch {
    return {
      classAttendance: [],
      coachAttendance: [],
      coachFeedback: [],
      teacherFeedback: [],
      lastUpdated: '',
    };
  }
}

export function saveRawIngestionDataset(dataset: RawIngestionDataset): void {
  try {
    dataset.lastUpdated = new Date().toISOString();
    localStorage.setItem(RAW_INGESTION_STORAGE_KEY, JSON.stringify(dataset));
  } catch (e) {
    console.error('Failed to save raw ingestion dataset to localStorage:', e);
  }
}

// Multi-file & Multi-tab Parser using SheetJS
export async function parseUploadedRawFiles(
  files: File[],
  existingDataset?: RawIngestionDataset
): Promise<RawIngestionDataset> {
  const result: RawIngestionDataset = existingDataset
    ? { ...existingDataset }
    : {
        classAttendance: [],
        coachAttendance: [],
        coachFeedback: [],
        teacherFeedback: [],
        lastUpdated: new Date().toISOString(),
      };

  for (const file of files) {
    const name = file.name.toLowerCase();

    if (name.endsWith('.xlsx') || name.endsWith('.xls')) {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });

      for (const sheetName of workbook.SheetNames) {
        const worksheet = workbook.Sheets[sheetName];
        const rawJson: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        if (!rawJson || rawJson.length < 2) continue;

        classifyAndIngestTable(sheetName, rawJson, result);
      }
    } else if (name.endsWith('.csv') || name.endsWith('.tsv') || name.endsWith('.txt')) {
      const text = await file.text();
      const rows = parseDelimitedText(text);
      if (rows.length >= 2) {
        classifyAndIngestTable(file.name, rows, result);
      }
    }
  }

  result.lastUpdated = new Date().toISOString();
  saveRawIngestionDataset(result);
  return result;
}

function classifyAndIngestTable(
  identifier: string,
  rows: any[][],
  target: RawIngestionDataset
) {
  const lowerId = identifier.toLowerCase();
  const headerRow = (rows[0] || []).map((c) => String(c || '').trim().toLowerCase());
  const headerStr = headerRow.join(' ');

  // 1. Class attendance (Teaching attendance / Lớp học GV)
  const isClassOrTeachingAttendance =
    (lowerId.includes('class') && lowerId.includes('attend')) ||
    (lowerId.includes('teach') && lowerId.includes('attend')) ||
    lowerId.includes('teaching attendance') ||
    lowerId.includes('class attendance') ||
    lowerId === 'teaching' ||
    lowerId === 'teaching_attendance' ||
    lowerId === 'class_attendance' ||
    lowerId === 'teacher attendance' ||
    lowerId === 'gv' ||
    (headerStr.includes('total session') && headerStr.includes('current session') && !lowerId.includes('coach') && !headerStr.includes('reschedule by coach')) ||
    (headerStr.includes('employee id') && headerStr.includes('class id') && headerStr.includes('reschedule by teacher')) ||
    (headerStr.includes('student name') && headerStr.includes('current session') && !headerStr.includes('reschedule by coach'));

  if (isClassOrTeachingAttendance) {
    target.classAttendance = parseClassAttendanceRows(rows);
    return;
  }

  // 2. Coach attendance (Huấn luyện viên)
  if (
    (lowerId.includes('coach') && lowerId.includes('attend')) ||
    lowerId === 'coach attendance' ||
    lowerId === 'coaching' ||
    headerStr.includes('reschedule by coach') ||
    (headerStr.includes('coach') && headerStr.includes('attended') && headerStr.includes('absent'))
  ) {
    target.coachAttendance = parseCoachAttendanceRows(rows);
    return;
  }

  // 3. Teacher feedback
  if (
    (lowerId.includes('teach') && lowerId.includes('feedback')) ||
    (headerStr.includes('strengths') && (headerStr.includes('language use') || headerStr.includes('pronunciation')))
  ) {
    target.teacherFeedback = parseTeacherFeedbackRows(rows);
    return;
  }

  // 4. Coach feedback
  if (
    (lowerId.includes('coach') && lowerId.includes('feedback')) ||
    (headerStr.includes('coach') && headerStr.includes('feedback'))
  ) {
    target.coachFeedback = parseCoachFeedbackRows(rows);
    return;
  }

  // Fallback by header detection
  if (headerStr.includes('language use') || headerStr.includes('pronunciation')) {
    target.teacherFeedback = parseTeacherFeedbackRows(rows);
  } else if (headerStr.includes('coach')) {
    target.coachAttendance = parseCoachAttendanceRows(rows);
  } else if (headerStr.includes('class') || headerStr.includes('teach') || headerStr.includes('session')) {
    target.classAttendance = parseClassAttendanceRows(rows);
  }
}

function parseDelimitedText(text: string): string[][] {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];
  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  return lines.map((line) => line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, '')));
}

function parseClassAttendanceRows(table: any[][]): ClassAttendanceRow[] {
  if (!table || table.length < 2) return [];
  const result: ClassAttendanceRow[] = [];

  // Detect header row (check first 3 rows)
  let headerRowIdx = 0;
  for (let r = 0; r < Math.min(3, table.length); r++) {
    const rowStr = (table[r] || []).map((c) => String(c || '').toLowerCase()).join(' ');
    if (
      rowStr.includes('class') ||
      rowStr.includes('session') ||
      rowStr.includes('student') ||
      rowStr.includes('mã lớp') ||
      rowStr.includes('học viên')
    ) {
      headerRowIdx = r;
      break;
    }
  }

  const rawHeaders = table[headerRowIdx] || [];
  const headers = rawHeaders.map((c) => String(c || '').trim().toLowerCase());

  let colEmployeeId = -1;
  let colClassId = -1;
  let colClassName = -1;
  let colStudentName = -1;
  let colEntryLevel = -1;
  let colStudyLevel = -1;
  let colStartDate = -1;
  let colTotalSession = -1; // CỘT H (Total Session: 20, 21, 24,...)
  let colCurrentSession = -1; // CỘT I (Current Session: 6, 8,...)
  let colRemainSession = -1; // CỘT J (Remain Session: 18, 16,...)
  let colAttended = -1; // CỘT K
  let colAbsent = -1; // CỘT L
  let colReschedule = -1;
  let colRescheduleTeacher = -1;
  let colRescheduleStudent = -1;
  let colRescheduleHoliday = -1;
  let colRescheduleAxcela = -1;

  // 1. First pass: High-precision matching for Cột H & Cột I
  headers.forEach((h, idx) => {
    const clean = h.replace(/[^a-z0-9\s]/g, '').trim();

    if (h.includes('employee id') || h.includes('mã nv') || h.includes('mã nhân viên')) colEmployeeId = idx;
    else if (clean === 'class id' || h.includes('mã lớp') || h === 'classid') colClassId = idx;
    else if (clean === 'class name' || h.includes('tên lớp') || h === 'classname') colClassName = idx;
    else if (clean === 'student name' || h.includes('tên học viên') || h.includes('họ và tên') || h.includes('tên hv')) colStudentName = idx;
    else if (h.includes('entry level') || h.includes('đầu vào')) colEntryLevel = idx;
    else if (h.includes('study level') || h.includes('level học')) colStudyLevel = idx;
    else if (h.includes('start date') || h.includes('ngày bắt đầu') || h.includes('khai giảng')) colStartDate = idx;

    // CỘT H: Total Session (Khóa lớp: 20, 21, 24 buổi)
    else if (
      (clean === 'total session' || clean === 'total sessions' || clean === 'tong so buoi' || clean === 'tong buoi' || clean === 'cot h') &&
      !h.includes('coach') && !h.includes('reschedule') && !h.includes('%') && !h.includes('rate')
    ) {
      colTotalSession = idx;
    }

    // CỘT I: Current Session / Completed Teaching (Số buổi thực tế đã hoàn thành)
    else if (
      (clean === 'current session' ||
        clean === 'current sessions' ||
        clean === 'completed' ||
        clean === 'completed session' ||
        clean === 'completed sessions' ||
        clean === 'completed teaching' ||
        clean === 'buoi hien tai' ||
        clean === 'da hoan thanh' ||
        clean === 'cot i') &&
      !h.includes('coach')
    ) {
      colCurrentSession = idx;
    }

    else if ((clean === 'remain session' || clean === 'remain sessions' || clean === 'con lai') && !h.includes('coach')) colRemainSession = idx;
    // CỘT K: Attended / Completed Foundation (Số buổi Foundation thực tế đã hoàn thành: 5, 6, 11, 18)
    else if (
      (clean === 'attended' ||
        clean === 'completed' ||
        clean === 'completed foundation' ||
        clean === 'completed teaching' ||
        clean === 'completed session' ||
        clean === 'completed sessions' ||
        clean === 'tham gia' ||
        clean === 'co mat' ||
        clean === 'da hoan thanh' ||
        clean === 'cot k') &&
      !h.includes('coach')
    ) {
      colAttended = idx;
    }
    else if ((clean === 'absent' || clean === 'vang') && !h.includes('coach')) colAbsent = idx;
    else if (h.includes('reschedule by teacher')) colRescheduleTeacher = idx;
    else if (h.includes('reschedule by student')) colRescheduleStudent = idx;
    else if (h.includes('reschedule by holiday')) colRescheduleHoliday = idx;
    else if (h.includes('reschedule by axcela')) colRescheduleAxcela = idx;
    else if (h.includes('reschedule')) colReschedule = idx;
  });

  // 2. Secondary fallback by column position with mathematical verification:
  // In Excel/Google Sheets, Column H (Total Session: 10, 12, 19, 20, 21, 24) = Column I (Current Session) + Column J (Remain Session)
  let detectedOffset = 1; // Default: standard Google Sheet layout with Col A (Employee ID / empty)
  for (let r = headerRowIdx + 1; r < Math.min(headerRowIdx + 15, table.length); r++) {
    const row = table[r];
    if (!row || row.length < 8) continue;
    const h1 = parseInt(row[7], 10) || 0;
    const i1 = parseInt(row[8], 10) || 0;
    const j1 = parseInt(row[9], 10) || 0;
    if (h1 >= 10 && h1 <= 36 && (i1 + j1 === h1 || (i1 > 0 && i1 <= h1))) {
      detectedOffset = 1;
      break;
    }
    const h0 = parseInt(row[6], 10) || 0;
    const i0 = parseInt(row[7], 10) || 0;
    const j0 = parseInt(row[8], 10) || 0;
    if (h0 >= 10 && h0 <= 36 && (i0 + j0 === h0 || (i0 > 0 && i0 <= h0))) {
      detectedOffset = 0;
      break;
    }
  }

  const offset = detectedOffset;

  if (colClassId === -1) colClassId = offset === 1 ? 1 : 0;
  if (colClassName === -1) colClassName = colClassId + 1;
  if (colStudentName === -1) colStudentName = colClassId + 2;
  if (colEntryLevel === -1) colEntryLevel = colClassId + 3;
  if (colStudyLevel === -1) colStudyLevel = colClassId + 4;
  if (colStartDate === -1) colStartDate = colClassId + 5;

  // Cột H = index 7 (nếu có Col A) hoặc index 6 (nếu không có Col A)
  if (colTotalSession === -1) {
    colTotalSession = offset === 1 ? 7 : 6;
  }
  // Cột I = index 8 (nếu có Col A) hoặc index 7
  if (colCurrentSession === -1) {
    colCurrentSession = offset === 1 ? 8 : 7;
  }
  // Cột J = index 9 (nếu có Col A) hoặc index 8
  if (colRemainSession === -1) {
    colRemainSession = offset === 1 ? 9 : 8;
  }
  // Cột K = index 10 (nếu có Col A) hoặc index 9
  if (colAttended === -1) {
    colAttended = offset === 1 ? 10 : 9;
  }
  // Cột L = index 11 (nếu có Col A) hoặc index 10
  if (colAbsent === -1) {
    colAbsent = offset === 1 ? 11 : 10;
  }

  for (let i = headerRowIdx + 1; i < table.length; i++) {
    const row = table[i];
    if (!row) continue;
    const classId = String(row[colClassId] || '').trim();
    if (!classId) continue;

    let total = parseInt(row[colTotalSession], 10) || 0;
    let current = parseInt(row[colCurrentSession], 10) || 0;
    let remain = parseInt(row[colRemainSession], 10) || 0;
    let att = parseInt(row[colAttended], 10);
    if (Number.isNaN(att)) {
      // Fallback trực tiếp Cột K (index 10 nếu có Col A, hoặc index 9 nếu không có Col A)
      const directK = offset === 1 ? parseInt(row[10], 10) : parseInt(row[9], 10);
      att = Number.isNaN(directK) ? 0 : directK;
    }
    let abs = parseInt(row[colAbsent], 10) || 0;

    // CRITICAL FIX: Direct extraction of Column H (index 7 or 6) and Column I (index 8 or 7)
    const directH = offset === 1 ? (parseInt(row[7], 10) || 0) : (parseInt(row[6], 10) || 0);
    const directI = offset === 1 ? (parseInt(row[8], 10) || 0) : (parseInt(row[7], 10) || 0);
    const directJ = offset === 1 ? (parseInt(row[9], 10) || 0) : (parseInt(row[8], 10) || 0);

    // Filter out Attendance % rates (80-99%) mistakenly assigned to Total
    if (directH >= 10 && directH <= 36) {
      total = directH;
    } else if (directI > 0 && directJ >= 0 && directI + directJ >= 10 && directI + directJ <= 36) {
      total = directI + directJ;
    } else if (total > 36 || total < 10) {
      total = (current > 0 && remain >= 0 && current + remain <= 36 && current + remain >= 10) ? (current + remain) : 24;
    }

    if (directI > 0 && directI <= 36) {
      current = directI;
    }
    if (directJ >= 0 && directJ <= 36) {
      remain = directJ;
    }

    // Mathematical identity guarantee: Total Session = Current Session + Remain Session
    if (remain >= 0 && current > 0 && current + remain >= 10 && current + remain <= 36) {
      total = current + remain;
    }

    result.push({
      employeeId: colEmployeeId !== -1 ? String(row[colEmployeeId] || '').trim() : '',
      classId,
      className: String(row[colClassName] || '').trim(),
      studentName: String(row[colStudentName] || '').trim(),
      entryLevel: String(row[colEntryLevel] || '').trim(),
      studyLevel: String(row[colStudyLevel] || '').trim(),
      startDate: String(row[colStartDate] || '').trim(),
      totalSession: total,
      currentSession: current,
      remainSession: remain,
      attended: att,
      absent: abs,
      reschedule: colReschedule !== -1 ? parseInt(row[colReschedule], 10) || 0 : 0,
      rescheduleByTeacher: colRescheduleTeacher !== -1 ? parseInt(row[colRescheduleTeacher], 10) || 0 : 0,
      rescheduleByStudent: colRescheduleStudent !== -1 ? parseInt(row[colRescheduleStudent], 10) || 0 : 0,
      rescheduleByHoliday: colRescheduleHoliday !== -1 ? parseInt(row[colRescheduleHoliday], 10) || 0 : 0,
      rescheduleByAxcela: colRescheduleAxcela !== -1 ? parseInt(row[colRescheduleAxcela], 10) || 0 : 0,
    });
  }
  return result;
}

function parseCoachAttendanceRows(table: any[][]): CoachAttendanceRow[] {
  if (!table || table.length < 2) return [];
  const result: CoachAttendanceRow[] = [];

  let headerRowIdx = 0;
  for (let r = 0; r < Math.min(3, table.length); r++) {
    const rowStr = (table[r] || []).map((c) => String(c || '').toLowerCase()).join(' ');
    if (rowStr.includes('coach') || rowStr.includes('session') || rowStr.includes('class')) {
      headerRowIdx = r;
      break;
    }
  }

  const headers = (table[headerRowIdx] || []).map((c) => String(c || '').trim().toLowerCase());

  let colEmployeeId = -1;
  let colClassId = -1;
  let colClassName = -1;
  let colStudentName = -1;
  let colEntryLevel = -1;
  let colStudyLevel = -1;
  let colStartDate = -1;
  let colTotalSession = -1; // Cột H
  let colCurrentSession = -1; // Cột I
  let colRemainSession = -1; // Cột J
  let colAttended = -1; // Cột K
  let colAbsent = -1; // Cột L
  let colReschedule = -1;
  let colRescheduleCoach = -1;
  let colRescheduleStudent = -1;
  let colRescheduleHoliday = -1;
  let colRescheduleAxcela = -1;

  headers.forEach((h, idx) => {
    if (h.includes('employee id') || h.includes('mã nv')) colEmployeeId = idx;
    else if (h.includes('class id') || h.includes('mã lớp') || h === 'classid') colClassId = idx;
    else if (h.includes('class name') || h.includes('tên lớp') || h === 'classname') colClassName = idx;
    else if (h.includes('student name') || h.includes('tên học viên') || h.includes('họ và tên') || h.includes('học viên')) colStudentName = idx;
    else if (h.includes('entry level')) colEntryLevel = idx;
    else if (h.includes('study level') || h === 'level') colStudyLevel = idx;
    else if (h.includes('start date') || h.includes('ngày bắt đầu')) colStartDate = idx;
    else if (h.includes('total session') || h.includes('tổng số buổi') || h === 'total' || h === 'cột h') colTotalSession = idx;
    else if (h.includes('current session') || h.includes('buổi hiện tại') || h === 'current' || h === 'cột i') colCurrentSession = idx;
    else if (h.includes('remain session') || h.includes('còn lại')) colRemainSession = idx;
    else if (h.includes('attended') || h.includes('tham gia')) colAttended = idx;
    else if (h.includes('absent') || h.includes('vắng')) colAbsent = idx;
    else if (h.includes('reschedule by coach')) colRescheduleCoach = idx;
    else if (h.includes('reschedule by student')) colRescheduleStudent = idx;
    else if (h.includes('reschedule by holiday')) colRescheduleHoliday = idx;
    else if (h.includes('reschedule by axcela')) colRescheduleAxcela = idx;
    else if (h.includes('reschedule')) colReschedule = idx;
  });

  const firstDataRow = table[headerRowIdx + 1] || [];
  const hasLeadingEmptyOrEmp = colEmployeeId !== -1 || (firstDataRow && String(firstDataRow[0] || '').trim().length === 0 && firstDataRow[1]);
  const offset = hasLeadingEmptyOrEmp ? 1 : 0;

  if (colClassId === -1) colClassId = offset === 1 ? 1 : 0;
  if (colClassName === -1) colClassName = colClassId + 1;
  if (colStudentName === -1) colStudentName = colClassId + 2;
  if (colEntryLevel === -1) colEntryLevel = colClassId + 3;
  if (colStudyLevel === -1) colStudyLevel = colClassId + 4;
  if (colStartDate === -1) colStartDate = colClassId + 5;
  if (colTotalSession === -1) colTotalSession = colClassId + 6; // Cột H
  if (colCurrentSession === -1) colCurrentSession = colClassId + 7;
  if (colRemainSession === -1) colRemainSession = colClassId + 8;
  if (colAttended === -1) colAttended = colClassId + 9;
  if (colAbsent === -1) colAbsent = colClassId + 10;

  for (let i = headerRowIdx + 1; i < table.length; i++) {
    const row = table[i];
    if (!row) continue;
    const classId = String(row[colClassId] || '').trim();
    if (!classId) continue;

    const totalSession = parseInt(row[colTotalSession], 10) || 0;
    const currentSession = parseInt(row[colCurrentSession], 10) || 0;
    const remainSession = parseInt(row[colRemainSession], 10) || 0;
    const attended = parseInt(row[colAttended], 10) || 0;
    const absent = parseInt(row[colAbsent], 10) || 0;
    const reschedule = colReschedule !== -1 ? parseInt(row[colReschedule], 10) || 0 : 0;

    const attendedPlusAbsent = attended + absent;
    const pct = totalSession > 0 ? ((attendedPlusAbsent / totalSession) * 100).toFixed(1) : '0.0';

    result.push({
      employeeId: colEmployeeId !== -1 ? String(row[colEmployeeId] || '').trim() : '',
      classId,
      className: String(row[colClassName] || '').trim(),
      studentName: String(row[colStudentName] || '').trim(),
      entryLevel: String(row[colEntryLevel] || '').trim(),
      studyLevel: String(row[colStudyLevel] || '').trim(),
      startDate: String(row[colStartDate] || '').trim(),
      totalSession,
      currentSession,
      remainSession,
      attended,
      absent,
      attendedPlusAbsent,
      coachingRatio: `${attendedPlusAbsent}/${totalSession}`,
      coachingPct: pct,
      reschedule,
      rescheduleByCoach: colRescheduleCoach !== -1 ? parseInt(row[colRescheduleCoach], 10) || 0 : 0,
      rescheduleByStudent: colRescheduleStudent !== -1 ? parseInt(row[colRescheduleStudent], 10) || 0 : 0,
      rescheduleByHoliday: colRescheduleHoliday !== -1 ? parseInt(row[colRescheduleHoliday], 10) || 0 : 0,
      rescheduleByAxcela: colRescheduleAxcela !== -1 ? parseInt(row[colRescheduleAxcela], 10) || 0 : 0,
    });
  }
  return result;
}

function parseTeacherFeedbackRows(table: any[][]): TeacherFeedbackRow[] {
  const result: TeacherFeedbackRow[] = [];
  for (let i = 1; i < table.length; i++) {
    const row = table[i];
    if (!row || !row[0]) continue;
    result.push({
      classId: String(row[0] || '').trim(),
      className: String(row[1] || '').trim(),
      studyLevel: String(row[2] || '').trim(),
      startDate: String(row[3] || '').trim(),
      lesson: parseInt(row[4], 10) || 0,
      strengths: String(row[5] || '').trim(),
      grammarNeedToImprove: String(row[6] || '').trim(),
      grammarHowToImprove: String(row[7] || '').trim(),
      pronunciationNeedToImprove: String(row[8] || '').trim(),
      pronunciationHowToImprove: String(row[9] || '').trim(),
      vocabulary: String(row[10] || '').trim(),
    });
  }
  return result;
}

function parseCoachFeedbackRows(table: any[][]): CoachFeedbackRow[] {
  if (!table || table.length < 2) return [];
  const result: CoachFeedbackRow[] = [];

  const headers = (table[0] || []).map((c) => String(c || '').trim().toLowerCase());
  const findIdx = (keywords: string[], fallback: number) => {
    const idx = headers.findIndex((h) => keywords.some((k) => h.includes(k)));
    return idx !== -1 ? idx : fallback;
  };

  const colClassId = findIdx(['class id', 'mã lớp'], 0);
  const colClassName = findIdx(['class name', 'tên lớp'], 1);
  const colStudentName = findIdx(['student name', 'tên học viên', 'học viên'], 2);
  const colEntryLevel = findIdx(['entry level'], 3);
  const colStudyLevel = findIdx(['study level'], 4);
  const colStartDate = findIdx(['start date'], 5);
  const colLesson = findIdx(['lesson', 'buổi'], 6);
  const colStrengths = findIdx(['strength'], 7);
  const colGramNeed = findIdx(['language use - need', 'grammar - need', 'grammar need'], 8);
  const colGramHow = findIdx(['language use - how', 'grammar - how', 'grammar how'], 9);
  const colPronNeed = findIdx(['pronunciation - need', 'pronunciation need'], 10);
  const colPronHow = findIdx(['pronunciation - how', 'pronunciation how'], 11);
  const colVocab = findIdx(['vocabulary', 'từ vựng'], 12);

  for (let i = 1; i < table.length; i++) {
    const row = table[i];
    if (!row || !row[colClassId]) continue;
    const classId = String(row[colClassId] || '').trim();
    if (!classId || classId.toLowerCase() === 'class id') continue;

    const gramNeed = String(row[colGramNeed] || '').trim();
    const pronNeed = String(row[colPronNeed] || '').trim();
    const vocab = String(row[colVocab] || '').trim();
    const combinedImprovements = [gramNeed, pronNeed, vocab].filter(Boolean).join(' · ');

    result.push({
      classId,
      className: String(row[colClassName] || '').trim(),
      studentName: String(row[colStudentName] || '').trim(),
      entryLevel: String(row[colEntryLevel] || '').trim(),
      studyLevel: String(row[colStudyLevel] || '').trim(),
      startDate: String(row[colStartDate] || '').trim(),
      lesson: parseInt(String(row[colLesson] || ''), 10) || 0,
      date: String(row[colStartDate] || '').trim(),
      strengths: String(row[colStrengths] || '').trim(),
      grammarNeedToImprove: gramNeed,
      grammarHowToImprove: String(row[colGramHow] || '').trim(),
      pronunciationNeedToImprove: pronNeed,
      pronunciationHowToImprove: String(row[colPronHow] || '').trim(),
      vocabulary: vocab,
      improvements: combinedImprovements,
      coachNotes: '',
    });
  }
  return result;
}

/**
 * Helper công khai cho Multi-Project Google Sheets sync:
 * Nhận các bảng 2D từ nhiều Project đang bật và parse thành RawIngestionDataset chuẩn.
 */
export function buildRawDatasetFromProjectTables(
  projectTablesList: Array<{
    classAttendance: any[][];
    coachAttendance: any[][];
    teachFeedback: any[][];
    coachFeedback: any[][];
  }>
): RawIngestionDataset {
  const classAttendance: ClassAttendanceRow[] = [];
  const coachAttendance: CoachAttendanceRow[] = [];
  const teacherFeedback: TeacherFeedbackRow[] = [];
  const coachFeedback: CoachFeedbackRow[] = [];

  for (const tables of projectTablesList) {
    if (tables.classAttendance?.length >= 2) {
      classAttendance.push(...parseClassAttendanceRows(tables.classAttendance));
    }
    if (tables.coachAttendance?.length >= 2) {
      coachAttendance.push(...parseCoachAttendanceRows(tables.coachAttendance));
    }
    if (tables.teachFeedback?.length >= 2) {
      teacherFeedback.push(...parseTeacherFeedbackRows(tables.teachFeedback));
    }
    if (tables.coachFeedback?.length >= 2) {
      coachFeedback.push(...parseCoachFeedbackRows(tables.coachFeedback));
    }
  }

  const dataset: RawIngestionDataset = {
    classAttendance,
    coachAttendance,
    teacherFeedback,
    coachFeedback,
    lastUpdated: new Date().toISOString(),
  };
  saveRawIngestionDataset(dataset);
  return dataset;
}

export type ClassProgramType = 'App' | 'Cam' | 'Internal';

const PROGRAM_TYPE_STORAGE_KEY = 'axcela_class_program_type_overrides_v1';

export function getSavedClassProgramTypeMap(): Record<string, ClassProgramType> {
  try {
    const raw = localStorage.getItem(PROGRAM_TYPE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveClassProgramType(classId: string, programType: ClassProgramType): void {
  try {
    const current = getSavedClassProgramTypeMap();
    current[classId] = programType;
    localStorage.setItem(PROGRAM_TYPE_STORAGE_KEY, JSON.stringify(current));
  } catch {}
}

/**
 * Phân định thông minh loại chương trình của lớp:
 * 1. Internal: Lớp nội bộ team đưa ra có nhãn/tên chứa "interview" hoặc "test"
 * 2. App: Lớp gồm 3 thành phần (Teacher, Coach, và App RS - Rosetta Stone) có nhãn/tên chứa "RS"
 * 3. Cam: Lớp chuẩn chỉ gồm 2 thành phần (Teacher và Coach), không có App RS
 */
export function inferClassProgramType(
  classId: string,
  className?: string,
  classLabel?: string
): ClassProgramType {
  const combined = `${classId} ${className || ''} ${classLabel || ''}`.toLowerCase();
  if (combined.includes('interview') || combined.includes('test')) {
    return 'Internal';
  }
  const rawCombined = `${classId} ${className || ''} ${classLabel || ''}`;
  if (/\bRS\b|[-_]RS\b|RS\d+|rosetta/i.test(rawCombined)) {
    return 'App';
  }
  return 'Cam';
}

export interface CheckpointMilestoneStudent {
  studentId: string;
  studentEmail?: string;
  classId: string;
  className: string;
  classLabel: string;
  programType: ClassProgramType;
  activeProgramRaw?: string;
  activeCourseMatched?: boolean;
  totalWeeks: number;
  isShortCourse: boolean;
  studentName: string;
  cleanStudentName: string;
  studyLevel: string;
  startDate: string;
  classSessionCurrent: number;
  classSessionTotal: number;
  classAttendanceRatio: string;
  coachAttended: number;
  coachAbsent: number;
  coachSessionTotal: number;
  coachingRatio: string;
  coachingPct: string;
  appProgress: string;
  checkpointType:
    | 'CP1_ALERT'
    | 'CP2_ALERT'
    | 'CP3_ALERT'
    | 'CP1_DONE'
    | 'CP2_DONE'
    | 'CP3_DONE'
    | 'OTHER';
  checkpointLabel: string;
  alertCheckpoint?: 'CP1' | 'CP2' | 'CP3';
  latestTeacherFeedback?: TeacherFeedbackRow;
  latestCoachFeedback?: CoachFeedbackRow;
  totalClasses?: number;
  classIndex?: number;
  hasMultipleClasses?: boolean;
}

function normalizeMatchText(input: string): string {
  return cleanStudentFullName(input || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function analyzeCheckpointMilestones(
  dataset: RawIngestionDataset,
  activeCoursesOverride?: ActiveCourseRecord[]
): {
  cp1Alert: CheckpointMilestoneStudent[];
  cp2Alert: CheckpointMilestoneStudent[];
  cp3Alert: CheckpointMilestoneStudent[];
  allAlerts: CheckpointMilestoneStudent[];
  cp1Done: CheckpointMilestoneStudent[];
  cp2Done: CheckpointMilestoneStudent[];
  cp3Done: CheckpointMilestoneStudent[];
  allMilestones: CheckpointMilestoneStudent[];
} {
  const appMap = getSavedAppProgressMap();
  const savedProgramMap = getSavedClassProgramTypeMap();
  const activeCourses = activeCoursesOverride ?? loadActiveCoursesCache().data;

  // Map Active Sheet (tab 'active') để đối chiếu chuẩn Cột K (RS app/No app), Cột L (Total Teaching), Cột M (Total Coaching), Cột N (Total Week)
  const activeByClassAndName = new Map<string, ActiveCourseRecord>();
  const activeByClassAndId = new Map<string, ActiveCourseRecord>();
  const activeByClassList = new Map<string, ActiveCourseRecord[]>();
  const activeByName = new Map<string, ActiveCourseRecord>();
  for (const ac of activeCourses) {
    const cid = ac.classId.toUpperCase().trim();
    const normName = normalizeMatchText(ac.fullName);
    const sid = ac.studentId.toUpperCase().trim();
    if (cid && normName) {
      activeByClassAndName.set(`${cid}|${normName}`, ac);
    }
    if (cid && sid) {
      activeByClassAndId.set(`${cid}|${sid}`, ac);
    }
    if (cid) {
      const list = activeByClassList.get(cid) || [];
      list.push(ac);
      activeByClassList.set(cid, list);
    }
    if (normName && !activeByName.has(normName)) {
      activeByName.set(normName, ac);
    }
  }

  const coachMap = new Map<string, CoachAttendanceRow>();
  const coachByClassAndName = new Map<string, CoachAttendanceRow>();
  dataset.coachAttendance.forEach((c) => {
    if (c.classId) {
      const cid = c.classId.toLowerCase().trim();
      coachMap.set(cid, c);
      const normName = normalizeMatchText(c.studentName || '');
      if (normName) {
        coachByClassAndName.set(`${cid}|${normName}`, c);
      }
    }
  });

  // Đối chiếu Master Teacher Feedback theo (Mã lớp + Tên học viên) trước, sau đó mới fallback theo Mã lớp
  const teacherFeedbackByClass = new Map<string, TeacherFeedbackRow>();
  const teacherFeedbackByClassAndName = new Map<string, TeacherFeedbackRow>();
  const teacherFeedbackAllByClass = new Map<string, TeacherFeedbackRow[]>();
  dataset.teacherFeedback.forEach((tf) => {
    const cid = tf.classId.toLowerCase().trim();
    if (!cid) return;

    const existing = teacherFeedbackByClass.get(cid);
    if (!existing || tf.lesson >= existing.lesson) {
      teacherFeedbackByClass.set(cid, tf);
    }

    const list = teacherFeedbackAllByClass.get(cid) || [];
    list.push(tf);
    teacherFeedbackAllByClass.set(cid, list);

    const tfName = normalizeMatchText(tf.studentName || '');
    if (tfName) {
      const k = `${cid}|${tfName}`;
      const ex = teacherFeedbackByClassAndName.get(k);
      if (!ex || tf.lesson >= ex.lesson) {
        teacherFeedbackByClassAndName.set(k, tf);
      }
    }
  });

  // Load danh bạ học viên để map Student ID và Email chính xác nhất
  const dirItems = loadStudentDirectory();
  const dirByClassCode = new Map<string, StudentDirectoryItem>();
  const dirByName = new Map<string, StudentDirectoryItem>();
  dirItems.forEach((d) => {
    if (d.classCode) dirByClassCode.set(d.classCode.toUpperCase().trim(), d);
    if (d.fullName) dirByName.set(normalizeMatchText(d.fullName), d);
  });

  // Đếm số lớp của mỗi học viên trong bảng để nhận diện học viên có nhiều hơn 1 lớp
  const classCountByName = new Map<string, number>();
  dataset.classAttendance.forEach((cs) => {
    const norm = normalizeMatchText(cs.studentName);
    if (norm) {
      classCountByName.set(norm, (classCountByName.get(norm) || 0) + 1);
    }
  });

  const cp1Alert: CheckpointMilestoneStudent[] = [];
  const cp2Alert: CheckpointMilestoneStudent[] = [];
  const cp3Alert: CheckpointMilestoneStudent[] = [];
  const allAlerts: CheckpointMilestoneStudent[] = [];
  const cp1Done: CheckpointMilestoneStudent[] = [];
  const cp2Done: CheckpointMilestoneStudent[] = [];
  const cp3Done: CheckpointMilestoneStudent[] = [];
  const allMilestones: CheckpointMilestoneStudent[] = [];

  for (const cs of dataset.classAttendance) {
    const key = cs.classId.toLowerCase().trim();
    const classIdUpper = cs.classId.toUpperCase().trim();
    const rawStudentName = cleanStudentFullName(cs.studentName);
    const cleanStudentName = normalizeMatchText(rawStudentName);
    const empIdUpper = (cs.employeeId || '').toUpperCase().trim();

    // 1. Đối chiếu chuẩn với tab `active` (Google Sheet nguồn chuẩn khóa học)
    const activeCandidates = activeByClassList.get(classIdUpper) || [];
    const activeCourse =
      activeByClassAndName.get(`${classIdUpper}|${cleanStudentName}`) ||
      (empIdUpper ? activeByClassAndId.get(`${classIdUpper}|${empIdUpper}`) : undefined) ||
      activeCandidates.find((ac) => {
        const acNorm = normalizeMatchText(ac.fullName);
        return acNorm && cleanStudentName && (acNorm.includes(cleanStudentName) || cleanStudentName.includes(acNorm));
      }) ||
      (activeCandidates.length === 1 ? activeCandidates[0] : undefined) ||
      activeByName.get(cleanStudentName);

    const coach =
      coachByClassAndName.get(`${key}|${cleanStudentName}`) ||
      coachMap.get(key) ||
      dataset.coachAttendance.find(
        (c) => c.studentName && cs.studentName && normalizeMatchText(c.studentName).includes(cleanStudentName)
      );

    const coachAttended = coach?.attended || 0;
    const coachAbsent = coach?.absent || 0;
    // Ưu tiên Cột M (Total coaching ss) từ tab `active`
    const coachTotal =
      (activeCourse && activeCourse.totalCoachingSessions > 0 ? activeCourse.totalCoachingSessions : 0) ||
      coach?.totalSession ||
      0;
    const coachRatio = coachTotal > 0 ? `${coachAttended + coachAbsent}/${coachTotal}` : coach ? `${coachAttended + coachAbsent}/${coach.totalSession}` : 'N/A';
    const coachPct =
      coachTotal > 0
        ? `${Math.min(100, Math.round(((coachAttended + coachAbsent) / coachTotal) * 100))}`
        : coach
          ? coach.coachingPct
          : '0.0';
    const appProg = appMap[cs.classId] || appMap[cs.studentName] || '';

    // 2. Xác định số buổi Foundation thực tế đã hoàn thành từ CỘT K (Attended / Completed) trong tab Class Attendance
    // và tổng số buổi chuẩn từ Cột L (Total foundation ss) của tab `active`
    let completedFoundation = typeof cs.attended === 'number' && !Number.isNaN(cs.attended) ? cs.attended : cs.currentSession || 0;
    let remainSession = cs.remainSession || 0;
    let totalSessionH =
      (activeCourse && activeCourse.totalFoundationSessions > 0 ? activeCourse.totalFoundationSessions : 0) ||
      cs.totalSession ||
      0;

    if (!activeCourse || activeCourse.totalFoundationSessions <= 0) {
      // Fallback logic khi chưa khớp tab `active`
      const refCurrent = cs.currentSession || completedFoundation;
      if (remainSession > 0 && refCurrent > 0 && refCurrent + remainSession >= 8 && refCurrent + remainSession <= 48) {
        totalSessionH = refCurrent + remainSession;
      } else if (totalSessionH > 48 || totalSessionH < 8) {
        if (remainSession > 0 && refCurrent > 0 && refCurrent + remainSession <= 48) {
          totalSessionH = refCurrent + remainSession;
        } else {
          totalSessionH = 24;
        }
      }
    }

    // 3. Cột N (Total week) từ tab `active` để phân loại khóa >= 20 tuần hay < 20 tuần
    const totalWeeks =
      (activeCourse && activeCourse.totalWeeks > 0 ? activeCourse.totalWeeks : 0) || totalSessionH;
    const isShortCourse = totalWeeks > 0 && totalWeeks < 20;

    const currentSession = completedFoundation;
    const classAttendanceRatio = `${completedFoundation}/${totalSessionH}`;

    // 6. Đối chiếu Master Teacher Feedback theo đúng Mã lớp + Tên học viên (để kiểm tra đã có nhận xét GV hay chưa)
    const classFeedbacks = teacherFeedbackAllByClass.get(key) || [];
    const matchedTeacherFeedback =
      teacherFeedbackByClassAndName.get(`${key}|${cleanStudentName}`) ||
      classFeedbacks
        .filter((tf) => {
          const combinedTf = normalizeMatchText(`${tf.studentName || ''} ${tf.className || ''}`);
          return cleanStudentName && combinedTf.includes(cleanStudentName);
        })
        .sort((a, b) => b.lesson - a.lesson)[0] ||
      teacherFeedbackByClass.get(key);

    const feedbackTag = matchedTeacherFeedback ? 'Đã có nhận xét GV' : 'Chưa có nhận xét GV';

    let type: CheckpointMilestoneStudent['checkpointType'] = 'OTHER';
    let label = `Completed ${completedFoundation}/${totalSessionH} (Cột K · Khóa ${totalWeeks}w)`;
    let alertCheckpoint: 'CP1' | 'CP2' | 'CP3' | undefined = undefined;

    if (isShortCourse) {
      // KHÓA DƯỚI 20 TUẦN (Cột N < 20): Chỉ làm 1 Checkpoint duy nhất:
      // Completed = 5 -> báo sắp tới CP1 | Completed >= 6 -> làm Checkpoint (đối chiếu nhận xét GV)
      if (completedFoundation === 5) {
        type = 'CP1_ALERT';
        alertCheckpoint = 'CP1';
        label = `Sắp tới CP1 (Cột K = 5 · Khóa <20w ${totalWeeks}w · Buổi 6 làm Checkpoint duy nhất)`;
      } else if (completedFoundation >= 6) {
        type = 'CP1_DONE';
        label = `Làm Checkpoint duy nhất (Cột K = ${completedFoundation}/${totalSessionH} · Khóa <20w · ${feedbackTag})`;
      }
    } else {
      // KHÓA TỪ 20 TUẦN TRỞ LÊN (Cột N >= 20):
      // Sắp tới: 5 (CP1), 10 (CP2), 17 (CP3) | Làm Checkpoint: 6 (CP1), 11 (CP2), 18+ (CP3)
      if (completedFoundation === 5) {
        type = 'CP1_ALERT';
        alertCheckpoint = 'CP1';
        label = `Sắp tới CP1 (Cột K = 5 · Buổi 6 làm CP1 · Khóa ${totalWeeks}w)`;
      } else if (completedFoundation === 10) {
        type = 'CP2_ALERT';
        alertCheckpoint = 'CP2';
        label = `Sắp tới CP2 (Cột K = 10 · Buổi 11 làm CP2 · Khóa ${totalWeeks}w)`;
      } else if (completedFoundation === 17) {
        type = 'CP3_ALERT';
        alertCheckpoint = 'CP3';
        label = `Sắp tới CP3 (Cột K = 17 · Buổi 18 làm CP3 · Khóa ${totalWeeks}w)`;
      } else if (completedFoundation === 6) {
        type = 'CP1_DONE';
        label = `Làm CP1 (Cột K = 6/${totalSessionH} · ${feedbackTag})`;
      } else if (completedFoundation === 11) {
        type = 'CP2_DONE';
        label = `Làm CP2 (Cột K = 11/${totalSessionH} · ${feedbackTag})`;
      } else if (completedFoundation >= 18) {
        type = 'CP3_DONE';
        label = `Làm CP3 (Cột K = ${completedFoundation}/${totalSessionH} · ${feedbackTag})`;
      }
    }

    // 4. Tra cứu Student ID & Email chính xác (ưu tiên tab `active` -> Danh bạ -> fallback)
    const matchedDir = dirByClassCode.get(classIdUpper) || dirByName.get(cleanStudentName);

    let studentId = activeCourse?.studentId || (cs.employeeId ? cs.employeeId.trim() : '');
    if (!studentId || studentId.toLowerCase() === 'undefined' || studentId.toLowerCase() === 'null') {
      studentId = matchedDir?.studentId || '';
    }
    if (!studentId) {
      studentId = `ST-${cs.classId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase()}`;
    }

    const studentEmail = activeCourse?.studentEmail || matchedDir?.email || '';
    const resolvedDisplayName = activeCourse?.fullName ? cleanStudentFullName(activeCourse.fullName) : rawStudentName;
    const resolvedClassLabel = activeCourse?.classLabel
      ? `${cs.classId} · ${activeCourse.classLabel}`
      : cs.className
        ? `${cs.classId} · ${cs.className}`
        : cs.classId;

    // 5. Phân định App / No App: ưu tiên ghi đè thủ công -> Cột K tab `active` (RS app / No app) -> auto-infer
    const programType: ClassProgramType =
      savedProgramMap[cs.classId] ||
      activeCourse?.programType ||
      inferClassProgramType(cs.classId, cs.className, resolvedClassLabel);

    const item: CheckpointMilestoneStudent = {
      studentId,
      studentEmail,
      classId: cs.classId,
      className: activeCourse?.classLabel || cs.className,
      classLabel: resolvedClassLabel,
      programType,
      activeProgramRaw: activeCourse?.programRaw,
      activeCourseMatched: Boolean(activeCourse),
      totalWeeks,
      isShortCourse,
      studentName: resolvedDisplayName,
      cleanStudentName: normalizeMatchText(resolvedDisplayName),
      studyLevel: activeCourse?.classLevel || cs.studyLevel,
      startDate: activeCourse?.classStart || cs.startDate,
      classSessionCurrent: currentSession,
      classSessionTotal: totalSessionH,
      classAttendanceRatio,
      coachAttended,
      coachAbsent,
      coachSessionTotal: coachTotal,
      coachingRatio: coachRatio,
      coachingPct: coachPct,
      appProgress: programType === 'App' ? appProg : '',
      checkpointType: type,
      checkpointLabel: label,
      alertCheckpoint,
      latestTeacherFeedback: matchedTeacherFeedback,
    };

    if (type === 'CP1_ALERT') {
      cp1Alert.push(item);
      allAlerts.push(item);
    } else if (type === 'CP2_ALERT') {
      cp2Alert.push(item);
      allAlerts.push(item);
    } else if (type === 'CP3_ALERT') {
      cp3Alert.push(item);
      allAlerts.push(item);
    } else if (type === 'CP1_DONE') {
      cp1Done.push(item);
    } else if (type === 'CP2_DONE') {
      cp2Done.push(item);
    } else if (type === 'CP3_DONE') {
      cp3Done.push(item);
    }

    if (type !== 'OTHER') {
      allMilestones.push(item);
    }
  }

  // SẮP XẾP & ĐẶT CÁC LỚP CỦA CÙNG MỘT HỌC VIÊN Ở GẦN NHAU (GROUPED BY STUDENT)
  const sortAndGroupStudents = (list: CheckpointMilestoneStudent[]): CheckpointMilestoneStudent[] => {
    // 1. Sort theo tên tiếng Việt của học viên, nếu cùng tên thì sắp theo Class ID
    const sorted = [...list].sort((a, b) => {
      const nameCmp = a.cleanStudentName.localeCompare(b.cleanStudentName, 'vi');
      if (nameCmp !== 0) return nameCmp;
      return a.classId.localeCompare(b.classId);
    });

    // 2. Gán thông tin số lớp (Lớp 1/2, Lớp 2/2) để người dùng theo dõi rõ rệt
    const counts: Record<string, number> = {};
    sorted.forEach((item) => {
      counts[item.cleanStudentName] = (counts[item.cleanStudentName] || 0) + 1;
    });

    const currentIdx: Record<string, number> = {};
    sorted.forEach((item) => {
      currentIdx[item.cleanStudentName] = (currentIdx[item.cleanStudentName] || 0) + 1;
      item.classIndex = currentIdx[item.cleanStudentName];
      item.totalClasses = counts[item.cleanStudentName];
      item.hasMultipleClasses = counts[item.cleanStudentName] > 1;
    });

    return sorted;
  };

  return {
    cp1Alert: sortAndGroupStudents(cp1Alert),
    cp2Alert: sortAndGroupStudents(cp2Alert),
    cp3Alert: sortAndGroupStudents(cp3Alert),
    allAlerts: sortAndGroupStudents(allAlerts),
    cp1Done: sortAndGroupStudents(cp1Done),
    cp2Done: sortAndGroupStudents(cp2Done),
    cp3Done: sortAndGroupStudents(cp3Done),
    allMilestones: sortAndGroupStudents(allMilestones),
  };
}

/**
 * Đồng bộ toàn diện dữ liệu Raw Ingestion vào Hub Dataset (Trang chủ App.tsx):
 * - Hỗ trợ đầy đủ học viên học nhiều hơn 1 lớp (tách dòng riêng biệt, giữ nguyên dữ liệu từng lớp).
 * - Tự động cập nhật StudentRecord (số buổi học F, C, App, Level, Checkpoint).
 * - Tự động tạo / cập nhật ReportRecord sẵn sàng cho Portal, Email và Zalo.
 */
export function syncRawDataToHubDataset(
  rawDataset: RawIngestionDataset,
  currentHubDataset: SheetDataset
): SheetDataset {
  const dirItems = loadStudentDirectory();
  const dirMapByClass = new Map<string, StudentDirectoryItem>();
  const dirMapByName = new Map<string, StudentDirectoryItem>();
  dirItems.forEach((d) => {
    if (d.classCode) dirMapByClass.set(d.classCode.toUpperCase().trim(), d);
    if (d.fullName) dirMapByName.set(d.fullName.toLowerCase().replace(/\s+/g, ' ').trim(), d);
  });

  const { allMilestones, allAlerts } = analyzeCheckpointMilestones(rawDataset);
  // Kết hợp cả alerts và milestones để đảm bảo mọi lớp học đều được cập nhật
  const itemMap = new Map<string, CheckpointMilestoneStudent>();
  allMilestones.forEach((m) => itemMap.set(`${m.studentId}_${m.classId}`, m));
  allAlerts.forEach((a) => {
    const k = `${a.studentId}_${a.classId}`;
    if (!itemMap.has(k)) itemMap.set(k, a);
  });

  // Khởi tạo các map của Hub hiện tại
  const studentMap = new Map<string, StudentRecord>();
  (currentHubDataset.students || []).forEach((s) => {
    // Unique key phân biệt theo Student ID + Class Code để không ghi đè khi 1 học viên có 2 lớp
    const key = s.classCode ? `${s.studentId}_${s.classCode}` : s.studentId;
    studentMap.set(key, s);
  });

  const reportMap = new Map<string, ReportRecord>();
  (currentHubDataset.reports || []).forEach((r) => {
    reportMap.set(r.reportId, r);
  });

  Array.from(itemMap.values()).forEach((item) => {
    const rawStudentName = cleanStudentFullName(item.studentName);
    const cleanName = rawStudentName.toLowerCase().replace(/\s+/g, ' ');
    const dirInfo = dirMapByClass.get(item.classId.toUpperCase().trim()) || dirMapByName.get(cleanName);

    const studentId = item.studentId || dirInfo?.studentId || `ST-${item.classId}`;
    const email = item.studentEmail || dirInfo?.email || '';
    const classCode = item.classId;
    const uniqueStudentKey = `${studentId}_${classCode}`;

    // Xác định Checkpoint áp dụng (khóa <20 tuần luôn là CP1 duy nhất)
    let cp: CheckpointKey = 'CP1';
    if (item.isShortCourse) {
      cp = 'CP1';
    } else if (item.alertCheckpoint) {
      cp = item.alertCheckpoint;
    } else if (item.checkpointType === 'CP2_DONE' || (item.classSessionCurrent >= 10 && item.classSessionCurrent < 17)) {
      cp = 'CP2';
    } else if (item.checkpointType === 'CP3_DONE' || item.classSessionCurrent >= 17) {
      cp = 'CP3';
    }

    const tf = item.latestTeacherFeedback;
    const baseScore = tf?.speakingScore || 3;
    const scores = {
      fluency: baseScore,
      coherence: baseScore,
      vocabulary: baseScore,
      grammar: baseScore,
      pronunciation: baseScore,
    };

    const compiledStrengths =
      tf?.strengths ||
      tf?.contentFeedback ||
      'Học viên hoàn thành chặng đánh giá đúng tiến độ; phản xạ giao tiếp tự tin và chủ động.';
    const improvementParts = [
      tf?.grammarNeedToImprove ? `Ngữ pháp: ${tf.grammarNeedToImprove}` : '',
      tf?.pronunciationNeedToImprove ? `Phát âm: ${tf.pronunciationNeedToImprove}` : '',
      tf?.vocabulary ? `Từ vựng: ${tf.vocabulary}` : '',
    ].filter(Boolean);
    const focusParts = [
      tf?.grammarHowToImprove ? `Cải thiện ngữ pháp: ${tf.grammarHowToImprove}` : '',
      tf?.pronunciationHowToImprove ? `Luyện phát âm: ${tf.pronunciationHowToImprove}` : '',
    ].filter(Boolean);

    const cpRecord: CheckpointRecord = {
      timestamp: item.startDate || new Date().toLocaleDateString('vi-VN'),
      teacher: tf?.teacherName || 'Axcela Teacher',
      cp,
      ...scores,
      strengths: compiledStrengths,
      improvements:
        improvementParts.join(' · ') ||
        'Tiếp tục duy trì luyện tập phản xạ và hoàn thiện cấu trúc câu đầy đủ theo hướng dẫn trên lớp.',
      recommendedFocus:
        focusParts.join(' · ') ||
        'Áp dụng công thức trả lời 2 bước và mở rộng câu trả lời với ví dụ thực tế.',
      recording: '',
      classCode,
      testType: item.studyLevel || 'CEFR',
    };

    // 1. Tạo / Cập nhật StudentRecord
    const existingStudent = studentMap.get(uniqueStudentKey);
    const isAppProgram = item.programType === 'App';
    const appTarget = isAppProgram ? 204 : 0;
    const appCompleted = isAppProgram ? (parseInt(item.appProgress, 10) || existingStudent?.appCompleted || 0) : 0;

    const resolvedStudentName = item.activeCourseMatched
      ? rawStudentName
      : dirInfo?.fullName
        ? cleanStudentFullName(dirInfo.fullName)
        : rawStudentName;
    const updatedStudent: StudentRecord = {
      studentId,
      fullName: resolvedStudentName,
      email: email || existingStudent?.email || '',
      gender: existingStudent?.gender || '',
      teacherEmail: existingStudent?.teacherEmail || '',
      coachEmail: existingStudent?.coachEmail || '',
      level: item.studyLevel || existingStudent?.level || 'CEFR-B1',
      program: item.programType,
      startDate: item.startDate || existingStudent?.startDate || '',
      currentWeek: item.classSessionCurrent,
      totalWeek: item.totalWeeks || item.classSessionTotal,
      fAttended: item.classSessionCurrent,
      fRemain: Math.max(0, item.classSessionTotal - item.classSessionCurrent),
      fTotal: item.classSessionTotal,
      cAttended: item.coachAttended,
      cRemain: Math.max(0, item.coachSessionTotal - item.coachAttended),
      cTotal: item.coachSessionTotal,
      appCompleted,
      appTarget,
      picEmail: existingStudent?.picEmail || 'academicteam@axcelavietnam.com',
      folderUrl: existingStudent?.folderUrl || '',
      classCode,
      nextAction: item.checkpointLabel,
      masterSource: 'Master Sheet',
      checkpoints: {
        ...(existingStudent?.checkpoints || {}),
        [cp]: cpRecord,
      },
    };
    studentMap.set(uniqueStudentKey, updatedStudent);

    // 2. Tạo / Cập nhật ReportRecord
    const reportId = `${studentId}_${classCode}_${cp}`;
    const existingReport = reportMap.get(reportId) || reportMap.get(`${studentId}_${cp}`);
    const updatedReport: ReportRecord = {
      reportId,
      studentId,
      fullName: resolvedStudentName,
      email: email || existingReport?.email || '',
      gender: existingStudent?.gender || '',
      honorific: existingReport?.honorific || inferHonorific(resolvedStudentName, existingStudent?.gender || ''),
      teacher: tf?.teacherName || existingReport?.teacher || 'Teacher Axcela',
      teacherEmail: existingReport?.teacherEmail || '',
      coachEmail: existingReport?.coachEmail || '',
      level: item.studyLevel || 'CEFR-B1',
      program: item.programType,
      checkpoint: cp,
      qcStatus: existingReport?.qcStatus || 'Ready for QC',
      fluency: scores.fluency,
      coherence: scores.coherence,
      vocabulary: scores.vocabulary,
      grammar: scores.grammar,
      pronunciation: scores.pronunciation,
      recordingUrl: existingReport?.recordingUrl || '',
      folderLink: existingReport?.folderLink || '',
      driveHtmlLink: existingReport?.driveHtmlLink || '',
      webLink: `/axcela-report/${studentId}-${classCode}-${cp}`,
      zaloMsg: existingReport?.zaloMsg || '',
      emailStatus: existingReport?.emailStatus || 'Not Sent',
      zaloStatus: existingReport?.zaloStatus || 'Pending',
      submittedAt: item.startDate || '',
      submissionKey: `${studentId}|${classCode}|${cp}`,
      feedbackSource: tf ? 'Teacher Form' : 'Master Sheet',
    };
    reportMap.set(reportId, updatedReport);
  });

  // Sắp xếp học viên: các lớp của cùng một học viên luôn nằm liền kề nhau
  const sortedStudents = Array.from(studentMap.values()).sort((a, b) => {
    const n = a.fullName.localeCompare(b.fullName, 'vi');
    if (n !== 0) return n;
    return (a.classCode || '').localeCompare(b.classCode || '');
  });

  const sortedReports = Array.from(reportMap.values()).sort((a, b) => {
    const n = a.fullName.localeCompare(b.fullName, 'vi');
    if (n !== 0) return n;
    return a.reportId.localeCompare(b.reportId);
  });

  return {
    students: sortedStudents,
    reports: sortedReports,
    meta: {
      syncedAt: new Date().toISOString(),
      sheetId: currentHubDataset.meta?.sheetId || '',
      masterRows: sortedStudents.length,
      feedbackRows: currentHubDataset.meta?.feedbackRows || 0,
      matchedCount: sortedReports.length,
      recentFormCount: currentHubDataset.meta?.recentFormCount || 0,
    },
  };
}


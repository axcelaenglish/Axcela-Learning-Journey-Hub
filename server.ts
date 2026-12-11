import 'dotenv/config';
import dns from 'node:dns';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

// Ưu tiên IPv4 trên macOS/Node để tránh delay DNS IPv6 khi gọi Google Gemini & Lark
dns.setDefaultResultOrder('ipv4first');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 5173;
const IS_PROD = process.env.NODE_ENV === 'production';

const DEFAULT_MASTER_SHEET_ID = '1VrHIx0_y9LPNs_gq7RukZ9LgdK0eev0Bb9qJmWMiTR4';
const DEFAULT_ACTIVE_COURSES_SHEET_ID = '1dhrXpYo2fwofYErk_6aDbsbWTFdn3ym_DNlnugUr4KM';
const DEFAULT_ACTIVE_COURSES_SHEET_NAME = 'active';
const TAB_GIDS = {
  master: '1572589990',
  teacherFeedback: '1986501619',
  student: '753316353',
  emails: '905489590',
  projectTracking: '777509430',
} as const;

const PIC_EMAIL_MAP: Record<string, string> = {
  thắng: 'thang.nt@axcelavietnam.com',
  nhi: 'nhi.nt@axcelavietnam.com',
  quyên: 'quyen.nm@axcelavietnam.com',
  hằng: 'hang.nt@axcelavietnam.com',
};

type CheckpointKey = 'CP1' | 'CP2' | 'CP3';
type QCStatus = 'Ready for QC' | 'Approved' | 'Need Revision';
type GenderType = 'male' | 'female' | '';
type HonorificOption = 'Anh' | 'Chị' | 'Bạn';

interface SkillScores {
  fluency: number;
  coherence: number;
  vocabulary: number;
  grammar: number;
  pronunciation: number;
}

interface StudentPayload {
  studentId: string;
  fullName: string;
  email: string;
  level: string;
  program?: string;
  currentWeek: number;
  totalWeek: number;
  fAttended: number;
  fTotal: number;
  cAttended: number;
  cTotal: number;
  appCompleted: number;
  appTarget: number;
  checkpoint: {
    cp: string;
    teacher: string;
    fluency: number;
    coherence: number;
    vocabulary: number;
    grammar: number;
    pronunciation: number;
    strengths: string;
    improvements: string;
    recommendedFocus?: string;
  };
}

interface CustomizeRequestBody {
  student: StudentPayload;
  honorific?: HonorificOption;
  reportUrl?: string;
  toneNote?: string;
}

interface GvizCell {
  v?: unknown;
  f?: string;
}

interface GvizResponse {
  table?: {
    cols?: Array<{ label?: string }>;
    rows?: Array<{ c?: Array<GvizCell | null> }>;
  };
}

function getFirstName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts[parts.length - 1] || fullName;
}

function normalizeName(name: string): string {
  return name
    .normalize('NFC')
    .replace(/^(n|rs)\s*-\s*/i, '')
    .replace(/\s+rs\b/gi, '')
    .replace(/group\s+[a-z0-9+]+/gi, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

interface ServerStaffItem {
  studentId?: string;
  studentName?: string;
  classLabel?: string;
  teachers: Array<{ id?: string; name: string; email: string; phone?: string }>;
  coaches: Array<{ id?: string; name: string; email: string; phone?: string }>;
}

let cachedStaffDirectory: ServerStaffItem[] = [];
try {
  const staffPath = path.resolve(__dirname, 'src', 'data', 'defaultStaffDirectory.json');
  if (fs.existsSync(staffPath)) {
    cachedStaffDirectory = JSON.parse(fs.readFileSync(staffPath, 'utf-8'));
  }
} catch {
  // ignore
}

interface ServerStudentItem {
  studentId: string;
  fullName: string;
  email: string;
  level?: string;
  classCode?: string;
  classType?: string;
  status?: string;
  startDate?: string;
}

let cachedStudentDirectory: ServerStudentItem[] = [];
try {
  const studentDirPath = path.resolve(__dirname, 'src', 'data', 'defaultStudentDirectory.json');
  if (fs.existsSync(studentDirPath)) {
    cachedStudentDirectory = JSON.parse(fs.readFileSync(studentDirPath, 'utf-8'));
  }
} catch {
  // ignore
}

function lookupStaffAssignment(studentId: string, fullName: string): ServerStaffItem | null {
  const cleanId = (studentId || '').trim().toUpperCase();
  const norm = normalizeName(fullName || '');

  if (cleanId) {
    const match = cachedStaffDirectory.find(
      (s) => s.studentId && s.studentId.trim().toUpperCase() === cleanId
    );
    if (match) return match;
  }

  if (norm) {
    const match = cachedStaffDirectory.find((s) => {
      const sName = normalizeName(s.studentName || '');
      const sLabel = normalizeName(s.classLabel || '');
      return (
        (sName && (sName === norm || norm.includes(sName) || sName.includes(norm))) ||
        (sLabel && (sLabel === norm || norm.includes(sLabel) || sLabel.includes(norm)))
      );
    });
    if (match) return match;
  }

  return null;
}

function cellVal(row: Array<GvizCell | null> | undefined, idx: number): string {
  if (!row || !row[idx]) return '';
  const cell = row[idx];
  const raw = cell?.f ?? cell?.v;
  if (raw === null || raw === undefined) return '';
  return String(raw).trim();
}

function parseIntSafe(val: string, fallback = 0): number {
  if (!val || val === '-') return fallback;
  const firstPart = val.split('/')[0].replace(/[^\d.-]/g, '');
  const num = Number.parseInt(firstPart, 10);
  return Number.isFinite(num) ? num : fallback;
}

function parseMilestone(text: string): CheckpointKey {
  const lower = text.toLowerCase();
  if (lower.includes('cp3') || lower.includes('lesson 18') || lower.includes('checkpoint 3') || lower.includes('final')) {
    return 'CP3';
  }
  if (lower.includes('cp2') || lower.includes('lesson 11') || lower.includes('mid-term') || lower.includes('midterm') || lower.includes('progress assessment')) {
    return 'CP2';
  }
  return 'CP1';
}

function inferGenderFromHints(fullName: string, feedbackText = '', explicitGender = ''): GenderType {
  const exp = explicitGender.trim().toLowerCase();
  if (exp === 'male' || exp === 'nam' || exp === 'anh') return 'male';
  if (exp === 'female' || exp === 'nữ' || exp === 'nu' || exp === 'chị') return 'female';

  // 1. Ưu tiên đại từ tiếng Anh rõ ràng trong nhận xét giáo viên (Mr./he/him vs Ms./Mrs./she/her)
  const fbLower = ` ${feedbackText.toLowerCase()} `;
  const femaleHits = (fbLower.match(/\b(chị|ms\.?|mrs\.?|she|her|herself)\b/g) || []).length;
  const maleHits = (fbLower.match(/\b(anh|mr\.?|he|him|himself)\b/g) || []).length;
  if (femaleHits > maleHits && femaleHits >= 1) return 'female';
  if (maleHits > femaleHits && maleHits >= 1) return 'male';

  // 2. Giữ dấu tiếng Việt để phân biệt chuẩn (VD: "Tiến" = Nam vs "Tiên" = Nữ, "Dũng" = Nam vs "Dung" = Nữ, "Thị Hiếu" = Nữ)
  const cleanAccented = fullName
    .replace(/^N\s*[-–—:]\s*/i, '')
    .replace(/(?:^|\s+)[\(\[\/–—\-]?\s*(RS|Cam|CAM|App|PBL|AX|1-1|1:1)\s*[\)\]]?$/i, '')
    .trim()
    .toLowerCase();
  const accParts = cleanAccented.split(/\s+/).filter(Boolean);
  const accFirst = accParts[accParts.length - 1] || '';

  // Tên đệm "Thị" gần như 100% là Nữ (vd: Trịnh Thị Hiếu, Trần Thị Mai Việt)
  if (/\bthị\b/.test(cleanAccented)) return 'female';

  // Tên riêng phân biệt theo dấu thanh
  const strictFemaleAccented = new Set([
    'tiên', 'dung', 'hương', 'giang', 'vân', 'thảo', 'hà', 'nhi', 'hạnh', 'thúy', 'thuý', 'thủy', 'thuỷ',
    'trâm', 'trang', 'quỳnh', 'ngân', 'ngọc', 'mai', 'oanh', 'duyên', 'linh', 'châu', 'uyên', 'hoa',
    'lan', 'phượng', 'nga', 'vy', 'my', 'như', 'ly', 'loan', 'sen', 'trưng', 'hằng', 'diễm', 'chi',
    'tuyết', 'nhung', 'yến', 'huyền', 'trinh', 'nguyệt', 'hiền', 'điệp', 'thương', 'hường', 'phương',
    'nhàn', 'tâm', 'thắm', 'trúc', 'tú', 'quyên', 'khuê', 'mi', 'mỹ', 'lệ', 'hồng', 'bích', 'diệp',
    'ánh', 'hân', 'thơ', 'nhã', 'kỳ', 'nghi', 'nhung', 'phụng', 'thu', 'xuân', 'yên',
  ]);
  const strictMaleAccented = new Set([
    'phong', 'tiến', 'dũng', 'quân', 'huy', 'khoa', 'nghĩa', 'khương', 'hưng', 'cường', 'thạnh',
    'thuận', 'trung', 'chính', 'toàn', 'thịnh', 'nhơn', 'duy', 'minh', 'sơn', 'tùng', 'hiển',
    'khang', 'quang', 'tuấn', 'hoàng', 'nam', 'bình', 'lộc', 'bách', 'thắng', 'đạt', 'phúc', 'kiên',
    'long', 'đức', 'hải', 'lâm', 'chiến', 'thành', 'thái', 'phước', 'hùng', 'vinh', 'bảo', 'trí',
    'quý', 'khôi', 'nguyên', 'nhật', 'phát', 'hào', 'hiếu', 'việt', 'triết', 'trường', 'thọ', 'thế',
    'sáng', 'chương', 'công', 'đạo', 'khánh', 'tài', 'tân', 'vũ', 'luân', 'nhân', 'phú', 'thiện',
    'tín', 'tình', 'tuyến', 'danh', 'ân', 'huân', 'vĩnh', 'tuân', 'kết', 'kiệt', 'bằng', 'chí',
    'cảnh', 'dương', 'giảng', 'hiệp', 'hòa', 'hoàn', 'khải', 'mạnh', 'nghiêm', 'nhật', 'phi', 'quốc',
    'sinh', 'sĩ', 'tấn', 'thạch', 'thiện', 'thuần', 'tiệp', 'trọng', 'tuệ', 'tường', 'vượng',
  ]);

  if (strictMaleAccented.has(accFirst)) return 'male';
  if (strictFemaleAccented.has(accFirst)) return 'female';

  // Tên đệm đặc trưng Nam (Văn, Đình, Đức, Quốc, Trọng, Hữu, Đăng, Bá, Mạnh, Công, Thế, Quang)
  if (/\b(văn|đình|đức|quốc|trọng|hữu|đăng|bá|mạnh|công|thế|quang|tấn|đại)\b/.test(cleanAccented)) {
    return 'male';
  }

  // Fallback không dấu nếu tên gốc bị gõ không dấu
  const norm = normalizeName(cleanAccented);
  const parts = norm.split(/\s+/).filter(Boolean);
  const first = parts[parts.length - 1] || '';
  if (/\bthi\b/.test(norm)) return 'female';
  if (/\b(van|dinh|duc|quoc|trong|huu|dang|ba|manh|cong|tan)\b/.test(norm)) return 'male';

  const maleNoAccent = new Set([
    'phong', 'quan', 'huy', 'khoa', 'nghia', 'khuong', 'hung', 'cuong', 'thanh', 'thuan', 'trung',
    'chinh', 'toan', 'thinh', 'nhon', 'duy', 'minh', 'son', 'tung', 'hien', 'khang', 'quang',
    'tuan', 'hoang', 'nam', 'binh', 'loc', 'bach', 'thang', 'dat', 'phuc', 'kien', 'long', 'duc',
    'hai', 'lam', 'chien', 'thai', 'phuoc', 'vinh', 'bao', 'tri', 'quy', 'khoi', 'nhat', 'phat',
    'hao', 'hieu', 'viet', 'triet', 'truong', 'tho', 'sang', 'chuong', 'cong', 'dao', 'khanh',
    'tai', 'tan', 'vu', 'luan', 'nhan', 'phu', 'thien', 'tin', 'danh', 'huan', 'kiet', 'manh',
  ]);
  if (maleNoAccent.has(first)) return 'male';
  return 'female';
}

function rubricTextToScore(text: string): number {
  const lower = text.toLowerCase();
  if (lower.includes('solid')) return 4.5;
  if (lower.includes('developing')) return 3.5;
  if (lower.includes('basic')) return 2.5;
  if (lower.includes('limited')) return 1.5;
  if (lower.includes('not enough')) return 1.0;
  return 0;
}

function parseScoresFromText(text: string): SkillScores | null {
  if (!text) return null;
  const fluencyM = text.match(/fluency\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
  const coherenceM = text.match(/coherence\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
  const vocabM = text.match(/vocabulary\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
  const grammarM = text.match(/grammar(?:\s*(?:&|and)\s*accuracy)?\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);
  const pronM = text.match(/pronunciation\s*[:\-]?\s*(\d+(?:\.\d+)?)/i);

  if (fluencyM || coherenceM || vocabM || grammarM || pronM) {
    return {
      fluency: fluencyM ? Math.min(5, Math.max(0, Number(fluencyM[1]))) : 3,
      coherence: coherenceM ? Math.min(5, Math.max(0, Number(coherenceM[1]))) : 3,
      vocabulary: vocabM ? Math.min(5, Math.max(0, Number(vocabM[1]))) : 3,
      grammar: grammarM ? Math.min(5, Math.max(0, Number(grammarM[1]))) : 3,
      pronunciation: pronM ? Math.min(5, Math.max(0, Number(pronM[1]))) : 3,
    };
  }
  return null;
}

function splitFeedbackSections(rawText: string): {
  strengths: string;
  improvements: string;
  recommendedFocus: string;
} {
  const cleaned = rawText.trim();
  if (!cleaned || cleaned === '0' || cleaned.toUpperCase() === 'N/A') {
    return { strengths: '', improvements: '', recommendedFocus: '' };
  }

  // Strip leading score header lines if parsing Master col[22]
  const body = cleaned
    .replace(/^(?:\d+\.\s*)?(?:Fluency|Coherence|Vocabulary|Grammar(?:\s*(?:&|and)\s*Accuracy)?|Pronunciation|Total Speaking Score|Estimated CEFR[^\n]*).*$/gim, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const strengthsMatch = body.match(
    /(?:^|\n)\s*[-*]?\s*Strengths?\s*[:\-]?\s*([\s\S]*?)(?=\n\s*[-*]?\s*(?:Areas?\s*for\s*Improvement|Improvements?|Weaknesses?|Teacher'?s?\s*Recommended\s*Focus|Recommended\s*Focus)\s*[:\-]?|$)/i
  );
  const improvementsMatch = body.match(
    /(?:^|\n)\s*[-*]?\s*(?:Areas?\s*for\s*Improvement|Improvements?|Weaknesses?)\s*[:\-]?\s*([\s\S]*?)(?=\n\s*[-*]?\s*(?:Teacher'?s?\s*Recommended\s*Focus|Recommended\s*Focus)\s*[:\-]?|$)/i
  );
  const focusMatch = body.match(
    /(?:^|\n)\s*[-*]?\s*(?:Teacher'?s?\s*)?Recommended\s*Focus\s*[:\-]?\s*([\s\S]*)$/i
  );

  const strengths = strengthsMatch?.[1]?.trim() || '';
  const improvements = improvementsMatch?.[1]?.trim() || '';
  const recommendedFocus = focusMatch?.[1]?.trim() || '';

  if (strengths || improvements || recommendedFocus) {
    const combinedImprovements = [improvements, recommendedFocus ? `Trọng tâm gợi ý: ${recommendedFocus}` : '']
      .filter(Boolean)
      .join('\n\n');
    return {
      strengths: strengths || body.slice(0, 420),
      improvements: combinedImprovements || 'Tiếp tục duy trì luyện tập đều đặn theo lộ trình của giáo viên.',
      recommendedFocus,
    };
  }

  return {
    strengths: body,
    improvements: 'Tiếp tục duy trì luyện phản xạ và sửa lỗi phát âm/ngữ pháp theo hướng dẫn trên lớp.',
    recommendedFocus: '',
  };
}

function extractTeacherFeedbackRow(row: Array<GvizCell | null> | undefined) {
  const timestamp = cellVal(row, 0);
  const teacherEmail = cellVal(row, 1);
  const teacher = cellVal(row, 2) || 'Axcela Teacher';
  const learnerName = cellVal(row, 3);
  const classCode = cellVal(row, 4);
  const testDate = cellVal(row, 5);
  const recordingRaw = cellVal(row, 6);
  const recording = recordingRaw.startsWith('http') ? recordingRaw : '';
  const milestoneRaw = cellVal(row, 7);
  const testType = cellVal(row, 8) || cellVal(row, 9);

  if (!learnerName || !milestoneRaw) return null;

  const cp = parseMilestone(milestoneRaw);

  // Locate numeric speaking block across branching columns [13, 19, 25, 28, 35, 42]
  let scores: SkillScores | null = null;
  for (const colIdx of [42, 35, 28, 25, 19, 13]) {
    const txt = cellVal(row, colIdx);
    const parsed = parseScoresFromText(txt);
    if (parsed) {
      scores = parsed;
      break;
    }
  }

  // Fallback to rubric columns (CEFR B1 [29..33], CEFR B2 [36..40], CEFR A1/A2 [43..46])
  if (!scores) {
    const rubricGroups = [
      [29, 33, 31, 29, 31],
      [36, 40, 38, 36, 38],
      [43, 46, 45, 43, 44],
    ];
    for (const [fIdx, cIdx, vIdx, gIdx, pIdx] of rubricGroups) {
      const f = rubricTextToScore(cellVal(row, fIdx));
      const p = rubricTextToScore(cellVal(row, pIdx));
      if (f > 0 || p > 0) {
        scores = {
          fluency: f || 3,
          coherence: rubricTextToScore(cellVal(row, cIdx)) || f || 3,
          vocabulary: rubricTextToScore(cellVal(row, vIdx)) || 3,
          grammar: rubricTextToScore(cellVal(row, gIdx)) || 3,
          pronunciation: p || 3,
        };
        break;
      }
    }
  }

  // Locate detailed feedback narrative across branch columns [15, 21, 27, 34, 41, 47]
  let rawFeedback = '';
  for (const colIdx of [47, 41, 34, 27, 21, 15]) {
    const txt = cellVal(row, colIdx);
    if (txt && txt !== '0' && txt.toUpperCase() !== 'N/A' && txt.length > 8) {
      rawFeedback = txt;
      break;
    }
  }

  // Cambridge R/L/W/S summary if present
  const cambridgeBits: string[] = [];
  for (const [label, idxs] of [
    ['Reading', [10, 16]],
    ['Listening', [11, 17, 23]],
    ['Writing', [12, 18, 24]],
    ['Speaking', [13, 19, 26]],
  ] as Array<[string, number[]]>) {
    for (const i of idxs) {
      const val = cellVal(row, i);
      if (val && val !== '0' && val.toUpperCase() !== 'N/A' && !val.startsWith('1. Fluency')) {
        cambridgeBits.push(`${label}: ${val}`);
        break;
      }
    }
  }

  const split = splitFeedbackSections(rawFeedback);
  const safeScores = scores || {
    fluency: 3,
    coherence: 3,
    vocabulary: 3,
    grammar: 3,
    pronunciation: 3,
  };

  return {
    timestamp: timestamp || testDate,
    teacherEmail,
    teacher,
    learnerName,
    normName: normalizeName(learnerName),
    classCode,
    testDate,
    recording,
    cp,
    testType,
    scores: safeScores,
    strengths: split.strengths || 'Học viên tham gia tích cực và thể hiện tiến bộ rõ nét qua đánh giá định kỳ.',
    improvements: split.improvements || 'Tiếp tục duy trì luyện tập phản xạ nói và ứng dụng từ vựng trong bối cảnh thực tế.',
    recommendedFocus: split.recommendedFocus,
    cambridgeSummary: cambridgeBits.join(' · '),
    rawFeedback,
  };
}

async function fetchGvizTable(sheetId: string, gid: string): Promise<GvizResponse> {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:json&gid=${encodeURIComponent(gid)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Google Sheet gviz HTTP ${res.status} for gid=${gid}`);
  }
  const text = await res.text();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error(`Invalid gviz JSON response for gid=${gid}`);
  }
  return JSON.parse(text.slice(start, end + 1)) as GvizResponse;
}

async function fetchGvizTableBySheetName(sheetId: string, sheetName: string): Promise<GvizResponse> {
  const url = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(sheetName)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Google Sheet gviz HTTP ${res.status} for sheet=${sheetName}`);
  }
  const text = await res.text();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1) {
    throw new Error(`Invalid gviz JSON response for sheet=${sheetName}`);
  }
  return JSON.parse(text.slice(start, end + 1)) as GvizResponse;
}

interface ActiveCourseSheetRow {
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
  totalFoundationSessions: number;
  totalCoachingSessions: number;
  totalWeeks: number;
  structure: string;
}

const ACTIVE_COURSES_CACHE_PATH = path.resolve(__dirname, 'src', 'data', 'activeCoursesCache.json');

function loadCachedActiveCourses(): { syncedAt: string; data: ActiveCourseSheetRow[] } | null {
  try {
    if (fs.existsSync(ACTIVE_COURSES_CACHE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(ACTIVE_COURSES_CACHE_PATH, 'utf-8'));
      if (parsed && Array.isArray(parsed.data)) {
        return parsed;
      }
    }
  } catch {
    // ignore cache read error
  }
  return null;
}

async function syncActiveCoursesSheet(
  sheetId = DEFAULT_ACTIVE_COURSES_SHEET_ID,
  sheetName = DEFAULT_ACTIVE_COURSES_SHEET_NAME
): Promise<{ syncedAt: string; sheetId: string; sheetName: string; fromCache: boolean; data: ActiveCourseSheetRow[] }> {
  const gviz = await fetchGvizTableBySheetName(sheetId, sheetName);
  const rows = gviz.table?.rows || [];
  const parsed: ActiveCourseSheetRow[] = [];

  for (const row of rows) {
    const cells = row.c || [];
    const studentId = cellVal(cells, 0).trim();
    const studentLastName = cellVal(cells, 1).trim();
    const studentFirstName = cellVal(cells, 2).trim();
    const status = cellVal(cells, 3).trim();
    const classId = cellVal(cells, 4).trim();
    const type = cellVal(cells, 5).trim();
    const classLevel = cellVal(cells, 6).trim();
    const classLabel = cellVal(cells, 7).trim();
    const classStart = cellVal(cells, 8).trim();
    const studentEmail = cellVal(cells, 9).trim();
    const programRaw = cellVal(cells, 10).trim(); // Cột K: RS app | No app
    const totalFoundationSessions = Number(cellVal(cells, 11).replace(/[^\d.]/g, '')) || 0; // Cột L: Total foundation ss (Teaching)
    const totalCoachingSessions = Number(cellVal(cells, 12).replace(/[^\d.]/g, '')) || 0;   // Cột M: Total coaching ss
    const totalWeeks = Number(cellVal(cells, 13).replace(/[^\d.]/g, '')) || 0;              // Cột N: Total week
    const structure = cellVal(cells, 14).trim();                                             // Cột O: Structure

    if (!studentId && !classId) continue;
    if (studentId.toLowerCase() === 'student_id' || classId.toLowerCase() === 'class_id') continue;

    const fullName = [studentLastName, studentFirstName].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    const hasApp = /rs\s*app/i.test(programRaw) && !/no\s*app/i.test(programRaw);

    parsed.push({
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
  try {
    fs.writeFileSync(
      ACTIVE_COURSES_CACHE_PATH,
      JSON.stringify({ syncedAt, sheetId, sheetName, data: parsed }, null, 2),
      'utf-8'
    );
  } catch {
    // ignore cache write error
  }

  return { syncedAt, sheetId, sheetName, fromCache: false, data: parsed };
}

async function syncMasterAndFeedbackDataset(sheetId: string, includeRecentForm = true) {
  const [masterRes, tfRes, studentRes, emailsRes, ptRes] = await Promise.all([
    fetchGvizTable(sheetId, TAB_GIDS.master),
    fetchGvizTable(sheetId, TAB_GIDS.teacherFeedback),
    fetchGvizTable(sheetId, TAB_GIDS.student),
    fetchGvizTable(sheetId, TAB_GIDS.emails),
    fetchGvizTable(sheetId, TAB_GIDS.projectTracking),
  ]);

  // 1. Directory from Student tab + fallback from cached Student Directory (1,174 students)
  const studentDirById = new Map<string, { fullName: string; email: string; level: string; classCode?: string }>();
  const studentDirByName = new Map<string, { studentId: string; fullName: string; email: string; level: string; classCode?: string }>();

  // Pre-fill from cachedStudentDirectory first
  for (const item of cachedStudentDirectory) {
    if (item.studentId) {
      studentDirById.set(item.studentId.toUpperCase(), {
        fullName: item.fullName,
        email: item.email,
        level: item.level || 'CEFR-B1',
        classCode: item.classCode,
      });
    }
    if (item.fullName) {
      studentDirByName.set(normalizeName(item.fullName), {
        studentId: item.studentId,
        fullName: item.fullName,
        email: item.email,
        level: item.level || 'CEFR-B1',
        classCode: item.classCode,
      });
    }
  }

  // Then override/supplement with live Student tab from Google Sheet if present
  for (const row of studentRes.table?.rows || []) {
    const sid = cellVal(row.c, 0);
    const fullName = cellVal(row.c, 1);
    const email = cellVal(row.c, 2);
    const level = cellVal(row.c, 4);
    if (sid) {
      const existing = studentDirById.get(sid.toUpperCase());
      studentDirById.set(sid.toUpperCase(), {
        fullName: fullName || existing?.fullName || '',
        email: email || existing?.email || '',
        level: level || existing?.level || 'CEFR-B1',
        classCode: existing?.classCode,
      });
    }
    if (fullName) {
      const norm = normalizeName(fullName);
      const existing = studentDirByName.get(norm);
      studentDirByName.set(norm, {
        studentId: sid || existing?.studentId || '',
        fullName,
        email: email || existing?.email || '',
        level: level || existing?.level || 'CEFR-B1',
        classCode: existing?.classCode,
      });
    }
  }

  // 2. Emails tab (Real gender, Teacher CC1, Coach CC2, Drive Link, Delivery status)
  const emailsById = new Map<string, {
    gender: GenderType;
    email: string;
    cc1: string;
    cc2: string;
    driveLink: string;
    sendStatus: string;
    dateSent: string;
  }>();
  const emailsByName = new Map<string, {
    studentId: string;
    gender: GenderType;
    email: string;
    cc1: string;
    cc2: string;
    driveLink: string;
    sendStatus: string;
    dateSent: string;
  }>();

  for (const row of emailsRes.table?.rows || []) {
    const sendStatus = cellVal(row.c, 0);
    const name = cellVal(row.c, 1);
    const rawGender = cellVal(row.c, 2).toLowerCase();
    const gender: GenderType = rawGender === 'male' ? 'male' : rawGender === 'female' ? 'female' : '';
    const email = cellVal(row.c, 3);
    const driveLink = cellVal(row.c, 7);
    const cc1 = cellVal(row.c, 8);
    const cc2 = cellVal(row.c, 9);
    const dateSent = cellVal(row.c, 10);
    const sid = cellVal(row.c, 14);
    const entry = { gender, email, cc1, cc2, driveLink, sendStatus, dateSent };
    if (sid) emailsById.set(sid.toUpperCase(), entry);
    if (name) emailsByName.set(normalizeName(name), { studentId: sid, ...entry });
  }

  // 3. Project Tracking full active roster + fallback metrics
  const ptRowsList: Array<{
    studentId: string;
    fullName: string;
    normName: string;
    level: string;
    fAttended: number;
    fRemain: number;
    cAttended: number;
    cRemain: number;
    appTarget: number;
    appCompleted: number;
    currentWeek: number;
    startDate: string;
    status: string;
    nextAction: string;
  }> = [];
  const ptByName = new Map<string, (typeof ptRowsList)[number]>();

  const estimateWeeksFromStart = (dateStr: string, fAtt: number): number => {
    const clean = dateStr.trim();
    const parts = clean.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (parts) {
      const dt = new Date(Number(parts[3]), Number(parts[2]) - 1, Number(parts[1]));
      const diffWeeks = Math.max(0, Math.round((Date.now() - dt.getTime()) / (7 * 24 * 60 * 60 * 1000)));
      if (diffWeeks > 0 && diffWeeks < 100) return Math.max(diffWeeks, fAtt);
    }
    return fAtt || 1;
  };

  for (const row of ptRes.table?.rows || []) {
    const sid = cellVal(row.c, 0);
    const fullName = cellVal(row.c, 1).replace(/^N\s*-\s*/i, '').trim();
    if (!fullName) continue;
    const startDate = cellVal(row.c, 3).trim();
    const fAttended = parseIntSafe(cellVal(row.c, 4), 0);
    const rawWeek = parseIntSafe(cellVal(row.c, 18), 0);
    const ptItem = {
      studentId: sid,
      fullName,
      normName: normalizeName(fullName),
      level: cellVal(row.c, 2) || 'CEFR-B1',
      startDate,
      fAttended,
      fRemain: parseIntSafe(cellVal(row.c, 6), 0),
      cAttended: parseIntSafe(cellVal(row.c, 7), 0),
      cRemain: parseIntSafe(cellVal(row.c, 9), 0),
      appTarget: parseIntSafe(cellVal(row.c, 10), 0),
      appCompleted: parseIntSafe(cellVal(row.c, 11), 0),
      currentWeek: rawWeek > 0 ? rawWeek : estimateWeeksFromStart(startDate, fAttended),
      status: cellVal(row.c, 20),
      nextAction: cellVal(row.c, 21),
    };
    ptRowsList.push(ptItem);
    ptByName.set(ptItem.normName, ptItem);
  }

  // 4. Parse all Teacher's Feedback submissions (bottom-up order keeps newest!)
  type ParsedTF = NonNullable<ReturnType<typeof extractTeacherFeedbackRow>>;
  const feedbackList: ParsedTF[] = [];
  const latestFeedbackByKey = new Map<string, ParsedTF>();
  for (const row of tfRes.table?.rows || []) {
    const parsed = extractTeacherFeedbackRow(row.c);
    if (!parsed) continue;
    feedbackList.push(parsed);
    latestFeedbackByKey.set(`${parsed.normName}|${parsed.cp}`, parsed);
  }

  // 5. Merge Master rows into Students & Reports
  const studentMap = new Map<string, any>();
  const reportList: any[] = [];
  const coveredKeys = new Set<string>();
  let matchedCount = 0;

  for (const row of masterRes.table?.rows || []) {
    const journeyText = cellVal(row.c, 0);
    const currentWeek = parseIntSafe(cellVal(row.c, 1), 6);
    const programRaw = cellVal(row.c, 2) || 'App';
    const studentId = cellVal(row.c, 4);
    const rawFullName = cellVal(row.c, 5);
    if (!studentId || !rawFullName) continue;

    const fullName = rawFullName.replace(/^N\s*-\s*/i, '').trim();
    const norm = normalizeName(fullName);
    const level = cellVal(row.c, 6) || 'CEFR-B1';
    const startDate = cellVal(row.c, 7);
    const fAttended = parseIntSafe(cellVal(row.c, 8), 0);
    const fRemain = parseIntSafe(cellVal(row.c, 10), 0);
    const cAttended = parseIntSafe(cellVal(row.c, 11), 0);
    const cRemain = parseIntSafe(cellVal(row.c, 13), 0);
    const appTarget = parseIntSafe(cellVal(row.c, 14), programRaw.toLowerCase().includes('cam') ? 0 : 160);
    const appCompleted = parseIntSafe(cellVal(row.c, 15), 0);
    const totalWeek = parseIntSafe(cellVal(row.c, 18), 24) || 24;
    const masterFeedbackCol = cellVal(row.c, 22);
    const picName = cellVal(row.c, 23);
    const statusOld = cellVal(row.c, 24);
    const statusNew = cellVal(row.c, 26);
    const inputDate = cellVal(row.c, 27);

    const cp = parseMilestone(journeyText || 'CP1');
    const feedbackKey = `${norm}|${cp}`;
    coveredKeys.add(feedbackKey);

    const matchedTf = latestFeedbackByKey.get(feedbackKey);
    if (matchedTf) matchedCount += 1;

    const dirInfo = studentDirById.get(studentId.toUpperCase()) || studentDirByName.get(norm);
    const emailTabInfo = emailsById.get(studentId.toUpperCase()) || emailsByName.get(norm);
    const ptInfo = ptByName.get(norm);

    const combinedTextHint = `${matchedTf?.rawFeedback || ''} ${masterFeedbackCol}`;
    const gender = inferGenderFromHints(fullName, combinedTextHint, emailTabInfo?.gender || '');
    const honorific: HonorificOption = gender === 'male' ? 'Anh' : 'Chị';

    const studentEmail = dirInfo?.email || emailTabInfo?.email || '';
    const picKey = picName.replace(/^@/, '').trim().toLowerCase();
    const picEmail = PIC_EMAIL_MAP[picKey] || 'academicteam@axcelavietnam.com';
    const staffMatch = lookupStaffAssignment(studentId, fullName);
    const teacherEmail =
      emailTabInfo?.cc1 ||
      matchedTf?.teacherEmail ||
      staffMatch?.teachers?.[0]?.email ||
      '';
    const coachEmail =
      emailTabInfo?.cc2 ||
      staffMatch?.coaches?.[0]?.email ||
      (picEmail !== teacherEmail ? picEmail : '');

    // Build checkpoint from Teacher's Feedback first, fallback to Master col[22]
    const masterScores = parseScoresFromText(masterFeedbackCol);
    const masterSplit = splitFeedbackSections(masterFeedbackCol);

    const cpScores: SkillScores = matchedTf?.scores || masterScores || {
      fluency: 3.0,
      coherence: 3.0,
      vocabulary: 3.0,
      grammar: 3.0,
      pronunciation: 3.0,
    };

    const strengths =
      matchedTf?.strengths ||
      masterSplit.strengths ||
      'Học viên hoàn thành chặng đánh giá đúng tiến độ; đang chờ cập nhật nhận xét chi tiết từ giáo viên.';
    const improvements =
      matchedTf?.improvements ||
      masterSplit.improvements ||
      'Tiếp tục duy trì lịch học Foundation, Coaching 1-1 và bài tập App hàng tuần.';

    const hasEvaluation = Boolean(matchedTf || masterFeedbackCol);
    const checkpointObj = hasEvaluation
      ? {
          timestamp: matchedTf?.timestamp || inputDate || startDate,
          teacher: matchedTf?.teacher || (picName ? `GV / PIC ${picName}` : 'Axcela Teacher'),
          teacherEmail: matchedTf?.teacherEmail || teacherEmail,
          cp,
          ...cpScores,
          strengths,
          improvements,
          recommendedFocus: matchedTf?.recommendedFocus || masterSplit.recommendedFocus || '',
          recording: matchedTf?.recording || '',
          classCode: matchedTf?.classCode || '',
          testType: matchedTf?.testType || level,
          cambridgeSummary: matchedTf?.cambridgeSummary || '',
        }
      : undefined;

    const existingStudent = studentMap.get(studentId);
    const mergedCheckpoints = {
      ...(existingStudent?.checkpoints || {}),
      ...(checkpointObj ? { [cp]: checkpointObj } : {}),
    };

    const studentObj = {
      studentId,
      fullName,
      email: studentEmail,
      gender,
      teacherEmail,
      coachEmail,
      level,
      program: programRaw,
      startDate,
      currentWeek,
      totalWeek,
      fAttended,
      fRemain,
      fTotal: fAttended + fRemain || 24,
      cAttended,
      cRemain,
      cTotal: cAttended + cRemain || 72,
      appCompleted,
      appTarget,
      picEmail,
      folderUrl: emailTabInfo?.driveLink || '',
      classCode: matchedTf?.classCode || existingStudent?.classCode || '',
      nextAction: ptInfo?.nextAction || existingStudent?.nextAction || '',
      masterSource: 'Master Sheet' as const,
      checkpoints: mergedCheckpoints,
    };
    studentMap.set(studentId, studentObj);

    const rawStatus = (statusNew || statusOld || '').trim().toLowerCase();
    let qcStatus: QCStatus = 'Ready for QC';
    if (rawStatus === 'sent' || rawStatus === 'approved') qcStatus = 'Approved';
    else if (rawStatus.includes('renew') || rawStatus.includes('revision')) qcStatus = 'Need Revision';

    const reportId = `${studentId}_${cp}`;
    const alreadyExists = reportList.some((r) => r.reportId === reportId);
    if (!alreadyExists) {
      reportList.push({
        reportId,
        studentId,
        fullName,
        email: studentEmail,
        gender,
        honorific,
        teacher: matchedTf?.teacher || (picName ? `GV ${picName}` : 'Teacher Axcela'),
        teacherEmail,
        coachEmail,
        level,
        program: programRaw,
        checkpoint: cp,
        qcStatus,
        fluency: cpScores.fluency,
        coherence: cpScores.coherence,
        vocabulary: cpScores.vocabulary,
        grammar: cpScores.grammar,
        pronunciation: cpScores.pronunciation,
        recordingUrl: matchedTf?.recording || '',
        folderLink: emailTabInfo?.driveLink || '',
        driveHtmlLink: '',
        webLink: `/axcela-report/${studentId}-${cp}`,
        zaloMsg: '',
        emailStatus:
          rawStatus === 'sent'
            ? emailTabInfo?.dateSent
              ? `SENT (${emailTabInfo.dateSent})`
              : 'SENT (Master)'
            : 'Not Sent',
        zaloStatus: rawStatus === 'sent' ? 'Đã nhắc (Master)' : 'Pending',
        submittedAt: matchedTf?.timestamp || inputDate || '',
        submissionKey: matchedTf ? `${studentId}|${cp}|${matchedTf.timestamp}` : `${studentId}|${cp}|master`,
        feedbackSource: matchedTf && masterFeedbackCol
          ? 'Master + Teacher Form'
          : matchedTf
          ? 'Teacher Form'
          : masterFeedbackCol
          ? 'Master Sheet'
          : 'Awaiting Form',
      });
    }
  }

  // 6. Surface newest Teacher's Feedback submissions not yet in Master (so new Form responses appear live!)
  let recentFormCount = 0;
  if (includeRecentForm) {
    const recentUnique = Array.from(latestFeedbackByKey.entries()).slice(-12).reverse();
    for (const [fKey, tf] of recentUnique) {
      if (coveredKeys.has(fKey)) continue;
      const dirInfo = studentDirByName.get(tf.normName);
      const emailTabInfo = emailsByName.get(tf.normName);
      const ptInfo = ptByName.get(tf.normName);

      const sid = dirInfo?.studentId || emailTabInfo?.studentId || ptInfo?.studentId || tf.classCode || `FORM-${tf.normName.slice(0, 8).toUpperCase()}`;
      const reportId = `${sid}_${tf.cp}`;
      if (reportList.some((r) => r.reportId === reportId)) continue;

      recentFormCount += 1;
      const gender = inferGenderFromHints(tf.learnerName, tf.rawFeedback, emailTabInfo?.gender || '');
      const honorific: HonorificOption = gender === 'male' ? 'Anh' : 'Chị';
      const studentEmail = dirInfo?.email || emailTabInfo?.email || '';
      const staffMatch = lookupStaffAssignment(sid, tf.learnerName);
      const teacherEmail =
        emailTabInfo?.cc1 ||
        tf.teacherEmail ||
        staffMatch?.teachers?.[0]?.email ||
        '';
      const coachEmail =
        emailTabInfo?.cc2 ||
        staffMatch?.coaches?.[0]?.email ||
        '';
      const level = ptInfo?.level || dirInfo?.level || tf.testType || 'CEFR-B1';
      const isCam = tf.testType.toUpperCase().includes('KET') || tf.testType.toUpperCase().includes('PET') || tf.testType.toUpperCase().includes('FCE');

      const cpObj = {
        timestamp: tf.timestamp,
        teacher: tf.teacher,
        teacherEmail: tf.teacherEmail,
        cp: tf.cp,
        ...tf.scores,
        strengths: tf.strengths,
        improvements: tf.improvements,
        recommendedFocus: tf.recommendedFocus,
        recording: tf.recording,
        classCode: tf.classCode,
        testType: tf.testType,
        cambridgeSummary: tf.cambridgeSummary,
      };

      const existingSt = studentMap.get(sid);
      if (existingSt) {
        studentMap.set(sid, {
          ...existingSt,
          teacherEmail: existingSt.teacherEmail || teacherEmail,
          coachEmail: existingSt.coachEmail || coachEmail,
          classCode: tf.classCode || existingSt.classCode,
          checkpoints: {
            ...existingSt.checkpoints,
            [tf.cp]: cpObj,
          },
        });
      } else {
        studentMap.set(sid, {
          studentId: sid,
          fullName: tf.learnerName,
          email: studentEmail,
          gender,
          teacherEmail,
          coachEmail,
          level,
          program: isCam ? 'Cam' : 'App',
          startDate: ptInfo?.startDate || tf.testDate || '',
          currentWeek: ptInfo?.currentWeek || (tf.cp === 'CP1' ? 6 : tf.cp === 'CP2' ? 11 : 18),
          totalWeek: 24,
          fAttended: ptInfo?.fAttended || (tf.cp === 'CP1' ? 6 : tf.cp === 'CP2' ? 11 : 18),
          fRemain: ptInfo?.fRemain || 12,
          fTotal: (ptInfo?.fAttended || 6) + (ptInfo?.fRemain || 18),
          cAttended: ptInfo?.cAttended || 18,
          cRemain: ptInfo?.cRemain || 54,
          cTotal: (ptInfo?.cAttended || 18) + (ptInfo?.cRemain || 54),
          appCompleted: ptInfo?.appCompleted || 0,
          appTarget: ptInfo?.appTarget || (isCam ? 0 : 204),
          picEmail: 'academicteam@axcelavietnam.com',
          folderUrl: emailTabInfo?.driveLink || '',
          classCode: tf.classCode,
          checkpoints: {
            [tf.cp]: cpObj,
          },
        });
      }

      reportList.unshift({
        reportId,
        studentId: sid,
        fullName: tf.learnerName,
        email: studentEmail,
        gender,
        honorific,
        teacher: tf.teacher || 'Teacher Axcela',
        teacherEmail,
        coachEmail,
        level,
        program: isCam ? 'Cam' : 'App',
        checkpoint: tf.cp,
        qcStatus: 'Ready for QC' as QCStatus,
        fluency: tf.scores.fluency,
        coherence: tf.scores.coherence,
        vocabulary: tf.scores.vocabulary,
        grammar: tf.scores.grammar,
        pronunciation: tf.scores.pronunciation,
        recordingUrl: tf.recording || '',
        folderLink: emailTabInfo?.driveLink || '',
        driveHtmlLink: '',
        webLink: `/axcela-report/${sid}-${tf.cp}`,
        zaloMsg: '',
        emailStatus: 'Not Sent',
        zaloStatus: 'Pending',
        submittedAt: tf.timestamp,
        submissionKey: `${sid}|${tf.cp}|${tf.timestamp}`,
        feedbackSource: 'New Teacher Form',
      });
    }
  }

  // 7. Fold remaining active Project Tracking students into studentMap for full Checkpoint Eligibility tracking
  for (const pt of ptRowsList) {
    const sid = pt.studentId || `PT-${pt.normName.slice(0, 8).toUpperCase()}`;
    if (studentMap.has(sid)) continue;
    const dirInfo = studentDirById.get(sid.toUpperCase()) || studentDirByName.get(pt.normName);
    const emailTabInfo = emailsById.get(sid.toUpperCase()) || emailsByName.get(pt.normName);

    const matchedCps: Record<string, any> = {};
    for (const cpKey of ['CP1', 'CP2', 'CP3'] as const) {
      const tf = latestFeedbackByKey.get(`${pt.normName}|${cpKey}`);
      if (tf) {
        matchedCps[cpKey] = {
          timestamp: tf.timestamp,
          teacher: tf.teacher,
          teacherEmail: tf.teacherEmail,
          cp: cpKey,
          ...tf.scores,
          strengths: tf.strengths,
          improvements: tf.improvements,
          recommendedFocus: tf.recommendedFocus,
          recording: tf.recording,
          classCode: tf.classCode,
          testType: tf.testType,
          cambridgeSummary: tf.cambridgeSummary,
        };
      }
    }

    const gender = inferGenderFromHints(pt.fullName, '', emailTabInfo?.gender || '');
    const isCam = pt.nextAction.toLowerCase().includes('cambridge') || pt.level.toUpperCase().includes('A1');
    const staffMatch = lookupStaffAssignment(sid, pt.fullName);
    const teacherEmail = emailTabInfo?.cc1 || staffMatch?.teachers?.[0]?.email || '';
    const coachEmail = emailTabInfo?.cc2 || staffMatch?.coaches?.[0]?.email || '';
    studentMap.set(sid, {
      studentId: sid,
      fullName: pt.fullName,
      email: dirInfo?.email || emailTabInfo?.email || '',
      gender,
      teacherEmail,
      coachEmail,
      level: pt.level || 'CEFR-B1',
      program: isCam ? 'Cam' : 'App',
      startDate: pt.startDate,
      currentWeek: pt.currentWeek,
      totalWeek: 24,
      fAttended: pt.fAttended,
      fRemain: pt.fRemain,
      fTotal: pt.fAttended + pt.fRemain || 24,
      cAttended: pt.cAttended,
      cRemain: pt.cRemain,
      cTotal: pt.cAttended + pt.cRemain || 72,
      appCompleted: pt.appCompleted,
      appTarget: pt.appTarget || (isCam ? 0 : 204),
      picEmail: 'academicteam@axcelavietnam.com',
      folderUrl: emailTabInfo?.driveLink || '',
      nextAction: pt.nextAction,
      masterSource: 'Project Tracking' as const,
      checkpoints: matchedCps,
    });
  }

  // Sort Ready for QC + recent Form submissions to top so ops team sees actionable rows first
  const priorityWeight = (r: any) => {
    if (r.feedbackSource === 'New Teacher Form') return 0;
    if (r.qcStatus === 'Ready for QC') return 1;
    if (r.qcStatus === 'Need Revision') return 2;
    if (!String(r.emailStatus || '').startsWith('SENT')) return 3;
    return 4;
  };
  reportList.sort((a, b) => priorityWeight(a) - priorityWeight(b));

  return {
    students: Array.from(studentMap.values()),
    reports: reportList,
    meta: {
      syncedAt: new Date().toISOString(),
      sheetId,
      masterRows: masterRes.table?.rows?.length || 0,
      feedbackRows: tfRes.table?.rows?.length || 0,
      matchedCount,
      recentFormCount,
    },
  };
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({ apiKey });
}

// Tự động retry & fallback model dự phòng khi Gemini 503 (high demand / UNAVAILABLE), 429 hoặc phản hồi chậm (>9s)
async function generateContentWithFallback(
  ai: GoogleGenAI,
  request: Parameters<GoogleGenAI['models']['generateContent']>[0],
  perAttemptTimeoutMs = 12000
) {
  const primaryModel = request.model || 'gemini-3.8-flash';
  const fallbackModels = Array.from(
    new Set([primaryModel, 'gemini-3.1-flash-lite', 'gemini-3.5-flash-lite'])
  );

  let lastErr: unknown;
  for (const model of fallbackModels) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        ai.models.generateContent({ ...request, model }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error(`TIMEOUT_MODEL_${model}_${perAttemptTimeoutMs}ms`)),
            perAttemptTimeoutMs
          );
        }),
      ]);
      if (timer) clearTimeout(timer);
      return result;
    } catch (err) {
      if (timer) clearTimeout(timer);
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('TIMEOUT_MODEL_') ||
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('NOT_FOUND') ||
        msg.includes('404');
      if (!isTransient) throw err;
      console.warn(`[Gemini] Model ${model} busy/slow (${msg.slice(0, 80)}), falling back...`);
    }
  }
  throw lastErr;
}

async function generatePersonalizedOutreach(
  ai: GoogleGenAI,
  payload: CustomizeRequestBody
) {
  const { student, honorific = 'Chị', reportUrl = '', toneNote = '' } = payload;
  const cp = student.checkpoint;
  const firstName = getFirstName(student.fullName);
  const avgScore = (
    (cp.fluency + cp.coherence + cp.vocabulary + cp.grammar + cp.pronunciation) /
    5
  ).toFixed(1);
  const appPct =
    student.appTarget > 0
      ? Math.round((student.appCompleted / student.appTarget) * 100)
      : 0;
  const fPct =
    student.fTotal > 0 ? Math.round((student.fAttended / student.fTotal) * 100) : 0;
  const cPct =
    student.cTotal > 0 ? Math.round((student.cAttended / student.cTotal) * 100) : 0;

  const isUpperLevel =
    student.level.toUpperCase().includes('B1') ||
    student.level.toUpperCase().includes('B2') ||
    student.level.toUpperCase().includes('C1');
  const isCam = String(student.program || '').toLowerCase().includes('cam');

  const prompt = `
Hãy đóng vai chuyên viên Academic Coordinator của Axcela Vietnam (xưng "Axcela team", gọi ĐÚNG giới tính học viên là "${honorific} ${firstName}" — TUYỆT ĐỐI không dùng "Anh/Chị" chung chung) viết nội dung Email và tin nhắn Zalo gửi báo cáo Learning Journey cho học viên sau:

- Họ tên đầy đủ: ${student.fullName} (xưng hô chính xác: ${honorific} ${firstName})
- Mã học viên: ${student.studentId} | Cấp độ: ${student.level} | Chương trình: ${isCam ? 'Cambridge' : 'App / RS'}
- Cột mốc đánh giá: ${cp.cp} (${cp.cp === 'CP2' ? 'Progress Assessment - Giữa khóa' : cp.cp === 'CP3' ? 'Final Checkpoint - Cuối khóa' : 'Checkpoint 1 - Đầu khóa'})
- Tuần học hiện tại: Tuần ${student.currentWeek}/${student.totalWeek}
- Chuyên cần thực tế:
  + Lớp Giáo viên (Foundation): ${student.fAttended}/${student.fTotal} buổi (${fPct}%)
  + Lớp Phản xạ 1-1 (Coaching): ${student.cAttended}/${student.cTotal} buổi (${cPct}%)
  ${isCam ? '+ Chương trình Cambridge (không tính target App)' : `+ Bài tập Self-Study App: ${student.appCompleted}/${student.appTarget} bài (${appPct}%)`}
- Điểm 5 kỹ năng (${cp.cp}): Trung bình ${avgScore}/5.0 (Fluency ${cp.fluency}, Coherence ${cp.coherence}, Vocabulary ${cp.vocabulary}, Grammar ${cp.grammar}, Pronunciation ${cp.pronunciation})
- Giáo viên đánh giá (${cp.teacher}):
  + Điểm sáng (Strengths): ${cp.strengths}
  + Điểm cần cải thiện (Improvements): ${cp.improvements}
- Link báo cáo tương tác: ${reportUrl || '(mở nút xem báo cáo trong email)'}
${toneNote ? `- Lưu ý thêm từ TCM: ${toneNote}` : ''}

Yêu cầu chi tiết về giọng văn & nội dung:
1. **Email (emailSubject, emailGreetingIntro, emailClosingNote)**:
   - Giọng văn **soft, nice, warm, supportive, professional** — tuyệt đối không khô khan hay máy móc.
   - **emailSubject**: Viết chính xác định dạng: "[Axcela Team] Báo cáo Learning Journey ${cp.cp} gửi ${honorific} ${student.fullName}" (ví dụ: "[Axcela Team] Báo cáo Learning Journey CP2 gửi ${honorific} ${student.fullName}"). TUYỆT ĐỐI KHÔNG lặp lại tên kiểu "${honorific} ${firstName} (${student.fullName})".
   - **emailGreetingIntro**:
     + Mở đầu: "Thân chào ${honorific} ${firstName},"
     + Nhắc chuyên cần thực tế nhẹ nhàng để tiếp tục duy trì đà tiến bộ và nâng cao phản xạ tiếng Anh mỗi ngày. TUYỆT ĐỐI KHÔNG dùng cụm từ "củng cố nền tảng Cambridge" hay "Cambridge track".
     + Tên giáo viên phải có chữ "Teacher": ví dụ "Teacher ${cp.teacher.replace(/^(Teacher\s+|Mr\.\s+|Ms\.\s+)/i, '')}" (ví dụ: "Teacher Bùi Thu Uyên", KHÔNG ghi trống không tên).
     + Trích dẫn nhận xét từ giáo viên thật **lean, concise, ấn tượng**, gạch đầu dòng rõ ràng theo từng kỹ năng chính (Overall Speaking, Grammar, Pronunciation,...) giúp học viên đọc vào biết ngay điểm nào tốt và điểm nào cần rèn luyện.
   - **emailClosingNote**:
     + Mời ${honorific} ${firstName} bấm nút mở báo cáo trực tuyến (có CC giáo viên đồng hành để hỗ trợ — TUYỆT ĐỐI KHÔNG dùng từ "thầy/cô").
     + BẮT BUỘC có lời cảm ơn ${honorific} ${firstName} đã luôn nỗ lực, kiên trì đồng hành và lời chúc mừng tạo động lực bứt phá cho chặng sắp tới trước khi kết thúc bằng:
       Thân mến,
       Axcela team

2. **Tin nhắn Zalo (zaloMessage)**:
   - Giọng văn **concise, friendly (ngắn gọn, thân thiện, gần gũi, ấm áp)** như lời nhắn trao đổi 1-1 trong group Zalo học tập giữa Axcela team và ${honorific} ${firstName}. Tuyệt đối không giống mẫu máy móc, không spam icon hay gạch đầu dòng rườm rà.
   - Luôn dùng từ "giáo viên" (TUYỆT ĐỐI KHÔNG dùng từ "thầy/cô").
   - Độ dài khoảng 4-6 dòng ngắn gọn, đẹp mắt khi đọc trên điện thoại:
     + Dòng 1 (Chào & Chúc mừng): "Dạ chào ${honorific} ${firstName}, Axcela team chúc mừng ${honorific} vừa hoàn thành tốt chặng đánh giá ${cp.cp} (Tuần ${student.currentWeek}/${student.totalWeek}) nha! 🎉"
     + Dòng 2 (Báo tin email & Khen ngợi điểm sáng): Báo tin báo cáo chi tiết và nhận xét đầy đủ từ Teacher ${cp.teacher.replace(/^(Teacher\s+|Mr\.\s+|Ms\.\s+)/i, '')} đã gửi vào email (${student.email || 'cá nhân'}). Nêu bật 1 điểm sáng/tiến bộ cụ thể mà giáo viên khen ngợi nhất để tạo niềm vui và động lực.
     + Dòng 3 (Khuyến khích xem báo cáo trực tuyến): Kêu gọi hành động khéo léo để học viên bấm vào xem: "👉 ${honorific} ${firstName} dành 1 phút bấm xem biểu đồ 5 kỹ năng và tiến độ trực tuyến tại đây nhé:" kèm link "${reportUrl}".
     + Dòng 4 (Cảm ơn & Động viên): Lời cảm ơn sự nỗ lực kiên trì của ${honorific} ${firstName} và chúc mình luôn tràn đầy năng lượng để tiếp tục bứt phá hơn nữa ở chặng đường tiếp theo.
`.trim();

  const response = await generateContentWithFallback(ai, {
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are a warm, articulate Senior Academic Coordinator at Axcela Vietnam. Always use the exact specified gendered honorific (Anh or Chi, NEVER Anh/Chi) and sign off warmly as Axcela team.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          emailSubject: {
            type: Type.STRING,
            description: 'Warm, professional email subject mentioning milestone and learner name.',
          },
          emailGreetingIntro: {
            type: Type.STRING,
            description: 'Soft, empathetic 2-4 sentence opening & progress reflection from Axcela team.',
          },
          emailClosingNote: {
            type: Type.STRING,
            description: 'Warm 1-2 sentence supportive closing signed off by Axcela team.',
          },
          zaloMessage: {
            type: Type.STRING,
            description: 'Natural, conversational Zalo group message tailored to real progress and gender.',
          },
        },
        required: [
          'emailSubject',
          'emailGreetingIntro',
          'emailClosingNote',
          'zaloMessage',
        ],
      },
    },
  });

  const rawText = (response.text ?? '{}').trim();
  return JSON.parse(rawText) as {
    emailSubject: string;
    emailGreetingIntro: string;
    emailClosingNote: string;
    zaloMessage: string;
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/sheets/sync', async (req, res) => {
    try {
      const sheetId = String(req.query.sheetId || DEFAULT_MASTER_SHEET_ID).trim();
      const includeRecentForm = String(req.query.includeRecentForm ?? '1') !== '0';
      const data = await syncMasterAndFeedbackDataset(sheetId, includeRecentForm);
      res.json({ success: true, data });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to read Master Google Sheet';
      res.status(500).json({ success: false, error: message });
    }
  });

  app.get('/api/sheets/active-courses', async (req, res) => {
    const sheetId = String(req.query.sheetId || DEFAULT_ACTIVE_COURSES_SHEET_ID).trim();
    const sheetName = String(req.query.sheetName || DEFAULT_ACTIVE_COURSES_SHEET_NAME).trim();
    try {
      const result = await syncActiveCoursesSheet(sheetId, sheetName);
      res.json({ success: true, count: result.data.length, ...result });
    } catch (err) {
      const cached = loadCachedActiveCourses();
      if (cached && cached.data.length > 0) {
        res.json({
          success: true,
          count: cached.data.length,
          syncedAt: cached.syncedAt,
          sheetId,
          sheetName,
          fromCache: true,
          warning: err instanceof Error ? err.message : 'Using cached active courses snapshot',
          data: cached.data,
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to sync Active Courses Google Sheet';
      res.status(500).json({ success: false, error: message });
    }
  });

  app.get('/api/staff-directory', (_req, res) => {
    res.json({ success: true, data: cachedStaffDirectory });
  });

  app.post('/api/staff-directory', (req, res) => {
    try {
      const body = req.body;
      if (Array.isArray(body)) {
        cachedStaffDirectory = body;
        const staffPath = path.resolve(__dirname, 'src', 'data', 'defaultStaffDirectory.json');
        fs.writeFileSync(staffPath, JSON.stringify(body, null, 2), 'utf-8');
        res.json({ success: true, count: body.length });
        return;
      }
      res.status(400).json({ success: false, error: 'Expected JSON array' });
    } catch (err) {
      res.status(500).json({ success: false, error: String(err) });
    }
  });

  app.get('/api/student-directory', (_req, res) => {
    res.json({ success: true, data: cachedStudentDirectory });
  });

  app.post('/api/student-directory', (req, res) => {
    try {
      const body = req.body;
      if (Array.isArray(body)) {
        cachedStudentDirectory = body;
        const studentDirPath = path.resolve(__dirname, 'src', 'data', 'defaultStudentDirectory.json');
        fs.writeFileSync(studentDirPath, JSON.stringify(body, null, 2), 'utf-8');
        res.json({ success: true, count: body.length });
        return;
      }
      res.status(400).json({ success: false, error: 'Expected JSON array' });
    } catch (err) {
      res.status(500).json({ success: false, error: String(err) });
    }
  });

  // Portal Visit Tracking API
  const portalVisitsFilePath = path.resolve(__dirname, 'src', 'data', 'portalVisits.json');
  let cachedPortalVisits: any[] = [];
  try {
    if (fs.existsSync(portalVisitsFilePath)) {
      cachedPortalVisits = JSON.parse(fs.readFileSync(portalVisitsFilePath, 'utf-8'));
    }
  } catch (err) {
    console.warn('Failed to load portalVisits.json:', err);
  }

  app.get('/api/portal-tracking', (_req, res) => {
    res.json({ success: true, data: cachedPortalVisits });
  });

  // Portal Admin Inline Edits & RS App Team Confirmation Store (persisted to src/data/portalEdits.json)
  const portalEditsFile = path.resolve(__dirname, 'src', 'data', 'portalEdits.json');
  let cachedPortalEdits: Record<string, any> = {};
  try {
    if (fs.existsSync(portalEditsFile)) {
      const parsed = JSON.parse(fs.readFileSync(portalEditsFile, 'utf-8'));
      if (parsed && typeof parsed === 'object') cachedPortalEdits = parsed;
    }
  } catch {
    // ignore
  }

  app.get('/api/portal-edits', (req, res) => {
    const key = String(req.query.key || '').trim();
    if (key) {
      res.json({ success: true, data: cachedPortalEdits[key] || null });
      return;
    }
    res.json({ success: true, data: cachedPortalEdits });
  });

  app.post('/api/portal-edits', (req, res) => {
    try {
      const { key, patch } = req.body || {};
      if (!key || typeof key !== 'string' || !patch || typeof patch !== 'object') {
        res.status(400).json({ success: false, error: 'Missing key or patch' });
        return;
      }
      const existing = cachedPortalEdits[key] || {};
      const merged = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      cachedPortalEdits[key] = merged;
      fs.writeFileSync(portalEditsFile, JSON.stringify(cachedPortalEdits, null, 2), 'utf-8');
      res.json({ success: true, data: merged });
    } catch (err) {
      res.status(500).json({ success: false, error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Trợ lý Gemini Fine-tune trực tiếp từng ô nhận xét ngay trên Student Portal (chính tả, grammar, văn phong)
  app.post('/api/gemini/fine-tune-field', async (req, res) => {
    try {
      const {
        text = '',
        fieldLabel = 'Feedback',
        studentName = '',
        honorific = 'Anh/Chị',
        lang = 'vi',
        level = 'CEFR-B1',
        checkpoint = 'CP1',
      } = req.body || {};

      if (!String(text).trim()) {
        res.status(400).json({ success: false, error: 'Nội dung ô nhận xét đang trống.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({ success: false, error: 'Chưa cấu hình GEMINI_API_KEY trên server.' });
        return;
      }

      const isEn = lang === 'en';
      const prompt = isEn
        ? `You are a senior Academic Editor at Axcela Vietnam.
Fine-tune the following learner progress feedback for the field "${fieldLabel}" (Learner: ${studentName}, Level: ${level}, Milestone: ${checkpoint}).
CRITICAL RULES:
- If the admin typed an inline instruction or editing note inside/at the end of the text — even in Vietnamese with or without accents (e.g., "viet dai hon xiu", "make it longer", "shorter", "more positive", "viết sao cho tích cực hơn", "rút gọn lại") — FOLLOW THAT INSTRUCTION to rewrite/expand/shorten the feedback AND COMPLETELY REMOVE the meta-instruction from your final output!
- Fix all spelling, grammar, punctuation, and repetition errors.
- Make the tone warm, professional, encouraging, and natural (do NOT invent fake scores or fake events).
- Output ONLY the final refined English text (no markdown fences, no quotes, no commentary).

Input text:
${text}`
        : `Bạn là Biên tập viên Học thuật tại Axcela Vietnam.
Hãy tinh chỉnh (fine-tune) đoạn nhận xét cho mục "${fieldLabel}" (Học viên: ${studentName}, xưng hô đúng: "${honorific}", Trình độ: ${level}, Chặng: ${checkpoint}).
QUY TẮC BẮT BUỘC:
- Nếu trong hoặc ở cuối đoạn văn bản có ghi chú/yêu cầu chỉnh sửa của Admin — kể cả viết KHÔNG DẤU (ví dụ: "viet dai hon xiu", "viet dai hon", "viet ngan lai", "tich cuc hon", "viết sao cho tích cực hơn", "thêm ví dụ", "mềm mại hơn", "đổi xưng hô", "dịch sang tiếng Anh"...) — HÃY THỰC HIỆN ĐÚNG YÊU CẦU ĐÓ (ví dụ "viet dai hon xiu" -> mở rộng thêm 1-2 câu chi tiết, tự nhiên, giàu động lực bám sát ý gốc) và XÓA SẠCH phần ghi chú lệnh đó khỏi kết quả cuối cùng!
- Sửa toàn bộ lỗi chính tả, ngữ pháp, dấu câu và chuẩn hóa xưng hô đúng thành "${honorific}".
- Văn phong chuyên nghiệp, ấm áp, tích cực, tự nhiên chuẩn Axcela (không bịa điểm số không có).
- Chỉ trả về ĐÚNG đoạn văn bản hoàn chỉnh bằng Tiếng Việt (không giải thích thêm, không dấu ngoặc kép, không markdown).

Nội dung đầu vào:
${text}`;

      // Đua song song 2 model nhẹ nhất (3.1-flash-lite tắt thinking + 3.5-flash-lite LOW) -> model nào về trước lấy ngay!
      const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
      const callFastRest = async (
        model: string,
        thinkingConfig: Record<string, any>,
        signal: AbortSignal
      ): Promise<string> => {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal,
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.35,
                maxOutputTokens: 512,
                thinkingConfig,
              },
            }),
          }
        );
        if (!r.ok) {
          const errBody = await r.text().catch(() => '');
          throw new Error(`${model} HTTP ${r.status}: ${errBody.slice(0, 120)}`);
        }
        const json = await r.json();
        const out = String(json?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
        if (!out) throw new Error(`${model} returned empty text`);
        return out;
      };

      const raceCtrl = new AbortController();
      const raceTimer = setTimeout(() => raceCtrl.abort(), 22000);
      let rawRefined = '';
      try {
        rawRefined = await Promise.any([
          callFastRest('gemini-3.1-flash-lite', { thinkingBudget: 0 }, raceCtrl.signal),
          callFastRest('gemini-3.5-flash-lite', { thinkingLevel: 'LOW' }, raceCtrl.signal),
        ]);
      } finally {
        clearTimeout(raceTimer);
        raceCtrl.abort();
      }

      const refined = rawRefined.trim().replace(/^["']|["']$/g, '');
      res.json({ success: true, text: refined || text });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Gemini fine-tune failed',
      });
    }
  });

  app.post('/api/portal-tracking', (req, res) => {
    try {
      const { studentId, checkpoint, visitedAt, source, studentName, classCode, email } = req.body;
      if (!studentId || !checkpoint) {
        res.status(400).json({ success: false, error: 'Missing studentId or checkpoint' });
        return;
      }
      const id = `${String(studentId).toUpperCase().trim()}_${checkpoint}`;
      const now = visitedAt || new Date().toISOString().replace('T', ' ').slice(0, 19);
      const idx = cachedPortalVisits.findIndex((v) => v.id === id);
      if (idx >= 0) {
        cachedPortalVisits[idx].lastVisitedAt = now;
        cachedPortalVisits[idx].visitCount = (cachedPortalVisits[idx].visitCount || 0) + 1;
        cachedPortalVisits[idx].source = source || cachedPortalVisits[idx].source || 'email';
        if (studentName) cachedPortalVisits[idx].studentName = studentName;
        if (classCode) cachedPortalVisits[idx].classCode = classCode;
        if (email) cachedPortalVisits[idx].email = email;
      } else {
        cachedPortalVisits.unshift({
          id,
          studentId,
          studentName: studentName || studentId,
          checkpoint,
          classCode: classCode || '',
          email: email || '',
          firstVisitedAt: now,
          lastVisitedAt: now,
          visitCount: 1,
          source: source || 'email',
          surveyStatus: 'VIEWED_NOT_SUBMITTED',
        });
      }
      try {
        fs.writeFileSync(portalVisitsFilePath, JSON.stringify(cachedPortalVisits, null, 2), 'utf-8');
      } catch {}
      res.json({ success: true, count: cachedPortalVisits.length });
    } catch (err) {
      res.status(500).json({ success: false, error: String(err) });
    }
  });

  app.post('/api/gemini/customize-message', async (req, res) => {
    try {
      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({ success: false, error: 'Chưa cấu hình GEMINI_API_KEY trên server.' });
        return;
      }
      if (!ai) {
        res.status(400).json({
          error: 'GEMINI_API_KEY chưa được cấu hình trong Settings > Secrets của AI Studio.',
        });
        return;
      }

      const body = req.body as CustomizeRequestBody;
      if (!body?.student?.studentId || !body?.student?.checkpoint) {
        res.status(400).json({ error: 'Thiếu dữ liệu học viên hoặc checkpoint.' });
        return;
      }

      const result = await generatePersonalizedOutreach(ai, body);
      res.json({ success: true, data: result });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini request failed';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/gemini/customize-batch', async (req, res) => {
    try {
      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({ success: false, error: 'Chưa cấu hình GEMINI_API_KEY trên server.' });
        return;
      }
      if (!ai) {
        res.status(400).json({
          error: 'GEMINI_API_KEY chưa được cấu hình trong Settings > Secrets của AI Studio.',
        });
        return;
      }

      const items = (req.body?.items || []) as Array<
        CustomizeRequestBody & { reportId: string }
      >;
      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ error: 'Danh sách học viên trống.' });
        return;
      }

      const results: Record<
        string,
        {
          emailSubject: string;
          emailGreetingIntro: string;
          emailClosingNote: string;
          zaloMessage: string;
        }
      > = {};

      for (let i = 0; i < items.length; i += 3) {
        const chunk = items.slice(i, i + 3);
        const chunkOut = await Promise.all(
          chunk.map(async (item) => {
            const generated = await generatePersonalizedOutreach(ai, item);
            return { reportId: item.reportId, generated };
          })
        );
        chunkOut.forEach(({ reportId, generated }) => {
          results[reportId] = generated;
        });
      }

      res.json({ success: true, results });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini batch request failed';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/gemini/polish-feedback', async (req, res) => {
    try {
      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({ success: false, error: 'Chưa cấu hình GEMINI_API_KEY trên server.' });
        return;
      }
      if (!ai) {
        res.status(400).json({
          error: 'GEMINI_API_KEY chưa được cấu hình trong Secrets hoặc biến môi trường.',
        });
        return;
      }

      const { fullName, gender, checkpoint, rawImprovements, rawRecommendedFocus, rawStrengths } = req.body || {};
      const honorific = gender === 'female' ? 'Chị' : 'Anh';
      const lowerHonorific = gender === 'female' ? 'chị' : 'anh';

      const prompt = `Bạn là Chuyên gia Học thuật Cấp cao tại Axcela Vietnam (tổ chức đào tạo tiếng Anh chuẩn CEFR/Cambridge).
Nhiệm vụ: Viết lại nhận xét học tập và đề xuất bước tiếp theo cho học viên bằng TIẾNG VIỆT 100%, phong cách chuyên môn cao, súc tích (concise), rõ ràng, có highlight/bold đẹp mắt và lịch sự.

Thông tin học viên:
- Họ và tên: ${fullName}
- Danh xưng chuẩn xác: ${honorific} (viết thường trong câu là "${lowerHonorific}"). TUYỆT ĐỐI KHÔNG DÙNG "Anh/Chị" hoặc "anh/chị"!
- Checkpoint: ${checkpoint} (${checkpoint === 'CP1' ? 'Chặng 1 - Đánh giá bước đầu' : checkpoint === 'CP2' ? 'Chặng 2 - Mid-term Check 4 kỹ năng' : 'Chặng 3 - Final Checkpoint về đích'})
- Nhận xét ban đầu (Strengths): ${rawStrengths || ''}
- Nhận xét ban đầu (Improvements): ${rawImprovements || ''}
- Nhận xét ban đầu (Recommended Focus): ${rawRecommendedFocus || ''}

Yêu cầu xuất ra JSON hợp lệ với 3 trường:
1. "generalAttitude": 1 đoạn ngắn (2-3 câu) ghi nhận sự chuyển biến tích cực về thái độ học tập và sự tự tin của học viên. Luôn xưng là "${honorific} [Tên]" hoặc "${lowerHonorific}".
2. "improvements": 2-3 gạch đầu dòng cô đọng về các điểm trọng tâm cần cải thiện (về Ngữ pháp câu hoàn chỉnh, Phát âm nguyên âm ngắn/âm đuôi, hoặc Độ trôi chảy liên kết). Hãy dùng Markdown **in đậm** các từ khóa quan trọng và ví dụ sai/đúng (ví dụ: chú ý động từ "to be", sửa *"I think it suitable"* thành **"I think it's suitable"**).
3. "recommendedFocus": 2-3 gạch đầu dòng cô đọng về Đề xuất hành động cho bước tiếp theo phù hợp với mốc ${checkpoint}. Hãy dùng Markdown **in đậm** các hành động cụ thể (ví dụ: **Áp dụng công thức Câu trả lời trực tiếp + Lý do**, **Tập dừng 1-2 giây định hình ý trước khi nói thay vì dùng từ đệm ngập ngừng**, **Tận dụng tối đa giờ phản xạ 1-1**). TUYỆT ĐỐI không sao chép lại nguyên văn phần improvements!

Trả về ĐÚNG ĐỊNH DẠNG JSON sau:
{
  "generalAttitude": "...",
  "improvements": "...",
  "recommendedFocus": "..."
}`;

      const response = await generateContentWithFallback(ai, {
        model: 'gemini-3.8-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });

      const responseText = response.text?.trim() || '{}';
      const cleanJson = responseText.replace(/^```json\s*|\s*```$/gi, '');
      const data = JSON.parse(cleanJson);
      res.json({ success: true, data });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini polish feedback failed';
      res.status(500).json({ error: message });
    }
  });

  // Multi-Project Google Sheets Sync: kéo 4 tab (Class Attendance, Coach Attendance, Teach Feedback, Coach Feedback)
  // từ danh sách các Project đang được tick bật "Chạy Learning Journey"
  app.post('/api/projects/sync-sheets', async (req, res) => {
    try {
      const { projects = [] } = req.body || {};
      if (!Array.isArray(projects)) {
        res.status(400).json({ success: false, error: 'projects must be an array' });
        return;
      }

      const gvizTo2D = (gviz: GvizResponse): string[][] => {
        const cols = gviz.table?.cols || [];
        const rows = gviz.table?.rows || [];
        const headerRow = cols.map((c) => (c?.label || '').trim());
        const dataRows = rows.map((r) => {
          const cells = r.c || [];
          return cols.map((_, idx) => cellVal(cells, idx));
        });
        const hasHeaderLabels = headerRow.some((h) => h.length > 0);
        return hasHeaderLabels ? [headerRow, ...dataRows] : dataRows;
      };

      const tryFetchTab = async (sheetId: string, names: string[]): Promise<string[][]> => {
        for (const tabName of names) {
          try {
            const gviz = await fetchGvizTableBySheetName(sheetId, tabName);
            const table = gvizTo2D(gviz);
            if (table.length >= 2) return table;
          } catch {
            // try next alias
          }
        }
        return [];
      };

      const enabledProjects = projects.filter((p: any) => p && p.enabled && p.sheetId);
      const results = await Promise.all(
        enabledProjects.map(async (proj: any) => {
          const sheetId = String(proj.sheetId).trim();
          try {
            const [classAttendance, coachAttendance, teachFeedback, coachFeedback] = await Promise.all([
              tryFetchTab(sheetId, ['Class Attendance', 'Teaching Attendance', 'class attendance']),
              tryFetchTab(sheetId, ['Coach Attendance', 'Coaching Attendance', 'coach attendance']),
              tryFetchTab(sheetId, ['Teach Feedback', 'Teacher Feedback', 'teach feedback']),
              tryFetchTab(sheetId, ['Coach Feedback', 'Coaching Feedback', 'coach feedback']),
            ]);
            return {
              id: proj.id,
              code: proj.code,
              name: proj.name,
              sheetId,
              success: true,
              syncedAt: new Date().toISOString(),
              tables: {
                classAttendance,
                coachAttendance,
                teachFeedback,
                coachFeedback,
              },
              counts: {
                classAttendance: Math.max(0, classAttendance.length - 1),
                coachAttendance: Math.max(0, coachAttendance.length - 1),
                teachFeedback: Math.max(0, teachFeedback.length - 1),
                coachFeedback: Math.max(0, coachFeedback.length - 1),
              },
            };
          } catch (err) {
            return {
              id: proj.id,
              code: proj.code,
              name: proj.name,
              sheetId,
              success: false,
              error: err instanceof Error ? err.message : String(err),
              tables: {
                classAttendance: [],
                coachAttendance: [],
                teachFeedback: [],
                coachFeedback: [],
              },
              counts: {
                classAttendance: 0,
                coachAttendance: 0,
                teachFeedback: 0,
                coachFeedback: 0,
              },
            };
          }
        })
      );

      res.json({
        success: true,
        syncedAt: new Date().toISOString(),
        projectCount: results.length,
        results,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to sync project sheets';
      res.status(500).json({ success: false, error: message });
    }
  });

  // Gemini AI tổng hợp nhận xét nhiều buổi trong 1 chặng (Teach Feedback + Coach Feedback)
  // thành 5 tiêu chí chuẩn song ngữ VI & EN
  app.post('/api/gemini/synthesize-milestone-feedback', async (req, res) => {
    try {
      const {
        studentName = '',
        honorific = 'Anh/Chị',
        classCode = '',
        level = 'CEFR-B1',
        checkpoint = 'CP1',
        teachingLessonRange = '1-6',
        coachingLessonRange = '1-12',
        teachFeedbacks = [],
        coachFeedbacks = [],
      } = req.body || {};

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({ success: false, error: 'Chưa cấu hình GEMINI_API_KEY trên server.' });
        return;
      }
      const formatList = (list: any[], label: string) =>
        (Array.isArray(list) ? list : [])
          .slice(0, 60)
          .map((item) => {
            const parts = [
              item.strengths ? `Strengths: ${item.strengths}` : '',
              item.grammarNeedToImprove ? `Grammar need: ${item.grammarNeedToImprove}` : '',
              item.grammarHowToImprove ? `Grammar how: ${item.grammarHowToImprove}` : '',
              item.pronunciationNeedToImprove ? `Pronunciation need: ${item.pronunciationNeedToImprove}` : '',
              item.pronunciationHowToImprove ? `Pronunciation how: ${item.pronunciationHowToImprove}` : '',
              item.vocabulary ? `Vocab: ${item.vocabulary}` : '',
              item.improvements ? `Improvements: ${item.improvements}` : '',
            ].filter(Boolean);
            return `[${label} Lesson ${item.lesson ?? '?'}] ${parts.join(' | ')}`;
          })
          .join('\n');

      const teachBlock = formatList(teachFeedbacks, 'Teach');
      const coachBlock = formatList(coachFeedbacks, 'Coach');

      const prompt = `Bạn là Giám đốc Học thuật (Academic Director) tại Axcela Vietnam.
Hãy tổng hợp toàn bộ nhận xét chi tiết của giai đoạn ${checkpoint} (lấy riêng chặng này để phản ánh tiến bộ mới nhất) cho học viên:
- Họ tên: ${studentName} (xưng hô tiếng Việt: "${honorific}", tiếng Anh: Mr./Ms. phù hợp)
- Mã lớp: ${classCode} | Trình độ: ${level}
- Phạm vi Teaching: Lesson ${teachingLessonRange} (${Array.isArray(teachFeedbacks) ? teachFeedbacks.length : 0} buổi)
- Phạm vi Coaching: Lesson ${coachingLessonRange} (${Array.isArray(coachFeedbacks) ? coachFeedbacks.length : 0} buổi)

=== DỮ LIỆU TEACH FEEDBACK (Lesson ${teachingLessonRange}) ===
${teachBlock || '(Chưa có dữ liệu Teach Feedback trong khoảng buổi này)'}

=== DỮ LIỆU COACH FEEDBACK (Lesson ${coachingLessonRange}) ===
${coachBlock || '(Chưa có dữ liệu Coach Feedback trong khoảng buổi này)'}

Yêu cầu:
- Tổng hợp súc tích, chuyên nghiệp, bám sát dữ liệu thực tế ở trên (KHÔNG bịa thêm lỗi không có trong dữ liệu).
- Xuất ĐÚNG JSON gồm 2 bản độc lập: "vi" (Tiếng Việt tự nhiên chuẩn Axcela) và "en" (English tự nhiên, chuyên nghiệp).
- Mỗi bản gồm:
  - "strengths": 2-3 câu tóm tắt điểm sáng nổi bật nhất trong chặng.
  - "improvements": 2-3 ý ngắn gọn về trọng tâm cần cải thiện.
  - "recommendedFocus": 2-3 đề xuất luyện tập thực tế cho giai đoạn kế tiếp.
  - "criterionFeedback": object gồm đúng 5 tiêu chí chuẩn (mỗi tiêu chí 1-2 câu súc tích):
    1. "grammarAndVocab" (Ngữ pháp & Từ vựng)
    2. "pronunciation" (Phát âm)
    3. "interactiveComm" (Giao tiếp tương tác)
    4. "globalAchievement" (Giao tiếp tổng thể)
    5. "discourseManagement" (Khả năng tổ chức diễn đạt)

Chỉ trả về JSON hợp lệ đúng cấu trúc:
{
  "vi": {
    "strengths": "...",
    "improvements": "...",
    "recommendedFocus": "...",
    "criterionFeedback": {
      "grammarAndVocab": "...",
      "pronunciation": "...",
      "interactiveComm": "...",
      "globalAchievement": "...",
      "discourseManagement": "..."
    }
  },
  "en": {
    "strengths": "...",
    "improvements": "...",
    "recommendedFocus": "...",
    "criterionFeedback": {
      "grammarAndVocab": "...",
      "pronunciation": "...",
      "interactiveComm": "...",
      "globalAchievement": "...",
      "discourseManagement": "..."
    }
  }
}`;

      const response = await generateContentWithFallback(ai, {
        model: 'gemini-3.8-flash',
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          responseMimeType: 'application/json',
          temperature: 0.2,
        },
      });

      const responseText = response.text?.trim() || '{}';
      const cleanJson = responseText.replace(/^```json\s*|\s*```$/gi, '');
      const data = JSON.parse(cleanJson);
      res.json({ success: true, data });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini milestone synthesis failed';
      res.status(500).json({ success: false, error: message });
    }
  });

  const larkConfigFile = path.resolve(__dirname, 'src', 'data', 'larkConfig.json');
  const readSavedLarkWebhook = (): string => {
    try {
      if (fs.existsSync(larkConfigFile)) {
        const parsed = JSON.parse(fs.readFileSync(larkConfigFile, 'utf-8'));
        if (parsed?.webhookUrl) return String(parsed.webhookUrl).trim();
      }
    } catch {}
    return (
      process.env.LARK_WEBHOOK_URL ||
      'https://open.larksuite.com/open-apis/bot/v2/hook/b2135434-c701-47a4-8d0e-d3166a76fcf3'
    );
  };
  const saveLarkWebhookToDisk = (url: string) => {
    try {
      if (url && url.startsWith('http')) {
        fs.writeFileSync(
          larkConfigFile,
          JSON.stringify({ webhookUrl: url.trim(), updatedAt: new Date().toISOString() }, null, 2),
          'utf-8'
        );
      }
    } catch {}
  };

  app.get('/api/lark-config', (_req, res) => {
    res.json({ success: true, webhookUrl: readSavedLarkWebhook() });
  });

  app.post('/api/lark-config', (req, res) => {
    const { webhookUrl = '' } = req.body || {};
    saveLarkWebhookToDisk(String(webhookUrl));
    res.json({ success: true, webhookUrl: readSavedLarkWebhook() });
  });

  app.post('/api/notify-lark', async (req, res) => {
    try {
      const { webhookUrl, card, content } = req.body || {};
      const resolvedUrl =
        (typeof webhookUrl === 'string' && webhookUrl.trim()) || readSavedLarkWebhook();
      if (!resolvedUrl) {
        res.status(400).json({ error: 'Thiếu webhookUrl (chưa cấu hình Lark Group Webhook).' });
        return;
      }
      // Tự động ghi nhớ webhookUrl trên server để Team App mở link từ máy khác vẫn bắn ngược noti cho Admin được
      if (typeof webhookUrl === 'string' && webhookUrl.trim().startsWith('http')) {
        saveLarkWebhookToDisk(webhookUrl.trim());
      }
      const payload = card ? { msg_type: 'interactive', card } : content;
      const upstream = await fetch(resolvedUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await upstream.json().catch(() => ({}));
      res.json({ success: upstream.ok, data });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Lark webhook dispatch failed';
      res.status(500).json({ error: message });
    }
  });

  // ==========================================
  // 4-WEEK FOLLOW-UP 1-CLICK FEEDBACK (EMAIL -> SERVER -> LARK -> DASHBOARD)
  // ==========================================
  const followUpResponsesFile = path.join(process.cwd(), 'src', 'data', 'followupResponses.json');

  interface FollowUpClickRecord {
    id: string;
    studentId: string;
    studentName: string;
    email: string;
    checkpoint: string;
    criterion: string;
    previousRating: number;
    previousDate: string;
    newRating: number;
    newLabel: string;
    status: 'improved' | 'still_needs_attention';
    comment: string;
    clickedAt: string;
  }

  const readFollowUpResponses = (): FollowUpClickRecord[] => {
    try {
      if (fs.existsSync(followUpResponsesFile)) {
        const parsed = JSON.parse(fs.readFileSync(followUpResponsesFile, 'utf-8'));
        return Array.isArray(parsed) ? parsed : [];
      }
    } catch {}
    return [];
  };

  const writeFollowUpResponses = (list: FollowUpClickRecord[]) => {
    try {
      fs.mkdirSync(path.dirname(followUpResponsesFile), { recursive: true });
      fs.writeFileSync(followUpResponsesFile, JSON.stringify(list, null, 2), 'utf-8');
    } catch (e) {
      console.error('Failed to write followupResponses.json:', e);
    }
  };

  const notifyFollowUpToLark = async (rec: FollowUpClickRecord, isCommentUpdate = false) => {
    const webhookUrl = readSavedLarkWebhook();
    if (!webhookUrl) return;
    const isAlert = rec.newRating <= 2;
    const prevLabel = rec.previousRating === 1 ? 'Chưa hài lòng (1/4)' : 'Bình thường (2/4)';
    const title = isCommentUpdate
      ? `💬 [FOLLOW-UP GÓP Ý THÊM] ${rec.studentName} (${rec.criterion})`
      : isAlert
        ? `🚨 [FOLLOW-UP CẦN XỬ LÝ] ${rec.studentName} chọn "${rec.newLabel}"`
        : `✅ [FOLLOW-UP 4 TUẦN] ${rec.studentName} phản hồi "${rec.newLabel}"`;

    const card = {
      config: { wide_screen_mode: true },
      header: {
        title: { tag: 'plain_text', content: title },
        template: isAlert ? 'red' : 'green',
      },
      elements: [
        {
          tag: 'div',
          text: {
            tag: 'lark_md',
            content:
              `**🎓 Học viên:** ${rec.studentName}${rec.studentId ? ` (\`${rec.studentId}\`)` : ''}\n` +
              `**📌 Tiêu chí:** ${rec.criterion} (${rec.checkpoint}${rec.previousDate ? ` · Góp ý ngày ${rec.previousDate}` : ''})\n` +
              `**📊 Thay đổi cảm nhận:** ${prevLabel} → **${rec.newLabel}**\n` +
              (rec.comment ? `**💬 Ghi chú thêm từ học viên:** _"${rec.comment}"_\n` : '') +
              `**⏰ Ghi nhận lúc:** ${new Date(rec.clickedAt).toLocaleString('vi-VN')}`,
          },
        },
      ],
    };

    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ msg_type: 'interactive', card }),
      });
    } catch (e) {
      console.warn('Follow-up Lark notify failed:', e);
    }
  };

  const escapeHtmlSimple = (s: string) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  // Học viên bấm 1-Click trực tiếp từ Email Follow-up 4 tuần -> Lưu vào hệ thống + Báo Lark ngay + Hiện trang cảm ơn
  app.get('/api/survey/followup-click', async (req, res) => {
    const q = req.query || {};
    const studentId = String(q.sid || '').trim();
    const studentName = String(q.name || 'Học viên').trim();
    const email = String(q.email || '').trim();
    const checkpoint = String(q.cp || 'CP1').trim();
    const criterion = String(q.criterion || 'Trải nghiệm khóa học').trim();
    const previousRating = Number(q.prev) === 1 ? 1 : 2;
    const previousDate = String(q.prevDate || '').trim();
    const choiceNum = Number(q.choice);
    const newRating = choiceNum === 4 ? 4 : choiceNum === 3 ? 3 : 1;
    const newLabel =
      newRating === 4
        ? '😍 Rất hài lòng'
        : newRating === 3
          ? '😊 Hài lòng'
          : '⚠️ Vẫn cần cải thiện';

    const record: FollowUpClickRecord = {
      id: `FU_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      studentId,
      studentName,
      email,
      checkpoint,
      criterion,
      previousRating,
      previousDate,
      newRating,
      newLabel,
      status: newRating >= 3 ? 'improved' : 'still_needs_attention',
      comment: '',
      clickedAt: new Date().toISOString(),
    };

    const existing = readFollowUpResponses();
    writeFollowUpResponses([record, ...existing].slice(0, 500));
    void notifyFollowUpToLark(record, false);

    const badgeBg = newRating === 4 ? '#00764B' : newRating === 3 ? '#0284c7' : '#dc2626';
    const html = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Axcela QA · Cảm ơn phản hồi của bạn</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f1f5f9; margin: 0; padding: 24px 16px; color: #0f172a; }
    .card { max-width: 520px; margin: 24px auto; background: #fff; border-radius: 16px; border: 1px solid #e2e8f0; box-shadow: 0 12px 32px rgba(15,23,42,0.08); overflow: hidden; }
    .head { background: #182D4D; color: #fff; padding: 22px 24px; }
    .kicker { font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: #34d399; font-weight: 700; }
    .body { padding: 24px; line-height: 1.6; font-size: 14px; }
    .pill { display: inline-block; background: ${badgeBg}; color: #fff; font-weight: 700; padding: 5px 14px; border-radius: 999px; font-size: 13px; margin: 6px 0 12px; }
    textarea { width: 100%; box-sizing: border-box; border: 1px solid #cbd5e1; border-radius: 10px; padding: 10px 12px; font-size: 13px; font-family: inherit; resize: vertical; }
    button { margin-top: 10px; background: #00764B; color: #fff; border: 0; border-radius: 9px; padding: 10px 18px; font-weight: 700; font-size: 13px; cursor: pointer; }
    button:hover { background: #005c3a; }
    .ok { display: none; margin-top: 10px; padding: 10px 12px; border-radius: 8px; background: #ecfdf5; border: 1px solid #a7f3d0; color: #065f46; font-weight: 600; font-size: 13px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <div class="kicker">Axcela Quality Assurance (QA)</div>
      <h2 style="margin: 6px 0 0; font-size: 19px;">Cảm ơn ${escapeHtmlSimple(studentName)} đã phản hồi!</h2>
    </div>
    <div class="body">
      <p style="margin-top: 0;">Hệ thống Axcela QA đã ghi nhận ngay đánh giá của mình cho tiêu chí <strong>${escapeHtmlSimple(criterion)}</strong>:</p>
      <div class="pill">${escapeHtmlSimple(newLabel)}</div>
      <p style="color: #475569; font-size: 13px; margin-top: 4px;">
        ${
          newRating >= 3
            ? 'Axcela rất vui vì trải nghiệm của mình đã cải thiện tích cực hơn! Đội ngũ sẽ tiếp tục duy trì chất lượng tốt nhất cho các buổi học tiếp theo.'
            : 'Axcela QA đã nhận được tín hiệu ưu tiên và sẽ liên hệ hỗ trợ xử lý ngay cho mình trong thời gian sớm nhất.'
        }
      </p>
      <div style="margin-top: 16px; padding-top: 14px; border-top: 1px solid #e2e8f0;">
        <label style="display: block; font-weight: 700; font-size: 13px; margin-bottom: 6px;">💬 Bạn có muốn nhắn thêm 1 câu cho đội ngũ QA không? (Không bắt buộc)</label>
        <textarea id="note" rows="3" placeholder="Ví dụ: Giáo viên đã sửa phát âm kỹ hơn rất nhiều / Mình mong muốn thêm bài tập nói..."></textarea>
        <button type="button" onclick="sendNote()">Gửi thêm góp ý</button>
        <div id="ok" class="ok">✅ Đã gửi góp ý bổ sung đến đội ngũ Axcela QA. Cảm ơn bạn rất nhiều!</div>
      </div>
    </div>
  </div>
  <script>
    async function sendNote() {
      const comment = document.getElementById('note').value.trim();
      if (!comment) return;
      await fetch('/api/survey/followup-comment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ${JSON.stringify(record.id)}, comment })
      });
      document.getElementById('ok').style.display = 'block';
    }
  </script>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  });

  app.post('/api/survey/followup-comment', async (req, res) => {
    const { id = '', comment = '' } = req.body || {};
    const list = readFollowUpResponses();
    const idx = list.findIndex((r) => r.id === id);
    if (idx === -1) {
      res.status(404).json({ success: false, error: 'Không tìm thấy bản ghi phản hồi.' });
      return;
    }
    list[idx] = { ...list[idx], comment: String(comment).trim() };
    writeFollowUpResponses(list);
    void notifyFollowUpToLark(list[idx], true);
    res.json({ success: true, record: list[idx] });
  });

  app.get('/api/survey/followup-responses', (_req, res) => {
    res.json({ success: true, data: readFollowUpResponses() });
  });

  app.post('/api/survey/send-followup-email', async (req, res) => {
    try {
      const { to, subject, htmlBody, textBody } = req.body || {};
      if (!to || !subject || !htmlBody) {
        res.status(400).json({ success: false, error: 'Thiếu thông tin người nhận hoặc nội dung email.' });
        return;
      }
      const nodemailer = (await import('nodemailer')).default;
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: process.env.SMTP_USER || 'axcelavietnam2022@gmail.com',
          pass: (process.env.SMTP_PASS || 'qtifmjypkkurreft').replace(/\s+/g, ''),
        },
      });
      const info = await transporter.sendMail({
        from: '"Axcela Quality Assurance (QA)" <axcelavietnam2022@gmail.com>',
        to: String(to).trim(),
        subject: String(subject),
        text: String(textBody || ''),
        html: String(htmlBody),
      });
      res.json({ success: true, messageId: info.messageId, accepted: info.accepted });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err?.message || String(err) });
    }
  });

  // ==========================================
  // FLEXIQUIZ PERSISTENT CACHE + INCREMENTAL AUTO-SYNC
  // ==========================================
  const flexiQuizCacheFile = path.join(process.cwd(), 'src', 'data', 'flexiquizCache.json');

  interface FlexiQuizDiskCache {
    lastSyncedAt: string | null;
    totalMatchedInInbox: number;
    seenUids: string[];
    rawEmails: any[];
    results: any[];
    emailLogs: any[];
  }

  const readFlexiQuizCache = (): FlexiQuizDiskCache => {
    try {
      if (fs.existsSync(flexiQuizCacheFile)) {
        const parsed = JSON.parse(fs.readFileSync(flexiQuizCacheFile, 'utf-8'));
        return {
          lastSyncedAt: parsed.lastSyncedAt || null,
          totalMatchedInInbox: Number(parsed.totalMatchedInInbox) || 0,
          seenUids: Array.isArray(parsed.seenUids) ? parsed.seenUids.map(String) : [],
          rawEmails: Array.isArray(parsed.rawEmails) ? parsed.rawEmails : [],
          results: Array.isArray(parsed.results) ? parsed.results : [],
          emailLogs: Array.isArray(parsed.emailLogs) ? parsed.emailLogs : [],
        };
      }
    } catch {}
    return {
      lastSyncedAt: null,
      totalMatchedInInbox: 0,
      seenUids: [],
      rawEmails: [],
      results: [],
      emailLogs: [],
    };
  };

  const writeFlexiQuizCache = (cache: FlexiQuizDiskCache) => {
    try {
      fs.mkdirSync(path.dirname(flexiQuizCacheFile), { recursive: true });
      fs.writeFileSync(flexiQuizCacheFile, JSON.stringify(cache, null, 2), 'utf-8');
    } catch (e) {
      console.error('Failed to write flexiquizCache.json:', e);
    }
  };

  let isFlexiQuizSyncRunning = false;

  const runFlexiQuizImapSync = async (opts: {
    email?: string;
    appPassword?: string;
    limit?: number;
    forceFull?: boolean;
  }) => {
    const email = (opts.email || 'axcelavietnam2022@gmail.com').trim();
    const effectivePassword = String(opts.appPassword || 'qtif mjyp kkur reft').trim();
    const maxEmails = Math.min(250, Math.max(20, Number(opts.limit) || 100));
    const forceFull = Boolean(opts.forceFull);

    const cache = readFlexiQuizCache();
    const seenSet = forceFull ? new Set<string>() : new Set<string>(cache.seenUids);

    const { ImapFlow } = await import('imapflow');
    const { simpleParser } = await import('mailparser');
    const { PDFParse } = await import('pdf-parse');

    const cleanPass = effectivePassword.replace(/\s+/g, '').trim();
    const client = new ImapFlow({
      host: 'imap.gmail.com',
      port: 993,
      secure: true,
      auth: { user: email, pass: cleanPass },
      logger: false,
    });

    await client.connect();

    const lock = await client.getMailboxLock('INBOX');
    const newEmails: any[] = [];
    let totalMatchedInInbox = 0;

    const stripHtml = (html: string): string =>
      html
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
        .replace(/<\/(td|th)>/gi, ' | ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    try {
      const searchCriteria = {
        or: [
          { from: 'flexiquiz' },
          { subject: 'flexiquiz' },
          { subject: 'quiz' },
          { subject: 'reading' },
          { subject: 'listening' },
          { subject: 'writing' },
          { body: 'flexiquiz' },
        ],
      };

      let uids = await client.search(searchCriteria, { uid: true });
      if (!uids || uids.length === 0) {
        const fallbackUids = await client.search(
          { or: [{ subject: 'quiz' }, { subject: 'result' }, { subject: 'test' }] },
          { uid: true }
        );
        if (fallbackUids && fallbackUids.length > 0) {
          uids = fallbackUids;
        }
      }
      totalMatchedInInbox = (uids || []).length;
      const latestUids = (uids || []).slice(-maxEmails).reverse();
      // Chỉ tải các email MỚI chưa từng quét (tiết kiệm 95% thời gian & không mất data cũ)
      const uidsToDownload = latestUids.filter((u) => !seenSet.has(String(u)));

      for (const uid of uidsToDownload) {
        const message = await client.download(String(uid), undefined, { uid: true });
        if (!message?.content) continue;

        const parsed = await simpleParser(message.content);
        const htmlPlain = parsed.html ? stripHtml(String(parsed.html)) : '';
        const combinedText = ((parsed.text || '') + '\n' + htmlPlain).trim();
        let pdfExtractedText = '';

        if (parsed.attachments && parsed.attachments.length > 0) {
          for (const att of parsed.attachments) {
            if (
              att.contentType === 'application/pdf' ||
              att.filename?.toLowerCase().endsWith('.pdf')
            ) {
              try {
                const parser = new PDFParse({ data: att.content });
                const pResult = await parser.getText();
                await parser.destroy();
                const pText = typeof pResult === 'string' ? pResult : pResult?.text || '';
                pdfExtractedText += '\n--- ATTACHMENT PDF: ' + att.filename + ' ---\n' + pText;
              } catch (pdfErr) {
                console.error('Error parsing attached PDF:', pdfErr);
              }
            }
          }
        }

        const item = {
          uid: String(uid),
          subject: parsed.subject || '',
          from: parsed.from?.text || '',
          date: parsed.date ? parsed.date.toISOString() : new Date().toISOString(),
          bodyText: combinedText,
          pdfText: pdfExtractedText,
        };
        newEmails.push(item);
        seenSet.add(String(uid));
      }
    } finally {
      lock.release();
    }

    await client.logout();

    // Hợp nhất email mới với kho đã lưu (không bao giờ mất data cũ)
    const mergedRawMap = new Map<string, any>();
    for (const em of newEmails) mergedRawMap.set(String(em.uid), em);
    if (!forceFull) {
      for (const em of cache.rawEmails) {
        if (!mergedRawMap.has(String(em.uid))) mergedRawMap.set(String(em.uid), em);
      }
    }
    const allRawEmails = Array.from(mergedRawMap.values()).sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    const updatedCache: FlexiQuizDiskCache = {
      ...cache,
      lastSyncedAt: new Date().toISOString(),
      totalMatchedInInbox,
      seenUids: Array.from(seenSet),
      rawEmails: allRawEmails.slice(0, 300),
    };
    writeFlexiQuizCache(updatedCache);

    return {
      newCount: newEmails.length,
      newEmails,
      allEmails: updatedCache.rawEmails,
      totalMatchedInInbox,
      lastSyncedAt: updatedCache.lastSyncedAt,
    };
  };

  // Tự động quét nền mỗi 5 phút để có email mới là cập nhật sẵn vào cache trên server
  setTimeout(() => {
    const bgTick = async () => {
      if (isFlexiQuizSyncRunning) return;
      isFlexiQuizSyncRunning = true;
      try {
        const out = await runFlexiQuizImapSync({ limit: 100, forceFull: false });
        if (out.newCount > 0) {
          console.log(`[FlexiQuiz Auto-Sync] Đã tự động tải thêm ${out.newCount} email mới (tổng lưu ${out.allEmails.length}).`);
        }
      } catch (e) {
        console.warn('[FlexiQuiz Auto-Sync] Background poll skipped:', e instanceof Error ? e.message : e);
      } finally {
        isFlexiQuizSyncRunning = false;
      }
    };
    void bgTick();
    setInterval(() => void bgTick(), 5 * 60 * 1000);
  }, 12_000);

  // Trả về ngay toàn bộ dữ liệu FlexiQuiz đã lưu trên server (không cần quét lại)
  app.get('/api/flexiquiz/cached', (_req, res) => {
    const cache = readFlexiQuizCache();
    res.json({
      success: true,
      lastSyncedAt: cache.lastSyncedAt,
      totalMatchedInInbox: cache.totalMatchedInInbox,
      seenCount: cache.seenUids.length,
      rawEmails: cache.rawEmails,
      results: cache.results,
      emailLogs: cache.emailLogs,
    });
  });

  // Lưu trạng thái kết quả đã parse & chấm Writing AI xuống đĩa để không bao giờ mất data
  app.post('/api/flexiquiz/save-state', (req, res) => {
    try {
      const { results, emailLogs } = req.body || {};
      const cache = readFlexiQuizCache();
      const next: FlexiQuizDiskCache = {
        ...cache,
        results: Array.isArray(results) ? results : cache.results,
        emailLogs: Array.isArray(emailLogs) ? emailLogs : cache.emailLogs,
      };
      writeFlexiQuizCache(next);
      res.json({ success: true, savedResults: next.results.length, savedLogs: next.emailLogs.length });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || String(err) });
    }
  });

  app.post('/api/flexiquiz/sync-emails', async (req, res) => {
    const {
      email = 'axcelavietnam2022@gmail.com',
      password,
      appPassword,
      limit = 100,
      forceFull = false,
    } = req.body || {};
    const effectivePassword = String(appPassword || password || 'qtif mjyp kkur reft').trim();
    if (!effectivePassword) {
      res.status(400).json({
        success: false,
        message: 'Vui lòng cung cấp mật khẩu hoặc Mật khẩu ứng dụng (App Password 16 ký tự).',
      });
      return;
    }

    if (isFlexiQuizSyncRunning) {
      const cache = readFlexiQuizCache();
      res.json({
        success: true,
        alreadyRunning: true,
        newCount: 0,
        count: cache.rawEmails.length,
        totalMatchedInInbox: cache.totalMatchedInInbox,
        lastSyncedAt: cache.lastSyncedAt,
        newEmails: [],
        data: cache.rawEmails,
      });
      return;
    }

    isFlexiQuizSyncRunning = true;
    try {
      const out = await runFlexiQuizImapSync({
        email,
        appPassword: effectivePassword,
        limit,
        forceFull: Boolean(forceFull),
      });
      res.json({
        success: true,
        newCount: out.newCount,
        count: out.allEmails.length,
        totalMatchedInInbox: out.totalMatchedInInbox,
        lastSyncedAt: out.lastSyncedAt,
        newEmails: out.newEmails,
        data: out.allEmails,
      });
    } catch (err: any) {
      console.error('IMAP sync error:', err);
      let errorMsg = err?.message || String(err);
      const isAuthFail =
        errorMsg.includes('AUTHENTICATIONFAILED') ||
        errorMsg.includes('Invalid credentials') ||
        errorMsg.includes('Invalid login');
      if (isAuthFail) {
        errorMsg =
          'Google đã từ chối mật khẩu thông thường vì tài khoản có bật bảo mật 2 lớp (2FA). Bạn cần tạo "Mật khẩu ứng dụng" (App Password gồm 16 chữ cái) tại: https://myaccount.google.com/apppasswords rồi nhập vào để kết nối an toàn.';
      }
      res.json({ success: false, message: errorMsg, isAuthFail });
    } finally {
      isFlexiQuizSyncRunning = false;
    }
  });

  app.post('/api/flexiquiz/parse-file', async (req, res) => {
    try {
      const { base64, fileName = 'report.pdf' } = req.body || {};
      if (!base64) {
        res.status(400).json({ success: false, message: 'Thiếu dữ liệu base64 của file' });
        return;
      }

      const buffer = Buffer.from(base64, 'base64');
      const lower = fileName.toLowerCase();
      let extractedText = '';

      if (lower.endsWith('.pdf')) {
        const { PDFParse } = await import('pdf-parse');
        const parser = new PDFParse({ data: buffer });
        const pResult = await parser.getText();
        await parser.destroy();
        extractedText = typeof pResult === 'string' ? pResult : pResult?.text || '';
      } else if (lower.endsWith('.eml')) {
        const { simpleParser } = await import('mailparser');
        const parsed = await simpleParser(buffer);
        extractedText = (parsed.text || '') + '\n' + (parsed.html || '');
        if (parsed.attachments) {
          const { PDFParse } = await import('pdf-parse');
          for (const att of parsed.attachments) {
            if (
              att.contentType === 'application/pdf' ||
              att.filename?.toLowerCase().endsWith('.pdf')
            ) {
              try {
                const p = new PDFParse({ data: att.content });
                const pt = await p.getText();
                await p.destroy();
                const cleanPt = typeof pt === 'string' ? pt : pt?.text || '';
                extractedText += '\n--- ATTACHED PDF ---\n' + cleanPt;
              } catch {}
            }
          }
        }
      } else {
        extractedText = buffer.toString('utf-8');
      }

      res.json({ success: true, text: extractedText, fileName });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        message: `Lỗi đọc file: ${err?.message || String(err)}`,
      });
    }
  });

  // Chấm điểm bài Writing bằng Gemini AI theo chuẩn Cambridge CEFR
  app.post('/api/flexiquiz/grade-writing', async (req, res) => {
    try {
      const {
        studentName = 'Học viên',
        targetLevel = 'B1',
        writingPrompt = '',
        writingSubmission = '',
      } = req.body || {};

      if (!writingSubmission || writingSubmission.trim().length < 15) {
        res.status(400).json({
          success: false,
          message: 'Nội dung bài viết quá ngắn hoặc chưa có bài làm để chấm.',
        });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({ success: false, error: 'Chưa cấu hình GEMINI_API_KEY trên server.' });
        return;
      }
      const maxScore = targetLevel === 'A2' ? 30 : 40;

      if (!ai) {
        // Fallback heuristic scoring if no Gemini key available
        const words = writingSubmission.trim().split(/\s+/).length;
        const fallbackRaw = targetLevel === 'A2' ? Math.min(26, Math.max(14, Math.round(words / 4))) : Math.min(34, Math.max(18, Math.round(words / 5)));
        res.json({
          success: true,
          data: {
            rawScore: fallbackRaw,
            maxScore,
            strengths: 'Hoàn thành bài viết tương đối mạch lạc, truyền tải được các ý chính của đề bài.',
            improvements: 'Cần chú ý đa dạng cấu trúc ngữ pháp và sử dụng thêm các từ vựng liên kết câu.',
            detailedFeedback: 'Bài viết đạt yêu cầu cơ bản về độ dài và nội dung theo cấp độ mục tiêu.',
          },
        });
        return;
      }

      const prompt = `
Bạn là chuyên gia giám khảo khảo thí tiếng Anh Cambridge (Cambridge English Writing Examiner) của Axcela Vietnam.
Hãy ĐỐI CHIẾU TRỰC TIẾP ĐỀ BÀI (CÂU HỎI) VỚI BÀI LÀM CỦA HỌC VIÊN dưới đây để chấm điểm thật khách quan và chuẩn xác theo đúng chuẩn Cambridge Assessment English:

- Họ tên học viên: ${studentName}
- Cấp độ mục tiêu: Cambridge ${targetLevel} (${targetLevel === 'A2' ? 'A2 Key - KET, Thang điểm tối đa: 30, độ dài chuẩn ~25-35 từ/part' : targetLevel === 'B2' ? 'B2 First - FCE, Thang điểm tối đa: 40, độ dài chuẩn ~140-190 từ/part' : 'B1 Preliminary - PET, Thang điểm tối đa: 40, độ dài chuẩn ~100 từ/part'})
${
  writingPrompt
    ? `- ĐỀ BÀI / CÂU HỎI GỐC TRÊN FLEXIQUIZ:\n"""\n${writingPrompt}\n"""\n`
    : ''
}- ĐOẠN BÀI VIẾT CỦA HỌC VIÊN:
"""
${writingSubmission}
"""

QUY TẮC CHẤM ĐIỂM BẮT BUỘC (ĐỐI CHIẾU CÂU HỎI <-> CÂU TRẢ LỜI):
1. Content (0-5): Học viên có trả lời ĐÚNG TRỌNG TÂM đề bài không? Đã đề cập đủ các ý bắt buộc trong đề chưa (VD: Part 1 đủ cả 3 mục Notes 1, 2 và ý riêng 3; Part 2 trả lời đủ các câu hỏi phụ trong đề)? Có bị lạc đề hay sót ý nào không?
2. Communicative Achievement (0-5): Đúng thể loại đề yêu cầu chưa (Essay / Email thân mật / Report trang trọng / Review...)? Văn phong có phù hợp với đối tượng người đọc đề yêu cầu không?
3. Organisation (0-5): Bố cục, phân đoạn, từ nối mạch lạc, độ dài có đạt ngưỡng chuẩn ${targetLevel} không? (Nếu đề Part 2 chỉ yêu cầu chọn 1 câu nhưng học viên viết nhiều câu, hãy ghi nhận rõ và chấm công bằng theo chất lượng các phần đã hoàn thành tốt nhất).
4. Language (0-5): Độ chuẩn xác ngữ pháp, thì động từ, chính tả, collocation và độ phong phú từ vựng so với chuẩn ${targetLevel}.

Yêu cầu xuất kết quả theo định dạng JSON (giải thích tiếng Việt rõ ràng, có dẫn chứng tiếng Anh nguyên văn từ bài học viên):
- rawScore: Điểm thô thực tế (từ 0 đến ${maxScore}).
- maxScore: ${maxScore}
- wordCount: Tổng số từ thực tế học viên đã viết.
- cleanedStudentEssay: Nguyên văn đoạn bài viết của học viên (giữ nguyên lỗi gốc để đối chiếu, giữ rõ các nhãn [Part 1], [Part 2] nếu có).
- levelJustification: Giải thích 2-3 câu THẬT CỤ THỂ "Tại sao bài viết này đạt mức điểm / CEFR level đó?" (nêu rõ mức độ bám sát đề bài/câu hỏi, điểm mạnh kéo điểm lên và hạn chế cụ thể nào khiến chưa lên được bậc cao hơn).
- criteriaBreakdown: Mảng đúng 4 phần tử tương ứng 4 tiêu chí ["Content", "Communicative Achievement", "Organisation", "Language"], mỗi phần tử gồm:
  + criterion: tên tiêu chí
  + score: điểm từ 0 đến 5 (có thể dùng số thập phân như 3.5)
  + maxScore: 5
  + reason: 1-2 câu giải thích cụ thể vì sao chấm mức điểm này (chỉ rõ đối chiếu với yêu cầu đề bài & dẫn chứng từ bài viết).
- annotatedQuotes: Mảng từ 3 đến 6 mục trích dẫn NGUYÊN VĂN các câu/cụm từ trong bài của học viên để chỉ rõ CHẤM CHỖ NÀO:
  + quote: trích nguyên văn câu/cụm từ học viên đã viết
  + type: "strength" (chỗ viết tốt, được cộng điểm) hoặc "error" (chỗ mắc lỗi ngữ pháp/từ vựng/lạc đề, bị trừ điểm)
  + criterion: thuộc tiêu chí nào ("Content" | "Communicative Achievement" | "Organisation" | "Language")
  + explanation: giải thích ngắn gọn vì sao tốt hoặc vì sao bị trừ điểm
  + suggestion: (nếu type="error") gợi ý cách viết lại chuẩn/tự nhiên hơn ở level ${targetLevel} (nếu type="strength" thì để chuỗi rỗng "").
- strengths: 1-2 câu tóm tắt điểm sáng nhất.
- improvements: 1-2 câu tóm tắt điểm cần ưu tiên sửa nhất.
- detailedFeedback: Nhận xét tổng kết học thuật 2-3 câu theo chuẩn Cambridge.
`.trim();

      const response = await generateContentWithFallback(
        ai,
        {
          model: 'gemini-3.5-flash-lite',
          contents: prompt,
          config: {
            systemInstruction:
              'You are a strict, transparent Cambridge English Writing Examiner. Always compare the exact exam prompt against the learner essay and cite exact quotes to justify the score and CEFR level. Respond in valid JSON.',
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseSchema: {
            type: Type.OBJECT,
            properties: {
              rawScore: { type: Type.NUMBER, description: `Score between 0 and ${maxScore}` },
              maxScore: { type: Type.NUMBER },
              wordCount: { type: Type.NUMBER },
              cleanedStudentEssay: { type: Type.STRING },
              levelJustification: { type: Type.STRING },
              criteriaBreakdown: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    criterion: { type: Type.STRING },
                    score: { type: Type.NUMBER },
                    maxScore: { type: Type.NUMBER },
                    reason: { type: Type.STRING },
                  },
                  required: ['criterion', 'score', 'maxScore', 'reason'],
                },
              },
              annotatedQuotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    quote: { type: Type.STRING },
                    type: { type: Type.STRING },
                    criterion: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    suggestion: { type: Type.STRING },
                  },
                  required: ['quote', 'type', 'criterion', 'explanation', 'suggestion'],
                },
              },
              strengths: { type: Type.STRING },
              improvements: { type: Type.STRING },
              detailedFeedback: { type: Type.STRING },
            },
            required: [
              'rawScore',
              'maxScore',
              'wordCount',
              'cleanedStudentEssay',
              'levelJustification',
              'criteriaBreakdown',
              'annotatedQuotes',
              'strengths',
              'improvements',
              'detailedFeedback',
            ],
          },
        },
        },
        25000
      );

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json({ success: true, data: parsed });
    } catch (err: any) {
      console.error('Error grading writing:', err);
      res.status(500).json({ success: false, message: `Lỗi chấm bài Writing: ${err?.message || String(err)}` });
    }
  });

  // ==========================================
  // LARK BASE (BITABLE) AUTOMATIC SYNC API
  // Base Token: Tyucb0LedarzBFscqldjWsBvpmh
  // Table ID:   tblbvUN1S12VD4K0
  // View ID:    vewWynsUYJ
  // ==========================================
  const LARK_BASE_DATA_PATH = path.join(process.cwd(), 'src', 'data', 'larkBaseEntryRecords.json');

  const loadLarkBaseRecordsFromFile = (): Record<string, any> => {
    try {
      if (fs.existsSync(LARK_BASE_DATA_PATH)) {
        const raw = fs.readFileSync(LARK_BASE_DATA_PATH, 'utf-8');
        return JSON.parse(raw);
      }
    } catch (err) {
      console.warn('Lỗi đọc larkBaseEntryRecords.json:', err);
    }
    return {};
  };

  const saveLarkBaseRecordsToFile = (records: Record<string, any>): void => {
    try {
      fs.writeFileSync(LARK_BASE_DATA_PATH, JSON.stringify(records, null, 2), 'utf-8');
    } catch (err) {
      console.error('Lỗi ghi larkBaseEntryRecords.json:', err);
    }
  };

  // 1. Lấy danh sách Entry Speaking đã sync từ Lark Base
  app.get('/api/lark-base/records', (req, res) => {
    const records = loadLarkBaseRecordsFromFile();
    res.json({
      success: true,
      count: Object.keys(records).length,
      records,
      baseToken: 'Tyucb0LedarzBFscqldjWsBvpmh',
      tableId: 'tblbvUN1S12VD4K0',
      viewId: 'vewWynsUYJ',
    });
  });

  // 2. Kích hoạt đồng bộ tự động từ Lark Base OpenAPI
  app.post('/api/lark-base/sync', async (req, res) => {
    try {
      const {
        appId = process.env.LARK_APP_ID || '',
        appSecret = process.env.LARK_APP_SECRET || '',
        apiToken = process.env.LARK_BASE_API_TOKEN || '',
        appToken = 'Tyucb0LedarzBFscqldjWsBvpmh',
        tableId = 'tblbvUN1S12VD4K0',
        viewId = 'vewWynsUYJ',
      } = req.body || {};

      const currentRecords = loadLarkBaseRecordsFromFile();

      // Nếu có App ID & Secret hoặc Personal Base API Token, gọi trực tiếp Lark Open API
      if ((appId && appSecret) || apiToken) {
        let bearerToken = apiToken;
        if (!bearerToken && appId && appSecret) {
          const authRes = await fetch('https://open.larksuite.com/open-apis/auth/v3/tenant_access_token/internal', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ app_id: appId, app_secret: appSecret }),
          });
          const authData: any = await authRes.json();
          if (!authData.tenant_access_token) {
            throw new Error(authData.msg || 'Không lấy được tenant_access_token từ Lark Open API');
          }
          bearerToken = authData.tenant_access_token;
        }

        const url = `https://open.larksuite.com/open-apis/bitable/v1/apps/${appToken}/tables/${tableId}/records?page_size=500&view_id=${viewId}`;
        const larkRes = await fetch(url, {
          headers: {
            Authorization: `Bearer ${bearerToken}`,
          },
        });
        const larkData: any = await larkRes.json();

        if (larkData.code !== 0 && !larkData.data?.items) {
          throw new Error(larkData.msg || 'Không thể lấy dữ liệu bảng tblbvUN1S12VD4K0 từ Lark Base');
        }

        const items: any[] = larkData.data?.items || [];
        let newCount = 0;

        items.forEach((item) => {
          const fields = item.fields || {};
          let email = '';
          let speaking = '';
          let name = '';
          let testDate = '';

          for (const [k, v] of Object.entries(fields)) {
            const kl = k.toLowerCase();
            const valStr = typeof v === 'string' ? v : Array.isArray(v) ? (v[0]?.text || v[0] || '') : (v as any)?.text || String(v || '');
            if (kl.includes('email') || valStr.includes('@')) {
              if (!email && valStr.includes('@')) email = valStr.trim().toLowerCase();
            } else if (kl.includes('speaking') || kl.includes('nói') || kl.includes('đánh giá') || kl.includes('phỏng vấn')) {
              if (!speaking) speaking = valStr.trim();
            } else if (kl.includes('tên') || kl.includes('name') || kl.includes('học viên')) {
              if (!name) name = valStr.trim();
            } else if (kl.includes('ngày') || kl.includes('date') || kl.includes('thời gian')) {
              if (!testDate) testDate = valStr.trim();
            }
          }

          if (email) {
            currentRecords[email] = {
              email,
              studentName: name || currentRecords[email]?.studentName || '',
              studentId: currentRecords[email]?.studentId || '',
              level: currentRecords[email]?.level || 'CEFR-A2',
              testDate: testDate || currentRecords[email]?.testDate || new Date().toLocaleDateString('vi-VN'),
              rawSpeakingFeedback: speaking || currentRecords[email]?.rawSpeakingFeedback || '',
              fluency: 2.5,
              coherence: 2.5,
              vocabulary: 2.5,
              grammar: 2.5,
              pronunciation: 2.5,
              source: 'Lark Base API (tblbvUN1S12VD4K0)',
              syncedAt: new Date().toISOString(),
            };
            newCount++;
          }
        });

        saveLarkBaseRecordsToFile(currentRecords);

        res.json({
          success: true,
          message: `Đã đồng bộ tự động thành công ${newCount} bản ghi từ Lark Base!`,
          count: Object.keys(currentRecords).length,
          records: currentRecords,
        });
        return;
      }

      // Nếu chưa có App ID / Secret từ Lark, trả về kho dữ liệu đã sync sẵn
      res.json({
        success: true,
        message: `Đã nạp ${Object.keys(currentRecords).length} hồ sơ Entry Speaking từ Lark Base cache.`,
        count: Object.keys(currentRecords).length,
        records: currentRecords,
        requiresLarkCredentials: false,
      });
    } catch (err: any) {
      console.error('Lark Base sync error:', err);
      res.status(500).json({
        success: false,
        message: `Lỗi đồng bộ từ Lark Base: ${err?.message || String(err)}`,
      });
    }
  });

  // 3. Webhook nhận cập nhật tự động từ Lark Base Automation
  app.post('/api/lark-base/webhook', (req, res) => {
    try {
      const payload = req.body || {};
      // Lark challenge verification (nếu Lark gửi xác thực webhook)
      if (payload.challenge) {
        res.json({ challenge: payload.challenge });
        return;
      }

      const currentRecords = loadLarkBaseRecordsFromFile();
      const record = payload.record || payload.fields || payload;
      const email = (record.email || record['Email'] || record['Email học viên'] || '').trim().toLowerCase();
      const speaking = (record.speaking || record['Speaking'] || record['Nhận xét Speaking'] || '').trim();

      if (email && email.includes('@')) {
        currentRecords[email] = {
          email,
          studentName: record.studentName || record['Tên học viên'] || currentRecords[email]?.studentName || '',
          studentId: record.studentId || currentRecords[email]?.studentId || '',
          level: record.level || currentRecords[email]?.level || 'CEFR-A2',
          testDate: record.testDate || new Date().toLocaleDateString('vi-VN'),
          rawSpeakingFeedback: speaking || currentRecords[email]?.rawSpeakingFeedback || '',
          fluency: 2.5,
          coherence: 2.5,
          vocabulary: 2.5,
          grammar: 2.5,
          pronunciation: 2.5,
          source: 'Lark Base Webhook',
          syncedAt: new Date().toISOString(),
        };
        saveLarkBaseRecordsToFile(currentRecords);
      }

      res.json({ success: true, message: 'Đã nhận webhook cập nhật từ Lark Base.' });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || String(err) });
    }
  });

  // 4. Lưu trực tiếp hàng loạt bản ghi Entry Speaking
  app.post('/api/lark-base/save-records', (req, res) => {
    try {
      const { records = {} } = req.body || {};
      const current = loadLarkBaseRecordsFromFile();
      Object.assign(current, records);
      saveLarkBaseRecordsToFile(current);
      res.json({ success: true, count: Object.keys(current).length });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err?.message || String(err) });
    }
  });


  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Axcela Learning Journey Hub server listening on http://localhost:${PORT}`);
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    if (err.code === 'EADDRINUSE') {
      const nextPort = PORT + 1;
      console.warn(`Port ${PORT} is already in use. Retrying on port ${nextPort}...`);
      app.listen(nextPort, '0.0.0.0', () => {
        console.log(`Axcela Learning Journey Hub server listening on http://localhost:${nextPort}`);
      });
    } else {
      console.error('Server error:', err);
    }
  });
}

startServer();

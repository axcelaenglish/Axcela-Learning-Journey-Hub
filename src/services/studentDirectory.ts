import { ReportRecord, StudentRecord } from '../types/lj';
import { cleanStudentFullName } from '../utils/formatters';
import defaultStudentsRaw from '../data/defaultStudentDirectory.json';

export type ClassProgramType = 'App' | 'Cam' | 'Internal';
export type CustomerSegment = 'B2B' | 'B2C';

export interface StudentDirectoryItem {
  studentId: string;
  fullName: string;
  email: string;
  level?: string;
  classCode?: string;
  classType?: string;
  classLabel?: string;
  programType?: ClassProgramType;
  customerSegment?: CustomerSegment;
  status?: string;
  startDate?: string;
}

const STORAGE_KEY = 'axcela_student_directory_v2';

export const DEFAULT_STUDENT_DIRECTORY: StudentDirectoryItem[] = defaultStudentsRaw as StudentDirectoryItem[];

/**
 * Phân định học viên B2B hay B2C dựa vào mã lớp (classCode / classId):
 * - Nếu mã lớp bắt đầu hoặc chứa 'PBL' hoặc 'AX' -> B2C (Khách hàng cá nhân)
 * - Còn lại -> B2B (Khách hàng doanh nghiệp: EWS, HM, ...)
 */
export function inferCustomerSegment(classCode?: string, classLabel?: string): CustomerSegment {
  const code = (classCode || '').toUpperCase().trim();
  const label = (classLabel || '').toUpperCase().trim();
  if (
    code.startsWith('PBL') ||
    code.startsWith('AX') ||
    code.includes('PBL') ||
    code.includes('AX') ||
    label.startsWith('PBL') ||
    label.startsWith('AX')
  ) {
    return 'B2C';
  }
  return 'B2B';
}

/**
 * Suy đoán kiểu lớp từ mã lớp (classCode) và tên lớp (classLabel):
 * - Nếu chứa 'RS' hoặc 'Rosetta' -> lớp App (3 thành phần: Teacher, Coach, App RS)
 * - Nếu chứa 'interview' hoặc 'test' hoặc 'nội bộ' hoặc 'internal' -> lớp Internal
 * - Còn lại -> lớp Cam (Teacher & Coach)
 */
export function inferDirectoryProgramType(classCode?: string, classLabel?: string): ClassProgramType {
  const combined = `${classCode || ''} ${classLabel || ''}`.toUpperCase();
  if (
    combined.includes('INTERVIEW') ||
    combined.includes('TEST') ||
    combined.includes('NỘI BỘ') ||
    combined.includes('INTERNAL')
  ) {
    return 'Internal';
  }
  if (combined.includes('RS') || combined.includes('ROSETTA')) {
    return 'App';
  }
  return 'Cam';
}

export function loadStudentDirectory(): StudentDirectoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Failed to load student directory from localStorage:', err);
  }
  return DEFAULT_STUDENT_DIRECTORY;
}

export function saveStudentDirectory(items: StudentDirectoryItem[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch (err) {
    console.warn('Failed to save student directory to localStorage:', err);
  }
}

export function resetStudentDirectoryToDefault(): StudentDirectoryItem[] {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (err) {
    console.warn('Failed to clear student directory in localStorage:', err);
  }
  return DEFAULT_STUDENT_DIRECTORY;
}

/**
 * Intelligent parser for student directory input text (TSV/CSV/Text).
 * Supports the official Axcela 10-column tab-separated or comma-separated format:
 * ["student_id", "student_last_name", "student_first_name", "status", "class_id", "type", "class_level", "class_label", "class_start", "student_email"]
 * Sử dụng composite key (studentId + classCode) để bảo toàn 100% tất cả các lớp của học viên (không bị ghi đè khi 1 học viên học nhiều lớp).
 */
export function parseStudentDirectoryText(rawText: string): StudentDirectoryItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const byCompositeKey = new Map<string, StudentDirectoryItem>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip comment lines or tags
    if (line.startsWith('#') || line.startsWith('<') || line.startsWith('//')) {
      continue;
    }

    // Determine delimiter: tab, comma, or semicolon
    const delimiter = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    const parts = line.split(delimiter).map((p) => p.replace(/^["']|["']$/g, '').trim());

    // Skip header line if detected
    const lowerLine = line.toLowerCase();
    if (
      lowerLine.includes('student_id') ||
      lowerLine.includes('student id') ||
      lowerLine.includes('mã hv') ||
      (lowerLine.includes('họ') && lowerLine.includes('tên') && lowerLine.includes('email'))
    ) {
      continue;
    }

    // Check if line contains a Student ID pattern (e.g. C-2200002, IMP-1, etc.)
    let studentId = '';
    const idMatch = line.match(/\b([A-Z]-\d{5,8})\b/i);
    if (idMatch) {
      studentId = idMatch[1].toUpperCase();
    } else if (parts[0] && parts[0].length >= 3 && !parts[0].includes('@')) {
      studentId = parts[0].toUpperCase();
    }

    if (!studentId || studentId === 'STUDENT_ID') continue;

    // Extract email from line
    let email = '';
    const emailMatch = line.match(/([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    if (emailMatch) {
      email = emailMatch[1].trim();
    }

    let fullName = '';
    let status = '';
    let classCode = '';
    let classType = '';
    let level = '';
    let classLabel = '';
    let startDate = '';

    // If 10-column format as provided:
    // [0]: ID, [1]: Họ đệm, [2]: Tên, [3]: Status, [4]: ClassCode, [5]: ClassType, [6]: Level, [7]: Class Label, [8]: Date, [9]: Email
    if (parts.length >= 7) {
      const hoDem = parts[1] || '';
      const ten = parts[2] || '';
      fullName = (hoDem + ' ' + ten).trim();
      status = parts[3] || 'Active';
      classCode = parts[4] || '';
      classType = parts[5] || 'Fixed';
      level = parts[6] || 'CEFR-B1';
      classLabel = parts[7] || '';
      if (!fullName && parts[7]) {
        fullName = parts[7];
      }
      startDate = parts[8] || '';
      if (!email && parts[9] && parts[9].includes('@')) {
        email = parts[9].replace(/[;\s]+$/, '');
      }
    } else {
      // General fallback extraction
      const nonIdParts = parts.filter((p) => p !== studentId && !p.includes('@'));
      if (nonIdParts.length > 0) {
        fullName = nonIdParts[0];
      }
    }

    const programType = inferDirectoryProgramType(classCode, classLabel);
    const customerSegment = inferCustomerSegment(classCode, classLabel);
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    // Composite key ensures each class enrollment of a student is preserved independently
    const compKey = classCode
      ? `${studentId}__${classCode.toUpperCase().trim()}`
      : `${studentId}__SINGLE`;

    const existing = byCompositeKey.get(compKey);

    if (!existing) {
      byCompositeKey.set(compKey, {
        studentId,
        fullName: fullName || studentId,
        email: isValidEmail ? email : '',
        level: level || 'CEFR-B1',
        classCode,
        classType: classType || 'Fixed',
        classLabel: classLabel || (classCode ? `${classCode} · ${fullName}` : ''),
        programType,
        customerSegment,
        status: status || 'Active',
        startDate,
      });
    } else {
      const isNewer = Boolean(startDate && startDate > (existing.startDate || ''));
      byCompositeKey.set(compKey, {
        studentId,
        fullName: fullName || existing.fullName,
        email: isValidEmail ? email : existing.email,
        level: isNewer && level ? level : (existing.level || level || 'CEFR-B1'),
        classCode: classCode || existing.classCode,
        classType: isNewer && classType ? classType : (existing.classType || classType),
        classLabel: classLabel || existing.classLabel,
        programType: programType || existing.programType,
        customerSegment: customerSegment || existing.customerSegment,
        status: isNewer && status ? status : (existing.status || status),
        startDate: isNewer ? startDate : (existing.startDate || startDate),
      });
    }
  }

  // Return items sorted by studentId, then classCode/startDate so multiple classes of the same student stay contiguous
  return Array.from(byCompositeKey.values()).sort((a, b) => {
    const c = a.studentId.localeCompare(b.studentId);
    if (c !== 0) return c;
    return (a.classCode || '').localeCompare(b.classCode || '');
  });
}

/**
 * Enriches students list with real emails, full names, levels and class codes from the directory.
 * Tra cứu theo ưu tiên:
 * 1. Khóa kết hợp (studentId + classCode)
 * 2. classCode
 * 3. studentId
 * 4. Họ tên học viên
 */
export function enrichStudentsWithDirectory(
  students: StudentRecord[],
  directory: StudentDirectoryItem[]
): StudentRecord[] {
  const byComp = new Map<string, StudentDirectoryItem>();
  const byClass = new Map<string, StudentDirectoryItem>();
  const byStudent = new Map<string, StudentDirectoryItem>();
  const byName = new Map<string, StudentDirectoryItem>();

  directory.forEach((item) => {
    const sid = item.studentId?.toUpperCase().trim();
    const cid = item.classCode?.toUpperCase().trim();
    const name = item.fullName?.toLowerCase().replace(/\s+/g, ' ').trim();

    if (sid && cid) byComp.set(`${sid}__${cid}`, item);
    if (cid && !byClass.has(cid)) byClass.set(cid, item);
    if (sid) {
      const existing = byStudent.get(sid);
      if (!existing || (!existing.email && item.email)) {
        byStudent.set(sid, item);
      }
    }
    if (name && !byName.has(name)) byName.set(name, item);
  });

  return students.map((st) => {
    const sid = st.studentId?.toUpperCase().trim();
    const cid = st.classCode?.toUpperCase().trim();
    const name = st.fullName?.toLowerCase().replace(/\s+/g, ' ').trim();

    const matched =
      (sid && cid ? byComp.get(`${sid}__${cid}`) : null) ||
      (cid ? byClass.get(cid) : null) ||
      (sid ? byStudent.get(sid) : null) ||
      (name ? byName.get(name) : null);

    if (!matched) return st;

    return {
      ...st,
      fullName: cleanStudentFullName(matched.fullName || st.fullName),
      email: matched.email || st.email,
      level: st.level || matched.level || 'CEFR-B1',
      classCode: st.classCode || matched.classCode,
      startDate: st.startDate || matched.startDate || '',
    };
  });
}

/**
 * Enriches reports list with real student emails from the directory.
 */
export function enrichReportsWithDirectory(
  reports: ReportRecord[],
  directory: StudentDirectoryItem[]
): ReportRecord[] {
  const byComp = new Map<string, StudentDirectoryItem>();
  const byClass = new Map<string, StudentDirectoryItem>();
  const byStudent = new Map<string, StudentDirectoryItem>();
  const byName = new Map<string, StudentDirectoryItem>();

  directory.forEach((item) => {
    const sid = item.studentId?.toUpperCase().trim();
    const cid = item.classCode?.toUpperCase().trim();
    const name = item.fullName?.toLowerCase().replace(/\s+/g, ' ').trim();

    if (sid && cid) byComp.set(`${sid}__${cid}`, item);
    if (cid && !byClass.has(cid)) byClass.set(cid, item);
    if (sid) {
      const existing = byStudent.get(sid);
      if (!existing || (!existing.email && item.email)) {
        byStudent.set(sid, item);
      }
    }
    if (name && !byName.has(name)) byName.set(name, item);
  });

  return reports.map((rep) => {
    const sid = rep.studentId?.toUpperCase().trim();
    const cid = rep.classCode?.toUpperCase().trim();
    const name = rep.fullName?.toLowerCase().replace(/\s+/g, ' ').trim();

    const matched =
      (sid && cid ? byComp.get(`${sid}__${cid}`) : null) ||
      (cid ? byClass.get(cid) : null) ||
      (sid ? byStudent.get(sid) : null) ||
      (name ? byName.get(name) : null);

    if (!matched || !matched.email) return rep;

    if (!rep.email || rep.email.includes('placeholder') || rep.email.includes('example.com') || rep.email !== matched.email) {
      return {
        ...rep,
        email: matched.email,
        fullName: cleanStudentFullName(matched.fullName || rep.fullName),
      };
    }
    return rep;
  });
}

/**
 * Exports directory items to Tab-Separated Values (TSV) string.
 */
export function exportStudentDirectoryToTsv(directory: StudentDirectoryItem[]): string {
  const header = ['Mã HV', 'Họ và tên', 'Trạng thái', 'Mã lớp', 'Tên lớp', 'Kiểu lớp', 'Phân loại', 'Level', 'Ngày bắt đầu', 'Email'].join('\t');
  const rows = directory.map((d) =>
    [
      d.studentId,
      d.fullName,
      d.status || 'Active',
      d.classCode || '',
      d.classLabel || '',
      d.programType || 'Cam',
      d.classType || 'Fixed',
      d.level || 'CEFR-B1',
      d.startDate || '',
      d.email || '',
    ].join('\t')
  );
  return [header, ...rows].join('\n');
}

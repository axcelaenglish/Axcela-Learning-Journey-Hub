import defaultStaffData from '../data/defaultStaffDirectory.json';

export interface StaffPerson {
  id?: string;
  name: string;
  email: string;
  phone?: string;
}

export interface StaffAssignment {
  studentId?: string;
  studentName?: string;
  classLabel?: string;
  teachers: StaffPerson[];
  coaches: StaffPerson[];
}

export interface StaffLookupResult {
  teachers: StaffPerson[];
  coaches: StaffPerson[];
  primaryTeacher?: StaffPerson;
  primaryCoach?: StaffPerson;
  ccEmails: string[];
}

const STORAGE_KEY = 'axcela_staff_directory';

export function normalizeSearchKey(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFC')
    .replace(/^(n|rs)\s*[-:]?\s*/i, '')
    .replace(/\s+rs\b/gi, '')
    .replace(/group\s+[a-z0-9+]+/gi, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Load staff assignments from localStorage or fall back to pre-seeded 376 records
 */
export function loadStaffDirectory(): StaffAssignment[] {
  if (typeof window === 'undefined') {
    return defaultStaffData as StaffAssignment[];
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as StaffAssignment[];
      }
    }
  } catch (err) {
    console.warn('Failed to parse staff directory from localStorage:', err);
  }
  return defaultStaffData as StaffAssignment[];
}

/**
 * Save staff assignments to localStorage
 */
export function saveStaffDirectory(entries: StaffAssignment[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch (err) {
    console.error('Failed to save staff directory to localStorage:', err);
  }
}

/**
 * Reset staff assignments to default pre-seeded dataset
 */
export function resetStaffDirectoryToDefault(): StaffAssignment[] {
  saveStaffDirectory(defaultStaffData as StaffAssignment[]);
  return defaultStaffData as StaffAssignment[];
}

/**
 * Find assigned teacher(s) and coach(es) for a given student ID or name
 */
export function findStaffForStudent(
  directory: StaffAssignment[],
  studentId: string,
  studentName?: string
): StaffLookupResult {
  const cleanId = (studentId || '').trim().toUpperCase();
  const normName = normalizeSearchKey(studentName || '');

  // 1. Direct ID match
  if (cleanId) {
    const matchedById = directory.find(
      (entry) => entry.studentId && entry.studentId.trim().toUpperCase() === cleanId
    );
    if (matchedById && (matchedById.teachers.length > 0 || matchedById.coaches.length > 0)) {
      return buildResult(matchedById);
    }
  }

  // 2. Name or class label match
  if (normName) {
    const matchedByName = directory.find((entry) => {
      const entryNameNorm = normalizeSearchKey(entry.studentName || '');
      const entryLabelNorm = normalizeSearchKey(entry.classLabel || '');
      return (
        (entryNameNorm && (entryNameNorm === normName || normName.includes(entryNameNorm) || entryNameNorm.includes(normName))) ||
        (entryLabelNorm && (entryLabelNorm === normName || normName.includes(entryLabelNorm) || entryLabelNorm.includes(normName)))
      );
    });

    if (matchedByName) {
      return buildResult(matchedByName);
    }
  }

  return {
    teachers: [],
    coaches: [],
    ccEmails: [],
  };
}

function buildResult(entry: StaffAssignment): StaffLookupResult {
  const primaryTeacher = entry.teachers[0];
  const primaryCoach = entry.coaches[0];

  const ccSet = new Set<string>();
  entry.teachers.forEach((t) => {
    if (t.email && t.email.includes('@')) ccSet.add(t.email.trim().toLowerCase());
  });
  entry.coaches.forEach((c) => {
    if (c.email && c.email.includes('@')) ccSet.add(c.email.trim().toLowerCase());
  });

  return {
    teachers: entry.teachers,
    coaches: entry.coaches,
    primaryTeacher,
    primaryCoach,
    ccEmails: Array.from(ccSet),
  };
}

/**
 * Parse CSV or TSV text exported from DBeaver or Google Sheets
 */
export function parseDBeaverCsv(csvText: string): StaffAssignment[] {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  // Determine delimiter: comma or tab
  const headerLine = lines[0];
  const delimiter = headerLine.includes('\t') ? '\t' : ',';

  // Helper to split CSV row respecting quotes
  function parseRow(row: string): string[] {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < row.length; i++) {
      const char = row[i];
      if (char === '"' || char === "'") {
        inQuotes = !inQuotes;
      } else if (char === delimiter && !inQuotes) {
        result.push(current.trim().replace(/^["']|["']$/g, ''));
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim().replace(/^["']|["']$/g, ''));
    return result;
  }

  const rawHeaders = parseRow(headerLine).map((h) => h.toLowerCase().trim());
  
  // Find column indices
  const colSid = rawHeaders.findIndex((h) => h.includes('student_id') || h === 'sid' || h === 'mã hv');
  const colLastName = rawHeaders.findIndex((h) => h.includes('student_last_name') || h === 'họ');
  const colFirstName = rawHeaders.findIndex((h) => h.includes('student_first_name') || h === 'tên');
  const colFullName = rawHeaders.findIndex((h) => h.includes('full_name') || h === 'họ và tên' || h === 'học viên');
  const colClassLabel = rawHeaders.findIndex((h) => h.includes('class_label') || h.includes('lớp') || h.includes('class'));

  const colTeacherId = rawHeaders.findIndex((h) => h.includes('teacher_id'));
  const colTeacherFirst = rawHeaders.findIndex((h) => h.includes('teacher_first_name'));
  const colTeacherLast = rawHeaders.findIndex((h) => h.includes('teacher_last_name'));
  const colTeacherEmail = rawHeaders.findIndex((h) => h.includes('teacher_email') || (h.includes('teacher') && h.includes('email')));
  const colTeacherPhone = rawHeaders.findIndex((h) => h.includes('teacher_phone'));

  const colCoachId = rawHeaders.findIndex((h) => h.includes('coach_id'));
  const colCoachFirst = rawHeaders.findIndex((h) => h.includes('coach_first_name'));
  const colCoachLast = rawHeaders.findIndex((h) => h.includes('coach_last_name'));
  const colCoachEmail = rawHeaders.findIndex((h) => h.includes('coach_email') || (h.includes('coach') && h.includes('email')));
  const colCoachPhone = rawHeaders.findIndex((h) => h.includes('coach_phone'));

  const map = new Map<string, StaffAssignment>();

  for (let idx = 1; idx < lines.length; idx++) {
    const cols = parseRow(lines[idx]);
    if (cols.length === 0) continue;

    const sid = colSid >= 0 ? cols[colSid] || '' : '';
    const lastName = colLastName >= 0 ? cols[colLastName] || '' : '';
    const firstName = colFirstName >= 0 ? cols[colFirstName] || '' : '';
    let studentName = colFullName >= 0 ? cols[colFullName] || '' : '';
    if (!studentName && (lastName || firstName)) {
      studentName = `${lastName} ${firstName}`.trim();
    }
    const classLabel = colClassLabel >= 0 ? cols[colClassLabel] || '' : '';

    const tId = colTeacherId >= 0 ? cols[colTeacherId] || '' : '';
    const tFirst = colTeacherFirst >= 0 ? cols[colTeacherFirst] || '' : '';
    const tLast = colTeacherLast >= 0 ? cols[colTeacherLast] || '' : '';
    const tName = `${tLast} ${tFirst}`.trim();
    const tEmail = colTeacherEmail >= 0 ? cols[colTeacherEmail] || '' : '';
    const tPhone = colTeacherPhone >= 0 ? cols[colTeacherPhone] || '' : '';

    const cId = colCoachId >= 0 ? cols[colCoachId] || '' : '';
    const cFirst = colCoachFirst >= 0 ? cols[colCoachFirst] || '' : '';
    const cLast = colCoachLast >= 0 ? cols[colCoachLast] || '' : '';
    const cName = `${cLast} ${cFirst}`.trim();
    const cEmail = colCoachEmail >= 0 ? cols[colCoachEmail] || '' : '';
    const cPhone = colCoachPhone >= 0 ? cols[colCoachPhone] || '' : '';

    const primaryKey = sid || studentName || classLabel;
    if (!primaryKey) continue;

    let item = map.get(primaryKey);
    if (!item) {
      item = {
        studentId: sid,
        studentName: studentName || classLabel,
        classLabel,
        teachers: [],
        coaches: [],
      };
      map.set(primaryKey, item);
    }

    if (tEmail && tEmail.includes('@') && !item.teachers.some((t) => t.email.toLowerCase() === tEmail.toLowerCase())) {
      item.teachers.push({
        id: tId,
        name: tName || tEmail.split('@')[0],
        email: tEmail,
        phone: tPhone,
      });
    }

    if (cEmail && cEmail.includes('@') && !item.coaches.some((c) => c.email.toLowerCase() === cEmail.toLowerCase())) {
      item.coaches.push({
        id: cId,
        name: cName || cEmail.split('@')[0],
        email: cEmail,
        phone: cPhone,
      });
    }
  }

  return Array.from(map.values());
}

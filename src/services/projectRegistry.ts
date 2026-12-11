import { CheckpointKey, DetailedCriterionFeedback } from '../types/lj';
import {
  ActiveCourseRecord,
  CoachFeedbackRow,
  RawIngestionDataset,
  TeacherFeedbackRow,
  buildRawDatasetFromProjectTables,
  loadRawIngestionDataset,
  saveRawIngestionDataset,
} from './rawIngestion';
import { cleanStudentFullName } from '../utils/formatters';

export interface ProjectSheetConfig {
  id: string;
  code: string;
  name: string;
  sheetUrl: string;
  sheetId: string;
  enabled: boolean; // Tick bật để chạy Learning Journey Portal, tắt để bỏ qua
  lastSyncedAt?: string;
  lastCounts?: {
    classAttendance: number;
    coachAttendance: number;
    teachFeedback: number;
    coachFeedback: number;
  };
  lastError?: string;
}

export interface SynthesizedFeedbackBlock {
  strengths: string;
  improvements: string;
  recommendedFocus: string;
  criterionFeedback: DetailedCriterionFeedback;
}

export interface BilingualMilestoneSynthesis {
  vi: SynthesizedFeedbackBlock;
  en: SynthesizedFeedbackBlock;
  teachingLessonRange: string;
  coachingLessonRange: string;
  teachCount: number;
  coachCount: number;
  coachingPerWeek: number;
  synthesizedAt: string;
}

const PROJECT_REGISTRY_KEY = 'axcela_project_sheets_registry_v1';
const SYNTHESIS_CACHE_KEY = 'axcela_milestone_synthesis_cache_v1';

export const DEFAULT_PROJECT_SHEETS: ProjectSheetConfig[] = [
  {
    id: 'proj-str',
    code: 'STR',
    name: 'Shuttlerock (STR)',
    sheetUrl: 'https://docs.google.com/spreadsheets/d/1wagxs3kBDYwj46SUIXFrjl_4t7oNK6D7sbjtwRY-UYE/edit?usp=drive_link',
    sheetId: '1wagxs3kBDYwj46SUIXFrjl_4t7oNK6D7sbjtwRY-UYE',
    enabled: true,
  },
  {
    id: 'proj-pbl',
    code: 'PBL',
    name: 'PBL Project',
    sheetUrl: 'https://docs.google.com/spreadsheets/d/1doqGqaS5sNYkpGDw0CiZB8kDIA-Y8HowJZUkLK_zkNU/edit?usp=drive_link',
    sheetId: '1doqGqaS5sNYkpGDw0CiZB8kDIA-Y8HowJZUkLK_zkNU',
    enabled: true,
  },
];

export function extractGoogleSheetId(urlOrId: string): string {
  const trimmed = (urlOrId || '').trim();
  const m = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (m && m[1]) return m[1];
  return trimmed;
}

export function loadProjectRegistry(): ProjectSheetConfig[] {
  try {
    const raw = localStorage.getItem(PROJECT_REGISTRY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_PROJECT_SHEETS;
}

export function saveProjectRegistry(projects: ProjectSheetConfig[]): void {
  try {
    localStorage.setItem(PROJECT_REGISTRY_KEY, JSON.stringify(projects));
  } catch {
    // ignore
  }
}

export function loadSynthesisCache(): Record<string, BilingualMilestoneSynthesis> {
  try {
    const raw = localStorage.getItem(SYNTHESIS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveSynthesisToCache(
  key: string,
  data: BilingualMilestoneSynthesis
): Record<string, BilingualMilestoneSynthesis> {
  const current = loadSynthesisCache();
  current[key] = data;
  try {
    localStorage.setItem(SYNTHESIS_CACHE_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
  return current;
}

export function getSynthesisForStudentCheckpoint(
  studentId: string,
  classCode: string | undefined,
  checkpoint: CheckpointKey
): BilingualMilestoneSynthesis | undefined {
  const cache = loadSynthesisCache();
  const cls = (classCode || '').trim().toUpperCase();
  if (cls && cache[`${studentId}|${cls}|${checkpoint}`]) {
    return cache[`${studentId}|${cls}|${checkpoint}`];
  }
  return cache[`${studentId}|${checkpoint}`];
}

/**
 * Tính số buổi Coaching mỗi tuần (k) từ tab `active`:
 * - Nếu có Cột M (Total coaching ss) & Cột N (Total week) -> round(M / N)
 *   VD: No app 192/24 = 8 buổi/tuần; RS app 48/24 = 2 buổi/tuần; RS app 72/24 = 3 buổi/tuần
 * - Fallback: No app (Cam) -> 8, RS app -> 3
 */
export function computeCoachingPerWeek(
  activeCourse?: ActiveCourseRecord,
  coachTotal?: number,
  totalWeeks?: number,
  programType?: string
): number {
  const cTotal = activeCourse?.totalCoachingSessions || coachTotal || 0;
  const weeks = activeCourse?.totalWeeks || totalWeeks || 0;
  if (cTotal > 0 && weeks > 0) {
    const ratio = Math.round(cTotal / weeks);
    if (ratio >= 1 && ratio <= 12) return ratio;
  }
  if (activeCourse?.hasApp === false || programType === 'Cam') return 8;
  return 3;
}

/**
 * Tính khoảng Lesson riêng từng chặng (CP1 / CP2 / CP3):
 * - CP1 (mốc 6): Teaching 1..6, Coaching 1..(6 * k)
 * - CP2 (mốc 11): Teaching 7..11, Coaching (6 * k + 1)..(11 * k)
 * - CP3 (mốc 18): Teaching 12..18, Coaching (11 * k + 1)..(18 * k)
 */
export function getMilestoneLessonRanges(
  checkpoint: CheckpointKey,
  coachingPerWeek: number
): {
  teachStart: number;
  teachEnd: number;
  coachStart: number;
  coachEnd: number;
  teachLabel: string;
  coachLabel: string;
} {
  const k = Math.max(1, coachingPerWeek);
  if (checkpoint === 'CP1') {
    const coachEnd = 6 * k;
    return {
      teachStart: 1,
      teachEnd: 6,
      coachStart: 1,
      coachEnd,
      teachLabel: '1-6',
      coachLabel: `1-${coachEnd}`,
    };
  }
  if (checkpoint === 'CP2') {
    const coachStart = 6 * k + 1;
    const coachEnd = 11 * k;
    return {
      teachStart: 7,
      teachEnd: 11,
      coachStart,
      coachEnd,
      teachLabel: '7-11',
      coachLabel: `${coachStart}-${coachEnd}`,
    };
  }
  const coachStart = 11 * k + 1;
  const coachEnd = 18 * k;
  return {
    teachStart: 12,
    teachEnd: 18,
    coachStart,
    coachEnd,
    teachLabel: '12-18',
    coachLabel: `${coachStart}-${coachEnd}`,
  };
}

function normText(v?: string): string {
  return cleanStudentFullName(v || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function collectMilestoneFeedbackRows(
  dataset: RawIngestionDataset,
  classId: string,
  studentName: string,
  checkpoint: CheckpointKey,
  coachingPerWeek: number
): {
  ranges: ReturnType<typeof getMilestoneLessonRanges>;
  teachFeedbacks: TeacherFeedbackRow[];
  coachFeedbacks: CoachFeedbackRow[];
  matchedClassId: string;
} {
  const ranges = getMilestoneLessonRanges(checkpoint, coachingPerWeek);
  const cid = (classId || '').trim().toLowerCase();
  const sNorm = normText(studentName);

  const nameMatches = (rowName?: string) => {
    const rNorm = normText(rowName);
    if (!rNorm || !sNorm) return false;
    return rNorm === sNorm || rNorm.includes(sNorm) || sNorm.includes(rNorm);
  };

  const classMatches = (rowClassId?: string, targetCid = cid) => {
    if (!targetCid) return false;
    const rc = (rowClassId || '').trim().toLowerCase();
    return rc === targetCid || rc.includes(targetCid) || targetCid.includes(rc);
  };

  const allCoach = dataset.coachFeedback || [];
  const allTeach = dataset.teacherFeedback || [];

  // 1. Đối chiếu tab Coach Feedback theo cả Mã lớp (Col A) + Tên học viên (Col C)
  let matchedCoachAllLessons: CoachFeedbackRow[] = [];
  if (cid) {
    const byClass = allCoach.filter((cf) => classMatches(cf.classId, cid));
    const byBoth = byClass.filter((cf) => nameMatches(cf.studentName));
    matchedCoachAllLessons = byBoth.length > 0 ? byBoth : byClass;
  }
  // Nếu chưa có mã lớp hoặc không khớp mã lớp -> đối chiếu trực tiếp theo Tên học viên ở Col C
  if (matchedCoachAllLessons.length === 0 && sNorm) {
    matchedCoachAllLessons = allCoach.filter((cf) => nameMatches(cf.studentName));
  }

  // Suy ra mã lớp chuẩn từ Coach Feedback nếu học viên chưa có classCode trên Master
  const inferredClassId =
    (cid || (matchedCoachAllLessons[0]?.classId || '').trim().toLowerCase());

  const coachFeedbacks = matchedCoachAllLessons
    .filter((cf) => {
      const lesson = cf.lesson || 0;
      return lesson >= ranges.coachStart && lesson <= ranges.coachEnd;
    })
    .sort((a, b) => (a.lesson || 0) - (b.lesson || 0));

  // 2. Đối chiếu tab Teach Feedback theo Mã lớp (hoặc mã lớp vừa suy ra) + khoảng buổi Lesson của chặng
  const teachFeedbacks = allTeach
    .filter((tf) => {
      const okClass = inferredClassId
        ? classMatches(tf.classId, inferredClassId)
        : false;
      const okName = nameMatches((tf as any).studentName);
      if (!okClass && !okName) return false;
      const lesson = tf.lesson || 0;
      return lesson >= ranges.teachStart && lesson <= ranges.teachEnd;
    })
    .sort((a, b) => (a.lesson || 0) - (b.lesson || 0));

  return {
    ranges,
    teachFeedbacks,
    coachFeedbacks,
    matchedClassId: inferredClassId.toUpperCase(),
  };
}

export async function syncEnabledProjectsFromSheets(
  projects: ProjectSheetConfig[]
): Promise<{
  updatedProjects: ProjectSheetConfig[];
  dataset: RawIngestionDataset;
  syncedCount: number;
  failedProjects: string[];
}> {
  const enabled = projects.filter((p) => p.enabled && p.sheetId);
  if (enabled.length === 0) {
    throw new Error('Chưa có Project nào được tick bật "Chạy Learning Journey".');
  }

  const res = await fetch('/api/projects/sync-sheets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ projects: enabled }),
  });

  if (!res.ok) {
    throw new Error(`Lỗi đồng bộ Multi-Project (HTTP ${res.status})`);
  }

  const json = await res.json();
  if (!json.success || !Array.isArray(json.results)) {
    throw new Error(json.error || 'Không đọc được dữ liệu từ các Google Sheet Project.');
  }

  const resultById = new Map<string, any>();
  const tablesList: any[] = [];
  const failedProjects: string[] = [];

  for (const item of json.results) {
    resultById.set(item.id, item);
    if (item.success && item.tables) {
      tablesList.push(item.tables);
    } else {
      failedProjects.push(`${item.code}: ${item.error || 'Lỗi kết nối'}`);
    }
  }

  const dataset = buildRawDatasetFromProjectTables(tablesList);

  const updatedProjects = projects.map((p) => {
    const r = resultById.get(p.id);
    if (!r) return p;
    return {
      ...p,
      lastSyncedAt: r.syncedAt || new Date().toISOString(),
      lastCounts: r.counts,
      lastError: r.success ? undefined : r.error || 'Lỗi đồng bộ',
    };
  });
  saveProjectRegistry(updatedProjects);

  return {
    updatedProjects,
    dataset,
    syncedCount: tablesList.length,
    failedProjects,
  };
}

export async function synthesizeMilestoneFeedbackWithGemini(params: {
  studentId: string;
  studentName: string;
  honorific: string;
  classCode: string;
  level: string;
  checkpoint: CheckpointKey;
  coachingPerWeek: number;
  dataset: RawIngestionDataset;
}): Promise<BilingualMilestoneSynthesis> {
  const { ranges, teachFeedbacks, coachFeedbacks } = collectMilestoneFeedbackRows(
    params.dataset,
    params.classCode,
    params.studentName,
    params.checkpoint,
    params.coachingPerWeek
  );

  const cacheKey = `${params.studentId}|${params.classCode.toUpperCase()}|${params.checkpoint}`;

  try {
    const res = await fetch('/api/gemini/synthesize-milestone-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: params.studentName,
        honorific: params.honorific,
        classCode: params.classCode,
        level: params.level,
        checkpoint: params.checkpoint,
        teachingLessonRange: ranges.teachLabel,
        coachingLessonRange: ranges.coachLabel,
        teachFeedbacks,
        coachFeedbacks,
      }),
    });

    if (res.ok) {
      const json = await res.json();
      if (json.success && json.data?.vi && json.data?.en) {
        const result: BilingualMilestoneSynthesis = {
          vi: json.data.vi,
          en: json.data.en,
          teachingLessonRange: ranges.teachLabel,
          coachingLessonRange: ranges.coachLabel,
          teachCount: teachFeedbacks.length,
          coachCount: coachFeedbacks.length,
          coachingPerWeek: params.coachingPerWeek,
          synthesizedAt: new Date().toISOString(),
        };
        saveSynthesisToCache(cacheKey, result);
        return result;
      }
    }
  } catch {
    // fallback below
  }

  // Fallback tổng hợp thông minh trực tiếp từ các buổi gốc (khi offline / không có Gemini key)
  const strengthsList = [
    ...teachFeedbacks.map((t) => t.strengths),
    ...coachFeedbacks.map((c) => c.strengths || ''),
  ].filter((s) => s && s.length > 8);
  const grammarList = [
    ...teachFeedbacks.map((t) => t.grammarNeedToImprove),
    ...coachFeedbacks.map((c) => c.grammarNeedToImprove || ''),
  ].filter((s) => s && s.length > 5);
  const pronList = [
    ...teachFeedbacks.map((t) => t.pronunciationNeedToImprove),
    ...coachFeedbacks.map((c) => c.pronunciationNeedToImprove || ''),
  ].filter((s) => s && s.length > 5);
  const howList = [
    ...teachFeedbacks.map((t) => t.grammarHowToImprove || t.pronunciationHowToImprove),
    ...coachFeedbacks.map((c) => c.grammarHowToImprove || c.pronunciationHowToImprove || ''),
  ].filter((s) => s && s.length > 5);

  const fallbackStrength =
    strengthsList[strengthsList.length - 1] ||
    'Học viên tham gia tích cực và thể hiện sự tiến bộ đều đặn trong giai đoạn đánh giá.';
  const fallbackGrammar =
    grammarList[grammarList.length - 1] ||
    'Tiếp tục củng cố cấu trúc câu hoàn chỉnh và mở rộng vốn từ vựng theo chủ đề công việc.';
  const fallbackPron =
    pronList[pronList.length - 1] ||
    'Chú ý phát âm rõ âm cuối và trọng âm từ trong giao tiếp tự nhiên.';
  const fallbackFocus =
    howList[howList.length - 1] ||
    'Duy trì luyện phản xạ 1-1 đều đặn cùng Coach và áp dụng mẫu câu mới vào tình huống thực tế.';

  const fallbackResult: BilingualMilestoneSynthesis = {
    vi: {
      strengths: fallbackStrength,
      improvements: `${fallbackGrammar} ${fallbackPron}`.trim(),
      recommendedFocus: fallbackFocus,
      criterionFeedback: {
        grammarAndVocab: fallbackGrammar,
        pronunciation: fallbackPron,
        interactiveComm: fallbackStrength,
        globalAchievement: `Tổng hợp giai đoạn ${params.checkpoint} (Teaching buổi ${ranges.teachLabel}, Coaching buổi ${ranges.coachLabel}): học viên giữ nhịp tiến bộ ổn định.`,
        discourseManagement: fallbackFocus,
      },
    },
    en: {
      strengths: fallbackStrength,
      improvements: `${fallbackGrammar} ${fallbackPron}`.trim(),
      recommendedFocus: fallbackFocus,
      criterionFeedback: {
        grammarAndVocab: fallbackGrammar,
        pronunciation: fallbackPron,
        interactiveComm: fallbackStrength,
        globalAchievement: `Milestone ${params.checkpoint} synthesis (Teaching lessons ${ranges.teachLabel}, Coaching lessons ${ranges.coachLabel}): consistent progress maintained.`,
        discourseManagement: fallbackFocus,
      },
    },
    teachingLessonRange: ranges.teachLabel,
    coachingLessonRange: ranges.coachLabel,
    teachCount: teachFeedbacks.length,
    coachCount: coachFeedbacks.length,
    coachingPerWeek: params.coachingPerWeek,
    synthesizedAt: new Date().toISOString(),
  };
  saveSynthesisToCache(cacheKey, fallbackResult);
  return fallbackResult;
}

/**
 * Tự động đồng bộ các Project Sheet đang bật (STR, PBL...) nếu chưa có data,
 * đối chiếu đúng Tên học viên + Mã lớp trên 2 tab Teach Feedback & Coach Feedback,
 * rồi gọi Gemini tổng hợp theo đúng số buổi của chặng (CP1/CP2/CP3) để đổ thẳng vào Portal.
 */
export async function autoSyncAndSynthesizeForPortalStudent(params: {
  studentId: string;
  studentName: string;
  honorific: string;
  classCode?: string;
  level: string;
  program?: string;
  cTotal?: number;
  totalWeek?: number;
  checkpoint: CheckpointKey;
  forceRefresh?: boolean;
}): Promise<{ found: boolean; synthesis?: BilingualMilestoneSynthesis }> {
  const projects = loadProjectRegistry();
  const enabledProjects = projects.filter((p) => p.enabled && p.sheetId);
  if (enabledProjects.length === 0) {
    return { found: false };
  }

  let dataset = loadRawIngestionDataset();
  const hasFeedbackRows =
    (dataset.teacherFeedback?.length || 0) > 0 || (dataset.coachFeedback?.length || 0) > 0;

  if (params.forceRefresh || !hasFeedbackRows) {
    try {
      const synced = await syncEnabledProjectsFromSheets(projects);
      dataset = {
        ...dataset,
        classAttendance: synced.dataset.classAttendance.length > 0 ? synced.dataset.classAttendance : dataset.classAttendance,
        coachAttendance: synced.dataset.coachAttendance.length > 0 ? synced.dataset.coachAttendance : dataset.coachAttendance,
        teacherFeedback: synced.dataset.teacherFeedback.length > 0 ? synced.dataset.teacherFeedback : dataset.teacherFeedback,
        coachFeedback: synced.dataset.coachFeedback.length > 0 ? synced.dataset.coachFeedback : dataset.coachFeedback,
        lastUpdated: new Date().toISOString(),
      };
      saveRawIngestionDataset(dataset);
    } catch {
      if (!hasFeedbackRows) return { found: false };
    }
  }

  const coachingPerWeek = computeCoachingPerWeek(
    undefined,
    params.cTotal,
    params.totalWeek,
    params.program
  );

  const collected = collectMilestoneFeedbackRows(
    dataset,
    params.classCode || '',
    params.studentName,
    params.checkpoint,
    coachingPerWeek
  );

  if (collected.teachFeedbacks.length === 0 && collected.coachFeedbacks.length === 0) {
    return { found: false };
  }

  const synthesis = await synthesizeMilestoneFeedbackWithGemini({
    studentId: params.studentId,
    studentName: params.studentName,
    honorific: params.honorific,
    classCode: params.classCode || collected.matchedClassId || '',
    level: params.level,
    checkpoint: params.checkpoint,
    coachingPerWeek,
    dataset,
  });

  // Lưu thêm theo key không có classCode để Portal tra cứu ra ngay kể cả khi student.classCode trống
  if (!params.classCode && collected.matchedClassId) {
    saveSynthesisToCache(`${params.studentId}|${params.checkpoint}`, synthesis);
  }

  return { found: true, synthesis };
}

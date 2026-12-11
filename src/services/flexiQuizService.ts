export type FlexiQuizSkillType = 'Reading' | 'Listening' | 'Writing' | 'Speaking' | 'Mixed' | 'Unknown';

export interface FlexiQuizScannedEmailLog {
  uid: string;
  subject: string;
  from: string;
  date: string;
  studentName: string;
  studentEmail: string;
  detectedSkill: FlexiQuizSkillType;
  targetLevel: 'A2' | 'B1' | 'B2';
  scoreSummary: string;
  hasWritingSubmission: boolean;
  status: 'parsed' | 'missing_student';
}

export interface WritingCriterionBreakdown {
  criterion: string;
  score: number;
  maxScore: number;
  reason: string;
}

export interface WritingAnnotatedQuote {
  quote: string;
  type: 'strength' | 'error' | string;
  criterion: string;
  explanation: string;
  suggestion?: string;
}

export interface FlexiQuizWritingFeedback {
  rawScore: number;
  maxScore: number;
  wordCount?: number;
  cleanedStudentEssay?: string;
  levelJustification?: string;
  criteriaBreakdown?: WritingCriterionBreakdown[];
  annotatedQuotes?: WritingAnnotatedQuote[];
  strengths: string;
  improvements: string;
  detailedFeedback: string;
}

export interface FlexiQuizResult {
  id: string;
  studentName: string;
  studentEmail: string;
  quizTitle: string;
  date: string;
  targetLevel?: 'A2' | 'B1' | 'B2';
  detectedSkill?: FlexiQuizSkillType;
  scannedSkills?: FlexiQuizSkillType[];
  emailCount?: number;
  scoreTotal?: string;
  percentage?: string;
  readingCorrect?: number;
  readingTotal?: number;
  readingScale?: number;
  readingCefr?: string;
  listeningCorrect?: number;
  listeningTotal?: number;
  listeningScale?: number;
  listeningCefr?: string;
  writingCorrect?: number;
  writingTotal?: number;
  writingScale?: number;
  writingCefr?: string;
  writingFeedback?: FlexiQuizWritingFeedback;
  speakingScore?: number;
  speakingScale?: number;
  speakingCefr?: string;
  overallScale?: number;
  overallCefr?: string;
  writingPrompt?: string; // Đề bài / câu hỏi Writing gốc từ FlexiQuiz để đối chiếu chấm Content
  writingSubmission: string; // Phần trả lời writing của học viên
  rawText?: string;
  source: 'email' | 'pdf_upload';
}

const STORAGE_KEY = 'axcela_flexiquiz_results_v1';
const EMAIL_LOGS_STORAGE_KEY = 'axcela_flexiquiz_email_logs_v1';

export function getSavedFlexiQuizEmailLogs(): FlexiQuizScannedEmailLog[] {
  try {
    const raw = localStorage.getItem(EMAIL_LOGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveFlexiQuizEmailLogs(logs: FlexiQuizScannedEmailLog[]): void {
  try {
    localStorage.setItem(EMAIL_LOGS_STORAGE_KEY, JSON.stringify(logs));
  } catch (e) {
    console.error('Failed to save flexiquiz email logs:', e);
  }
}

export function getSavedFlexiQuizResults(): FlexiQuizResult[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveFlexiQuizResults(results: FlexiQuizResult[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(results));
  } catch (e) {
    console.error('Failed to save flexiquiz results:', e);
  }
}

// -------------------------------------------------------------
// CÔNG THỨC QUY ĐỔI ĐIỂM CAMBRIDGE SCALE & CEFR (từ Mock_Test.numbers)
// -------------------------------------------------------------

export function convertReadingToCambridge(raw: number, level: 'A2' | 'B1' | 'B2' = 'B1'): { scale: number; cefr: string; grade: string } {
  if (level === 'A2') {
    if (raw < 7) return { scale: 0, cefr: 'No Result', grade: '' };
    let s = 82;
    if (raw <= 13) s = 82 + ((raw - 7) * 18) / 6;
    else if (raw <= 20) s = 100 + ((raw - 13) * 20) / 7;
    else if (raw <= 28) s = 120 + ((raw - 20) * 20) / 8;
    else s = 140 + ((Math.min(30, raw) - 28) * 10) / 2;
    const scale = Math.round(s);
    return { scale, ...convertScaleToCefr(scale, 'A2') };
  }

  if (level === 'B2') {
    if (raw < 10) return { scale: 0, cefr: 'No Result', grade: '' };
    let s = 122;
    if (raw <= 16) s = 122 + ((raw - 10) * 18) / 6;
    else if (raw <= 24) s = 140 + ((raw - 16) * 20) / 8;
    else if (raw <= 37) s = 160 + ((raw - 24) * 20) / 13;
    else s = 180 + ((Math.min(42, raw) - 37) * 10) / 5;
    const scale = Math.round(s);
    return { scale, ...convertScaleToCefr(scale, 'B2') };
  }

  // Default: B1 Preliminary
  if (raw < 5) return { scale: 0, cefr: 'No Result', grade: '' };
  let s = 102;
  if (raw <= 13) s = 102 + ((raw - 5) * 18) / 8;
  else if (raw <= 23) s = 120 + ((raw - 13) * 20) / 10;
  else if (raw <= 29) s = 140 + ((raw - 23) * 20) / 6;
  else s = 160 + ((Math.min(32, raw) - 29) * 10) / 3;
  const scale = Math.round(s);
  return { scale, ...convertScaleToCefr(scale, 'B1') };
}

export function convertListeningToCambridge(raw: number, level: 'A2' | 'B1' | 'B2' = 'B1'): { scale: number; cefr: string; grade: string } {
  if (level === 'A2') {
    if (raw < 6) return { scale: 0, cefr: 'No Result', grade: '' };
    let s = 82;
    if (raw <= 11) s = 82 + ((raw - 6) * 18) / 5;
    else if (raw <= 17) s = 100 + ((raw - 11) * 20) / 6;
    else if (raw <= 23) s = 120 + ((raw - 17) * 20) / 6;
    else s = 140 + ((Math.min(25, raw) - 23) * 10) / 2;
    const scale = Math.round(s);
    return { scale, ...convertScaleToCefr(scale, 'A2') };
  }

  if (level === 'B2') {
    if (raw < 8) return { scale: 0, cefr: 'No Result', grade: '' };
    let s = 122;
    if (raw <= 12) s = 122 + ((raw - 8) * 18) / 4;
    else if (raw <= 18) s = 140 + ((raw - 12) * 20) / 6;
    else if (raw <= 27) s = 160 + ((raw - 18) * 20) / 9;
    else s = 180 + ((Math.min(30, raw) - 27) * 10) / 3;
    const scale = Math.round(s);
    return { scale, ...convertScaleToCefr(scale, 'B2') };
  }

  // Default: B1 Preliminary
  if (raw < 5) return { scale: 0, cefr: 'No Result', grade: '' };
  let s = 102;
  if (raw <= 11) s = 102 + ((raw - 5) * 18) / 6;
  else if (raw <= 18) s = 120 + ((raw - 11) * 20) / 7;
  else if (raw <= 23) s = 140 + ((raw - 18) * 20) / 5;
  else s = 160 + ((Math.min(25, raw) - 23) * 10) / 2;
  const scale = Math.round(s);
  return { scale, ...convertScaleToCefr(scale, 'B1') };
}

export function convertWritingToCambridge(raw: number, level: 'A2' | 'B1' | 'B2' = 'B1'): { scale: number; cefr: string; grade: string } {
  if (level === 'A2') {
    if (raw < 8) return { scale: 0, cefr: 'No Result', grade: '' };
    let s = 82;
    if (raw <= 12) s = 82 + ((raw - 8) * 18) / 4;
    else if (raw <= 18) s = 100 + ((raw - 12) * 20) / 6;
    else if (raw <= 26) s = 120 + ((raw - 18) * 20) / 8;
    else s = 140 + ((Math.min(30, raw) - 26) * 10) / 4;
    const scale = Math.round(s);
    return { scale, ...convertScaleToCefr(scale, 'A2') };
  }

  if (level === 'B2') {
    if (raw < 10) return { scale: 0, cefr: 'No Result', grade: '' };
    let s = 122;
    if (raw <= 16) s = 122 + ((raw - 10) * 18) / 6;
    else if (raw <= 24) s = 140 + ((raw - 16) * 20) / 8;
    else if (raw <= 34) s = 160 + ((raw - 24) * 20) / 10;
    else s = 180 + ((Math.min(40, raw) - 34) * 10) / 6;
    const scale = Math.round(s);
    return { scale, ...convertScaleToCefr(scale, 'B2') };
  }

  // Default: B1 Preliminary
  if (raw < 10) return { scale: 0, cefr: 'No Result', grade: '' };
  let s = 102;
  if (raw <= 16) s = 102 + ((raw - 10) * 18) / 6;
  else if (raw <= 24) s = 120 + ((raw - 16) * 20) / 8;
  else if (raw <= 34) s = 140 + ((raw - 24) * 20) / 10;
  else s = 160 + ((Math.min(40, raw) - 34) * 10) / 6;
  const scale = Math.round(s);
  return { scale, ...convertScaleToCefr(scale, 'B1') };
}

export function convertSpeakingToCambridge(raw: number, level: 'A2' | 'B1' | 'B2' = 'B1'): { scale: number; cefr: string; grade: string } {
  if (level === 'A2') {
    if (raw < 10) return { scale: 0, cefr: 'No Result', grade: '' };
    let s = 82;
    if (raw <= 18) s = 82 + ((raw - 10) * 18) / 8;
    else if (raw <= 27) s = 100 + ((raw - 18) * 20) / 9;
    else if (raw <= 41) s = 120 + ((raw - 27) * 20) / 14;
    else s = 140 + ((Math.min(45, raw) - 41) * 10) / 4;
    const scale = Math.round(s);
    return { scale, ...convertScaleToCefr(scale, 'A2') };
  }

  if (level === 'B2') {
    if (raw < 14) return { scale: 0, cefr: 'No Result', grade: '' };
    let s = 122;
    if (raw <= 24) s = 122 + ((raw - 14) * 18) / 10;
    else if (raw <= 36) s = 140 + ((raw - 24) * 20) / 12;
    else if (raw <= 54) s = 160 + ((raw - 36) * 20) / 18;
    else s = 180 + ((Math.min(60, raw) - 54) * 10) / 6;
    const scale = Math.round(s);
    return { scale, ...convertScaleToCefr(scale, 'B2') };
  }

  // Default: B1 Preliminary
  if (raw < 7) return { scale: 0, cefr: 'No Result', grade: '' };
  let s = 102;
  if (raw <= 12) s = 102 + ((raw - 7) * 18) / 5;
  else if (raw <= 18) s = 120 + ((raw - 12) * 20) / 6;
  else if (raw <= 27) s = 140 + ((raw - 18) * 20) / 9;
  else s = 160 + ((Math.min(30, raw) - 27) * 10) / 3;
  const scale = Math.round(s);
  return { scale, ...convertScaleToCefr(scale, 'B1') };
}

export function convertScaleToCefr(scale: number, level: 'A2' | 'B1' | 'B2'): { cefr: string; grade: string } {
  if (level === 'A2') {
    if (scale < 100) return { cefr: 'No Result', grade: '' };
    if (scale <= 119) return { cefr: 'CEFR A1', grade: '' };
    if (scale <= 132) return { cefr: 'CEFR A2', grade: 'Grade C' };
    if (scale <= 139) return { cefr: 'CEFR A2', grade: 'Grade B' };
    return { cefr: 'CEFR B1', grade: 'Grade A' };
  }

  if (level === 'B2') {
    if (scale < 140) return { cefr: 'No Result', grade: '' };
    if (scale <= 159) return { cefr: 'CEFR B1', grade: '' };
    if (scale <= 172) return { cefr: 'CEFR B2', grade: 'Grade C' };
    if (scale <= 179) return { cefr: 'CEFR B2', grade: 'Grade B' };
    return { cefr: 'CEFR C1', grade: 'Grade A' };
  }

  // B1
  if (scale < 120) return { cefr: 'No Result', grade: '' };
  if (scale <= 139) return { cefr: 'CEFR A2', grade: '' };
  if (scale <= 152) return { cefr: 'CEFR B1', grade: 'Grade C' };
  if (scale <= 159) return { cefr: 'CEFR B1', grade: 'Grade B' };
  return { cefr: 'CEFR B2', grade: 'Grade A' };
}

export function calculateOverallCambridge(scales: {
  reading?: number;
  writing?: number;
  listening?: number;
  speaking?: number;
}, level: 'A2' | 'B1' | 'B2' = 'B1'): { overallScale: number; overallCefr: string; overallGrade: string } {
  const valid = [scales.reading, scales.writing, scales.listening, scales.speaking].filter(
    (s): s is number => typeof s === 'number' && s > 0
  );
  if (valid.length === 0) return { overallScale: 0, overallCefr: 'N/A', overallGrade: '' };
  const overallScale = Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
  const cefrInfo = convertScaleToCefr(overallScale, level);
  return { overallScale, overallCefr: cefrInfo.cefr, overallGrade: cefrInfo.grade };
}

// -------------------------------------------------------------
// BÓC TÁCH NỘI DUNG TỪ FLEXIQUIZ (HỖ TRỢ 1 EMAIL = 1 KỸ NĂNG + GỘP THEO HỌC VIÊN)
// -------------------------------------------------------------

function detectTargetLevel(subject: string, text: string, fallback: 'A2' | 'B1' | 'B2' = 'B1'): 'A2' | 'B1' | 'B2' {
  const combined = `${subject}\n${text.slice(0, 600)}`;
  if (/\bB2\b|\bFCE\b|First\s+Certificate|Upper[\s-]*Intermediate/i.test(combined)) return 'B2';
  if (/\bA2\b|\bKET\b|\bKey\b|Elementary/i.test(combined)) return 'A2';
  if (/\bB1\b|\bPET\b|Preliminary|Intermediate/i.test(combined)) return 'B1';
  return fallback;
}

function detectSkillFromEmail(subject: string, quizTitle: string, text: string): FlexiQuizSkillType {
  const headerZone = `${subject} ${quizTitle}`.toLowerCase();
  const hasR = /\breading\b|\bread\b/i.test(headerZone);
  const hasL = /\blistening\b|\blisten\b/i.test(headerZone);
  const hasW = /\bwriting\b|\bwrite\b/i.test(headerZone);
  const hasS = /\bspeaking\b|\bspeak\b/i.test(headerZone);

  const count = [hasR, hasL, hasW, hasS].filter(Boolean).length;
  if (count === 1) {
    if (hasR) return 'Reading';
    if (hasL) return 'Listening';
    if (hasW) return 'Writing';
    if (hasS) return 'Speaking';
  }
  if (count > 1) return 'Mixed';

  // Fallback kiểm tra phần đầu nội dung email
  const topBody = text.slice(0, 500).toLowerCase();
  if (/\breading\b/i.test(topBody) && !/\blistening\b/i.test(topBody)) return 'Reading';
  if (/\blistening\b/i.test(topBody) && !/\breading\b/i.test(topBody)) return 'Listening';
  if (/\bwriting\b/i.test(topBody)) return 'Writing';
  if (/\bspeaking\b/i.test(topBody)) return 'Speaking';
  return 'Unknown';
}

function extractGenericScore(text: string): { correct?: number; total?: number } {
  const patterns = [
    /(?:Score|Points|Result|Total\s*Score|Điểm)[\s:]*(\d+)\s*(?:\/|out\s+of)\s*(\d+)/i,
    /(\d+)\s*(?:\/|out\s+of)\s*(\d+)\s*(?:points?|pts|marks?|correct)?/i,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const c = parseInt(m[1], 10);
      const t = parseInt(m[2], 10);
      if (!Number.isNaN(c) && !Number.isNaN(t) && t >= 5 && t <= 100 && c <= t) {
        return { correct: c, total: t };
      }
    }
  }
  return {};
}

export function parseFlexiQuizContent(
  text: string,
  fileNameOrSubject = '',
  defaultTargetLevel: 'A2' | 'B1' | 'B2' = 'B1'
): FlexiQuizResult {
  const clean = text.replace(/\r\n/g, '\n');
  const targetLevel = detectTargetLevel(fileNameOrSubject, clean, defaultTargetLevel);

  // 1. Quiz title
  let quizTitle = '';
  const titleMatch =
    clean.match(/Quiz\s*Name[\s:]+([^\n\r]+)/i) ||
    clean.match(/Quiz[\s:]+([^\n\r]+)/i) ||
    fileNameOrSubject.match(/Quiz\s*results?[\s:-]+([^\n\r]+)/i) ||
    fileNameOrSubject.match(/([A-Za-z0-9\s_-]+)\.pdf/i);
  if (titleMatch && titleMatch[1]) {
    quizTitle = titleMatch[1].trim();
  }
  if (!quizTitle && fileNameOrSubject) {
    quizTitle = fileNameOrSubject.trim();
  }

  // 2. Xác định kỹ năng của email này (1 email = 1 kỹ năng)
  const detectedSkill = detectSkillFromEmail(fileNameOrSubject, quizTitle, clean);

  // 3. Tên học viên (hỗ trợ First Name + Last Name hoặc Name / User / Student)
  let studentName = '';
  const firstNameMatch = clean.match(/First\s*Name[\s:|]+([^\n\r|]+)/i);
  const lastNameMatch = clean.match(/Last\s*Name[\s:|]+([^\n\r|]+)/i);
  if (firstNameMatch && lastNameMatch) {
    studentName = `${lastNameMatch[1].trim()} ${firstNameMatch[1].trim()}`.trim();
  } else {
    const nameMatch =
      clean.match(/(?:Full\s*Name|Student\s*Name|Learner\s*Name|User\s*Name|User|Student|Learner|Candidate|Name|Họ và tên|Học viên)[\s:|]+([^\n\r|]+)/i) ||
      fileNameOrSubject.match(/[-–]\s*([A-Za-zÀ-ỹ\s]{3,40})$/);
    if (nameMatch && nameMatch[1]) {
      studentName = nameMatch[1].trim().replace(/^Mr\.|^Ms\.|^Mrs\./i, '').trim();
    }
  }
  if (studentName.includes('@') || studentName.length > 60) {
    studentName = '';
  }

  // 4. Email học viên (bỏ qua email hệ thống flexiquiz / axcela)
  let studentEmail = '';
  const allEmails = clean.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || [];
  for (const candidateEmail of allEmails) {
    const lower = candidateEmail.toLowerCase();
    if (
      lower.includes('flexiquiz') ||
      lower.includes('axcelavietnam') ||
      lower.includes('noreply') ||
      lower.includes('no-reply') ||
      lower.includes('mailer-daemon')
    ) {
      continue;
    }
    studentEmail = lower;
    break;
  }

  // Fallback tên từ phần trước @ của email nếu chưa bóc được tên
  if (!studentName && studentEmail) {
    studentName = studentEmail
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  // 5. Ngày thi
  let date = new Date().toLocaleDateString('vi-VN');
  const dateMatch = clean.match(/(?:Date|Submitted|Completed)[\s:]+([^\n\r]+)/i);
  if (dateMatch && dateMatch[1]) {
    date = dateMatch[1].trim();
  }

  // 6. Phần trăm / Điểm
  let percentage = '';
  const pctMatch = clean.match(/(\d+(?:\.\d+)?)\s*%/);
  if (pctMatch) {
    percentage = `${pctMatch[1]}%`;
  }

  const genericScore = extractGenericScore(clean);

  // 7. Kỹ năng Reading (chỉ gán khi email là Reading hoặc Mixed/Unknown có nhãn Reading rõ)
  let readingCorrect: number | undefined;
  let readingTotal: number | undefined = targetLevel === 'A2' ? 30 : targetLevel === 'B2' ? 42 : 32;
  if (detectedSkill === 'Reading') {
    const readMatch =
      clean.match(/Reading[\s\S]{0,80}?(\d+)\s*(?:\/|out\s+of)\s*(\d+)/i) ||
      clean.match(/Reading[\s:]+(\d+)/i);
    if (readMatch) {
      readingCorrect = parseInt(readMatch[1], 10);
      if (readMatch[2]) readingTotal = parseInt(readMatch[2], 10);
    } else if (typeof genericScore.correct === 'number') {
      readingCorrect = genericScore.correct;
      if (genericScore.total) readingTotal = genericScore.total;
    }
  } else if (detectedSkill === 'Mixed' || detectedSkill === 'Unknown') {
    const readMatch = clean.match(/Reading[\s\S]{0,60}?(\d+)\s*\/\s*(\d+)/i);
    if (readMatch) {
      readingCorrect = parseInt(readMatch[1], 10);
      readingTotal = parseInt(readMatch[2], 10);
    }
  }

  // 8. Kỹ năng Listening (chỉ gán khi email là Listening hoặc Mixed/Unknown có nhãn Listening rõ)
  let listeningCorrect: number | undefined;
  let listeningTotal: number | undefined = targetLevel === 'B2' ? 30 : 25;
  if (detectedSkill === 'Listening') {
    const listMatch =
      clean.match(/Listening[\s\S]{0,80}?(\d+)\s*(?:\/|out\s+of)\s*(\d+)/i) ||
      clean.match(/Listening[\s:]+(\d+)/i);
    if (listMatch) {
      listeningCorrect = parseInt(listMatch[1], 10);
      if (listMatch[2]) listeningTotal = parseInt(listMatch[2], 10);
    } else if (typeof genericScore.correct === 'number') {
      listeningCorrect = genericScore.correct;
      if (genericScore.total) listeningTotal = genericScore.total;
    }
  } else if (detectedSkill === 'Mixed' || detectedSkill === 'Unknown') {
    const listMatch = clean.match(/Listening[\s\S]{0,60}?(\d+)\s*\/\s*(\d+)/i);
    if (listMatch) {
      listeningCorrect = parseInt(listMatch[1], 10);
      listeningTotal = parseInt(listMatch[2], 10);
    }
  }

  // 9. Bóc tách ĐỀ BÀI (câu hỏi) + ĐOẠN BÀI VIẾT của học viên (hỗ trợ chuẩn PDF Report - Responses.pdf của FlexiQuiz)
  let writingPrompt = '';
  let writingSubmission = '';
  if (detectedSkill === 'Writing' || detectedSkill === 'Mixed' || detectedSkill === 'Unknown') {
    const cleanPdfNoise = (s: string) =>
      s
        .replace(/--\s*\d+\s*of\s*\d+\s*--/gi, '')
        .replace(/For the Speaking Part[\s\S]*$/i, '')
        .replace(/We wish you all the best[\s\S]*$/i, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

    const isBoilerplateLine = (line: string): boolean => {
      const l = line.trim();
      if (!l) return true;
      return /^(?:Quiz\s*Name|First\s*Name|Last\s*Name|Full\s*Name|User\s*Name|Email|Date|Submitted|Completed|Time\s*Taken|Score|Points|Grade|Pass\s*Mark|Result|Status|View\s*results|Powered\s*by\s*FlexiQuiz|Unsubscribe|http|www\.|---\s*ATTACHMENT|IMPORTANT\s*NOTE|Time:|Page:|Duration)/i.test(
        l
      );
    };

    // Cách 0 (CHUẨN NHẤT CHO FLEXIQUIZ PDF): Tách riêng ĐỀ BÀI và BÀI LÀM cho từng Part / Question
    const writingSectionIdx = clean.search(/\bWRITING\b/i);
    const pdfZone = writingSectionIdx >= 0 ? clean.slice(writingSectionIdx) : clean;
    const extractedPrompts: string[] = [];
    const extractedParts: string[] = [];

    // 0a. Part 1 Prompt + Answer
    const part1FullMatch = pdfZone.match(
      /(Part\s*1[\s\S]*?(?:\(your\s+own\s+idea[.)]?|Write\s+your\s+essay\.?))\s*\n+([\s\S]*?)(?=\n\s*(?:Part\s*2|Question\s*2\s*:|For\s+the\s+Speaking\s+Part|We\s+wish\s+you|$))/i
    );
    if (part1FullMatch) {
      const p1Prompt = cleanPdfNoise(part1FullMatch[1] || '');
      const p1Ans = cleanPdfNoise(part1FullMatch[2] || '');
      if (p1Prompt.length >= 20) extractedPrompts.push(`[Đề Part 1]\n${p1Prompt}`);
      if (p1Ans.length >= 25) extractedParts.push(`[Part 1 - Essay]\n${p1Ans}`);
    }

    // 0b. Part 2 / các câu hỏi viết có mốc "Write your email/report/review/article/story/letter/note/message."
    const taskPromptRegex =
      /((?:Question\s*(\d+)\s*:[\s\S]{0,900}?)?Write\s+your\s+(email|report|review|article|story|letter|note|message|answer|essay)\.?)\s*\n+([\s\S]*?)(?=\n\s*(?:Question\s*\d+\s*:|Part\s*\d+|For\s+the\s+Speaking\s+Part|We\s+wish\s+you|---\s*ATTACHMENT|$))/gi;
    let tm: RegExpExecArray | null;
    while ((tm = taskPromptRegex.exec(pdfZone)) !== null) {
      const qPrompt = cleanPdfNoise(tm[1] || '');
      const qNum = tm[2];
      const taskType = (tm[3] || 'Writing').trim();
      const body = cleanPdfNoise(tm[4] || '');
      if (body.length >= 25 && !/^Write\s+an\s+answer\s+to/i.test(body)) {
        const label = qNum
          ? `[Part 2 - Question ${qNum} (${taskType})]`
          : `[Writing - ${taskType}]`;
        if (qPrompt.length >= 15) {
          extractedPrompts.push(`[Đề ${qNum ? `Question ${qNum}` : taskType}]\n${qPrompt}`);
        }
        if (!extractedParts.some((p) => p.includes(body.slice(0, 60)))) {
          extractedParts.push(`${label}\n${body}`);
        }
      }
    }

    if (extractedPrompts.length > 0) {
      writingPrompt = extractedPrompts.join('\n\n');
    }
    if (extractedParts.length > 0) {
      writingSubmission = extractedParts.join('\n\n');
    }

    // Cách 1: Bắt tất cả các khối Answer / Response / Student's Response
    if (!writingSubmission) {
      const answerBlockRegex =
        /(?:Student['’]?s?\s*Response|Your\s*Answer|Learner['’]?s?\s*Answer|Writing\s*Answer|Câu trả lời(?:\s*writing)?|Response|Answer)\s*[:|]\s*([\s\S]*?)(?=\n\s*(?:Question\s*\d+|Part\s*\d+|Correct\s*Answer|Points\s*[:|]|Marks\s*[:|]|Score\s*[:|]|Powered\s*by\s*FlexiQuiz|View\s*results|Unsubscribe|$))/gi;
      const extractedBlocks: string[] = [];
      let m: RegExpExecArray | null;
      while ((m = answerBlockRegex.exec(clean)) !== null) {
        const candidate = cleanPdfNoise((m[1] || '').replace(/^\|\s*/, ''));
        if (candidate.length >= 25 && !isBoilerplateLine(candidate)) {
          extractedBlocks.push(candidate);
        }
      }
      if (extractedBlocks.length > 0) {
        writingSubmission =
          extractedBlocks.length > 1
            ? extractedBlocks.map((b, i) => `[Part ${i + 1}]\n${b}`).join('\n\n')
            : extractedBlocks[0];
      }
    }

    // Cách 2: Bắt từ các mốc mở đầu phổ biến của bài viết tiếng Anh (bỏ qua email xác nhận tiếng Việt "Dear Anh/Chị")
    if (!writingSubmission) {
      const greetingMatch = pdfZone.match(
        /(?:^|\n)\s*((?:Dear(?!\s+Anh\/Chị)|Hi|Hello|Good morning|To whom it may concern|I am writing|I agree|In my opinion|Nowadays|Nowaday|Last weekend|One day|Regarding)[\s\S]{35,3500}?)(?=\n\s*(?:Points\s*[:|]|Score\s*[:|]|For\s+the\s+Speaking\s+Part|Powered\s*by\s*FlexiQuiz|View\s*results|Unsubscribe|©|$))/i
      );
      if (greetingMatch && greetingMatch[1] && !/Axcela xin xác nhận/i.test(greetingMatch[1])) {
        writingSubmission = cleanPdfNoise(greetingMatch[1]);
      }
    }

    // Cách 3: Nếu email chắc chắn là Writing, gom tất cả các đoạn văn thực của học viên
    if (!writingSubmission && detectedSkill === 'Writing') {
      const paras = cleanPdfNoise(pdfZone)
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(
          (p) =>
            p.length >= 45 &&
            !isBoilerplateLine(p) &&
            !/flexiquiz\.com|unsubscribe|all rights reserved|instructions\s*:|cambridgeenglish\.org|bài test được thiết kế/i.test(p)
        );
      if (paras.length > 0) {
        writingSubmission = paras.slice(0, 8).join('\n\n').slice(0, 5000);
      }
    }
  }

  // Tính điểm quy đổi Cambridge
  let readingScale: number | undefined;
  let readingCefr: string | undefined;
  if (typeof readingCorrect === 'number') {
    const rRes = convertReadingToCambridge(readingCorrect, targetLevel);
    readingScale = rRes.scale;
    readingCefr = `${rRes.cefr}${rRes.grade ? ` (${rRes.grade})` : ''} - Scale ${rRes.scale}`;
  }

  let listeningScale: number | undefined;
  let listeningCefr: string | undefined;
  if (typeof listeningCorrect === 'number') {
    const lRes = convertListeningToCambridge(listeningCorrect, targetLevel);
    listeningScale = lRes.scale;
    listeningCefr = `${lRes.cefr}${lRes.grade ? ` (${lRes.grade})` : ''} - Scale ${lRes.scale}`;
  }

  const overall = calculateOverallCambridge(
    { reading: readingScale, listening: listeningScale },
    targetLevel
  );

  return {
    id: `FQ_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
    studentName: studentName || 'Học viên FlexiQuiz',
    studentEmail,
    quizTitle: quizTitle || `FlexiQuiz ${targetLevel} Assessment`,
    date,
    targetLevel,
    detectedSkill,
    scannedSkills: detectedSkill !== 'Unknown' ? [detectedSkill] : [],
    emailCount: 1,
    percentage,
    readingCorrect,
    readingTotal,
    readingScale,
    readingCefr,
    listeningCorrect,
    listeningTotal,
    listeningScale,
    listeningCefr,
    overallScale: overall.overallScale || undefined,
    overallCefr: overall.overallScale ? overall.overallCefr : undefined,
    writingPrompt: writingPrompt || undefined,
    writingSubmission:
      writingSubmission ||
      '*(Chưa bóc tách được bài Writing hoặc học viên chưa hoàn thành bài viết)*',
    rawText: clean.slice(0, 8000),
    source: 'pdf_upload',
  };
}

/**
 * Gộp nhiều email riêng lẻ (1 email = 1 kỹ năng: Reading / Listening / Writing) của CÙNG 1 học viên
 * thành 1 hồ sơ FlexiQuizResult hoàn chỉnh để không bị tách rời thành nhiều dòng lẻ.
 */
export function mergeFlexiQuizResultsByStudent(items: FlexiQuizResult[]): FlexiQuizResult[] {
  const map = new Map<string, FlexiQuizResult>();

  for (const item of items) {
    const emailKey = (item.studentEmail || '').trim().toLowerCase();
    const nameKey = (item.studentName || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const groupKey = emailKey || (nameKey && nameKey !== 'học viên flexiquiz' ? `name:${nameKey}` : item.id);

    const existing = map.get(groupKey);
    if (!existing) {
      map.set(groupKey, {
        ...item,
        id: emailKey ? `FQ_${emailKey.replace(/[^a-z0-9]/g, '_')}` : item.id,
        scannedSkills: Array.from(new Set(item.scannedSkills || (item.detectedSkill && item.detectedSkill !== 'Unknown' ? [item.detectedSkill] : []))),
        emailCount: item.emailCount || 1,
      });
      continue;
    }

    const level = item.targetLevel || existing.targetLevel || 'B1';
    const hasValidWriting = (s?: string) => Boolean(s && s.length > 20 && !s.includes('Chưa bóc tách'));

    const mergedSkills = Array.from(
      new Set([
        ...(existing.scannedSkills || []),
        ...(item.scannedSkills || []),
        ...(item.detectedSkill && item.detectedSkill !== 'Unknown' ? [item.detectedSkill] : []),
      ])
    );

    const readingCorrect = item.readingCorrect ?? existing.readingCorrect;
    const readingTotal = item.readingCorrect !== undefined ? item.readingTotal : existing.readingTotal;
    const readingScale = item.readingScale ?? existing.readingScale;
    const readingCefr = item.readingCefr ?? existing.readingCefr;

    const listeningCorrect = item.listeningCorrect ?? existing.listeningCorrect;
    const listeningTotal = item.listeningCorrect !== undefined ? item.listeningTotal : existing.listeningTotal;
    const listeningScale = item.listeningScale ?? existing.listeningScale;
    const listeningCefr = item.listeningCefr ?? existing.listeningCefr;

    const writingCorrect = item.writingCorrect ?? existing.writingCorrect;
    const writingTotal = item.writingTotal ?? existing.writingTotal;
    const writingScale = item.writingScale ?? existing.writingScale;
    const writingCefr = item.writingCefr ?? existing.writingCefr;
    const writingFeedback = item.writingFeedback ?? existing.writingFeedback;
    const writingPrompt =
      (item.writingPrompt && item.writingPrompt.length >= (existing.writingPrompt?.length || 0))
        ? item.writingPrompt
        : existing.writingPrompt;
    // Khi cùng 1 học viên nộp 2 lần (VD: 1 bản nháp ngắn + 1 bản đầy đủ), luôn giữ bản bài viết DÀI & ĐẦY ĐỦ HƠN
    const itemHasW = hasValidWriting(item.writingSubmission);
    const existHasW = hasValidWriting(existing.writingSubmission);
    const writingSubmission =
      itemHasW && existHasW
        ? item.writingSubmission.length >= existing.writingSubmission.length
          ? item.writingSubmission
          : existing.writingSubmission
        : itemHasW
          ? item.writingSubmission
          : existing.writingSubmission;

    const overall = calculateOverallCambridge(
      {
        reading: readingScale,
        listening: listeningScale,
        writing: writingScale,
        speaking: item.speakingScale ?? existing.speakingScale,
      },
      level
    );

    map.set(groupKey, {
      ...existing,
      studentName:
        existing.studentName && existing.studentName !== 'Học viên FlexiQuiz'
          ? existing.studentName
          : item.studentName,
      studentEmail: existing.studentEmail || item.studentEmail,
      targetLevel: level,
      scannedSkills: mergedSkills,
      emailCount: (existing.emailCount || 1) + (item.emailCount || 1),
      readingCorrect,
      readingTotal,
      readingScale,
      readingCefr,
      listeningCorrect,
      listeningTotal,
      listeningScale,
      listeningCefr,
      writingCorrect,
      writingTotal,
      writingScale,
      writingCefr,
      writingFeedback,
      writingPrompt,
      writingSubmission,
      overallScale: overall.overallScale || existing.overallScale,
      overallCefr: overall.overallScale ? overall.overallCefr : existing.overallCefr,
    });
  }

  return Array.from(map.values());
}

export async function fetchFlexiQuizCacheFromServer(): Promise<{
  success: boolean;
  lastSyncedAt?: string | null;
  totalMatchedInInbox?: number;
  seenCount?: number;
  rawEmails?: any[];
  results?: FlexiQuizResult[];
  emailLogs?: FlexiQuizScannedEmailLog[];
}> {
  try {
    const res = await fetch('/api/flexiquiz/cached');
    if (!res.ok) return { success: false };
    return await res.json();
  } catch {
    return { success: false };
  }
}

export async function saveFlexiQuizStateToServer(
  results: FlexiQuizResult[],
  emailLogs: FlexiQuizScannedEmailLog[]
): Promise<void> {
  try {
    await fetch('/api/flexiquiz/save-state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ results, emailLogs }),
    });
  } catch {
    // localStorage already persisted
  }
}

export async function syncFlexiQuizFromGmail(params: {
  email: string;
  appPassword: string;
  limit?: number;
  forceFull?: boolean;
}): Promise<{
  success: boolean;
  alreadyRunning?: boolean;
  newCount?: number;
  count?: number;
  totalMatchedInInbox?: number;
  lastSyncedAt?: string | null;
  newEmails?: any[];
  data?: any[];
  message?: string;
}> {
  try {
    const res = await fetch('/api/flexiquiz/sync-emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return await res.json();
  } catch (err) {
    return { success: false, message: `Lỗi kết nối máy chủ: ${String(err)}` };
  }
}

export async function uploadAndParseFlexiQuizFile(
  file: File
): Promise<{ success: boolean; data?: FlexiQuizResult; message?: string }> {
  try {
    const formData = new FormData();
    formData.append('file', file);

    const res = await fetch('/api/flexiquiz/parse-file', {
      method: 'POST',
      body: formData,
    });
    return await res.json();
  } catch (err) {
    return { success: false, message: `Lỗi xử lý file: ${String(err)}` };
  }
}

// Chấm điểm bài viết Writing bằng Gemini AI theo tiêu chuẩn khảo thí Cambridge
export async function gradeWritingWithAi(params: {
  studentName: string;
  targetLevel?: 'A2' | 'B1' | 'B2';
  writingPrompt?: string;
  writingSubmission: string;
}): Promise<{
  success: boolean;
  rawScore?: number;
  maxScore?: number;
  scaleScore?: number;
  cefrLevel?: string;
  wordCount?: number;
  cleanedStudentEssay?: string;
  levelJustification?: string;
  criteriaBreakdown?: WritingCriterionBreakdown[];
  annotatedQuotes?: WritingAnnotatedQuote[];
  strengths?: string;
  improvements?: string;
  detailedFeedback?: string;
  message?: string;
}> {
  try {
    const level = params.targetLevel || 'B1';
    const res = await fetch('/api/flexiquiz/grade-writing', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentName: params.studentName,
        targetLevel: level,
        writingPrompt: params.writingPrompt || '',
        writingSubmission: params.writingSubmission,
      }),
    });
    const json = await res.json();
    if (!res.ok || !json.success || !json.data) {
      return { success: false, message: json.message || 'Chấm bài thất bại' };
    }
    const d = json.data;
    const raw = typeof d.rawScore === 'number' ? Math.round(d.rawScore) : 0;
    const wConv = convertWritingToCambridge(raw, level);
    return {
      success: true,
      rawScore: raw,
      maxScore: d.maxScore || (level === 'A2' ? 30 : 40),
      scaleScore: wConv.scale,
      cefrLevel: `${wConv.cefr}${wConv.grade ? ` (${wConv.grade})` : ''}`,
      wordCount: typeof d.wordCount === 'number' ? d.wordCount : undefined,
      cleanedStudentEssay: d.cleanedStudentEssay || undefined,
      levelJustification: d.levelJustification || undefined,
      criteriaBreakdown: Array.isArray(d.criteriaBreakdown) ? d.criteriaBreakdown : undefined,
      annotatedQuotes: Array.isArray(d.annotatedQuotes) ? d.annotatedQuotes : undefined,
      strengths: d.strengths,
      improvements: d.improvements,
      detailedFeedback: d.detailedFeedback,
    };
  } catch (err: any) {
    return { success: false, message: err?.message || String(err) };
  }
}

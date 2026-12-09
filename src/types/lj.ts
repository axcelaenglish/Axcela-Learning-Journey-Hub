export type CheckpointKey = 'CP1' | 'CP2' | 'CP3';

export type QCStatus = 'Ready for QC' | 'Approved' | 'Need Revision';

export type GenderType = 'male' | 'female' | '';

export interface SkillScores {
  fluency: number;
  coherence: number;
  vocabulary: number;
  grammar: number;
  pronunciation: number;
}

export interface MidtermFourSkills {
  readingScore: number;
  readingMax: number;
  listeningScore: number;
  listeningMax: number;
  writingScore: number;
  writingMax: number;
  speakingScore: number;
  speakingMax: number;
  totalScore?: number;
  totalMax?: number;
  cambridgeScale?: number;
  cefrLevel?: string;
}

export interface DetailedCriterionFeedback {
  grammarAndVocab: string;
  pronunciation: string;
  interactiveComm: string;
  globalAchievement: string;
  discourseManagement: string;
}

export interface EntrySpeakingFeedback extends SkillScores {
  email: string;
  studentName?: string;
  testDate?: string;
  evaluator?: string;
  rawSpeakingFeedback?: string;
  criterionFeedback?: DetailedCriterionFeedback;
}

export interface CheckpointRecord extends SkillScores {
  timestamp: string;
  teacher: string;
  teacherEmail?: string;
  cp: CheckpointKey;
  strengths: string;
  improvements: string;
  recommendedFocus?: string;
  recording: string;
  classCode?: string;
  testType?: string;
  cambridgeSummary?: string;
  midtermSkills?: MidtermFourSkills;
  criterionFeedback?: DetailedCriterionFeedback;
}

export interface StudentRecord {
  studentId: string;
  fullName: string;
  email: string;
  gender?: GenderType;
  teacherEmail?: string;
  coachEmail?: string;
  level: string;
  program: string;
  startDate: string;
  currentWeek: number;
  totalWeek: number;
  fAttended: number;
  fRemain: number;
  fTotal: number;
  cAttended: number;
  cRemain: number;
  cTotal: number;
  appCompleted: number;
  appTarget: number;
  picEmail: string;
  folderUrl: string;
  classCode?: string;
  nextAction?: string;
  masterSource?: 'Master Sheet' | 'Project Tracking' | 'Imported CSV' | 'Teacher Form';
  checkpoints: Partial<Record<CheckpointKey, CheckpointRecord>>;
  entryFeedback?: EntrySpeakingFeedback;
}

export interface ReportRecord {
  reportId: string;
  studentId: string;
  fullName: string;
  email: string;
  gender?: GenderType;
  honorific?: HonorificOption;
  teacher?: string;
  teacherEmail?: string;
  coachEmail?: string;
  level: string;
  program?: string;
  checkpoint: CheckpointKey;
  qcStatus: QCStatus;
  qcNote?: string;
  qcBy?: string;
  qcAt?: string;
  fluency?: number;
  coherence?: number;
  vocabulary?: number;
  grammar?: number;
  pronunciation?: number;
  recordingUrl?: string;
  folderLink: string;
  driveHtmlLink: string;
  webLink: string;
  zaloMsg: string;
  emailStatus: string;
  zaloStatus: string;
  submittedAt?: string;
  submissionKey?: string;
  feedbackSource?: string;
}

export interface SheetDatasetMeta {
  syncedAt: string;
  sheetId: string;
  masterRows: number;
  feedbackRows: number;
  matchedCount: number;
  recentFormCount: number;
}

export interface SheetDataset {
  students: StudentRecord[];
  reports: ReportRecord[];
  meta?: SheetDatasetMeta;
}

export type HonorificOption = 'Anh' | 'Chị' | 'Bạn';

export interface CustomizedOutreach {
  honorific: HonorificOption;
  emailSubject: string;
  emailGreetingIntro: string;
  emailClosingNote: string;
  zaloMessage: string;
  isAiCustomized: boolean;
  updatedAt: string;
}

export interface ToastNotice {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

export type WorkspaceSection = 'workspace' | 'master' | 'guide' | 'portal' | 'setup';

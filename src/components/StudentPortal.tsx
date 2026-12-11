import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Flame,
  Layers,
  Link as LinkIcon,
  MessageSquare,
  Mic,
  PenTool,
  RefreshCw,
  RotateCcw,
  Sliders,
  Sparkles,
  TrendingUp,
  UserCheck,
  ChevronRight,
} from 'lucide-react';
import { CheckpointKey, StudentRecord, MidtermFourSkills } from '../types/lj';
import {
  getCheckpointAverage,
  inferHonorific,
  isCambridgeProgram,
  isEnglishLevel,
} from '../utils/formatters';
import { generateSelfContainedInteractiveReportHtml } from '../utils/reportExporter';
import { AxcelaLogo } from './AxcelaLogo';
import { InteractiveSurveyModal } from './InteractiveSurveyModal';
import { getSurveyForStudent, SurveyResponse, EmojiRating, recordPortalVisit } from '../services/surveyService';
import {
  getEntryFeedbackForStudent,
  decomposeFeedbackInto5Criteria,
  getOrCreateMidtermSkills,
  LARK_BASE_ENTRY_URL,
  saveSingleEntryFeedback,
  syncLarkBaseAutomatically,
} from '../services/entryFeedbackService';
import { polishFeedbackWithGemini, PolishedFeedbackResponse } from '../services/geminiApi';
import { initGmailAuth } from '../services/gmailAuth';
import {
  BilingualMilestoneSynthesis,
  autoSyncAndSynthesizeForPortalStudent,
  getSynthesisForStudentCheckpoint,
} from '../services/projectRegistry';
import {
  FinalReportData,
  PortalEditRecord,
  buildPortalEditKey,
  fetchPortalEditFromServer,
  fineTuneFieldWithGemini,
  getRsAppDataCutoffInfo,
  loadPortalEditLocal,
  persistPortalEdit,
  sendAppConfirmRequestToLark,
  sendAppConfirmedNotifyToAdminLark,
} from '../services/portalEditService';
import { getSavedFlexiQuizResults } from '../services/flexiQuizService';
import { FinalReportView } from './FinalReportView';

function resolveHonorific(fullName: string, gender?: string): { title: 'Anh' | 'Chị'; lower: 'anh' | 'chị'; callName: string } {
  const parts = fullName.trim().split(/\s+/);
  const callName = parts[parts.length - 1] || fullName;
  const inferred = inferHonorific(fullName, gender);
  const title: 'Anh' | 'Chị' = inferred === 'Anh' ? 'Anh' : 'Chị';
  return { title, lower: title === 'Anh' ? 'anh' : 'chị', callName };
}

interface StudentPortalProps {
  student: StudentRecord;
  initialCheckpoint: CheckpointKey;
  isStandalone: boolean;
  allStudents?: StudentRecord[];
  onSwitchStudent?: (studentId: string) => void;
  onBackToWorkspace?: () => void;
}

const CHECKPOINT_ORDER: CheckpointKey[] = ['CP1', 'CP2', 'CP3'];

const CEFR_CAN_DO_LEVELS = [
  {
    code: 'A1',
    nameVi: 'Sơ cấp (Beginner)',
    nameEn: 'Beginner',
    badgeCls: 'bg-rose-100 text-rose-800 border-rose-300',
    activeCls: 'bg-rose-600 text-white border-rose-700 ring-2 ring-rose-300',
    canDoVi:
      'Có thể giới thiệu bản thân cơ bản, hiểu và sử dụng các cụm từ quen thuộc hằng ngày khi người đối diện nói chậm, rõ ràng.',
    canDoEn:
      'Can introduce yourself and understand simple, familiar everyday expressions when spoken slowly and clearly.',
    motivationVi: 'Bước đầu làm quen và tạo thói quen phản xạ tiếng Anh đều đặn mỗi tuần.',
    motivationEn: 'Building your initial comfort and steady weekly English practice habits.',
  },
  {
    code: 'A2',
    nameVi: 'Cơ bản (Elementary)',
    nameEn: 'Elementary',
    badgeCls: 'bg-amber-100 text-amber-800 border-amber-300',
    activeCls: 'bg-amber-600 text-white border-amber-700 ring-2 ring-amber-300',
    canDoVi:
      'Có thể giao tiếp ngắn gọn trong các tình huống quen thuộc hằng ngày và mô tả đơn giản về công việc, lịch trình cá nhân.',
    canDoEn:
      'Can handle short exchanges on familiar daily topics and describe basic work routines and personal plans.',
    motivationVi: 'Củng cố nền tảng câu đơn rõ ý để giao tiếp thoải mái hơn trong các chủ đề quen thuộc.',
    motivationEn: 'Strengthening clear basic sentences for more comfortable everyday communication.',
  },
  {
    code: 'B1',
    nameVi: 'Trung cấp (Intermediate)',
    nameEn: 'Intermediate',
    badgeCls: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    activeCls: 'bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-300',
    canDoVi:
      'Có thể nắm bắt ý chính trong hội thoại quen thuộc về công việc, trình bày ý kiến cá nhân và giải thích ngắn gọn lý do, kế hoạch.',
    canDoEn:
      'Can understand main points on familiar work topics, share personal views, and briefly explain reasons and plans.',
    motivationVi: 'Mục tiêu giao tiếp độc lập hơn trong các tình huống công sở thường gặp.',
    motivationEn: 'Moving toward more independent communication in routine workplace situations.',
  },
  {
    code: 'B2',
    nameVi: 'Trung cao cấp (Upper-Intermediate)',
    nameEn: 'Upper-Intermediate',
    badgeCls: 'bg-sky-100 text-sky-800 border-sky-300',
    activeCls: 'bg-sky-600 text-white border-sky-700 ring-2 ring-sky-300',
    canDoVi:
      'Có thể hiểu ý chính của các chủ đề công việc phức tạp hơn, trao đổi tương đối trôi chảy và trình bày quan điểm có cấu trúc rõ ràng.',
    canDoEn:
      'Can understand main ideas on more complex work topics, interact fairly smoothly, and explain viewpoints clearly.',
    motivationVi: 'Từng bước nâng độ mạch lạc và tự nhiên khi thảo luận công việc bằng tiếng Anh.',
    motivationEn: 'Steadily improving clarity and natural flow in workplace discussions.',
  },
  {
    code: 'C1',
    nameVi: 'Cao cấp (Advanced)',
    nameEn: 'Advanced',
    badgeCls: 'bg-indigo-100 text-indigo-800 border-indigo-300',
    activeCls: 'bg-indigo-600 text-white border-indigo-700 ring-2 ring-indigo-300',
    canDoVi:
      'Có thể diễn đạt ý tưởng linh hoạt, mạch lạc trong nhiều tình huống học thuật và công việc mà ít phải tìm từ.',
    canDoEn:
      'Can express ideas flexibly and coherently across varied professional and academic situations with minimal hesitation.',
    motivationVi: 'Hoàn thiện sự tinh tế trong cách diễn đạt và xử lý tình huống chuyên môn.',
    motivationEn: 'Refining precision and flexibility in professional communication.',
  },
  {
    code: 'C2',
    nameVi: 'Thành thạo (Proficiency)',
    nameEn: 'Proficiency',
    badgeCls: 'bg-purple-100 text-purple-800 border-purple-300',
    activeCls: 'bg-purple-600 text-white border-purple-700 ring-2 ring-purple-300',
    canDoVi:
      'Có thể hiểu hầu hết nội dung nghe/đọc phức tạp và diễn đạt tự nhiên, chính xác sắc thái ý nghĩa trong các chủ đề chuyên sâu.',
    canDoEn:
      'Can understand virtually all complex spoken or written content and express finer shades of meaning accurately.',
    motivationVi: 'Mức độ sử dụng tiếng Anh thành thạo và tự chủ cao trong mọi bối cảnh.',
    motivationEn: 'High-level autonomy and accuracy across complex contexts.',
  },
] as const;

const CRITERIA_METADATA = [
  {
    key: 'grammarAndVocab' as const,
    en: 'Grammar & Vocabulary',
    vi: 'Ngữ pháp và Từ vựng',
    scoreKey: 'vocabulary' as const,
    scoreKey2: 'grammar' as const,
  },
  {
    key: 'pronunciation' as const,
    en: 'Pronunciation',
    vi: 'Phát âm',
    scoreKey: 'pronunciation' as const,
  },
  {
    key: 'interactiveComm' as const,
    en: 'Interactive Communication',
    vi: 'Giao tiếp tương tác',
    scoreKey: 'fluency' as const,
  },
  {
    key: 'globalAchievement' as const,
    en: 'Global Achievement',
    vi: 'Giao tiếp tổng thể',
    scoreKey: 'coherence' as const,
  },
  {
    key: 'discourseManagement' as const,
    en: 'Discourse Management',
    vi: 'Khả năng tổ chức diễn đạt',
    scoreKey: 'coherence' as const,
  },
];

export const StudentPortal: React.FC<StudentPortalProps> = ({
  student,
  initialCheckpoint,
  isStandalone,
  allStudents,
  onSwitchStudent,
  onBackToWorkspace,
}) => {
  const availableCheckpoints = useMemo(
    () => CHECKPOINT_ORDER.filter((cp) => Boolean(student.checkpoints[cp])),
    [student]
  );

  const defaultCp = student.checkpoints[initialCheckpoint]
    ? initialCheckpoint
    : availableCheckpoints[availableCheckpoints.length - 1] || 'CP1';

  const [activeCp, setActiveCp] = useState<CheckpointKey>(defaultCp);
  const [lang, setLang] = useState<'vi' | 'en'>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('lang');
      if (p === 'en') return 'en';
    }
    return 'vi';
  });
  const isEn = lang === 'en';
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const hasAdminQueryParam = searchParams?.get('admin') === '1';
  const isForcedLearnerView = searchParams?.get('view') === 'learner';
  const isAppTeamMode = searchParams?.get('role') === 'app_team';

  const isAuthorizedAdminEmail = (email?: string | null): boolean => {
    const em = (email || '').trim().toLowerCase();
    return (
      em === 'axcela.english@gmail.com' ||
      em === 'axcelavietnam2022@gmail.com' ||
      em.endsWith('@axcelavietnam.com')
    );
  };

  const [signedInAdminEmail, setSignedInAdminEmail] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('axcela_admin_email');
      return isAuthorizedAdminEmail(saved) ? saved : null;
    } catch {
      return null;
    }
  });
  const [previewAsLearner, setPreviewAsLearner] = useState<boolean>(false);

  // Tự động nhận diện khi Admin đăng nhập bằng axcela.english@gmail.com (hoặc @axcelavietnam.com)
  useEffect(() => {
    const unsub = initGmailAuth(
      (user) => {
        if (isAuthorizedAdminEmail(user?.email)) {
          const em = user.email!.toLowerCase();
          setSignedInAdminEmail(em);
          try {
            localStorage.setItem('axcela_admin_email', em);
          } catch {}
        }
      },
      () => {
        // giữ trạng thái local nếu mở từ Workspace
      }
    );
    return () => unsub();
  }, []);

  const hasAdminBrowserSession =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return Boolean(
          signedInAdminEmail ||
            localStorage.getItem('axcela_is_admin_browser') === '1' ||
            localStorage.getItem('axcela_active_member_id') ||
            localStorage.getItem('axcela_active_coordinator')
        );
      } catch {
        return false;
      }
    })();

  const isRawAdmin =
    !isAppTeamMode &&
    !isForcedLearnerView &&
    (!isStandalone || hasAdminQueryParam || Boolean(signedInAdminEmail) || hasAdminBrowserSession);

  // Khi Admin bấm "Xem như Học viên" -> ẩn toàn bộ công cụ Admin + ẩn Final Report NHÁP để kiểm tra đúng mắt học viên
  const isAdmin = isRawAdmin && !previewAsLearner;

  const [adminEditMode, setAdminEditMode] = useState<boolean>(isAdmin);
  const [showFinalReport, setShowFinalReport] = useState<boolean>(false);
  const [portalEdit, setPortalEdit] = useState<PortalEditRecord>(() =>
    loadPortalEditLocal(buildPortalEditKey(student.studentId, student.classCode, defaultCp)) || {}
  );

  // Nếu đang xem như Học viên mà Final Report chưa tick Ready -> tự thoát khỏi tab Final Report Nháp
  useEffect(() => {
    if (!isAdmin && showFinalReport && !portalEdit.finalReport?.isReady) {
      setShowFinalReport(false);
    }
  }, [isAdmin, showFinalReport, portalEdit.finalReport?.isReady]);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [fineTuningFields, setFineTuningFields] = useState<Record<string, boolean>>({});
  const [portalNotice, setPortalNotice] = useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [appTeamName, setAppTeamName] = useState<string>('Team App');
  const [appTeamNote, setAppTeamNote] = useState<string>('');
  const [isSendingAppLark, setIsSendingAppLark] = useState<boolean>(false);

  const [showLarkEntryModal, setShowLarkEntryModal] = useState(false);
  const [pastedEntryText, setPastedEntryText] = useState('');
  const [customEntryFeedback, setCustomEntryFeedback] = useState<string | null>(null);
  const [isSyncingLark, setIsSyncingLark] = useState(false);
  const [larkSyncMsg, setLarkSyncMsg] = useState<string | null>(null);

  // Khảo sát tương tác (Check-in CP1, Midterm CP2 & Final CP3)
  const [isSurveyModalOpen, setIsSurveyModalOpen] = useState(false);
  const [surveyRefreshKey, setSurveyRefreshKey] = useState(0);
  const [surveyInitialRating, setSurveyInitialRating] = useState<EmojiRating | undefined>(undefined);
  // Khi Admin đang xem/sửa, mặc định thu gọn hộp Survey nổi để không che cột nhận xét
  const [isFloatingSurveyDismissed, setIsFloatingSurveyDismissed] = useState<boolean>(isAdmin);

  // Interactive CEFR Can-Do level selector (mặc định highlight đúng level mục tiêu của học viên)
  const targetCefrCode = useMemo(() => {
    const m = (portalEdit.level || student.level || '').toUpperCase().match(/\b(A1|A2|B1|B2|C1|C2)\b/);
    return m ? m[1] : 'B1';
  }, [portalEdit.level, student.level]);
  const [activeCefrCode, setActiveCefrCode] = useState<string>(targetCefrCode);
  useEffect(() => {
    setActiveCefrCode(targetCefrCode);
  }, [targetCefrCode]);

  // Tự động mở modal survey nếu URL chứa param ?openSurvey=true hoặc hash #survey
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('openSurvey') === 'true' || window.location.hash === '#survey') {
        setIsSurveyModalOpen(true);
      }
    }
  }, []);

  // Ghi nhận sự kiện học viên mở xem link báo cáo trên Portal (phục vụ tracking của QA team)
  useEffect(() => {
    if (student?.studentId) {
      const srcParam =
        typeof window !== 'undefined' && window.location.search.includes('src=email')
          ? 'email'
          : 'portal';
      recordPortalVisit({
        studentId: student.studentId,
        studentName: student.fullName,
        checkpoint: activeCp,
        classCode: student.classCode,
        classLabel: student.program || student.classCode,
        email: student.email,
        source: srcParam,
      });
    }
  }, [student?.studentId, student?.fullName, student?.classCode, student?.email, activeCp]);

  // Danh xưng chuẩn xác 100%: "Anh" hoặc "Chị" (tuyệt đối không dùng "Anh/Chị")
  const honorific = useMemo(() => {
    return resolveHonorific(student.fullName, student.gender);
  }, [student.fullName, student.gender]);

  // AI Polish Feedback Cache
  const [aiPolishedMap, setAiPolishedMap] = useState<Record<string, PolishedFeedbackResponse>>(() => {
    try {
      const raw = localStorage.getItem('axcela_ai_polished_feedback_map_v2');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  // Phân định chương trình học: Lớp Cam/Internal chỉ gồm Teacher & Coach (ẩn App), Lớp App (RS) gồm cả 3 thành phần
  const isCamOrInternal = useMemo(() => {
    return (
      student.program === 'Cam' ||
      student.program === 'Internal' ||
      isCambridgeProgram(student.program, student.level)
    );
  }, [student.program, student.level]);

  // Tự động đồng bộ nhận xét Entry Speaking từ Lark Base ngầm khi mở Portal
  useEffect(() => {
    syncLarkBaseAutomatically().then((res) => {
      if (res.success && res.message) {
        setLarkSyncMsg(res.message);
      }
    });
  }, []);

  const handleTriggerLarkSync = async () => {
    setIsSyncingLark(true);
    setLarkSyncMsg(null);
    const res = await syncLarkBaseAutomatically();
    setIsSyncingLark(false);
    setLarkSyncMsg(res.message);
  };

  const effectiveCp = student.checkpoints[activeCp] ? activeCp : defaultCp;
  const cpRecord = student.checkpoints[effectiveCp];
  const cp1Record = student.checkpoints.CP1;
  const cp2Record = student.checkpoints.CP2;
  const cp3Record = student.checkpoints.CP3;

  // Khảo sát tương tác của học viên tại CP1 / CP2 / CP3
  const currentSurvey = useMemo(() => {
    if (effectiveCp === 'CP1') {
      return getSurveyForStudent(student.studentId, 'CHECK_IN');
    }
    if (effectiveCp === 'CP2') {
      return getSurveyForStudent(student.studentId, 'MIDTERM');
    }
    if (effectiveCp === 'CP3') {
      return getSurveyForStudent(student.studentId, 'FINAL');
    }
    return null;
  }, [student.studentId, effectiveCp, surveyRefreshKey]);

  // Entry speaking feedback from Lark Base / storage or intelligent default
  const savedEntry = useMemo(
    () => getEntryFeedbackForStudent(student.email, student.fullName),
    [student.email, student.fullName]
  );

  const entryFeedbackText =
    customEntryFeedback ||
    savedEntry?.rawSpeakingFeedback ||
    'Học viên tham gia phỏng vấn đầu vào (Entry Speaking Assessment). Nắm được câu chào hỏi cơ bản, phản xạ cần thêm thời gian để mở rộng câu hoàn chỉnh.';

  const [milestoneSynthesis, setMilestoneSynthesis] = useState<BilingualMilestoneSynthesis | undefined>(() =>
    getSynthesisForStudentCheckpoint(student.studentId, student.classCode, effectiveCp)
  );
  const [isAutoSynthesizingSheet, setIsAutoSynthesizingSheet] = useState(false);

  const runSheetFeedbackSync = async (forceRefresh = false) => {
    setIsAutoSynthesizingSheet(true);
    try {
      const res = await autoSyncAndSynthesizeForPortalStudent({
        studentId: student.studentId,
        studentName: student.fullName,
        honorific: honorific.title,
        classCode: student.classCode,
        level: student.level,
        program: student.program,
        cTotal: student.cTotal,
        totalWeek: student.totalWeek,
        checkpoint: effectiveCp,
        forceRefresh,
      });
      if (res.found && res.synthesis) {
        setMilestoneSynthesis(res.synthesis);
        if (forceRefresh) {
          setPortalNotice({
            tone: 'success',
            text: `📚 Đã tự động đọc & tổng hợp ${res.synthesis.teachCount} buổi Teach + ${res.synthesis.coachCount} buổi Coach Feedback (${effectiveCp}) từ Sheet Dự án!`,
          });
        }
      } else if (forceRefresh) {
        setPortalNotice({
          tone: 'info',
          text: `Không tìm thấy dòng Teach/Coach Feedback khớp "${student.fullName}"${student.classCode ? ` (${student.classCode})` : ''} trong các Project Sheet đang bật.`,
        });
      }
    } finally {
      setIsAutoSynthesizingSheet(false);
    }
  };

  // Tự động đối chiếu Teach Feedback & Coach Feedback từ Project Sheets (STR, PBL...) khi mở Portal
  useEffect(() => {
    const cached = getSynthesisForStudentCheckpoint(student.studentId, student.classCode, effectiveCp);
    setMilestoneSynthesis(cached);
    if (!cached) {
      void runSheetFeedbackSync(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.studentId, student.classCode, effectiveCp]);

  const portalEditKey = useMemo(
    () => buildPortalEditKey(student.studentId, student.classCode, effectiveCp),
    [student.studentId, student.classCode, effectiveCp]
  );

  // Tải dữ liệu Admin đã sửa / App Team đã confirm từ localStorage & Server
  useEffect(() => {
    const local = loadPortalEditLocal(portalEditKey) || {};
    setPortalEdit(local);
    fetchPortalEditFromServer(portalEditKey).then((remote) => {
      if (remote) {
        setPortalEdit((prev) => ({
          ...prev,
          ...remote,
          criterionOverrides: {
            ...(prev.criterionOverrides || {}),
            ...(remote.criterionOverrides || {}),
          },
        }));
      }
    });
  }, [portalEditKey]);

  // Auto-save helper cho Admin & App Team (lưu ngay vào localStorage + đồng bộ server)
  const applyPortalEditPatch = (patch: Partial<PortalEditRecord>) => {
    setSaveState('saving');
    setPortalEdit((prev) => {
      const next: PortalEditRecord = {
        ...prev,
        ...patch,
        prevCriterionOverrides: {
          ...(prev.prevCriterionOverrides || {}),
          ...(patch.prevCriterionOverrides || {}),
        },
        criterionOverrides: {
          ...(prev.criterionOverrides || {}),
          ...(patch.criterionOverrides || {}),
        },
        prevScores: {
          ...(prev.prevScores || {}),
          ...(patch.prevScores || {}),
        },
        currScores: {
          ...(prev.currScores || {}),
          ...(patch.currScores || {}),
        },
        midtermScores: {
          ...(prev.midtermScores || {}),
          ...(patch.midtermScores || {}),
        },
        updatedAt: new Date().toISOString(),
      };
      persistPortalEdit(portalEditKey, next).finally(() => {
        setSaveState('saved');
      });
      return next;
    });
  };

  // Trợ lý Gemini fine-tune từng ô nhận xét ngay trên Portal (chính tả, grammar, văn phong)
  const handleGeminiFineTuneField = async (
    fieldId: string,
    fieldLabel: string,
    currentText: string,
    onApply: (refinedText: string) => void
  ) => {
    if (!currentText.trim()) {
      setPortalNotice({ tone: 'error', text: 'Ô nhận xét đang trống, vui lòng nhập nội dung trước khi fine-tune.' });
      return;
    }
    setFineTuningFields((prev) => ({ ...prev, [fieldId]: true }));
    setPortalNotice(null);
    try {
      const refined = await fineTuneFieldWithGemini({
        text: currentText,
        fieldLabel,
        studentName: student.fullName,
        honorific: honorific.title,
        lang,
        level: student.level,
        checkpoint: effectiveCp,
      });
      onApply(refined);
      setPortalNotice({
        tone: 'success',
        text: `✨ Gemini đã fine-tune "${fieldLabel}" (${isEn ? 'English' : 'Tiếng Việt'}) và tự động lưu!`,
      });
    } catch (err) {
      setPortalNotice({
        tone: 'error',
        text: err instanceof Error ? err.message : 'Không thể kết nối Gemini Fine-tune.',
      });
    } finally {
      setFineTuningFields((prev) => {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }
  };

  // Hiệu lực các con số hiển thị (ưu tiên số Admin/App Team vừa chỉnh sửa)
  const effFAttended = portalEdit.fAttended ?? student.fAttended;
  const effFTotal = portalEdit.fTotal ?? (student.fTotal || 24);
  const effCAttended = portalEdit.cAttended ?? student.cAttended;
  const effCTotal = portalEdit.cTotal ?? (student.cTotal || 72);
  const effAppCompleted = portalEdit.appCompleted ?? student.appCompleted;
  const effAppTarget = portalEdit.appTarget ?? (student.appTarget || 204);

  const handleRequestAppTeamConfirm = async () => {
    setIsSendingAppLark(true);
    setPortalNotice(null);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const appTeamPortalUrl = `${origin}/axcela-report/${student.studentId}-${effectiveCp}?role=app_team`;
    try {
      const res = await sendAppConfirmRequestToLark({
        studentId: student.studentId,
        studentName: student.fullName,
        classCode: student.classCode,
        level: student.level,
        checkpoint: effectiveCp,
        appCompleted: effAppCompleted,
        appTarget: effAppTarget,
        appTeamPortalUrl,
      });
      applyPortalEditPatch({
        appConfirmStatus: 'pending_app_team',
        appConfirmRequestedAt: new Date().toISOString(),
      });
      if (res.success) {
        setPortalNotice({ tone: 'success', text: res.message });
      } else {
        // Vẫn copy link Team App để Admin gửi tay nếu chưa cài webhook
        try {
          await navigator.clipboard.writeText(appTeamPortalUrl);
        } catch {}
        setPortalNotice({
          tone: 'info',
          text: `${res.message} — Đã copy sẵn link dành cho Team App vào clipboard để bạn gửi qua Lark: ${appTeamPortalUrl}`,
        });
      }
    } finally {
      setIsSendingAppLark(false);
    }
  };

  const handleAppTeamConfirmSubmit = async () => {
    setIsSendingAppLark(true);
    setPortalNotice(null);
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const portalUrl = `${origin}/axcela-report/${student.studentId}-${effectiveCp}`;
    try {
      await persistPortalEdit(portalEditKey, {
        ...portalEdit,
        appCompleted: effAppCompleted,
        appTarget: effAppTarget,
        appConfirmStatus: 'confirmed',
        appConfirmedAt: new Date().toISOString(),
        appConfirmedBy: appTeamName.trim() || 'Team App',
        appConfirmNote: appTeamNote.trim(),
      });
      setPortalEdit((prev) => ({
        ...prev,
        appConfirmStatus: 'confirmed',
        appConfirmedAt: new Date().toISOString(),
        appConfirmedBy: appTeamName.trim() || 'Team App',
        appConfirmNote: appTeamNote.trim(),
      }));
      const larkRes = await sendAppConfirmedNotifyToAdminLark({
        studentId: student.studentId,
        studentName: student.fullName,
        classCode: student.classCode,
        checkpoint: effectiveCp,
        previousAppCompleted: student.appCompleted,
        confirmedAppCompleted: effAppCompleted,
        confirmedAppTarget: effAppTarget,
        confirmedBy: appTeamName.trim() || 'Team App',
        note: appTeamNote.trim(),
        portalUrl,
      });
      setPortalNotice({
        tone: 'success',
        text: `✅ Đã xác nhận số RS App (${effAppCompleted}/${effAppTarget})! ${larkRes.message}`,
      });
    } finally {
      setIsSendingAppLark(false);
    }
  };

  // Progression comparison:
  // - CP1: Compare Entry Placement vs CP1
  // - CP2: Compare CP1 vs CP2 (Midterm Check with 4 skills)
  // - CP3: Compare CP2 vs CP3 (Final Checkpoint)
  const comparisonData = useMemo(() => {
    const synthCriterion = milestoneSynthesis
      ? (isEn ? milestoneSynthesis.en.criterionFeedback : milestoneSynthesis.vi.criterionFeedback)
      : undefined;
    if (effectiveCp === 'CP1') {
      const prevCriterion =
        savedEntry?.criterionFeedback ||
        decomposeFeedbackInto5Criteria(entryFeedbackText, 'Cần rèn luyện âm cuối và câu đơn.', 'entry', savedEntry);
      const currCriterion =
        cpRecord?.criterionFeedback ||
        decomposeFeedbackInto5Criteria(cpRecord?.strengths || '', cpRecord?.improvements || '', 'cp1', cpRecord);
      const prevScores = {
        grammarAndVocab: savedEntry?.vocabulary ?? 2.0,
        pronunciation: savedEntry?.pronunciation ?? 2.0,
        interactiveComm: savedEntry?.fluency ?? 2.0,
        globalAchievement: savedEntry?.coherence ?? 2.0,
        discourseManagement: savedEntry?.coherence ?? 1.8,
      };
      const currScores = {
        grammarAndVocab: ((cpRecord?.vocabulary ?? 3) + (cpRecord?.grammar ?? 3)) / 2,
        pronunciation: cpRecord?.pronunciation ?? 3.0,
        interactiveComm: cpRecord?.fluency ?? 3.0,
        globalAchievement: cpRecord?.coherence ?? 3.0,
        discourseManagement: cpRecord?.coherence ?? 2.8,
      };
      return {
        stagePrevLabel: isEn ? 'Entry Assessment' : 'Đánh giá đầu vào',
        stageCurrLabel: isEn ? 'Milestone 1' : 'Chặng 1',
        prevCriterion,
        currCriterion: synthCriterion || currCriterion,
        prevScores,
        currScores,
        prevTag: 'Entry Test',
        currTag: isEn ? 'Milestone 1' : 'Chặng 1',
      };
    }

    if (effectiveCp === 'CP2') {
      const prevCriterion =
        cp1Record?.criterionFeedback ||
        decomposeFeedbackInto5Criteria(cp1Record?.strengths || '', cp1Record?.improvements || '', 'cp1', cp1Record);
      const currCriterion =
        synthCriterion ||
        cpRecord?.criterionFeedback ||
        decomposeFeedbackInto5Criteria(cpRecord?.strengths || '', cpRecord?.improvements || '', 'cp2', cpRecord);
      const prevScores = {
        grammarAndVocab: ((cp1Record?.vocabulary ?? 3) + (cp1Record?.grammar ?? 3)) / 2,
        pronunciation: cp1Record?.pronunciation ?? 3.0,
        interactiveComm: cp1Record?.fluency ?? 3.0,
        globalAchievement: cp1Record?.coherence ?? 3.0,
        discourseManagement: cp1Record?.coherence ?? 2.8,
      };
      const currScores = {
        grammarAndVocab: ((cpRecord?.vocabulary ?? 3.5) + (cpRecord?.grammar ?? 3.5)) / 2,
        pronunciation: cpRecord?.pronunciation ?? 3.5,
        interactiveComm: cpRecord?.fluency ?? 3.5,
        globalAchievement: cpRecord?.coherence ?? 3.5,
        discourseManagement: cpRecord?.coherence ?? 3.4,
      };
      return {
        stagePrevLabel: isEn ? 'Milestone 1' : 'Chặng 1',
        stageCurrLabel: isEn ? 'Milestone 2' : 'Chặng 2',
        prevCriterion,
        currCriterion,
        prevScores,
        currScores,
        prevTag: isEn ? 'Milestone 1' : 'Chặng 1',
        currTag: isEn ? 'Milestone 2' : 'Chặng 2',
      };
    }

    // CP3
    const prevCriterion =
      cp2Record?.criterionFeedback ||
      decomposeFeedbackInto5Criteria(cp2Record?.strengths || '', cp2Record?.improvements || '', 'cp2', cp2Record);
    const currCriterion =
      synthCriterion ||
      cpRecord?.criterionFeedback ||
      decomposeFeedbackInto5Criteria(cpRecord?.strengths || '', cpRecord?.improvements || '', 'cp3', cpRecord);
    const prevScores = {
      grammarAndVocab: ((cp2Record?.vocabulary ?? 3.5) + (cp2Record?.grammar ?? 3.5)) / 2,
      pronunciation: cp2Record?.pronunciation ?? 3.5,
      interactiveComm: cp2Record?.fluency ?? 3.5,
      globalAchievement: cp2Record?.coherence ?? 3.5,
      discourseManagement: cp2Record?.coherence ?? 3.4,
    };
    const currScores = {
      grammarAndVocab: ((cpRecord?.vocabulary ?? 4.2) + (cpRecord?.grammar ?? 4.0)) / 2,
      pronunciation: cpRecord?.pronunciation ?? 4.0,
      interactiveComm: cpRecord?.fluency ?? 4.2,
      globalAchievement: cpRecord?.coherence ?? 4.0,
      discourseManagement: cpRecord?.coherence ?? 4.0,
    };
    return {
      stagePrevLabel: isEn ? 'Milestone 2' : 'Chặng 2',
      stageCurrLabel: isEn ? 'Milestone 3' : 'Chặng 3',
      prevCriterion,
      currCriterion,
      prevScores,
      currScores,
      prevTag: isEn ? 'Milestone 2' : 'Chặng 2',
      currTag: isEn ? 'Milestone 3' : 'Chặng 3',
    };
  }, [effectiveCp, cpRecord, cp1Record, cp2Record, savedEntry, entryFeedbackText, milestoneSynthesis, isEn]);

  // Midterm 4 skills data (Reading, Listening, Writing, Speaking) for CP2
  const midtermSkills = useMemo(() => {
    // Tự động ghép điểm thật từ FlexiQuiz CP2 nếu học viên đã có bài thi lưu trong hệ thống
    const fqList = getSavedFlexiQuizResults();
    const stEmail = (student.email || '').trim().toLowerCase();
    const stName = (student.fullName || '').trim().toLowerCase();
    const matchedFq = fqList.find(
      (f) =>
        (stEmail && f.studentEmail && f.studentEmail.trim().toLowerCase() === stEmail) ||
        (stName && f.studentName && f.studentName.trim().toLowerCase() === stName)
    );
    const activeLevel = portalEdit.level || student.level;
    return getOrCreateMidtermSkills(cpRecord, activeLevel, {
      reading: portalEdit.midtermScores?.reading ?? matchedFq?.readingCorrect,
      listening: portalEdit.midtermScores?.listening ?? matchedFq?.listeningCorrect,
      writing: portalEdit.midtermScores?.writing ?? matchedFq?.writingCorrect,
      speaking: portalEdit.midtermScores?.speaking ?? matchedFq?.speakingScore,
    });
  }, [cpRecord, portalEdit.level, student.level, portalEdit.midtermScores, student.email, student.fullName]);

  // Course progress calculation (tính theo tiến độ buổi thực tế fAttended/fTotal; CP3 ở buổi 18/24 sẽ là 75%, chỉ 100% khi hoàn thành đủ số buổi)
  const completionPercentage = useMemo(() => {
    if (effFTotal > 0 && effFAttended > 0) {
      return Math.min(100, Math.round((effFAttended / effFTotal) * 100));
    }
    if (effectiveCp === 'CP3') return 75;
    if (effectiveCp === 'CP2') return 50;
    return 25;
  }, [effFAttended, effFTotal, effectiveCp]);

  // Projected End Date
  const projectedEndDate = useMemo(() => {
    if (!student.startDate) return '17/10/2026';
    const parts = student.startDate.split('/');
    if (parts.length === 3) {
      const d = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const y = parseInt(parts[2], 10);
      const dt = new Date(y, m, d);
      dt.setDate(dt.getDate() + (student.totalWeek || 20) * 7);
      return dt.toLocaleDateString('vi-VN');
    }
    return '17/10/2026';
  }, [student.startDate, student.totalWeek]);

  const triggerCelebration = () => {
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#00764B', '#182D4D', '#34d399', '#38bdf8'],
    });
  };

  const handleSaveLarkEntrySpeaking = () => {
    if (!pastedEntryText.trim()) return;
    setCustomEntryFeedback(pastedEntryText.trim());
    saveSingleEntryFeedback({
      email: student.email,
      studentName: student.fullName,
      rawSpeakingFeedback: pastedEntryText.trim(),
      fluency: 2.5,
      coherence: 2.5,
      vocabulary: 2.5,
      grammar: 2.5,
      pronunciation: 2.5,
      criterionFeedback: decomposeFeedbackInto5Criteria(
        pastedEntryText.trim(),
        'Cần luyện tập nền tảng âm cuối và câu đơn.',
        'entry'
      ),
    });
    setShowLarkEntryModal(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-slate-800 antialiased font-sans pb-16">
      {/* 0. Top Bar for Admin Edit & Staff Controls (Ẩn hoàn toàn với Học viên) */}
      {isRawAdmin && (
        <div className="border-b border-slate-200 bg-white/95 px-4 sm:px-6 py-2.5 shadow-xs sticky top-0 z-30 backdrop-blur-xs">
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
            {!isStandalone && onBackToWorkspace ? (
              <button
                type="button"
                onClick={onBackToWorkspace}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-700 hover:text-sky-900 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại Bàn làm việc QC Hub</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-800 bg-amber-50 border border-amber-300 px-2.5 py-1 rounded-md">
                🛡️ Admin{signedInAdminEmail ? ` (${signedInAdminEmail})` : ''}
              </span>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPreviewAsLearner((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold border cursor-pointer transition-colors ${
                  previewAsLearner
                    ? 'bg-sky-600 text-white border-sky-700 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
                title="Chuyển nhanh sang góc nhìn Học viên để kiểm tra Final Report Nháp đã được ẩn chưa"
              >
                <span>{previewAsLearner ? '↩️ Quay lại Admin' : '👁️ Xem như Học viên'}</span>
              </button>
              {allStudents && allStudents.length > 0 && onSwitchStudent && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500 font-medium">Học viên:</span>
                  <select
                    value={student.studentId}
                    onChange={(e) => onSwitchStudent(e.target.value)}
                    className="bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1 text-xs text-slate-800 font-semibold focus:outline-none"
                  >
                    {allStudents.map((st) => (
                      <option key={st.studentId} value={st.studentId}>
                        {st.fullName} ({st.level})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                role="switch"
                aria-checked={isAdmin && adminEditMode}
                onClick={() => {
                  if (previewAsLearner) {
                    setPreviewAsLearner(false);
                    setAdminEditMode(true);
                  } else {
                    setAdminEditMode((prev) => !prev);
                  }
                }}
                className={`inline-flex items-center gap-2 pl-2 pr-3 py-1 rounded-full text-xs font-bold border cursor-pointer select-none transition-all active:scale-95 ${
                  isAdmin && adminEditMode
                    ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                    : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                }`}
                title="Bật/Tắt nhanh chế độ Admin chỉnh sửa trực tiếp số, điểm & nhận xét trên Portal (tự động lưu)"
              >
                <span
                  className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                    isAdmin && adminEditMode ? 'bg-amber-800/40' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-3 w-3 transform rounded-full bg-white shadow-xs transition-transform duration-150 ${
                      isAdmin && adminEditMode ? 'translate-x-3.5' : 'translate-x-0.5'
                    }`}
                  />
                </span>
                <span>{isAdmin && adminEditMode ? 'Chế độ Sửa: BẬT' : 'Chế độ Sửa: TẮT'}</span>
              </button>

              {saveState !== 'idle' && (
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    saveState === 'saving'
                      ? 'bg-sky-50 text-sky-700'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {saveState === 'saving' ? 'Đang lưu...' : '✓ Đã tự động lưu'}
                </span>
              )}

              <button
                type="button"
                disabled={isAutoSynthesizingSheet}
                onClick={() => void runSheetFeedbackSync(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-300 hover:bg-indigo-100 cursor-pointer transition-colors disabled:opacity-50"
                title="Đọc trực tiếp tab Teach Feedback & Coach Feedback từ Google Sheet Dự án (STR, PBL...) theo đúng tên HV & mã lớp rồi tổng hợp bằng Gemini"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isAutoSynthesizingSheet ? 'animate-spin' : ''}`} />
                <span>
                  {isAutoSynthesizingSheet
                    ? 'Đang đọc Teach/Coach Sheet...'
                    : milestoneSynthesis
                      ? `📚 Teach(${milestoneSynthesis.teachCount}) + Coach(${milestoneSynthesis.coachCount})`
                      : '📚 Tổng hợp Teach/Coach'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowLarkEntryModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300 hover:bg-emerald-100 cursor-pointer transition-colors"
                title="Lark Base Auto-Sync Entry Speaking (tblbvUN1S12VD4K0)"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Lark Base Auto-Sync</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Container mirroring the Exact Axcela Report Format */}
      <div className="max-w-5xl mx-auto my-6 px-3 sm:px-6 space-y-3">
        {/* Floating Toast thông báo khi có thao tác Gemini Fine-tune / Auto-save / Lark App Confirm */}
        {portalNotice && (
          <div
            className={`fixed bottom-5 right-5 z-50 max-w-md rounded-xl border px-4 py-3 text-xs font-semibold flex items-center justify-between gap-3 shadow-2xl ${
              portalNotice.tone === 'success'
                ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                : portalNotice.tone === 'error'
                  ? 'bg-rose-50 border-rose-400 text-rose-950'
                  : 'bg-sky-50 border-sky-400 text-sky-950'
            }`}
          >
            <span className="leading-relaxed">{portalNotice.text}</span>
            <button
              type="button"
              onClick={() => setPortalNotice(null)}
              className="text-current opacity-60 hover:opacity-100 cursor-pointer font-bold shrink-0"
            >
              ✕
            </button>
          </div>
        )}

        {/* Banner chuyên dụng cho Team App khi mở từ link Lark (?role=app_team) */}
        {isAppTeamMode && !isCamOrInternal && (
          <div className="rounded-xl border-2 border-sky-500 bg-sky-50 px-5 py-3.5 text-xs text-sky-950 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="font-extrabold text-sm text-sky-900">
                📱 Chế độ Xác nhận số RS App (Dành riêng cho Team App)
              </div>
              <p className="text-sky-800 mt-0.5">
                Vui lòng kiểm tra thẻ <strong>App Progress</strong> bên dưới. Nếu số bị lệch, sửa trực tiếp con số rồi bấm <strong>✅ Xác nhận số RS App (Confirmed)</strong> để hệ thống tự động thông báo về Lark cho Admin gửi Email học viên.
              </p>
            </div>
            {portalEdit.appConfirmStatus === 'confirmed' && (
              <span className="shrink-0 px-3 py-1 rounded-full bg-emerald-600 text-white font-bold text-xs">
                ✓ Đã Confirmed ({effAppCompleted}/{effAppTarget})
              </span>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
          {/* 1. Header Dark Navy `#182D4D` */}
          <header className="bg-[#182D4D] text-white px-6 sm:px-10 py-7 relative overflow-hidden">
            {/* Subtle background glow */}
            <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative z-10">
              {/* Left: Title & Student Info */}
              <div className="space-y-3">
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                  Learning Journey
                </h1>

                <div className="text-xs sm:text-sm space-y-1.5 font-medium text-slate-200">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 w-36 shrink-0">{isEn ? 'Learner Name' : 'Tên học viên'}</span>
                    {isAdmin && adminEditMode ? (
                      <input
                        type="text"
                        value={portalEdit.fullName ?? student.fullName}
                        onChange={(e) => applyPortalEditPatch({ fullName: e.target.value })}
                        className="rounded bg-white/10 border border-amber-300/60 px-2 py-0.5 text-xs sm:text-sm font-bold text-white focus:bg-white/20 focus:outline-none w-56"
                      />
                    ) : (
                      <span className="font-bold text-white">: {portalEdit.fullName || student.fullName}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 w-36 shrink-0">Email</span>
                    {isAdmin && adminEditMode ? (
                      <input
                        type="email"
                        value={portalEdit.email ?? student.email}
                        onChange={(e) => applyPortalEditPatch({ email: e.target.value })}
                        className="rounded bg-white/10 border border-amber-300/60 px-2 py-0.5 text-xs font-mono text-white focus:bg-white/20 focus:outline-none w-56"
                      />
                    ) : (
                      <span className="font-mono text-white">: {portalEdit.email || student.email}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 w-36 shrink-0">{isEn ? 'Course Duration' : 'Thời lượng khóa học'}</span>
                    {isAdmin && adminEditMode ? (
                      <div className="inline-flex items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          value={portalEdit.totalWeek ?? (student.totalWeek || 20)}
                          onChange={(e) => applyPortalEditPatch({ totalWeek: Math.max(1, Number(e.target.value) || 20) })}
                          className="w-16 rounded bg-white/10 border border-amber-300/60 px-2 py-0.5 text-xs font-mono text-white focus:bg-white/20 focus:outline-none"
                        />
                        <span className="text-slate-300">{isEn ? 'weeks' : 'tuần'}</span>
                      </div>
                    ) : (
                      <span className="text-white">: {portalEdit.totalWeek ?? (student.totalWeek || 20)} {isEn ? 'weeks' : 'tuần'}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 w-36 shrink-0">{isEn ? 'Start Date' : 'Ngày bắt đầu'}</span>
                    {isAdmin && adminEditMode ? (
                      <input
                        type="text"
                        value={portalEdit.startDate ?? (student.startDate || '')}
                        onChange={(e) => applyPortalEditPatch({ startDate: e.target.value })}
                        className="rounded bg-white/10 border border-amber-300/60 px-2 py-0.5 text-xs font-mono text-white focus:bg-white/20 focus:outline-none w-40"
                      />
                    ) : (
                      <span className="text-white">: {portalEdit.startDate || student.startDate || '01/24/2026'}</span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 w-36 shrink-0">{isEn ? 'Projected End Date' : 'Ngày dự kiến kết thúc'}</span>
                    {isAdmin && adminEditMode ? (
                      <input
                        type="text"
                        value={portalEdit.projectedEndDate ?? projectedEndDate}
                        onChange={(e) => applyPortalEditPatch({ projectedEndDate: e.target.value })}
                        className="rounded bg-white/10 border border-amber-300/60 px-2 py-0.5 text-xs font-mono text-white focus:bg-white/20 focus:outline-none w-40"
                      />
                    ) : (
                      <span className="text-white">: {portalEdit.projectedEndDate || projectedEndDate}</span>
                    )}
                  </div>
                  {(student.classCode || (isAdmin && adminEditMode)) && (
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400 w-36 shrink-0">{isEn ? 'Class Code' : 'Mã lớp'}</span>
                      {isAdmin && adminEditMode ? (
                        <input
                          type="text"
                          value={portalEdit.classCode ?? (student.classCode || '')}
                          onChange={(e) => applyPortalEditPatch({ classCode: e.target.value })}
                          className="rounded bg-white/10 border border-amber-300/60 px-2 py-0.5 text-xs font-mono text-white focus:bg-white/20 focus:outline-none w-40"
                        />
                      ) : (
                        <span className="font-mono text-white">: {portalEdit.classCode || student.classCode}</span>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 w-36 shrink-0">{isEn ? 'Program' : 'Chương trình'}</span>
                    <span className="text-emerald-300 font-semibold">
                      : {isCamOrInternal
                        ? student.program === 'Internal'
                          ? (isEn ? 'Internal Program' : 'Lớp Nội bộ')
                          : (isEn ? 'Cambridge (Teacher & Coach)' : 'Cambridge (GV & HLV)')
                        : (isEn ? 'Rosetta Stone (Teacher, Coach & RS App)' : 'Rosetta Stone (GV, HLV & App RS)')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right: Language Switch, Logo & Circular Gauge */}
              <div className="flex flex-col items-center md:items-end justify-between gap-4">
                {/* Language Switcher + Axcela Logo */}
                <div className="flex flex-col items-center md:items-end gap-2.5">
                  <div
                    className="inline-flex items-center rounded-full bg-white/10 border border-white/20 p-0.5 text-[11px] font-bold backdrop-blur-xs"
                    role="group"
                    aria-label="Report language toggle"
                  >
                    <button
                      type="button"
                      onClick={() => setLang('vi')}
                      className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-all ${
                        !isEn ? 'bg-emerald-500 text-white shadow-xs' : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      🇻🇳 Tiếng Việt
                    </button>
                    <button
                      type="button"
                      onClick={() => setLang('en')}
                      className={`px-2.5 py-0.5 rounded-full cursor-pointer transition-all ${
                        isEn ? 'bg-emerald-500 text-white shadow-xs' : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      🇬🇧 English
                    </button>
                  </div>
                  <AxcelaLogo variant="white" height={42} />
                </div>

                {/* Full 360° Circular Progress Ring */}
                <div className="flex flex-col items-center">
                  <div className="relative w-28 h-28 flex items-center justify-center">
                    <svg className="w-28 h-28 -rotate-90 transform" viewBox="0 0 100 100">
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="#264166"
                        strokeWidth="10"
                      />
                      <circle
                        cx="50"
                        cy="50"
                        r="42"
                        fill="none"
                        stroke="#00D68F"
                        strokeWidth="10"
                        strokeDasharray="264"
                        strokeDashoffset={264 * (1 - Math.min(100, Math.max(0, completionPercentage)) / 100)}
                        strokeLinecap="round"
                        className="transition-all duration-700 ease-out"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="font-display text-2xl font-black text-white font-mono-num">
                        {completionPercentage}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 px-4 py-1 rounded-full bg-[#00764B] text-white text-[11px] font-bold tracking-wide uppercase shadow-sm">
                    {isEn ? 'Completed' : 'Hoàn thành'}
                  </div>
                </div>
              </div>
            </div>
          </header>

          {/* Interactive Checkpoint Switcher Strip */}
          <div className="bg-slate-100/90 border-b border-slate-200 px-6 sm:px-10 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <Layers className="w-4 h-4 text-emerald-700" />
              <span>{isEn ? 'View Milestone Report:' : 'Xem báo cáo tại Cột mốc:'}</span>
            </div>

            <div className="inline-flex rounded-xl bg-white p-1 border border-slate-300 shadow-xs gap-1">
              {CHECKPOINT_ORDER.map((cp) => {
                const hasData = Boolean(student.checkpoints[cp]);
                const isActive = effectiveCp === cp;
                const title =
                  cp === 'CP1'
                    ? (isEn ? 'Milestone 1 (Early)' : 'Chặng 1 (Đầu khóa)')
                    : cp === 'CP2'
                    ? (isEn ? 'Milestone 2 (Mid-term · 4 Skills)' : 'Chặng 2 (Mid-term · 4 Kỹ năng)')
                    : (isEn ? 'Milestone 3 (Final · CEFR)' : 'Chặng 3 (Cuối khóa · CEFR)');
                return (
                  <button
                    key={cp}
                    type="button"
                    onClick={() => {
                      setShowFinalReport(false);
                      setActiveCp(cp);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer ${
                      !showFinalReport && isActive
                        ? 'bg-[#00764B] text-white shadow-xs'
                        : hasData
                        ? 'text-slate-700 hover:bg-slate-100'
                        : 'text-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    {title}
                  </button>
                );
              })}

              {/* Tab 4: Final Report Certificate (Admin luôn thấy để tick Ready & nhập liệu; Học viên chỉ thấy khi Admin tick Ready) */}
              {(isAdmin || portalEdit.finalReport?.isReady) && (
                <button
                  type="button"
                  onClick={() => setShowFinalReport(true)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                    showFinalReport
                      ? 'bg-[#D4B55D] text-slate-950 shadow-xs'
                      : 'text-amber-800 hover:bg-amber-50'
                  }`}
                  title="Báo cáo tổng kết cuối khóa (Final Report)"
                >
                  <span>🏆 Final Report</span>
                  {isAdmin && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[9px] font-black ${
                        portalEdit.finalReport?.isReady
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {portalEdit.finalReport?.isReady ? 'READY' : 'NHÁP'}
                    </span>
                  )}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const html = generateSelfContainedInteractiveReportHtml(
                    student,
                    effectiveCp,
                    window.location.href
                  );
                  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `Axcela_Learning_Journey_${student.studentId}_${effectiveCp}.html`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#00764B] hover:bg-[#005f3c] transition-colors cursor-pointer shadow-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isEn ? 'Download Report (.html)' : 'Tải Báo cáo (.html)'}</span>
              </button>

              {/* Shortcut Button Survey CP1 / CP2 / CP3 */}
              {effectiveCp === 'CP1' && (
                <button
                  type="button"
                  onClick={() => {
                    setSurveyInitialRating(undefined);
                    setIsSurveyModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 transition-colors cursor-pointer shadow-2xs"
                  title={isEn ? 'Complete Milestone 1 quick survey' : 'Thực hiện khảo sát nhanh trải nghiệm Chặng 1'}
                >
                  <span>{isEn ? '📝 Milestone 1 Survey' : '📝 Khảo sát Chặng 1'}</span>
                  {currentSurvey && <span className="text-[10px] text-emerald-600 font-extrabold">✓</span>}
                </button>
              )}

              {effectiveCp === 'CP2' && (
                <button
                  type="button"
                  onClick={() => {
                    setSurveyInitialRating(undefined);
                    setIsSurveyModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 transition-colors cursor-pointer shadow-2xs"
                  title={isEn ? 'Complete Mid-term Survey (1 min)' : 'Thực hiện khảo sát đánh giá giữa kỳ Mid-term (1 phút)'}
                >
                  <span>{isEn ? '⚡ Mid-term Survey' : '⚡ Khảo sát Giữa kỳ'}</span>
                  {currentSurvey && <span className="text-[10px] text-emerald-600 font-extrabold">✓</span>}
                </button>
              )}

              {effectiveCp === 'CP3' && (
                <button
                  type="button"
                  onClick={() => {
                    setSurveyInitialRating(undefined);
                    setIsSurveyModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 transition-colors cursor-pointer shadow-2xs"
                  title={isEn ? 'Complete Final Course Evaluation' : 'Thực hiện bản khảo sát đánh giá chất lượng khóa học cuối kỳ'}
                >
                  <span>{isEn ? '🎓 Course Evaluation' : '🎓 Đánh giá Khóa học'}</span>
                  {currentSurvey && <span className="text-[10px] text-emerald-600 font-extrabold">✓</span>}
                </button>
              )}
            </div>
          </div>

          <div className="p-6 sm:p-10 space-y-10">
            {showFinalReport ? (
              <FinalReportView
                studentName={portalEdit.fullName || student.fullName}
                studentId={student.studentId}
                level={portalEdit.level || student.level}
                classCode={portalEdit.classCode || student.classCode}
                startDate={portalEdit.startDate || student.startDate || '15/06/2026'}
                endDate={portalEdit.projectedEndDate || projectedEndDate}
                fAttended={effFAttended}
                fTotal={effFTotal}
                cAttended={effCAttended}
                cTotal={effCTotal}
                hasApp={!isCamOrInternal}
                appCompleted={effAppCompleted}
                appTarget={effAppTarget}
                honorific={honorific.title}
                isAdmin={isAdmin}
                lang={lang}
                data={(() => {
                  const shortName = honorific.callName;
                  const sal = honorific.title === 'Anh' ? `Mr. ${shortName}` : `Ms. ${shortName}`;
                  const cp3 = student.checkpoints.CP3 || cpRecord;
                  const defaults: FinalReportData = {
                    isReady: false,
                    finalTestStatus: 'none',
                    dateFrom: portalEdit.startDate || student.startDate || '',
                    dateTo: portalEdit.projectedEndDate || projectedEndDate,
                    teacherStrengths:
                      cp3?.strengths ||
                      `${sal} demonstrates steady vocabulary growth and a solid grammatical foundation. ${sal} participates confidently and maintains a positive learning attitude throughout the course.`,
                    teacherImprovements:
                      cp3?.improvements ||
                      `${sal} should continue practicing more advanced sentence structures, linking expressions, and final consonant sounds to further improve fluency and accuracy.`,
                    teacherOverall: `${sal} has shown strong dedication, clear idea development, and confident communication skills. Well done, ${sal}!`,
                    coachStrengths: `${sal} has demonstrated consistent progress at the ${student.level} level, communicating effectively in familiar workplace situations and expanding active vocabulary.`,
                    coachImprovements: `${sal} should continue focusing on pronunciation accuracy and reviewing recurring notes from coaching sessions to build natural fluency.`,
                    coachOverall: `${sal} is making positive progress and developing communication skills well. With consistent practice, ${sal} will continue advancing smoothly.`,
                    closingNote:
                      'Congratulations on completing the course with dedication! Your hard work is commendable. Wishing you continued success, and Axcela looks forward to future opportunities to collaborate with your impressive skills.',
                  };
                  return { ...defaults, ...(portalEdit.finalReport || {}) };
                })()}
                onChange={(patch) => {
                  const shortName = honorific.callName;
                  const sal = honorific.title === 'Anh' ? `Mr. ${shortName}` : `Ms. ${shortName}`;
                  const cp3 = student.checkpoints.CP3 || cpRecord;
                  const base: FinalReportData = {
                    isReady: false,
                    finalTestStatus: 'none',
                    dateFrom: portalEdit.startDate || student.startDate || '',
                    dateTo: portalEdit.projectedEndDate || projectedEndDate,
                    teacherStrengths:
                      cp3?.strengths ||
                      `${sal} demonstrates steady vocabulary growth and a solid grammatical foundation.`,
                    teacherImprovements:
                      cp3?.improvements ||
                      `${sal} should continue practicing advanced structures and final consonant sounds.`,
                    teacherOverall: `${sal} has shown strong dedication and confident communication skills. Well done, ${sal}!`,
                    coachStrengths: `${sal} has demonstrated consistent progress at the ${student.level} level.`,
                    coachImprovements: `${sal} should continue focusing on pronunciation accuracy and natural fluency.`,
                    coachOverall: `${sal} is making positive progress and developing communication skills well.`,
                    closingNote:
                      'Congratulations on completing the course with dedication! Your hard work is commendable. Wishing you continued success, and Axcela looks forward to future opportunities to collaborate with your impressive skills.',
                    ...(portalEdit.finalReport || {}),
                    ...patch,
                  };
                  applyPortalEditPatch({ finalReport: base });
                }}
              />
            ) : (
              <>
            {/* 2. Bản đồ Lộ trình Winding Roadmap (S-shaped Road mirroring Image 2 & 3) */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-6 bg-[#00764B] rounded-full" />
                  <h2 className="font-display text-lg font-extrabold text-[#182D4D]">
                    {isEn ? 'Target Learning Journey' : 'Hành trình Học tập Mục tiêu'}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 font-semibold">{isEn ? 'Level:' : 'Trình độ:'}</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-[#00764B]">
                    {student.level}
                  </span>
                </div>
              </div>

              {/* S-shaped visual roadmap with milestone pins */}
              <div className="relative pt-7 pb-2">
                {/* Visual road graphic */}
                <div className="relative">
                  {/* Row 1: Road line + 5 Milestone circles */}
                  <div className="relative flex items-center justify-between px-3 sm:px-8 h-12">
                    {/* Road track line - chạy ngang đúng tâm vòng tròn, tách biệt hoàn toàn khỏi chữ */}
                    <div className="absolute left-6 right-6 top-1/2 -translate-y-1/2 h-3.5 bg-[#182D4D] rounded-full z-0 overflow-hidden shadow-inner">
                      <div className="w-full h-full border-t border-b border-white/20 flex items-center">
                        <div className="w-full h-0.5 border-t border-dashed border-white/60" />
                      </div>
                    </div>

                    {/* Circle 01: Beginner / Entry */}
                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shadow-md border-2 ${
                          effectiveCp === 'CP1' || effectiveCp === 'CP2' || effectiveCp === 'CP3'
                            ? 'bg-emerald-500 border-white text-white'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        <Check className="w-5 h-5 stroke-[3]" />
                      </div>
                    </div>

                    {/* Circle 02: Chặng 1 */}
                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shadow-md border-2 ${
                          effectiveCp === 'CP2' || effectiveCp === 'CP3'
                            ? 'bg-emerald-500 border-white text-white'
                            : effectiveCp === 'CP1'
                            ? 'bg-[#00764B] border-white text-white ring-4 ring-emerald-100'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        {effectiveCp === 'CP2' || effectiveCp === 'CP3' ? (
                          <Check className="w-5 h-5 stroke-[3]" />
                        ) : (
                          '02'
                        )}
                      </div>
                    </div>

                    {/* Circle 03: Chặng 2 (Midterm Check with Red Runner) */}
                    <div className="relative z-10 flex flex-col items-center">
                      {effectiveCp === 'CP2' && (
                        <div className="absolute -top-7 animate-bounce text-rose-600 font-extrabold text-[11px] flex items-center gap-0.5 whitespace-nowrap">
                          <Flame className="w-3.5 h-3.5 fill-rose-600" />
                          <span>Đang ở đây!</span>
                        </div>
                      )}
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shadow-md border-2 transition-all ${
                          effectiveCp === 'CP3'
                            ? 'bg-emerald-500 border-white text-white'
                            : effectiveCp === 'CP2'
                            ? 'bg-rose-500 border-white text-white ring-4 ring-rose-200'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        {effectiveCp === 'CP3' ? (
                          <Check className="w-5 h-5 stroke-[3]" />
                        ) : (
                          <Flame className="w-5 h-5" />
                        )}
                      </div>
                    </div>

                    {/* Circle 04: Chặng 3 */}
                    <div className="relative z-10 flex flex-col items-center">
                      <div
                        className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shadow-md border-2 ${
                          effectiveCp === 'CP3'
                            ? 'bg-emerald-500 border-white text-white ring-4 ring-emerald-200'
                            : 'bg-white border-slate-300 text-slate-700'
                        }`}
                      >
                        {effectiveCp === 'CP3' ? (
                          <Check className="w-5 h-5 stroke-[3]" />
                        ) : (
                          '04'
                        )}
                      </div>
                    </div>

                    {/* Circle 05: CEFR Goal Target */}
                    <div className="relative z-10 flex flex-col items-center">
                      <div className="w-10 h-10 rounded-full bg-amber-500 border-2 border-white text-white flex items-center justify-center shadow-md">
                        <Award className="w-5 h-5" />
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Station Labels bên dưới - độc lập hoàn toàn khỏi vạch đường, không bao giờ bị đè chữ */}
                  <div className="grid grid-cols-5 gap-1 sm:gap-2 px-1 sm:px-4 mt-2.5 text-center">
                    <div className="flex flex-col items-center">
                      <div className="font-bold text-xs text-slate-900 leading-tight">01 · Beginner</div>
                      <div className="text-[10px] text-slate-500 leading-tight mt-0.5">{isEn ? 'Entry Placement' : 'Đánh giá đầu vào'}</div>
                    </div>
                    <div className="flex flex-col items-center">
                      <div className="font-bold text-xs text-slate-900 leading-tight">{isEn ? '02 · Milestone 1' : '02 · Chặng 1'}</div>
                      <div className="text-[10px] text-slate-500 leading-tight mt-0.5">{isEn ? 'First Progress' : 'Bước tiến đầu tiên'}</div>
                    </div>
                    <div className="flex flex-col items-center">
                      <div className="font-bold text-xs text-slate-900 leading-tight">{isEn ? '03 · Milestone 2' : '03 · Chặng 2'}</div>
                      <div className="text-[10px] text-rose-700 font-semibold leading-tight mt-0.5">
                        {isEn ? 'Mid-term 4-Skill Check' : 'Mid-term Check 4 Kỹ năng'}
                      </div>
                    </div>
                    <div className="flex flex-col items-center">
                      <div className="font-bold text-xs text-slate-900 leading-tight">{isEn ? '04 · Milestone 3' : '04 · Chặng 3'}</div>
                      <div className="text-[10px] text-slate-500 leading-tight mt-0.5">{isEn ? 'Final Stretch' : 'Chuẩn bị về đích'}</div>
                    </div>
                    <div className="flex flex-col items-center">
                      <div className="font-bold text-xs text-amber-900 leading-tight">05 · {student.level}</div>
                      <div className="text-[10px] text-slate-500 leading-tight mt-0.5">{isEn ? 'CEFR Certified Goal' : 'Đạt chuẩn CEFR'}</div>
                    </div>
                  </div>
                </div>

                {/* Interactive CEFR Level Can-Do Explorer (Di chuột / Bấm để xem năng lực đạt được & tạo động lực) */}
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-slate-600">
                      <span className="font-bold">
                        {isEn ? 'Common European Framework (CEFR) — Hover or click a level:' : 'Khung tham chiếu Châu Âu (CEFR) — Di chuột / bấm từng bậc để xem năng lực đạt được:'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono-num font-bold text-[11px]">
                      {CEFR_CAN_DO_LEVELS.map((lvl) => {
                        const isSelected = activeCefrCode === lvl.code;
                        const isGoal = targetCefrCode === lvl.code;
                        return (
                          <button
                            key={lvl.code}
                            type="button"
                            onMouseEnter={() => setActiveCefrCode(lvl.code)}
                            onClick={() => setActiveCefrCode(lvl.code)}
                            className={`px-2.5 py-0.5 rounded-md border transition-all cursor-pointer inline-flex items-center gap-1 ${
                              isSelected ? lvl.activeCls : `${lvl.badgeCls} hover:scale-105`
                            }`}
                            title={`${lvl.code} · ${isEn ? lvl.nameEn : lvl.nameVi}`}
                          >
                            <span>{lvl.code}</span>
                            {isGoal && <span className="text-[9px]">🎯</span>}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {(() => {
                    const info =
                      CEFR_CAN_DO_LEVELS.find((l) => l.code === activeCefrCode) || CEFR_CAN_DO_LEVELS[2];
                    const isGoal = info.code === targetCefrCode;
                    return (
                      <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-all">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-black border ${info.badgeCls}`}>
                              CEFR {info.code} · {isEn ? info.nameEn : info.nameVi}
                            </span>
                            {isGoal && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                🎯 {isEn ? 'Your Course Target' : 'Mục tiêu khóa học của bạn'}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-800 font-medium leading-relaxed">
                            <strong>Can-Do:</strong> {isEn ? info.canDoEn : info.canDoVi}
                          </p>
                          <p className="text-[11px] text-emerald-700 font-semibold">
                            ✨ {isEn ? info.motivationEn : info.motivationVi}
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>
            </section>

            {/* 3. Tiến độ học tập (Progress Cards mirroring Image 2 & 4) */}
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-6 bg-[#00764B] rounded-full" />
                <h2 className="font-display text-xl font-extrabold text-[#182D4D]">
                  {isEn ? 'Learning Progress' : 'Tiến độ Học tập'}
                </h2>
              </div>

              <div
                className={`grid grid-cols-1 ${
                  isCamOrInternal ? 'md:grid-cols-2' : 'md:grid-cols-3'
                } gap-4`}
              >
                {/* Card 1: Lớp học cùng Giáo viên */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-600">{isEn ? 'Foundation Class' : 'Lớp học cùng'}</div>
                      <div className="font-display text-base font-extrabold text-[#182D4D]">
                        {isEn ? 'With Teacher' : 'Giáo viên'}
                      </div>
                    </div>
                    {isAdmin && adminEditMode ? (
                      <div className="inline-flex items-center gap-1 font-mono-num">
                        <input
                          type="number"
                          min={0}
                          value={effFAttended}
                          onChange={(e) => applyPortalEditPatch({ fAttended: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-12 rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-sm font-black text-[#00764B] text-center"
                          title="Admin sửa số buổi Teaching đã học"
                        />
                        <span className="font-black text-slate-400">/</span>
                        <input
                          type="number"
                          min={1}
                          value={effFTotal}
                          onChange={(e) => applyPortalEditPatch({ fTotal: Math.max(1, Number(e.target.value) || 1) })}
                          className="w-12 rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-sm font-black text-[#00764B] text-center"
                          title="Admin sửa tổng số buổi Teaching"
                        />
                      </div>
                    ) : (
                      <div className="text-2xl font-black text-[#00764B] font-mono-num">
                        {effFAttended}/{effFTotal}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 text-[11px] font-semibold text-slate-600">
                    <div className="flex items-center justify-between">
                      <span>Act. Progress</span>
                      <span className="font-mono">{effFAttended}</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-[#182D4D] h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, (effFAttended / Math.max(1, effFTotal)) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Exp. Progress</span>
                      <span className="font-mono">{effFAttended}</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-500 italic pt-2 border-t border-slate-100">
                    {isEn ? (
                      <><u>Note:</u> Actual progress is on track with expected schedule ({effFAttended}/{effFAttended} sessions).</>
                    ) : (
                      <><u>Lưu ý:</u> Tiến độ thực tế đang đúng so với tiến độ dự kiến ({effFAttended}/{effFAttended} buổi học).</>
                    )}
                  </p>
                </div>

                {/* Card 2: Lớp học cùng Huấn luyện viên (Coach) */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-600">{isEn ? '1-on-1 Practice' : 'Lớp học cùng'}</div>
                      <div className="font-display text-base font-extrabold text-[#182D4D]">
                        {isEn ? 'With Coach' : 'Huấn luyện viên'}
                      </div>
                    </div>
                    {isAdmin && adminEditMode ? (
                      <div className="inline-flex items-center gap-1 font-mono-num">
                        <input
                          type="number"
                          min={0}
                          value={effCAttended}
                          onChange={(e) => applyPortalEditPatch({ cAttended: Math.max(0, Number(e.target.value) || 0) })}
                          className="w-12 rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-sm font-black text-[#00764B] text-center"
                          title="Admin sửa số buổi Coaching đã học"
                        />
                        <span className="font-black text-slate-400">/</span>
                        <input
                          type="number"
                          min={1}
                          value={effCTotal}
                          onChange={(e) => applyPortalEditPatch({ cTotal: Math.max(1, Number(e.target.value) || 1) })}
                          className="w-12 rounded border border-amber-400 bg-amber-50 px-1.5 py-0.5 text-sm font-black text-[#00764B] text-center"
                          title="Admin sửa tổng số buổi Coaching"
                        />
                      </div>
                    ) : (
                      <div className="text-2xl font-black text-[#00764B] font-mono-num">
                        {effCAttended}/{effCTotal}
                      </div>
                    )}
                  </div>

                  <div className="space-y-1 text-[11px] font-semibold text-slate-600">
                    <div className="flex items-center justify-between">
                      <span>Act. Progress</span>
                      <span className="font-mono">{effCAttended}</span>
                    </div>
                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-[#182D4D] h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, (effCAttended / Math.max(1, effCTotal)) * 100)}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-slate-400">
                      <span>Exp. Progress</span>
                      <span className="font-mono">{effCAttended}</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-500 italic pt-2 border-t border-slate-100">
                    {isEn ? (
                      <><u>Note:</u> Actual coaching progress is on track ({effCAttended}/{effCAttended} sessions).</>
                    ) : (
                      <><u>Lưu ý:</u> Tiến độ thực tế đang đúng so với tiến độ dự kiến ({effCAttended}/{effCAttended} buổi học).</>
                    )}
                  </p>
                </div>

                {/* Card 3: Giáo trình điện tử (App) - Chỉ áp dụng cho lớp học có môn App RS */}
                {!isCamOrInternal && (
                  <div
                    className={`bg-white rounded-2xl border p-5 shadow-xs space-y-3 ${
                      isAppTeamMode ? 'border-2 border-sky-500 ring-2 ring-sky-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-600">{isEn ? 'Self-Study E-Learning' : 'Giáo trình điện tử'}</div>
                        <div className="font-display text-base font-extrabold text-[#182D4D]">
                          App Progress
                        </div>
                      </div>
                      {(isAdmin && adminEditMode) || isAppTeamMode ? (
                        <div className="inline-flex items-center gap-1 font-mono-num">
                          <input
                            type="number"
                            min={0}
                            value={effAppCompleted}
                            onChange={(e) => applyPortalEditPatch({ appCompleted: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-14 rounded border border-sky-500 bg-sky-50 px-1.5 py-0.5 text-sm font-black text-[#00764B] text-center"
                            title="Cập nhật số bài RS App đã hoàn thành"
                          />
                          <span className="font-black text-slate-400">/</span>
                          <input
                            type="number"
                            min={1}
                            value={effAppTarget}
                            onChange={(e) => applyPortalEditPatch({ appTarget: Math.max(1, Number(e.target.value) || 1) })}
                            className="w-14 rounded border border-sky-500 bg-sky-50 px-1.5 py-0.5 text-sm font-black text-[#00764B] text-center"
                            title="Tổng số bài RS App"
                          />
                        </div>
                      ) : (
                        <div className="text-2xl font-black text-[#00764B] font-mono-num">
                          {effAppCompleted}/{effAppTarget}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1 text-[11px] font-semibold text-slate-600">
                      <div className="flex items-center justify-between">
                        <span>Act. Progress</span>
                        <span className="font-mono">{effAppCompleted}</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div
                          className="bg-[#182D4D] h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(
                              100,
                              effAppTarget > 0 ? (effAppCompleted / effAppTarget) * 100 : 80
                            )}%`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-slate-400">
                        <span>Exp. Progress</span>
                        <span className="font-mono">{Math.round(effAppTarget * 0.5) || 102}</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 italic pt-2 border-t border-slate-100">
                      {isEn ? (
                        <><u>Note:</u> Completed {effAppTarget > 0 ? Math.round((effAppCompleted / effAppTarget) * 100) : 0}% of App self-study lessons.</>
                      ) : (
                        <><u>Lưu ý:</u> Đã hoàn thành {effAppTarget > 0 ? Math.round((effAppCompleted / effAppTarget) * 100) : 0}% lộ trình bài tập tự luyện trên App.</>
                      )}
                    </p>

                    {/* LUỒNG CONFIRM RS APP: ADMIN <-> LARK <-> TEAM APP (Ẩn hoàn toàn với Học viên) */}
                    {isAdmin && (
                      <div className="pt-2.5 border-t border-slate-100 space-y-2">
                        {portalEdit.appConfirmStatus === 'confirmed' ? (
                          <div className="rounded-lg bg-emerald-50 border border-emerald-300 px-2.5 py-2 text-[11px] text-emerald-900 space-y-0.5">
                            <div className="font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>Team App đã Confirm ({effAppCompleted}/{effAppTarget})</span>
                            </div>
                            <div className="text-[10px] text-emerald-700">
                              Bởi {portalEdit.appConfirmedBy || 'Team App'}
                              {portalEdit.appConfirmedAt
                                ? ` · Cập nhật lúc ${new Date(portalEdit.appConfirmedAt).toLocaleString('vi-VN')}`
                                : ''}
                            </div>
                            <div className="text-[10px] font-semibold text-emerald-800">
                              📅 Data chốt hết Chủ Nhật {getRsAppDataCutoffInfo(portalEdit.appConfirmedAt ? new Date(portalEdit.appConfirmedAt) : new Date()).cutoffSundayStr} (Tuần {getRsAppDataCutoffInfo(portalEdit.appConfirmedAt ? new Date(portalEdit.appConfirmedAt) : new Date()).weekMondayStr}) · Sẵn sàng gửi Email!
                            </div>
                            {portalEdit.appConfirmNote && (
                              <div className="text-[10px] text-emerald-800 italic">Ghi chú: {portalEdit.appConfirmNote}</div>
                            )}
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            {portalEdit.appConfirmStatus === 'pending_app_team' && (
                              <div className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1">
                                ⏳ Đang chờ Team App kiểm tra &amp; bấm Confirmed qua Lark...
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={handleRequestAppTeamConfirm}
                              disabled={isSendingAppLark}
                              className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white px-2.5 py-1.5 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                              title="Gửi thẻ Lark kèm link ?role=app_team để Team App kiểm tra/sửa số RS App và bấm Confirmed"
                            >
                              <span>📨</span>
                              <span>
                                {isSendingAppLark
                                  ? 'Đang gửi Lark...'
                                  : portalEdit.appConfirmStatus === 'pending_app_team'
                                    ? 'Gửi lại yêu cầu Confirm (Lark)'
                                    : 'Nhờ Team App Confirm số (Lark)'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* FORM XÁC NHẬN DÀNH RIÊNG CHO TEAM APP (?role=app_team) */}
                    {isAppTeamMode && (
                      <div className="pt-2.5 border-t border-sky-200 space-y-2">
                        <div className="text-[11px] font-bold text-sky-900">
                          Cập nhật số RS App (nếu lệch) &amp; Xác nhận:
                        </div>
                        <div className="text-[10px] font-semibold text-sky-800 bg-sky-50 border border-sky-200 rounded px-2 py-1">
                          📅 Kỳ dữ liệu: <b>Tuần {getRsAppDataCutoffInfo().weekMondayStr}</b> · Đối chiếu số bài hoàn thành tính đến <b>hết Chủ Nhật {getRsAppDataCutoffInfo().cutoffSundayStr}</b>
                        </div>
                        <input
                          type="text"
                          value={appTeamName}
                          onChange={(e) => setAppTeamName(e.target.value)}
                          placeholder="Tên người xác nhận (Team App)"
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1 text-[11px] focus:border-sky-500 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={appTeamNote}
                          onChange={(e) => setAppTeamNote(e.target.value)}
                          placeholder="Ghi chú (nếu số lệch, vd: cập nhật từ RS Dashboard)"
                          className="w-full rounded-md border border-slate-300 px-2.5 py-1 text-[11px] focus:border-sky-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAppTeamConfirmSubmit}
                          disabled={isSendingAppLark}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 text-xs font-bold cursor-pointer shadow-xs disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {isSendingAppLark
                              ? 'Đang lưu & báo Admin...'
                              : '✅ Xác nhận số RS App (Confirmed)'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* 4. So sánh 2 Chặng (Comparison Table mirroring Image 1 & 3) */}
            <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="bg-[#00764B] text-white px-6 py-4 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-lg font-extrabold tracking-tight">
                    {isEn ? `Comparison: ${comparisonData.stagePrevLabel} & ${comparisonData.stageCurrLabel}` : `So sánh ${comparisonData.stagePrevLabel} & ${comparisonData.stageCurrLabel}`}
                  </h3>
                  <p className="text-xs text-emerald-100 mt-0.5">
                    {isEn ? 'Detailed breakdown across 5 international language competency criteria' : 'Đối chiếu chi tiết 5 tiêu chí năng lực ngôn ngữ theo khung chuẩn quốc tế'}
                  </p>
                </div>
                <div className="text-xs bg-white/20 px-3 py-1 rounded-full font-bold">
                  {effectiveCp === 'CP2' ? 'Mid-term Assessment' : effectiveCp}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#005f3c] text-white font-bold text-xs uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4 sm:px-6 w-1/4">{isEn ? 'Assessment Criteria' : 'Tiêu chí đánh giá'}</th>
                      <th className="py-3 px-4 sm:px-6 w-3/8 bg-[#006f46]">
                        {comparisonData.stagePrevLabel}
                      </th>
                      <th className="py-3 px-4 sm:px-6 w-3/8 bg-[#00764B]">
                        {comparisonData.stageCurrLabel}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {CRITERIA_METADATA.map((crit, idx) => {
                      const prevText =
                        portalEdit.prevCriterionOverrides?.[crit.key] ?? comparisonData.prevCriterion[crit.key];
                      const currText =
                        portalEdit.criterionOverrides?.[crit.key] ?? comparisonData.currCriterion[crit.key];
                      const prevFieldId = `prev_crit_${crit.key}`;
                      const fieldId = `crit_${crit.key}`;
                      return (
                        <tr
                          key={crit.key}
                          className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/70 hover:bg-slate-100/60'}
                        >
                          <td className="py-4 px-4 sm:px-6 font-bold text-slate-900 border-r border-slate-200 align-top">
                            <div>{crit.vi}</div>
                            <div className="text-[11px] font-normal text-slate-500 mt-0.5 font-serif italic">
                              {crit.en}
                            </div>
                          </td>
                          <td className="py-4 px-4 sm:px-6 text-slate-700 leading-relaxed border-r border-slate-200 align-top bg-slate-50/30">
                            {isAdmin && adminEditMode ? (
                              <div className="space-y-1.5">
                                <textarea
                                  rows={3}
                                  value={prevText}
                                  onChange={(e) =>
                                    applyPortalEditPatch({
                                      prevCriterionOverrides: { [crit.key]: e.target.value },
                                    })
                                  }
                                  className="w-full rounded-lg border border-amber-300 bg-white p-2 text-xs text-slate-900 leading-relaxed focus:border-emerald-500 focus:outline-none"
                                />
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    disabled={Boolean(fineTuningFields[prevFieldId])}
                                    onClick={() =>
                                      handleGeminiFineTuneField(
                                        prevFieldId,
                                        `${comparisonData.stagePrevLabel} - ${isEn ? crit.en : crit.vi}`,
                                        prevText,
                                        (refined) =>
                                          applyPortalEditPatch({
                                            prevCriterionOverrides: { [crit.key]: refined },
                                          })
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer disabled:opacity-50"
                                  >
                                    <Sparkles className={`w-3 h-3 ${fineTuningFields[prevFieldId] ? 'animate-spin' : ''}`} />
                                    <span>{fineTuningFields[prevFieldId] ? 'Đang fine-tune...' : '✨ Gemini Fine-tune'}</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              prevText
                            )}
                          </td>
                          <td className="py-4 px-4 sm:px-6 text-slate-900 leading-relaxed align-top font-medium bg-emerald-50/20">
                            {isAdmin && adminEditMode ? (
                              <div className="space-y-1.5">
                                <textarea
                                  rows={3}
                                  value={currText}
                                  onChange={(e) =>
                                    applyPortalEditPatch({
                                      criterionOverrides: { [crit.key]: e.target.value },
                                    })
                                  }
                                  className="w-full rounded-lg border border-amber-300 bg-white p-2 text-xs text-slate-900 leading-relaxed focus:border-emerald-500 focus:outline-none"
                                />
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    disabled={Boolean(fineTuningFields[fieldId])}
                                    onClick={() =>
                                      handleGeminiFineTuneField(
                                        fieldId,
                                        isEn ? crit.en : crit.vi,
                                        currText,
                                        (refined) =>
                                          applyPortalEditPatch({
                                            criterionOverrides: { [crit.key]: refined },
                                          })
                                      )
                                    }
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer disabled:opacity-50"
                                    title="Trợ lý Gemini sửa chính tả, grammar, văn phong cho riêng ô này"
                                  >
                                    <Sparkles className={`w-3 h-3 ${fineTuningFields[fieldId] ? 'animate-spin' : ''}`} />
                                    <span>{fineTuningFields[fieldId] ? 'Đang fine-tune...' : '✨ Gemini Fine-tune'}</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              currText
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 5. Tổng quan kết quả học tập (5 Speaking Skills Bar Chart & 4 Skills Midterm for CP2) */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-6 bg-[#00764B] rounded-full" />
                  <h2 className="font-display text-xl font-extrabold text-[#182D4D]">
                    {isEn ? 'Overall Learning Outcomes' : 'Tổng quan Kết quả Học tập'}
                  </h2>
                </div>

                {/* Legend */}
                <div className="flex items-center gap-4 text-xs font-bold">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#2E5E4E]" />
                    <span className="text-slate-600">{comparisonData.stagePrevLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-sm bg-[#00764B]" />
                    <span className="text-[#00764B]">{comparisonData.stageCurrLabel}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                {/* Left: 5-Skill Comparative Bar Chart */}
                <div
                  className={`${
                    effectiveCp === 'CP2' ? 'lg:col-span-7' : 'lg:col-span-12'
                  } space-y-5`}
                >
                  <div className="space-y-4">
                    {CRITERIA_METADATA.map((crit) => {
                      const rawPrev = portalEdit.prevScores?.[crit.key] ?? comparisonData.prevScores[crit.key];
                      const rawCurr = portalEdit.currScores?.[crit.key] ?? comparisonData.currScores[crit.key];
                      const pScore = Math.max(0, Math.min(5, Number(rawPrev) || 0));
                      const cScore = Math.max(0, Math.min(5, Number(rawCurr) || 0));
                      const pWidth = `${Math.min(100, (pScore / 5) * 100)}%`;
                      const cWidth = `${Math.min(100, (cScore / 5) * 100)}%`;

                      return (
                        <div key={crit.key} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
                            <span>{crit.en}</span>
                            {isAdmin && adminEditMode ? (
                              <span className="inline-flex items-center gap-1.5 font-mono-num">
                                <input
                                  type="number"
                                  min={0}
                                  max={5}
                                  step={0.1}
                                  value={pScore}
                                  onChange={(e) => {
                                    const v = Math.max(0, Math.min(5, parseFloat(e.target.value) || 0));
                                    applyPortalEditPatch({ prevScores: { [crit.key]: Number(v.toFixed(1)) } });
                                  }}
                                  className="w-14 rounded-md border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-center text-xs font-bold text-[#2E5E4E] focus:border-emerald-500 focus:bg-white focus:outline-none"
                                  title={`Điểm ${comparisonData.stagePrevLabel} (0 - 5.0)`}
                                />
                                <span className="text-slate-400">→</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={5}
                                  step={0.1}
                                  value={cScore}
                                  onChange={(e) => {
                                    const v = Math.max(0, Math.min(5, parseFloat(e.target.value) || 0));
                                    applyPortalEditPatch({ currScores: { [crit.key]: Number(v.toFixed(1)) } });
                                  }}
                                  className="w-14 rounded-md border border-amber-400 bg-amber-50/40 px-1.5 py-0.5 text-center text-xs font-extrabold text-[#00764B] focus:border-emerald-500 focus:bg-white focus:outline-none"
                                  title={`Điểm ${comparisonData.stageCurrLabel} (0 - 5.0)`}
                                />
                                <span className="text-slate-400">/ 5.0</span>
                              </span>
                            ) : (
                              <span className="text-slate-500 font-mono-num">
                                {pScore.toFixed(1)} →{' '}
                                <strong className="text-[#00764B]">{cScore.toFixed(1)}</strong> / 5.0
                              </span>
                            )}
                          </div>

                          <div className="space-y-1">
                            {/* Prev Stage Bar */}
                            <div className="h-3 bg-slate-100 rounded-sm overflow-hidden flex">
                              <div
                                className="bg-[#2E5E4E] h-full rounded-sm transition-all duration-300"
                                style={{ width: pWidth }}
                              />
                            </div>
                            {/* Curr Stage Bar */}
                            <div className="h-3 bg-slate-100 rounded-sm overflow-hidden flex">
                              <div
                                className="bg-[#00764B] h-full rounded-sm transition-all duration-300"
                                style={{ width: cWidth }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* 0-5 Scale Legend below Bar Chart */}
                  <div className="pt-2 border-t border-slate-100">
                    <div className="flex justify-between text-[10px] sm:text-[11px] font-bold text-slate-600 font-mono-num">
                      <span>0</span>
                      <span>1</span>
                      <span>2</span>
                      <span>3</span>
                      <span>4</span>
                      <span>5</span>
                    </div>
                    <div className="flex justify-between text-[9px] sm:text-[10px] text-slate-400 mt-0.5">
                      <span className="text-left">Chưa đủ cơ sở</span>
                      <span className="text-center">Rất hạn chế</span>
                      <span className="text-center">Tiệm cận yêu cầu</span>
                      <span className="text-center font-bold text-slate-600">Đạt yêu cầu</span>
                      <span className="text-center">Tốt</span>
                      <span className="text-right text-[#00764B] font-bold">Xuất sắc</span>
                    </div>
                    <p className="text-[10px] text-slate-500 italic mt-2">
                      Ghi chú: Tiêu chí đánh giá khả năng dùng từ &amp; ngữ pháp, phát âm, tương tác hội
                      thoại, trả lời đúng yêu cầu và sắp xếp ý khi nói.
                    </p>
                  </div>
                </div>

                {/* Right: ĐẶC BIỆT Ở CP2 - BẢNG ĐIỂM 4 KỸ NĂNG (Đọc, Nghe, Viết, Nói) */}
                {effectiveCp === 'CP2' && (
                  <div className="lg:col-span-5 bg-gradient-to-br from-emerald-50/50 via-teal-50/40 to-sky-50/40 rounded-2xl border border-emerald-200/80 p-5 shadow-xs space-y-4">
                    <div className="flex items-center justify-between border-b border-emerald-200/60 pb-3">
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wide bg-[#00764B] text-white">
                            Mid-term Checkpoint
                          </span>
                          {midtermSkills.examLabel && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-extrabold bg-indigo-50 text-indigo-800 border border-indigo-200">
                              {midtermSkills.examLabel}
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-base font-extrabold text-[#182D4D] mt-1">
                          {isEn ? '4-Skill Assessment Results' : 'Kết quả Đánh giá 4 Kỹ năng'}
                        </h3>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-bold text-slate-500 uppercase">CEFR Mid</div>
                        <div className="font-black text-sm text-[#00764B]">
                          {midtermSkills.cefrLevel || 'CEFR B1'}
                        </div>
                      </div>
                    </div>

                    {/* 4 Skill Cards Grid mirroring Image 4 */}
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="bg-[#00764B] text-white rounded-t-lg py-2 font-bold text-xs">
                        Đọc
                      </div>
                      <div className="bg-[#00764B] text-white rounded-t-lg py-2 font-bold text-xs">
                        Nghe
                      </div>
                      <div className="bg-[#00764B] text-white rounded-t-lg py-2 font-bold text-xs">
                        Viết
                      </div>
                      <div className="bg-[#00764B] text-white rounded-t-lg py-2 font-bold text-xs">
                        Nói
                      </div>

                      {/* Scores (Admin sửa trực tiếp -> Tổng, Cambridge Scale & CEFR tự nhảy chuẩn FCE/PET/KET) */}
                      {(
                        [
                          { key: 'reading', val: midtermSkills.readingScore, max: midtermSkills.readingMax },
                          { key: 'listening', val: midtermSkills.listeningScore, max: midtermSkills.listeningMax },
                          { key: 'writing', val: midtermSkills.writingScore, max: midtermSkills.writingMax },
                          { key: 'speaking', val: midtermSkills.speakingScore, max: midtermSkills.speakingMax },
                        ] as const
                      ).map((sk) => (
                        <div
                          key={sk.key}
                          className="bg-white border border-slate-200 rounded-b-lg py-2.5 px-1 font-mono-num font-extrabold text-sm text-slate-900 shadow-2xs flex items-center justify-center gap-0.5"
                        >
                          {isAdmin && adminEditMode ? (
                            <input
                              type="number"
                              min={0}
                              max={sk.max}
                              value={sk.val}
                              onChange={(e) => {
                                const n = Math.max(0, Math.min(sk.max, parseInt(e.target.value, 10) || 0));
                                applyPortalEditPatch({ midtermScores: { [sk.key]: n } });
                              }}
                              className="w-11 rounded border border-amber-400 bg-amber-50/40 px-1 py-0.5 text-center text-xs font-extrabold text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                            />
                          ) : (
                            <span>{sk.val}</span>
                          )}
                          <span className="text-[11px] text-slate-400 font-normal">/ {sk.max}</span>
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 text-xs text-slate-600 space-y-1.5 bg-white/70 rounded-xl p-3 border border-emerald-100 font-medium">
                      <div className="flex items-center justify-between">
                        <span>{isEn ? 'Total 4-Skill Score:' : 'Tổng điểm 4 kỹ năng:'}</span>
                        <span className="font-extrabold font-mono text-slate-900">
                          {midtermSkills.totalScore} / {midtermSkills.totalMax}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Cambridge Scale Score:</span>
                        <span className="font-extrabold font-mono text-[#00764B]">
                          {midtermSkills.cambridgeScale} pts
                        </span>
                      </div>
                      {(() => {
                        const track = midtermSkills.track || 'B1';
                        const passMin = track === 'B2' ? 160 : track === 'A2' ? 120 : 140;
                        const exceedMin = track === 'B2' ? 180 : track === 'A2' ? 140 : 160;
                        const sc = midtermSkills.cambridgeScale || 0;
                        if (sc >= exceedMin) {
                          return (
                            <div className="pt-1.5 border-t border-emerald-100 text-[11px] font-bold text-emerald-800">
                              🌟 {isEn ? `Exceeds Study Level ${track} target (≥ ${exceedMin} pts)` : `Vượt chuẩn Study Level ${track} (≥ ${exceedMin} pts)`}
                            </div>
                          );
                        }
                        if (sc >= passMin) {
                          return (
                            <div className="pt-1.5 border-t border-emerald-100 text-[11px] font-bold text-emerald-700">
                              ✅ {isEn ? `Meets Study Level ${track} standard (≥ ${passMin} pts)` : `Đạt chuẩn Study Level ${track} (≥ ${passMin} pts)`}
                            </div>
                          );
                        }
                        const gap = Math.max(1, passMin - sc);
                        return (
                          <div className="pt-1.5 border-t border-amber-200/70 text-[11px] font-bold text-amber-800">
                            📈 {isEn
                              ? `Approaching Study Level ${track} (need +${gap} pts to reach ${passMin} pts)`
                              : `Đang tiệm cận Study Level ${track} (cần thêm +${gap} pts để đạt mốc ${passMin} pts)`}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 6. Lộ trình học tập trong giai đoạn tiếp theo (Action Plan) */}
            <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-4">
                <div className="w-2.5 h-6 bg-[#00764B] rounded-full" />
                <h2 className="font-display text-xl font-extrabold text-[#182D4D]">
                  {isEn ? 'Recommended Next-Phase Action Plan' : 'Lộ trình Học tập trong Giai đoạn Tiếp theo'}
                </h2>
              </div>

              {/* BẢN NHẬN XÉT TIẾNG VIỆT SÚC TÍCH, BOLD TRỌNG TÂM (CHUẨN AXCELA VIETNAM) */}
              <div className="space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed font-normal">
                {/* 1. Nhận xét chung / Thái độ học tập */}
                <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-100/80 space-y-2">
                  {isAdmin && adminEditMode ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-emerald-900">
                          {isEn ? 'General Attitude & Progress' : 'Nhận xét chung / Thái độ học tập'}
                        </span>
                        <button
                          type="button"
                          disabled={Boolean(fineTuningFields['action_attitude'])}
                          onClick={() => {
                            const val =
                              portalEdit.generalAttitude ??
                              aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.generalAttitude ??
                              `${honorific.title} ${student.fullName} đã có sự chuyển biến rất đáng khích lệ về thái độ học tập và tính chủ động.`;
                            handleGeminiFineTuneField(
                              'action_attitude',
                              isEn ? 'General Attitude' : 'Nhận xét chung',
                              val,
                              (refined) => applyPortalEditPatch({ generalAttitude: refined })
                            );
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className={`w-3 h-3 ${fineTuningFields['action_attitude'] ? 'animate-spin' : ''}`} />
                          <span>{fineTuningFields['action_attitude'] ? 'Đang fine-tune...' : '✨ Gemini Fine-tune'}</span>
                        </button>
                      </div>
                      <textarea
                        rows={3}
                        value={
                          portalEdit.generalAttitude ??
                          aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.generalAttitude ??
                          `${honorific.title} ${student.fullName} đã có sự chuyển biến rất đáng khích lệ về thái độ học tập và tính chủ động.`
                        }
                        onChange={(e) => applyPortalEditPatch({ generalAttitude: e.target.value })}
                        className="w-full rounded-lg border border-amber-300 bg-white p-2.5 text-xs text-slate-900 leading-relaxed focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <p>
                      {portalEdit.generalAttitude ||
                        aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.generalAttitude || (
                          <>
                            {honorific.title} <b>{student.fullName}</b> đã có sự chuyển biến rất đáng khích lệ về thái độ học tập và tính chủ động.
                            Nếu như ban đầu {honorific.lower} có phần dè dặt hoặc bỏ qua các câu hỏi chưa quen thuộc, thì nay {honorific.lower} đã thể hiện sự sẵn sàng đáng khen ngợi khi tham gia vào các nhiệm vụ nói, chủ động tương tác và sử dụng vốn từ vựng nền tảng một cách tự nhiên, thoải mái hơn.
                          </>
                        )}
                    </p>
                  )}
                </div>

                {/* 2. Điểm cần cải thiện */}
                <div className="space-y-2">
                  <div className="font-extrabold text-[#182D4D] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                      <span>{isEn ? 'Key Areas to Improve:' : 'Trọng tâm cần cải thiện (Điểm cần hoàn thiện):'}</span>
                    </div>
                    {isAdmin && adminEditMode && (
                      <button
                        type="button"
                        disabled={Boolean(fineTuningFields['action_improvements'])}
                        onClick={() => {
                          const val =
                            portalEdit.improvements ??
                            aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.improvements ??
                            cpRecord?.improvements ??
                            '';
                          handleGeminiFineTuneField(
                            'action_improvements',
                            isEn ? 'Areas to Improve' : 'Trọng tâm cần cải thiện',
                            val,
                            (refined) => applyPortalEditPatch({ improvements: refined })
                          );
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className={`w-3 h-3 ${fineTuningFields['action_improvements'] ? 'animate-spin' : ''}`} />
                        <span>{fineTuningFields['action_improvements'] ? 'Đang fine-tune...' : '✨ Gemini Fine-tune'}</span>
                      </button>
                    )}
                  </div>

                  {isAdmin && adminEditMode ? (
                    <textarea
                      rows={4}
                      value={
                        portalEdit.improvements ??
                        (milestoneSynthesis ? (isEn ? milestoneSynthesis.en.improvements : milestoneSynthesis.vi.improvements) : undefined) ??
                        aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.improvements ??
                        cpRecord?.improvements ??
                        ''
                      }
                      onChange={(e) => applyPortalEditPatch({ improvements: e.target.value })}
                      placeholder="Nhập điểm cần cải thiện (tự động lưu)..."
                      className="w-full rounded-xl border border-amber-300 bg-amber-50/30 p-3 text-xs text-slate-900 leading-relaxed focus:border-emerald-500 focus:bg-white focus:outline-none"
                    />
                  ) : (portalEdit.improvements ||
                    (milestoneSynthesis ? (isEn ? milestoneSynthesis.en.improvements : milestoneSynthesis.vi.improvements) : '') ||
                    aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.improvements) ? (
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                      {(
                        portalEdit.improvements ||
                        (milestoneSynthesis ? (isEn ? milestoneSynthesis.en.improvements : milestoneSynthesis.vi.improvements) : '') ||
                        aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.improvements ||
                        ''
                      )
                        .split('\n')
                        .map((line, idx) => (
                          <div key={idx} className="leading-relaxed">
                            <span dangerouslySetInnerHTML={{ __html: line.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>') }} />
                          </div>
                        ))}
                    </div>
                  ) : (
                    <ul className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5">
                      <li className="flex items-start gap-2">
                        <span className="text-amber-600 font-bold mt-0.5">•</span>
                        <div>
                          <b>Cấu trúc câu hoàn chỉnh:</b> Hạn chế trả lời bằng các từ đơn lẻ hoặc cụm từ rời rạc; chú ý hoàn thiện đầy đủ cấu trúc câu với động từ <i>"to be"</i> (VD: thay vì nói <i>"I think it suitable"</i>, cần nói trọn vẹn là <b>"I think it's suitable for the children"</b>).
                        </div>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-amber-600 font-bold mt-0.5">•</span>
                        <div>
                          <b>Độ liên kết &amp; Trôi chảy:</b> Bắt đầu ứng dụng các liên từ nối ý cơ bản (<b>"however"</b>, <b>"because"</b>, <b>"in addition"</b>) để câu nói liền mạch; giảm dần thói quen dừng lâu hoặc lạm dụng âm đệm ngập ngừng (<i>"um"</i>, <i>"à"</i>).
                        </div>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-amber-600 font-bold mt-0.5">•</span>
                        <div>
                          <b>Phát âm nền tảng:</b> Chú ý chuẩn hóa các <b>nguyên âm ngắn</b> và bật rõ <b>âm cuối quan trọng</b> (ending sounds: <i>/-s/, /-t/, /-d/, /-ed/</i>) để thông điệp truyền đạt rõ ràng, chính xác hơn.
                        </div>
                      </li>
                    </ul>
                  )}
                </div>

                {/* 3. Đề xuất cho bước tiếp theo */}
                <div className="space-y-2">
                  <div className="font-extrabold text-[#182D4D] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#00764B]" />
                      <span>
                        {isEn ? 'Recommended Next Steps' : 'Đề xuất cho bước tiếp theo'}{' '}
                        <span className="text-xs font-semibold text-emerald-700">
                          ({effectiveCp === 'CP1' ? 'Chặng 1 → Chặng 2' : effectiveCp === 'CP2' ? 'Chặng 2 Midterm → Chặng 3' : 'Chặng 3 Về đích CEFR'})
                        </span>:
                      </span>
                    </div>
                    {isAdmin && adminEditMode && (
                      <button
                        type="button"
                        disabled={Boolean(fineTuningFields['action_focus'])}
                        onClick={() => {
                          const val =
                            portalEdit.recommendedFocus ??
                            aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.recommendedFocus ??
                            cpRecord?.recommendedFocus ??
                            '';
                          handleGeminiFineTuneField(
                            'action_focus',
                            isEn ? 'Recommended Next Steps' : 'Đề xuất cho bước tiếp theo',
                            val,
                            (refined) => applyPortalEditPatch({ recommendedFocus: refined })
                          );
                        }}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer disabled:opacity-50"
                      >
                        <Sparkles className={`w-3 h-3 ${fineTuningFields['action_focus'] ? 'animate-spin' : ''}`} />
                        <span>{fineTuningFields['action_focus'] ? 'Đang fine-tune...' : '✨ Gemini Fine-tune'}</span>
                      </button>
                    )}
                  </div>

                  {isAdmin && adminEditMode ? (
                    <textarea
                      rows={4}
                      value={
                        portalEdit.recommendedFocus ??
                        aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.recommendedFocus ??
                        cpRecord?.recommendedFocus ??
                        ''
                      }
                      onChange={(e) => applyPortalEditPatch({ recommendedFocus: e.target.value })}
                      placeholder="Nhập đề xuất giai đoạn tiếp theo (tự động lưu)..."
                      className="w-full rounded-xl border border-amber-300 bg-emerald-50/30 p-3 text-xs text-slate-900 leading-relaxed focus:border-emerald-500 focus:bg-white focus:outline-none"
                    />
                  ) : (portalEdit.recommendedFocus || aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.recommendedFocus) ? (
                    <div className="bg-emerald-50/40 p-4 rounded-xl border border-emerald-200/80 space-y-2">
                      {(portalEdit.recommendedFocus || aiPolishedMap[`${student.studentId}_${effectiveCp}`]?.recommendedFocus || '')
                        .split('\n')
                        .map((line, idx) => (
                          <div key={idx} className="leading-relaxed">
                            <span dangerouslySetInnerHTML={{ __html: line.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>') }} />
                          </div>
                        ))}
                    </div>
                  ) : (
                    <ul className="bg-emerald-50/40 p-4 rounded-xl border border-emerald-200/80 space-y-2.5">
                      {effectiveCp === 'CP1' && (
                        <>
                          <li className="flex items-start gap-2">
                            <span className="text-emerald-700 font-bold mt-0.5">•</span>
                            <div>
                              <b>Áp dụng công thức trả lời 2 bước:</b> Luôn luyện tập phản xạ <b>"Câu trả lời trực tiếp + Lý do giải thích"</b> (VD: <i>Answer + "because..."</i>) để câu nói có độ gãy gọn và chiều sâu.
                            </div>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="text-emerald-700 font-bold mt-0.5">•</span>
                            <div>
                              <b>Tập dừng 1-2 giây định hình ý:</b> Trước khi nói, {honorific.lower} nên dành 1-2 giây sắp xếp cấu trúc trong đầu thay vì vội vã phát âm hoặc dùng từ đệm ngập ngừng, giúp tăng độ chuẩn xác và phong thái tự tin.
                            </div>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="text-emerald-700 font-bold mt-0.5">•</span>
                            <div>
                              <b>Chủ động đặt câu hỏi làm rõ:</b> Học thuộc các mẫu câu hỏi lại khi chưa nghe kịp (<i>"Could you repeat that?", "What does ... mean?"</i>) để giữ nhịp hội thoại chủ động cùng Giáo viên.
                            </div>
                          </li>
                        </>
                      )}

                      {effectiveCp === 'CP2' && (
                        <>
                          <li className="flex items-start gap-2">
                            <span className="text-emerald-700 font-bold mt-0.5">•</span>
                            <div>
                              <b>Mở rộng ý tưởng (Idea Elaboration):</b> Trong các buổi học 1-1, {honorific.lower} nên đặt mình vào tâm thế người chia sẻ chủ động; tập thói quen mở rộng câu trả lời bằng <b>1 ví dụ thực tế trong công việc hoặc đời sống</b>.
                            </div>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="text-emerald-700 font-bold mt-0.5">•</span>
                            <div>
                              <b>Tích lũy &amp; Ứng dụng từ vựng ngay:</b> Ghi chú <b>3-5 cụm từ hữu ích</b> sau mỗi buổi học và chủ động đưa vào câu nói trong các buổi Coaching 1-1 tiếp theo để biến thành vốn từ chủ động.
                            </div>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="text-emerald-700 font-bold mt-0.5">•</span>
                            <div>
                              <b>Cân đối tiến độ 4 kỹ năng:</b> Song song với phản xạ Nói trên lớp, {honorific.lower} tiếp tục duy trì luyện tập bài tập <b>Đọc, Nghe và Viết</b> theo format chuẩn KET/PET để chuẩn bị bứt phá ở nửa sau khóa học.
                            </div>
                          </li>
                        </>
                      )}

                      {effectiveCp === 'CP3' && (
                        <>
                          <li className="flex items-start gap-2">
                            <span className="text-emerald-700 font-bold mt-0.5">•</span>
                            <div>
                              <b>Diễn đạt đa dạng &amp; Phong thái chuyên nghiệp:</b> Vận dụng linh hoạt các cấu trúc câu ghép, câu phức và từ vựng chuyên ngành trong các bài thuyết trình, thảo luận phản biện.
                            </div>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="text-emerald-700 font-bold mt-0.5">•</span>
                            <div>
                              <b>Hoàn thiện chuẩn CEFR mục tiêu:</b> Tối ưu hóa độ trôi chảy tự nhiên, làm chủ ngữ điệu và phát âm chuẩn quốc tế để tự tin ứng dụng trong môi trường doanh nghiệp toàn cầu.
                            </div>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="text-emerald-700 font-bold mt-0.5">•</span>
                            <div>
                              <b>Duy trì thói quen tự học trọn đời:</b> Tiếp tục khai thác kho tài liệu và ứng dụng điện tử để duy trì đà phản xạ tiếng Anh sau khi kết thúc khóa học.
                            </div>
                          </li>
                        </>
                      )}
                    </ul>
                  )}
                </div>
              </div>

              {/* Interactive Survey Section for CP1, CP2 & CP3 */}
              {(effectiveCp === 'CP1' || effectiveCp === 'CP2' || effectiveCp === 'CP3') && (
                <div className="rounded-3xl border-2 border-emerald-300 bg-linear-to-br from-emerald-50/90 via-teal-50/40 to-white p-6 sm:p-8 shadow-sm relative overflow-hidden my-8">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-white shadow-xs border border-emerald-300 text-[#00764B] flex items-center justify-center shrink-0 text-3xl">
                        {effectiveCp === 'CP1' ? '📝' : effectiveCp === 'CP2' ? '⚡' : '🎓'}
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 bg-emerald-100/90 px-2.5 py-0.5 rounded-full border border-emerald-300">
                            {effectiveCp === 'CP1'
                              ? 'Khảo sát Check-in Chặng 1 (1 phút)'
                              : effectiveCp === 'CP2'
                              ? 'Khảo sát Đánh giá Giữa kỳ (CP2 Mid-term · 1 phút)'
                              : 'Đánh giá Chất lượng Khóa học Cuối kỳ'}
                          </span>
                          {currentSurvey ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-white px-2.5 py-0.5 rounded-full border border-emerald-300 shadow-2xs">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Đã hoàn thành ({currentSurvey.submittedAt.split(' ')[0]})</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                              <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                              <span>Chờ phản hồi khách quan</span>
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#182D4D]">
                          {effectiveCp === 'CP1'
                            ? `Đánh giá trải nghiệm của ${honorific.title} về Giáo viên & Huấn luyện viên Chặng 1`
                            : effectiveCp === 'CP2'
                            ? `Đánh giá tiến độ 4 kỹ năng & trải nghiệm giữa kỳ của ${honorific.title}`
                            : `Bản khảo sát Đánh giá Chất lượng Khóa học từ ${honorific.title} ${student.fullName}`}
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
                          {currentSurvey
                            ? `Axcela trân trọng cảm ơn ${honorific.lower} đã dành thời gian đánh giá. ${honorific.title} có thể mở lại bất cứ lúc nào để xem lại hoặc bổ sung phản hồi.`
                            : `Khảo sát được thực hiện bởi Bộ phận Quản lý Chất lượng (QA) Axcela nhằm đảm bảo ${honorific.lower} luôn nhận được trải nghiệm đào tạo tốt nhất và đạt chuẩn mục tiêu khóa học.`}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Quick Inline Emoji Selector */}
                  <div className="mt-5 pt-5 border-t border-emerald-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-2">
                      <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <span>Đánh giá nhanh trải nghiệm của {honorific.title}:</span>
                        <span className="text-[11px] text-emerald-600 font-medium">(Bấm chọn emoji để chấm điểm ngay)</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {[
                          { emoji: '😍 Rất hài lòng', short: '😍 Rất hài lòng', color: 'hover:bg-emerald-100 border-emerald-200 text-emerald-900' },
                          { emoji: '😊 Hài lòng', short: '😊 Hài lòng', color: 'hover:bg-teal-100 border-teal-200 text-teal-900' },
                          { emoji: '😐 Bình thường', short: '😐 Bình thường', color: 'hover:bg-amber-100 border-amber-200 text-amber-900' },
                          { emoji: '😩 Chưa hài lòng', short: '😩 Chưa hài lòng', color: 'hover:bg-rose-100 border-rose-200 text-rose-900' },
                        ].map((opt) => (
                          <button
                            key={opt.emoji}
                            type="button"
                            onClick={() => {
                              setSurveyInitialRating(opt.emoji as EmojiRating);
                              setIsSurveyModalOpen(true);
                              confetti({ particleCount: 25, spread: 60, origin: { y: 0.85 } });
                            }}
                            className={`px-3.5 py-2 text-xs font-bold rounded-xl border bg-white shadow-2xs hover:scale-105 transition-all cursor-pointer ${opt.color} ${
                              currentSurvey?.teacherRating === opt.emoji ? 'ring-2 ring-emerald-500 bg-emerald-50' : ''
                            }`}
                          >
                            {opt.short}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="shrink-0 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSurveyInitialRating(undefined);
                          setIsSurveyModalOpen(true);
                        }}
                        className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-xs sm:text-sm shadow-xs hover:shadow-md transition-all cursor-pointer ${
                          currentSurvey
                            ? 'bg-white hover:bg-slate-50 text-emerald-800 border-2 border-emerald-400'
                            : 'bg-[#00764B] hover:bg-[#005f3c] text-white'
                        }`}
                      >
                        <span>
                          {currentSurvey
                            ? 'Xem lại / Cập nhật góp ý'
                            : effectiveCp === 'CP1'
                            ? 'Làm khảo sát ngay (1 phút)'
                            : effectiveCp === 'CP2'
                            ? 'Làm đánh giá giữa kỳ (1 phút)'
                            : 'Làm đánh giá khóa học (2 phút)'}
                        </span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Footer mirroring Image 4 */}
              <div className="pt-6 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2 text-slate-500 font-semibold">
                  <AxcelaLogo variant="dark" height={26} />
                  <span>·</span>
                  <a
                    href="https://www.axcelavietnam.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-700 hover:underline font-bold"
                  >
                    www.axcelavietnam.com
                  </a>
                </div>

                <div className="flex items-center gap-2 text-slate-400 font-medium">
                  <span>Axcela Learning Journey Hub · Bản quyền đào tạo</span>
                </div>
              </div>
            </section>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Lark Base Entry Speaking Auto-Sync Modal */}
      {showLarkEntryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                  <h3 className="font-display text-lg font-extrabold text-[#182D4D]">
                    Tự động đồng bộ Lark Base Entry Speaking
                  </h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Đang đối chiếu tự động theo email học viên: <b>{student.email || 'Chưa có email'}</b>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLarkEntryModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-emerald-900">Bảng Lark Base đích:</span>
                  <a
                    href={LARK_BASE_ENTRY_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-700 hover:underline inline-flex items-center gap-1 font-bold text-xs"
                  >
                    <span>Mở Lark Base</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="text-[11px] text-emerald-800 space-y-0.5 font-mono">
                  <div>Base Token: <b>Tyucb0LedarzBFscqldjWsBvpmh</b></div>
                  <div>Table ID: <b>tblbvUN1S12VD4K0</b> · View: <b>vewWynsUYJ</b></div>
                </div>
                <p className="text-[11px] text-emerald-700 font-medium">
                  ✓ Hệ thống đã tự động đọc cột <b>Speaking</b> và ghép nối trực tiếp với email học viên để đối chiếu trong bảng so sánh Chặng 1, bạn không cần phải copy/paste thủ công nữa.
                </p>
              </div>

              {larkSyncMsg && (
                <div className="text-xs p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
                  <span>{larkSyncMsg}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">
                    Nhận xét Entry Speaking đang áp dụng:
                  </label>
                  <span className="text-[10px] text-slate-400 font-medium">Đọc từ Lark Base / Hệ thống</span>
                </div>
                <div className="text-xs p-3 rounded-lg border border-slate-200 bg-slate-50 text-slate-800 leading-relaxed font-sans max-h-36 overflow-y-auto">
                  {entryFeedbackText}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleTriggerLarkSync}
                disabled={isSyncingLark}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingLark ? 'animate-spin' : ''}`} />
                <span>{isSyncingLark ? 'Đang đồng bộ từ Lark...' : 'Đồng bộ lại từ Lark Base'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowLarkEntryModal(false)}
                className="px-4 py-2 text-xs font-bold text-white bg-[#00764B] hover:bg-[#005f3c] rounded-lg shadow-xs cursor-pointer"
              >
                Đã hiểu &amp; Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Interactive Survey Pop-up Widget (Góc dưới bên phải màn hình) */}
      {(effectiveCp === 'CP1' || effectiveCp === 'CP2' || effectiveCp === 'CP3') && (
        <>
          {!isFloatingSurveyDismissed ? (
            <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 max-w-[340px] sm:max-w-[380px] w-[calc(100vw-2rem)] animate-in slide-in-from-bottom-5 fade-in duration-300">
              <div className="bg-white/95 backdrop-blur-md rounded-2xl border-2 border-emerald-500 shadow-2xl p-4 text-[#182D4D] relative overflow-hidden">
                {/* Decorative bar */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-linear-to-r from-emerald-500 via-teal-400 to-[#182D4D]" />

                <div className="flex items-start justify-between gap-2 mb-2 pt-1">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2.5 w-2.5 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-600"></span>
                    </span>
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800">
                      {currentSurvey
                        ? (isEn ? '✓ Survey Completed' : '✓ Khảo sát đã hoàn thành')
                        : (isEn ? '✨ Quick Experience Survey (1 min)' : '✨ Khảo sát trải nghiệm (1 phút)')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsFloatingSurveyDismissed(true)}
                    className="text-slate-400 hover:text-slate-600 rounded-full p-1 transition-colors cursor-pointer text-xs"
                    title={isEn ? 'Minimize' : 'Thu nhỏ cửa sổ'}
                  >
                    ✕
                  </button>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed font-medium mb-3">
                  {currentSurvey
                    ? (isEn
                        ? `Thank you for submitting your feedback. You may review or update your response anytime.`
                        : `Cảm ơn ${honorific.title} đã gửi đánh giá. ${honorific.title} có thể xem lại hoặc bổ sung ý kiến bất cứ lúc nào.`)
                    : (isEn
                        ? `Hi ${honorific.callName}, take 1 minute to share your class experience so Axcela can best support you!`
                        : `${honorific.title} ${honorific.callName} ơi, dành 1 phút chia sẻ cảm nhận về lớp học để Axcela đồng hành tốt nhất nhé!`)}
                </p>

                {/* Quick emoji reactions */}
                <div className="grid grid-cols-4 gap-1.5 mb-3">
                  {[
                    { emoji: '😍 Rất hài lòng', icon: '😍', label: isEn ? 'Very Satisfied' : 'Rất hài lòng' },
                    { emoji: '😊 Hài lòng', icon: '😊', label: isEn ? 'Satisfied' : 'Hài lòng' },
                    { emoji: '😐 Bình thường', icon: '😐', label: isEn ? 'Neutral' : 'Bình thường' },
                    { emoji: '😩 Chưa hài lòng', icon: '😩', label: isEn ? 'Unsatisfied' : 'Chưa hài lòng' },
                  ].map((item) => (
                    <button
                      key={item.emoji}
                      type="button"
                      onClick={() => {
                        setSurveyInitialRating(item.emoji as EmojiRating);
                        setIsSurveyModalOpen(true);
                        confetti({ particleCount: 25, spread: 50, origin: { y: 0.9 } });
                      }}
                      className="flex flex-col items-center p-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 transition-all cursor-pointer group"
                      title={item.emoji}
                    >
                      <span className="text-xl group-hover:scale-125 transition-transform">{item.icon}</span>
                      <span className="text-[10px] text-slate-600 font-bold mt-0.5">{item.label}</span>
                    </button>
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <span className="text-[10px] text-slate-400 font-medium">{isEn ? 'Confidential · Axcela QA' : 'Bảo mật · Axcela QA'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSurveyInitialRating(undefined);
                      setIsSurveyModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-[#00764B] hover:bg-[#005f3c] shadow-xs cursor-pointer transition-colors"
                  >
                    <span>{currentSurvey ? (isEn ? 'View Response' : 'Xem lại phản hồi') : (isEn ? 'Open Full Form' : 'Mở biểu mẫu đầy đủ')}</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Minimized Floating Pill Button */
            <button
              type="button"
              onClick={() => setIsFloatingSurveyDismissed(false)}
              className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#00764B] hover:bg-[#005f3c] text-white shadow-xl hover:shadow-2xl border-2 border-white text-xs font-bold transition-all cursor-pointer hover:scale-105"
              title={isEn ? 'Open experience survey' : 'Mở khảo sát trải nghiệm'}
            >
              <span className="text-sm">📝</span>
              <span>{isEn ? 'Survey (1 min)' : 'Khảo sát (1 phút)'}</span>
              {currentSurvey && <span className="bg-emerald-300 text-emerald-950 text-[10px] px-1.5 py-0.2 rounded-full font-extrabold">✓</span>}
            </button>
          )}
        </>
      )}

      {/* Interactive Survey Modal (Check-in CP1, Midterm CP2 & Final CP3) */}
      <InteractiveSurveyModal
        student={student}
        checkpoint={effectiveCp as 'CP1' | 'CP2' | 'CP3'}
        initialRating={surveyInitialRating}
        isOpen={isSurveyModalOpen}
        onClose={() => {
          setIsSurveyModalOpen(false);
          setSurveyInitialRating(undefined);
        }}
        onSubmitted={() => {
          setSurveyRefreshKey((k) => k + 1);
        }}
      />
    </div>
  );
};

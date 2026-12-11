import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Award, ChevronDown, FileSpreadsheet, GraduationCap, MailCheck, RefreshCw, Settings, Shield, Users, X } from 'lucide-react';
import { INITIAL_DATASET } from './data/mockData';
import {
  CheckpointKey,
  CustomizedOutreach,
  HonorificOption,
  QCStatus,
  ReportRecord,
  SheetDataset,
  SkillScores,
  StudentRecord,
  ToastNotice,
  WorkspaceSection,
} from './types/lj';
import {
  batchApproveQcViaGas,
  buildCleanReportUrl,
  EmailOverridePayload,
  fetchLiveMasterSheet,
  getSavedGasUrl,
  getSavedMasterSheetId,
  getSavedPortalBaseUrl,
  markZaloViaGas,
  saveGasUrl,
  saveMasterSheetId,
  savePortalBaseUrl,
  sendEmailViaGas,
  submitEvaluationViaGas,
  updateQCAndFeedbackViaGas,
} from './services/gasApi';
import {
  customizeBatchOutreachWithGemini,
  customizeOutreachWithGemini,
} from './services/geminiApi';
import {
  buildEmailHtmlPreview,
  buildEmailPlainText,
  buildGmailComposeUrl,
  cleanStudentFullName,
  getDefaultOutreach,
  inferHonorific,
} from './utils/formatters';
import { generateInteractiveHtmlReport } from './utils/reportExporter';
import {
  initGmailAuth,
  signInGmail,
  sendHtmlEmailViaGmail,
} from './services/gmailAuth';
import type { User } from 'firebase/auth';
import { AxcelaLogo } from './components/AxcelaLogo';
import { OperationsWorkspace, RecipientConfig } from './components/OperationsWorkspace';
import { StudentPortal } from './components/StudentPortal';
import { AppsScriptSetupView } from './components/AppsScriptSetupView';
import { EmailPreviewModal } from './components/EmailPreviewModal';
import { AddEvaluationModal } from './components/AddEvaluationModal';
import { ZaloQuickHubModal } from './components/ZaloQuickHubModal';
import { NewSubmissionAlertModal } from './components/NewSubmissionAlertModal';
import { MasterTrackerView } from './components/MasterTrackerView';
import { WorkflowGuideView } from './components/WorkflowGuideView';
import { StaffDirectoryModal } from './components/StaffDirectoryModal';
import { StudentDirectoryModal } from './components/StudentDirectoryModal';
import { RawDataIngestionModal } from './components/RawDataIngestionModal';
import { fetchAndSyncActiveCourses } from './services/rawIngestion';
import { FlexiQuizReaderModal } from './components/FlexiQuizReaderModal';
import { SurveyManagementModal } from './components/SurveyManagementModal';
import { loadSurveyResponses } from './services/surveyService';
import {
  StudentDirectoryItem,
  loadStudentDirectory,
  saveStudentDirectory,
  enrichStudentsWithDirectory,
  enrichReportsWithDirectory,
} from './services/studentDirectory';
import { TestEmailModal } from './components/TestEmailModal';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { TeamManagementModal } from './components/TeamManagementModal';
import { PinVerifyModal } from './components/PinVerifyModal';
import {
  DEFAULT_COORDINATORS,
  getActiveCoordinator,
  setActiveCoordinator,
  fetchSharedReportStatuses,
  upsertReportStatus,
  subscribeToReportStatuses,
  logAuditEvent,
  TeamMember,
  INITIAL_TEAM_MEMBERS,
  fetchTeamMembers,
  getActiveMemberId,
  setActiveMemberId,
  subscribeToTeamMembers,
} from './services/supabaseClient';
import {
  StaffAssignment,
  loadStaffDirectory,
  saveStaffDirectory,
  findStaffForStudent,
} from './services/staffDirectory';
import { sendLarkNotification } from './services/larkNotifier';

function parseUrlPortalTarget(): { studentId: string; checkpoint: CheckpointKey } | null {
  if (typeof window === 'undefined') return null;

  // Support clean branded path: /axcela-report/C-2600619-CP3 or /report/C-2600619-CP3
  const pathMatch = window.location.pathname.match(/^\/(?:axcela-report|report)\/([^/]+)$/i);
  if (pathMatch && pathMatch[1]) {
    const slug = decodeURIComponent(pathMatch[1]).trim();
    const lastDash = slug.lastIndexOf('-');
    const lastUnder = slug.lastIndexOf('_');
    const splitAt = lastUnder !== -1 ? lastUnder : lastDash;
    if (splitAt > 0) {
      const sid = slug.slice(0, splitAt);
      const rawCp = slug.slice(splitAt + 1).toUpperCase();
      const checkpoint: CheckpointKey =
        rawCp === 'CP2' || rawCp === 'CP3' ? rawCp : 'CP1';
      return { studentId: sid, checkpoint };
    }
    return { studentId: slug, checkpoint: 'CP1' };
  }

  // Backwards-compatible query param ?id=C-2600619_CP3
  const params = new URLSearchParams(window.location.search);
  const rawId = params.get('id')?.trim();
  if (!rawId) return null;
  const [sid, rawCp] = rawId.split('_');
  const cpUpper = (rawCp || 'CP1').toUpperCase();
  const checkpoint: CheckpointKey =
    cpUpper === 'CP2' || cpUpper === 'CP3' ? cpUpper : 'CP1';
  return { studentId: sid || 'C-2600619', checkpoint };
}

function getFormatTimestamp(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}`;
}

function playSubtleChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.06, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.26);
    });
  } catch {
    // Ignore audio context restrictions
  }
}

export function App() {
  const standaloneTarget = useMemo(() => parseUrlPortalTarget(), []);
  const isStandalonePortal = Boolean(standaloneTarget);

  const [studentDirectory, setStudentDirectory] = useState<StudentDirectoryItem[]>(() => loadStudentDirectory());
  const studentDirectoryRef = useRef(studentDirectory);
  studentDirectoryRef.current = studentDirectory;

  const [dataset, setDataset] = useState<SheetDataset>(() => {
    const dir = loadStudentDirectory();
    return {
      ...INITIAL_DATASET,
      students: enrichStudentsWithDirectory(INITIAL_DATASET.students, dir),
      reports: enrichReportsWithDirectory(INITIAL_DATASET.reports, dir),
    };
  });
  const [gasUrl, setGasUrl] = useState<string>(() => getSavedGasUrl());
  const [masterSheetId, setMasterSheetId] = useState<string>(() => getSavedMasterSheetId());
  const [portalBaseUrl, setPortalBaseUrl] = useState<string>(() => getSavedPortalBaseUrl());
  const [activeSection, setActiveSection] = useState<WorkspaceSection>('workspace');
  const [selectedReportId, setSelectedReportId] = useState<string>(
    INITIAL_DATASET.reports[0]?.reportId || ''
  );
  const [previewStudentId, setPreviewStudentId] = useState<string>(
    standaloneTarget?.studentId || INITIAL_DATASET.students[0]?.studentId || 'C-2600619'
  );
  const [previewCheckpoint, setPreviewCheckpoint] = useState<CheckpointKey>(
    standaloneTarget?.checkpoint || 'CP3'
  );

  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [isAiBusy, setIsAiBusy] = useState<boolean>(false);
  const [autoWatchEnabled, setAutoWatchEnabled] = useState<boolean>(true);
  const [autoAiOnNew, setAutoAiOnNew] = useState<boolean>(true);
  const [autoPilotNew, setAutoPilotNew] = useState<boolean>(false);

  const [emailPreviewReportId, setEmailPreviewReportId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isZaloHubOpen, setIsZaloHubOpen] = useState<boolean>(false);
  const [isStaffModalOpen, setIsStaffModalOpen] = useState<boolean>(false);
  const [isStudentDirectoryModalOpen, setIsStudentDirectoryModalOpen] = useState<boolean>(false);
  const [isRawDataModalOpen, setIsRawDataModalOpen] = useState<boolean>(false);
  const [isFlexiQuizModalOpen, setIsFlexiQuizModalOpen] = useState<boolean>(false);
  const [isSurveyManagementModalOpen, setIsSurveyManagementModalOpen] = useState<boolean>(false);
  const [isTestEmailModalOpen, setIsTestEmailModalOpen] = useState<boolean>(false);
  const [staffDirectory, setStaffDirectory] = useState<StaffAssignment[]>(() => loadStaffDirectory());
  const [newAlertReports, setNewAlertReports] = useState<ReportRecord[]>([]);
  const [outreachMap, setOutreachMap] = useState<Record<string, CustomizedOutreach>>({});
  const [honorificMap, setHonorificMap] = useState<Record<string, HonorificOption>>({});
  const [recipientMap, setRecipientMap] = useState<Record<string, RecipientConfig>>({});
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(INITIAL_TEAM_MEMBERS);
  const [currentMemberId, setCurrentMemberId] = useState<string>(() => getActiveMemberId());
  const [isTeamModalOpen, setIsTeamModalOpen] = useState(false);
  const [pendingSwitchMember, setPendingSwitchMember] = useState<TeamMember | null>(null);
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isCoordinatorDropdownOpen, setIsCoordinatorDropdownOpen] = useState(false);

  const currentMember = useMemo(() => {
    return (
      teamMembers.find((m) => m.id === currentMemberId) ||
      teamMembers[0] ||
      INITIAL_TEAM_MEMBERS[0]
    );
  }, [teamMembers, currentMemberId]);

  const activeCoordinator = `${currentMember.name} (${currentMember.email})`;

  const reloadTeamMembers = useCallback(() => {
    fetchTeamMembers().then((list) => {
      if (list && list.length > 0) {
        setTeamMembers(list);
      }
    });
  }, []);

  useEffect(() => {
    if (!isStandalonePortal) {
      try {
        localStorage.setItem('axcela_is_admin_browser', '1');
      } catch {}
    }
    // Tự động đồng bộ tab `active` từ Google Sheet nguồn chuẩn khóa học (Cột K, L, M, N) khi mở app
    fetchAndSyncActiveCourses().catch(() => {});
  }, [isStandalonePortal]);

  useEffect(() => {
    reloadTeamMembers();
    const unsub = subscribeToTeamMembers(() => {
      reloadTeamMembers();
    });
    return () => unsub();
  }, [reloadTeamMembers]);

  // Gmail Authentication State
  const [gmailUser, setGmailUser] = useState<User | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(null);
  const [isSigningInGmail, setIsSigningInGmail] = useState<boolean>(false);

  useEffect(() => {
    const unsub = initGmailAuth(
      (user, token) => {
        setGmailUser(user);
        setGmailToken(token);
        try {
          const em = (user?.email || '').trim().toLowerCase();
          if (
            em === 'axcela.english@gmail.com' ||
            em === 'axcelavietnam2022@gmail.com' ||
            em.endsWith('@axcelavietnam.com')
          ) {
            localStorage.setItem('axcela_admin_email', em);
          } else {
            localStorage.removeItem('axcela_admin_email');
          }
        } catch {}
      },
      () => {
        setGmailUser(null);
        setGmailToken(null);
        try {
          localStorage.removeItem('axcela_admin_email');
        } catch {}
      }
    );
    return () => unsub();
  }, []);

  const handleSignInGoogle = async () => {
    setIsSigningInGmail(true);
    try {
      const res = await signInGmail();
      setGmailUser(res.user);
      setGmailToken(res.accessToken);
      pushToast('success', `Đã kết nối Gmail: ${res.user.email}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Đăng nhập Gmail thất bại.';
      if (msg.includes('unauthorized-domain')) {
        pushToast(
          'warning',
          'Tên miền hiện tại chưa cấu hình Firebase Auth. Vui lòng bấm "Mở Gmail Web (1-Click)" để gửi ngay không cần đăng nhập!'
        );
      } else {
        pushToast('error', msg);
      }
    } finally {
      setIsSigningInGmail(false);
    }
  };

  const seenSubmissionKeysRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('axcela_seen_submission_keys');
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length > 0) {
          seenSubmissionKeysRef.current = new Set<string>(arr);
        }
      }
    } catch {}
  }, []);
  const autoPilotHandlerRef = useRef<((ids: string[], customData?: SheetDataset) => Promise<void>) | null>(null);

  const pushToast = useCallback((tone: ToastNotice['tone'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4800);
  }, []);

  // Supabase Multi-user Realtime Sync
  useEffect(() => {
    // 1. Fetch initial shared report statuses from Supabase
    fetchSharedReportStatuses().then((sharedMap) => {
      if (Object.keys(sharedMap).length > 0) {
        setDataset((prev) => ({
          ...prev,
          reports: prev.reports.map((r) => {
            const shared = sharedMap[r.reportId];
            if (!shared) return r;
            return {
              ...r,
              qcStatus: shared.qc_status || r.qcStatus,
              emailStatus: shared.send_status || r.emailStatus,
              qcNote: shared.qc_note || (shared as any).custom_qc_note || r.qcNote,
              qcBy: shared.qc_by || r.qcBy,
              qcAt: shared.qc_at || r.qcAt,
            };
          }),
        }));
      }
    });

    // 2. Subscribe to Realtime PostgreSQL changes from Supabase
    const unsubRealtime = subscribeToReportStatuses((updated) => {
      setDataset((prev) => ({
        ...prev,
        reports: prev.reports.map((r) => {
          if (r.reportId === updated.report_id) {
            return {
              ...r,
              qcStatus: updated.qc_status || r.qcStatus,
              emailStatus: updated.send_status || r.emailStatus,
              qcNote: updated.qc_note || (updated as any).custom_qc_note || r.qcNote,
              qcBy: updated.qc_by || r.qcBy,
              qcAt: updated.qc_at || r.qcAt,
            };
          }
          return r;
        }),
      }));
      pushToast(
        'info',
        `⚡ [Realtime] ${updated.updated_by || 'Một điều phối viên'} vừa cập nhật ${updated.student_name || updated.report_id} (${updated.qc_status})`
      );
    });

    return () => {
      unsubRealtime();
    };
  }, [pushToast]);

  const mergeLocalStatesFromDataset = useCallback((liveData: SheetDataset) => {
    const dir = studentDirectoryRef.current || loadStudentDirectory();
    const enriched: SheetDataset = {
      ...liveData,
      students: enrichStudentsWithDirectory(liveData.students, dir),
      reports: enrichReportsWithDirectory(liveData.reports, dir),
    };
    setDataset(enriched);
    setHonorificMap((prev) => {
      const next = { ...prev };
      enriched.reports.forEach((rep) => {
        if (!next[rep.reportId]) {
          next[rep.reportId] = inferHonorific(rep.fullName, rep.gender);
        }
      });
      return next;
    });
    setRecipientMap((prev) => {
      const next = { ...prev };
      enriched.reports.forEach((rep) => {
        const existing = next[rep.reportId];
        next[rep.reportId] = {
          toEmail: existing?.toEmail || rep.email || '',
          teacherEmail: existing?.teacherEmail || rep.teacherEmail || '',
          coachEmail: existing?.coachEmail || rep.coachEmail || '',
        };
      });
      return next;
    });
  }, []);

  const resolveHonorificForReport = useCallback(
    (rep: ReportRecord): HonorificOption => {
      const cleanName = cleanStudentFullName(rep.fullName);
      const auto = inferHonorific(cleanName, rep.gender);
      const explicit = honorificMap[rep.reportId] || rep.honorific;
      if (explicit === 'Chị' && auto === 'Anh') {
        return 'Anh';
      }
      return explicit || auto;
    },
    [honorificMap]
  );

  const handleCustomizeBatch = useCallback(
    async (reportIds: string[], customDataset?: SheetDataset) => {
      const activeData = customDataset || dataset;
      const items = reportIds
        .map((repId) => {
          const rep = activeData.reports.find((r) => r.reportId === repId);
          const st = rep ? activeData.students.find((s) => s.studentId === rep.studentId) : undefined;
          if (!rep || !st) return null;
          return {
            reportId: repId,
            student: st,
            checkpoint: rep.checkpoint,
            honorific: honorificMap[repId] || rep.honorific || inferHonorific(st.fullName, st.gender),
            reportUrl: buildCleanReportUrl(portalBaseUrl, repId),
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      if (items.length === 0) return;
      setIsAiBusy(true);
      try {
        const results = await customizeBatchOutreachWithGemini(items);
        setOutreachMap((prev) => ({ ...prev, ...results }));
        pushToast(
          'success',
          `Gemini đã cá nhân hóa Email & Zalo cho ${Object.keys(results).length} học viên.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không kết nối được Gemini API.';
        pushToast('error', msg);
      } finally {
        setIsAiBusy(false);
      }
    },
    [dataset, honorificMap, portalBaseUrl, pushToast]
  );

  const syncMasterSheetNow = useCallback(
    async (silent = false) => {
      if (!silent) setIsBusy(true);
      try {
        saveMasterSheetId(masterSheetId);
        const liveData = await fetchLiveMasterSheet(masterSheetId, true);
        if (liveData.students.length === 0) {
          if (!silent) pushToast('info', 'Đã kết nối Master Sheet nhưng chưa có dòng dữ liệu.');
          return;
        }

        const currentKeys = new Set(
          liveData.reports
            .map((r) => r.submissionKey || r.reportId)
            .filter(Boolean)
        );

        // Detect brand new submissions from Teacher's Feedback after initial sync
        let newlyArrivedReports: ReportRecord[] = [];
        if (seenSubmissionKeysRef.current !== null) {
          newlyArrivedReports = liveData.reports.filter((r) => {
            const k = r.submissionKey || r.reportId;
            return (
              k &&
              !seenSubmissionKeysRef.current!.has(k) &&
              (r.feedbackSource === 'New Teacher Form' ||
                r.feedbackSource === 'Teacher Form' ||
                r.qcStatus === 'Ready for QC')
            );
          });
        }
        if (!seenSubmissionKeysRef.current) {
          seenSubmissionKeysRef.current = new Set(currentKeys);
        } else {
          currentKeys.forEach((k) => seenSubmissionKeysRef.current!.add(k));
        }
        try {
          localStorage.setItem('axcela_seen_submission_keys', JSON.stringify(Array.from(seenSubmissionKeysRef.current).slice(-2500)));
        } catch {}

        mergeLocalStatesFromDataset(liveData);
        if (liveData.reports[0] && (!selectedReportId || selectedReportId.startsWith('C-2600619'))) {
          setSelectedReportId(liveData.reports[0].reportId);
        }

        if (newlyArrivedReports.length > 0) {
          const names = newlyArrivedReports
            .slice(0, 3)
            .map((r) => `${r.fullName} (${r.checkpoint})`)
            .join(', ');
          setSelectedReportId(newlyArrivedReports[0].reportId);
          setNewAlertReports((prev) => {
            const seen = new Set(prev.map((x) => x.reportId));
            const merged = [...prev];
            newlyArrivedReports.forEach((item) => {
              if (!seen.has(item.reportId)) merged.push(item);
            });
            return merged;
          });
          playSubtleChime();
          sendLarkNotification(newlyArrivedReports).catch(() => {});
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(`Axcela: ${newlyArrivedReports.length} đánh giá mới`, {
                body: `Teacher's Feedback: ${names}`,
              });
            } catch {
              // ignore browser notification error
            }
          }
          pushToast(
            'success',
            `Đã nhận ${newlyArrivedReports.length} đánh giá mới từ Teacher's Feedback: ${names}`
          );
          const newIds = newlyArrivedReports.map((r) => r.reportId);
          if (autoPilotNew && autoPilotHandlerRef.current) {
            await autoPilotHandlerRef.current(newIds, liveData);
          } else if (autoAiOnNew) {
            await handleCustomizeBatch(newIds, liveData);
          }
        } else if (!silent) {
          pushToast(
            'success',
            `Đã đồng bộ ${liveData.students.length} học viên (${liveData.reports.length} báo cáo, ${liveData.meta?.matchedCount || 0} khớp Teacher's Feedback).`
          );
        }
      } catch (err) {
        if (!silent) {
          const msg = err instanceof Error ? err.message : 'Không đọc được Master Sheet.';
          pushToast('warning', `Lỗi đọc Master Sheet: ${msg}`);
        }
      } finally {
        if (!silent) setIsBusy(false);
      }
    },
    [masterSheetId, autoAiOnNew, autoPilotNew, handleCustomizeBatch, mergeLocalStatesFromDataset, pushToast, selectedReportId]
  );

  // Initial load from live Master Sheet + Teacher's Feedback
  useEffect(() => {
    syncMasterSheetNow(true);
  }, []);

  // Poll Teacher's Feedback every 20s when Auto-watch is active
  useEffect(() => {
    if (isStandalonePortal || !autoWatchEnabled) return;
    const timer = setInterval(() => {
      syncMasterSheetNow(true);
    }, 20000);
    return () => clearInterval(timer);
  }, [isStandalonePortal, autoWatchEnabled, syncMasterSheetNow]);

  const handleSavePortalDomain = () => {
    savePortalBaseUrl(portalBaseUrl);
    pushToast('success', 'Đã lưu domain Báo cáo Axcela.');
  };

  const handleImportMasterStudents = (imported: StudentRecord[]) => {
    setDataset((prev) => {
      const byId = new Map<string, StudentRecord>();
      prev.students.forEach((st) => byId.set(st.studentId.toUpperCase(), st));

      imported.forEach((imp) => {
        const key = imp.studentId.toUpperCase();
        const existing = byId.get(key);
        if (existing) {
          byId.set(key, {
            ...existing,
            fullName: imp.fullName || existing.fullName,
            email: imp.email || existing.email,
            level: imp.level || existing.level,
            program: imp.program || existing.program,
            startDate: imp.startDate || existing.startDate,
            currentWeek: imp.currentWeek || existing.currentWeek,
            totalWeek: imp.totalWeek || existing.totalWeek,
            fAttended: imp.fAttended || existing.fAttended,
            fRemain: imp.fRemain,
            fTotal: imp.fTotal || existing.fTotal,
            cAttended: imp.cAttended || existing.cAttended,
            cRemain: imp.cRemain,
            cTotal: imp.cTotal || existing.cTotal,
            appCompleted: imp.appCompleted || existing.appCompleted,
            appTarget: imp.appTarget || existing.appTarget,
            nextAction: imp.nextAction || existing.nextAction,
            masterSource: 'Imported CSV',
          });
        } else {
          byId.set(key, imp);
        }
      });

      return {
        ...prev,
        students: Array.from(byId.values()),
      };
    });
  };

  const handleSyncFromRawData = useCallback((syncedDataset: SheetDataset) => {
    mergeLocalStatesFromDataset(syncedDataset);
    try {
      localStorage.setItem('axcela_offline_dataset_v1', JSON.stringify(syncedDataset));
    } catch {}
    pushToast('success', `⚡ Đã đồng bộ thành công ${syncedDataset.students.length} học viên & ${syncedDataset.reports.length} báo cáo vào hệ thống Hub!`);
  }, [mergeLocalStatesFromDataset, pushToast]);

  const handleUpdateStudentDirectory = (newDir: StudentDirectoryItem[]) => {
    setStudentDirectory(newDir);
    saveStudentDirectory(newDir);
    setDataset((prev) => ({
      ...prev,
      students: enrichStudentsWithDirectory(prev.students, newDir),
      reports: enrichReportsWithDirectory(prev.reports, newDir),
    }));
    fetch('/api/student-directory', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newDir),
    }).catch(() => {});
  };

  const handleSaveQC = async (params: {
    reportId: string;
    studentId: string;
    checkpoint: CheckpointKey;
    strengths: string;
    improvements: string;
    qcStatus: QCStatus;
    scores: SkillScores;
    qcNote?: string;
  }) => {
    setIsBusy(true);
    setDataset((prev) => ({
      ...prev,
      students: prev.students.map((st) => {
        if (st.studentId !== params.studentId) return st;
        const existingCp = st.checkpoints[params.checkpoint];
        return {
          ...st,
          checkpoints: {
            ...st.checkpoints,
            [params.checkpoint]: {
              timestamp: existingCp?.timestamp || getFormatTimestamp(),
              teacher: existingCp?.teacher || 'Teacher',
              teacherEmail: existingCp?.teacherEmail,
              cp: params.checkpoint,
              recording: existingCp?.recording || '',
              fluency: params.scores.fluency,
              coherence: params.scores.coherence,
              vocabulary: params.scores.vocabulary,
              grammar: params.scores.grammar,
              pronunciation: params.scores.pronunciation,
              strengths: params.strengths,
              improvements: params.improvements,
              cambridgeSummary: existingCp?.cambridgeSummary,
            },
          },
        };
      }),
      reports: prev.reports.map((rep) =>
        rep.reportId === params.reportId
          ? {
              ...rep,
              qcStatus: params.qcStatus,
              qcNote: params.qcNote !== undefined ? params.qcNote : rep.qcNote,
              qcBy: currentMember.name,
              qcAt: new Date().toISOString(),
            }
          : rep
      ),
    }));

    const res = await updateQCAndFeedbackViaGas(gasUrl, params);
    if (res.synced) {
      pushToast('success', `Saved QC (${params.qcStatus}) & synced Google Sheet.`);
    } else {
      pushToast(
        params.qcStatus === 'Need Revision' ? 'warning' : 'success',
        params.qcStatus === 'Need Revision'
          ? `Đã đánh dấu Cần sửa kèm phản hồi cho team.`
          : `Đã lưu QC (${params.qcStatus}) trong workspace.`
      );
    }

    // Sync to Supabase in background
    upsertReportStatus({
      report_id: params.reportId,
      student_id: params.studentId,
      checkpoint: params.checkpoint,
      qc_status: params.qcStatus,
      send_status: 'Not Sent',
      qc_by: currentMember.name,
      qc_at: new Date().toISOString(),
      qc_note: params.qcNote,
      custom_strengths: params.strengths,
      custom_improvements: params.improvements,
    });
    logAuditEvent(
      'QC_UPDATE',
      { qcStatus: params.qcStatus, qcNote: params.qcNote },
      params.reportId,
      params.studentId
    );

    setIsBusy(false);
  };

  const buildEmailOverridesMap = useCallback(
    (
      reportIds: string[],
      customDataset?: SheetDataset,
      customOutreach?: Record<string, CustomizedOutreach>
    ) => {
      const activeData = customDataset || dataset;
      const activeOutreach = customOutreach || outreachMap;
      const out: Record<string, EmailOverridePayload> = {};
      reportIds.forEach((repId) => {
        const ov = activeOutreach[repId];
        const rep = activeData.reports.find((r) => r.reportId === repId);
        const st = rep ? activeData.students.find((s) => s.studentId === rep.studentId) : undefined;
        const recip = recipientMap[repId];
        const staff = findStaffForStudent(
          staffDirectory,
          st?.studentId || rep?.studentId || '',
          st?.fullName || rep?.fullName
        );
        const ccList = [
          recip?.teacherEmail || rep?.teacherEmail || st?.teacherEmail || staff.primaryTeacher?.email || '',
          recip?.coachEmail || rep?.coachEmail || st?.coachEmail || staff.primaryCoach?.email || '',
          st?.picEmail || '',
        ]
          .map((e) => e.trim())
          .filter((e, idx, arr) => Boolean(e) && e.includes('@') && arr.indexOf(e) === idx);
        const toEmail = recip?.toEmail ?? rep?.email ?? st?.email ?? '';
        const cleanUrl = buildCleanReportUrl(portalBaseUrl, repId);

        if (ov) {
          out[repId] = {
            subject: ov.emailSubject,
            intro: ov.emailGreetingIntro,
            closing: ov.emailClosingNote,
            toEmail,
            ccEmails: ccList,
            reportUrl: cleanUrl,
          };
          return;
        }

        if (rep && st) {
          const fallback = getDefaultOutreach(
            st,
            rep.checkpoint,
            cleanUrl,
            resolveHonorificForReport(rep),
            true,
            rep
          );
          out[repId] = {
            subject: fallback.emailSubject,
            intro: fallback.emailGreetingIntro,
            closing: fallback.emailClosingNote,
            toEmail,
            ccEmails: ccList,
            reportUrl: cleanUrl,
          };
        }
      });
      return out;
    },
    [dataset, outreachMap, recipientMap, staffDirectory, portalBaseUrl, resolveHonorificForReport]
  );

  const handleChangeHonorific = (reportId: string, honorific: HonorificOption) => {
    setHonorificMap((prev) => ({ ...prev, [reportId]: honorific }));
  };

  const handleChangeRecipient = (reportId: string, patch: Partial<RecipientConfig>) => {
    setRecipientMap((prev) => {
      const rep = dataset.reports.find((r) => r.reportId === reportId);
      const current = prev[reportId] || {
        toEmail: rep?.email || '',
        teacherEmail: rep?.teacherEmail || '',
        coachEmail: rep?.coachEmail || '',
      };
      return {
        ...prev,
        [reportId]: { ...current, ...patch },
      };
    });
  };

  const handleUpdateOutreachDraft = (
    reportId: string,
    patch: Partial<CustomizedOutreach>
  ) => {
    setOutreachMap((prev) => {
      const rep = dataset.reports.find((r) => r.reportId === reportId);
      const st = rep ? dataset.students.find((s) => s.studentId === rep.studentId) : undefined;
      const base =
        prev[reportId] ||
        (rep && st
          ? getDefaultOutreach(
              st,
              rep.checkpoint,
              buildCleanReportUrl(portalBaseUrl, reportId),
              resolveHonorificForReport(rep),
              true,
              rep
            )
          : {
              honorific: 'Chị' as HonorificOption,
              emailSubject: '',
              emailGreetingIntro: '',
              emailClosingNote: '',
              zaloMessage: '',
              isAiCustomized: false,
              updatedAt: '',
            });
      return {
        ...prev,
        [reportId]: {
          ...base,
          ...patch,
          updatedAt: new Date().toISOString(),
        },
      };
    });
  };

  const handleCustomizeSingle = async (reportId: string) => {
    const rep = dataset.reports.find((r) => r.reportId === reportId);
    const st = rep ? dataset.students.find((s) => s.studentId === rep.studentId) : undefined;
    if (!rep || !st) return;

    setIsAiBusy(true);
    try {
      const result = await customizeOutreachWithGemini({
        student: st,
        checkpoint: rep.checkpoint,
        honorific: resolveHonorificForReport(rep),
        reportUrl: buildCleanReportUrl(portalBaseUrl, reportId),
      });
      setOutreachMap((prev) => ({ ...prev, [reportId]: result }));
      pushToast('success', `Gemini đã viết lại Email & Zalo tự nhiên cho ${st.fullName}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không kết nối được Gemini API.';
      pushToast('error', msg);
    } finally {
      setIsAiBusy(false);
    }
  };

  const handleSendEmail = async (
    reportId: string,
    viaGmail = false,
    overrideTo?: string,
    overrideCc?: string[],
    channelLabel?: string
  ) => {
    setIsBusy(true);
    const rep = dataset.reports.find((r) => r.reportId === reportId);
    const st = rep ? dataset.students.find((s) => s.studentId === rep.studentId) : undefined;
    const cleanUrl = buildCleanReportUrl(portalBaseUrl, reportId);
    const overrides = buildEmailOverridesMap([reportId]);

    const targetTo = (overrideTo || overrides[reportId]?.toEmail || rep?.email || st?.email || '').trim();
    const targetCc = overrideCc || overrides[reportId]?.ccEmails || [];

    if (!targetTo) {
      pushToast('error', 'Vui lòng nhập Email học viên trước khi gửi.');
      setIsBusy(false);
      return;
    }

    const stamp = `SENT (${channelLabel || (viaGmail ? 'Gmail API' : 'Apps Script')}: ${getFormatTimestamp()})`;

    if (viaGmail && gmailToken && rep && st) {
      try {
        const { subject, htmlBody } = buildEmailHtmlPreview(
          st,
          rep,
          cleanUrl,
          outreachMap[reportId],
          resolveHonorificForReport(rep)
        );
        const reportHtml = generateInteractiveHtmlReport(st, rep.checkpoint, cleanUrl);

        await sendHtmlEmailViaGmail({
          accessToken: gmailToken,
          fromEmail: gmailUser?.email || undefined,
          toEmail: targetTo,
          ccEmails: targetCc,
          subject,
          htmlBody,
          attachmentFilename: `${st.studentId}_${rep.checkpoint}_Axcela_Report.html`,
          attachmentHtml: reportHtml,
        });

        pushToast('success', `Đã gửi Email thành công tới ${targetTo} từ tài khoản ${gmailUser?.email || 'Gmail'}!`);
      } catch (err) {
        pushToast('error', `Gửi qua Gmail thất bại: ${err instanceof Error ? err.message : String(err)}`);
        setIsBusy(false);
        return;
      }
    } else {
      const res = await sendEmailViaGas(gasUrl, {
        reportId,
        customFrontendUrl: portalBaseUrl,
        batch: false,
        customOverrides: {
          ...overrides,
          [reportId]: {
            ...overrides[reportId],
            toEmail: targetTo,
            ccEmails: targetCc,
          },
        },
      });

      if (res.synced) {
        pushToast('success', `Đã gửi Email ${reportId} (CC ${targetCc.length} người) qua Apps Script.`);
      } else {
        pushToast('success', `Đã ghi nhận gửi email cho ${rep?.fullName || reportId} (${channelLabel || 'Đã gửi'}).`);
      }
    }

    setDataset((prev) => ({
      ...prev,
      reports: prev.reports.map((r) =>
        r.reportId === reportId
          ? {
              ...r,
              qcStatus: 'Approved',
              emailStatus: stamp,
              email: targetTo,
            }
          : r
      ),
    }));

    setEmailPreviewReportId(null);

    // Sync to Supabase in background
    upsertReportStatus({
      report_id: reportId,
      student_id: rep?.studentId || '',
      student_name: rep?.fullName || '',
      checkpoint: rep?.checkpoint || 'CP2',
      qc_status: 'Approved',
      send_status: stamp,
      email_sent_by: activeCoordinator,
      email_sent_at: new Date().toISOString(),
      email_sent_channel: channelLabel || (viaGmail ? 'Gmail API' : 'Gmail Web Compose'),
      custom_recipient_to: targetTo,
      custom_recipient_cc: targetCc.join(', '),
    });
    logAuditEvent('EMAIL_SENT', { to: targetTo, channel: channelLabel }, reportId, rep?.studentId);

    setIsBusy(false);
  };

  const handleOpenGmailCompose = (reportId: string) => {
    const rep = dataset.reports.find((r) => r.reportId === reportId);
    const st = rep ? dataset.students.find((s) => s.studentId === rep.studentId) : undefined;
    if (!rep || !st) return;

    const recip = recipientMap[reportId];
    const staff = findStaffForStudent(staffDirectory, st.studentId, st.fullName);
    const targetTo = (recip?.toEmail || rep.email || st.email || '').trim();
    const targetCc = [
      recip?.teacherEmail || rep.teacherEmail || st.teacherEmail || staff.primaryTeacher?.email || '',
      recip?.coachEmail || rep.coachEmail || st.coachEmail || staff.primaryCoach?.email || '',
      st.picEmail || '',
    ]
      .map((e) => e.trim())
      .filter((e, idx, arr) => Boolean(e) && e.includes('@') && arr.indexOf(e) === idx);

    if (!targetTo) {
      setEmailPreviewReportId(reportId);
      pushToast('info', 'Vui lòng nhập Email học viên vào ô To trước khi gửi.');
      return;
    }

    const cleanUrl = buildCleanReportUrl(portalBaseUrl, reportId);
    const plain = buildEmailPlainText(
      st,
      rep,
      cleanUrl,
      outreachMap[reportId],
      resolveHonorificForReport(rep)
    );

    const composeUrl = buildGmailComposeUrl({
      to: targetTo,
      cc: targetCc,
      subject: plain.subject,
      body: plain.body,
    });

    window.open(composeUrl, '_blank');
    handleSendEmail(reportId, false, targetTo, targetCc, 'Gmail Web Compose');
  };

  const handleBatchApproveQC = async (reportIds: string[]) => {
    if (reportIds.length === 0) return;
    setIsBusy(true);
    const idSet = new Set(reportIds);
    const items = dataset.reports
      .filter((r) => idSet.has(r.reportId))
      .map((r) => ({
        reportId: r.reportId,
        studentId: r.studentId,
        checkpoint: r.checkpoint,
        qcStatus: 'Approved' as QCStatus,
      }));

    setDataset((prev) => ({
      ...prev,
      reports: prev.reports.map((r) =>
        idSet.has(r.reportId) ? { ...r, qcStatus: 'Approved' } : r
      ),
    }));

    await batchApproveQcViaGas(gasUrl, items);

    // Sync all approved items to Supabase
    items.forEach((item) => {
      upsertReportStatus({
        report_id: item.reportId,
        student_id: item.studentId,
        checkpoint: item.checkpoint,
        qc_status: 'Approved',
        qc_by: activeCoordinator,
        qc_at: new Date().toISOString(),
      });
    });
    logAuditEvent('BATCH_QC_APPROVED', { count: items.length });

    pushToast('success', `Đã duyệt nhanh ${items.length} báo cáo.`);
    setIsBusy(false);
  };

  const handleSendSelectedEmails = async (reportIds: string[]) => {
    const idSet = new Set(reportIds);
    const eligible = dataset.reports.filter(
      (r) => idSet.has(r.reportId) && r.qcStatus === 'Approved'
    );
    if (eligible.length === 0) return;

    setIsBusy(true);
    const stamp = `SENT (${getFormatTimestamp()})`;
    const targetIds = eligible.map((r) => r.reportId);
    const res = await sendEmailViaGas(gasUrl, {
      reportIds: targetIds,
      customFrontendUrl: portalBaseUrl,
      customOverrides: buildEmailOverridesMap(targetIds),
    });

    const sentSet = new Set(targetIds);
    setDataset((prev) => ({
      ...prev,
      reports: prev.reports.map((r) =>
        sentSet.has(r.reportId) ? { ...r, emailStatus: stamp } : r
      ),
    }));

    pushToast(
      res.synced ? 'success' : 'info',
      res.synced
        ? `Đã gửi ${res.sentCount || eligible.length} email (kèm CC Teacher/Coach) qua Apps Script.`
        : `Đã đánh dấu gửi ${eligible.length} email đã chọn.`
    );
    setIsBusy(false);
  };

  const handleBatchSendEmails = async () => {
    const eligible = dataset.reports.filter(
      (r) => r.qcStatus === 'Approved' && !r.emailStatus.startsWith('SENT')
    );
    if (eligible.length === 0) return;

    setIsBusy(true);
    const stamp = `SENT (${getFormatTimestamp()})`;
    const targetIds = eligible.map((r) => r.reportId);
    const res = await sendEmailViaGas(gasUrl, {
      customFrontendUrl: portalBaseUrl,
      batch: true,
      customOverrides: buildEmailOverridesMap(targetIds),
    });

    setDataset((prev) => ({
      ...prev,
      reports: prev.reports.map((r) =>
        r.qcStatus === 'Approved' && !r.emailStatus.startsWith('SENT')
          ? { ...r, emailStatus: stamp }
          : r
      ),
    }));
    pushToast(
      res.synced ? 'success' : 'info',
      res.synced
        ? `Batch gửi thành công ${res.sentCount || eligible.length} email (kèm CC Teacher/Coach).`
        : `Đã đánh dấu gửi ${eligible.length} email đã duyệt.`
    );
    setIsBusy(false);
  };

  // 1-Click Auto Pipeline: Approve QC -> Gemini Customize (nếu chưa có) -> Gửi Email (kèm CC)
  const handleAutoProcessPipeline = useCallback(
    async (reportIds: string[], customDataset?: SheetDataset) => {
      const activeData = customDataset || dataset;
      const idSet = new Set(reportIds);
      const targets = activeData.reports.filter((r) => idSet.has(r.reportId));
      if (targets.length === 0) return;

      setIsBusy(true);
      let approvedCount = 0;
      let geminiCount = 0;
      let mergedOutreach = { ...outreachMap };

      try {
        // 1. Approve any report not yet Approved
        const needApprove = targets.filter((r) => r.qcStatus !== 'Approved');
        if (needApprove.length > 0) {
          approvedCount = needApprove.length;
          const approveIds = new Set(needApprove.map((r) => r.reportId));
          setDataset((prev) => ({
            ...prev,
            reports: prev.reports.map((r) =>
              approveIds.has(r.reportId) ? { ...r, qcStatus: 'Approved' } : r
            ),
          }));
          await batchApproveQcViaGas(
            gasUrl,
            needApprove.map((r) => ({
              reportId: r.reportId,
              studentId: r.studentId,
              checkpoint: r.checkpoint,
              qcStatus: 'Approved' as QCStatus,
            }))
          );
        }

        // 2. Gemini Customize any item missing AI draft
        const needAi = targets.filter((r) => !mergedOutreach[r.reportId]?.isAiCustomized);
        if (needAi.length > 0) {
          const aiItems = needAi
            .map((rep) => {
              const st = activeData.students.find((s) => s.studentId === rep.studentId);
              if (!st) return null;
              return {
                reportId: rep.reportId,
                student: st,
                checkpoint: rep.checkpoint,
                honorific:
                  honorificMap[rep.reportId] ||
                  rep.honorific ||
                  inferHonorific(st.fullName, st.gender),
                reportUrl: buildCleanReportUrl(portalBaseUrl, rep.reportId),
              };
            })
            .filter((x): x is NonNullable<typeof x> => Boolean(x));

          if (aiItems.length > 0) {
            setIsAiBusy(true);
            try {
              const aiRes = await customizeBatchOutreachWithGemini(aiItems);
              mergedOutreach = { ...mergedOutreach, ...aiRes };
              geminiCount = Object.keys(aiRes).length;
              setOutreachMap((prev) => ({ ...prev, ...aiRes }));
            } catch {
              // Fallback safely to soft default template if Gemini temporarily unavailable
            } finally {
              setIsAiBusy(false);
            }
          }
        }

        // 3. Send Email for all items having a valid student email
        const sendableIds = targets
          .filter((r) => {
            const to = recipientMap[r.reportId]?.toEmail ?? r.email;
            return Boolean(to && to.includes('@'));
          })
          .map((r) => r.reportId);

        let sentCount = 0;
        if (sendableIds.length > 0) {
          const stamp = `SENT (${getFormatTimestamp()})`;
          const overrides = buildEmailOverridesMap(sendableIds, activeData, mergedOutreach);
          await sendEmailViaGas(gasUrl, {
            reportIds: sendableIds,
            customFrontendUrl: portalBaseUrl,
            customOverrides: overrides,
          });
          const sentSet = new Set(sendableIds);
          setDataset((prev) => ({
            ...prev,
            reports: prev.reports.map((r) =>
              sentSet.has(r.reportId) ? { ...r, qcStatus: 'Approved', emailStatus: stamp } : r
            ),
          }));
          sentCount = sendableIds.length;
        }

        pushToast(
          'success',
          `Auto-Pipeline xong: Duyệt ${approvedCount} · Gemini ${geminiCount} · Gửi Email ${sentCount} học viên.`
        );
      } finally {
        setIsBusy(false);
      }
    },
    [dataset, outreachMap, honorificMap, portalBaseUrl, recipientMap, gasUrl, buildEmailOverridesMap, pushToast]
  );

  useEffect(() => {
    autoPilotHandlerRef.current = handleAutoProcessPipeline;
  }, [handleAutoProcessPipeline]);

  const handleMarkZalo = async (reportId: string, copiedText: string) => {
    try {
      await navigator.clipboard.writeText(copiedText);
    } catch {
      // ignore
    }

    setIsBusy(true);
    const fallbackStamp = `Đã nhắc Zalo (${getFormatTimestamp()})`;
    const res = await markZaloViaGas(gasUrl, reportId);

    setDataset((prev) => ({
      ...prev,
      reports: prev.reports.map((r) =>
        r.reportId === reportId
          ? { ...r, zaloStatus: res.status || fallbackStamp, zaloMsg: copiedText }
          : r
      ),
    }));

    // Sync to Supabase
    const targetRep = dataset.reports.find((r) => r.reportId === reportId);
    upsertReportStatus({
      report_id: reportId,
      student_id: targetRep?.studentId || '',
      checkpoint: targetRep?.checkpoint || 'CP2',
      qc_status: targetRep?.qcStatus || 'Approved',
      send_status: res.status || fallbackStamp,
      zalo_sent_by: activeCoordinator,
      zalo_sent_at: new Date().toISOString(),
    });
    logAuditEvent('ZALO_SENT', { reportId }, reportId, targetRep?.studentId);

    pushToast('success', 'Đã copy tin nhắn Zalo & cập nhật trạng thái.');
    setIsBusy(false);
  };

  const handleCopyPortalLink = async (reportId: string) => {
    const url = buildCleanReportUrl(portalBaseUrl, reportId);
    try {
      await navigator.clipboard.writeText(url);
      pushToast('success', `Đã copy link báo cáo: ${url}`);
    } catch {
      pushToast('info', `Link báo cáo: ${url}`);
    }
  };

  const handleSubmitEvaluation = async (payload: {
    studentId: string;
    checkpoint: CheckpointKey;
    honorific: HonorificOption;
    teacher: string;
    teacherEmail: string;
    coachEmail: string;
    scores: SkillScores;
    strengths: string;
    improvements: string;
    recording: string;
  }) => {
    setIsBusy(true);
    const reportId = `${payload.studentId}_${payload.checkpoint}`;
    const targetStudent = dataset.students.find((s) => s.studentId === payload.studentId);

    if (targetStudent) {
      setHonorificMap((prev) => ({ ...prev, [reportId]: payload.honorific }));
      setRecipientMap((prev) => ({
        ...prev,
        [reportId]: {
          toEmail: targetStudent.email,
          teacherEmail: payload.teacherEmail,
          coachEmail: payload.coachEmail,
        },
      }));
      setDataset((prev) => {
        const updatedStudents = prev.students.map((st) => {
          if (st.studentId !== payload.studentId) return st;
          return {
            ...st,
            teacherEmail: payload.teacherEmail || st.teacherEmail,
            coachEmail: payload.coachEmail || st.coachEmail,
            checkpoints: {
              ...st.checkpoints,
              [payload.checkpoint]: {
                timestamp: getFormatTimestamp(),
                teacher: payload.teacher,
                teacherEmail: payload.teacherEmail,
                cp: payload.checkpoint,
                ...payload.scores,
                strengths: payload.strengths,
                improvements: payload.improvements,
                recording: payload.recording,
              },
            },
          };
        });

        const existsReport = prev.reports.some((r) => r.reportId === reportId);
        const updatedReports = existsReport
          ? prev.reports.map((r) =>
              r.reportId === reportId
                ? {
                    ...r,
                    honorific: payload.honorific,
                    teacherEmail: payload.teacherEmail,
                    coachEmail: payload.coachEmail,
                    qcStatus: 'Ready for QC' as QCStatus,
                  }
                : r
            )
          : [
              {
                reportId,
                studentId: targetStudent.studentId,
                fullName: targetStudent.fullName,
                email: targetStudent.email,
                honorific: payload.honorific,
                teacherEmail: payload.teacherEmail,
                coachEmail: payload.coachEmail,
                level: targetStudent.level,
                program: targetStudent.program,
                checkpoint: payload.checkpoint,
                qcStatus: 'Ready for QC' as QCStatus,
                folderLink: targetStudent.folderUrl,
                driveHtmlLink: '',
                webLink: `/axcela-report/${targetStudent.studentId}-${payload.checkpoint}`,
                zaloMsg: '',
                emailStatus: 'Not Sent',
                zaloStatus: 'Pending',
                feedbackSource: 'Manual Form',
              },
              ...prev.reports,
            ];

        return { students: updatedStudents, reports: updatedReports };
      });
      setSelectedReportId(reportId);
    }

    await submitEvaluationViaGas(gasUrl, {
      studentId: payload.studentId,
      checkpoint: payload.checkpoint,
      teacher: payload.teacher,
      teacherEmail: payload.teacherEmail,
      coachEmail: payload.coachEmail,
      fluency: payload.scores.fluency,
      coherence: payload.scores.coherence,
      vocabulary: payload.scores.vocabulary,
      grammar: payload.scores.grammar,
      pronunciation: payload.scores.pronunciation,
      strengths: payload.strengths,
      improvements: payload.improvements,
      recording: payload.recording,
    });

    pushToast('success', `Đã thêm đánh giá ${reportId} vào hàng chờ Ready for QC.`);
    setIsAddModalOpen(false);
    setIsBusy(false);
  };

  // Mode 1: Standalone Student Portal (/axcela-report/... or ?id=...)
  if (isStandalonePortal && standaloneTarget) {
    const matchedStudent = dataset.students.find(
      (s) => s.studentId.toUpperCase() === standaloneTarget.studentId.toUpperCase()
    );

    if (!matchedStudent) {
      return (
        <div className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 mx-auto flex items-center justify-center font-bold text-xl">
              !
            </div>
            <h2 className="font-display text-lg font-bold text-white">
              Không tìm thấy hồ sơ báo cáo
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Mã học viên <code className="font-mono-num text-sky-400 font-bold">{standaloneTarget.studentId}</code> hiện chưa có dữ liệu báo cáo trên hệ thống Axcela. Vui lòng kiểm tra lại liên kết hoặc liên hệ Academic Team để được hỗ trợ.
            </p>
          </div>
        </div>
      );
    }

    return (
      <StudentPortal
        student={matchedStudent}
        initialCheckpoint={standaloneTarget.checkpoint}
        isStandalone={true}
      />
    );
  }

  // Resolve objects for modals and preview
  const previewStudent =
    dataset.students.find((s) => s.studentId === previewStudentId) || dataset.students[0];
  const emailPreviewReport = emailPreviewReportId
    ? dataset.reports.find((r) => r.reportId === emailPreviewReportId)
    : undefined;
  const emailPreviewStudent = emailPreviewReport
    ? dataset.students.find((s) => s.studentId === emailPreviewReport.studentId)
    : undefined;

  const emailPreviewRecip = emailPreviewReport ? recipientMap[emailPreviewReport.reportId] : undefined;
  const emailPreviewStaff =
    emailPreviewReport && emailPreviewStudent
      ? findStaffForStudent(
          staffDirectory,
          emailPreviewStudent.studentId,
          emailPreviewStudent.fullName
        )
      : null;
  const emailPreviewCc = emailPreviewReport
    ? [
        emailPreviewRecip?.teacherEmail ??
          emailPreviewReport.teacherEmail ??
          emailPreviewStudent?.teacherEmail ??
          emailPreviewStaff?.primaryTeacher?.email ??
          '',
        emailPreviewRecip?.coachEmail ??
          emailPreviewReport.coachEmail ??
          emailPreviewStudent?.coachEmail ??
          emailPreviewStaff?.primaryCoach?.email ??
          '',
        emailPreviewStudent?.picEmail ?? '',
      ]
        .map((e) => e.trim())
        .filter((e, idx, arr) => Boolean(e) && e.includes('@') && arr.indexOf(e) === idx)
    : [];

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      {/* Top Bar: Strict 3-zone contract */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 shrink-0">
            <AxcelaLogo variant="dark" height={28} />
            <span className="hidden sm:inline text-xs font-semibold text-slate-400 border-l border-slate-200 pl-2.5">
              Learning Journey
            </span>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2" aria-label="Primary Navigation">
            {(
              [
                { id: 'workspace', label: 'Workspace' },
                { id: 'master', label: 'Master & CP Due' },
                { id: 'guide', label: 'Hướng dẫn quy trình' },
                { id: 'setup', label: 'Setup' },
              ] as const
            ).map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {/* Supabase Multi-User Realtime Coordinator Profile & Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsCoordinatorDropdownOpen((prev) => !prev)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-xs shadow-xs transition-colors cursor-pointer"
                title="Bấm để chuyển đổi danh tính điều phối hoặc mở Quản lý phân quyền"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="Supabase Realtime Cloud Sync Đang Hoạt Động" />
                <span className="text-emerald-950 font-bold hidden sm:inline">
                  {currentMember.role === 'admin' ? '🛡️' : '👤'} {currentMember.name}
                </span>
                <span className="text-emerald-950 font-bold sm:hidden">
                  {currentMember.name.split(' ')[0]}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-emerald-700" />
              </button>

              {isCoordinatorDropdownOpen && (
                <div
                  className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white shadow-xl py-2 z-50 animate-in fade-in zoom-in-95"
                  onMouseLeave={() => setIsCoordinatorDropdownOpen(false)}
                >
                  <div className="px-3.5 py-1.5 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Chọn danh tính điều phối
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                      Realtime
                    </span>
                  </div>

                  <div className="py-1 max-h-60 overflow-y-auto">
                    {teamMembers.map((m) => {
                      const isSelected = m.id === currentMemberId;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setIsCoordinatorDropdownOpen(false);
                            if (m.id === currentMemberId) return;
                            // Require PIN verification
                            setPendingSwitchMember(m);
                            setIsPinModalOpen(true);
                          }}
                          className={`w-full text-left px-3.5 py-2 text-xs flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer ${
                            isSelected ? 'bg-sky-50/60 font-bold text-[#182D4D]' : 'text-slate-700 font-medium'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span>{m.role === 'admin' ? '🛡️' : '👤'}</span>
                            <div>
                              <div className="leading-tight">{m.name}</div>
                              <div className="text-[10px] text-slate-400 font-mono leading-tight">{m.email}</div>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              m.role === 'admin'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {m.role === 'admin' ? 'Admin' : 'Điều phối'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-slate-100 pt-1.5 px-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsCoordinatorDropdownOpen(false);
                        if (currentMember.role !== 'admin') {
                          pushToast('warning', 'Chỉ tài khoản Admin chính (Thảo Võ) mới có quyền mở quản lý phân quyền.');
                          return;
                        }
                        setIsTeamModalOpen(true);
                      }}
                      className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5 text-slate-500" />
                      <span>Quản lý thành viên &amp; Phân quyền</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {gmailToken ? (
              <div
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs sm:text-sm font-bold text-emerald-800 whitespace-nowrap shadow-xs"
                title={`Đã liên kết Google Gmail: ${gmailUser?.email || 'axcela.english@gmail.com'}`}
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="hidden lg:inline">{gmailUser?.email || 'axcela.english@gmail.com'}</span>
                <span className="lg:hidden">Gmail OK</span>
              </div>
            ) : (
              <GoogleSignInButton
                onClick={handleSignInGoogle}
                disabled={isSigningInGmail || isBusy}
                label={isSigningInGmail ? 'Đang kết nối...' : 'Kết nối Gmail'}
              />
            )}

            <button
              type="button"
              onClick={() => setIsTestEmailModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 text-xs sm:text-sm font-bold text-emerald-800 whitespace-nowrap transition-colors cursor-pointer shrink-0 shadow-xs"
              title="Kiểm tra & thử nghiệm gửi email từ axcela.english@gmail.com"
            >
              <MailCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>Test Email</span>
            </button>

            <button
              type="button"
              onClick={() => setIsRawDataModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 text-xs sm:text-sm font-semibold text-amber-950 whitespace-nowrap transition-colors cursor-pointer shrink-0 shadow-xs"
              title="Quản lý Link Google Sheet từng Dự án (STR, PBL... tick bật/tắt Learning Journey), Upload File Raw Excel/CSV & Tổng hợp mốc CP"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-amber-600" />
              <span className="hidden md:inline">Dự án (STR/PBL)</span>
              <span className="px-1.5 py-0.2 rounded-full bg-amber-200 text-amber-900 text-[10px] font-bold">
                Sheet &amp; Raw
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsFlexiQuizModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 hover:bg-indigo-100 px-3 py-1.5 text-xs sm:text-sm font-semibold text-indigo-950 whitespace-nowrap transition-colors cursor-pointer shrink-0 shadow-xs"
              title="Đọc Email & Báo cáo PDF FlexiQuiz (Reading, Listening, Writing) cho CP2"
            >
              <MailCheck className="w-3.5 h-3.5 text-indigo-600" />
              <span className="hidden md:inline">FlexiQuiz CP2</span>
              <span className="px-1.5 py-0.2 rounded-full bg-indigo-200 text-indigo-900 text-[10px] font-bold">
                PDF
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsStudentDirectoryModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-700 whitespace-nowrap transition-colors cursor-pointer shrink-0 shadow-xs"
              title={`Xem và quản lý danh bạ Học viên, Lớp học & Email (${studentDirectory.length.toLocaleString()} lượt lớp)`}
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden md:inline">Học viên &amp; Email</span>
              <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                {studentDirectory.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsStaffModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-700 whitespace-nowrap transition-colors cursor-pointer shrink-0 shadow-xs"
              title="Xem và chỉnh sửa danh bạ phân công Giáo viên & Coach từ DBeaver"
            >
              <Users className="w-3.5 h-3.5 text-sky-600" />
              <span className="hidden md:inline">GV &amp; Coach</span>
              <span className="px-1.5 py-0.2 rounded-full bg-sky-100 text-sky-800 text-[10px] font-bold">
                {staffDirectory.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsSurveyManagementModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-50 hover:bg-teal-100 px-3 py-1.5 text-xs sm:text-sm font-semibold text-teal-950 whitespace-nowrap transition-colors cursor-pointer shrink-0 shadow-xs"
              title="Quản lý Khảo sát Trải nghiệm &amp; CSAT (Check-in CP1, Midterm CP2 &amp; Final CP3)"
            >
              <Award className="w-3.5 h-3.5 text-teal-700" />
              <span className="hidden md:inline">Khảo sát &amp; CSAT</span>
              <span className="px-1.5 py-0.2 rounded-full bg-teal-200 text-teal-900 text-[10px] font-bold">
                {loadSurveyResponses().length}
              </span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => syncMasterSheetNow(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white whitespace-nowrap transition-colors cursor-pointer shrink-0"
              title="Đồng bộ Master Sheet (1572589990) & Form phản hồi GV (1986501619)"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
              <span>Sync Sheet</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content View */}
      {activeSection === 'workspace' && (
        <OperationsWorkspace
          dataset={dataset}
          portalBaseUrl={portalBaseUrl}
          selectedReportId={selectedReportId}
          isBusy={isBusy}
          isAiBusy={isAiBusy}
          autoWatchEnabled={autoWatchEnabled}
          autoAiOnNew={autoAiOnNew}
          autoPilotNew={autoPilotNew}
          outreachMap={outreachMap}
          honorificMap={honorificMap}
          recipientMap={recipientMap}
          staffDirectory={staffDirectory}
          onOpenStaffDirectory={() => setIsStaffModalOpen(true)}
          studentDirectoryCount={studentDirectory.length}
          onOpenStudentDirectory={() => setIsStudentDirectoryModalOpen(true)}
          onToggleAutoWatch={setAutoWatchEnabled}
          onToggleAutoAiOnNew={setAutoAiOnNew}
          onToggleAutoPilotNew={setAutoPilotNew}
          onSelectReport={setSelectedReportId}
          onChangeHonorific={handleChangeHonorific}
          onChangeRecipient={handleChangeRecipient}
          onUpdateOutreachDraft={handleUpdateOutreachDraft}
          onCustomizeSingle={handleCustomizeSingle}
          onCustomizeBatch={(ids) => handleCustomizeBatch(ids)}
          onAutoProcessPipeline={(ids) => handleAutoProcessPipeline(ids)}
          onSaveQC={handleSaveQC}
          onSendEmail={handleSendEmail}
          onSendSelectedEmails={handleSendSelectedEmails}
          onBatchApproveQC={handleBatchApproveQC}
          onBatchSendEmails={handleBatchSendEmails}
          onMarkZalo={handleMarkZalo}
          onOpenEmailPreview={(repId) => setEmailPreviewReportId(repId)}
          onOpenZaloQuickHub={() => setIsZaloHubOpen(true)}
          onOpenAddEvaluation={() => setIsAddModalOpen(true)}
          onPreviewStudentPortal={(sid, cp) => {
            setPreviewStudentId(sid);
            setPreviewCheckpoint(cp);
            setActiveSection('portal');
          }}
          onCopyPortalLink={handleCopyPortalLink}
          onOpenGmailCompose={handleOpenGmailCompose}
          onOpenTestEmail={() => setIsTestEmailModalOpen(true)}
        />
      )}

      {activeSection === 'master' && (
        <MasterTrackerView
          students={dataset.students}
          onImportMasterStudents={handleImportMasterStudents}
          onPreviewStudentPortal={(sid, cp) => {
            setPreviewStudentId(sid);
            setPreviewCheckpoint(cp);
            setActiveSection('portal');
          }}
          onOpenAddEvaluation={() => setIsAddModalOpen(true)}
          onOpenStudentDirectory={() => setIsStudentDirectoryModalOpen(true)}
          onNotify={pushToast}
        />
      )}

      {activeSection === 'guide' && (
        <WorkflowGuideView
          onGoToWorkspace={() => setActiveSection('workspace')}
          onGoToMasterTracker={() => setActiveSection('master')}
        />
      )}

      {activeSection === 'portal' && previewStudent && (
        <StudentPortal
          student={previewStudent}
          initialCheckpoint={previewCheckpoint}
          isStandalone={false}
          allStudents={dataset.students}
          onSwitchStudent={(sid) => setPreviewStudentId(sid)}
          onBackToWorkspace={() => setActiveSection('workspace')}
        />
      )}

      {activeSection === 'setup' && (
        <AppsScriptSetupView
          gasUrl={gasUrl}
          masterSheetId={masterSheetId}
          portalBaseUrl={portalBaseUrl}
          onChangeGasUrl={(val) => {
            setGasUrl(val);
            saveGasUrl(val);
          }}
          onChangeMasterSheetId={setMasterSheetId}
          onChangePortalBaseUrl={setPortalBaseUrl}
          onSavePortalBaseUrl={handleSavePortalDomain}
          onSaveAndTest={() => syncMasterSheetNow(false)}
          isTesting={isBusy}
        />
      )}

      {/* Email HTML Preview Modal */}
      {emailPreviewReport && emailPreviewStudent && (
        <EmailPreviewModal
          student={emailPreviewStudent}
          report={emailPreviewReport}
          reportUrl={buildCleanReportUrl(portalBaseUrl, emailPreviewReport.reportId)}
          toEmail={
            emailPreviewRecip?.toEmail ??
            emailPreviewReport.email ??
            emailPreviewStudent.email
          }
          ccEmails={emailPreviewCc}
          gmailUserEmail={gmailUser?.email}
          hasGmailToken={Boolean(gmailToken)}
          isSigningInGmail={isSigningInGmail}
          onSignInGoogle={handleSignInGoogle}
          customized={outreachMap[emailPreviewReport.reportId]}
          honorific={resolveHonorificForReport(emailPreviewReport)}
          isSending={isBusy}
          onClose={() => setEmailPreviewReportId(null)}
          onConfirmSend={(viaGmail, overrideTo, overrideCc, channel) => {
            if (overrideTo || overrideCc) {
              setRecipientMap((prev) => ({
                ...prev,
                [emailPreviewReport.reportId]: {
                  toEmail: overrideTo ?? prev[emailPreviewReport.reportId]?.toEmail ?? '',
                  teacherEmail:
                    overrideCc?.[0] ?? prev[emailPreviewReport.reportId]?.teacherEmail ?? '',
                  coachEmail:
                    overrideCc?.[1] ?? prev[emailPreviewReport.reportId]?.coachEmail ?? '',
                },
              }));
            }
            handleSendEmail(emailPreviewReport.reportId, viaGmail, overrideTo, overrideCc, channel);
          }}
        />
      )}

      {/* Staff Directory (DBeaver Teacher & Coach Assignments) Modal */}
      {isStaffModalOpen && (
        <StaffDirectoryModal
          directory={staffDirectory}
          onUpdateDirectory={(newDir) => {
            setStaffDirectory(newDir);
            pushToast('success', `Đã cập nhật danh bạ phân công (${newDir.length} học viên).`);
          }}
          onClose={() => setIsStaffModalOpen(false)}
        />
      )}

      {/* Student Directory (Official Student Email & Metadata) Modal */}
      {isStudentDirectoryModalOpen && (
        <StudentDirectoryModal
          directory={studentDirectory}
          onUpdateDirectory={handleUpdateStudentDirectory}
          onClose={() => setIsStudentDirectoryModalOpen(false)}
          onNotify={pushToast}
        />
      )}

      {/* Raw Data Multi-file & Multi-tab Ingestion Modal */}
      {isRawDataModalOpen && (
        <RawDataIngestionModal
          isOpen={isRawDataModalOpen}
          onClose={() => setIsRawDataModalOpen(false)}
          onPushToast={pushToast}
          currentDataset={dataset}
          onSyncToHub={handleSyncFromRawData}
          onOpenPortal={(student, cp) => {
            setPreviewStudentId(student.studentId);
            setPreviewCheckpoint(cp);
            setActiveSection('portal');
          }}
          onOpenOutreach={(report) => {
            setEmailPreviewReportId(report.reportId);
          }}
        />
      )}

      {/* FlexiQuiz Email & PDF Reader Modal for CP2 */}
      {isFlexiQuizModalOpen && (
        <FlexiQuizReaderModal
          isOpen={isFlexiQuizModalOpen}
          onClose={() => setIsFlexiQuizModalOpen(false)}
          onPushToast={pushToast}
        />
      )}

      {/* Survey Management & CSAT / NPS Analytics Modal */}
      {isSurveyManagementModalOpen && (
        <SurveyManagementModal
          isOpen={isSurveyManagementModalOpen}
          onClose={() => setIsSurveyManagementModalOpen(false)}
          onNotify={pushToast}
        />
      )}

      {/* Zalo Quick Copy Hub Modal */}
      {isZaloHubOpen && (
        <ZaloQuickHubModal
          reports={dataset.reports}
          students={dataset.students}
          portalBaseUrl={portalBaseUrl}
          outreachMap={outreachMap}
          honorificMap={honorificMap}
          isAiBusy={isAiBusy}
          onChangeHonorific={handleChangeHonorific}
          onUpdateZaloText={(reportId, text) =>
            handleUpdateOutreachDraft(reportId, { zaloMessage: text })
          }
          onCustomizeSingle={handleCustomizeSingle}
          onCustomizeBatch={(ids) => handleCustomizeBatch(ids)}
          onCopyAndMarkZalo={handleMarkZalo}
          onClose={() => setIsZaloHubOpen(false)}
        />
      )}

      {/* Log Teacher Evaluation Modal */}
      {isAddModalOpen && (
        <AddEvaluationModal
          students={dataset.students}
          isSubmitting={isBusy}
          onClose={() => setIsAddModalOpen(false)}
          onSubmit={handleSubmitEvaluation}
        />
      )}

      {/* Real-time Pop-up Notification for New Teacher Form Submissions */}
      <NewSubmissionAlertModal
        newReports={newAlertReports}
        students={dataset.students}
        isBusy={isBusy}
        onInspectReport={(repId) => {
          setSelectedReportId(repId);
          setActiveSection('workspace');
        }}
        onAutoProcessAll={async (ids) => {
          // Chỉ duyệt QC + chạy Gemini soạn nháp rồi mở xem trước (KHÔNG tự gửi email liền)
          await handleBatchApproveQC(ids);
          await handleCustomizeBatch(ids);
          if (ids.length > 0) {
            setSelectedReportId(ids[0]);
            setActiveSection('workspace');
            setEmailPreviewReportId(ids[0]);
          }
        }}
        onClose={() => setNewAlertReports([])}
      />

      {/* Test Email Gateway Modal */}
      <TestEmailModal
        isOpen={isTestEmailModalOpen}
        onClose={() => setIsTestEmailModalOpen(false)}
        students={dataset.students}
        gmailUserEmail={gmailUser?.email}
        hasGmailToken={Boolean(gmailToken)}
        isSigningInGmail={isSigningInGmail}
        onSignInGoogle={handleSignInGoogle}
        portalBaseUrl={portalBaseUrl}
      />

      {/* Pin Verification Modal for Switching Member Profile */}
      <PinVerifyModal
        isOpen={isPinModalOpen}
        member={pendingSwitchMember}
        onSuccess={() => {
          if (pendingSwitchMember) {
            setCurrentMemberId(pendingSwitchMember.id);
            setActiveMemberId(pendingSwitchMember.id);
            setActiveCoordinator(`${pendingSwitchMember.name} (${pendingSwitchMember.email})`);
            pushToast('success', `Đã chuyển sang danh tính: ${pendingSwitchMember.name}`);
          }
          setIsPinModalOpen(false);
          setPendingSwitchMember(null);
        }}
        onClose={() => {
          setIsPinModalOpen(false);
          setPendingSwitchMember(null);
        }}
      />

      {/* Team Management & Role Permission Modal (Admin only) */}
      <TeamManagementModal
        isOpen={isTeamModalOpen}
        onClose={() => setIsTeamModalOpen(false)}
        members={teamMembers}
        currentMember={currentMember}
        onMembersUpdated={reloadTeamMembers}
        onNotify={pushToast}
      />

      {/* Toast Stack */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm"
          aria-live="polite"
        >
          {toasts.map((toast) => {
            const toneStyle =
              toast.tone === 'success'
                ? 'border-emerald-300 bg-emerald-950 text-emerald-100'
                : toast.tone === 'warning'
                ? 'border-amber-300 bg-amber-950 text-amber-100'
                : toast.tone === 'error'
                ? 'border-rose-300 bg-rose-950 text-rose-100'
                : 'border-slate-700 bg-slate-900 text-slate-100';
            return (
              <div
                key={toast.id}
                className={`flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-xs shadow-lg ${toneStyle}`}
              >
                <span className="leading-relaxed">{toast.message}</span>
                <button
                  type="button"
                  onClick={() =>
                    setToasts((prev) => prev.filter((item) => item.id !== toast.id))
                  }
                  className="text-current opacity-70 hover:opacity-100 cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default App;

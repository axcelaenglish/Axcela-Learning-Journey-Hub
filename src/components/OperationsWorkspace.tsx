import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardPlus,
  Copy,
  ExternalLink,
  Eye,
  FolderOpen,
  GraduationCap,
  Mail,
  MailCheck,
  MessageSquare,
  MessageSquareText,
  Save,
  Search,
  Send,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  CheckpointKey,
  CustomizedOutreach,
  HonorificOption,
  QCStatus,
  ReportRecord,
  SheetDataset,
  SkillScores,
  StudentRecord,
} from '../types/lj';
import { MASTER_SHEET_URL, TEACHER_FEEDBACK_FORM_URL } from '../data/mockData';
import { StaffAssignment, findStaffForStudent } from '../services/staffDirectory';
import { buildCleanReportUrl } from '../services/gasApi';
import {
  ReportLanguage,
  buildEmailHtmlPreview,
  buildZaloMessage,
  getCheckpointAverage,
  getDefaultOutreach,
  inferHonorific,
} from '../utils/formatters';
import {
  WEEKLY_DISPATCH_META,
  WeeklyDispatchEntry,
  WeeklyDispatchStatus,
  buildReportDispatchKey,
  computeReportWeekIso,
  formatWeekShortStart,
  getCurrentWeekMondayIso,
  loadWeeklyDispatchMap,
  saveWeeklyDispatchEntry,
  subscribeWeeklyDispatchChanges,
} from '../services/weeklyDispatchService';
import { DispatchStatusFilter, WeekFilterMode, WeeklyFilterBar } from './WeeklyFilterBar';

export interface RecipientConfig {
  toEmail: string;
  teacherEmail: string;
  coachEmail: string;
}

interface OperationsWorkspaceProps {
  dataset: SheetDataset;
  portalBaseUrl: string;
  selectedReportId: string;
  isBusy: boolean;
  isAiBusy: boolean;
  autoWatchEnabled: boolean;
  autoAiOnNew: boolean;
  autoPilotNew: boolean;
  outreachMap: Record<string, CustomizedOutreach>;
  honorificMap: Record<string, HonorificOption>;
  recipientMap: Record<string, RecipientConfig>;
  onToggleAutoWatch: (enabled: boolean) => void;
  onToggleAutoAiOnNew: (enabled: boolean) => void;
  onToggleAutoPilotNew: (enabled: boolean) => void;
  onSelectReport: (reportId: string) => void;
  onChangeHonorific: (reportId: string, honorific: HonorificOption) => void;
  onChangeRecipient: (reportId: string, patch: Partial<RecipientConfig>) => void;
  onUpdateOutreachDraft: (reportId: string, patch: Partial<CustomizedOutreach>) => void;
  onCustomizeSingle: (reportId: string) => Promise<void>;
  onCustomizeBatch: (reportIds: string[]) => Promise<void>;
  onAutoProcessPipeline: (reportIds: string[]) => Promise<void>;
  onSaveQC: (params: {
    reportId: string;
    studentId: string;
    checkpoint: CheckpointKey;
    strengths: string;
    improvements: string;
    qcStatus: QCStatus;
    scores: SkillScores;
    qcNote?: string;
  }) => Promise<void>;
  onSendEmail: (reportId: string) => Promise<void>;
  onSendSelectedEmails: (reportIds: string[]) => Promise<void>;
  onBatchApproveQC: (reportIds: string[]) => Promise<void>;
  onBatchSendEmails: () => Promise<void>;
  onMarkZalo: (reportId: string, copiedText: string) => Promise<void>;
  onOpenEmailPreview: (reportId: string) => void;
  onOpenZaloQuickHub: () => void;
  onOpenAddEvaluation: () => void;
  onPreviewStudentPortal: (studentId: string, checkpoint: CheckpointKey) => void;
  onCopyPortalLink: (reportId: string) => void;
  staffDirectory?: StaffAssignment[];
  onOpenStaffDirectory?: () => void;
  studentDirectoryCount?: number;
  onOpenStudentDirectory?: () => void;
  onOpenGmailCompose?: (reportId: string) => void;
  onOpenTestEmail?: () => void;
}

type PipelineStage = 'all' | 'pending_qc' | 'need_revision' | 'pending_email' | 'pending_zalo';
type InspectorTab = 'qc' | 'email' | 'zalo';

const QC_STATUS_STYLES: Record<QCStatus, string> = {
  Approved: 'text-emerald-700 font-semibold',
  'Ready for QC': 'text-sky-700 font-semibold',
  'Need Revision': 'text-amber-800 font-bold',
};

const HONORIFIC_OPTIONS: HonorificOption[] = ['Anh', 'Chị', 'Bạn'];

export const OperationsWorkspace: React.FC<OperationsWorkspaceProps> = ({
  dataset,
  portalBaseUrl,
  selectedReportId,
  isBusy,
  isAiBusy,
  autoWatchEnabled,
  autoAiOnNew,
  autoPilotNew,
  outreachMap,
  honorificMap,
  recipientMap,
  onToggleAutoWatch,
  onToggleAutoAiOnNew,
  onToggleAutoPilotNew,
  onSelectReport,
  onChangeHonorific,
  onChangeRecipient,
  onUpdateOutreachDraft,
  onCustomizeSingle,
  onCustomizeBatch,
  onAutoProcessPipeline,
  onSaveQC,
  onSendEmail,
  onSendSelectedEmails,
  onBatchApproveQC,
  onMarkZalo,
  onOpenEmailPreview,
  onOpenZaloQuickHub,
  onOpenAddEvaluation,
  onPreviewStudentPortal,
  onCopyPortalLink,
  staffDirectory,
  onOpenStaffDirectory,
  studentDirectoryCount,
  onOpenStudentDirectory,
  onOpenGmailCompose,
  onOpenTestEmail,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<PipelineStage>('all');
  const [cpFilter, setCpFilter] = useState<'All' | CheckpointKey>('All');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('qc');
  const [emailPreviewLang, setEmailPreviewLang] = useState<ReportLanguage>('bilingual');
  const [isEditingEmailText, setIsEditingEmailText] = useState<boolean>(false);
  const [includeZaloLink, setIncludeZaloLink] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quickCopiedZaloId, setQuickCopiedZaloId] = useState<string | null>(null);
  const [weekMode, setWeekMode] = useState<WeekFilterMode>('all');
  const [selectedWeekIso, setSelectedWeekIso] = useState<string>(() => getCurrentWeekMondayIso());
  const [dispatchStatusFilter, setDispatchStatusFilter] = useState<DispatchStatusFilter>('all');
  const [dispatchMap, setDispatchMap] = useState<Record<string, WeeklyDispatchEntry>>(() =>
    loadWeeklyDispatchMap()
  );

  useEffect(() => {
    return subscribeWeeklyDispatchChanges(() => {
      setDispatchMap(loadWeeklyDispatchMap());
    });
  }, []);

  const studentMap = useMemo(() => {
    const map = new Map<string, StudentRecord>();
    dataset.students.forEach((s) => map.set(s.studentId, s));
    return map;
  }, [dataset.students]);

  const reportDispatchInfoMap = useMemo(() => {
    const now = new Date();
    const map = new Map<
      string,
      { key: string; weekIso: string; status: WeeklyDispatchStatus }
    >();
    dataset.reports.forEach((rep) => {
      const st = studentMap.get(rep.studentId);
      const key = buildReportDispatchKey(rep, st);
      const saved = dispatchMap[key];
      const weekIso = computeReportWeekIso(rep, st, now, saved);
      const status: WeeklyDispatchStatus =
        saved?.status || (rep.emailStatus.startsWith('SENT') ? 'sent' : 'not_sent');
      map.set(rep.reportId, { key, weekIso, status });
    });
    return map;
  }, [dataset.reports, studentMap, dispatchMap]);

  const weeklyScopedReports = useMemo(() => {
    if (weekMode === 'all') return dataset.reports;
    return dataset.reports.filter(
      (rep) => reportDispatchInfoMap.get(rep.reportId)?.weekIso === selectedWeekIso
    );
  }, [dataset.reports, weekMode, selectedWeekIso, reportDispatchInfoMap]);

  const weeklyCounts = useMemo(() => {
    let notSent = 0;
    let sent = 0;
    let sendLater = 0;
    let pendingUpdate = 0;
    weeklyScopedReports.forEach((rep) => {
      const st = reportDispatchInfoMap.get(rep.reportId)?.status || 'not_sent';
      if (st === 'sent') sent++;
      else if (st === 'send_later') sendLater++;
      else if (st === 'pending_update') pendingUpdate++;
      else notSent++;
    });
    return {
      totalInWeek: weeklyScopedReports.length,
      notSent,
      sent,
      sendLater,
      pendingUpdate,
    };
  }, [weeklyScopedReports, reportDispatchInfoMap]);

  const counts = useMemo(() => {
    const total = dataset.reports.length;
    const pendingQcIds = dataset.reports
      .filter((r) => r.qcStatus === 'Ready for QC')
      .map((r) => r.reportId);
    const needRevisionIds = dataset.reports
      .filter((r) => r.qcStatus === 'Need Revision')
      .map((r) => r.reportId);
    const pendingEmailIds = dataset.reports
      .filter((r) => !r.emailStatus.startsWith('SENT'))
      .map((r) => r.reportId);
    const pendingZaloIds = dataset.reports
      .filter((r) => !r.zaloStatus.startsWith('Đã nhắc'))
      .map((r) => r.reportId);
    return { total, pendingQcIds, needRevisionIds, pendingEmailIds, pendingZaloIds };
  }, [dataset.reports]);

  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return weeklyScopedReports.filter((rep) => {
      const dispatchInfo = reportDispatchInfoMap.get(rep.reportId);
      if (dispatchStatusFilter !== 'all' && dispatchInfo?.status !== dispatchStatusFilter) {
        return false;
      }
      if (stageFilter === 'pending_qc' && rep.qcStatus !== 'Ready for QC') return false;
      if (stageFilter === 'need_revision' && rep.qcStatus !== 'Need Revision') return false;
      if (stageFilter === 'pending_email' && rep.emailStatus.startsWith('SENT')) return false;
      if (stageFilter === 'pending_zalo' && rep.zaloStatus.startsWith('Đã nhắc')) return false;
      if (cpFilter !== 'All' && rep.checkpoint !== cpFilter) return false;
      if (!q) return true;
      return (
        rep.fullName.toLowerCase().includes(q) ||
        rep.studentId.toLowerCase().includes(q) ||
        rep.level.toLowerCase().includes(q) ||
        rep.email.toLowerCase().includes(q) ||
        (rep.qcNote && rep.qcNote.toLowerCase().includes(q))
      );
    });
  }, [
    weeklyScopedReports,
    reportDispatchInfoMap,
    dispatchStatusFilter,
    searchQuery,
    stageFilter,
    cpFilter,
  ]);

  const selectedReport: ReportRecord | undefined = useMemo(() => {
    return (
      dataset.reports.find((r) => r.reportId === selectedReportId) ||
      filteredReports[0] ||
      dataset.reports[0]
    );
  }, [dataset.reports, filteredReports, selectedReportId]);

  const selectedStudent = selectedReport
    ? studentMap.get(selectedReport.studentId)
    : undefined;
  const selectedCpData =
    selectedReport && selectedStudent
      ? selectedStudent.checkpoints[selectedReport.checkpoint]
      : undefined;

  const [draftStrengths, setDraftStrengths] = useState('');
  const [draftImprovements, setDraftImprovements] = useState('');
  const [draftQcStatus, setDraftQcStatus] = useState<QCStatus>('Ready for QC');
  const [draftQcNote, setDraftQcNote] = useState('');
  const [draftScores, setDraftScores] = useState<SkillScores>({
    fluency: 3.0,
    coherence: 3.0,
    vocabulary: 3.0,
    grammar: 3.0,
    pronunciation: 3.0,
  });

  useEffect(() => {
    if (!selectedReport) return;
    setDraftQcStatus(selectedReport.qcStatus);
    setDraftQcNote(selectedReport.qcNote || '');
    if (selectedCpData) {
      setDraftStrengths(selectedCpData.strengths);
      setDraftImprovements(selectedCpData.improvements);
      setDraftScores({
        fluency: selectedCpData.fluency,
        coherence: selectedCpData.coherence,
        vocabulary: selectedCpData.vocabulary,
        grammar: selectedCpData.grammar,
        pronunciation: selectedCpData.pronunciation,
      });
    } else {
      setDraftStrengths('');
      setDraftImprovements('');
    }
  }, [selectedReport?.reportId, selectedCpData]);

  useEffect(() => {
    const validSet = new Set(dataset.reports.map((r) => r.reportId));
    setSelectedIds((prev) => prev.filter((id) => validSet.has(id)));
  }, [dataset.reports]);

  const filteredIds = useMemo(
    () => filteredReports.map((r) => r.reportId),
    [filteredReports]
  );

  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.includes(id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const toggleSelectRow = (reportId: string) => {
    setSelectedIds((prev) =>
      prev.includes(reportId)
        ? prev.filter((id) => id !== reportId)
        : [...prev, reportId]
    );
  };

  const selectedReports = useMemo(
    () => dataset.reports.filter((r) => selectedIds.includes(r.reportId)),
    [dataset.reports, selectedIds]
  );
  const selectedPendingQcIds = useMemo(
    () => selectedReports.filter((r) => r.qcStatus !== 'Approved').map((r) => r.reportId),
    [selectedReports]
  );
  const selectedApprovedIds = useMemo(
    () => selectedReports.filter((r) => r.qcStatus === 'Approved').map((r) => r.reportId),
    [selectedReports]
  );

  const portalUrl = useMemo(() => {
    if (!selectedReport) return '';
    return buildCleanReportUrl(portalBaseUrl, selectedReport.reportId);
  }, [selectedReport, portalBaseUrl]);

  const getReportHonorific = (rep: ReportRecord, st?: StudentRecord): HonorificOption => {
    if (honorificMap[rep.reportId]) return honorificMap[rep.reportId];
    return inferHonorific(rep.fullName, rep.gender || st?.gender);
  };

  const getReportRecipients = (rep: ReportRecord, st?: StudentRecord): RecipientConfig => {
    const ov = recipientMap[rep.reportId];
    const staff = staffDirectory
      ? findStaffForStudent(
          staffDirectory,
          st?.studentId || rep.studentId,
          st?.fullName || rep.fullName
        )
      : null;
    return {
      toEmail: ov?.toEmail ?? rep.email ?? st?.email ?? '',
      teacherEmail:
        ov?.teacherEmail ??
        rep.teacherEmail ??
        st?.teacherEmail ??
        staff?.primaryTeacher?.email ??
        '',
      coachEmail:
        ov?.coachEmail ??
        rep.coachEmail ??
        st?.coachEmail ??
        staff?.primaryCoach?.email ??
        '',
    };
  };

  const selectedHonorific: HonorificOption = selectedReport
    ? getReportHonorific(selectedReport, selectedStudent)
    : 'Chị';

  const selectedStaff = useMemo(() => {
    if (!staffDirectory || (!selectedStudent && !selectedReport)) return null;
    return findStaffForStudent(
      staffDirectory,
      selectedStudent?.studentId || selectedReport?.studentId || '',
      selectedStudent?.fullName || selectedReport?.fullName
    );
  }, [staffDirectory, selectedStudent, selectedReport]);

  const selectedRecipients: RecipientConfig = selectedReport
    ? getReportRecipients(selectedReport, selectedStudent)
    : { toEmail: '', teacherEmail: '', coachEmail: '' };

  const selectedCustomized = selectedReport
    ? outreachMap[selectedReport.reportId]
    : undefined;

  const effectiveOutreach = useMemo(() => {
    if (!selectedStudent || !selectedReport) return null;
    if (selectedCustomized) return selectedCustomized;
    return getDefaultOutreach(
      selectedStudent,
      selectedReport.checkpoint,
      portalUrl,
      selectedHonorific,
      includeZaloLink,
      selectedReport
    );
  }, [
    selectedStudent,
    selectedReport,
    selectedCustomized,
    portalUrl,
    selectedHonorific,
    includeZaloLink,
  ]);

  const zaloMessage = useMemo(() => {
    if (!selectedStudent || !selectedReport) return '';
    return buildZaloMessage(
      selectedStudent,
      selectedReport.checkpoint,
      portalUrl,
      includeZaloLink,
      selectedHonorific,
      selectedCustomized
    );
  }, [
    selectedStudent,
    selectedReport,
    portalUrl,
    includeZaloLink,
    selectedHonorific,
    selectedCustomized,
  ]);

  const getRowZaloText = (rep: ReportRecord, st?: StudentRecord): string => {
    if (!st) return '';
    const url = buildCleanReportUrl(portalBaseUrl, rep.reportId);
    return buildZaloMessage(
      st,
      rep.checkpoint,
      url,
      includeZaloLink,
      getReportHonorific(rep, st),
      outreachMap[rep.reportId]
    );
  };

  const nextPendingZaloReport = useMemo(() => {
    if (!selectedReport) return undefined;
    const pendingList = filteredReports.filter(
      (r) => !r.zaloStatus.startsWith('Đã nhắc') && r.reportId !== selectedReport.reportId
    );
    return pendingList[0];
  }, [filteredReports, selectedReport]);

  const handleCopyAndAdvanceZalo = async () => {
    if (!selectedReport) return;
    await onMarkZalo(selectedReport.reportId, zaloMessage);
    if (nextPendingZaloReport) {
      onSelectReport(nextPendingZaloReport.reportId);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-4">
      {/* Weekly Filter & Live Today Clock Bar */}
      <WeeklyFilterBar
        mode={weekMode}
        selectedWeekMondayIso={selectedWeekIso}
        statusFilter={dispatchStatusFilter}
        counts={weeklyCounts}
        onChangeMode={setWeekMode}
        onChangeWeek={setSelectedWeekIso}
        onChangeStatusFilter={setDispatchStatusFilter}
      />

      {/* Slim Single Command Strip: Stage Tabs + Automation Toggles + 1-Click Pipeline */}
      <section className="rounded-xl border border-slate-200 bg-white px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        {/* Pipeline Stage Segmented Tabs (replaces redundant KPI boxes + filter pills) */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100">
          {(
            [
              { id: 'all', label: 'Tất cả', count: counts.total },
              { id: 'pending_qc', label: 'Chờ QC', count: counts.pendingQcIds.length },
              { id: 'need_revision', label: 'Cần sửa', count: counts.needRevisionIds.length },
              { id: 'pending_email', label: 'Chờ Email', count: counts.pendingEmailIds.length },
              { id: 'pending_zalo', label: 'Chờ Zalo', count: counts.pendingZaloIds.length },
            ] as const
          ).map((tab) => {
            const active = stageFilter === tab.id;
            const isNeedRev = tab.id === 'need_revision';
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStageFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? isNeedRev
                      ? 'bg-amber-500 text-white shadow-xs font-bold'
                      : 'bg-white text-slate-900 shadow-xs'
                    : isNeedRev && tab.count > 0
                    ? 'text-amber-800 bg-amber-100/80 font-bold hover:bg-amber-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono-num tabular-nums opacity-75">
                  ({tab.count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Automation Controls & Primary 1-Click Actions */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-3 pr-2 border-r border-slate-200 text-slate-700">
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={autoWatchEnabled}
                onChange={(e) => onToggleAutoWatch(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span className="font-medium">Auto-Sync 30s</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={autoAiOnNew}
                onChange={(e) => onToggleAutoAiOnNew(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span className="font-medium">Auto Gemini</span>
            </label>
            <label
              className="inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap"
              title="Khi giáo viên submit Form mới: tự duyệt QC, viết Gemini và gửi Email tự động"
            >
              <input
                type="checkbox"
                checked={autoPilotNew}
                onChange={(e) => onToggleAutoPilotNew(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="font-semibold text-emerald-800">Auto-Pilot Form mới</span>
            </label>
          </div>

          <button
            type="button"
            disabled={isBusy || isAiBusy || counts.pendingEmailIds.length === 0}
            onClick={() => onAutoProcessPipeline(counts.pendingEmailIds)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 px-3.5 py-1.5 font-semibold text-white whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>
              {isAiBusy || isBusy
                ? 'Đang xử lý...'
                : `1-Click Duyệt + Gemini + Gửi (${counts.pendingEmailIds.length})`}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenZaloQuickHub}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 font-semibold text-slate-800 whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5 text-sky-600" />
            <span>Zalo Queue ({counts.pendingZaloIds.length})</span>
          </button>

          {onOpenStaffDirectory && (
            <button
              type="button"
              onClick={onOpenStaffDirectory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 font-semibold text-slate-800 whitespace-nowrap cursor-pointer shadow-xs"
              title="Xem và chỉnh sửa danh bạ phân công Giáo viên & Coach từ DBeaver"
            >
              <Users className="w-3.5 h-3.5 text-sky-600" />
              <span>GV &amp; Coach ({staffDirectory?.length || 0})</span>
            </button>
          )}

          {onOpenStudentDirectory && (
            <button
              type="button"
              onClick={onOpenStudentDirectory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 font-semibold text-emerald-800 whitespace-nowrap cursor-pointer shadow-xs transition-colors"
              title="Xem và nhập danh bạ Học viên & Email doanh nghiệp"
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-700" />
              <span>Học viên &amp; Email {studentDirectoryCount ? `(${studentDirectoryCount})` : ''}</span>
            </button>
          )}

          {onOpenTestEmail && (
            <button
              type="button"
              onClick={onOpenTestEmail}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 font-bold text-emerald-800 whitespace-nowrap cursor-pointer shadow-xs"
              title="Kiểm tra & gửi thử nghiệm email từ axcela.english@gmail.com"
            >
              <MailCheck className="w-3.5 h-3.5 text-emerald-700" />
              <span>Test Email</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAddEvaluation}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 whitespace-nowrap cursor-pointer"
          >
            <ClipboardPlus className="w-3.5 h-3.5 text-slate-500" />
            <span>Log</span>
          </button>

          <div className="hidden 2xl:flex items-center gap-2 pl-1 text-[11px] text-slate-500">
            <a
              href={MASTER_SHEET_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 hover:text-slate-900"
            >
              <span>Sheet</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <span>·</span>
            <a
              href={TEACHER_FEEDBACK_FORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 hover:text-sky-700"
            >
              <span>Form</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </section>

      {/* Main 12-Column Lean Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left Panel (7/12): Search + Compact Table */}
        <section className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm mã HV, tên, level, email..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                {(['All', 'CP1', 'CP2', 'CP3'] as const).map((cp) => (
                  <button
                    key={cp}
                    type="button"
                    onClick={() => setCpFilter(cp)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                      cpFilter === cp
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cp}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  setSelectedIds(
                    filteredReports
                      .filter((r) => !r.emailStatus.startsWith('SENT'))
                      .map((r) => r.reportId)
                  )
                }
                className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 whitespace-nowrap cursor-pointer"
              >
                Chọn chưa gửi
              </button>
            </div>
          </div>

          {/* Contextual Multi-Select Bar */}
          {selectedIds.length > 0 && (
            <div className="border-b border-sky-200 bg-sky-50 px-4 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-slate-800">
                <span className="font-bold font-mono-num tabular-nums text-sky-900">
                  {selectedIds.length} đã chọn
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedIds([])}
                  className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                  Bỏ chọn
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={isBusy || isAiBusy}
                  onClick={async () => {
                    await onAutoProcessPipeline(selectedIds);
                    setSelectedIds([]);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 px-3 py-1 text-xs font-semibold text-white cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Auto Duyệt + Gemini + Gửi ({selectedIds.length})</span>
                </button>

                <button
                  type="button"
                  disabled={isAiBusy}
                  onClick={() => onCustomizeBatch(selectedIds)}
                  className="inline-flex items-center gap-1 rounded-lg border border-sky-300 bg-white hover:bg-sky-100 disabled:opacity-50 px-2.5 py-1 text-xs font-semibold text-sky-900 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-sky-600" />
                  <span>Chỉ Gemini</span>
                </button>

                {selectedPendingQcIds.length > 0 && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => onBatchApproveQC(selectedPendingQcIds)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white hover:bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Chỉ Duyệt ({selectedPendingQcIds.length})</span>
                  </button>
                )}

                {selectedApprovedIds.length > 0 && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      await onSendSelectedEmails(selectedApprovedIds);
                      setSelectedIds([]);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 hover:bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    <span>Gửi ({selectedApprovedIds.length})</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pl-4 pr-2 w-8">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAllFiltered}
                      className="rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-2.5">Học viên</th>
                  <th className="py-2.5 px-2">CP</th>
                  <th className="py-2.5 px-2">F / C / App</th>
                  <th className="py-2.5 px-2">Trạng thái</th>
                  <th className="py-2.5 pr-4 pl-2 text-right">1-Click</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredReports.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-500">
                      Không có học viên nào trong mục này.
                    </td>
                  </tr>
                ) : (
                  filteredReports.map((rep) => {
                    const st = studentMap.get(rep.studentId);
                    const cpEval = st?.checkpoints[rep.checkpoint];
                    const avgScore = cpEval ? getCheckpointAverage(cpEval) : null;
                    const isSelectedRow = selectedReport?.reportId === rep.reportId;
                    const isChecked = selectedIds.includes(rep.reportId);
                    const rowHonorific = getReportHonorific(rep, st);
                    const rowRecip = getReportRecipients(rep, st);
                    const isEmailSent = rep.emailStatus.startsWith('SENT');
                    const isZaloDone = rep.zaloStatus.startsWith('Đã nhắc');
                    const isAiDrafted = Boolean(outreachMap[rep.reportId]?.isAiCustomized);

                    return (
                      <tr
                        key={rep.reportId}
                        onClick={() => onSelectReport(rep.reportId)}
                        className={`transition-colors cursor-pointer ${
                          isSelectedRow
                            ? 'bg-sky-50/90'
                            : isChecked
                            ? 'bg-slate-50/90'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td
                          className="py-2.5 pl-4 pr-2 align-top"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            aria-label={`Chọn ${rep.fullName} ${rep.checkpoint}`}
                            checked={isChecked}
                            onChange={() => toggleSelectRow(rep.reportId)}
                            className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-2.5 align-top">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onChangeHonorific(
                                  rep.reportId,
                                  rowHonorific === 'Anh' ? 'Chị' : 'Anh'
                                );
                              }}
                              title="Bấm để đổi Anh / Chị"
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer shrink-0 ${
                                rowHonorific === 'Anh'
                                  ? 'bg-sky-100 text-sky-800 hover:bg-sky-200'
                                  : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                              }`}
                            >
                              {rowHonorific}
                            </button>
                            <span className="font-semibold text-slate-900 truncate max-w-[180px]">
                              {rep.fullName}
                            </span>
                            {isAiDrafted && (
                              <span
                                title="Đã có bản nháp Gemini"
                                className="text-[10px] font-semibold text-sky-600 shrink-0"
                              >
                                AI✓
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono-num mt-0.5">
                            {rep.studentId} · {rep.level}
                            {avgScore !== null && ` · ${avgScore.toFixed(1)}/5`}
                            {(rowRecip.teacherEmail || rowRecip.coachEmail) && ' · CC✓'}
                          </div>
                          {cpEval?.strengths && (
                            <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5 max-w-[300px]">
                              {cpEval.strengths}
                            </div>
                          )}
                          {rep.qcNote && (
                            <div className="mt-1 p-1.5 rounded-md bg-amber-50 border border-amber-300 text-[11px] text-amber-950 leading-snug max-w-[340px]">
                              <div className="font-bold text-amber-900 flex items-center gap-1 mb-0.5">
                                <MessageSquareText className="w-3 h-3 text-amber-700" />
                                <span>Ghi chú {rep.qcBy ? `(${rep.qcBy.split('(')[0].trim()})` : ''}:</span>
                              </div>
                              <div className="font-semibold text-slate-800">{rep.qcNote}</div>
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 align-top">
                          <div className="font-mono-num font-bold text-slate-800">
                            {rep.checkpoint}
                          </div>
                          {rep.feedbackSource && (
                            <div className="text-[10px] text-slate-400">
                              {rep.feedbackSource === 'New Teacher Form' ? 'Form mới' : 'Form'}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 font-mono-num tabular-nums text-slate-700 whitespace-nowrap align-top">
                          {st
                            ? `${st.fAttended}/${st.fTotal} · ${st.cAttended}/${st.cTotal} · ${
                                st.appTarget > 0
                                  ? `${st.appCompleted}/${st.appTarget}`
                                  : 'Cam'
                              }`
                            : '—'}
                        </td>
                        <td
                          className="py-2.5 px-2 text-[11px] align-top whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className={QC_STATUS_STYLES[rep.qcStatus]}>
                            {rep.qcStatus === 'Approved'
                              ? 'Approved'
                              : rep.qcStatus === 'Need Revision'
                              ? '⚠️ Cần sửa'
                              : 'Ready QC'}
                          </div>
                          <div className="text-slate-500 font-mono-num">
                            {isEmailSent ? 'Mail✓' : 'Chờ Mail'} ·{' '}
                            {isZaloDone ? 'Zalo✓' : 'Chờ Zalo'}
                          </div>
                          {(() => {
                            const info = reportDispatchInfoMap.get(rep.reportId);
                            const status = info?.status || 'not_sent';
                            const weekIso = info?.weekIso || getCurrentWeekMondayIso();
                            const key = info?.key || rep.reportId;
                            return (
                              <div className="mt-1 flex flex-col gap-0.5">
                                <span className="text-[10px] font-mono-num text-slate-400">
                                  Tuần {formatWeekShortStart(weekIso)}
                                </span>
                                <select
                                  value={status}
                                  onChange={(e) => {
                                    const updated = saveWeeklyDispatchEntry(
                                      key,
                                      e.target.value as WeeklyDispatchStatus,
                                      weekIso
                                    );
                                    setDispatchMap({ ...updated });
                                  }}
                                  className={`rounded border px-1.5 py-0.5 text-[10px] cursor-pointer focus:outline-none ${WEEKLY_DISPATCH_META[status].selectClass}`}
                                >
                                  <option value="not_sent">⬜ Chưa gửi</option>
                                  <option value="sent">✅ Đã gửi</option>
                                  <option value="send_later">🕒 Gửi sau</option>
                                  <option value="pending_update">⏳ Pending KQ</option>
                                </select>
                              </div>
                            );
                          })()}
                        </td>
                        <td
                          className="py-2.5 pr-4 pl-2 text-right align-top"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1">
                            {!isEmailSent && (
                              <button
                                type="button"
                                disabled={isBusy || isAiBusy}
                                onClick={() => onAutoProcessPipeline([rep.reportId])}
                                title="1-Click: Duyệt QC + Gemini + Gửi Email"
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
                              >
                                <Zap className="w-3 h-3" />
                                <span>Gửi luôn</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                const text = getRowZaloText(rep, st);
                                await onMarkZalo(rep.reportId, text);
                                setQuickCopiedZaloId(rep.reportId);
                                setTimeout(() => {
                                  setQuickCopiedZaloId((prev) =>
                                    prev === rep.reportId ? null : prev
                                  );
                                }, 1800);
                              }}
                              title="Copy tin nhắn Zalo & đánh dấu Đã nhắc"
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                                quickCopiedZaloId === rep.reportId
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                  : isZaloDone
                                  ? 'border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                                  : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-700'
                              }`}
                            >
                              <Copy className="w-3 h-3" />
                              <span>
                                {quickCopiedZaloId === rep.reportId ? 'Copied' : 'Zalo'}
                              </span>
                            </button>
                            {rep.folderLink && (
                              <a
                                href={rep.folderLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Thư mục bài học"
                                className="p-1 text-slate-500 hover:text-sky-700"
                              >
                                <FolderOpen className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right Panel (5/12): Lean Tabbed Inspector */}
        <section className="lg:col-span-5 lg:sticky lg:top-20 rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          {selectedReport && selectedStudent ? (
            <div className="flex flex-col lg:max-h-[calc(100vh-96px)]">
              {/* Compact Student Header */}
              <div className="p-4 border-b border-slate-200 bg-slate-50/70 space-y-2.5 shrink-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <div
                        className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 text-[11px] shrink-0"
                        role="group"
                        aria-label="Xưng hô"
                      >
                        {HONORIFIC_OPTIONS.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => onChangeHonorific(selectedReport.reportId, opt)}
                            className={`px-2 py-0.5 rounded font-bold cursor-pointer transition-colors ${
                              selectedHonorific === opt
                                ? opt === 'Anh'
                                  ? 'bg-sky-600 text-white'
                                  : opt === 'Chị'
                                  ? 'bg-rose-600 text-white'
                                  : 'bg-slate-800 text-white'
                                : 'text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                      <h2 className="font-display text-base font-bold text-slate-900 truncate">
                        {selectedStudent.fullName}
                      </h2>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 font-mono-num">
                      {selectedStudent.studentId} · {selectedStudent.level} ·{' '}
                      {selectedReport.checkpoint} · Tuần {selectedStudent.currentWeek}/
                      {selectedStudent.totalWeek}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onPreviewStudentPortal(selectedStudent.studentId, selectedReport.checkpoint)
                      }
                      title="Xem Báo cáo học viên"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-sky-600" />
                      <span>Báo cáo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onCopyPortalLink(selectedReport.reportId)}
                      title="Copy link rút gọn"
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Link</span>
                    </button>
                  </div>
                </div>

                {/* 3 Compact Inspector Tabs */}
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-200/70 text-xs">
                  {(
                    [
                      { id: 'qc', label: '1. QC & Điểm' },
                      { id: 'email', label: '2. Email & CC' },
                      { id: 'zalo', label: '3. Zalo' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setInspectorTab(t.id)}
                      className={`py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                        inspectorTab === t.id
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tab Content Area (single smooth scroll inside panel, zero double-scroll) */}
              <div className="p-4 space-y-3.5 flex-1 overflow-y-auto min-h-0">
                {inspectorTab === 'qc' && (
                  <>
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-600">
                        GV: {selectedCpData?.teacher || 'Teacher'}
                      </span>
                      <select
                        aria-label="QC Status"
                        value={draftQcStatus}
                        onChange={(e) => setDraftQcStatus(e.target.value as QCStatus)}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-sky-500 focus:outline-none"
                      >
                        <option value="Ready for QC">Ready for QC</option>
                        <option value="Approved">Approved</option>
                        <option value="Need Revision">Need Revision</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-5 gap-1.5">
                      {(
                        ['fluency', 'coherence', 'vocabulary', 'grammar', 'pronunciation'] as const
                      ).map((skill) => (
                        <div
                          key={skill}
                          className="rounded-lg border border-slate-200 bg-slate-50 p-1.5"
                        >
                          <label className="block text-[10px] font-semibold capitalize text-slate-500 mb-0.5 truncate">
                            {skill.slice(0, 5)}.
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={5}
                            step={0.5}
                            value={draftScores[skill]}
                            onChange={(e) =>
                              setDraftScores((prev) => ({
                                ...prev,
                                [skill]: Math.min(5, Math.max(0, Number(e.target.value) || 0)),
                              }))
                            }
                            className="w-full rounded border border-slate-300 bg-white px-1.5 py-1 text-xs font-mono-num font-bold text-slate-900 focus:border-sky-500 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>

                    {selectedCpData?.cambridgeSummary && (
                      <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-1.5 text-[11px] text-sky-900 font-mono-num">
                        <span className="font-semibold">Cambridge: </span>
                        {selectedCpData.cambridgeSummary}
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Strengths
                      </label>
                      <textarea
                        rows={3}
                        value={draftStrengths}
                        onChange={(e) => setDraftStrengths(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 leading-relaxed focus:border-sky-500 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Areas for Improvement (Học viên xem)
                      </label>
                      <textarea
                        rows={3}
                        value={draftImprovements}
                        onChange={(e) => setDraftImprovements(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-800 leading-relaxed focus:border-sky-500 focus:outline-none"
                      />
                    </div>

                    {/* Dedicated Coordinator QC Notes & Feedback Section */}
                    <div
                      className={`rounded-xl border p-3.5 space-y-2 transition-colors ${
                        draftQcStatus === 'Need Revision'
                          ? 'border-amber-300 bg-amber-50/70'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                          <MessageSquareText className="w-3.5 h-3.5 text-amber-600" />
                          <span>Ghi chú điều phối &amp; Phản hồi cần sửa (Nội bộ):</span>
                        </label>
                        {selectedReport.qcBy && (
                          <span className="text-[10px] text-slate-500 font-medium">
                            Note bởi: <strong className="text-slate-800">{selectedReport.qcBy.split('(')[0].trim()}</strong>
                          </span>
                        )}
                      </div>

                      {draftQcStatus === 'Need Revision' && (
                        <div className="text-[11px] font-medium text-amber-900 bg-amber-100/90 px-2.5 py-1.5 rounded-lg border border-amber-300 flex items-start gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                          <span>
                            Báo cáo này đang ở trạng thái <strong>Cần chỉnh sửa</strong>. Hãy ghi rõ hướng dẫn bên dưới để người tiếp theo biết cần sửa những gì.
                          </span>
                        </div>
                      )}

                      <textarea
                        rows={2}
                        value={draftQcNote}
                        onChange={(e) => setDraftQcNote(e.target.value)}
                        placeholder="Nhập ghi chú phản hồi, lý do cần sửa (VD: Sửa điểm grammar lên 3.5, kiểm tra lại nhận xét sai chính tả...)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 leading-relaxed focus:border-sky-500 focus:outline-none"
                      />

                      {/* Quick Tag Suggestions for fast feedback */}
                      <div className="flex flex-wrap gap-1 text-[10px]">
                        {[
                          'Cần nâng điểm',
                          'Sửa lỗi chính tả',
                          'Thiếu nhận xét',
                          'Kiểm tra lại email/CC',
                          'Học viên bảo lưu',
                          'Chờ GV xác nhận',
                        ].map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              setDraftQcNote((prev) =>
                                prev ? `${prev} · ${tag}` : tag
                              );
                            }}
                            className="px-2 py-0.5 rounded-md bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium cursor-pointer transition-colors"
                          >
                            +{tag}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setDraftQcStatus('Approved');
                          onSaveQC({
                            reportId: selectedReport.reportId,
                            studentId: selectedReport.studentId,
                            checkpoint: selectedReport.checkpoint,
                            strengths: draftStrengths,
                            improvements: draftImprovements,
                            qcStatus: 'Approved',
                            scores: draftScores,
                            qcNote: draftQcNote,
                          });
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 text-xs font-bold text-emerald-800 cursor-pointer shadow-xs transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Duyệt QC &amp; Đạt</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setDraftQcStatus('Need Revision');
                          onSaveQC({
                            reportId: selectedReport.reportId,
                            studentId: selectedReport.studentId,
                            checkpoint: selectedReport.checkpoint,
                            strengths: draftStrengths,
                            improvements: draftImprovements,
                            qcStatus: 'Need Revision',
                            scores: draftScores,
                            qcNote: draftQcNote || 'Cần kiểm tra và chỉnh sửa lại đánh giá',
                          });
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 px-3 py-2 text-xs font-bold text-amber-800 cursor-pointer shadow-xs transition-colors"
                        title="Đánh dấu cần chỉnh sửa kèm ghi chú phản hồi để các bạn điều phối khác vào sửa"
                      >
                        <AlertCircle className="w-3.5 h-3.5" />
                        <span>Yêu cầu sửa</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          onSaveQC({
                            reportId: selectedReport.reportId,
                            studentId: selectedReport.studentId,
                            checkpoint: selectedReport.checkpoint,
                            strengths: draftStrengths,
                            improvements: draftImprovements,
                            qcStatus: draftQcStatus,
                            scores: draftScores,
                            qcNote: draftQcNote,
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Lưu ghi chú</span>
                      </button>
                    </div>
                  </>
                )}

                {inspectorTab === 'email' && (
                  <>
                    <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          To (Email Học viên)
                        </label>
                        <input
                          type="email"
                          value={selectedRecipients.toEmail}
                          onChange={(e) =>
                            onChangeRecipient(selectedReport.reportId, { toEmail: e.target.value })
                          }
                          placeholder="hocvien@company.com"
                          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            CC Teacher
                          </label>
                          <input
                            type="email"
                            value={selectedRecipients.teacherEmail}
                            onChange={(e) =>
                              onChangeRecipient(selectedReport.reportId, {
                                teacherEmail: e.target.value,
                              })
                            }
                            placeholder="teacher@axcelavietnam.com"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            CC Coach
                          </label>
                          <input
                            type="email"
                            value={selectedRecipients.coachEmail}
                            onChange={(e) =>
                              onChangeRecipient(selectedReport.reportId, {
                                coachEmail: e.target.value,
                              })
                            }
                            placeholder="coach@axcelavietnam.com"
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                          />
                        </div>
                      </div>
                      {selectedStaff && (selectedStaff.primaryTeacher || selectedStaff.primaryCoach) && (
                        <div className="pt-1 flex flex-wrap gap-1.5 text-[11px]">
                          {selectedStaff.primaryTeacher && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-indigo-800 font-medium">
                              🧑‍🏫 GV: {selectedStaff.primaryTeacher.name}
                            </span>
                          )}
                          {selectedStaff.primaryCoach && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-teal-50 border border-teal-200 text-teal-800 font-medium">
                              🎯 Coach: {selectedStaff.primaryCoach.name}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {effectiveOutreach && selectedStudent && (() => {
                      const livePreview = buildEmailHtmlPreview(
                        selectedStudent,
                        selectedReport,
                        buildCleanReportUrl(portalBaseUrl, selectedReport.reportId),
                        effectiveOutreach,
                        selectedHonorific,
                        emailPreviewLang
                      );
                      return (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-[10px] font-bold">
                              {(
                                [
                                  { id: 'bilingual', label: '🇻🇳+🇬🇧 Song ngữ' },
                                  { id: 'vi', label: '🇻🇳 VI' },
                                  { id: 'en', label: '🇬🇧 EN' },
                                ] as const
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setEmailPreviewLang(opt.id)}
                                  className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                                    emailPreviewLang === opt.id
                                      ? 'bg-[#182D4D] text-white shadow-2xs'
                                      : 'text-slate-600 hover:text-slate-900'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setIsEditingEmailText((v) => !v)}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border cursor-pointer ${
                                  isEditingEmailText
                                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                }`}
                              >
                                <span>{isEditingEmailText ? '👁️ Xem HTML' : '✏️ Sửa chữ'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isAiBusy}
                                onClick={() => onCustomizeSingle(selectedReport.reportId)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                              >
                                <Sparkles className="w-3 h-3" />
                                <span>{isAiBusy ? 'Đang viết...' : 'Gemini viết lại'}</span>
                              </button>
                            </div>
                          </div>

                          <div className="rounded-lg bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-[11px] text-slate-700">
                            <span className="font-bold text-slate-500">Subject: </span>
                            <span className="font-semibold text-slate-900">{livePreview.subject}</span>
                          </div>

                          {isEditingEmailText ? (
                            <div className="space-y-2">
                              <input
                                type="text"
                                value={effectiveOutreach.emailSubject}
                                onChange={(e) =>
                                  onUpdateOutreachDraft(selectedReport.reportId, {
                                    emailSubject: e.target.value,
                                    emailGreetingIntro: effectiveOutreach.emailGreetingIntro,
                                    emailClosingNote: effectiveOutreach.emailClosingNote,
                                    zaloMessage,
                                    honorific: selectedHonorific,
                                  })
                                }
                                className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
                              />
                              <textarea
                                rows={6}
                                value={effectiveOutreach.emailGreetingIntro}
                                onChange={(e) =>
                                  onUpdateOutreachDraft(selectedReport.reportId, {
                                    emailSubject: effectiveOutreach.emailSubject,
                                    emailGreetingIntro: e.target.value,
                                    emailClosingNote: effectiveOutreach.emailClosingNote,
                                    zaloMessage,
                                    honorific: selectedHonorific,
                                  })
                                }
                                className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-2 text-xs text-slate-800 leading-relaxed focus:border-sky-500 focus:outline-none"
                              />
                            </div>
                          ) : (
                            <div className="rounded-xl border border-slate-200 bg-slate-100/70 p-2 shadow-inner">
                              <div dangerouslySetInnerHTML={{ __html: livePreview.htmlBody }} />
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenEmailPreview(selectedReport.reportId)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 cursor-pointer shadow-xs transition-colors"
                        title="Mở cửa sổ lớn để chỉnh sửa toàn văn & gửi thử"
                      >
                        <Mail className="w-3.5 h-3.5 text-slate-600" />
                        <span>Mở to</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (onOpenGmailCompose) {
                            onOpenGmailCompose(selectedReport.reportId);
                          } else {
                            onOpenEmailPreview(selectedReport.reportId);
                          }
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-2 text-xs font-bold cursor-pointer shadow-xs transition-colors"
                        title="Mở tab Gmail Web điền sẵn To, CC (GV & Coach), Tiêu đề và Nội dung để bạn kiểm tra lần cuối rồi tự bấm Send"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Mở Gmail gửi (An toàn)</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          const targetEmail = selectedRecipients?.toEmail || selectedReport.email || '(chưa có email)';
                          const ok = window.confirm(
                            `Xác nhận ${selectedReport.qcStatus === 'Approved' ? 'gửi thẳng' : 'Duyệt QC & gửi thẳng'} Email báo cáo ${selectedReport.checkpoint} cho ${selectedReport.fullName} (${targetEmail})?`
                          );
                          if (ok) onSendEmail(selectedReport.reportId);
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 px-3 py-2 text-xs font-semibold text-white cursor-pointer transition-colors shadow-xs"
                        title="Xác nhận trước khi duyệt QC và gửi thẳng qua hệ thống"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {selectedReport.qcStatus === 'Approved' ? 'Gửi thẳng' : 'Duyệt QC & Gửi thẳng'}
                        </span>
                      </button>
                    </div>
                  </>
                )}

                {inspectorTab === 'zalo' && (
                  <>
                    <div className="flex items-center justify-between">
                      <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={includeZaloLink}
                          onChange={(e) => setIncludeZaloLink(e.target.checked)}
                          className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                        />
                        <span>Kèm link Báo cáo</span>
                      </label>
                      <button
                        type="button"
                        disabled={isAiBusy}
                        onClick={() => onCustomizeSingle(selectedReport.reportId)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>{isAiBusy ? 'Đang viết...' : 'Gemini viết lại'}</span>
                      </button>
                    </div>

                    <textarea
                      rows={8}
                      value={zaloMessage}
                      onChange={(e) =>
                        onUpdateOutreachDraft(selectedReport.reportId, {
                          emailSubject: effectiveOutreach?.emailSubject || '',
                          emailGreetingIntro: effectiveOutreach?.emailGreetingIntro || '',
                          emailClosingNote: effectiveOutreach?.emailClosingNote || '',
                          zaloMessage: e.target.value,
                          honorific: selectedHonorific,
                        })
                      }
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 leading-relaxed focus:bg-white focus:border-sky-500 focus:outline-none"
                    />

                    <button
                      type="button"
                      onClick={handleCopyAndAdvanceZalo}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>
                        {nextPendingZaloReport
                          ? `Copy Zalo & Chuyển tới ${nextPendingZaloReport.fullName}`
                          : 'Copy Zalo & Đánh dấu Đã nhắc'}
                      </span>
                      {nextPendingZaloReport && <ArrowRight className="w-3.5 h-3.5" />}
                    </button>
                  </>
                )}
              </div>

              {/* Pinned Status Footer (đã bỏ nút auto-send dễ bấm nhầm; gửi đồng loạt nhiều học viên vẫn dùng thanh tick chọn ở bảng trái) */}
              <div className="border-t border-slate-200 bg-slate-50 px-4 py-3 flex items-center justify-between gap-2 shrink-0">
                <div className="text-[11px] text-slate-500 font-mono-num truncate">
                  {selectedReport.emailStatus} · {selectedReport.zaloStatus}
                </div>

                {!selectedReport.emailStatus.startsWith('SENT') ? (
                  inspectorTab !== 'email' ? (
                    <button
                      type="button"
                      onClick={() => setInspectorTab('email')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer shrink-0"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Xem Email &amp; Gửi</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-slate-500">
                      Chọn nút gửi bên trên ☝️
                    </span>
                  )
                ) : !selectedReport.zaloStatus.startsWith('Đã nhắc') ? (
                  <button
                    type="button"
                    onClick={handleCopyAndAdvanceZalo}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 px-3.5 py-1.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Zalo & Next</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenEmailPreview(selectedReport.reportId)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 whitespace-nowrap cursor-pointer shrink-0"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Xem Email đã gửi</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500">
              Chọn 1 học viên ở danh sách bên trái để duyệt và gửi báo cáo.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

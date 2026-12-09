import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GraduationCap,
  Mail,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ActiveCourseRecord,
  CheckpointMilestoneStudent,
  ClassProgramType,
  DEFAULT_ACTIVE_COURSES_SHEET_ID,
  RawIngestionDataset,
  analyzeCheckpointMilestones,
  fetchAndSyncActiveCourses,
  getSavedClassProgramTypeMap,
  loadActiveCoursesCache,
  loadRawIngestionDataset,
  parseUploadedRawFiles,
  saveAppProgress,
  saveClassProgramType,
  saveRawIngestionDataset,
  syncRawDataToHubDataset,
} from '../services/rawIngestion';
import {
  getLarkWebhookUrl,
  sendLarkEarlyAlertNotification,
  EarlyAlertItem,
} from '../services/larkNotifier';
import { CheckpointKey, ReportRecord, SheetDataset, StudentRecord } from '../types/lj';
import {
  ProjectSheetConfig,
  computeCoachingPerWeek,
  extractGoogleSheetId,
  loadProjectRegistry,
  saveProjectRegistry,
  syncEnabledProjectsFromSheets,
  synthesizeMilestoneFeedbackWithGemini,
} from '../services/projectRegistry';
import { inferHonorific } from '../utils/formatters';

interface RawDataIngestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPushToast?: (type: 'success' | 'error' | 'info', message: string) => void;
  currentDataset?: SheetDataset;
  onSyncToHub?: (updatedDataset: SheetDataset) => void;
  onOpenPortal?: (student: StudentRecord, cp: CheckpointKey) => void;
  onOpenOutreach?: (report: ReportRecord) => void;
}

export const RawDataIngestionModal: React.FC<RawDataIngestionModalProps> = ({
  isOpen,
  onClose,
  onPushToast,
  currentDataset,
  onSyncToHub,
  onOpenPortal,
  onOpenOutreach,
}) => {
  const [dataset, setDataset] = useState<RawIngestionDataset>(() => loadRawIngestionDataset());
  const [activeTab, setActiveTab] = useState<'projects' | 'alerts' | 'milestones' | 'upload'>('projects');
  const [projects, setProjects] = useState<ProjectSheetConfig[]>(() => loadProjectRegistry());
  const [isSyncingProjects, setIsSyncingProjects] = useState(false);
  const [newProjCode, setNewProjCode] = useState('');
  const [newProjName, setNewProjName] = useState('');
  const [newProjUrl, setNewProjUrl] = useState('');
  const [synthesizingKey, setSynthesizingKey] = useState<string | null>(null);
  const [alertFilter, setAlertFilter] = useState<'all' | 'cp1' | 'cp2' | 'cp3'>('all');
  const [milestoneFilter, setMilestoneFilter] = useState<'all' | 'cp1' | 'cp2' | 'cp3'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSyncingHub, setIsSyncingHub] = useState(false);
  const [isSyncingActiveSheet, setIsSyncingActiveSheet] = useState(false);
  const [activeCourses, setActiveCourses] = useState<ActiveCourseRecord[]>(() => loadActiveCoursesCache().data);
  const [activeCoursesSyncedAt, setActiveCoursesSyncedAt] = useState<string>(() => loadActiveCoursesCache().syncedAt);
  const [appProgressInputs, setAppProgressInputs] = useState<Record<string, string>>({});

  const handleSyncActiveSheet = async (silent = false) => {
    setIsSyncingActiveSheet(true);
    try {
      const res = await fetchAndSyncActiveCourses(DEFAULT_ACTIVE_COURSES_SHEET_ID, 'active');
      setActiveCourses(res.data);
      setActiveCoursesSyncedAt(res.syncedAt);
      if (!silent) {
        onPushToast?.(
          'success',
          `Đã đồng bộ ${res.count} dòng từ Google Sheet tab "active" (Cột K: RS/No app · Cột L: Teaching · Cột M: Coaching · Cột N: Total week)${res.fromCache ? ' [Cache]' : ''}.`
        );
      }
    } catch (err) {
      if (!silent) {
        onPushToast?.('error', `Lỗi sync Google Sheet tab "active": ${err instanceof Error ? err.message : String(err)}`);
      }
    } finally {
      setIsSyncingActiveSheet(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      handleSyncActiveSheet(true);
    }
  }, [isOpen]);

  const milestones = useMemo(
    () => analyzeCheckpointMilestones(dataset, activeCourses),
    [dataset, activeCourses]
  );

  if (!isOpen) return null;

  const handleToggleProject = (id: string) => {
    const updated = projects.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p));
    setProjects(updated);
    saveProjectRegistry(updated);
  };

  const handleAddProject = () => {
    const sheetId = extractGoogleSheetId(newProjUrl);
    if (!newProjCode.trim() || !sheetId) {
      onPushToast?.('error', 'Vui lòng nhập Mã Project (vd: DHV) và link Google Sheet hợp lệ.');
      return;
    }
    const code = newProjCode.trim().toUpperCase();
    const newItem: ProjectSheetConfig = {
      id: `proj-${code.toLowerCase()}-${Date.now()}`,
      code,
      name: newProjName.trim() || `${code} Project`,
      sheetUrl: newProjUrl.trim().startsWith('http')
        ? newProjUrl.trim()
        : `https://docs.google.com/spreadsheets/d/${sheetId}/edit`,
      sheetId,
      enabled: true,
    };
    const updated = [...projects, newItem];
    setProjects(updated);
    saveProjectRegistry(updated);
    setNewProjCode('');
    setNewProjName('');
    setNewProjUrl('');
    onPushToast?.('success', `Đã thêm Project ${code} vào danh sách theo dõi.`);
  };

  const handleRemoveProject = (id: string) => {
    const updated = projects.filter((p) => p.id !== id);
    setProjects(updated);
    saveProjectRegistry(updated);
  };

  const handleSyncEnabledProjects = async () => {
    setIsSyncingProjects(true);
    try {
      await handleSyncActiveSheet(true);
      const res = await syncEnabledProjectsFromSheets(projects);
      setProjects(res.updatedProjects);
      setDataset(res.dataset);
      const summary = `Đã đồng bộ ${res.syncedCount} Project đang bật: ${res.dataset.classAttendance.length} Class Attendance · ${res.dataset.coachAttendance.length} Coach · ${res.dataset.teacherFeedback.length} Teach FB · ${res.dataset.coachFeedback.length} Coach FB.`;
      onPushToast?.(
        res.failedProjects.length > 0 ? 'info' : 'success',
        res.failedProjects.length > 0 ? `${summary} (Lỗi: ${res.failedProjects.join(', ')})` : summary
      );
    } catch (err) {
      onPushToast?.('error', err instanceof Error ? err.message : String(err));
    } finally {
      setIsSyncingProjects(false);
    }
  };

  const handleSynthesizeMilestone = async (st: CheckpointMilestoneStudent) => {
    const cp: CheckpointKey = st.isShortCourse
      ? 'CP1'
      : st.alertCheckpoint ||
        (st.checkpointType === 'CP2_DONE' || (st.classSessionCurrent >= 10 && st.classSessionCurrent < 17)
          ? 'CP2'
          : st.checkpointType === 'CP3_DONE' || st.classSessionCurrent >= 17
            ? 'CP3'
            : 'CP1');
    const rowKey = `${st.studentId}_${st.classId}_${cp}`;
    setSynthesizingKey(rowKey);
    try {
      const matchedActive = activeCourses.find(
        (ac) => ac.classId.toUpperCase().trim() === st.classId.toUpperCase().trim()
      );
      const coachingPerWeek = computeCoachingPerWeek(
        matchedActive,
        st.coachSessionTotal,
        st.totalWeeks,
        st.programType
      );
      const synth = await synthesizeMilestoneFeedbackWithGemini({
        studentId: st.studentId,
        studentName: st.studentName,
        honorific: inferHonorific(st.studentName),
        classCode: st.classId,
        level: st.studyLevel || 'CEFR-B1',
        checkpoint: cp,
        coachingPerWeek,
        dataset,
      });
      onPushToast?.(
        'success',
        `🤖 Đã tổng hợp AI ${cp} (VI & EN) cho ${st.studentName}: Teach Lesson ${synth.teachingLessonRange} (${synth.teachCount} buổi) + Coach Lesson ${synth.coachingLessonRange} (${synth.coachCount} buổi · ${synth.coachingPerWeek} buổi/tuần).`
      );
    } catch (err) {
      onPushToast?.('error', `Lỗi tổng hợp AI: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setSynthesizingKey(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    setIsProcessing(true);
    try {
      const updated = await parseUploadedRawFiles(files, dataset);
      setDataset({ ...updated });
      onPushToast?.('success', `Đã nạp thành công ${files.length} file và tự động đồng bộ Cột H (Total) & Cột I (Current)!`);
    } catch (err) {
      console.error(err);
      onPushToast?.('error', `Lỗi đọc file: ${String(err)}`);
    } finally {
      setIsProcessing(false);
      e.target.value = '';
    }
  };

  const handleReloadDefault = () => {
    try {
      localStorage.removeItem('axcela_raw_ingestion_dataset_v1');
      const classData = require('../data/rawClassAttendance.json') || [];
      const coachData = require('../data/rawCoachAttendance.json') || [];
      const teacherData = require('../data/rawTeacherFeedback.json') || [];
      const newDs: RawIngestionDataset = {
        classAttendance: classData,
        coachAttendance: coachData,
        coachFeedback: [],
        teacherFeedback: teacherData,
        lastUpdated: new Date().toISOString(),
      };
      saveRawIngestionDataset(newDs);
      setDataset(newDs);
      onPushToast?.('success', 'Đã làm mới dữ liệu chuẩn: Cột H (Total Session: 10, 12, 20, 21, 24) và Cột I (Current Session)!');
    } catch (e) {
      onPushToast?.('error', 'Không thể nạp dữ liệu mẫu');
    }
  };

  const handleSaveAppProgress = (classId: string, val: string) => {
    setAppProgressInputs((prev) => ({ ...prev, [classId]: val }));
    saveAppProgress(classId, val);
  };

  const handleToggleClassType = (classId: string, newType: ClassProgramType) => {
    saveClassProgramType(classId, newType);
    setDataset((prev) => ({ ...prev }));
    onPushToast?.(
      'success',
      `Đã chuyển kiểu lớp ${classId} sang: ${
        newType === 'App'
          ? '📱 Lớp App (RS: GV, HLV & App)'
          : newType === 'Cam'
          ? '🎓 Lớp Cam (GV & HLV)'
          : '🏢 Lớp Nội bộ'
      }`
    );
  };

  const handleSyncToMainHub = () => {
    setIsSyncingHub(true);
    try {
      const baseHub = currentDataset || { students: [], reports: [] };
      const updated = syncRawDataToHubDataset(dataset, baseHub);
      if (onSyncToHub) {
        onSyncToHub(updated);
      }
      onPushToast?.('success', `⚡ Đã đồng bộ thành công ${updated.students.length} học viên & lớp học sang Hub Báo cáo và Email!`);
    } catch (err) {
      console.error(err);
      onPushToast?.('error', 'Có lỗi khi đồng bộ dữ liệu vào Hub Báo cáo.');
    } finally {
      setIsSyncingHub(false);
    }
  };

  const handleOpenStudentPortal = (st: CheckpointMilestoneStudent) => {
    if (!onOpenPortal) {
      onPushToast?.('info', `Mở Báo cáo cho học viên ${st.studentName} (${st.classId})`);
      return;
    }
    const cp: CheckpointKey = st.isShortCourse
      ? 'CP1'
      : st.alertCheckpoint ||
        (st.checkpointType === 'CP2_DONE' || (st.classSessionCurrent >= 10 && st.classSessionCurrent < 17)
          ? 'CP2'
          : st.checkpointType === 'CP3_DONE' || st.classSessionCurrent >= 17
            ? 'CP3'
            : 'CP1');
    const student: StudentRecord = {
      studentId: st.studentId,
      fullName: st.studentName,
      email: st.studentEmail || '',
      level: st.studyLevel || 'CEFR-B1',
      program: st.programType === 'Cam' ? 'Cam' : st.programType === 'Internal' ? 'Internal' : 'App',
      startDate: st.startDate,
      currentWeek: st.classSessionCurrent,
      totalWeek: st.totalWeeks || st.classSessionTotal,
      fAttended: st.classSessionCurrent,
      fRemain: Math.max(0, st.classSessionTotal - st.classSessionCurrent),
      fTotal: st.classSessionTotal,
      cAttended: st.coachAttended,
      cRemain: Math.max(0, st.coachSessionTotal - st.coachAttended),
      cTotal: st.coachSessionTotal,
      appCompleted: parseInt(st.appProgress, 10) || 0,
      appTarget: st.programType === 'App' ? 204 : 0,
      picEmail: 'academicteam@axcelavietnam.com',
      folderUrl: '',
      classCode: st.classId,
      checkpoints: {},
    };
    onOpenPortal(student, cp);
    onClose();
  };

  const handleOpenOutreach = (st: CheckpointMilestoneStudent) => {
    if (!onOpenOutreach) {
      onPushToast?.('info', `Soạn Email/Zalo cho ${st.studentName} (${st.classId})`);
      return;
    }
    const cp: CheckpointKey = st.isShortCourse
      ? 'CP1'
      : st.alertCheckpoint ||
        (st.checkpointType === 'CP2_DONE' || (st.classSessionCurrent >= 10 && st.classSessionCurrent < 17)
          ? 'CP2'
          : st.checkpointType === 'CP3_DONE' || st.classSessionCurrent >= 17
            ? 'CP3'
            : 'CP1');
    const report: ReportRecord = {
      reportId: `${st.studentId}_${st.classId}_${cp}`,
      studentId: st.studentId,
      fullName: st.studentName,
      email: st.studentEmail || '',
      level: st.studyLevel || 'CEFR-B1',
      checkpoint: cp,
      qcStatus: 'Ready for QC',
      folderLink: '',
      driveHtmlLink: '',
      webLink: `/axcela-report/${st.studentId}-${st.classId}-${cp}`,
      zaloMsg: '',
      emailStatus: 'Not Sent',
      zaloStatus: 'Pending',
    };
    onOpenOutreach(report);
    onClose();
  };

  const mapStudentToAlertItem = (st: CheckpointMilestoneStudent): EarlyAlertItem => ({
    studentName: st.studentName,
    classId: st.classId,
    className: st.className,
    studyLevel: st.studyLevel,
    classAttendanceRatio: st.classAttendanceRatio,
    coachingRatio: st.coachingRatio,
    coachingPct: st.coachingPct,
    currentSession: st.classSessionCurrent,
    totalSession: st.classSessionTotal,
    alertCheckpoint: st.alertCheckpoint,
    checkpointLabel: st.checkpointLabel,
  });

  const handleSendLarkAlertSingle = async (st: CheckpointMilestoneStudent) => {
    const webhook = getLarkWebhookUrl();
    if (!webhook) {
      onPushToast?.('error', 'Chưa cấu hình Lark Webhook URL. Vui lòng vào Cài đặt cấu hình Lark.');
      return;
    }

    const item = mapStudentToAlertItem(st);
    const res = await sendLarkEarlyAlertNotification([item], webhook);
    if (res.success) {
      onPushToast?.('success', `Đã bắn cảnh báo ${st.alertCheckpoint || 'Checkpoint'} cho ${st.studentName} đến nhóm Lark!`);
    } else {
      onPushToast?.('error', res.message);
    }
  };

  const handleSendAllAlertsLark = async (targetGroup: 'all' | 'cp1' | 'cp2' | 'cp3') => {
    const webhook = getLarkWebhookUrl();
    if (!webhook) {
      onPushToast?.('error', 'Chưa có Lark Webhook URL. Vui lòng kiểm tra lại cấu hình.');
      return;
    }

    let list = milestones.allAlerts;
    if (targetGroup === 'cp1') list = milestones.cp1Alert;
    else if (targetGroup === 'cp2') list = milestones.cp2Alert;
    else if (targetGroup === 'cp3') list = milestones.cp3Alert;

    if (list.length === 0) {
      onPushToast?.('info', `Không có học viên nào ở nhóm được chọn`);
      return;
    }

    const items = list.map(mapStudentToAlertItem);
    const res = await sendLarkEarlyAlertNotification(items, webhook);
    if (res.success) {
      onPushToast?.('success', `Đã gửi cảnh báo sớm ${items.length} học viên tới nhóm Lark thành công!`);
    } else {
      onPushToast?.('error', res.message);
    }
  };

  const filteredAlerts = milestones.allAlerts.filter((st) => {
    if (alertFilter === 'cp1' && st.alertCheckpoint !== 'CP1' && st.classSessionCurrent !== 5) return false;
    if (alertFilter === 'cp2' && st.alertCheckpoint !== 'CP2' && st.classSessionCurrent !== 10) return false;
    if (alertFilter === 'cp3' && st.alertCheckpoint !== 'CP3' && st.classSessionCurrent !== 17) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        st.studentName.toLowerCase().includes(q) ||
        st.classId.toLowerCase().includes(q) ||
        st.className.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const filteredMilestones = milestones.allMilestones.filter((st) => {
    if (milestoneFilter === 'cp1' && st.checkpointType !== 'CP1_DONE') return false;
    if (milestoneFilter === 'cp2' && st.checkpointType !== 'CP2_DONE') return false;
    if (milestoneFilter === 'cp3' && st.checkpointType !== 'CP3_DONE') return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        st.studentName.toLowerCase().includes(q) ||
        st.classId.toLowerCase().includes(q) ||
        st.className.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white flex items-center justify-between border-b border-slate-700">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-white tracking-tight">
                  Quản lý Dữ liệu Thô &amp; Cột mốc Checkpoint
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-slate-950">
                  Cột K · Sắp: 5·10·17 | Làm: 6·11·18
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-sky-500/20 text-sky-200 border border-sky-400/30">
                  Tab active: {activeCourses.length} lớp
                  {activeCoursesSyncedAt ? ` · ${new Date(activeCoursesSyncedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}` : ''}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Import <strong className="text-white">.xlsx</strong> (tab <strong className="text-white">Class Attendance</strong> Cột K = Completed) · &ge;20w: 5/6, 10/11, 17/18 | &lt;20w: 5 (sắp) / 6 (làm)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSyncActiveSheet(false)}
              disabled={isSyncingActiveSheet}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white shadow-xs flex items-center gap-1.5 cursor-pointer transition-all border border-sky-400/40 disabled:opacity-50"
              title="Đồng bộ trực tiếp Google Sheet tab active (Cột K, L, M, N)"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingActiveSheet ? 'animate-spin' : ''}`} />
              <span>{isSyncingActiveSheet ? 'Đang sync active...' : 'Sync Sheet Active'}</span>
            </button>
            <button
              type="button"
              onClick={handleSyncToMainHub}
              disabled={isSyncingHub}
              className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs flex items-center gap-1.5 cursor-pointer transition-all border border-emerald-400/40 disabled:opacity-50"
              title="Đồng bộ toàn bộ lớp học, số buổi điểm danh, coaching và feedback vào Master Tracker và Email bên trang chủ"
            >
              <Zap className={`w-3.5 h-3.5 ${isSyncingHub ? 'animate-spin' : ''}`} />
              <span>{isSyncingHub ? 'Đang đồng bộ...' : '⚡ Đồng bộ vào Báo cáo Hub'}</span>
            </button>
            <button
              type="button"
              onClick={handleReloadDefault}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Reset dữ liệu từ file chuẩn (Cột H = Total Session, Cột I = Current Session)"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Cột H Chuẩn</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab switcher bar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* TAB 0: DỰ ÁN GOOGLE SHEET (MULTI-PROJECT) */}
            <button
              type="button"
              onClick={() => setActiveTab('projects')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 cursor-pointer transition-all ${
                activeTab === 'projects'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <FolderOpen className="w-3.5 h-3.5" />
              <span>📁 Dự án Sheet (STR, PBL...)</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'projects' ? 'bg-emerald-900 text-white' : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {projects.filter((p) => p.enabled).length}/{projects.length}
              </span>
            </button>

            {/* TAB 1: CẢNH BÁO SỚM */}
            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 cursor-pointer transition-all ${
                activeTab === 'alerts'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>🔔 Sắp tới (Cột K = 5 · 10 · 17)</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'alerts' ? 'bg-amber-800 text-white' : 'bg-amber-100 text-amber-800'
                }`}
              >
                {milestones.allAlerts.length}
              </span>
            </button>

            {/* TAB 2: CÁC CỘT MỐC ĐẠT CHUẨN */}
            <button
              type="button"
              onClick={() => setActiveTab('milestones')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 cursor-pointer transition-all ${
                activeTab === 'milestones'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Cột mốc Làm CP (Cột K = 6 · 11 · 18)</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'milestones' ? 'bg-indigo-800 text-white' : 'bg-indigo-100 text-indigo-800'
                }`}
              >
                {milestones.allMilestones.length}
              </span>
            </button>

            {/* TAB 3: UPLOAD */}
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg flex items-center gap-2 cursor-pointer transition-all ${
                activeTab === 'upload'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload .xlsx (Dự phòng)</span>
            </button>
          </div>

          {/* Quick tab summary badges */}
          <div className="flex items-center gap-2 text-xs">
            <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
              Class: <b>{dataset.classAttendance.length}</b>
            </span>
            <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 font-medium">
              Coach: <b>{dataset.coachAttendance.length}</b>
            </span>
            <span className="px-2 py-0.5 rounded bg-purple-50 border border-purple-200 text-purple-800 font-medium">
              Teach FB: <b>{dataset.teacherFeedback.length}</b>
            </span>
            <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 font-medium">
              Coach FB: <b>{dataset.coachFeedback.length}</b>
            </span>
          </div>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-100/60">
          {/* TAB 1: CẢNH BÁO SỚM (CỘT I = 5, 10, 17) */}
          {activeTab === 'alerts' && (
            <div className="space-y-4">
              <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border border-amber-200/80 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-lg bg-amber-500 text-white shrink-0 mt-0.5">
                    <Bell className="w-5 h-5 animate-bounce" />
                  </div>
                  <div>
                    <h4 className="font-bold text-amber-950 text-sm">
                      Phát hiện {milestones.allAlerts.length} học viên ở các mốc cảnh báo trước Checkpoint (Cột I = 5 · 10 · 17)
                    </h4>
                    <p className="text-xs text-amber-900 mt-1 leading-relaxed">
                      • <b>Cột I = 5</b>: Chuẩn bị <b>Checkpoint 1</b> (Buổi 6) · {milestones.cp1Alert.length} học viên<br />
                      • <b>Cột I = 10</b>: Chuẩn bị <b>Checkpoint 2 Midterm</b> (Buổi 11/12 đánh giá 4 kỹ năng) · {milestones.cp2Alert.length} học viên<br />
                      • <b>Cột I = 17</b>: Chuẩn bị <b>Checkpoint 3 Final</b> (Buổi 18/24) · {milestones.cp3Alert.length} học viên
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSendAllAlertsLark(alertFilter)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-amber-600 hover:bg-amber-700 text-white shadow-xs cursor-pointer transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>
                      Gửi {alertFilter === 'all' ? `tất cả (${milestones.allAlerts.length})` : `${alertFilter.toUpperCase()} (${filteredAlerts.length})`} qua Lark Bot
                    </span>
                  </button>
                </div>
              </div>

              {/* Sub-filter chips and search */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 shadow-xs">
                  <button
                    type="button"
                    onClick={() => setAlertFilter('all')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                      alertFilter === 'all' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Tất cả ({milestones.allAlerts.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlertFilter('cp1')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                      alertFilter === 'cp1' ? 'bg-amber-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    CP1 (Cột I = 5) ({milestones.cp1Alert.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlertFilter('cp2')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                      alertFilter === 'cp2' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    CP2 Midterm (Cột I = 10) ({milestones.cp2Alert.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAlertFilter('cp3')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg cursor-pointer transition-colors ${
                      alertFilter === 'cp3' ? 'bg-purple-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    CP3 Final (Cột I = 17) ({milestones.cp3Alert.length})
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo học viên, mã lớp..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-amber-500 w-60 bg-white"
                  />
                </div>
              </div>

              {filteredAlerts.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-xl border border-slate-200 text-slate-500">
                  <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-500 mb-2" />
                  <p className="font-semibold text-slate-700">Hiện không có học viên nào ở mốc lọc đã chọn</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Upload file Excel hoặc TSV mới để hệ thống tự động quét và cảnh báo.
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="py-2.5 px-3">Học viên &amp; Lớp</th>
                          <th className="py-2.5 px-3">Level &amp; Ngày KG</th>
                          <th className="py-2.5 px-3 text-center">
                            Class Attendance
                            <div className="text-[10px] font-normal text-slate-500">(Cột I/H)</div>
                          </th>
                          <th className="py-2.5 px-3 text-center">
                            Coaching
                            <div className="text-[10px] font-normal text-slate-500">(K+L)/H</div>
                          </th>
                          <th className="py-2.5 px-3">Trạng thái Cảnh báo</th>
                          <th className="py-2.5 px-3 text-right">Thao tác</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAlerts.map((st) => {
                          const cpType = st.alertCheckpoint || (st.classSessionCurrent === 5 ? 'CP1' : st.classSessionCurrent === 10 ? 'CP2' : 'CP3');
                          const badgeClass =
                            cpType === 'CP1'
                              ? 'bg-amber-100 text-amber-800 border-amber-300'
                              : cpType === 'CP2'
                              ? 'bg-indigo-100 text-indigo-800 border-indigo-300'
                              : 'bg-purple-100 text-purple-800 border-purple-300';
                          const badgeLabel =
                            cpType === 'CP1'
                              ? '🔔 Chuẩn bị CP1 (Next: Buổi 6)'
                              : cpType === 'CP2'
                              ? '🔔 Chuẩn bị CP2 (Next: Buổi 11/12 Midterm)'
                              : '🔔 Chuẩn bị CP3 (Next: Buổi 18 Final)';

                          return (
                            <tr key={`${st.studentId}_${st.classId}`} className="hover:bg-amber-50/40 transition-colors">
                              <td className="py-3 px-3">
                                <div className="font-bold text-slate-900 flex items-center gap-2">
                                  <span>{st.studentName}</span>
                                  {st.hasMultipleClasses && (
                                    <span
                                      className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200"
                                      title={`Học viên có ${st.totalClasses} lớp đang theo dõi; các lớp được xếp liền kề nhau để quản lý thuận tiện`}
                                    >
                                      📌 Lớp {st.classIndex}/{st.totalClasses}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[12px] font-semibold text-slate-800 mt-0.5" title="Tên và mã nhãn lớp đầy đủ">
                                  🏷️ {st.classLabel}
                                </div>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1 font-mono text-[11px]">
                                  <span className="px-1.5 py-0.5 rounded font-bold bg-slate-100 text-slate-700 border border-slate-200" title="Mã học viên (Student ID)">
                                    HV: {st.studentId}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded font-bold bg-sky-50 text-sky-800 border border-sky-200" title="Mã lớp học (Class ID)">
                                    Lớp: {st.classId}
                                  </span>
                                </div>
                                {/* Bộ tick chọn nhanh kiểu lớp */}
                                <div className="mt-1.5 flex items-center gap-1">
                                  <span className="text-[10px] font-semibold text-slate-400 mr-0.5">Kiểu lớp:</span>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleClassType(st.classId, 'App')}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer border ${
                                      st.programType === 'App'
                                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                    title="Lớp gồm 3 thành phần: Teacher, Coach, và App Rosetta Stone (RS)"
                                  >
                                    📱 App (RS)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleClassType(st.classId, 'Cam')}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer border ${
                                      st.programType === 'Cam'
                                        ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                    title="Lớp Cambridge chỉ học Teacher và Coach, không có App"
                                  >
                                    🎓 Cam
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleClassType(st.classId, 'Internal')}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer border ${
                                      st.programType === 'Internal'
                                        ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                    }`}
                                    title="Lớp nội bộ team đưa ra (interview, test trình độ)"
                                  >
                                    🏢 Internal
                                  </button>
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <span className="px-2 py-0.5 rounded font-semibold text-[11px] bg-slate-100 text-slate-700">
                                  {st.studyLevel}
                                </span>
                                <div className="text-[11px] text-slate-400 mt-0.5">{st.startDate}</div>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <span className="font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded border border-slate-200 font-mono">
                                  {st.classAttendanceRatio} buổi
                                </span>
                              </td>
                              <td className="py-3 px-3 text-center">
                                <div className="font-semibold text-slate-800">{st.coachingRatio} buổi</div>
                                <div className="text-[10px] text-slate-500">
                                  {st.coachingPct}% ({st.coachAttended} dự · {st.coachAbsent} vắng)
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeClass}`}>
                                  {badgeLabel}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenStudentPortal(st)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-300 cursor-pointer transition-colors"
                                    title="Mở Báo cáo tương ứng với lớp học này"
                                  >
                                    <Eye className="w-3 h-3" />
                                    <span>Báo cáo</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenOutreach(st)}
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-300 cursor-pointer transition-colors"
                                    title="Soạn Email / Zalo cho học viên lớp này"
                                  >
                                    <Mail className="w-3 h-3" />
                                    <span>Tin nhắn</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleSendLarkAlertSingle(st)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 cursor-pointer transition-colors"
                                    title="Bắn thông báo cảnh báo sớm lên nhóm Lark"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>Báo Lark</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CÁC CỘT MỐC CHECKPOINT (BUỔI 6 · 11/12 · >=18) */}
          {activeTab === 'milestones' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMilestoneFilter('all')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg cursor-pointer ${
                      milestoneFilter === 'all'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Tất cả mốc ({milestones.allMilestones.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMilestoneFilter('cp1')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg cursor-pointer ${
                      milestoneFilter === 'cp1'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Mốc CP1 ({milestones.cp1Done.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMilestoneFilter('cp2')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg cursor-pointer ${
                      milestoneFilter === 'cp2'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Mốc CP2 Midterm ({milestones.cp2Done.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setMilestoneFilter('cp3')}
                    className={`px-3 py-1 text-xs font-bold rounded-lg cursor-pointer ${
                      milestoneFilter === 'cp3'
                        ? 'bg-purple-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Mốc CP3 Final ({milestones.cp3Done.length})
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo học viên, mã lớp..."
                    className="pl-8 pr-3 py-1 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-sky-500 w-56 bg-slate-50"
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs text-slate-700">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Học viên &amp; Lớp</th>
                        <th className="py-2.5 px-3">Cột mốc</th>
                        <th className="py-2.5 px-3 text-center">
                          Teacher Attendance
                          <div className="text-[10px] font-normal text-slate-500">(Cột I/H)</div>
                        </th>
                        <th className="py-2.5 px-3 text-center">
                          Coaching
                          <div className="text-[10px] font-normal text-slate-500">(K+L)/H</div>
                        </th>
                        <th className="py-2.5 px-3">App Progress (Nhập trực tiếp)</th>
                        <th className="py-2.5 px-3">Teacher Feedback</th>
                        <th className="py-2.5 px-3 text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredMilestones.map((st) => (
                        <tr key={`${st.studentId}_${st.classId}`} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-3">
                            <div className="font-bold text-slate-900 flex items-center gap-2">
                              <span>{st.studentName}</span>
                              {st.hasMultipleClasses && (
                                <span
                                  className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200"
                                  title={`Học viên có ${st.totalClasses} lớp đang theo dõi; các lớp được xếp liền kề nhau để quản lý thuận tiện`}
                                >
                                  📌 Lớp {st.classIndex}/{st.totalClasses}
                                </span>
                              )}
                            </div>
                            <div className="text-[12px] font-semibold text-slate-800 mt-0.5" title="Tên và mã nhãn lớp đầy đủ">
                              🏷️ {st.classLabel}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 font-mono text-[11px]">
                              <span className="px-1.5 py-0.5 rounded font-bold bg-slate-100 text-slate-700 border border-slate-200" title="Mã học viên (Student ID)">
                                HV: {st.studentId}
                              </span>
                              <span className="px-1.5 py-0.5 rounded font-bold bg-sky-50 text-sky-800 border border-sky-200" title="Mã lớp học (Class ID)">
                                Lớp: {st.classId}
                              </span>
                              <span className="text-slate-500 font-sans">{st.className}</span>
                            </div>
                            {/* Bộ tick chọn nhanh kiểu lớp */}
                            <div className="mt-1.5 flex items-center gap-1">
                              <span className="text-[10px] font-semibold text-slate-400 mr-0.5">Kiểu lớp:</span>
                              <button
                                type="button"
                                onClick={() => handleToggleClassType(st.classId, 'App')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer border ${
                                  st.programType === 'App'
                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                                title="Lớp gồm 3 thành phần: Teacher, Coach, và App Rosetta Stone (RS)"
                              >
                                📱 App (RS)
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleClassType(st.classId, 'Cam')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer border ${
                                  st.programType === 'Cam'
                                    ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                                title="Lớp Cambridge chỉ học Teacher và Coach, không có App"
                              >
                                🎓 Cam
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleClassType(st.classId, 'Internal')}
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all cursor-pointer border ${
                                  st.programType === 'Internal'
                                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                                }`}
                                title="Lớp nội bộ team đưa ra (interview, test trình độ)"
                              >
                                🏢 Internal
                              </button>
                            </div>
                            <span className="text-[10px] text-slate-400 mt-1 block">{st.studyLevel}</span>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                st.checkpointType === 'CP1_DONE'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : st.checkpointType === 'CP2_DONE'
                                  ? 'bg-indigo-100 text-indigo-800'
                                  : 'bg-purple-100 text-purple-800'
                              }`}
                            >
                              {st.checkpointType.replace('_DONE', '')}
                            </span>
                            <div className="text-[11px] text-slate-500 mt-1">{st.checkpointLabel}</div>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className="font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded border border-slate-200 font-mono">
                              {st.classAttendanceRatio} buổi
                            </span>
                          </td>
                          <td className="py-3 px-3 text-center">
                            <div className="font-bold text-sky-800">{st.coachingRatio} buổi</div>
                            <div className="text-[10px] text-slate-500">
                              {st.coachingPct}% ({st.coachAttended} dự · {st.coachAbsent} vắng)
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            {st.programType === 'App' ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  defaultValue={st.appProgress}
                                  placeholder="VD: 140/320"
                                  onChange={(e) => handleSaveAppProgress(st.classId, e.target.value)}
                                  className="w-24 px-2 py-1 text-xs rounded border border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-emerald-500 bg-white"
                                />
                                <span className="text-[10px] text-slate-400">tự lưu</span>
                              </div>
                            ) : st.programType === 'Cam' ? (
                              <span
                                className="inline-flex items-center px-2 py-1 rounded bg-slate-100 text-slate-500 font-medium text-[11px] border border-slate-200"
                                title="Lớp Cam chỉ track Teacher và Coach, không có App"
                              >
                                Không có App (Cam)
                              </span>
                            ) : (
                              <span
                                className="inline-flex items-center px-2 py-1 rounded bg-purple-50 text-purple-700 font-medium text-[11px] border border-purple-200"
                                title="Lớp nội bộ team Axcela (Interview / Test)"
                              >
                                Lớp Nội bộ
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 max-w-xs">
                            {st.latestTeacherFeedback ? (
                              <div className="text-[11px] line-clamp-2 text-slate-600" title={st.latestTeacherFeedback.strengths}>
                                <b>L{st.latestTeacherFeedback.lesson}:</b> {st.latestTeacherFeedback.strengths}
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">Chưa có feedback bài học</span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleSynthesizeMilestone(st)}
                                disabled={synthesizingKey !== null}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-indigo-50 text-indigo-800 hover:bg-indigo-100 border border-indigo-300 cursor-pointer transition-colors disabled:opacity-50"
                                title="Dùng Gemini AI tổng hợp riêng các buổi Teach Feedback + Coach Feedback trong chặng này thành 5 tiêu chí song ngữ VI & EN"
                              >
                                <Sparkles className={`w-3 h-3 ${synthesizingKey?.startsWith(`${st.studentId}_${st.classId}_`) ? 'animate-spin' : ''}`} />
                                <span>{synthesizingKey?.startsWith(`${st.studentId}_${st.classId}_`) ? 'Đang AI...' : 'AI Tổng hợp'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenStudentPortal(st)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-300 cursor-pointer transition-colors"
                                title="Mở Báo cáo tương ứng với lớp học này"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Báo cáo</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenOutreach(st)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-300 cursor-pointer transition-colors"
                                title="Soạn Email / Zalo cho học viên lớp này"
                              >
                                <Mail className="w-3 h-3" />
                                <span>Tin nhắn</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSendLarkAlertSingle(st)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 cursor-pointer transition-colors"
                                title="Bắn thông báo lên nhóm Lark"
                              >
                                <Send className="w-3 h-3" />
                                <span>Lark</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 0: MULTI-PROJECT GOOGLE SHEETS REGISTRY */}
          {activeTab === 'projects' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold text-emerald-950">
                    Quản lý Link Google Sheet theo từng Project (Chạy Learning Journey: ON/OFF)
                  </h4>
                  <p className="text-xs text-emerald-800 leading-relaxed">
                    Tick bật những Project có làm <strong>Learning Journey</strong> để tự động kéo 4 tab (<code>Class Attendance</code>, <code>Coach Attendance</code>, <code>Teach Feedback</code>, <code>Coach Feedback</code>).
                    Khi tổng hợp AI: <strong>CP1</strong> lấy Teach <code>1→6</code> &amp; Coach <code>1→6×k</code>; <strong>CP2</strong> lấy Teach <code>7→11</code>; <strong>CP3</strong> lấy Teach <code>12→18</code> (<code>k</code> = số buổi Coach/tuần từ tab <code>active</code>).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSyncEnabledProjects}
                  disabled={isSyncingProjects}
                  className="shrink-0 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-700 hover:bg-emerald-600 text-white shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isSyncingProjects ? 'animate-spin' : ''}`} />
                  <span>
                    {isSyncingProjects
                      ? 'Đang kéo dữ liệu các Project...'
                      : `⚡ Sync ${projects.filter((p) => p.enabled).length} Project đang bật`}
                  </span>
                </button>
              </div>

              {/* Project List Table */}
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4">Chạy Portal</th>
                      <th className="py-2.5 px-3">Project</th>
                      <th className="py-2.5 px-3">Link Google Sheet</th>
                      <th className="py-2.5 px-3">4 Tab đã kéo</th>
                      <th className="py-2.5 px-4 text-right">Xóa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {projects.map((proj) => (
                      <tr key={proj.id} className={proj.enabled ? 'bg-white' : 'bg-slate-50/70 opacity-70'}>
                        <td className="py-3 px-4">
                          <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={proj.enabled}
                              onChange={() => handleToggleProject(proj.id)}
                              className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                            />
                            <span className={`font-bold text-[11px] ${proj.enabled ? 'text-emerald-700' : 'text-slate-400'}`}>
                              {proj.enabled ? 'ON' : 'OFF'}
                            </span>
                          </label>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{proj.code}</div>
                          <div className="text-[11px] text-slate-500">{proj.name}</div>
                        </td>
                        <td className="py-3 px-3">
                          <a
                            href={proj.sheetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-700 hover:underline font-mono text-[11px]"
                          >
                            <span>{proj.sheetId.slice(0, 18)}...</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          {proj.lastSyncedAt && (
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              Sync: {new Date(proj.lastSyncedAt).toLocaleString('vi-VN')}
                            </div>
                          )}
                          {proj.lastError && (
                            <div className="text-[10px] text-rose-600 font-semibold mt-0.5">
                              ⚠️ {proj.lastError}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          {proj.lastCounts ? (
                            <div className="flex flex-wrap gap-1 text-[10px] font-mono">
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                Class: {proj.lastCounts.classAttendance}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200">
                                Coach: {proj.lastCounts.coachAttendance}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200">
                                TeachFB: {proj.lastCounts.teachFeedback}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                                CoachFB: {proj.lastCounts.coachFeedback}
                              </span>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-400 italic">Chưa sync</span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveProject(proj.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Xóa Project này khỏi danh sách"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Add new Project form */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="text-xs font-bold text-slate-800">Thêm Project Google Sheet mới</div>
                <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    value={newProjCode}
                    onChange={(e) => setNewProjCode(e.target.value)}
                    placeholder="Mã (vd: DHV, ANX...)"
                    className="md:col-span-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    placeholder="Tên Project (vd: De Heus Vietnam)"
                    className="md:col-span-3 rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newProjUrl}
                    onChange={(e) => setNewProjUrl(e.target.value)}
                    placeholder="Dán link Google Sheet (https://docs.google.com/spreadsheets/d/...)"
                    className="md:col-span-5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono focus:border-sky-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddProject}
                    className="md:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm Project</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: UPLOAD */}
          {activeTab === 'upload' && (
            <div className="space-y-6">
              <div className="border-2 border-dashed border-slate-300 rounded-2xl p-8 bg-white text-center hover:border-sky-500 hover:bg-sky-50/20 transition-all">
                <input
                  type="file"
                  id="raw-file-upload-input"
                  multiple
                  accept=".xlsx,.xls,.tsv,.csv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <label htmlFor="raw-file-upload-input" className="cursor-pointer block space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600 shadow-xs">
                    <Upload className="w-7 h-7" />
                  </div>
                  <div>
                    <span className="text-sm font-bold text-slate-800 hover:text-sky-600">
                      Chọn hoặc kéo thả các file Excel (.xlsx), TSV hoặc CSV
                    </span>
                    <p className="text-xs text-slate-400 mt-1">
                      Hệ thống tự động phân loại tab: <b>Teaching Attendance</b> (Cột H: Total, Cột I: Current), <b>Coaching Attendance</b>, <b>Teacher Feedback</b>
                    </p>
                  </div>
                </label>
              </div>

              {/* Status & Tab Roster */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">Teaching Attendance</span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800">
                      {dataset.classAttendance.length} dòng
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Khóa Cột H (Total Session: 10, 12, 20, 21, 24), Cột I (Current Session: 5, 10, 17 báo động CP1/CP2/CP3), Cột J (Remain).
                  </p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">Coaching Attendance</span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-sky-100 text-sky-800">
                      {dataset.coachAttendance.length} dòng
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Đọc tiến độ phản xạ 1-1: Cột K (Attended), Cột L (Absent), Cột H (Total Coaching).
                  </p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600">Teacher's Feedback</span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-100 text-purple-800">
                      {dataset.teacherFeedback.length} nhận xét
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Đọc nhận xét chi tiết theo Lesson (Strengths, Grammar, Pronunciation, Vocabulary).
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            Cập nhật lần cuối: <b>{new Date(dataset.lastUpdated || Date.now()).toLocaleTimeString('vi-VN')} {new Date(dataset.lastUpdated || Date.now()).toLocaleDateString('vi-VN')}</b>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 text-xs font-bold rounded-lg bg-slate-900 hover:bg-slate-800 text-white shadow-xs cursor-pointer transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

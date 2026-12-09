import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  Check,
  ClipboardPlus,
  Copy,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  Search,
  Upload,
} from 'lucide-react';
import { CheckpointKey, StudentRecord } from '../types/lj';
import { MASTER_SHEET_URL, TEACHER_FEEDBACK_FORM_URL } from '../data/mockData';
import {
  getCheckpointEligibility,
  inferHonorific,
  isCambridgeProgram,
} from '../utils/formatters';
import {
  fetchAndSyncActiveCourses,
  loadActiveCoursesCache,
  loadRawIngestionDataset,
  parseUploadedRawFiles,
  syncRawDataToHubDataset,
} from '../services/rawIngestion';
import {
  WEEKLY_DISPATCH_META,
  WeeklyDispatchEntry,
  WeeklyDispatchStatus,
  buildStudentDispatchKey,
  computeDueWeekIsoForStudent,
  formatWeekShortStart,
  getCurrentWeekMondayIso,
  loadWeeklyDispatchMap,
  saveWeeklyDispatchEntry,
  subscribeWeeklyDispatchChanges,
} from '../services/weeklyDispatchService';
import { DispatchStatusFilter, WeekFilterMode, WeeklyFilterBar } from './WeeklyFilterBar';

interface MasterTrackerViewProps {
  students: StudentRecord[];
  onImportMasterStudents: (imported: StudentRecord[]) => void;
  onPreviewStudentPortal: (studentId: string, checkpoint: CheckpointKey) => void;
  onOpenAddEvaluation: () => void;
  onOpenStudentDirectory?: () => void;
  onNotify: (tone: 'success' | 'info' | 'warning' | 'error', msg: string) => void;
}

type DueFilter = 'all' | 'action_needed' | 'upcoming' | 'all_done';

function parseCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseMasterTextToStudents(rawText: string): StudentRecord[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const firstLine = lines[0];
  const delimiter = firstLine.includes('\t') ? '\t' : ',';
  const headers = parseCsvLine(firstLine, delimiter).map((h) => h.toLowerCase());

  const findCol = (keywords: string[]) =>
    headers.findIndex((h) => keywords.some((k) => h.includes(k)));

  const idxId = findCol(['student id', 'mã hv', 'ma hv', 'id']);
  const idxName = findCol(['full name', 'họ tên', 'ho ten', 'student name', 'name']);
  const idxLevel = findCol(['level', 'study level', 'trình độ']);
  const idxProgram = findCol(['program', 'chương trình', 'track']);
  const idxWeek = findCol(['completed week', 'current week', 'tuần hiện tại', 'tuần']);
  const idxTotalWeek = findCol(['total week', 'tổng tuần']);
  const idxFAtt = findCol(['foundation attended', 'f attended', 'f_att']);
  const idxFRem = findCol(['foundation remain', 'f remain', 'f_rem']);
  const idxCAtt = findCol(['coaching attended', 'c attended', 'c_att']);
  const idxCRem = findCol(['coaching remain', 'c remain', 'c_rem']);
  const idxAppTarget = findCol(['app target']);
  const idxAppComp = findCol(['app completed', 'app_comp']);
  const idxEmail = findCol(['email', 'mail']);
  const idxStart = findCol(['start date', 'khai giảng']);
  const idxNextAction = findCol(['next action', 'note']);

  if (idxId === -1 && idxName === -1) {
    const isDirectData = lines.some((l) => /^C-\d+/i.test(l));
    if (isDirectData) {
      const results: StudentRecord[] = [];
      for (let r = 0; r < lines.length; r++) {
        const line = lines[r];
        const delim = line.includes('\t') ? '\t' : ',';
        const cols = parseCsvLine(line, delim);
        if (cols.length < 3 || !/^C-\d+/i.test(cols[0])) continue;

        const sid = cols[0].toUpperCase();
        let fullName = cols[1] && cols[2] ? `${cols[1]} ${cols[2]}`.trim() : cols[1];
        if (cols[7] && (!fullName || fullName.length < 2)) fullName = cols[7];
        const level = cols[6] || 'CEFR-B1';
        const classCode = cols[4] || '';
        const startDate = cols[8] || '';
        const email = (cols[9] && cols[9].includes('@')) ? cols[9] : '';

        results.push({
          studentId: sid,
          fullName: fullName.replace(/^N\s*-\s*/i, '').trim(),
          email,
          level,
          program: isCambridgeProgram('', level) ? 'Cam' : 'App',
          startDate,
          currentWeek: 1,
          totalWeek: 24,
          fAttended: 0,
          fRemain: 24,
          fTotal: 24,
          cAttended: 0,
          cRemain: 72,
          cTotal: 72,
          appCompleted: 0,
          appTarget: isCambridgeProgram('', level) ? 0 : 160,
          picEmail: 'academicteam@axcelavietnam.com',
          folderUrl: '',
          classCode,
          nextAction: cols[3] || '',
          masterSource: 'Imported CSV',
          checkpoints: {},
        });
      }
      return results;
    }
    return [];
  }

  const toNum = (val: string | undefined, fb = 0) => {
    const clean = (val || '').split('/')[0].replace(/[^\d.-]/g, '');
    const n = Number(clean);
    return Number.isFinite(n) && clean !== '' ? Math.round(n) : fb;
  };

  const results: StudentRecord[] = [];
  for (let r = 1; r < lines.length; r++) {
    const cols = parseCsvLine(lines[r], delimiter);
    const sid = (idxId !== -1 ? cols[idxId] : '') || `IMP-${r}`;
    const fullName = (idxName !== -1 ? cols[idxName] : '').replace(/^N\s*-\s*/i, '').trim();
    if (!fullName || fullName.toLowerCase() === 'full name') continue;

    const level = (idxLevel !== -1 ? cols[idxLevel] : '') || 'CEFR-B1';
    const program = (idxProgram !== -1 ? cols[idxProgram] : '') || (level.toUpperCase().includes('A1') ? 'Cam' : 'App');
    const fAtt = toNum(idxFAtt !== -1 ? cols[idxFAtt] : '', 0);
    const fRem = toNum(idxFRem !== -1 ? cols[idxFRem] : '', 24 - fAtt);
    const cAtt = toNum(idxCAtt !== -1 ? cols[idxCAtt] : '', 0);
    const cRem = toNum(idxCRem !== -1 ? cols[idxCRem] : '', 72 - cAtt);
    const appTarget = toNum(idxAppTarget !== -1 ? cols[idxAppTarget] : '', isCambridgeProgram(program, level) ? 0 : 160);
    const appCompRaw = idxAppComp !== -1 ? cols[idxAppComp] || '' : '';
    const appComp = toNum(appCompRaw, 0);
    const totalWeek = toNum(idxTotalWeek !== -1 ? cols[idxTotalWeek] : '', 24) || 24;
    const currentWeek = toNum(idxWeek !== -1 ? cols[idxWeek] : '', fAtt || 1);

    results.push({
      studentId: sid.trim(),
      fullName,
      email: (idxEmail !== -1 ? cols[idxEmail] : '') || '',
      level,
      program,
      startDate: (idxStart !== -1 ? cols[idxStart] : '') || '',
      currentWeek,
      totalWeek,
      fAttended: fAtt,
      fRemain: Math.max(0, fRem),
      fTotal: Math.max(fAtt, fAtt + Math.max(0, fRem)) || 24,
      cAttended: cAtt,
      cRemain: Math.max(0, cRem),
      cTotal: Math.max(cAtt, cAtt + Math.max(0, cRem)) || 72,
      appCompleted: appComp,
      appTarget,
      picEmail: 'academicteam@axcelavietnam.com',
      folderUrl: '',
      nextAction: idxNextAction !== -1 ? cols[idxNextAction] || '' : '',
      masterSource: 'Imported CSV',
      checkpoints: {},
    });
  }
  return results;
}

export const MasterTrackerView: React.FC<MasterTrackerViewProps> = ({
  students,
  onImportMasterStudents,
  onPreviewStudentPortal,
  onOpenAddEvaluation,
  onOpenStudentDirectory,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [dueFilter, setDueFilter] = useState<DueFilter>('action_needed');
  const [weekMode, setWeekMode] = useState<WeekFilterMode>('all');
  const [selectedWeekIso, setSelectedWeekIso] = useState<string>(() => getCurrentWeekMondayIso());
  const [dispatchStatusFilter, setDispatchStatusFilter] = useState<DispatchStatusFilter>('all');
  const [dispatchMap, setDispatchMap] = useState<Record<string, WeeklyDispatchEntry>>(() =>
    loadWeeklyDispatchMap()
  );
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [pasteContent, setPasteContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return subscribeWeeklyDispatchChanges(() => {
      setDispatchMap(loadWeeklyDispatchMap());
    });
  }, []);

  const enriched = useMemo(() => {
    const now = new Date();
    return students
      .map((st) => {
        const eligibility = getCheckpointEligibility(st);
        const dispatchKey = buildStudentDispatchKey(st, eligibility.nextCp || 'CP3');
        const saved = dispatchMap[dispatchKey];
        const dueWeekIso = computeDueWeekIsoForStudent(st, eligibility, now, saved);
        const dispatchStatus: WeeklyDispatchStatus = saved?.status || 'not_sent';
        return {
          student: st,
          eligibility,
          dispatchKey,
          dueWeekIso,
          dispatchStatus,
          dispatchUpdatedAt: saved?.updatedAt || '',
        };
      })
      .sort((a, b) => {
        const rank = (s: string) =>
          s === 'overdue' ? 0 : s === 'due' ? 1 : s === 'upcoming' ? 2 : s === 'on_track' ? 3 : 4;
        const diff = rank(a.eligibility.status) - rank(b.eligibility.status);
        if (diff !== 0) return diff;
        return b.student.currentWeek - a.student.currentWeek;
      });
  }, [students, dispatchMap]);

  const counts = useMemo(() => {
    const actionNeeded = enriched.filter(
      (x) => x.eligibility.status === 'overdue' || x.eligibility.status === 'due'
    ).length;
    const upcoming = enriched.filter((x) => x.eligibility.status === 'upcoming').length;
    const allDone = enriched.filter((x) => x.eligibility.status === 'all_done').length;
    return { total: enriched.length, actionNeeded, upcoming, allDone };
  }, [enriched]);

  const weekScopedRows = useMemo(() => {
    if (weekMode === 'all') return enriched;
    return enriched.filter((row) => row.dueWeekIso === selectedWeekIso);
  }, [enriched, weekMode, selectedWeekIso]);

  const weeklyCounts = useMemo(() => {
    let notSent = 0;
    let sent = 0;
    let sendLater = 0;
    let pendingUpdate = 0;
    weekScopedRows.forEach((r) => {
      if (r.dispatchStatus === 'sent') sent++;
      else if (r.dispatchStatus === 'send_later') sendLater++;
      else if (r.dispatchStatus === 'pending_update') pendingUpdate++;
      else notSent++;
    });
    return {
      totalInWeek: weekScopedRows.length,
      notSent,
      sent,
      sendLater,
      pendingUpdate,
    };
  }, [weekScopedRows]);

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return weekScopedRows.filter(({ student, eligibility, dispatchStatus }) => {
      if (dispatchStatusFilter !== 'all' && dispatchStatus !== dispatchStatusFilter) {
        return false;
      }
      if (dueFilter === 'action_needed' && eligibility.status !== 'overdue' && eligibility.status !== 'due') {
        return false;
      }
      if (dueFilter === 'upcoming' && eligibility.status !== 'upcoming') return false;
      if (dueFilter === 'all_done' && eligibility.status !== 'all_done') return false;
      if (!q) return true;
      return (
        student.fullName.toLowerCase().includes(q) ||
        student.studentId.toLowerCase().includes(q) ||
        (student.classCode || '').toLowerCase().includes(q) ||
        student.level.toLowerCase().includes(q)
      );
    });
  }, [weekScopedRows, dispatchStatusFilter, dueFilter, searchQuery]);

  const handleChangeDispatchStatus = (
    dispatchKey: string,
    status: WeeklyDispatchStatus,
    dueWeekIso: string,
    studentName: string
  ) => {
    const updated = saveWeeklyDispatchEntry(dispatchKey, status, dueWeekIso);
    setDispatchMap({ ...updated });
    onNotify('success', `Đã cập nhật "${studentName}" -> ${WEEKLY_DISPATCH_META[status].label}.`);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lowerName = file.name.toLowerCase();

    try {
      if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls')) {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const hasClassAttendanceTab = workbook.SheetNames.some((s) => {
          const n = s.toLowerCase();
          return (
            (n.includes('class') && n.includes('attend')) ||
            (n.includes('teach') && n.includes('attend')) ||
            n === 'class attendance' ||
            n === 'teaching attendance'
          );
        });

        if (hasClassAttendanceTab) {
          // Đảm bảo đã có dữ liệu tab `active` mới nhất để đối chiếu Cột K/L/M/N
          if (loadActiveCoursesCache().data.length === 0) {
            await fetchAndSyncActiveCourses().catch(() => {});
          }
          const updatedRaw = await parseUploadedRawFiles([file], loadRawIngestionDataset());
          const syncedHub = syncRawDataToHubDataset(updatedRaw, { students, reports: [] });
          if (syncedHub.students.length > 0) {
            onImportMasterStudents(syncedHub.students);
            onNotify(
              'success',
              `Đã import file Excel "${file.name}" (tab Class Attendance · Cột K Completed Foundation) và đối chiếu ${syncedHub.students.length} lớp với tab active.`
            );
            e.target.value = '';
            return;
          }
        }

        // Fallback: đọc sheet đầu tiên dưới dạng bảng Master
        const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
        const csvText = XLSX.utils.sheet_to_csv(firstSheet);
        const parsed = parseMasterTextToStudents(csvText);
        if (parsed.length === 0) {
          onNotify(
            'warning',
            'Không đọc được tab Class Attendance hoặc cột Student ID / Full Name trong file Excel.'
          );
        } else {
          onImportMasterStudents(parsed);
          onNotify('success', `Đã nhập ${parsed.length} học viên từ file Excel ${file.name} & tính lịch Checkpoint.`);
        }
      } else {
        const text = await file.text();
        const parsed = parseMasterTextToStudents(text);
        if (parsed.length === 0) {
          onNotify(
            'warning',
            'Không đọc được cột Student ID / Full Name trong file CSV. Hãy kiểm tra hàng tiêu đề hoặc dán trực tiếp từ Excel/Sheet.'
          );
        } else {
          onImportMasterStudents(parsed);
          onNotify('success', `Đã nhập ${parsed.length} học viên từ file ${file.name} & tính lịch Checkpoint.`);
        }
      }
    } catch (err) {
      onNotify('error', `Lỗi đọc file ${file.name}: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      e.target.value = '';
    }
  };

  const handlePasteImport = () => {
    const parsed = parseMasterTextToStudents(pasteContent);
    if (parsed.length === 0) {
      onNotify(
        'warning',
        'Dữ liệu dán chưa có hàng tiêu đề chuẩn (cần có ít nhất cột Student ID hoặc Full Name).'
      );
      return;
    }
    onImportMasterStudents(parsed);
    onNotify('success', `Đã cập nhật ${parsed.length} học viên từ bảng Master vừa dán.`);
    setPasteContent('');
    setShowPasteBox(false);
  };

  const handleCopyTeacherReminder = async (student: StudentRecord, nextCp: CheckpointKey | null) => {
    const honorific = inferHonorific(student.fullName, student.gender);
    const cpLabel = nextCp || 'CP';
    const text =
      `Dạ nhờ thầy/cô thực hiện đánh giá ${cpLabel} cho học viên ${honorific} ${student.fullName} (${student.studentId} · ${student.level} · Tuần ${student.currentWeek}/${student.totalWeek}) và submit vào Teacher's Feedback Form giúp Axcela team nhé ạ:\n${TEACHER_FEEDBACK_FORM_URL}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(student.studentId);
      setTimeout(() => setCopiedId((prev) => (prev === student.studentId ? null : prev)), 1800);
      onNotify('success', `Đã copy tin nhắn nhắc GV đánh giá ${cpLabel} cho ${student.fullName}.`);
    } catch {
      onNotify('info', text);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-4">
      {/* Where to input Master Data + Direct Upload/Sheet Actions */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="font-display text-sm font-bold text-slate-900">
            Tiến độ Master &amp; Danh sách đến hạn Checkpoint ({counts.total} học viên đang học)
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>Cách cập nhật file Master xuất ra:</strong> (1) Dán trực tiếp vào tab{' '}
            <code className="font-mono-num bg-slate-100 px-1 rounded">Master</code> hoặc{' '}
            <code className="font-mono-num bg-slate-100 px-1 rounded">Project Tracking</code> trên Google Sheet để tự đồng bộ, hoặc (2) Upload nhanh file{' '}
            <code className="font-mono-num bg-slate-100 px-1 rounded">.xlsx</code> (có tab <code className="font-mono-num bg-slate-100 px-1 rounded">Class Attendance</code> Cột K) /{' '}
            <code className="font-mono-num bg-slate-100 px-1 rounded">.csv</code> ngay tại đây.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv,.tsv,.txt"
            onChange={handleFilePick}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Excel/CSV (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPasteBox((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Dán từ Excel/Sheet</span>
          </button>
          {onOpenStudentDirectory && (
            <button
              type="button"
              onClick={onOpenStudentDirectory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 text-xs font-semibold text-emerald-800 cursor-pointer shadow-xs transition-colors"
            >
              <GraduationCap className="w-3.5 h-3.5 text-emerald-700" />
              <span>Danh bạ Học viên &amp; Email</span>
            </button>
          )}
          <a
            href={MASTER_SHEET_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            <span>Mở Tab Master</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </section>

      {showPasteBox && (
        <section className="rounded-xl border border-sky-200 bg-sky-50/50 p-4 space-y-2.5">
          <div className="text-xs font-semibold text-slate-800">
            Copy toàn bộ vùng bảng từ Excel / Master CSV (bao gồm dòng tiêu đề: Student ID, Full Name, Study Level, Completed Weeks / Current Week, Foundation Attended, Coaching Attended, App Completed...) rồi dán vào đây:
          </div>
          <textarea
            rows={5}
            value={pasteContent}
            onChange={(e) => setPasteContent(e.target.value)}
            placeholder="Student ID	Full Name	Study Level	Completed Weeks	Foundation Attended	Coaching Attended	App Completed..."
            className="w-full rounded-lg border border-slate-300 bg-white p-3 text-xs font-mono-num text-slate-900 focus:border-sky-500 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPasteBox(false)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handlePasteImport}
              className="rounded-lg bg-sky-600 hover:bg-sky-700 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              Nhập &amp; Tính lịch Checkpoint
            </button>
          </div>
        </section>
      )}

      {/* Weekly Filter & Live Today Clock Bar */}
      <WeeklyFilterBar
        mode={weekMode}
        selectedWeekMondayIso={selectedWeekIso}
        statusFilter={dispatchStatusFilter}
        counts={weeklyCounts}
        onChangeMode={(m) => {
          setWeekMode(m);
          if (m === 'week') setDueFilter('all');
        }}
        onChangeWeek={(iso) => {
          setSelectedWeekIso(iso);
          setDueFilter('all');
        }}
        onChangeStatusFilter={setDispatchStatusFilter}
      />

      {/* Filter Bar + Table */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 text-xs">
            {(
              [
                { id: 'action_needed', label: 'Cần làm CP ngay', count: counts.actionNeeded },
                { id: 'upcoming', label: 'Sắp đến hạn', count: counts.upcoming },
                { id: 'all', label: 'Tất cả học viên', count: counts.total },
                { id: 'all_done', label: 'Đủ 3 chặng', count: counts.allDone },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDueFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  dueFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}{' '}
                <span className="font-mono-num tabular-nums opacity-75">({tab.count})</span>
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã HV, tên, level..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 py-1.5 text-xs text-slate-900 focus:bg-white focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pl-4 pr-2">Học viên</th>
                <th className="py-2.5 px-2.5">Tuần lộ trình</th>
                <th className="py-2.5 px-2.5">F / C / App</th>
                <th className="py-2.5 px-2.5">Đã hoàn thành</th>
                <th className="py-2.5 px-2.5">Cần làm Checkpoint</th>
                <th className="py-2.5 px-2.5">Lượt tuần &amp; Trạng thái gửi</th>
                <th className="py-2.5 pr-4 pl-2 text-right">Hành động</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Không có học viên nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                visibleRows.map(({ student, eligibility, dispatchKey, dueWeekIso, dispatchStatus }) => {
                  const statusTone =
                    eligibility.status === 'overdue'
                      ? 'text-rose-700 font-bold'
                      : eligibility.status === 'due'
                      ? 'text-amber-700 font-bold'
                      : eligibility.status === 'upcoming'
                      ? 'text-sky-700 font-semibold'
                      : eligibility.status === 'all_done'
                      ? 'text-emerald-700 font-semibold'
                      : 'text-slate-600 font-medium';

                  const latestDoneCp =
                    eligibility.completedCps[eligibility.completedCps.length - 1] || 'CP1';
                  const isCopied = copiedId === student.studentId;
                  const studentRowKey = student.classCode ? `${student.studentId}_${student.classCode}` : student.studentId;

                  return (
                    <tr key={studentRowKey} className="hover:bg-slate-50">
                      <td className="py-2.5 pl-4 pr-2 align-top">
                        <div className="font-semibold text-slate-900">{student.fullName}</div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px] font-mono-num text-slate-600">
                          <span className="font-bold text-slate-800">{student.studentId}</span>
                          {student.classCode && (
                            <span className="px-1.5 py-0.2 rounded bg-sky-50 text-sky-800 font-bold border border-sky-200">
                              {student.classCode}
                            </span>
                          )}
                          <span>· {student.level} · {student.program || 'App'}</span>
                          {student.masterSource && <span className="opacity-75">· {student.masterSource}</span>}
                        </div>
                        {student.nextAction && (
                          <div className="text-[11px] text-slate-500 line-clamp-1 max-w-xs mt-0.5">
                            {student.nextAction}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 align-top font-mono-num tabular-nums">
                        <div className="font-semibold text-slate-800">
                          Tuần {student.currentWeek}/{student.totalWeek} ({eligibility.progressPct}%)
                        </div>
                        <div className="mt-1 h-1.5 w-24 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              eligibility.status === 'overdue'
                                ? 'bg-rose-600'
                                : eligibility.status === 'due'
                                ? 'bg-amber-500'
                                : 'bg-sky-600'
                            }`}
                            style={{ width: `${Math.min(100, eligibility.progressPct)}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-2.5 font-mono-num tabular-nums text-slate-700 whitespace-nowrap align-top">
                        {student.fAttended}/{student.fTotal} · {student.cAttended}/{student.cTotal} ·{' '}
                        {student.appTarget > 0
                          ? `${student.appCompleted}/${student.appTarget}`
                          : 'Cam'}
                      </td>
                      <td className="py-2.5 px-2.5 font-mono-num align-top">
                        {eligibility.completedCps.length > 0 ? (
                          <span className="font-semibold text-emerald-700">
                            {eligibility.completedCps.join(' · ')} ✓
                          </span>
                        ) : (
                          <span className="text-slate-400">Chưa có CP</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2.5 align-top">
                        <div className={statusTone}>{eligibility.label}</div>
                        <div className="text-[11px] text-slate-500">{eligibility.reason}</div>
                      </td>
                      <td className="py-2.5 px-2.5 align-top">
                        <div className="text-[10px] font-mono-num text-slate-500 mb-1">
                          Tuần {formatWeekShortStart(dueWeekIso)}
                        </div>
                        <select
                          value={dispatchStatus}
                          onChange={(e) =>
                            handleChangeDispatchStatus(
                              dispatchKey,
                              e.target.value as WeeklyDispatchStatus,
                              dueWeekIso,
                              student.fullName
                            )
                          }
                          className={`rounded-md border px-2 py-1 text-[11px] cursor-pointer focus:outline-none focus:ring-1 focus:ring-sky-500 ${WEEKLY_DISPATCH_META[dispatchStatus].selectClass}`}
                        >
                          <option value="not_sent">⬜ Chưa gửi</option>
                          <option value="sent">✅ Đã gửi</option>
                          <option value="send_later">🕒 Gửi sau</option>
                          <option value="pending_update">⏳ Pending update KQ</option>
                        </select>
                      </td>
                      <td className="py-2.5 pr-4 pl-2 text-right align-top">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {eligibility.nextCp && (
                            <button
                              type="button"
                              onClick={() => handleCopyTeacherReminder(student, eligibility.nextCp)}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                                isCopied
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                  : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                              }`}
                            >
                              {isCopied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                              <span>{isCopied ? 'Copied' : `Nhắc GV ${eligibility.nextCp}`}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={onOpenAddEvaluation}
                            title="Nhập nhanh điểm CP cho học viên"
                            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 cursor-pointer"
                          >
                            <ClipboardPlus className="w-3 h-3" />
                            <span>Log</span>
                          </button>
                          {eligibility.completedCps.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onPreviewStudentPortal(student.studentId, latestDoneCp)}
                              title="Xem Báo cáo học viên"
                              className="p-1 text-slate-500 hover:text-sky-700 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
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
    </div>
  );
};

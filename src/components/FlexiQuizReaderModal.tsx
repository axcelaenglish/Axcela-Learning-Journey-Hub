import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileCheck,
  FileCode,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GraduationCap,
  HelpCircle,
  Key,
  Mail,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  fetchFlexiQuizCacheFromServer,
  FlexiQuizResult,
  FlexiQuizScannedEmailLog,
  FlexiQuizSkillType,
  getSavedFlexiQuizEmailLogs,
  getSavedFlexiQuizResults,
  gradeWritingWithAi,
  mergeFlexiQuizResultsByStudent,
  parseFlexiQuizContent,
  saveFlexiQuizEmailLogs,
  saveFlexiQuizResults,
  saveFlexiQuizStateToServer,
  syncFlexiQuizFromGmail,
  uploadAndParseFlexiQuizFile,
} from '../services/flexiQuizService';

interface FlexiQuizReaderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPushToast?: (type: 'success' | 'error' | 'info', message: string) => void;
}

export const FlexiQuizReaderModal: React.FC<FlexiQuizReaderModalProps> = ({
  isOpen,
  onClose,
  onPushToast,
}) => {
  const [email, setEmail] = useState('axcelavietnam2022@gmail.com');
  const [appPassword, setAppPassword] = useState('qtif mjyp kkur reft');
  const [isSyncingEmail, setIsSyncingEmail] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [results, setResults] = useState<FlexiQuizResult[]>(() => getSavedFlexiQuizResults());
  const [emailLogs, setEmailLogs] = useState<FlexiQuizScannedEmailLog[]>(() => getSavedFlexiQuizEmailLogs());
  const [scanLimit, setScanLimit] = useState<number>(100);
  const [lastInboxTotal, setLastInboxTotal] = useState<number | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [emailLogSkillFilter, setEmailLogSkillFilter] = useState<'all' | FlexiQuizSkillType>('all');
  const [activeTab, setActiveTab] = useState<'results' | 'email_logs' | 'connect' | 'upload_pdf'>(() =>
    getSavedFlexiQuizResults().length > 0 ? 'results' : getSavedFlexiQuizEmailLogs().length > 0 ? 'email_logs' : 'connect'
  );
  const [selectedResult, setSelectedResult] = useState<FlexiQuizResult | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedWritingId, setCopiedWritingId] = useState<string | null>(null);
  const [gradingWritingId, setGradingWritingId] = useState<string | null>(null);
  const [isBatchGrading, setIsBatchGrading] = useState(false);
  const isAutoSyncingRef = useRef(false);

  const persistAllState = useCallback(
    (nextResults: FlexiQuizResult[], nextLogs: FlexiQuizScannedEmailLog[]) => {
      setResults(nextResults);
      setEmailLogs(nextLogs);
      saveFlexiQuizResults(nextResults);
      saveFlexiQuizEmailLogs(nextLogs);
      void saveFlexiQuizStateToServer(nextResults, nextLogs);
    },
    []
  );

  // Tự động chấm bài viết Writing bằng Gemini AI theo chuẩn khảo thí Cambridge
  const autoGradeResults = async (items: FlexiQuizResult[]): Promise<FlexiQuizResult[]> => {
    return Promise.all(
      items.map(async (item) => {
        if (
          !item.writingSubmission ||
          item.writingSubmission.length < 20 ||
          item.writingSubmission.includes('Chưa bóc tách') ||
          item.writingScale
        ) {
          return item;
        }
        try {
          const aiRes = await gradeWritingWithAi({
            studentName: item.studentName,
            targetLevel: item.targetLevel || 'B1',
            writingPrompt: item.writingPrompt,
            writingSubmission: item.writingSubmission,
          });
          if (aiRes.success && typeof aiRes.scaleScore === 'number') {
            return {
              ...item,
              writingSubmission:
                aiRes.cleanedStudentEssay && aiRes.cleanedStudentEssay.trim().length >= 20
                  ? aiRes.cleanedStudentEssay.trim()
                  : item.writingSubmission,
              writingCorrect: aiRes.rawScore,
              writingTotal: aiRes.maxScore,
              writingScale: aiRes.scaleScore,
              writingCefr: aiRes.cefrLevel,
              writingFeedback: {
                rawScore: aiRes.rawScore || 0,
                maxScore: aiRes.maxScore || 40,
                wordCount: aiRes.wordCount,
                cleanedStudentEssay: aiRes.cleanedStudentEssay,
                levelJustification: aiRes.levelJustification,
                criteriaBreakdown: aiRes.criteriaBreakdown,
                annotatedQuotes: aiRes.annotatedQuotes,
                strengths: aiRes.strengths || '',
                improvements: aiRes.improvements || '',
                detailedFeedback: aiRes.detailedFeedback || '',
              },
            };
          }
        } catch (e) {
          console.warn('Auto-grade writing error for', item.studentName, e);
        }
        return item;
      })
    );
  };

  const handleGradeWriting = async (item: FlexiQuizResult) => {
    if (!item.writingSubmission || item.writingSubmission.length < 15) {
      onPushToast?.('error', 'Chưa có nội dung bài viết Writing để chấm.');
      return;
    }

    setGradingWritingId(item.id);
    try {
      const res = await gradeWritingWithAi({
        studentName: item.studentName,
        targetLevel: item.targetLevel || 'B1',
        writingPrompt: item.writingPrompt,
        writingSubmission: item.writingSubmission,
      });

      if (res.success && typeof res.scaleScore === 'number') {
        const updatedItem: FlexiQuizResult = {
          ...item,
          writingSubmission:
            res.cleanedStudentEssay && res.cleanedStudentEssay.trim().length >= 20
              ? res.cleanedStudentEssay.trim()
              : item.writingSubmission,
          writingCorrect: res.rawScore,
          writingTotal: res.maxScore,
          writingScale: res.scaleScore,
          writingCefr: res.cefrLevel,
          writingFeedback: {
            rawScore: res.rawScore || 0,
            maxScore: res.maxScore || 40,
            wordCount: res.wordCount,
            cleanedStudentEssay: res.cleanedStudentEssay,
            levelJustification: res.levelJustification,
            criteriaBreakdown: res.criteriaBreakdown,
            annotatedQuotes: res.annotatedQuotes,
            strengths: res.strengths || '',
            improvements: res.improvements || '',
            detailedFeedback: res.detailedFeedback || '',
          },
        };

        const newResults = results.map((r) => (r.id === item.id ? updatedItem : r));
        persistAllState(newResults, emailLogs);
        if (selectedResult?.id === item.id) {
          setSelectedResult(updatedItem);
        }
        onPushToast?.(
          'success',
          `Gemini đã chấm xong bài Writing cho ${item.studentName}: Scale ${res.scaleScore} (${res.cefrLevel})!`
        );
      } else {
        onPushToast?.('error', res.message || 'Không thể chấm bài Writing.');
      }
    } catch (e) {
      onPushToast?.('error', `Lỗi chấm bài: ${String(e)}`);
    } finally {
      setGradingWritingId(null);
    }
  };

  const handleBatchGradeAllPending = async () => {
    setIsBatchGrading(true);
    try {
      const graded = await autoGradeResults(results);
      persistAllState(graded, emailLogs);
      onPushToast?.('success', 'Đã tự động chấm điểm xong toàn bộ bài viết Writing bằng Gemini AI!');
    } catch (e) {
      onPushToast?.('error', `Lỗi chấm bài tự động: ${String(e)}`);
    } finally {
      setIsBatchGrading(false);
    }
  };

  const parseRawEmailsToLogsAndResults = useCallback((rawList: any[]) => {
    const scannedLogs: FlexiQuizScannedEmailLog[] = [];
    const rawResults: FlexiQuizResult[] = rawList.map((item: any, idx: number) => {
      const combined = (item.bodyText || '') + '\n' + (item.pdfText || '');
      const parsed = parseFlexiQuizContent(combined, item.subject || '');
      parsed.source = 'email';
      if (item.date) {
        parsed.date = new Date(item.date).toLocaleDateString('vi-VN');
      }

      const hasValidWriting = Boolean(
        parsed.writingSubmission &&
          parsed.writingSubmission.length > 20 &&
          !parsed.writingSubmission.includes('Chưa bóc tách')
      );

      let scoreSummary = '—';
      if (typeof parsed.readingCorrect === 'number') {
        scoreSummary = `Reading: ${parsed.readingCorrect}/${parsed.readingTotal || 32}${parsed.percentage ? ` (${parsed.percentage})` : ''}`;
      } else if (typeof parsed.listeningCorrect === 'number') {
        scoreSummary = `Listening: ${parsed.listeningCorrect}/${parsed.listeningTotal || 25}${parsed.percentage ? ` (${parsed.percentage})` : ''}`;
      } else if (hasValidWriting) {
        scoreSummary = `Có bài viết Writing (${parsed.writingSubmission.length} ký tự)`;
      } else if (parsed.percentage) {
        scoreSummary = parsed.percentage;
      }

      scannedLogs.push({
        uid: String(item.uid || idx),
        subject: item.subject || '(Không tiêu đề)',
        from: item.from || '',
        date: item.date ? new Date(item.date).toLocaleString('vi-VN') : parsed.date,
        studentName: parsed.studentName,
        studentEmail: parsed.studentEmail,
        detectedSkill: parsed.detectedSkill || 'Unknown',
        targetLevel: parsed.targetLevel || 'B1',
        scoreSummary,
        hasWritingSubmission: hasValidWriting,
        status: parsed.studentEmail || parsed.studentName !== 'Học viên FlexiQuiz' ? 'parsed' : 'missing_student',
      });

      return parsed;
    });
    return { scannedLogs, rawResults };
  }, []);

  const handleSyncGmail = useCallback(
    async (opts?: { silent?: boolean; forceFull?: boolean }) => {
      const silent = Boolean(opts?.silent);
      const forceFull = Boolean(opts?.forceFull);
      if (!email || !appPassword) {
        if (!silent) onPushToast?.('error', 'Vui lòng nhập email và mật khẩu (hoặc Mật khẩu ứng dụng).');
        return;
      }
      if (isAutoSyncingRef.current) return;
      isAutoSyncingRef.current = true;
      setIsSyncingEmail(true);

      try {
        const res = await syncFlexiQuizFromGmail({ email, appPassword, limit: scanLimit, forceFull });
        if (res.success && res.data) {
          setLastInboxTotal(typeof res.totalMatchedInInbox === 'number' ? res.totalMatchedInInbox : res.data.length);
          if (res.lastSyncedAt) setLastSyncedAt(res.lastSyncedAt);

          const newCount = typeof res.newCount === 'number' ? res.newCount : res.data.length;

          // Nếu không có email mới và đã có kết quả lưu sẵn -> không cần parse/chấm lại
          if (!forceFull && newCount === 0 && results.length > 0 && emailLogs.length > 0) {
            if (!silent) {
              onPushToast?.(
                'info',
                `Hòm thư đã cập nhật mới nhất (${emailLogs.length} email · ${results.length} học viên đang được lưu sẵn, chưa có email mới).`
              );
            }
            return;
          }

          const sourceList = forceFull || results.length === 0 ? res.data : res.newEmails || res.data;
          const { scannedLogs: incomingLogs, rawResults: incomingResults } =
            parseRawEmailsToLogsAndResults(sourceList);

          // Hợp nhất log email mới lên đầu, giữ nguyên log cũ (dedupe theo uid)
          const mergedLogMap = new Map<string, FlexiQuizScannedEmailLog>();
          for (const l of incomingLogs) mergedLogMap.set(l.uid, l);
          if (!forceFull) {
            for (const l of emailLogs) {
              if (!mergedLogMap.has(l.uid)) mergedLogMap.set(l.uid, l);
            }
          }
          const mergedLogs = Array.from(mergedLogMap.values());

          // Gộp các email kỹ năng lẻ (Reading + Listening + Writing) của CÙNG 1 học viên, giữ nguyên điểm chấm AI cũ
          const mergedByStudent = mergeFlexiQuizResultsByStudent(
            forceFull ? incomingResults : [...incomingResults, ...results]
          );

          if (!silent || newCount > 0) {
            onPushToast?.(
              'info',
              newCount > 0
                ? `Phát hiện ${newCount} email FlexiQuiz mới → đang tự động tổng hợp & chấm Writing bằng Gemini AI...`
                : `Đang nạp ${mergedLogs.length} email từ kho lưu trữ (${mergedByStudent.length} học viên)...`
            );
          }

          const gradedResults = await autoGradeResults(mergedByStudent);
          persistAllState(gradedResults, mergedLogs);

          if (!silent && activeTab === 'connect') {
            setActiveTab(gradedResults.length > 0 ? 'results' : 'email_logs');
          }

          if (newCount > 0) {
            onPushToast?.(
              'success',
              `✨ Đã tự động cập nhật thêm ${newCount} email mới (tổng lưu ${mergedLogs.length} email · ${gradedResults.length} học viên)!`
            );
          } else if (!silent) {
            onPushToast?.(
              'success',
              `Đã đồng bộ & lưu cố định ${mergedLogs.length} email (${gradedResults.length} học viên).`
            );
          }
        } else if (!silent) {
          onPushToast?.('error', res.message || 'Không thể đồng bộ email.');
        }
      } catch (e) {
        if (!silent) onPushToast?.('error', `Lỗi: ${String(e)}`);
      } finally {
        isAutoSyncingRef.current = false;
        setIsSyncingEmail(false);
      }
    },
    [email, appPassword, scanLimit, results, emailLogs, activeTab, parseRawEmailsToLogsAndResults, persistAllState, onPushToast]
  );

  // Tự động nạp ngay kho dữ liệu đã lưu trên server + tự động kiểm tra email mới mỗi 3 phút (không cần đợi bấm quét)
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const hydrateAndAutoSync = async () => {
      const cached = await fetchFlexiQuizCacheFromServer();
      if (cancelled) return;

      if (cached.success) {
        if (cached.lastSyncedAt) setLastSyncedAt(cached.lastSyncedAt);
        if (typeof cached.totalMatchedInInbox === 'number') setLastInboxTotal(cached.totalMatchedInInbox);

        // Nếu server có rawEmails -> luôn re-parse & hợp nhất để cập nhật ngay bài Writing vừa bóc tách tốt hơn (giữ nguyên điểm AI đã chấm)
        if (cached.rawEmails && cached.rawEmails.length > 0) {
          const { scannedLogs, rawResults } = parseRawEmailsToLogsAndResults(cached.rawEmails);
          const mergedRes = mergeFlexiQuizResultsByStudent([
            ...(cached.results || []),
            ...results,
            ...rawResults,
          ]);
          setResults(mergedRes);
          setEmailLogs(scannedLogs);
          saveFlexiQuizResults(mergedRes);
          saveFlexiQuizEmailLogs(scannedLogs);
          setActiveTab((prev) => (prev === 'connect' ? 'results' : prev));
          const needsGrading = mergedRes.some(
            (r) =>
              r.writingSubmission &&
              r.writingSubmission.length > 25 &&
              !r.writingSubmission.includes('Chưa bóc tách') &&
              !r.writingScale
          );
          if (needsGrading) {
            const graded = await autoGradeResults(mergedRes);
            if (!cancelled) {
              persistAllState(graded, scannedLogs);
            }
          }
        } else if (cached.results && cached.results.length > 0) {
          const mergedRes = mergeFlexiQuizResultsByStudent([...cached.results, ...results]);
          const mergedLogMap = new Map<string, FlexiQuizScannedEmailLog>();
          for (const l of cached.emailLogs || []) mergedLogMap.set(l.uid, l);
          for (const l of emailLogs) if (!mergedLogMap.has(l.uid)) mergedLogMap.set(l.uid, l);
          const mergedLogs = Array.from(mergedLogMap.values());
          setResults(mergedRes);
          setEmailLogs(mergedLogs);
          saveFlexiQuizResults(mergedRes);
          saveFlexiQuizEmailLogs(mergedLogs);
          setActiveTab((prev) => (prev === 'connect' ? 'results' : prev));
        }
      }

      // Tự động kiểm tra xem có email FlexiQuiz MỚI nào vừa về không (chỉ tải email mới, ~1 giây)
      if (!cancelled) {
        void handleSyncGmail({ silent: true, forceFull: false });
      }
    };

    void hydrateAndAutoSync();
    const timer = setInterval(() => {
      void handleSyncGmail({ silent: true, forceFull: false });
    }, 3 * 60 * 1000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  if (!isOpen) return null;

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    setIsUploadingFile(true);
    try {
      const newlyParsed: FlexiQuizResult[] = [];
      for (const file of files) {
        // Read file as base64
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const res = String(reader.result || '');
            const base64Content = res.includes(',') ? res.split(',')[1] : res;
            resolve(base64Content);
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });

        const res = await fetch('/api/flexiquiz/parse-file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ base64, fileName: file.name }),
        });
        const json = await res.json();
        if (json.success && json.text) {
          const item = parseFlexiQuizContent(json.text, file.name);
          item.source = 'pdf_upload';
          newlyParsed.push(item);
        }
      }

      if (newlyParsed.length > 0) {
        onPushToast?.('info', `Đang dùng Gemini AI tự động chấm điểm bài Writing cho ${newlyParsed.length} file...`);
        const gradedNewlyParsed = await autoGradeResults(newlyParsed);
        const merged = mergeFlexiQuizResultsByStudent([...gradedNewlyParsed, ...results]);
        persistAllState(merged, emailLogs);
        setActiveTab('results');
        onPushToast?.(
          'success',
          `Đã bóc tách thành công và hoàn tất chấm Writing tự động bằng Gemini cho ${gradedNewlyParsed.length} bài nộp!`
        );
      } else {
        onPushToast?.('info', 'Không tìm thấy nội dung hợp lệ trong file tải lên.');
      }
    } catch (err) {
      console.error(err);
      onPushToast?.('error', `Lỗi đọc file PDF: ${String(err)}`);
    } finally {
      setIsUploadingFile(false);
      e.target.value = '';
    }
  };

  const handleCopyWriting = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedWritingId(id);
    onPushToast?.('success', 'Đã sao chép nội dung bài làm Writing của học viên!');
    setTimeout(() => setCopiedWritingId(null), 2500);
  };

  const filteredResults = results.filter((r) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.studentName.toLowerCase().includes(q) ||
      r.studentEmail.toLowerCase().includes(q) ||
      r.quizTitle.toLowerCase().includes(q) ||
      r.writingSubmission.toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/20 border border-indigo-400/30 rounded-xl text-indigo-300">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-white">
                  Đọc Email &amp; Báo Cáo PDF FlexiQuiz (Checkpoint 2)
                </h3>
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded-full">
                  Reading · Listening · Writing
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Tự động bóc tách số câu đúng, tỷ lệ phần trăm và toàn bộ bài trả lời Writing của học viên
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('connect')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'connect'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Key className="w-3.5 h-3.5" />
              <span>Kết nối Gmail IMAP</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('upload_pdf')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'upload_pdf'
                  ? 'bg-slate-800 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Tải lên Báo cáo PDF FlexiQuiz</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('email_logs')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'email_logs'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email đã quét · Từng kỹ năng ({emailLogs.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('results')}
              className={`px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'results'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              <FileCheck className="w-3.5 h-3.5" />
              <span>Tổng hợp Học viên ({results.length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
              <span className={`w-2 h-2 rounded-full ${isSyncingEmail ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
              <span>
                {isSyncingEmail
                  ? 'Đang kiểm tra email mới...'
                  : lastSyncedAt
                    ? `Tự động lưu · Sync ${new Date(lastSyncedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
                    : 'Tự động đồng bộ mỗi 3 phút'}
              </span>
            </span>
            <button
              type="button"
              disabled={isSyncingEmail}
              onClick={() => handleSyncGmail({ silent: false, forceFull: false })}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer disabled:opacity-50"
              title="Chỉ tải thêm email mới, không quét lại dữ liệu đã lưu"
            >
              <RefreshCw className={`w-3 h-3 ${isSyncingEmail ? 'animate-spin' : ''}`} />
              <span>Quét mail mới</span>
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 bg-slate-100/60">
          {/* TAB 1: KẾT NỐI GMAIL IMAP */}
          {activeTab === 'connect' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                <div className="flex items-center gap-3 border-b border-slate-100 pb-3">
                  <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                    <Mail className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">Cấu hình Hòm thư FlexiQuiz</h4>
                    <p className="text-xs text-slate-500">
                      Tự động tìm kiếm email kết quả từ FlexiQuiz và đọc file PDF đính kèm
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Địa chỉ Email Google Workspace:
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 bg-slate-50 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mật khẩu ứng dụng (App Password gồm 16 ký tự):
                    </label>
                    <input
                      type="text"
                      value={appPassword}
                      onChange={(e) => setAppPassword(e.target.value)}
                      placeholder="VD: abcd efgh ijkl mnop hoặc mật khẩu chính"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 bg-white font-mono"
                    />
                  </div>

                  {/* Google 2FA explanation note */}
                  <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1.5">
                    <div className="font-bold flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                      <span>Lưu ý quan trọng về bảo mật Google Account (2FA):</span>
                    </div>
                    <p className="text-[11px] leading-relaxed">
                      Từ tháng 5/2022, Google bắt buộc các phần mềm kết nối đọc email qua IMAP phải dùng <b>Mật khẩu ứng dụng (App Password gồm 16 chữ cái)</b> thay vì mật khẩu Gmail đăng nhập thông thường nếu tài khoản có bật xác minh 2 bước.
                    </p>
                    <div className="pt-1">
                      <a
                        href="https://myaccount.google.com/apppasswords"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 hover:underline"
                      >
                        <span>👉 Bấm vào đây để tạo Mật khẩu ứng dụng 16 ký tự trong 30 giây</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isSyncingEmail}
                      onClick={() => handleSyncGmail({ silent: false, forceFull: false })}
                      className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-4 h-4 ${isSyncingEmail ? 'animate-spin' : ''}`} />
                      <span>
                        {isSyncingEmail
                          ? 'Đang kiểm tra & tải email mới FlexiQuiz...'
                          : 'Kiểm tra & cập nhật email FlexiQuiz mới ngay'}
                      </span>
                    </button>
                    <button
                      type="button"
                      disabled={isSyncingEmail}
                      onClick={() => handleSyncGmail({ silent: false, forceFull: true })}
                      className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-bold text-xs cursor-pointer disabled:opacity-50"
                      title="Quét lại toàn bộ từ đầu nếu cần làm mới hoàn toàn"
                    >
                      Quét lại toàn bộ
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: UPLOAD FILE PDF / EML TRỰC TIẾP */}
          {activeTab === 'upload_pdf' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="bg-white p-8 rounded-2xl border-2 border-dashed border-indigo-300 hover:border-indigo-500 text-center transition-colors">
                <input
                  type="file"
                  multiple
                  accept=".pdf,.eml,.html,.txt"
                  id="pdfFileInput"
                  onChange={handleUploadFiles}
                  disabled={isUploadingFile}
                  className="hidden"
                />
                <label htmlFor="pdfFileInput" className="cursor-pointer flex flex-col items-center">
                  <div className="p-3 bg-indigo-50 rounded-full text-indigo-600 mb-3">
                    <Upload className={`w-8 h-8 ${isUploadingFile ? 'animate-bounce' : ''}`} />
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">
                    {isUploadingFile ? 'Đang bóc tách file PDF / EML...' : 'Tải lên Báo cáo PDF FlexiQuiz hoặc File Email .eml'}
                  </h4>
                  <p className="text-xs text-slate-500 mt-1 max-w-md">
                    Không cần nhập mật khẩu Gmail! Bạn có thể tải thẳng các file báo cáo PDF hoặc file email FlexiQuiz đã tải về máy vào đây. Hệ thống sẽ trích xuất toàn bộ điểm và bài viết Writing.
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs">
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Chọn File PDF từ máy tính</span>
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* TAB EMAIL LOGS: DANH SÁCH TỪNG EMAIL ĐÃ QUÉT (1 EMAIL = 1 KỸ NĂNG) */}
          {activeTab === 'email_logs' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Danh sách từng Email FlexiQuiz đã quét (1 Email = 1 Kỹ năng)
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Đã quét <b>{emailLogs.length}</b> email
                    {lastInboxTotal !== null && lastInboxTotal > emailLogs.length
                      ? ` / tổng ${lastInboxTotal} email khớp trong hộp thư (tăng giới hạn quét nếu cần)`
                      : ''}
                    {' · '}Tự động gộp theo Email/Tên học viên sang tab <b>Tổng hợp Học viên ({results.length})</b>.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {(['all', 'Reading', 'Listening', 'Writing', 'Speaking', 'Unknown'] as const).map((sk) => {
                    const count =
                      sk === 'all'
                        ? emailLogs.length
                        : emailLogs.filter((l) => l.detectedSkill === sk).length;
                    return (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => setEmailLogSkillFilter(sk)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                          emailLogSkillFilter === sk
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {sk === 'all' ? 'Tất cả' : sk === 'Unknown' ? 'Chưa rõ' : sk} ({count})
                      </button>
                    );
                  })}
                  <select
                    value={scanLimit}
                    onChange={(e) => setScanLimit(Number(e.target.value))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700"
                    title="Số lượng email tối đa mỗi lần quét"
                  >
                    <option value={50}>Quét 50 mail gần nhất</option>
                    <option value={100}>Quét 100 mail gần nhất</option>
                    <option value={200}>Quét 200 mail gần nhất</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => handleSyncGmail({ silent: false, forceFull: false })}
                    disabled={isSyncingEmail}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${isSyncingEmail ? 'animate-spin' : ''}`} />
                    <span>Quét lại</span>
                  </button>
                </div>
              </div>

              {emailLogs.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-xl border border-slate-200 text-slate-500">
                  <Mail className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                  <p className="font-semibold text-slate-700">Chưa có log quét email nào</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Hãy qua tab Kết nối Gmail IMAP và bấm Quét Email để xem danh sách từng email theo kỹ năng.
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">#</th>
                          <th className="py-2.5 px-3">Học viên &amp; Email</th>
                          <th className="py-2.5 px-3">Kỹ năng</th>
                          <th className="py-2.5 px-3">Trình độ</th>
                          <th className="py-2.5 px-3">Tiêu đề Email (Subject)</th>
                          <th className="py-2.5 px-3">Điểm / Nội dung bóc tách</th>
                          <th className="py-2.5 px-3">Ngày gửi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {emailLogs
                          .filter((log) => emailLogSkillFilter === 'all' || log.detectedSkill === emailLogSkillFilter)
                          .map((log, i) => {
                            const skillBadge =
                              log.detectedSkill === 'Reading'
                                ? 'bg-sky-50 text-sky-800 border-sky-200'
                                : log.detectedSkill === 'Listening'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : log.detectedSkill === 'Writing'
                                    ? 'bg-purple-50 text-purple-800 border-purple-200'
                                    : log.detectedSkill === 'Speaking'
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-slate-100 text-slate-600 border-slate-300';
                            return (
                              <tr key={`${log.uid}_${i}`} className="hover:bg-slate-50">
                                <td className="py-2.5 px-3 font-mono text-slate-400">{i + 1}</td>
                                <td className="py-2.5 px-3">
                                  <div className="font-bold text-slate-900">{log.studentName}</div>
                                  <div className="text-[11px] font-mono text-slate-500">
                                    {log.studentEmail || '⚠️ Không thấy email HV'}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3">
                                  <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold border ${skillBadge}`}>
                                    {log.detectedSkill}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 font-mono font-bold text-slate-700">
                                  {log.targetLevel}
                                </td>
                                <td className="py-2.5 px-3 max-w-xs truncate text-slate-700" title={log.subject}>
                                  {log.subject}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[11px] text-slate-800">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span>{log.scoreSummary}</span>
                                    {(log.detectedSkill === 'Writing' || log.hasWritingSubmission) && (() => {
                                      const matched = results.find(
                                        (r) =>
                                          (log.studentEmail &&
                                            r.studentEmail.toLowerCase() === log.studentEmail.toLowerCase()) ||
                                          r.studentName.toLowerCase() === log.studentName.toLowerCase()
                                      );
                                      if (!matched) return null;
                                      return (
                                        <button
                                          type="button"
                                          onClick={() => setSelectedResult(matched)}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 hover:bg-purple-200 text-purple-800 font-sans font-bold text-[10px] cursor-pointer transition-colors"
                                        >
                                          <Sparkles className="w-2.5 h-2.5" />
                                          <span>
                                            {matched.writingCefr
                                              ? `Xem phân tích (${matched.writingCefr})`
                                              : 'Xem & chấm Writing'}
                                          </span>
                                        </button>
                                      );
                                    })()}
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-[11px] font-mono text-slate-500 whitespace-nowrap">
                                  {log.date}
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

          {/* TAB 3: BẢNG KẾT QUẢ & BÀI WRITING */}
          {activeTab === 'results' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    Đã lưu {filteredResults.length} bài thi FlexiQuiz
                  </span>
                  {results.some(
                    (r) =>
                      r.writingSubmission &&
                      r.writingSubmission.length > 20 &&
                      !r.writingSubmission.includes('Chưa bóc tách') &&
                      !r.writingScale
                  ) && (
                    <button
                      type="button"
                      disabled={isBatchGrading}
                      onClick={handleBatchGradeAllPending}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-xs cursor-pointer transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isBatchGrading ? 'Gemini đang chấm bài...' : 'Tự động chấm tất cả bài Writing'}</span>
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm theo học viên, email, bài viết..."
                    className="pl-8 pr-3 py-1 text-xs rounded-lg border border-slate-200 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 w-64 bg-slate-50"
                  />
                </div>
              </div>

              {filteredResults.length === 0 ? (
                <div className="text-center py-12 bg-white rounded-xl border border-slate-200 text-slate-500">
                  <BookOpen className="w-8 h-8 mx-auto text-slate-400 mb-2" />
                  <p className="font-semibold text-slate-700">Chưa có kết quả FlexiQuiz nào được nạp</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Hãy bấm Quét Email hoặc Tải lên Báo cáo PDF để hệ thống bóc tách dữ liệu bài thi.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredResults.map((r) => (
                    <div
                      key={r.id}
                      className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs hover:border-indigo-400 transition-colors flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h5 className="font-bold text-slate-900 text-sm">{r.studentName}</h5>
                            <p className="text-[11px] text-slate-500 font-mono">{r.studentEmail || '(Không có email trong file)'}</p>
                          </div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                            {r.quizTitle}
                          </span>
                        </div>

                        {/* Điểm số các kỹ năng */}
                        <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                          <div>
                            <span className="text-[10px] text-slate-500 block">📖 Reading:</span>
                            <span className="font-bold text-slate-800">
                              {r.readingCorrect ?? '?'}/{r.readingTotal ?? 32} câu
                            </span>
                            {r.readingScale ? (
                              <span className="block text-[10px] text-indigo-700 font-semibold font-mono">Scale {r.readingScale}</span>
                            ) : null}
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block">🎧 Listening:</span>
                            <span className="font-bold text-slate-800">
                              {r.listeningCorrect ?? '?'}/{r.listeningTotal ?? 25} câu
                            </span>
                            {r.listeningScale ? (
                              <span className="block text-[10px] text-indigo-700 font-semibold font-mono">Scale {r.listeningScale}</span>
                            ) : null}
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-500 block">✍️ Writing AI:</span>
                            {r.writingScale ? (
                              <div>
                                <span className="font-bold text-purple-800">Scale {r.writingScale}</span>
                                <span className="block text-[10px] text-purple-700 font-semibold">{r.writingCefr || 'B1'}</span>
                              </div>
                            ) : (
                              <button
                                type="button"
                                disabled={gradingWritingId === r.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleGradeWriting(r);
                                }}
                                className="mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 hover:bg-purple-200 text-purple-800 flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Sparkles className="w-2.5 h-2.5 text-purple-600" />
                                <span>{gradingWritingId === r.id ? 'Đang chấm...' : 'Chấm AI'}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Trích đoạn bài làm Writing */}
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs font-bold text-slate-700 flex items-center gap-1">
                              <FileText className="w-3.5 h-3.5 text-indigo-600" />
                              <span>Bài làm Writing của học viên:</span>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopyWriting(r.id, r.writingSubmission)}
                              className="text-[10px] text-indigo-700 hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>{copiedWritingId === r.id ? 'Đã chép!' : 'Copy bài viết'}</span>
                            </button>
                          </div>
                          <div className="p-2.5 rounded-lg bg-amber-50/60 border border-amber-200 text-xs text-slate-800 leading-relaxed font-sans line-clamp-4 italic">
                            "{r.writingSubmission}"
                          </div>
                          {r.writingFeedback?.levelJustification && (
                            <div className="mt-2 p-2 rounded-lg bg-purple-50 border border-purple-200 text-[11px] text-purple-900 leading-snug">
                              <span className="font-bold">🎯 Lý do đạt {r.writingCefr || 'Level'}: </span>
                              <span className="line-clamp-2">{r.writingFeedback.levelJustification}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                        <span>Ngày nộp: {r.date}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedResult(r)}
                          className="font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Xem toàn bộ chi tiết</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-slate-200 bg-white">
          <div className="text-xs text-slate-500">
            Hòm thư quét tự động: <b>axcelavietnam2022@gmail.com</b>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-900 text-white shadow-xs cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>

      {/* Pop-up xem chi tiết bài Writing đầy đủ + Phân tích chấm điểm & Lý do đạt Level */}
      {selectedResult && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/70 p-4">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4 bg-slate-50 shrink-0">
              <div>
                <h4 className="font-bold text-slate-900 text-base flex items-center gap-2">
                  <span>{selectedResult.studentName}</span>
                  {selectedResult.writingCefr && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-700 text-white">
                      {selectedResult.writingCefr} · Scale {selectedResult.writingScale}
                    </span>
                  )}
                </h4>
                <p className="text-xs text-slate-500 font-mono">{selectedResult.studentEmail}</p>
                <p className="text-xs text-indigo-700 font-semibold mt-0.5">
                  {selectedResult.quizTitle} · Mục tiêu: {selectedResult.targetLevel || 'B1'} · {selectedResult.date}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedResult(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-6 overflow-y-auto space-y-4 flex-1">
              {/* 0. Đề bài / Câu hỏi Writing gốc (được Gemini đối chiếu trực tiếp khi chấm Content) */}
              {selectedResult.writingPrompt && (
                <details className="rounded-xl border border-indigo-200 bg-indigo-50/40 px-4 py-2.5">
                  <summary className="text-xs font-bold text-indigo-900 cursor-pointer select-none flex items-center justify-between">
                    <span>📋 Đề bài / Câu hỏi Writing gốc (đã gửi kèm cho AI đối chiếu khi chấm điểm)</span>
                    <span className="text-[10px] font-semibold text-indigo-600">Bấm mở/thu gọn</span>
                  </summary>
                  <div className="mt-2 pt-2 border-t border-indigo-200/60 text-[11px] text-slate-700 whitespace-pre-wrap max-h-44 overflow-y-auto leading-relaxed font-sans">
                    {selectedResult.writingPrompt}
                  </div>
                </details>
              )}

              {/* 1. Đoạn bài viết học viên nộp */}
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800">
                      ✍️ Đoạn bài viết Writing học viên đã viết:
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 text-slate-600 border border-slate-200">
                      {selectedResult.writingFeedback?.wordCount ||
                        selectedResult.writingSubmission.trim().split(/\s+/).filter(Boolean).length}{' '}
                      từ
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={
                        gradingWritingId === selectedResult.id ||
                        !selectedResult.writingSubmission ||
                        selectedResult.writingSubmission.length < 15
                      }
                      onClick={() => handleGradeWriting(selectedResult)}
                      className="px-3 py-1 text-xs rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>
                        {gradingWritingId === selectedResult.id
                          ? 'Gemini đang phân tích & chấm...'
                          : selectedResult.writingFeedback?.criteriaBreakdown
                            ? 'Phân tích lại bằng AI'
                            : 'Chấm & Phân tích chi tiết bằng AI'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyWriting(selectedResult.id, selectedResult.writingSubmission)}
                      className="px-2.5 py-1 text-xs rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Sao chép</span>
                    </button>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200 text-xs text-slate-900 whitespace-pre-wrap max-h-56 overflow-y-auto leading-relaxed font-sans">
                  {selectedResult.writingSubmission}
                </div>
              </div>

              {/* 2. Kết quả khảo thí & Giải thích TẠI SAO ra Level đó */}
              {selectedResult.writingFeedback && (
                <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-200/70 pb-2.5">
                    <span className="text-xs font-bold text-purple-900 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-purple-600" />
                      Kết quả khảo thí Writing chuẩn Cambridge (Gemini AI)
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-700 text-white">
                        Scale {selectedResult.writingScale} · {selectedResult.writingCefr || ''}
                      </span>
                      <span className="text-xs font-semibold text-purple-800">
                        ({selectedResult.writingFeedback.rawScore}/{selectedResult.writingFeedback.maxScore} điểm)
                      </span>
                    </div>
                  </div>

                  {/* Tại sao ra Level này? */}
                  {selectedResult.writingFeedback.levelJustification && (
                    <div className="p-3.5 rounded-xl bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200">
                      <div className="text-xs font-extrabold text-indigo-950 mb-1 flex items-center gap-1.5">
                        <span>🎯 Tại sao bài viết đạt {selectedResult.writingCefr || 'Level này'} (Scale {selectedResult.writingScale})?</span>
                      </div>
                      <p className="text-xs text-slate-800 leading-relaxed">
                        {selectedResult.writingFeedback.levelJustification}
                      </p>
                    </div>
                  )}

                  {/* 4 Tiêu chí chấm điểm Cambridge */}
                  {selectedResult.writingFeedback.criteriaBreakdown &&
                    selectedResult.writingFeedback.criteriaBreakdown.length > 0 && (
                      <div>
                        <div className="text-xs font-bold text-slate-800 mb-2">
                          📊 Chi tiết 4 tiêu chí chấm điểm Cambridge (thang 5/5):
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                          {selectedResult.writingFeedback.criteriaBreakdown.map((c, idx) => {
                            const pct = Math.min(100, Math.round((c.score / (c.maxScore || 5)) * 100));
                            const barColor =
                              pct >= 75 ? 'bg-emerald-500' : pct >= 55 ? 'bg-sky-500' : 'bg-amber-500';
                            return (
                              <div
                                key={`${c.criterion}_${idx}`}
                                className="p-3 rounded-lg bg-white border border-slate-200 shadow-2xs space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-bold text-slate-900">{c.criterion}</span>
                                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                    {c.score}/{c.maxScore || 5}
                                  </span>
                                </div>
                                <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                  <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                                </div>
                                <p className="text-[11px] text-slate-600 leading-relaxed">{c.reason}</p>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* Phân tích trích dẫn từng chỗ trong bài học viên viết */}
                  {selectedResult.writingFeedback.annotatedQuotes &&
                    selectedResult.writingFeedback.annotatedQuotes.length > 0 && (
                      <div>
                        <div className="text-xs font-bold text-slate-800 mb-2">
                          🔍 Phân tích chấm từng chỗ trong bài học viên viết (Trích dẫn nguyên văn):
                        </div>
                        <div className="space-y-2">
                          {selectedResult.writingFeedback.annotatedQuotes.map((q, idx) => {
                            const isStrength = String(q.type).toLowerCase() === 'strength';
                            return (
                              <div
                                key={idx}
                                className={`p-3 rounded-lg border text-xs space-y-1.5 ${
                                  isStrength
                                    ? 'bg-emerald-50/70 border-emerald-200'
                                    : 'bg-rose-50/60 border-rose-200'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      isStrength
                                        ? 'bg-emerald-700 text-white'
                                        : 'bg-rose-600 text-white'
                                    }`}
                                  >
                                    {isStrength ? '✅ Điểm cộng' : '⚠️ Chỗ trừ điểm'}
                                  </span>
                                  <span className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                                    Tiêu chí: {q.criterion}
                                  </span>
                                </div>
                                <div className="font-mono text-[11px] px-2.5 py-1.5 rounded bg-white/90 border border-slate-200 text-slate-900 italic">
                                  "{q.quote}"
                                </div>
                                <p className="text-slate-700 leading-relaxed">{q.explanation}</p>
                                {!isStrength && q.suggestion && q.suggestion.trim().length > 0 && (
                                  <div className="text-[11px] text-emerald-900 bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1.5">
                                    <span className="font-bold">💡 Gợi ý viết chuẩn hơn: </span>
                                    <span className="font-mono">{q.suggestion}</span>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                  {/* Điểm sáng & Cần cải thiện */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-white border border-emerald-200 shadow-2xs">
                      <span className="font-bold text-emerald-800 block mb-1">🌟 Điểm sáng (Strengths):</span>
                      <p className="text-slate-700 leading-relaxed">{selectedResult.writingFeedback.strengths}</p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white border border-amber-200 shadow-2xs">
                      <span className="font-bold text-amber-800 block mb-1">🎯 Cần cải thiện (Improvements):</span>
                      <p className="text-slate-700 leading-relaxed">{selectedResult.writingFeedback.improvements}</p>
                    </div>
                  </div>

                  <div className="text-xs text-slate-700 bg-white p-3 rounded-lg border border-purple-100 leading-relaxed shadow-2xs">
                    <span className="font-bold text-purple-900">💬 Nhận xét học thuật tổng kết: </span>
                    {selectedResult.writingFeedback.detailedFeedback}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end px-6 py-3 border-t border-slate-200 bg-slate-50 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedResult(null)}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-slate-800 hover:bg-slate-900 text-white cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React from 'react';
import {
  AlertCircle,
  BellRing,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Sparkles,
  User,
  X,
  Zap,
} from 'lucide-react';
import { ReportRecord, StudentRecord } from '../types/lj';
import { TEACHER_FEEDBACK_FORM_URL } from '../data/mockData';
import { getCheckpointAverage } from '../utils/formatters';

interface NewSubmissionAlertModalProps {
  newReports: ReportRecord[];
  students: StudentRecord[];
  isBusy: boolean;
  onInspectReport: (reportId: string) => void;
  onAutoProcessAll: (reportIds: string[]) => Promise<void>;
  onClose: () => void;
}

export const NewSubmissionAlertModal: React.FC<NewSubmissionAlertModalProps> = ({
  newReports,
  students,
  isBusy,
  onInspectReport,
  onAutoProcessAll,
  onClose,
}) => {
  if (newReports.length === 0) return null;

  const studentMap = new Map<string, StudentRecord>();
  students.forEach((s) => studentMap.set(s.studentId, s));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-form-alert-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header with verified badge */}
        <div className="flex items-center justify-between border-b border-emerald-200 bg-gradient-to-r from-emerald-50 via-teal-50 to-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md shrink-0">
              <BellRing className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="new-form-alert-title"
                  className="font-display text-base font-bold text-slate-900"
                >
                  Đánh giá mới từ Teacher&apos;s Feedback
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Dữ liệu thật đã đối soát
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Giáo viên vừa nộp form đánh giá · Khớp đúng <strong className="font-mono-num">{newReports.length}</strong> học viên &amp; email CC
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-800 transition-colors cursor-pointer"
            aria-label="Đóng thông báo"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* List of Verified Submissions */}
        <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 p-2">
          {newReports.map((rep) => {
            const st = studentMap.get(rep.studentId);
            const cpData = st?.checkpoints[rep.checkpoint];
            const avg = cpData ? getCheckpointAverage(cpData) : null;
            return (
              <div
                key={rep.reportId}
                className="p-4 rounded-xl hover:bg-slate-50 transition-colors space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-slate-900">
                        {rep.fullName}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-mono-num text-xs font-bold">
                        {rep.checkpoint}
                      </span>
                      <span className="text-xs font-medium text-slate-500 font-mono-num">
                        Mã: {rep.studentId}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {rep.level}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-600 flex-wrap">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <GraduationCap className="w-3.5 h-3.5 text-slate-400" />
                        GV: {cpData?.teacher || 'Giáo viên Axcela'}
                      </span>
                      {rep.submittedAt && (
                        <span className="inline-flex items-center gap-1 text-slate-500 font-mono-num">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {rep.submittedAt}
                        </span>
                      )}
                      {avg !== null && (
                        <span className="font-bold text-emerald-700 font-mono-num">
                          Điểm TB: {avg.toFixed(1)}/5.0
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onInspectReport(rep.reportId);
                      onClose();
                    }}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 font-bold text-xs transition-colors cursor-pointer"
                  >
                    <span>Duyệt QC ngay</span>
                  </button>
                </div>

                {/* Detailed Scores & Feedback snippet */}
                {cpData && (
                  <div className="rounded-lg bg-slate-50 p-2.5 text-xs space-y-1.5 border border-slate-200">
                    <div className="flex items-center justify-between font-mono-num text-[11px] text-slate-600 border-b border-slate-200 pb-1">
                      <span>Fluency: <strong>{cpData.fluency}</strong></span>
                      <span>Coherence: <strong>{cpData.coherence}</strong></span>
                      <span>Vocab: <strong>{cpData.vocabulary}</strong></span>
                      <span>Grammar: <strong>{cpData.grammar}</strong></span>
                      <span>Pron: <strong>{cpData.pronunciation}</strong></span>
                    </div>
                    {cpData.strengths && (
                      <p className="text-slate-700 text-[11px] line-clamp-2">
                        <span className="font-bold text-emerald-800">Điểm sáng:</span> {cpData.strengths}
                      </p>
                    )}
                    {cpData.improvements && (
                      <p className="text-slate-700 text-[11px] line-clamp-1">
                        <span className="font-bold text-amber-800">Cải thiện:</span> {cpData.improvements}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Modal Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <a
            href={TEACHER_FEEDBACK_FORM_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
          >
            <span>Mở Form GV Gốc</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
            >
              Để xem sau
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={async () => {
                await onAutoProcessAll(newReports.map((r) => r.reportId));
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
              title="Duyệt QC + chạy Gemini soạn nháp và mở xem trước (KHÔNG tự động gửi email)"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Duyệt + Soạn Gemini &amp; Xem trước ({newReports.length})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

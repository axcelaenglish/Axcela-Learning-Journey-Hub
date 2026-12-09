import React, { useMemo, useState } from 'react';
import { Check, Copy, MessageSquare, Sparkles, X } from 'lucide-react';
import {
  CustomizedOutreach,
  HonorificOption,
  ReportRecord,
  StudentRecord,
} from '../types/lj';
import { buildCleanReportUrl } from '../services/gasApi';
import { buildZaloMessage, inferHonorific } from '../utils/formatters';

interface ZaloQuickHubModalProps {
  reports: ReportRecord[];
  students: StudentRecord[];
  portalBaseUrl: string;
  outreachMap: Record<string, CustomizedOutreach>;
  honorificMap: Record<string, HonorificOption>;
  isAiBusy: boolean;
  onChangeHonorific: (reportId: string, honorific: HonorificOption) => void;
  onUpdateZaloText: (reportId: string, text: string) => void;
  onCustomizeSingle: (reportId: string) => Promise<void>;
  onCustomizeBatch: (reportIds: string[]) => Promise<void>;
  onCopyAndMarkZalo: (reportId: string, text: string) => Promise<void>;
  onClose: () => void;
}

const HONORIFIC_OPTIONS: HonorificOption[] = ['Anh', 'Chị', 'Bạn'];

export const ZaloQuickHubModal: React.FC<ZaloQuickHubModalProps> = ({
  reports,
  students,
  portalBaseUrl,
  outreachMap,
  honorificMap,
  isAiBusy,
  onChangeHonorific,
  onUpdateZaloText,
  onCustomizeSingle,
  onCustomizeBatch,
  onCopyAndMarkZalo,
  onClose,
}) => {
  const [filterMode, setFilterMode] = useState<'pending' | 'all'>('pending');
  const [includeLinks, setIncludeLinks] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const studentMap = useMemo(() => {
    const map = new Map<string, StudentRecord>();
    students.forEach((s) => map.set(s.studentId, s));
    return map;
  }, [students]);

  const visibleReports = useMemo(() => {
    return reports.filter((r) => {
      if (filterMode === 'pending') {
        return !r.zaloStatus.startsWith('Đã nhắc');
      }
      return true;
    });
  }, [reports, filterMode]);

  const pendingIds = useMemo(
    () => reports.filter((r) => !r.zaloStatus.startsWith('Đã nhắc')).map((r) => r.reportId),
    [reports]
  );

  const handleCopyCard = async (reportId: string, text: string) => {
    await onCopyAndMarkZalo(reportId, text);
    setCopiedId(reportId);
    setTimeout(() => {
      setCopiedId((prev) => (prev === reportId ? null : prev));
    }, 1800);
  };

  const handleCopyTopPending = async () => {
    const firstPending = visibleReports.find((r) => !r.zaloStatus.startsWith('Đã nhắc')) || visibleReports[0];
    if (!firstPending) return;
    const st = studentMap.get(firstPending.studentId);
    if (!st) return;
    const honorific =
      honorificMap[firstPending.reportId] ||
      firstPending.honorific ||
      inferHonorific(st.fullName, firstPending.gender || st.gender);
    const customized = outreachMap[firstPending.reportId];
    const reportUrl = buildCleanReportUrl(portalBaseUrl, firstPending.reportId);
    const messageText = buildZaloMessage(
      st,
      firstPending.checkpoint,
      reportUrl,
      includeLinks,
      honorific,
      customized
    );
    await handleCopyCard(firstPending.reportId, messageText);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zalo-hub-title"
    >
      <div className="w-full max-w-4xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 bg-slate-50">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-sky-600" />
            <h2 id="zalo-hub-title" className="font-display text-sm font-bold text-slate-900">
              Zalo Rapid Queue
            </h2>
            <span className="text-xs text-slate-500 font-mono-num">
              ({pendingIds.length} chờ nhắc)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setFilterMode('pending')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  filterMode === 'pending' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                Chờ nhắc ({pendingIds.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterMode('all')}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                  filterMode === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600'
                }`}
              >
                Tất cả ({reports.length})
              </button>
            </div>

            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none px-1.5">
              <input
                type="checkbox"
                checked={includeLinks}
                onChange={(e) => setIncludeLinks(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>Kèm link</span>
            </label>

            {pendingIds.length > 0 && (
              <button
                type="button"
                onClick={handleCopyTopPending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy người tiếp theo</span>
              </button>
            )}

            <button
              type="button"
              disabled={isAiBusy || visibleReports.length === 0}
              onClick={() => onCustomizeBatch(visibleReports.slice(0, 12).map((r) => r.reportId))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isAiBusy
                  ? 'Đang viết...'
                  : `Gemini viết lại (${Math.min(visibleReports.length, 12)})`}
              </span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
              aria-label="Close Zalo Quick Hub"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable List */}
        <div className="flex-1 overflow-y-auto bg-slate-100 p-4 space-y-3">
          {visibleReports.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              Tất cả báo cáo trong danh sách lọc đều đã được nhắc Zalo.
            </div>
          ) : (
            visibleReports.map((rep) => {
              const st = studentMap.get(rep.studentId);
              if (!st) return null;
              const honorific =
                honorificMap[rep.reportId] ||
                rep.honorific ||
                inferHonorific(st.fullName, rep.gender || st.gender);
              const customized = outreachMap[rep.reportId];
              const reportUrl = buildCleanReportUrl(portalBaseUrl, rep.reportId);
              const messageText = buildZaloMessage(
                st,
                rep.checkpoint,
                reportUrl,
                includeLinks,
                honorific,
                customized
              );
              const isReminded = rep.zaloStatus.startsWith('Đã nhắc');
              const isCopied = copiedId === rep.reportId;

              return (
                <div
                  key={rep.reportId}
                  className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-display text-sm font-bold text-slate-900">
                          {st.fullName}
                        </span>
                        <span className="text-xs font-mono-num text-slate-500">
                          {st.studentId} · {st.level} · {rep.checkpoint} · Tuần {st.currentWeek}/
                          {st.totalWeek}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 font-mono-num">
                        F {st.fAttended}/{st.fTotal} · C {st.cAttended}/{st.cTotal}
                        {st.appTarget > 0 ? ` · App ${st.appCompleted}/${st.appTarget}` : ' · Cambridge'} ·{' '}
                        {rep.zaloStatus}
                        {customized?.isAiCustomized ? ' · Gemini Customized' : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Honorific for ${st.fullName}`}
                        value={honorific}
                        onChange={(e) =>
                          onChangeHonorific(rep.reportId, e.target.value as HonorificOption)
                        }
                        className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 focus:border-sky-500 focus:outline-none"
                      >
                        {HONORIFIC_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={isAiBusy}
                        onClick={() => onCustomizeSingle(rep.reportId)}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 disabled:opacity-50 px-2.5 py-1 text-xs font-semibold text-sky-800 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Gemini</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleCopyCard(rep.reportId, messageText)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold text-white cursor-pointer transition-colors ${
                          isCopied
                            ? 'bg-emerald-600'
                            : isReminded
                            ? 'bg-slate-700 hover:bg-slate-800'
                            : 'bg-slate-900 hover:bg-slate-800'
                        }`}
                      >
                        {isCopied ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isCopied
                            ? 'Đã Copy!'
                            : isReminded
                            ? 'Copy lại'
                            : 'Copy & Next'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={5}
                    value={messageText}
                    onChange={(e) => onUpdateZaloText(rep.reportId, e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 leading-relaxed focus:bg-white focus:border-sky-500 focus:outline-none"
                  />
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

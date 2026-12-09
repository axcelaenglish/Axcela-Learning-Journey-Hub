import React, { useState } from 'react';
import { CheckCircle2, PenTool, Printer, Sparkles } from 'lucide-react';
import { AxcelaLogo } from './AxcelaLogo';
import {
  FinalReportData,
  FinalTestStatus,
  fineTuneFieldWithGemini,
} from '../services/portalEditService';

interface FinalReportViewProps {
  studentName: string;
  studentId: string;
  level: string;
  classCode?: string;
  startDate: string;
  endDate: string;
  fAttended: number;
  fTotal: number;
  cAttended: number;
  cTotal: number;
  hasApp: boolean;
  appCompleted: number;
  appTarget: number;
  honorific: string;
  isAdmin: boolean;
  lang: 'vi' | 'en';
  data: FinalReportData;
  onChange: (patch: Partial<FinalReportData>) => void;
}

const FINAL_TEST_BADGES: Record<FinalTestStatus, { vi: string; en: string; cls: string }> = {
  none: { vi: '', en: '', cls: '' },
  passed: {
    vi: '🏆 Kết quả Final Test: Đạt chuẩn (Passed)',
    en: '🏆 Final Test Outcome: Passed',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  },
  not_passed: {
    vi: '📘 Kết quả Final Test: Chưa đạt chuẩn mục tiêu (Hoàn thành khóa học)',
    en: '📘 Final Test Outcome: Below Target (Course Completed)',
    cls: 'bg-amber-50 text-amber-800 border-amber-300',
  },
  not_attended: {
    vi: '📝 Final Test: Chưa tham gia kỳ thi cuối khóa (Hoàn thành lộ trình học)',
    en: '📝 Final Test: Did Not Attend Final Test (Course Completed)',
    cls: 'bg-slate-100 text-slate-700 border-slate-300',
  },
};

export const FinalReportView: React.FC<FinalReportViewProps> = ({
  studentName,
  level,
  classCode,
  startDate,
  endDate,
  fAttended,
  fTotal,
  cAttended,
  cTotal,
  hasApp,
  appCompleted,
  appTarget,
  honorific,
  isAdmin,
  lang,
  data,
  onChange,
}) => {
  const [editMode, setEditMode] = useState<boolean>(isAdmin);
  const [fineTuningField, setFineTuningField] = useState<string | null>(null);

  const fPct = fTotal > 0 ? Math.min(100, Math.round((fAttended / fTotal) * 100)) : 0;
  const cPct = cTotal > 0 ? Math.min(100, Math.round((cAttended / cTotal) * 100)) : 0;
  const appPct = appTarget > 0 ? Math.min(100, Math.round((appCompleted / appTarget) * 100)) : 0;

  const displayFrom = data.dateFrom || startDate || '15/06/2026';
  const displayTo = data.dateTo || endDate || '07/11/2026';

  const handleFineTune = async (
    fieldKey: keyof FinalReportData,
    label: string,
    currentVal: string
  ) => {
    if (!currentVal.trim()) return;
    setFineTuningField(String(fieldKey));
    try {
      const refined = await fineTuneFieldWithGemini({
        text: currentVal,
        fieldLabel: `Final Report - ${label}`,
        studentName,
        honorific,
        lang: 'en', // Axcela Final Report chuẩn mẫu tiếng Anh học thuật (tự giữ ngôn ngữ nếu cần)
        level,
        checkpoint: 'CP3',
      });
      onChange({ [fieldKey]: refined });
    } catch {
      // ignore transient error
    } finally {
      setFineTuningField(null);
    }
  };

  const testBadge = FINAL_TEST_BADGES[data.finalTestStatus || 'none'];

  return (
    <div className="space-y-4">
      {/* ADMIN CONTROL BAR FOR FINAL REPORT (Ẩn hoàn toàn khi học viên xem hoặc khi in PDF) */}
      {isAdmin && (
        <div className="print:hidden rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none bg-white border border-emerald-300 rounded-lg px-3 py-1.5 shadow-2xs">
                <input
                  type="checkbox"
                  checked={Boolean(data.isReady)}
                  onChange={(e) =>
                    onChange({
                      isReady: e.target.checked,
                      readyMarkedAt: e.target.checked ? new Date().toISOString() : undefined,
                    })
                  }
                  className="w-4 h-4 rounded border-emerald-400 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <span className="text-xs font-extrabold text-emerald-900">
                  {data.isReady
                    ? '✅ Đã tick Ready làm Final Report (Học viên xem được)'
                    : 'Tick Ready để xuất Final Report cho Học viên'}
                </span>
              </label>

              <select
                value={data.finalTestStatus || 'none'}
                onChange={(e) => onChange({ finalTestStatus: e.target.value as FinalTestStatus })}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 cursor-pointer"
                title="Tình trạng Final Test (Pass / Không Pass / Không thi đều làm được Final Report khi Admin tick Ready)"
              >
                <option value="none">Trạng thái Final Test: Ẩn</option>
                <option value="passed">🏆 Pass Final Test</option>
                <option value="not_passed">📘 Không Pass Final Test</option>
                <option value="not_attended">📝 Không tham gia Final Test</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditMode((p) => !p)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                  editMode
                    ? 'bg-amber-500 text-white border-amber-600'
                    : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>{editMode ? 'Đang nhập liệu Final Report' : 'Chỉnh sửa Final Report'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-[#182D4D] hover:bg-slate-800 text-white cursor-pointer shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In / Lưu PDF</span>
              </button>
            </div>
          </div>

          {editMode && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-amber-200/80 text-xs">
              <label className="space-y-0.5">
                <span className="text-[11px] font-bold text-slate-600">Từ ngày (from):</span>
                <input
                  type="text"
                  value={displayFrom}
                  onChange={(e) => onChange({ dateFrom: e.target.value })}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[11px] font-bold text-slate-600">Đến ngày (to):</span>
                <input
                  type="text"
                  value={displayTo}
                  onChange={(e) => onChange({ dateTo: e.target.value })}
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-mono"
                />
              </label>
              <label className="space-y-0.5">
                <span className="text-[11px] font-bold text-slate-600">Ghi chú điểm Final Test (tuỳ chọn):</span>
                <input
                  type="text"
                  value={data.finalTestScoreNote || ''}
                  onChange={(e) => onChange({ finalTestScoreNote: e.target.value })}
                  placeholder="VD: Cambridge Scale 148 (CEFR B1)"
                  className="w-full rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                />
              </label>
            </div>
          )}
        </div>
      )}

      {/* OFFICIAL AXCELA FINAL REPORT CERTIFICATE (Chuẩn mẫu khung viền vàng-xanh Axcela) */}
      <div className="bg-white p-3 sm:p-5 rounded-2xl shadow-lg border border-slate-200 max-w-3xl mx-auto">
        <div className="border-2 border-[#DFC272] p-6 sm:p-10 relative bg-white">
          {/* Header: Logo + FINAL REPORT + Student Name + Programme */}
          <div className="text-center space-y-1.5">
            <div className="flex justify-center mb-2">
              <AxcelaLogo variant="dark" height={54} />
            </div>

            <h2
              className="font-display text-3xl sm:text-4xl font-extrabold tracking-wider uppercase"
              style={{ color: '#D4B55D' }}
            >
              FINAL REPORT
            </h2>

            <div className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-wide text-[#00764B] pt-1">
              {studentName}
            </div>

            <div className="text-base sm:text-lg font-extrabold text-[#182D4D] tracking-wide">
              Programme: {level}
            </div>

            <div className="text-xs sm:text-sm font-mono text-[#182D4D]/80 tracking-wider">
              {classCode ? `${classCode} - ` : ''}from {displayFrom} to {displayTo}
            </div>

            {/* Gold Diamond Divider */}
            <div className="flex items-center justify-center gap-2 py-3">
              <div className="h-[1.5px] w-28 sm:w-40 bg-[#DFC272]" />
              <div className="w-2.5 h-2.5 rotate-45 bg-[#DFC272]" />
              <div className="h-[1.5px] w-28 sm:w-40 bg-[#DFC272]" />
            </div>

            {/* Attendance Summary */}
            <div className="space-y-0.5 text-sm sm:text-base font-bold text-[#182D4D]">
              <div>
                Teaching Session:{' '}
                <span className="text-[#00764B] font-mono-num">
                  {fAttended}/{fTotal} ({fPct}%)
                </span>
              </div>
              <div>
                Coaching Sessions:{' '}
                <span className="text-[#00764B] font-mono-num">
                  {cAttended}/{cTotal} ({cPct}%)
                </span>
              </div>
              {hasApp && (
                <div>
                  App Practice:{' '}
                  <span className="text-[#00764B] font-mono-num">
                    {appCompleted}/{appTarget} ({appPct}%)
                  </span>
                </div>
              )}
            </div>

            {/* Optional Final Test Status Pill */}
            {data.finalTestStatus && data.finalTestStatus !== 'none' && (
              <div className="pt-2 flex flex-col items-center gap-1">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${testBadge.cls}`}
                >
                  {lang === 'en' ? testBadge.en : testBadge.vi}
                </span>
                {data.finalTestScoreNote && (
                  <span className="text-xs font-mono text-slate-600">{data.finalTestScoreNote}</span>
                )}
              </div>
            )}
          </div>

          {/* Stylized Emerald Quotation Frame */}
          <div className="mt-7 relative px-5 sm:px-7 py-4">
            {/* Top-left quote mark + line */}
            <div className="flex items-center gap-2 -ml-4 mb-2">
              <span className="text-4xl leading-none font-serif font-black text-[#00764B] select-none">“</span>
              <div className="h-[2px] w-14 bg-[#00764B]" />
            </div>
            <div className="border-l-2 border-[#00764B] pl-4 space-y-5 font-serif text-[13px] sm:text-sm text-[#182D4D] leading-relaxed">
              {/* TEACHER FINAL FEEDBACK */}
              <div className="space-y-2">
                <h3 className="font-bold text-[#00764B] text-sm sm:text-base font-serif">
                  Teacher final feedback:
                </h3>

                {/* 1. Strengths */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-[#182D4D]">1. Strengths</div>
                    {isAdmin && editMode && (
                      <button
                        type="button"
                        disabled={fineTuningField !== null}
                        onClick={() => handleFineTune('teacherStrengths', 'Teacher Strengths', data.teacherStrengths)}
                        className="print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-sans font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                      >
                        <Sparkles className={`w-3 h-3 ${fineTuningField === 'teacherStrengths' ? 'animate-spin' : ''}`} />
                        <span>✨ Gemini Fine-tune</span>
                      </button>
                    )}
                  </div>
                  {isAdmin && editMode ? (
                    <textarea
                      rows={3}
                      value={data.teacherStrengths}
                      onChange={(e) => onChange({ teacherStrengths: e.target.value })}
                      className="w-full rounded-lg border border-amber-300 bg-amber-50/30 p-2 text-xs font-sans text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  ) : (
                    <ul className="list-disc pl-5">
                      <li>{data.teacherStrengths}</li>
                    </ul>
                  )}
                </div>

                {/* 2. Areas for Improvement */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-[#182D4D]">2. Areas for Improvement</div>
                    {isAdmin && editMode && (
                      <button
                        type="button"
                        disabled={fineTuningField !== null}
                        onClick={() => handleFineTune('teacherImprovements', 'Teacher Areas for Improvement', data.teacherImprovements)}
                        className="print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-sans font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                      >
                        <Sparkles className={`w-3 h-3 ${fineTuningField === 'teacherImprovements' ? 'animate-spin' : ''}`} />
                        <span>✨ Gemini Fine-tune</span>
                      </button>
                    )}
                  </div>
                  {isAdmin && editMode ? (
                    <textarea
                      rows={3}
                      value={data.teacherImprovements}
                      onChange={(e) => onChange({ teacherImprovements: e.target.value })}
                      className="w-full rounded-lg border border-amber-300 bg-amber-50/30 p-2 text-xs font-sans text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  ) : (
                    <ul className="list-disc pl-5">
                      <li>{data.teacherImprovements}</li>
                    </ul>
                  )}
                </div>

                {/* Overall */}
                <div className="space-y-1">
                  {isAdmin && editMode ? (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#182D4D]">→ Overall:</span>
                        <button
                          type="button"
                          disabled={fineTuningField !== null}
                          onClick={() => handleFineTune('teacherOverall', 'Teacher Overall', data.teacherOverall)}
                          className="print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-sans font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                        >
                          <Sparkles className={`w-3 h-3 ${fineTuningField === 'teacherOverall' ? 'animate-spin' : ''}`} />
                          <span>✨ Gemini Fine-tune</span>
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={data.teacherOverall}
                        onChange={(e) => onChange({ teacherOverall: e.target.value })}
                        className="w-full rounded-lg border border-amber-300 bg-amber-50/30 p-2 text-xs font-sans text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <p>
                      <strong>→ Overall:</strong> {data.teacherOverall}
                    </p>
                  )}
                </div>
              </div>

              {/* COACH FINAL FEEDBACK */}
              <div className="space-y-2 pt-2">
                <h3 className="font-bold text-[#00764B] text-sm sm:text-base font-serif">
                  Coach final feedback:
                </h3>

                {/* 1. Strengths */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-[#182D4D]">1. Strengths</div>
                    {isAdmin && editMode && (
                      <button
                        type="button"
                        disabled={fineTuningField !== null}
                        onClick={() => handleFineTune('coachStrengths', 'Coach Strengths', data.coachStrengths)}
                        className="print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-sans font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                      >
                        <Sparkles className={`w-3 h-3 ${fineTuningField === 'coachStrengths' ? 'animate-spin' : ''}`} />
                        <span>✨ Gemini Fine-tune</span>
                      </button>
                    )}
                  </div>
                  {isAdmin && editMode ? (
                    <textarea
                      rows={3}
                      value={data.coachStrengths}
                      onChange={(e) => onChange({ coachStrengths: e.target.value })}
                      className="w-full rounded-lg border border-amber-300 bg-amber-50/30 p-2 text-xs font-sans text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  ) : (
                    <ul className="list-disc pl-5">
                      <li>{data.coachStrengths}</li>
                    </ul>
                  )}
                </div>

                {/* 2. Areas for Improvement */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-[#182D4D]">2. Areas for Improvement</div>
                    {isAdmin && editMode && (
                      <button
                        type="button"
                        disabled={fineTuningField !== null}
                        onClick={() => handleFineTune('coachImprovements', 'Coach Areas for Improvement', data.coachImprovements)}
                        className="print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-sans font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                      >
                        <Sparkles className={`w-3 h-3 ${fineTuningField === 'coachImprovements' ? 'animate-spin' : ''}`} />
                        <span>✨ Gemini Fine-tune</span>
                      </button>
                    )}
                  </div>
                  {isAdmin && editMode ? (
                    <textarea
                      rows={3}
                      value={data.coachImprovements}
                      onChange={(e) => onChange({ coachImprovements: e.target.value })}
                      className="w-full rounded-lg border border-amber-300 bg-amber-50/30 p-2 text-xs font-sans text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                    />
                  ) : (
                    <ul className="list-disc pl-5">
                      <li>{data.coachImprovements}</li>
                    </ul>
                  )}
                </div>

                {/* Overall */}
                <div className="space-y-1">
                  {isAdmin && editMode ? (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#182D4D]">→ Overall:</span>
                        <button
                          type="button"
                          disabled={fineTuningField !== null}
                          onClick={() => handleFineTune('coachOverall', 'Coach Overall', data.coachOverall)}
                          className="print:hidden inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-sans font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer"
                        >
                          <Sparkles className={`w-3 h-3 ${fineTuningField === 'coachOverall' ? 'animate-spin' : ''}`} />
                          <span>✨ Gemini Fine-tune</span>
                        </button>
                      </div>
                      <textarea
                        rows={2}
                        value={data.coachOverall}
                        onChange={(e) => onChange({ coachOverall: e.target.value })}
                        className="w-full rounded-lg border border-amber-300 bg-amber-50/30 p-2 text-xs font-sans text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <p>
                      <strong>→ Overall:</strong> {data.coachOverall}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom-right quote mark + line */}
            <div className="flex items-center justify-end gap-2 -mr-4 mt-2">
              <div className="h-[2px] w-14 bg-[#00764B]" />
              <span className="text-4xl leading-none font-serif font-black text-[#00764B] select-none">”</span>
            </div>
          </div>

          {/* Closing Congratulations Footer */}
          <div className="mt-4 pt-3 text-center">
            {isAdmin && editMode ? (
              <textarea
                rows={2}
                value={data.closingNote}
                onChange={(e) => onChange({ closingNote: e.target.value })}
                className="w-full rounded-lg border border-amber-300 bg-amber-50/30 p-2 text-xs font-serif italic text-[#00764B] text-center focus:bg-white focus:outline-none"
              />
            ) : (
              <p className="text-xs sm:text-[13px] font-serif italic text-[#00764B] max-w-xl mx-auto leading-relaxed">
                {data.closingNote}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Learner-facing Print/PDF button when Ready */}
      {!isAdmin && data.isReady && (
        <div className="print:hidden flex justify-center">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-[#00764B] hover:bg-[#005f3c] text-white shadow-sm cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>{lang === 'en' ? 'Print / Save Final Report (PDF)' : 'In / Tải Final Report (PDF)'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

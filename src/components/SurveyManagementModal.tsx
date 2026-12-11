import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Download,
  Search,
  Filter,
  CheckCircle2,
  Award,
  Star,
  Heart,
  TrendingUp,
  MessageSquare,
  Sparkles,
  Smartphone,
  BookOpen,
  GraduationCap,
  Briefcase,
  AlertCircle,
  Building2,
  User,
  Calendar,
  Printer,
  BarChart3,
  ListFilter,
  ThumbsUp,
  Check,
  ChevronRight,
  Smile,
  Eye,
  Copy,
  ExternalLink,
  MailCheck,
  Clock,
  Send,
  AlertTriangle,
} from 'lucide-react';
import {
  SurveyResponse,
  SurveyType,
  CustomerSegment,
  DatePreset,
  PortalVisitRecord,
  PortalSurveyStatus,
  FollowUpClickResponse,
  loadSurveyResponses,
  calculateSurveyMetrics,
  exportSurveyResponsesToCsv,
  inferCustomerSegment,
  extractCompanyCode,
  isDateInPreset,
  loadPortalVisits,
  calculatePortalTrackingMetrics,
  getLowRatingCriteria,
  getFourWeekFollowUpDueDate,
  buildFourWeekFollowUpEmail,
  fetchFollowUpResponsesFromServer,
  sendFollowUpEmailViaServer,
} from '../services/surveyService';
import { inferHonorific } from '../utils/formatters';
import { AxcelaLogo } from './AxcelaLogo';

interface SurveyManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNotify?: (tone: 'success' | 'info' | 'warning' | 'error', msg: string) => void;
}

export const SurveyManagementModal: React.FC<SurveyManagementModalProps> = ({
  isOpen,
  onClose,
  onNotify,
}) => {
  if (!isOpen) return null;

  const [surveys, setSurveys] = useState<SurveyResponse[]>(() => loadSurveyResponses());
  const [portalVisits, setPortalVisits] = useState<PortalVisitRecord[]>(() => loadPortalVisits());
  const [activeTab, setActiveTab] = useState<'DASHBOARD' | 'LIST' | 'PORTAL_TRACKING' | 'FOLLOWUP_4W'>('DASHBOARD');
  const [followUpClicks, setFollowUpClicks] = useState<FollowUpClickResponse[]>([]);
  const [isLoadingFollowUps, setIsLoadingFollowUps] = useState(false);
  const [sendingFollowUpId, setSendingFollowUpId] = useState<string | null>(null);
  const [previewFollowUpEmail, setPreviewFollowUpEmail] = useState<{
    to: string;
    subject: string;
    htmlBody: string;
    textBody: string;
    studentName: string;
  } | null>(null);

  const refreshFollowUpClicks = async () => {
    setIsLoadingFollowUps(true);
    try {
      const data = await fetchFollowUpResponsesFromServer();
      setFollowUpClicks(data);
    } finally {
      setIsLoadingFollowUps(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void refreshFollowUpClicks();
    }
  }, [isOpen]);

  const followUpQueue = useMemo(() => {
    return surveys
      .map((s) => ({
        survey: s,
        lowCriteria: getLowRatingCriteria(s),
        dueDate: getFourWeekFollowUpDueDate(s.submittedAt),
      }))
      .filter((item) => item.lowCriteria.length > 0);
  }, [surveys]);

  // Filters
  const [filterSegment, setFilterSegment] = useState<'ALL' | CustomerSegment>('ALL');
  const [selectedCompany, setSelectedCompany] = useState<string>('ALL');
  const [filterType, setFilterType] = useState<'ALL' | SurveyType>('ALL');
  const [portalStatusFilter, setPortalStatusFilter] = useState<'ALL' | PortalSurveyStatus>('ALL');
  const [portalCheckpointFilter, setPortalCheckpointFilter] = useState<'ALL' | 'CP1' | 'CP2' | 'CP3'>('ALL');
  const [datePreset, setDatePreset] = useState<DatePreset>('ALL');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedResponse, setSelectedResponse] = useState<SurveyResponse | null>(null);

  // Trích xuất danh sách công ty B2B có trong dữ liệu
  const availableCompanies = useMemo(() => {
    const set = new Set<string>();
    surveys.forEach((s) => {
      const seg = s.customerSegment || inferCustomerSegment(s.classId, s.classLabel);
      if (seg === 'B2B') {
        const comp = s.companyCode || extractCompanyCode(s.classId, s.classLabel);
        if (comp && comp !== 'B2C (Cá nhân)') {
          set.add(comp);
        }
      }
    });
    return Array.from(set).sort();
  }, [surveys]);

  // Danh sách phản hồi đã lọc
  const filteredSurveys = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return surveys.filter((s) => {
      // 1. Phân khúc khách hàng (B2B vs B2C)
      const seg = s.customerSegment || inferCustomerSegment(s.classId, s.classLabel);
      if (filterSegment !== 'ALL' && seg !== filterSegment) return false;

      // 2. Lọc theo công ty cụ thể (khi là B2B)
      if (filterSegment === 'B2B' || filterSegment === 'ALL') {
        if (selectedCompany !== 'ALL') {
          const comp = s.companyCode || extractCompanyCode(s.classId, s.classLabel);
          if (comp !== selectedCompany) return false;
        }
      }

      // 3. Loại khảo sát (CP1, CP2, CP3)
      if (filterType !== 'ALL' && s.surveyType !== filterType) return false;

      // 4. Khoảng thời gian
      if (!isDateInPreset(s.submittedAt, datePreset, fromDate, toDate)) return false;

      // 5. Tìm kiếm từ khóa
      if (!q) return true;
      const comp = s.companyCode || extractCompanyCode(s.classId, s.classLabel);
      return (
        s.studentId.toLowerCase().includes(q) ||
        s.studentName.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.classId || '').toLowerCase().includes(q) ||
        (s.classLabel || '').toLowerCase().includes(q) ||
        comp.toLowerCase().includes(q) ||
        seg.toLowerCase().includes(q)
      );
    });
  }, [surveys, filterSegment, selectedCompany, filterType, datePreset, fromDate, toDate, searchQuery]);

  // Tính toán toàn bộ chỉ số CSAT & NPS theo bộ lọc động
  const metrics = useMemo(() => calculateSurveyMetrics(filteredSurveys), [filteredSurveys]);

  // Danh sách lượt mở Portal đã lọc
  const filteredPortalVisits = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return portalVisits.filter((r) => {
      // 1. Phân khúc khách hàng (B2B vs B2C)
      const seg = r.customerSegment || inferCustomerSegment(r.classCode, r.classLabel);
      if (filterSegment !== 'ALL' && seg !== filterSegment) return false;

      // 2. Lọc theo công ty cụ thể
      if (filterSegment === 'B2B' || filterSegment === 'ALL') {
        if (selectedCompany !== 'ALL') {
          const comp = r.companyCode || extractCompanyCode(r.classCode, r.classLabel);
          if (comp !== selectedCompany) return false;
        }
      }

      // 3. Trạng thái khảo sát / Portal
      if (portalStatusFilter !== 'ALL' && r.surveyStatus !== portalStatusFilter) return false;

      // 4. Lọc cột mốc chặng
      if (portalCheckpointFilter !== 'ALL' && r.checkpoint !== portalCheckpointFilter) return false;

      // 5. Tìm kiếm từ khóa
      if (!q) return true;
      const comp = r.companyCode || extractCompanyCode(r.classCode, r.classLabel);
      return (
        r.studentId.toLowerCase().includes(q) ||
        r.studentName.toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.classCode || '').toLowerCase().includes(q) ||
        comp.toLowerCase().includes(q) ||
        seg.toLowerCase().includes(q)
      );
    });
  }, [portalVisits, filterSegment, selectedCompany, portalStatusFilter, portalCheckpointFilter, searchQuery]);

  // Tính toán chỉ số Funnel Mở Portal & Khảo Sát
  const portalMetrics = useMemo(() => calculatePortalTrackingMetrics(filteredPortalVisits), [filteredPortalVisits]);

  // Mô tả khoảng thời gian đang lọc
  const dateRangeText = useMemo(() => {
    if (datePreset === 'TODAY') return 'Hôm nay';
    if (datePreset === 'THIS_WEEK') return 'Tuần này';
    if (datePreset === 'THIS_MONTH') return 'Tháng này';
    if (datePreset === 'THIS_QUARTER') return 'Quý này (Q4/2026)';
    if (datePreset === 'THIS_YEAR') return 'Năm 2026';
    if (fromDate || toDate) {
      return `Từ ${fromDate || '...'} đến ${toDate || '...'}`;
    }
    return 'Toàn bộ thời gian';
  }, [datePreset, fromDate, toDate]);

  // Xuất file CSV
  const handleExportCsv = () => {
    const csv = exportSurveyResponsesToCsv(filteredSurveys);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const compSlug = selectedCompany !== 'ALL' ? `_${selectedCompany.replace(/[^a-zA-Z0-9]/g, '_')}` : '';
    a.download = `Axcela_CSAT_NPS_Report${compSlug}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (onNotify) onNotify('success', `Đã xuất ${filteredSurveys.length} phản hồi ra file CSV thành công!`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-2 sm:p-5 print:p-0 print:bg-white"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-6xl rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[94vh] print:max-h-none print:shadow-none print:border-none print:rounded-none">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-3.5 bg-slate-50 print:hidden">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#00764B] flex items-center justify-center shadow-xs">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Phân tích Khảo sát CSAT &amp; NPS Axcela
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                  {filteredSurveys.length} / {surveys.length} phản hồi
                </span>
                {filterSegment === 'B2B' && selectedCompany !== 'ALL' && (
                  <span className="px-2 py-0.5 rounded-full bg-slate-800 text-white text-xs font-bold">
                    {selectedCompany}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Báo cáo phân tích chất lượng đào tạo, hỗ trợ trình chiếu trực tiếp cho khách hàng HR Doanh nghiệp &amp; Học viên cá nhân
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Tabs */}
            <div className="inline-flex rounded-xl border border-slate-300 bg-white p-1 text-xs font-bold shadow-2xs">
              <button
                type="button"
                onClick={() => setActiveTab('DASHBOARD')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'DASHBOARD'
                    ? 'bg-[#00764B] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Biểu Đồ &amp; Báo Cáo HR</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('LIST')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'LIST'
                    ? 'bg-[#182D4D] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ListFilter className="w-3.5 h-3.5" />
                <span>Danh Sách Phản Hồi ({filteredSurveys.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('PORTAL_TRACKING')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'PORTAL_TRACKING'
                    ? 'bg-amber-600 text-white shadow-xs font-black'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Theo Dõi Mở Báo Cáo &amp; Khảo Sát ({portalMetrics.viewedCount}/{portalMetrics.total})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('FOLLOWUP_4W');
                  void refreshFollowUpClicks();
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                  activeTab === 'FOLLOWUP_4W'
                    ? 'bg-rose-600 text-white shadow-xs font-black'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MailCheck className="w-3.5 h-3.5" />
                <span>Follow-up 4 Tuần ({followUpQueue.length} · 1-Click: {followUpClicks.length})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs transition-colors cursor-pointer"
              title="In hoặc lưu PDF báo cáo trình chiếu cho HR"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>In / PDF</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#00764B] hover:bg-[#005f3c] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              title="Xuất file CSV báo cáo phân tích theo bộ lọc hiện tại"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất CSV</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
              title="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Toolbar: Filters (Thời gian · Phân khúc · Mã công ty · Cột mốc) */}
        <div className="p-3.5 border-b border-slate-200 bg-white space-y-2.5 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {/* Filter Phân khúc */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setFilterSegment('ALL');
                    setSelectedCompany('ALL');
                  }}
                  className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    filterSegment === 'ALL' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Tất cả Phân khúc
                </button>
                <button
                  type="button"
                  onClick={() => setFilterSegment('B2B')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    filterSegment === 'B2B' ? 'bg-slate-800 text-white shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 className="w-3 h-3" />
                  <span>B2B Doanh nghiệp</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterSegment('B2C');
                    setSelectedCompany('ALL');
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                    filterSegment === 'B2C' ? 'bg-purple-700 text-white shadow-2xs' : 'text-purple-700 hover:text-purple-900'
                  }`}
                >
                  <User className="w-3 h-3" />
                  <span>B2C Cá nhân (PBL/AX)</span>
                </button>
              </div>

              {/* Lọc theo Công ty Khách hàng B2B */}
              {(filterSegment === 'B2B' || filterSegment === 'ALL') && (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium">
                  <Building2 className="w-3.5 h-3.5 text-slate-500" />
                  <span className="text-slate-500 font-semibold">Công ty:</span>
                  <select
                    value={selectedCompany}
                    onChange={(e) => setSelectedCompany(e.target.value)}
                    className="bg-transparent border-none text-slate-800 font-bold focus:outline-none cursor-pointer max-w-[200px] truncate"
                  >
                    <option value="ALL">Toàn bộ Công ty B2B</option>
                    {availableCompanies.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Lọc theo Loại khảo sát / Checkpoint */}
              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setFilterType('ALL')}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    filterType === 'ALL' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Tất cả mốc
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('CHECK_IN')}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    filterType === 'CHECK_IN' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Check-in CP1
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('MIDTERM')}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    filterType === 'MIDTERM' ? 'bg-teal-700 text-white shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Giữa kỳ CP2
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('FINAL')}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    filterType === 'FINAL' ? 'bg-[#182D4D] text-white shadow-2xs' : 'text-slate-600'
                  }`}
                >
                  Cuối kỳ CP3
                </button>
              </div>
            </div>

            {/* Search Box */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm học viên, công ty, mã lớp..."
                className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Hàng bộ lọc thời gian: Tuần, Tháng, Quý, Năm, Date picker */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-slate-500 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>Thời gian:</span>
              </span>
              {(
                [
                  { key: 'ALL', label: 'Tất cả' },
                  { key: 'TODAY', label: 'Hôm nay' },
                  { key: 'THIS_WEEK', label: 'Tuần này' },
                  { key: 'THIS_MONTH', label: 'Tháng này' },
                  { key: 'THIS_QUARTER', label: 'Quý này' },
                  { key: 'THIS_YEAR', label: 'Năm nay' },
                ] as { key: DatePreset; label: string }[]
              ).map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => {
                    setDatePreset(preset.key);
                    setFromDate('');
                    setToDate('');
                  }}
                  className={`px-2.5 py-1 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
                    datePreset === preset.key && !fromDate && !toDate
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-400 font-bold'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Custom Date Range Picker */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500 font-medium">Hoặc từ:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setDatePreset('CUSTOM');
                }}
                className="px-2 py-0.5 rounded border border-slate-300 text-xs text-slate-700 bg-white"
              />
              <span className="text-[11px] text-slate-500 font-medium">đến:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setDatePreset('CUSTOM');
                }}
                className="px-2 py-0.5 rounded border border-slate-300 text-xs text-slate-700 bg-white"
              />
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                    setDatePreset('ALL');
                  }}
                  className="text-xs text-rose-600 font-bold hover:underline cursor-pointer ml-1"
                >
                  Xóa lọc ngày
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-slate-50/50">
          {activeTab === 'DASHBOARD' ? (
            /* TAB 1: EXECUTIVE HR PRESENTATION & CHARTS */
            <div className="space-y-6 max-w-5xl mx-auto">
              {/* Presentation Header Card */}
              <div className="bg-linear-to-r from-[#182D4D] via-[#113a48] to-[#00764B] rounded-3xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-white/20 text-emerald-200 text-xs font-bold tracking-wider uppercase">
                        Báo Cáo Trình Chiếu HR &amp; Quản Lý Chất Lượng
                      </span>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/30 text-white text-xs font-bold">
                        {dateRangeText}
                      </span>
                    </div>

                    <h1 className="font-display text-xl sm:text-2xl font-black text-white tracking-tight">
                      {filterSegment === 'B2B' && selectedCompany !== 'ALL'
                        ? `Báo Cáo CSAT & NPS · ${selectedCompany}`
                        : filterSegment === 'B2B'
                        ? 'Báo Cáo CSAT & NPS Toàn Bộ Khách Hàng Doanh Nghiệp (B2B)'
                        : filterSegment === 'B2C'
                        ? 'Báo Cáo CSAT & NPS Học Viên Cá Nhân (B2C)'
                        : 'Báo Cáo Tổng Hợp Đánh Giá Chất Lượng Đào Tạo Axcela'}
                    </h1>

                    <p className="text-xs sm:text-sm text-slate-200 max-w-2xl leading-relaxed">
                      Tổng hợp từ <b>{metrics.total} học viên</b> tham gia đánh giá. Dữ liệu đo lường mức độ hài lòng (CSAT), chỉ số giới thiệu (NPS) và tỷ lệ tiến bộ thực tế.
                    </p>
                  </div>

                  <div className="shrink-0 bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/20 text-center min-w-[140px]">
                    <div className="text-[11px] font-bold text-emerald-200 uppercase tracking-wider">Chỉ Số CSAT Chung</div>
                    <div className="text-4xl font-black text-white mt-1">{metrics.csatPct}%</div>
                    <div className="text-[10px] text-emerald-100 mt-1">Đạt chuẩn kỳ vọng cao</div>
                  </div>
                </div>
              </div>

              {/* 4 Hero KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">Chỉ số CSAT</span>
                    <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                      <ThumbsUp className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-emerald-700 mt-1">{metrics.csatPct}%</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {metrics.veryHappyCount + metrics.happyCount}/{metrics.total} học viên hài lòng
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">Net NPS Score</span>
                    <span className="p-1.5 rounded-lg bg-indigo-100 text-indigo-700">
                      <Star className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-indigo-700 mt-1">
                    {metrics.netPromoterScore > 0 ? `+${metrics.netPromoterScore}` : metrics.netPromoterScore}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Điểm TB: <b>{metrics.avgNps}/10</b> ({metrics.promoters} người ủng hộ)
                  </div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">Cảm nhận Tiến bộ</span>
                    <span className="p-1.5 rounded-lg bg-teal-100 text-teal-700">
                      <TrendingUp className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-teal-700 mt-1">{metrics.progressPct}%</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Học viên nhận thấy tiến bộ rõ</div>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500">Muốn học khóa sau</span>
                    <span className="p-1.5 rounded-lg bg-sky-100 text-sky-700">
                      <Heart className="w-3.5 h-3.5" />
                    </span>
                  </div>
                  <div className="text-2xl font-black text-sky-700 mt-1">{metrics.continuePct}%</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Muốn tiếp tục nâng chuẩn CEFR</div>
                </div>
              </div>

              {/* Main Charts Grid: 2 Columns */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Chart 1: CSAT Score theo 6 Trụ Cột Đào Tạo */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-4 h-4 text-[#00764B]" />
                      <h3 className="font-bold text-sm text-[#182D4D]">
                        Mức Độ Hài Lòng Theo 6 Trụ Cột Đào Tạo
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium">% Hài lòng &amp; Rất hài lòng</span>
                  </div>

                  <div className="space-y-3 font-sans">
                    {[
                      { label: 'Giáo viên (Foundation)', pct: metrics.teacherSatisfactionPct, color: 'bg-emerald-600' },
                      { label: 'Tài liệu học với Giáo viên', pct: metrics.teacherMaterialsSatisfactionPct, color: 'bg-emerald-500' },
                      { label: 'Huấn luyện viên (Coaching 1-1)', pct: metrics.coachSatisfactionPct, color: 'bg-teal-600' },
                      { label: 'Tài liệu học Coaching', pct: metrics.coachMaterialsSatisfactionPct, color: 'bg-teal-500' },
                      { label: 'Ứng dụng App & Adviser', pct: metrics.appSatisfactionPct, color: 'bg-indigo-600' },
                      { label: 'Đội ngũ Hỗ trợ Axcela', pct: metrics.supportSatisfactionPct, color: 'bg-sky-600' },
                    ].map((pillar) => (
                      <div key={pillar.label} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                          <span>{pillar.label}</span>
                          <span className="font-bold text-slate-900">{pillar.pct}%</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                          <div
                            className={`${pillar.color} h-full rounded-full transition-all duration-500`}
                            style={{ width: `${pillar.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Chart 2: Phân Bổ Mức Độ Hài Lòng & NPS Breakdown */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div className="flex items-center gap-2">
                      <Star className="w-4 h-4 text-amber-500" />
                      <h3 className="font-bold text-sm text-[#182D4D]">
                        Phân Bổ Cảm Xúc &amp; Net Promoter Score (NPS)
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium">Thang điểm 0 - 10</span>
                  </div>

                  {/* Sentiment Bar */}
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-700">Tỷ lệ đánh giá cảm xúc:</div>
                    <div className="grid grid-cols-4 gap-2 text-center text-xs">
                      <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                        <div className="text-lg">😍</div>
                        <div className="font-extrabold mt-0.5">{metrics.veryHappyPct}%</div>
                        <div className="text-[10px] text-slate-500">Rất hài lòng ({metrics.veryHappyCount})</div>
                      </div>
                      <div className="p-2 rounded-xl bg-teal-50 border border-teal-200 text-teal-900">
                        <div className="text-lg">😊</div>
                        <div className="font-extrabold mt-0.5">{metrics.happyPct}%</div>
                        <div className="text-[10px] text-slate-500">Hài lòng ({metrics.happyCount})</div>
                      </div>
                      <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                        <div className="text-lg">😐</div>
                        <div className="font-extrabold mt-0.5">{metrics.neutralPct}%</div>
                        <div className="text-[10px] text-slate-500">Bình thường ({metrics.neutralCount})</div>
                      </div>
                      <div className="p-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-900">
                        <div className="text-lg">😩</div>
                        <div className="font-extrabold mt-0.5">{metrics.unhappyPct}%</div>
                        <div className="text-[10px] text-slate-500">Chưa hài lòng ({metrics.unhappyCount})</div>
                      </div>
                    </div>
                  </div>

                  {/* NPS Breakdown */}
                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-700">Phân loại khách hàng NPS:</span>
                      <span className="text-indigo-700 font-extrabold">Net NPS: {metrics.netPromoterScore}</span>
                    </div>

                    <div className="w-full bg-slate-100 h-3.5 rounded-full overflow-hidden flex">
                      <div
                        className="bg-emerald-500 h-full transition-all"
                        style={{ width: `${metrics.total > 0 ? (metrics.promoters / metrics.total) * 100 : 0}%` }}
                        title={`Promoters (9-10đ): ${metrics.promoters}`}
                      />
                      <div
                        className="bg-amber-400 h-full transition-all"
                        style={{ width: `${metrics.total > 0 ? (metrics.passives / metrics.total) * 100 : 0}%` }}
                        title={`Passives (7-8đ): ${metrics.passives}`}
                      />
                      <div
                        className="bg-rose-500 h-full transition-all"
                        style={{ width: `${metrics.total > 0 ? (metrics.detractors / metrics.total) * 100 : 0}%` }}
                        title={`Detractors (0-6đ): ${metrics.detractors}`}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-600 font-medium pt-1">
                      <div className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
                        <span>Ủng hộ (9-10đ): <b>{metrics.promoters}</b></span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                        <span>Trung lập (7-8đ): <b>{metrics.passives}</b></span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
                        <span>Chưa hài lòng (0-6đ): <b>{metrics.detractors}</b></span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 2-Column Insights: Top Khen Ngợi vs Top Cần Cải Thiện */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Top Praises */}
                <div className="bg-emerald-50/50 rounded-2xl border border-emerald-200 p-5 shadow-2xs space-y-3">
                  <div className="flex items-center gap-2 border-b border-emerald-200/70 pb-2">
                    <ThumbsUp className="w-4 h-4 text-emerald-700" />
                    <h3 className="font-bold text-sm text-emerald-950">
                      Điểm Học Viên Khen Ngợi Nhiều Nhất
                    </h3>
                  </div>
                  {metrics.topTeacherPraises.length === 0 && metrics.topCoachPraises.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">Chưa có dữ liệu khen ngợi</p>
                  ) : (
                    <div className="space-y-2">
                      {[...metrics.topTeacherPraises, ...metrics.topCoachPraises]
                        .slice(0, 5)
                        .map(([praise, count]) => (
                          <div
                            key={praise}
                            className="flex items-center justify-between text-xs bg-white p-2.5 rounded-xl border border-emerald-100 shadow-2xs"
                          >
                            <span className="font-medium text-emerald-900">• {praise}</span>
                            <span className="font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px]">
                              {count} lượt
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Top Adjustments */}
                <div className="bg-amber-50/50 rounded-2xl border border-amber-200 p-5 shadow-2xs space-y-3">
                  <div className="flex items-center gap-2 border-b border-amber-200/70 pb-2">
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                    <h3 className="font-bold text-sm text-amber-950">
                      Điểm Cần Điều Chỉnh Để Tối Ưu Hóa
                    </h3>
                  </div>
                  {metrics.topTeacherAdjustments.length === 0 && metrics.topCoachAdjustments.length === 0 ? (
                    <p className="text-xs text-slate-500 italic">Không có điểm nào cần điều chỉnh</p>
                  ) : (
                    <div className="space-y-2">
                      {[...metrics.topTeacherAdjustments, ...metrics.topCoachAdjustments]
                        .slice(0, 5)
                        .map(([adj, count]) => (
                          <div
                            key={adj}
                            className="flex items-center justify-between text-xs bg-white p-2.5 rounded-xl border border-amber-100 shadow-2xs"
                          >
                            <span className="font-medium text-amber-900">• {adj}</span>
                            <span className="font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px]">
                              {count} lượt
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Trích Dẫn Thực Tế Từ Học Viên (Testimonials / Voice of Learner) */}
              {metrics.testimonials.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-4 h-4 text-indigo-600" />
                      <h3 className="font-bold text-sm text-[#182D4D]">
                        Ý Kiến &amp; Lời Nhắn Gửi Thực Tế Từ Học Viên
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-400">Trích từ phản hồi gần nhất</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {metrics.testimonials.map((t, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-1.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">{t.name}</span>
                          <span className="text-[10px] font-semibold text-slate-500">{t.company}</span>
                        </div>
                        <p className="text-slate-700 italic leading-relaxed">
                          &ldquo;{t.quote}&rdquo;
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* TAB 2: DETAILED RESPONSES TABLE */
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-xs">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-semibold uppercase tracking-wider sticky top-0 z-10">
                  <tr>
                    <th className="py-2.5 px-3">Học viên &amp; Đơn vị</th>
                    <th className="py-2.5 px-3 text-center">Phân khúc</th>
                    <th className="py-2.5 px-3">Loại khảo sát</th>
                    <th className="py-2.5 px-3 text-center">GV</th>
                    <th className="py-2.5 px-3 text-center">HLV Coach</th>
                    <th className="py-2.5 px-3 text-center">App</th>
                    <th className="py-2.5 px-3 text-center">NPS</th>
                    <th className="py-2.5 px-3 text-center">Tiến bộ</th>
                    <th className="py-2.5 px-3">Góp ý nổi bật</th>
                    <th className="py-2.5 px-3 text-center">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-sans">
                  {filteredSurveys.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-slate-400">
                        <AlertCircle className="w-7 h-7 mx-auto mb-1 text-slate-300" />
                        <span>Không có phản hồi khảo sát nào phù hợp bộ lọc hiện tại</span>
                      </td>
                    </tr>
                  ) : (
                    filteredSurveys.map((r) => {
                      const seg = r.customerSegment || inferCustomerSegment(r.classId, r.classLabel);
                      const comp = r.companyCode || extractCompanyCode(r.classId, r.classLabel);

                      return (
                        <tr key={r.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-2.5 px-3">
                            <div className="font-bold text-slate-900">{r.studentName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {r.studentId} · {comp}
                            </div>
                          </td>

                          {/* Phân khúc B2B / B2C */}
                          <td className="py-2.5 px-3 text-center whitespace-nowrap">
                            {seg === 'B2C' ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                                <User className="w-2.5 h-2.5" />
                                <span>B2C</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-800 border border-slate-300">
                                <Building2 className="w-2.5 h-2.5" />
                                <span>B2B</span>
                              </span>
                            )}
                          </td>

                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                r.surveyType === 'CHECK_IN'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : r.surveyType === 'MIDTERM'
                                  ? 'bg-teal-100 text-teal-800'
                                  : 'bg-[#182D4D]/10 text-[#182D4D]'
                              }`}
                            >
                              {r.surveyType === 'CHECK_IN'
                                ? 'Check-in (CP1)'
                                : r.surveyType === 'MIDTERM'
                                ? 'Giữa kỳ (CP2)'
                                : 'Cuối kỳ (CP3)'}
                            </span>
                            <div className="text-[10px] text-slate-400 mt-0.5">{r.submittedAt.split(' ')[0]}</div>
                          </td>

                          <td className="py-2.5 px-3 text-center font-medium">
                            <span title={r.teacherRating}>{r.teacherRating.split(' ')[0]}</span>
                          </td>

                          <td className="py-2.5 px-3 text-center font-medium">
                            <span title={r.coachRating}>{r.coachRating.split(' ')[0]}</span>
                          </td>

                          <td className="py-2.5 px-3 text-center font-medium">
                            {r.hasApp && r.appRating ? (
                              <span title={r.appRating}>{r.appRating.split(' ')[0]}</span>
                            ) : (
                              <span className="text-slate-300 text-[10px]">-</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-center font-bold">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] ${
                                r.npsScore >= 9
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : r.npsScore >= 7
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {r.npsScore}/10
                            </span>
                          </td>

                          <td className="py-2.5 px-3 text-center">
                            {r.feelProgress ? (
                              <span className="text-emerald-700 font-bold">✓ Có</span>
                            ) : (
                              <span className="text-slate-400">Chưa</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 max-w-xs">
                            {r.teacherComment || r.additionalFeedback ? (
                              <p className="text-[11px] text-slate-700 line-clamp-2 italic">
                                &ldquo;{r.teacherComment || r.additionalFeedback}&rdquo;
                              </p>
                            ) : (
                              <span className="text-slate-400 italic text-[10px]">Không có ghi chú thêm</span>
                            )}
                          </td>

                          <td className="py-2.5 px-3 text-center">
                            <button
                              type="button"
                              onClick={() => setSelectedResponse(r)}
                              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer transition-colors"
                            >
                              Xem
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 3: THEO DÕI MỞ PORTAL & KHẢO SÁT */}
          {activeTab === 'PORTAL_TRACKING' && (
            <div className="space-y-4">
              {/* Funnel & KPI Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs">
                  <div className="flex items-center justify-between text-slate-500 text-[11px] font-semibold mb-1">
                    <span>Tổng gửi email</span>
                    <MailCheck className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="text-xl font-black text-slate-900 font-display">
                    {portalMetrics.total}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Học viên được gửi link Báo cáo
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200 shadow-2xs">
                  <div className="flex items-center justify-between text-sky-700 text-[11px] font-semibold mb-1">
                    <span>Đã mở xem Báo cáo</span>
                    <Eye className="w-4 h-4 text-sky-600" />
                  </div>
                  <div className="text-xl font-black text-sky-950 font-display">
                    {portalMetrics.viewedCount}
                    <span className="text-xs font-bold text-sky-600 ml-1.5">
                      ({portalMetrics.viewRatePct}%)
                    </span>
                  </div>
                  <div className="text-[10px] text-sky-600 mt-0.5">
                    Tỷ lệ click mở xem báo cáo
                  </div>
                </div>

                {/* Nhóm trọng tâm: ĐÃ XEM NHƯNG CHƯA LÀM SURVEY */}
                <div className="p-3.5 rounded-2xl bg-linear-to-br from-amber-50 to-orange-50 border-2 border-amber-300 shadow-xs relative overflow-hidden">
                  <div className="flex items-center justify-between text-amber-800 text-[11px] font-bold mb-1">
                    <span className="flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                      Xem rồi, chưa làm survey
                    </span>
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  </div>
                  <div className="text-xl font-black text-amber-950 font-display">
                    {portalMetrics.viewedNotSubmittedCount}
                    <span className="text-xs font-bold text-amber-700 ml-1.5">
                      (
                      {portalMetrics.viewedCount > 0
                        ? Math.round(
                            (portalMetrics.viewedNotSubmittedCount / portalMetrics.viewedCount) * 100
                          )
                        : 0}
                      %)
                    </span>
                  </div>
                  <div className="text-[10px] text-amber-800 font-semibold mt-0.5">
                    ⚡ Cần follow-up / gửi nhắc nhở
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 shadow-2xs">
                  <div className="flex items-center justify-between text-emerald-800 text-[11px] font-semibold mb-1">
                    <span>Đã hoàn tất survey</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="text-xl font-black text-emerald-950 font-display">
                    {portalMetrics.completedCount}
                    <span className="text-xs font-bold text-emerald-700 ml-1.5">
                      ({portalMetrics.surveyConversionRatePct}%)
                    </span>
                  </div>
                  <div className="text-[10px] text-emerald-600 mt-0.5">
                    Conversion rate trên lượt xem
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 shadow-2xs">
                  <div className="flex items-center justify-between text-slate-500 text-[11px] font-semibold mb-1">
                    <span>Chưa mở Báo cáo</span>
                    <Clock className="w-4 h-4 text-slate-400" />
                  </div>
                  <div className="text-xl font-black text-slate-700 font-display">
                    {portalMetrics.notViewedCount}
                  </div>
                  <div className="text-[10px] text-slate-400 mt-0.5">
                    Chưa từng click link email
                  </div>
                </div>
              </div>

              {/* Sub-toolbar Filters for Tracking */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                {/* Trạng thái khảo sát Filter Pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-slate-500 font-semibold text-[11px] mr-1">Trạng thái:</span>
                  <button
                    type="button"
                    onClick={() => setPortalStatusFilter('ALL')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      portalStatusFilter === 'ALL'
                        ? 'bg-slate-800 text-white shadow-xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Tất cả ({portalMetrics.total})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortalStatusFilter('VIEWED_NOT_SUBMITTED')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      portalStatusFilter === 'VIEWED_NOT_SUBMITTED'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
                    }`}
                  >
                    <AlertTriangle className="w-3 h-3 text-amber-500" />
                    <span>Đã xem - Chưa làm survey ({portalMetrics.viewedNotSubmittedCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortalStatusFilter('COMPLETED')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      portalStatusFilter === 'COMPLETED'
                        ? 'bg-[#00764B] text-white shadow-xs'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    <span>Đã nộp survey ({portalMetrics.completedCount})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortalStatusFilter('NOT_VIEWED')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                      portalStatusFilter === 'NOT_VIEWED'
                        ? 'bg-slate-700 text-white shadow-xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    Chưa mở ({portalMetrics.notViewedCount})
                  </button>
                </div>

                {/* Checkpoint Filter Pills */}
                <div className="flex items-center gap-1">
                  <span className="text-slate-500 font-semibold text-[11px] mr-1">Chặng:</span>
                  {(['ALL', 'CP1', 'CP2', 'CP3'] as const).map((cp) => (
                    <button
                      key={cp}
                      type="button"
                      onClick={() => setPortalCheckpointFilter(cp)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                        portalCheckpointFilter === cp
                          ? 'bg-[#182D4D] text-white'
                          : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {cp === 'ALL' ? 'Tất cả' : cp}
                    </button>
                  ))}
                </div>
              </div>

              {/* Table of Portal Visits */}
              <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="py-3 px-3">Học viên</th>
                      <th className="py-3 px-3">Lớp &amp; Chặng</th>
                      <th className="py-3 px-3">Phân khúc / Công ty</th>
                      <th className="py-3 px-3">Mở lần đầu &amp; Lượt xem</th>
                      <th className="py-3 px-3">Nguồn</th>
                      <th className="py-3 px-3 text-center">Trạng thái Khảo sát</th>
                      <th className="py-3 px-3 text-center">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPortalVisits.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400">
                          Không tìm thấy dữ liệu lượt xem Báo cáo nào phù hợp với bộ lọc hiện tại.
                        </td>
                      </tr>
                    ) : (
                      filteredPortalVisits.map((rec) => {
                        const isCompleted = rec.surveyStatus === 'COMPLETED';
                        const isViewedNotSubmitted = rec.surveyStatus === 'VIEWED_NOT_SUBMITTED';
                        const portalSlug = `${rec.studentId}-${rec.checkpoint}`;
                        const portalUrl = `${window.location.origin}/axcela-report/${portalSlug}?src=email`;

                        return (
                          <tr
                            key={rec.id}
                            className={`hover:bg-slate-50 transition-colors ${
                              isViewedNotSubmitted ? 'bg-amber-50/30' : ''
                            }`}
                          >
                            <td className="py-2.5 px-3">
                              <div className="font-bold text-slate-900">{rec.studentName}</div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                {rec.studentId}
                              </div>
                              {rec.email && (
                                <div className="text-[10px] text-slate-500">{rec.email}</div>
                              )}
                            </td>

                            <td className="py-2.5 px-3">
                              <div className="font-semibold text-slate-800">
                                {rec.classCode || 'Chưa gán'}
                              </div>
                              <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded-md bg-[#182D4D] text-white text-[10px] font-bold">
                                {rec.checkpoint}
                              </span>
                            </td>

                            <td className="py-2.5 px-3">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  rec.customerSegment === 'B2C'
                                    ? 'bg-purple-100 text-purple-800 border border-purple-200'
                                    : 'bg-slate-100 text-slate-800 border border-slate-300'
                                }`}
                              >
                                {rec.customerSegment === 'B2C'
                                  ? 'B2C Cá nhân'
                                  : rec.companyCode || 'B2B Doanh nghiệp'}
                              </span>
                            </td>

                            <td className="py-2.5 px-3 text-[11px]">
                              {rec.firstVisitedAt ? (
                                <div>
                                  <div className="text-slate-800 font-medium">
                                    {rec.firstVisitedAt.slice(0, 16)}
                                  </div>
                                  <div className="text-[10px] text-slate-400 mt-0.5">
                                    Đã xem <b>{rec.visitCount || 1}</b> lần (Gần nhất:{' '}
                                    {rec.lastVisitedAt ? rec.lastVisitedAt.slice(11, 16) : 'N/A'})
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-400 italic">Chưa mở</span>
                              )}
                            </td>

                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold uppercase">
                                {rec.source || 'Email'}
                              </span>
                            </td>

                            <td className="py-2.5 px-3 text-center">
                              {isCompleted ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold border border-emerald-300">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Đã làm survey</span>
                                  </span>
                                  {rec.npsScore !== undefined && (
                                    <span className="text-[10px] text-emerald-700 font-extrabold mt-0.5">
                                      NPS: {rec.npsScore}/10 · {rec.csatRating?.slice(0, 2) || '😍'}
                                    </span>
                                  )}
                                </div>
                              ) : isViewedNotSubmitted ? (
                                <div className="inline-flex flex-col items-center">
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-extrabold border border-amber-300 shadow-2xs animate-pulse">
                                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Đã xem · Chưa làm</span>
                                  </span>
                                  <span className="text-[9px] text-amber-800 font-bold mt-0.5">
                                    Cần nhắc nhở survey
                                  </span>
                                </div>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-semibold border border-slate-200">
                                  <Clock className="w-3 h-3 text-slate-400" />
                                  <span>Chưa mở xem</span>
                                </span>
                              )}
                            </td>

                            <td className="py-2.5 px-3 text-center">
                              <div className="inline-flex items-center gap-1.5">
                                <a
                                  href={`/axcela-report/${portalSlug}?src=email`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1.5 rounded-lg bg-sky-50 text-sky-700 hover:bg-sky-100 transition-colors"
                                  title="Mở trang Báo cáo của học viên này"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>

                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard.writeText(portalUrl);
                                    if (onNotify) {
                                      onNotify(
                                        'success',
                                        `Đã copy link Báo cáo của học viên ${rec.studentName}!`
                                      );
                                    }
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                                  title="Sao chép link Báo cáo cá nhân hóa"
                                >
                                  <Copy className="w-3.5 h-3.5" />
                                </button>

                                {isViewedNotSubmitted && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (onNotify) {
                                        onNotify(
                                          'info',
                                          `Đã gửi thông báo nhắc học viên ${rec.studentName} hoàn tất khảo sát chặng ${rec.checkpoint}!`
                                        );
                                      }
                                    }}
                                    className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10px] inline-flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                                    title="Gửi email/tin nhắn nhắc nhở học viên hoàn thành khảo sát"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>Nhắc</span>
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
            </div>
          )}

          {/* TAB 4: FOLLOW-UP 4 TUẦN (RATING 1-2) & PHẢN HỒI 1-CLICK TỪ EMAIL */}
          {activeTab === 'FOLLOWUP_4W' && (
            <div className="space-y-6">
              {/* 1. Phản hồi 1-Click mới nhận từ Email */}
              <div className="bg-white rounded-2xl border border-emerald-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 bg-gradient-to-r from-emerald-50 to-teal-50 border-b border-emerald-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-emerald-950 flex items-center gap-2">
                      <span>📬 Phản hồi 1-Click từ Email Follow-up 4 tuần</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] bg-emerald-700 text-white">
                        {followUpClicks.length} phản hồi
                      </span>
                    </h4>
                    <p className="text-[11px] text-emerald-800 mt-0.5">
                      Khi học viên bấm chọn trực tiếp trên Email (😍 Rất hài lòng / 😊 Hài lòng / ⚠️ Vẫn cần cải thiện), hệ thống tự động lưu tại đây và bắn cảnh báo ngay vào group Lark QA.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isLoadingFollowUps}
                    onClick={() => void refreshFollowUpClicks()}
                    className="px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold cursor-pointer"
                  >
                    {isLoadingFollowUps ? 'Đang tải...' : '🔄 Làm mới dữ liệu'}
                  </button>
                </div>

                {followUpClicks.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    Chưa có học viên nào bấm phản hồi 1-Click từ email Follow-up. Khi học viên bấm nút trong email, kết quả sẽ xuất hiện ngay tại đây và báo về group Lark!
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase text-slate-500">
                        <tr>
                          <th className="py-2.5 px-4">Học viên</th>
                          <th className="py-2.5 px-4">Tiêu chí &amp; Ngày góp ý gốc</th>
                          <th className="py-2.5 px-4">Thay đổi cảm nhận</th>
                          <th className="py-2.5 px-4">Ghi chú thêm của HV</th>
                          <th className="py-2.5 px-4">Thời gian bấm</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {followUpClicks.map((fc) => (
                          <tr key={fc.id} className={fc.newRating <= 2 ? 'bg-rose-50/40' : 'hover:bg-slate-50'}>
                            <td className="py-2.5 px-4">
                              <div className="font-bold text-slate-900">{fc.studentName}</div>
                              <div className="text-[11px] font-mono text-slate-500">{fc.studentId || fc.email}</div>
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="font-semibold text-slate-800">{fc.criterion}</div>
                              <div className="text-[11px] text-slate-500">
                                {fc.checkpoint}{fc.previousDate ? ` · Góp ý ngày ${fc.previousDate}` : ''}
                              </div>
                            </td>
                            <td className="py-2.5 px-4">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-300">
                                  Mức {fc.previousRating}/4
                                </span>
                                <span className="text-slate-400">→</span>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                    fc.newRating === 4
                                      ? 'bg-emerald-600 text-white'
                                      : fc.newRating === 3
                                        ? 'bg-sky-600 text-white'
                                        : 'bg-rose-600 text-white'
                                  }`}
                                >
                                  {fc.newLabel}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-slate-700 max-w-xs">
                              {fc.comment ? <span className="italic">&ldquo;{fc.comment}&rdquo;</span> : <span className="text-slate-400">—</span>}
                            </td>
                            <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                              {new Date(fc.clickedAt).toLocaleString('vi-VN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* 2. Hàng đợi học viên cần gửi Email Follow-up sau 4 tuần (Rating 1 & 2) */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-black text-[#182D4D]">
                      📅 Danh sách học viên đánh giá Mức 1 (Chưa hài lòng) &amp; Mức 2 (Bình thường)
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Email gửi đi đã có sẵn 3 nút bấm 1-Click cho từng tiêu chí + nêu rõ ngày học viên chia sẻ góp ý.
                    </p>
                  </div>
                </div>

                {followUpQueue.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    🎉 Tuyệt vời! Hiện không có học viên nào đánh giá Mức 1 hoặc Mức 2 cần Follow-up.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {followUpQueue.map(({ survey, lowCriteria, dueDate }) => {
                      const honorific = inferHonorific(survey.studentName);
                      const emailPayload = buildFourWeekFollowUpEmail({
                        studentName: survey.studentName,
                        honorific,
                        studentId: survey.studentId,
                        studentEmail: survey.email,
                        classCode: survey.classId,
                        checkpoint: survey.checkpoint,
                        submittedAt: survey.submittedAt,
                        lowCriteria,
                        reSurveyUrl: `${window.location.origin}/axcela-report/${survey.studentId}-${survey.checkpoint}?openSurvey=true`,
                      });
                      const isOverdue = dueDate.getTime() <= Date.now();
                      return (
                        <div key={survey.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900 text-sm">{survey.studentName}</span>
                              <span className="text-[11px] font-mono text-slate-500">{survey.studentId} · {survey.email}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isOverdue ? 'bg-rose-100 text-rose-800 border border-rose-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                                {isOverdue ? '🔔 Đến hạn gửi Follow-up' : `Hẹn gửi: ${dueDate.toLocaleDateString('vi-VN')}`}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Khảo sát {survey.checkpoint} ngày <b>{survey.submittedAt.slice(0, 10)}</b> · Tiêu chí Mức 1–2:
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {lowCriteria.map((c) => (
                                <span
                                  key={c.key}
                                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${
                                    c.ratingLevel === 1
                                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                                      : 'bg-amber-50 text-amber-800 border-amber-200'
                                  }`}
                                >
                                  {c.labelVi}: {c.ratingTextVi}
                                </span>
                              ))}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewFollowUpEmail({
                                  to: survey.email,
                                  subject: emailPayload.subject,
                                  htmlBody: emailPayload.htmlBody,
                                  textBody: emailPayload.textBody,
                                  studentName: survey.studentName,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Xem trước Email 1-Click</span>
                            </button>
                            <button
                              type="button"
                              disabled={sendingFollowUpId === survey.id || !survey.email}
                              onClick={async () => {
                                setSendingFollowUpId(survey.id);
                                const res = await sendFollowUpEmailViaServer({
                                  to: survey.email,
                                  subject: emailPayload.subject,
                                  htmlBody: emailPayload.htmlBody,
                                  textBody: emailPayload.textBody,
                                });
                                setSendingFollowUpId(null);
                                if (res.success) {
                                  onNotify?.('success', `Đã gửi Email Follow-up 1-Click đến ${survey.email}!`);
                                } else {
                                  onNotify?.('error', res.error || 'Gửi email thất bại.');
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#00764B] hover:bg-[#005e3c] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>{sendingFollowUpId === survey.id ? 'Đang gửi...' : 'Gửi ngay'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Preview Modal cho Email Follow-up 4 tuần (1-Click) */}
        {previewFollowUpEmail && (
          <div className="fixed inset-0 z-70 flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-200">
              <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-500">To: {previewFollowUpEmail.to}</div>
                  <div className="text-sm font-black text-[#182D4D]">{previewFollowUpEmail.subject}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewFollowUpEmail(null)}
                  className="p-1 rounded-lg text-slate-400 hover:bg-slate-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-5 overflow-y-auto flex-1 bg-slate-100/60">
                <div dangerouslySetInnerHTML={{ __html: previewFollowUpEmail.htmlBody }} />
              </div>
              <div className="px-5 py-3 bg-white border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewFollowUpEmail(null)}
                  className="px-4 py-1.5 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Detail Modal View */}
        {selectedResponse && (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl border border-slate-200 max-h-[85vh] overflow-y-auto text-xs">
              <div className="flex items-start justify-between border-b border-slate-100 pb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-bold text-sm text-[#182D4D]">
                      Chi tiết phản hồi: {selectedResponse.studentName}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        (selectedResponse.customerSegment || inferCustomerSegment(selectedResponse.classId, selectedResponse.classLabel)) === 'B2C'
                          ? 'bg-purple-100 text-purple-800 border border-purple-200'
                          : 'bg-slate-100 text-slate-800 border border-slate-300'
                      }`}
                    >
                      {(selectedResponse.customerSegment || inferCustomerSegment(selectedResponse.classId, selectedResponse.classLabel)) === 'B2C'
                        ? 'B2C Cá nhân'
                        : selectedResponse.companyCode || 'B2B Doanh nghiệp'}
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px] mt-0.5">
                    {selectedResponse.studentId} · {selectedResponse.classId} · Nộp: {selectedResponse.submittedAt}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedResponse(null)}
                  className="text-slate-400 hover:text-slate-700 font-bold p-1 cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div><b>1. Giáo viên Foundation:</b> {selectedResponse.teacherRating}</div>
                  {selectedResponse.teacherPraises && selectedResponse.teacherPraises.length > 0 && (
                    <div className="text-emerald-700">✓ Khen ngợi: {selectedResponse.teacherPraises.join(', ')}</div>
                  )}
                  <div className="text-slate-600">• Điều chỉnh: {selectedResponse.teacherAdjustments.join(', ')}</div>
                  {selectedResponse.teacherComment && (
                    <div className="text-slate-700 italic pt-1">&ldquo;{selectedResponse.teacherComment}&rdquo;</div>
                  )}
                  <div className="pt-1 text-slate-600"><b>Tài liệu học với GV:</b> {selectedResponse.teacherMaterialsRating} ({selectedResponse.teacherMaterialsAdjustments.join(', ')})</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div><b>2. Huấn luyện viên (Coaching 1-1):</b> {selectedResponse.coachRating}</div>
                  {selectedResponse.coachPraises && selectedResponse.coachPraises.length > 0 && (
                    <div className="text-emerald-700">✓ Khen ngợi: {selectedResponse.coachPraises.join(', ')}</div>
                  )}
                  <div className="text-slate-600">• Điều chỉnh: {selectedResponse.coachAdjustments.join(', ')}</div>
                  {selectedResponse.coachComment && (
                    <div className="text-slate-700 italic pt-1">&ldquo;{selectedResponse.coachComment}&rdquo;</div>
                  )}
                  <div className="pt-1 text-slate-600"><b>Tài liệu Coaching:</b> {selectedResponse.coachMaterialsRating} ({selectedResponse.coachMaterialsAdjustments.join(', ')})</div>
                </div>

                {selectedResponse.hasApp && (
                  <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-100 space-y-1">
                    <div><b>3. Ứng dụng App:</b> {selectedResponse.appRating} ({selectedResponse.appAdjustments?.join(', ') || 'Rất tốt'})</div>
                    <div><b>4. Hỗ trợ Learning Adviser:</b> {selectedResponse.adviserRating} ({selectedResponse.adviserAdjustments?.join(', ') || 'Rất tốt'})</div>
                  </div>
                )}

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div><b>5. Đội ngũ Axcela:</b> {selectedResponse.supportRating} ({selectedResponse.supportAdjustments.join(', ')})</div>
                  <div><b>6. Động lực học tập:</b> {selectedResponse.motivationFactors.join(', ')}</div>
                  <div><b>7. Tiến bộ:</b> {selectedResponse.feelProgress ? 'Có tiến bộ' : 'Chưa'} | <b>Muốn học tiếp:</b> {selectedResponse.wantContinue ? 'Có' : 'Chưa'}</div>
                  <div><b>8. Điểm NPS:</b> <b className="text-emerald-700">{selectedResponse.npsScore}/10</b> | <b>Biết CS giới thiệu:</b> {selectedResponse.knowReferralPolicy ? 'Đã biết' : 'Chưa biết'}</div>
                </div>

                {selectedResponse.additionalFeedback && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950">
                    <b>Ý kiến chia sẻ thêm:</b>
                    <p className="mt-1 italic">&ldquo;{selectedResponse.additionalFeedback}&rdquo;</p>
                  </div>
                )}
              </div>

              <div className="pt-2 text-right">
                <button
                  type="button"
                  onClick={() => setSelectedResponse(null)}
                  className="px-5 py-2 rounded-xl bg-[#00764B] hover:bg-[#005f3c] text-white font-bold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

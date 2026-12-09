import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  HelpCircle,
  Mail,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { TEACHER_FEEDBACK_FORM_URL, MASTER_SHEET_URL } from '../data/mockData';

interface WorkflowGuideViewProps {
  onGoToWorkspace: () => void;
  onGoToMasterTracker: () => void;
}

export const WorkflowGuideView: React.FC<WorkflowGuideViewProps> = ({
  onGoToWorkspace,
  onGoToMasterTracker,
}) => {
  const [activeStep, setActiveStep] = useState<number>(1);

  const steps = [
    {
      num: 1,
      title: 'Bước 1: Giáo viên chấm & gửi Form đánh giá',
      actor: 'Giáo viên (Teacher)',
      summary: 'Giáo viên hoàn thành buổi kiểm tra 1-1, chấm điểm 5 kỹ năng và nộp qua Google Form Teacher\'s Feedback.',
      details: [
        'Giáo viên truy cập Google Form (Teacher\'s Feedback), chọn học viên, nhập điểm 5 kỹ năng (Fluency, Coherence, Vocabulary, Grammar, Pronunciation), điểm mạnh (Strengths) và điểm cần cải thiện (Improvements).',
        'Mỗi lần giáo viên bấm Gửi (Submit), hệ thống sẽ ghi nhận 1 dòng đánh giá mới trong Google Sheet.',
      ],
      tips: 'Bạn có thể mở Form bất kỳ lúc nào để gửi link cho giáo viên hoặc test thử.',
      actionBtn: {
        label: 'Mở Google Form Teacher\'s Feedback',
        url: TEACHER_FEEDBACK_FORM_URL,
      },
    },
    {
      num: 2,
      title: 'Bước 2: Hệ thống tự động bắt tín hiệu & bật Pop-up Noti',
      actor: 'Hệ thống tự động (Auto-Watch)',
      summary: 'Auto-Watch quét ngầm mỗi 30 giây. Khi có bài chấm mới, hệ thống tự động rung chuông và bật Pop-up cảnh báo.',
      details: [
        'Hệ thống so khớp chính xác: Mã học viên, Tên, Cột mốc (CP1/CP2/CP3), Email giáo viên và thời gian submit.',
        'Pop-up hiển thị đầy đủ thông tin chuẩn xác: Điểm trung bình / 5 kỹ năng, nhận xét của GV, email nhận và CC.',
        'Tuyệt đối không báo ảo/báo bậy: Chỉ những bài submit có dữ liệu thật và chưa duyệt mới được đưa vào danh sách thông báo.',
      ],
      tips: 'Bạn có thể bật "Auto-Pilot Form mới" ở thanh công cụ để hệ thống tự động hoàn tất cả quy trình duyệt và gửi.',
    },
    {
      num: 3,
      title: 'Bước 3: Duyệt chất lượng (QC) & Gemini cá nhân hóa',
      actor: 'Academic Team (Điều phối viên)',
      summary: 'Kiểm tra điểm số, chỉnh sửa nhận xét nếu cần và để AI Gemini viết Email + Tin nhắn Zalo tự nhiên.',
      details: [
        'Nhấn vào học viên trong danh sách "Chờ QC": xem nhanh điểm 5 kỹ năng, điểm sáng và điểm cần cải thiện.',
        'Chọn xưng hô chuẩn xác: "Anh" hoặc "Chị" (hệ thống tự động nhận diện theo giới tính học viên, không xưng Anh/Chị chung chung).',
        'Gemini AI tạo nội dung Email và Zalo mượt mà, xưng "Axcela team", giọng văn ân cần, khích lệ theo đúng tiến độ thực tế (số buổi Foundation, Coach 1-1, số bài App).',
      ],
      tips: 'Có nút "1-Click Duyệt + Gemini + Gửi" để duyệt hàng loạt nhiều học viên cùng lúc chỉ với 1 cú click.',
      actionBtn: {
        label: 'Đến Workspace làm việc',
        onClick: onGoToWorkspace,
      },
    },
    {
      num: 4,
      title: 'Bước 4: Gửi Email qua Gmail chính thức & Copy Zalo',
      actor: 'Academic Team & Học viên',
      summary: 'Gửi Email báo cáo từ axcela.english@gmail.com kèm link xem tương tác, và gửi tin nhắn Zalo kèm link.',
      details: [
        'Email được gửi trực tiếp từ Gmail với chữ ký chuẩn nhận diện thương hiệu Axcela Vietnam (14th Floor, HM Town Building).',
        'Tự động CC Giáo viên và Huấn luyện viên đồng hành.',
        'Kèm file đính kèm HTML để học viên có thể tải về lưu trữ ngoại tuyến.',
        'Tại tab Zalo: chỉ cần bấm 1 nút "Copy Zalo & Next" để dán vào nhóm Zalo học tập của học viên, hệ thống sẽ tự động nhảy sang người tiếp theo.',
      ],
      tips: 'Email học viên có thể chuyển tạm về email test trong phần Setup để bạn kiểm tra trước khi gửi thật.',
    },
    {
      num: 5,
      title: 'Bước 5: Theo dõi tiến độ toàn diện trên Master & CP Due',
      actor: 'Quản lý đào tạo (Academic Lead / TCM)',
      summary: 'Biết chính xác tiến độ cả lớp, ai đến hạn làm Checkpoint nào và xuất file đối soát.',
      details: [
        'Theo dõi số tuần học hiện tại: Tuần <= 6 -> CP1, Tuần 7-14 -> CP2 (Giữa khóa), Tuần >= 15 -> CP3 (Cuối khóa).',
        'Nhận biết ngay những bạn quá hạn (Overdue) hoặc đến hạn (Due Soon) để chủ động nhắc giáo viên xếp lịch kiểm tra.',
        'Bấm "Xuất danh sách cần làm CP (.CSV)" để tải bảng đối soát nhanh phục vụ họp giao ban học vụ.',
      ],
      tips: 'Tab Master & CP Due được liên kết 2 chiều với Google Sheet gốc của trung tâm.',
      actionBtn: {
        label: 'Mở bảng Master & CP Due',
        onClick: onGoToMasterTracker,
      },
    },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 text-white p-7 shadow-xl border border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 text-sky-300 text-xs font-semibold border border-sky-400/30">
              <BookOpen className="w-3.5 h-3.5" />
              <span>SOP Hướng Dẫn Vận Hành Chuẩn</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
              Quy Trình Learning Journey Hub Từ A Đến Z
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Tài liệu hướng dẫn chi tiết quy trình khép kín: từ lúc Giáo viên nộp Form, qua bước hệ thống thông báo Pop-up, duyệt QC, Gemini viết văn bản, gửi Email chính thức và theo dõi Master Sheet.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onGoToWorkspace}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-colors cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              <span>Vào Bàn Làm Việc (Workspace)</span>
            </button>
            <button
              type="button"
              onClick={onGoToMasterTracker}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs sm:text-sm border border-slate-700 transition-colors cursor-pointer"
            >
              <Users className="w-4 h-4 text-emerald-400" />
              <span>Theo Dõi Tiến Độ Master</span>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Step Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Step Selector List (Left 5/12) */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
            5 Giai Đoạn Quy Trình Khép Kín
          </div>
          {steps.map((st) => {
            const isActive = activeStep === st.num;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => setActiveStep(st.num)}
                className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  isActive
                    ? 'border-sky-500 bg-white shadow-md ring-2 ring-sky-500/10'
                    : 'border-slate-200 bg-slate-50/70 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      isActive
                        ? 'bg-sky-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {st.num}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-xs text-sky-700 font-mono-num">
                        {st.actor}
                      </span>
                      <ChevronRight
                        className={`w-4 h-4 transition-transform ${
                          isActive ? 'text-sky-600 translate-x-0.5' : 'text-slate-400'
                        }`}
                      />
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm mt-0.5">
                      {st.title.replace(/^Bước \d+:\s*/, '')}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2 mt-1">
                      {st.summary}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Step Detail Card (Right 7/12) */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          {(() => {
            const current = steps.find((s) => s.num === activeStep) || steps[0];
            return (
              <>
                <div className="border-b border-slate-100 pb-5 space-y-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-sky-50 text-sky-800 text-xs font-semibold">
                    <span>Phụ trách: {current.actor}</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    {current.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed font-medium">
                    {current.summary}
                  </p>
                </div>

                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Các Thao Tác Thực Hiện Chi Tiết:
                  </h4>
                  <ul className="space-y-2.5 text-xs sm:text-sm text-slate-700">
                    {current.details.map((dt, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{dt}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Lưu ý &amp; Mẹo hay:</span>
                  </div>
                  <p className="leading-relaxed">{current.tips}</p>
                </div>

                {current.actionBtn && (
                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    {current.actionBtn.url ? (
                      <a
                        href={current.actionBtn.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs transition-colors cursor-pointer"
                      >
                        <span>{current.actionBtn.label}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={current.actionBtn.onClick}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors cursor-pointer"
                      >
                        <span>{current.actionBtn.label}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </div>

      {/* Summary Table: Vai trò & Trách nhiệm */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-sky-600" />
          <span>Bảng Đối Chiếu Trách Nhiệm &amp; Đường Dẫn Nhanh</span>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-2.5 px-3">Đối tượng</th>
                <th className="py-2.5 px-3">Nhiệm vụ chính</th>
                <th className="py-2.5 px-3">Công cụ / Màn hình</th>
                <th className="py-2.5 px-3 text-right">Liên kết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-900">Giáo viên (Teacher)</td>
                <td className="py-3 px-3">Chấm điểm 5 kỹ năng, nhận xét chi tiết sau buổi đánh giá</td>
                <td className="py-3 px-3">Google Form Teacher's Feedback</td>
                <td className="py-3 px-3 text-right">
                  <a
                    href={TEACHER_FEEDBACK_FORM_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-600 hover:underline font-semibold"
                  >
                    Mở Form
                  </a>
                </td>
              </tr>
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-900">Điều phối viên (TCM / QC)</td>
                <td className="py-3 px-3">Xem Pop-up thông báo, duyệt điểm, để Gemini tạo văn bản, gửi Email &amp; Zalo</td>
                <td className="py-3 px-3">Tab Workspace &amp; Pop-up Alert</td>
                <td className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={onGoToWorkspace}
                    className="text-sky-600 hover:underline font-semibold cursor-pointer"
                  >
                    Vào Workspace
                  </button>
                </td>
              </tr>
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-900">Quản lý đào tạo (Lead)</td>
                <td className="py-3 px-3">Theo dõi danh sách học viên đến hạn làm CP1/CP2/CP3, xuất file nhắc nhở</td>
                <td className="py-3 px-3">Tab Master &amp; CP Due</td>
                <td className="py-3 px-3 text-right">
                  <button
                    type="button"
                    onClick={onGoToMasterTracker}
                    className="text-sky-600 hover:underline font-semibold cursor-pointer"
                  >
                    Xem Master
                  </button>
                </td>
              </tr>
              <tr>
                <td className="py-3 px-3 font-semibold text-slate-900">Học viên (Student)</td>
                <td className="py-3 px-3">Mở link nhận từ Email hoặc Zalo để xem biểu đồ 5 kỹ năng và nhận xét</td>
                <td className="py-3 px-3">Báo cáo trực tuyến (/axcela-report/:id)</td>
                <td className="py-3 px-3 text-right">
                  <span className="text-emerald-700 font-semibold font-mono-num">Auto Link</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

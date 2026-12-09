import React, { useState, useMemo } from 'react';
import {
  X,
  CheckCircle2,
  Sparkles,
  GraduationCap,
  MessageSquare,
  Heart,
  Send,
  Smartphone,
  BookOpen,
  ThumbsUp,
  Award,
} from 'lucide-react';
import {
  SurveyResponse,
  SurveyType,
  EmojiRating,
  saveSurveyResponse,
  getSurveyForStudent,
  inferCustomerSegment,
  extractCompanyCode,
  markPortalVisitCompleted,
} from '../services/surveyService';
import { StudentRecord } from '../types/lj';

interface InteractiveSurveyModalProps {
  student: StudentRecord;
  checkpoint: 'CP1' | 'CP2' | 'CP3';
  surveyType?: SurveyType;
  initialRating?: EmojiRating;
  isOpen: boolean;
  onClose: () => void;
  onSubmitted?: (response: SurveyResponse) => void;
}

function resolveHonorific(fullName: string, gender?: string): { title: 'Anh' | 'Chị'; lower: 'anh' | 'chị'; callName: string } {
  const norm = fullName.trim().toLowerCase();
  const parts = fullName.trim().split(/\s+/);
  const callName = parts[parts.length - 1] || fullName;

  const g = (gender || '').trim().toLowerCase();
  if (g === 'female' || g === 'chị' || g === 'nữ' || g === 'nu') {
    return { title: 'Chị', lower: 'chị', callName };
  }
  if (g === 'male' || g === 'anh' || g === 'nam') {
    return { title: 'Anh', lower: 'anh', callName };
  }
  const femaleKeywords = ['thị', 'thi', 'hương', 'lan', 'hoa', 'linh', 'nga', 'trang', 'hà', 'ha', 'anh', 'vy', 'nhi', 'ngọc', 'duyên', 'thảo', 'dung', 'phương', 'mai', 'yến'];
  const hasFemaleKeyword = parts.some((p) => femaleKeywords.includes(p.toLowerCase()));
  if (hasFemaleKeyword) {
    return { title: 'Chị', lower: 'chị', callName };
  }
  return { title: 'Anh', lower: 'anh', callName };
}

const EMOJI_OPTIONS: EmojiRating[] = [
  '😍 Rất hài lòng',
  '😊 Hài lòng',
  '😐 Bình thường',
  '😩 Chưa hài lòng',
];

const TEACHER_PRAISES = [
  'Giảng dạy lôi cuốn, tạo cảm hứng',
  'Sửa lỗi phát âm tỉ mỉ, kiên nhẫn',
  'Vui vẻ, nhiệt tình, tạo động lực',
  'Đúng giờ, tác phong chuyên nghiệp',
  'Phương pháp truyền đạt dễ hiểu',
  'Tài liệu giảng dạy sinh động, thực tế',
];

const TEACHER_ADJUSTMENTS = [
  'Rất tốt, không cần điều chỉnh',
  'Cách truyền đạt, dẫn dắt',
  'Mức độ chỉnh sửa lỗi',
  'Vui vẻ, nhiệt tình, tạo động lực',
  'Đúng giờ, đảm bảo đủ giờ học',
  'Mức độ chuyên nghiệp (Trang phục/cách giao tiếp,...)',
  'Kết nối mạng',
  'Thường xuyên đề nghị Học viên thay đổi/dời lịch học',
];

const MATERIAL_PRAISES = [
  'Tài liệu sinh động, sát thực tế công việc',
  'Dễ tiếp thu, lộ trình rõ ràng',
  'Độ khó phù hợp năng lực',
];

const MATERIAL_ADJUSTMENTS = [
  'Rất tốt, không cần điều chỉnh',
  'Tài liệu học quá khó',
  'Tài liệu học quá dễ',
  'Tài liệu học chưa phù hợp nhu cầu',
  'Tài liệu học không thú vị',
  'Tài liệu học quá dài',
];

const COACH_PRAISES = [
  'Đồng hành sát sao, kiên nhẫn',
  'Chỉnh phản xạ nói rất kỹ, tự nhiên',
  'Tạo không khí thoải mái, không ngại nói',
  'Đúng giờ, tác phong chuẩn mực',
  'Lắng nghe và giải đáp tận tình',
];

const COACH_ADJUSTMENTS = [
  'Rất tốt, không cần điều chỉnh',
  'Cách truyền đạt, dẫn dắt',
  'Mức độ chỉnh sửa lỗi',
  'Vui vẻ, nhiệt tình, tạo động lực',
  'Đúng giờ, đảm bảo đủ giờ học',
  'Mức độ chuyên nghiệp (Trang phục/cách giao tiếp,...)',
  'Kết nối mạng',
  'Thường xuyên đề nghị Học viên thay đổi/dời lịch học',
];

const APP_PRAISES = [
  'Giao diện tiện lợi, dễ học mọi lúc',
  'Nội dung phong phú, âm thanh chuẩn',
  'Luyện nhận diện giọng nói AI tốt',
  'Hỗ trợ đắc lực cho giờ học trên lớp',
];

const APP_ADJUSTMENTS = [
  'Rất tốt, không cần điều chỉnh',
  'Cần điều chỉnh (Không tiến bộ)',
  'Cần điều chỉnh (Lỗi kỹ thuật)',
  'Cần điều chỉnh (Chủ đề học)',
  'Cần điều chỉnh (Sự lặp lại)',
  'Cần điều chỉnh (Sự tiện lợi)',
];

const SUPPORT_ADJUSTMENTS = [
  'Rất tốt, không cần điều chỉnh',
  'Thời gian phản hồi',
  'Thời gian xử lí',
  'Giải quyết triệt để vấn đề',
  'Thái độ nhân viên',
];

const MOTIVATION_FACTORS = [
  'Giáo viên',
  'Huấn luyện viên',
  'App thực hành Tiếng Anh',
  'Đội ngũ hỗ trợ (Academic / App Supporter)',
  'Campaigns từ Axcela',
  'Sự tiến bộ bản thân',
  'Yêu cầu của công ty',
];

export const InteractiveSurveyModal: React.FC<InteractiveSurveyModalProps> = ({
  student,
  checkpoint,
  surveyType = checkpoint === 'CP1' ? 'CHECK_IN' : checkpoint === 'CP2' ? 'MIDTERM' : 'FINAL',
  initialRating,
  isOpen,
  onClose,
  onSubmitted,
}) => {
  if (!isOpen) return null;

  // Danh xưng chuẩn xác 100%: "Anh" hoặc "Chị" (tuyệt đối không dùng "Anh/Chị")
  const honorific = useMemo(() => {
    return resolveHonorific(student.fullName, student.gender);
  }, [student.fullName, student.gender]);

  // Kiểm tra học viên có thuộc lớp App RS không (Lớp Cam thì mặc định không có App)
  const isCamClass = student.program === 'Cam' || student.program === 'Internal';
  const defaultHasApp = !isCamClass;

  // Đọc dữ liệu đã nộp trước đó nếu có
  const existing = getSurveyForStudent(student.studentId, surveyType);

  const [isSubmittedSuccess, setIsSubmittedSuccess] = useState<boolean>(false);

  // 1. Giáo viên (Foundation)
  const [teacherRating, setTeacherRating] = useState<EmojiRating>(
    initialRating || existing?.teacherRating || '😍 Rất hài lòng'
  );
  const [teacherPraises, setTeacherPraises] = useState<string[]>(
    existing?.teacherPraises || ['Giảng dạy lôi cuốn, tạo cảm hứng']
  );
  const [teacherAdjustments, setTeacherAdjustments] = useState<string[]>(
    existing?.teacherAdjustments || ['Rất tốt, không cần điều chỉnh']
  );
  const [teacherComment, setTeacherComment] = useState<string>(existing?.teacherComment || '');

  // 2. Tài liệu học với Giáo viên
  const [teacherMaterialsRating, setTeacherMaterialsRating] = useState<EmojiRating>(
    initialRating || existing?.teacherMaterialsRating || '😍 Rất hài lòng'
  );
  const [teacherMaterialsAdjustments, setTeacherMaterialsAdjustments] = useState<string[]>(
    existing?.teacherMaterialsAdjustments || ['Rất tốt, không cần điều chỉnh']
  );

  // 3. Huấn luyện viên (Coaching 1-1)
  const [coachRating, setCoachRating] = useState<EmojiRating>(
    initialRating || existing?.coachRating || '😍 Rất hài lòng'
  );
  const [coachPraises, setCoachPraises] = useState<string[]>(
    existing?.coachPraises || ['Đồng hành sát sao, kiên nhẫn']
  );
  const [coachAdjustments, setCoachAdjustments] = useState<string[]>(
    existing?.coachAdjustments || ['Rất tốt, không cần điều chỉnh']
  );
  const [coachComment, setCoachComment] = useState<string>(existing?.coachComment || '');

  // 4. Tài liệu Coaching
  const [coachMaterialsRating, setCoachMaterialsRating] = useState<EmojiRating>(
    initialRating || existing?.coachMaterialsRating || '😍 Rất hài lòng'
  );
  const [coachMaterialsAdjustments, setCoachMaterialsAdjustments] = useState<string[]>(
    existing?.coachMaterialsAdjustments || ['Rất tốt, không cần điều chỉnh']
  );

  // 5. App & Learning Adviser
  const [hasApp, setHasApp] = useState<boolean>(existing?.hasApp ?? defaultHasApp);
  const [appRating, setAppRating] = useState<EmojiRating>(
    initialRating || existing?.appRating || '😍 Rất hài lòng'
  );
  const [appPraises, setAppPraises] = useState<string[]>(
    existing?.appPraises || ['Giao diện tiện lợi, dễ học mọi lúc']
  );
  const [appAdjustments, setAppAdjustments] = useState<string[]>(
    existing?.appAdjustments || ['Rất tốt, không cần điều chỉnh']
  );
  const [appComment, setAppComment] = useState<string>(existing?.appComment || '');

  const [adviserRating, setAdviserRating] = useState<EmojiRating>(
    initialRating || existing?.adviserRating || '😍 Rất hài lòng'
  );
  const [adviserAdjustments, setAdviserAdjustments] = useState<string[]>(
    existing?.adviserAdjustments || ['Rất tốt, không cần điều chỉnh']
  );

  // 6. Đội ngũ Axcela & Đánh giá chung
  const [supportRating, setSupportRating] = useState<EmojiRating>(
    initialRating || existing?.supportRating || '😍 Rất hài lòng'
  );
  const [supportAdjustments, setSupportAdjustments] = useState<string[]>(
    existing?.supportAdjustments || ['Rất tốt, không cần điều chỉnh']
  );
  const [supportComment, setSupportComment] = useState<string>(existing?.supportComment || '');

  const [motivationFactors, setMotivationFactors] = useState<string[]>(
    existing?.motivationFactors || ['Giáo viên', 'Huấn luyện viên', 'Sự tiến bộ bản thân']
  );
  const [feelProgress, setFeelProgress] = useState<boolean>(existing?.feelProgress ?? true);
  const [wantContinue, setWantContinue] = useState<boolean>(existing?.wantContinue ?? true);
  const [npsScore, setNpsScore] = useState<number>(existing?.npsScore ?? 10);
  const [knowReferralPolicy, setKnowReferralPolicy] = useState<boolean>(existing?.knowReferralPolicy ?? true);
  const [additionalFeedback, setAdditionalFeedback] = useState<string>(existing?.additionalFeedback || '');

  // Helper toggle multi-choice
  const toggleItem = (list: string[], setList: (val: string[]) => void, item: string) => {
    if (item.includes('Rất tốt')) {
      setList([item]);
      return;
    }
    const filtered = list.filter((i) => !i.includes('Rất tốt'));
    if (filtered.includes(item)) {
      const next = filtered.filter((i) => i !== item);
      setList(next.length === 0 ? ['Rất tốt, không cần điều chỉnh'] : next);
    } else {
      setList([...filtered, item]);
    }
  };

  const togglePraise = (list: string[], setList: (val: string[]) => void, item: string) => {
    if (list.includes(item)) {
      setList(list.filter((i) => i !== item));
    } else {
      setList([...list, item]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const customerSegment = inferCustomerSegment(student.classCode, student.program);
    const companyCode = extractCompanyCode(student.classCode, student.program);

    const response: SurveyResponse = {
      id: existing?.id || `SURV-${Date.now()}-${student.studentId}`,
      studentId: student.studentId,
      studentName: student.fullName,
      email: student.email,
      classId: student.classCode,
      classLabel: student.program || student.classCode,
      programType: isCamClass ? 'Cam' : 'App',
      customerSegment,
      companyCode,
      surveyType,
      checkpoint,
      submittedAt: new Date().toISOString().replace('T', ' ').slice(0, 19),
      teacherRating,
      teacherPraises,
      teacherAdjustments,
      teacherComment,
      teacherMaterialsRating,
      teacherMaterialsAdjustments,
      coachRating,
      coachPraises,
      coachAdjustments,
      coachComment,
      coachMaterialsRating,
      coachMaterialsAdjustments,
      hasApp,
      appRating: hasApp ? appRating : undefined,
      appPraises: hasApp ? appPraises : undefined,
      appAdjustments: hasApp ? appAdjustments : undefined,
      appComment: hasApp ? appComment : undefined,
      adviserRating: hasApp ? adviserRating : undefined,
      adviserAdjustments: hasApp ? adviserAdjustments : undefined,
      supportRating,
      supportAdjustments,
      supportComment,
      motivationFactors,
      feelProgress,
      wantContinue,
      npsScore,
      knowReferralPolicy,
      additionalFeedback,
    };

    saveSurveyResponse(response);
    markPortalVisitCompleted(student.studentId, checkpoint, response);
    setIsSubmittedSuccess(true);
    if (onSubmitted) onSubmitted(response);
  };

  const isTeacherHappy = teacherRating.includes('Rất hài lòng') || teacherRating.includes('Hài lòng');
  const isCoachHappy = coachRating.includes('Rất hài lòng') || coachRating.includes('Hài lòng');
  const isAppHappy = appRating.includes('Rất hài lòng') || appRating.includes('Hài lòng');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl rounded-3xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="relative bg-linear-to-r from-[#182D4D] to-[#00764B] p-5 text-white">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer transition-colors"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2.5 text-xs font-semibold text-emerald-200 uppercase tracking-wider mb-1">
            <Sparkles className="w-4 h-4" />
            <span>
              {surveyType === 'CHECK_IN'
                ? 'Check-in Survey (Chặng 1)'
                : surveyType === 'MIDTERM'
                ? 'Khảo sát Đánh giá Giữa kỳ (Chặng 2 Mid-term)'
                : 'Đánh giá Chất lượng Khóa học Cuối kỳ'}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold">
              {checkpoint}
            </span>
          </div>

          <h2 className="text-lg sm:text-xl font-display font-extrabold text-white">
            {surveyType === 'CHECK_IN'
              ? 'Khảo sát Nhanh Trải nghiệm Học tập Chặng 1'
              : surveyType === 'MIDTERM'
              ? 'Khảo sát Đánh giá Giữa kỳ (Mid-term Check-in & 4 Kỹ năng)'
              : 'Bản Đánh giá Khóa học & Trải nghiệm Đào tạo Axcela'}
          </h2>

          <p className="text-xs text-slate-200 mt-1 max-w-xl leading-relaxed">
            Mục tiêu giúp Axcela lắng nghe ý kiến khách quan từ <b>{honorific.title} {student.fullName}</b> ({student.studentId}) để liên tục cải thiện và đồng hành tốt nhất.
          </p>

          {/* Vertical 1-page note */}
          {!isSubmittedSuccess && (
            <div className="mt-3.5 inline-flex items-center gap-2 bg-white/10 backdrop-blur-xs px-3 py-1.5 rounded-xl text-[11px] text-emerald-200 font-medium">
              <Sparkles className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>Bản khảo sát theo chiều dọc trên 1 trang duy nhất · Cuộn xuống để hoàn tất dễ dàng trong 1-2 phút</span>
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 text-slate-800">
          {isSubmittedSuccess ? (
            <div className="py-10 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-inner animate-bounce">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-xl font-bold text-slate-900">
                  Cảm ơn phản hồi quý báu từ {honorific.title} {student.fullName}!
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                  Ý kiến của {honorific.lower} đã được lưu trữ thành công và chuyển trực tiếp tới Bộ phận Quản lý Chất lượng (QA) Axcela Vietnam để theo dõi và hỗ trợ tốt nhất.
                </p>
              </div>

              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 max-w-md mx-auto text-left text-xs space-y-1.5 text-emerald-900">
                <div className="font-bold flex items-center gap-1.5 text-emerald-950">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span>Tóm tắt đánh giá:</span>
                </div>
                <div>• Trải nghiệm Giáo viên: <b>{teacherRating}</b></div>
                <div>• Trải nghiệm Huấn luyện viên: <b>{coachRating}</b></div>
                {hasApp && <div>• Trải nghiệm Ứng dụng App: <b>{appRating}</b></div>}
                <div>• Mức độ sẵn sàng giới thiệu (NPS): <b>{npsScore}/10 điểm</b></div>
              </div>

              <div className="pt-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl bg-[#00764B] hover:bg-[#005f3c] text-white font-bold text-xs shadow-md hover:shadow-lg transition-all cursor-pointer"
                >
                  Hoàn tất &amp; Quay lại Báo Cáo
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* SECTION 1: GIÁO VIÊN & TÀI LIỆU (Lớp Foundation) */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#182D4D]">
                    <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs font-black">
                      1
                    </span>
                    <GraduationCap className="w-4 h-4 text-emerald-600" />
                    <span>Giáo viên &amp; Tài liệu (Lớp Foundation)</span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-400">Buổi học tương tác</span>
                </div>

                {/* 1. Trải nghiệm Giáo viên */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800">
                    1. Đánh giá trải nghiệm của {honorific.title} về Giáo viên (Buổi học Foundation) <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {EMOJI_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setTeacherRating(opt)}
                        className={`p-3 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                          teacherRating === opt
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/30 font-bold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Khen ngợi Giáo viên (Nếu hài lòng) */}
                {isTeacherHappy && (
                  <div className="space-y-2 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200">
                    <label className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                      <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Điểm {honorific.title} hài lòng / tâm đắc nhất về Giáo viên (Khen ngợi):</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {TEACHER_PRAISES.map((praise) => {
                        const isSelected = teacherPraises.includes(praise);
                        return (
                          <button
                            key={praise}
                            type="button"
                            onClick={() => togglePraise(teacherPraises, setTeacherPraises, praise)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#00764B] text-white border-[#00764B] shadow-2xs font-bold'
                                : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {isSelected && <span className="mr-1">✓</span>}
                            {praise}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Điều chỉnh Giáo viên */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800">
                    {isTeacherHappy
                      ? `2. Điểm cần điều chỉnh thêm về Giáo viên (nếu có):`
                      : `2. Điểm ${honorific.title} cảm thấy CẦN ĐIỀU CHỈNH về Giáo viên để nâng cao chất lượng:`}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {TEACHER_ADJUSTMENTS.map((item) => {
                      const isSelected = teacherAdjustments.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleItem(teacherAdjustments, setTeacherAdjustments, item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#182D4D] text-white border-[#182D4D] shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {isSelected && <span className="mr-1">✓</span>}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Gõ nhanh nhận xét Giáo viên */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                    <span>Gõ nhanh lời khen hoặc góp ý cho Giáo viên (Tùy chọn):</span>
                  </label>
                  <input
                    type="text"
                    value={teacherComment}
                    onChange={(e) => setTeacherComment(e.target.value)}
                    placeholder="Ví dụ: Thầy/Cô dạy rất truyền cảm, sửa phát âm chi tiết..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                {/* 3. Trải nghiệm Tài liệu Giáo viên */}
                <div className="space-y-2 pt-3 border-t border-slate-200/80">
                  <label className="text-xs font-bold text-slate-800">
                    3. Đánh giá trải nghiệm của {honorific.title} về Tài liệu học với Giáo viên <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {EMOJI_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setTeacherMaterialsRating(opt)}
                        className={`p-3 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                          teacherMaterialsRating === opt
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/30 font-bold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4. Điều chỉnh Tài liệu Giáo viên */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800">
                    4. Điểm CẦN ĐIỀU CHỈNH Tài liệu học với Giáo viên (nếu có):
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {MATERIAL_ADJUSTMENTS.map((item) => {
                      const isSelected = teacherMaterialsAdjustments.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleItem(teacherMaterialsAdjustments, setTeacherMaterialsAdjustments, item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#182D4D] text-white border-[#182D4D] shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {isSelected && <span className="mr-1">✓</span>}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* SECTION 2: HUẤN LUYỆN VIÊN CÁ NHÂN (COACHING 1-1) & TÀI LIỆU */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#182D4D]">
                    <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-800 flex items-center justify-center text-xs font-black">
                      2
                    </span>
                    <BookOpen className="w-4 h-4 text-sky-600" />
                    <span>Huấn luyện viên Cá nhân (Buổi học Coaching 1-1)</span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-400">Kèm cặp phản xạ</span>
                </div>

                {/* 5. Trải nghiệm Huấn luyện viên */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800">
                    5. Đánh giá trải nghiệm của {honorific.title} về Huấn luyện viên Cá nhân (Buổi học Coaching) <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {EMOJI_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setCoachRating(opt)}
                        className={`p-3 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                          coachRating === opt
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/30 font-bold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Khen ngợi HLV (Nếu hài lòng) */}
                {isCoachHappy && (
                  <div className="space-y-2 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200">
                    <label className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                      <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Điểm {honorific.title} hài lòng / tâm đắc nhất về Huấn luyện viên (Khen ngợi):</span>
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {COACH_PRAISES.map((praise) => {
                        const isSelected = coachPraises.includes(praise);
                        return (
                          <button
                            key={praise}
                            type="button"
                            onClick={() => togglePraise(coachPraises, setCoachPraises, praise)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#00764B] text-white border-[#00764B] shadow-2xs font-bold'
                                : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            }`}
                          >
                            {isSelected && <span className="mr-1">✓</span>}
                            {praise}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 6. Điều chỉnh Huấn luyện viên */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800">
                    {isCoachHappy
                      ? `6. Điểm cần điều chỉnh thêm về Huấn luyện viên (nếu có):`
                      : `6. Điểm ${honorific.title} cảm thấy CẦN ĐIỀU CHỈNH về Huấn luyện viên để cải thiện chất lượng:`}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {COACH_ADJUSTMENTS.map((item) => {
                      const isSelected = coachAdjustments.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleItem(coachAdjustments, setCoachAdjustments, item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#00764B] text-white border-[#00764B] shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {isSelected && <span className="mr-1">✓</span>}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Gõ nhanh nhận xét HLV */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                    <span>Gõ nhanh lời nhắn hoặc góp ý cho Huấn luyện viên (Tùy chọn):</span>
                  </label>
                  <input
                    type="text"
                    value={coachComment}
                    onChange={(e) => setCoachComment(e.target.value)}
                    placeholder="Ví dụ: Coach đồng hành rất kiên nhẫn, tạo phản xạ nói tự nhiên..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                {/* 7. Trải nghiệm Tài liệu Coaching */}
                <div className="space-y-2 pt-3 border-t border-slate-200/80">
                  <label className="text-xs font-bold text-slate-800">
                    7. Đánh giá trải nghiệm của {honorific.title} về Tài liệu học với Huấn luyện viên <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {EMOJI_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setCoachMaterialsRating(opt)}
                        className={`p-3 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                          coachMaterialsRating === opt
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/30 font-bold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 8. Điều chỉnh Tài liệu Coaching */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800">
                    8. Điểm CẦN ĐIỀU CHỈNH Tài liệu học với Huấn luyện viên (nếu có):
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {MATERIAL_ADJUSTMENTS.map((item) => {
                      const isSelected = coachMaterialsAdjustments.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleItem(coachMaterialsAdjustments, setCoachMaterialsAdjustments, item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#00764B] text-white border-[#00764B] shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {isSelected && <span className="mr-1">✓</span>}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* SECTION 3: APP THỰC HÀNH TIẾNG ANH & LEARNING ADVISER (Tự động chỉ hiển thị cho chương trình có học App) */}
              {hasApp && (
                <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#182D4D]">
                      <span className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-800 flex items-center justify-center text-xs font-black">
                        3
                      </span>
                      <Smartphone className="w-4 h-4 text-indigo-600" />
                      <span>Ứng dụng App &amp; Learning Adviser</span>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {/* 9. Trải nghiệm App */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-800">
                        9. Đánh giá trải nghiệm của {honorific.title} về Ứng dụng App thực hành Tiếng Anh <span className="text-rose-500">*</span>
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {EMOJI_OPTIONS.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setAppRating(opt)}
                            className={`p-3 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                              appRating === opt
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/30 font-bold shadow-2xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Khen ngợi App */}
                    {isAppHappy && (
                      <div className="space-y-2 bg-emerald-50/60 p-3 rounded-xl border border-emerald-200">
                        <label className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                          <ThumbsUp className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Điểm {honorific.title} tâm đắc nhất về Ứng dụng App:</span>
                        </label>
                        <div className="flex flex-wrap gap-1.5">
                          {APP_PRAISES.map((praise) => {
                            const isSelected = appPraises.includes(praise);
                            return (
                              <button
                                key={praise}
                                type="button"
                                onClick={() => togglePraise(appPraises, setAppPraises, praise)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#00764B] text-white border-[#00764B] shadow-2xs font-bold'
                                    : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                }`}
                              >
                                {isSelected && <span className="mr-1">✓</span>}
                                {praise}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 10. Điều chỉnh App */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-800">
                        10. Điểm {honorific.title} mong muốn Ứng dụng App cần điều chỉnh (nếu có):
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {APP_ADJUSTMENTS.map((item) => {
                          const isSelected = appAdjustments.includes(item);
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => toggleItem(appAdjustments, setAppAdjustments, item)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {isSelected && <span className="mr-1">✓</span>}
                              {item}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Gõ nhanh nhận xét App */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                        <span>Gõ nhanh phản hồi về App (Tùy chọn):</span>
                      </label>
                      <input
                        type="text"
                        value={appComment}
                        onChange={(e) => setAppComment(e.target.value)}
                        placeholder="Ví dụ: App luyện nghe rất tiện, muốn thêm bài tập chủ đề thương mại..."
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>

                    {/* 11. Learning Adviser */}
                    <div className="space-y-2 pt-3 border-t border-slate-200/80">
                      <label className="text-xs font-bold text-slate-800">
                        11. Đánh giá trải nghiệm về Hỗ trợ của Learning Adviser trong quá trình học App <span className="text-rose-500">*</span>
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {EMOJI_OPTIONS.map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setAdviserRating(opt)}
                            className={`p-3 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                              adviserRating === opt
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/30 font-bold shadow-2xs'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 12. Điều chỉnh Adviser */}
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-800">
                        12. Hỗ trợ của Learning Adviser CẦN ĐIỀU CHỈNH những điểm nào?
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {SUPPORT_ADJUSTMENTS.map((item) => {
                          const isSelected = adviserAdjustments.includes(item);
                          return (
                            <button
                              key={item}
                              type="button"
                              onClick={() => toggleItem(adviserAdjustments, setAdviserAdjustments, item)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-indigo-700 text-white border-indigo-700 shadow-xs'
                                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {isSelected && <span className="mr-1">✓</span>}
                              {item}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* SECTION 4: ĐÁNH GIÁ CHUNG, ĐỘNG LỰC, TIẾN BỘ & NPS */}
              <div className="bg-slate-50/70 border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#182D4D]">
                    <span className="w-6 h-6 rounded-lg bg-rose-100 text-rose-800 flex items-center justify-center text-xs font-black">
                      {hasApp ? 4 : 3}
                    </span>
                    <Heart className="w-4 h-4 text-rose-600" />
                    <span>Đánh giá Chung, Động lực &amp; Mức độ Giới thiệu</span>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-400">Tổng kết</span>
                </div>

                {/* 13. Hỗ trợ Đội ngũ Axcela */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800">
                    13. Đánh giá trải nghiệm của {honorific.title} về Hỗ trợ của Đội ngũ Axcela nói chung <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {EMOJI_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSupportRating(opt)}
                        className={`p-3 rounded-xl border text-xs font-semibold text-center transition-all cursor-pointer ${
                          supportRating === opt
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-2 ring-emerald-500/30 font-bold shadow-2xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 14. Điều chỉnh Đội ngũ Axcela */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-800">
                    14. {honorific.title} mong muốn Đội ngũ Axcela CẦN ĐIỀU CHỈNH những điểm nào để có trải nghiệm tốt hơn?
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {SUPPORT_ADJUSTMENTS.map((item) => {
                      const isSelected = supportAdjustments.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => toggleItem(supportAdjustments, setSupportAdjustments, item)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-[#00764B] text-white border-[#00764B] shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {isSelected && <span className="mr-1">✓</span>}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 15. Yếu tố tạo động lực */}
                <div className="space-y-2 pt-2 border-t border-slate-200/80">
                  <label className="text-xs font-bold text-slate-800">
                    15. Đâu là yếu tố tạo động lực cho {honorific.title} trong quá trình học?
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {MOTIVATION_FACTORS.map((item) => {
                      const isSelected = motivationFactors.includes(item);
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => {
                            if (isSelected) {
                              setMotivationFactors(motivationFactors.filter((i) => i !== item));
                            } else {
                              setMotivationFactors([...motivationFactors, item]);
                            }
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {isSelected && <span className="mr-1">✓</span>}
                          {item}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 16 & 17. Tiến bộ & Tiếp tục học */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200/80">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-800">
                      16. Đến thời điểm hiện tại, {honorific.title} có cảm thấy mình đã tiến bộ so với ban đầu không?
                    </label>
                    <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-white w-full text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setFeelProgress(true)}
                        className={`flex-1 py-2 rounded-lg transition-colors cursor-pointer ${
                          feelProgress ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ✓ Có tiến bộ rõ rệt
                      </button>
                      <button
                        type="button"
                        onClick={() => setFeelProgress(false)}
                        className={`flex-1 py-2 rounded-lg transition-colors cursor-pointer ${
                          !feelProgress ? 'bg-slate-800 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Chưa thấy rõ
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-800">
                      17. {honorific.title} có muốn tiếp tục học tại Axcela ở các khoá tiếp theo không?
                    </label>
                    <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-white w-full text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => setWantContinue(true)}
                        className={`flex-1 py-2 rounded-lg transition-colors cursor-pointer ${
                          wantContinue ? 'bg-[#00764B] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        ✓ Chắc chắn có
                      </button>
                      <button
                        type="button"
                        onClick={() => setWantContinue(false)}
                        className={`flex-1 py-2 rounded-lg transition-colors cursor-pointer ${
                          !wantContinue ? 'bg-slate-800 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Chưa có kế hoạch
                      </button>
                    </div>
                  </div>
                </div>

                {/* 18. NPS: Mức độ sẵn sàng giới thiệu */}
                <div className="space-y-2 pt-3 border-t border-slate-200/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-bold text-slate-800">
                      18. Mức độ sẵn sàng giới thiệu chương trình đào tạo của Axcela đến bạn bè &amp; đồng nghiệp (NPS):
                    </label>
                    <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#00764B] border border-emerald-300">
                      {npsScore} / 10 điểm · {npsScore >= 9 ? '🟢 Sẵn sàng giới thiệu' : npsScore >= 7 ? '🟡 Trung lập' : '🔴 Cần cải thiện'}
                    </span>
                  </div>

                  <div className="grid grid-cols-11 gap-1 text-center font-mono text-xs">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((score) => (
                      <button
                        key={score}
                        type="button"
                        onClick={() => setNpsScore(score)}
                        className={`py-2 rounded-lg border font-bold transition-all cursor-pointer ${
                          npsScore === score
                            ? 'bg-[#00764B] text-white border-[#00764B] ring-2 ring-emerald-400 scale-105'
                            : score >= 9
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : score >= 7
                            ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-400 font-medium">
                    <span>0: Hoàn toàn không</span>
                    <span>10: Chắc chắn sẽ giới thiệu nhiệt tình</span>
                  </div>
                </div>

                {/* 19. Chính sách giới thiệu học viên */}
                <div className="space-y-2 pt-3 border-t border-slate-200/80">
                  <label className="text-xs font-bold text-slate-800">
                    19. {honorific.title} đã biết về chính sách giới thiệu học viên của Axcela chưa?
                  </label>
                  <div className="inline-flex rounded-xl border border-slate-200 p-1 bg-white w-full sm:w-80 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setKnowReferralPolicy(false)}
                      className={`flex-1 py-2 rounded-lg transition-colors cursor-pointer ${
                        !knowReferralPolicy ? 'bg-slate-800 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ✕ Chưa biết
                    </button>
                    <button
                      type="button"
                      onClick={() => setKnowReferralPolicy(true)}
                      className={`flex-1 py-2 rounded-lg transition-colors cursor-pointer ${
                        knowReferralPolicy ? 'bg-[#00764B] text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      ✓ Đã biết
                    </button>
                  </div>
                </div>

                {/* 20. Ý kiến đóng góp tự do */}
                <div className="space-y-1.5 pt-3 border-t border-slate-200/80">
                  <label className="text-xs font-bold text-slate-800">
                    Ý kiến đóng góp hoặc chia sẻ thêm cho Axcela (Tùy chọn):
                  </label>
                  <textarea
                    rows={3}
                    value={additionalFeedback}
                    onChange={(e) => setAdditionalFeedback(e.target.value)}
                    placeholder={`Chia sẻ cảm nhận, kỳ vọng hoặc lời nhắn gửi của ${honorific.title} đến thầy cô và ban quản trị Axcela...`}
                    className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Footer Controls: Nút Submit Duy Nhất */}
              <div className="sticky bottom-0 bg-white/95 backdrop-blur-xs py-3 px-2 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-lg rounded-b-2xl">
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5 text-center sm:text-left">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Ý kiến bảo mật và gửi trực tiếp tới Ban Quản lý Chất lượng Axcela.</span>
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={onClose}
                    className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition cursor-pointer"
                  >
                    Đóng
                  </button>
                  <button
                    type="submit"
                    className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#00764B] hover:bg-[#005f3c] text-white text-xs font-extrabold shadow-md hover:shadow-lg transition cursor-pointer transform active:scale-95"
                  >
                    <Send className="w-4 h-4" />
                    <span>Gửi Đánh Giá Cho Axcela</span>
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

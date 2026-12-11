export type SurveyType = 'CHECK_IN' | 'MIDTERM' | 'FINAL';
export type EmojiRating =
  | '😍 Rất hài lòng'
  | '😊 Hài lòng'
  | '😐 Bình thường'
  | '😩 Chưa hài lòng'
  | '😩 Không hài lòng';
export type CustomerSegment = 'B2B' | 'B2C';
export type DatePreset = 'ALL' | 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'THIS_QUARTER' | 'THIS_YEAR' | 'CUSTOM';

/**
 * Trích xuất tên công ty / mã công ty B2B từ classId & classLabel:
 * - PBL, AX -> B2C (Cá nhân)
 * - EWS -> East-West Seed
 * - HM -> HM.Clause
 * - NV -> New Viet Dairy
 * - COKE -> Coca-Cola
 * - VNG -> VNG Group
 * - PNJ -> PNJ Phú Nhuận
 * - ...
 */
export function extractCompanyCode(classId?: string, classLabel?: string): string {
  const code = (classId || '').trim();
  const label = (classLabel || '').trim();

  if (!code && !label) return 'Khách hàng khác';

  // Check B2C first
  if (
    code.toUpperCase().startsWith('PBL') ||
    code.toUpperCase().startsWith('AX') ||
    label.toUpperCase().startsWith('PBL') ||
    label.toUpperCase().startsWith('AX')
  ) {
    return 'B2C (Cá nhân)';
  }

  const upper = code.toUpperCase();
  if (upper.startsWith('EWS')) return 'East-West Seed (EWS)';
  if (upper.startsWith('HM')) return 'HM.Clause (HM)';
  if (upper.startsWith('COKE') || upper.startsWith('COCA')) return 'Coca-Cola (COKE)';
  if (upper.startsWith('VNG')) return 'VNG Group (VNG)';
  if (upper.startsWith('PNJ')) return 'PNJ (Phú Nhuận)';
  if (upper.startsWith('BMW')) return 'BMW (Thaco)';
  if (upper.startsWith('OCB')) return 'Ngân hàng OCB';
  if (upper.startsWith('URC')) return 'URC Vietnam';
  if (upper.startsWith('NV') || upper.startsWith('NVDB')) return 'New Viet Dairy (NV)';
  if (upper.startsWith('SON')) return 'Suntory PepsiCo / Sonion';
  if (upper.startsWith('SR') || upper.startsWith('STR')) return 'Schaeffler (SR)';
  if (upper.startsWith('DH') || upper.startsWith('DHA')) return 'Dược Hậu Giang (DHG)';
  if (upper.startsWith('TAG')) return 'Thế Giới Di Động (TAG)';
  if (upper.startsWith('JTN')) return 'Jotun Paints (JTN)';
  if (upper.startsWith('LDC')) return 'Louis Dreyfus (LDC)';
  if (upper.startsWith('SJV')) return 'Sanofi Vietnam (SJV)';

  const match = code.match(/^[A-Za-z]+/);
  if (match) {
    const raw = match[0].toUpperCase().replace(/(A|B|C)[0-9]*$/, '');
    return raw || match[0].toUpperCase();
  }
  return 'Khách hàng Doanh nghiệp';
}

/**
 * Kiểm tra xem ngày gửi (submittedAt) có nằm trong khoảng bộ lọc thời gian không
 */
export function isDateInPreset(
  dateStr: string,
  preset: DatePreset,
  fromDate?: string,
  toDate?: string
): boolean {
  if (preset === 'ALL' && !fromDate && !toDate) return true;
  if (!dateStr) return false;

  const d = new Date(dateStr.replace(' ', 'T'));
  if (isNaN(d.getTime())) return true;

  if (fromDate) {
    const from = new Date(fromDate + 'T00:00:00');
    if (d < from) return false;
  }
  if (toDate) {
    const to = new Date(toDate + 'T23:59:59');
    if (d > to) return false;
  }

  if (preset === 'CUSTOM') return true;

  const now = new Date();

  if (preset === 'TODAY') {
    return d.toDateString() === now.toDateString();
  }

  if (preset === 'THIS_WEEK') {
    const day = now.getDay() || 7;
    const monday = new Date(now);
    monday.setDate(now.getDate() - day + 1);
    monday.setHours(0, 0, 0, 0);
    return d >= monday;
  }

  if (preset === 'THIS_MONTH') {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }

  if (preset === 'THIS_QUARTER') {
    const currentQ = Math.floor(now.getMonth() / 3);
    const dateQ = Math.floor(d.getMonth() / 3);
    return d.getFullYear() === now.getFullYear() && currentQ === dateQ;
  }

  if (preset === 'THIS_YEAR') {
    return d.getFullYear() === now.getFullYear();
  }

  return true;
}

/**
 * Phân định học viên B2B hay B2C dựa vào mã lớp (classId / classCode):
 * - Nếu mã lớp bắt đầu hoặc chứa 'PBL' hoặc 'AX' -> B2C (Học viên cá nhân)
 * - Còn lại -> B2B (Học viên doanh nghiệp: EWS, HM, ...)
 */
export function inferCustomerSegment(classId?: string, classLabel?: string): CustomerSegment {
  const code = (classId || '').toUpperCase().trim();
  const label = (classLabel || '').toUpperCase().trim();
  if (
    code.startsWith('PBL') ||
    code.startsWith('AX') ||
    code.includes('PBL') ||
    code.includes('AX') ||
    label.startsWith('PBL') ||
    label.startsWith('AX')
  ) {
    return 'B2C';
  }
  return 'B2B';
}

export interface SurveyResponse {
  id: string;
  studentId: string;
  studentName: string;
  email: string;
  classId?: string;
  classLabel?: string;
  programType?: 'App' | 'Cam' | 'Internal';
  customerSegment?: CustomerSegment;
  companyCode?: string;
  surveyType: SurveyType;
  checkpoint: 'CP1' | 'CP2' | 'CP3';
  submittedAt: string;

  // 1. Giáo viên (Foundation)
  teacherRating: EmojiRating;
  teacherPraises?: string[]; // Khen ngợi Giáo viên
  teacherAdjustments: string[];
  teacherComment?: string; // Gõ nhanh lời nhắn/khen/góp ý cho Giáo viên

  // 2. Tài liệu học với Giáo viên
  teacherMaterialsRating: EmojiRating;
  teacherMaterialsAdjustments: string[];

  // 3. Huấn luyện viên (Coaching 1-1)
  coachRating: EmojiRating;
  coachPraises?: string[]; // Khen ngợi Huấn luyện viên
  coachAdjustments: string[];
  coachComment?: string; // Gõ nhanh lời nhắn/khen/góp ý cho HLV

  // 4. Tài liệu Coaching
  coachMaterialsRating: EmojiRating;
  coachMaterialsAdjustments: string[];

  // 5. App thực hành Tiếng Anh (Chỉ dành cho lớp App)
  hasApp: boolean;
  appRating?: EmojiRating;
  appPraises?: string[];
  appAdjustments?: string[];
  appComment?: string;

  // 6. Learning Adviser (Hỗ trợ App)
  adviserRating?: EmojiRating;
  adviserAdjustments?: string[];

  // 7. Đội ngũ Axcela hỗ trợ chung
  supportRating: EmojiRating;
  supportAdjustments: string[];
  supportComment?: string;

  // 8. Động lực học tập
  motivationFactors: string[];

  // 9. Cảm nhận tiến bộ
  feelProgress: boolean;

  // 10. Ý định học tiếp khóa sau
  wantContinue: boolean;

  // 11. Mức độ sẵn sàng giới thiệu (NPS 1-10)
  npsScore: number;

  // 12. Biết về chính sách giới thiệu
  knowReferralPolicy: boolean;

  // 13. Góp ý bổ sung
  additionalFeedback?: string;
}

const STORAGE_KEY = 'axcela_surveys_v2';

// Mẫu dữ liệu ban đầu đa dạng cả B2B (Doanh nghiệp) & B2C (Cá nhân) để team QA xem và xuất báo cáo ngay
export const INITIAL_MOCK_SURVEYS: SurveyResponse[] = [
  {
    id: 'SURV-202611-001',
    studentId: 'C-2200003',
    studentName: 'Đỗ Minh Duyên',
    email: 'duyen.dominh@eastwestseed.com',
    classId: 'EWSB10223',
    classLabel: 'EWSB10223 - Đỗ Minh Duyên RS',
    programType: 'App',
    customerSegment: 'B2B',
    companyCode: 'East-West Seed (EWS)',
    surveyType: 'FINAL',
    checkpoint: 'CP3',
    submittedAt: '2026-11-18 10:30:00',
    teacherRating: '😍 Rất hài lòng',
    teacherPraises: ['Giảng dạy lôi cuốn, tạo cảm hứng', 'Tác phong chuyên nghiệp, chuẩn mực'],
    teacherAdjustments: ['Rất tốt, không cần điều chỉnh'],
    teacherComment: 'Cô giáo dạy rất cuốn hút, luôn kiên nhẫn sửa phát âm từng từ cho mình!',
    teacherMaterialsRating: '😍 Rất hài lòng',
    teacherMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    coachRating: '😍 Rất hài lòng',
    coachPraises: ['Đồng hành sát sao, kiên nhẫn', 'Tạo không khí thoải mái, không ngại nói'],
    coachAdjustments: ['Vui vẻ, nhiệt tình, tạo động lực'],
    coachComment: 'Coach đồng hành 1-1 cực kỳ tận tâm, giúp mình bỏ được nỗi sợ nói tiếng Anh.',
    coachMaterialsRating: '😊 Hài lòng',
    coachMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    hasApp: true,
    appRating: '😊 Hài lòng',
    appPraises: ['Giao diện tiện lợi, dễ học'],
    appAdjustments: ['Rất tốt, không cần điều chỉnh'],
    adviserRating: '😍 Rất hài lòng',
    adviserAdjustments: ['Thời gian phản hồi'],
    supportRating: '😍 Rất hài lòng',
    supportAdjustments: ['Rất tốt, không cần điều chỉnh'],
    motivationFactors: ['Giáo viên', 'Huấn luyện viên', 'Sự tiến bộ'],
    feelProgress: true,
    wantContinue: true,
    npsScore: 10,
    knowReferralPolicy: true,
    additionalFeedback: 'Khóa học B2B công ty tài trợ rất bổ ích, mình đã tự tin giao tiếp tiếng Anh hơn rất nhiều trong các cuộc họp quốc tế.',
  },
  {
    id: 'SURV-202611-002',
    studentId: 'C-2600269',
    studentName: 'Nguyễn Ngọc Lan',
    email: 'ngoclan.nguyen@gmail.com',
    classId: 'PBLB1-2600269',
    classLabel: 'PBLB1-2600269 · Nguyễn Ngọc Lan RS',
    programType: 'App',
    customerSegment: 'B2C',
    companyCode: 'B2C (Cá nhân)',
    surveyType: 'CHECK_IN',
    checkpoint: 'CP1',
    submittedAt: '2026-11-18 09:45:00',
    teacherRating: '😍 Rất hài lòng',
    teacherPraises: ['Sửa lỗi phát âm tỉ mỉ, kiên nhẫn', 'Phương pháp truyền đạt dễ hiểu'],
    teacherAdjustments: ['Rất tốt, không cần điều chỉnh'],
    teacherComment: 'Thầy sửa ngữ điệu và phát âm trọng âm câu rất chuẩn.',
    teacherMaterialsRating: '😍 Rất hài lòng',
    teacherMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    coachRating: '😍 Rất hài lòng',
    coachPraises: ['Chỉnh phản xạ nói rất kỹ, tự nhiên'],
    coachAdjustments: ['Vui vẻ, nhiệt tình, tạo động lực'],
    coachMaterialsRating: '😍 Rất hài lòng',
    coachMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    hasApp: true,
    appRating: '😊 Hài lòng',
    appPraises: ['Nội dung phong phú'],
    appAdjustments: ['Rất tốt, không cần điều chỉnh'],
    adviserRating: '😍 Rất hài lòng',
    adviserAdjustments: ['Thời gian phản hồi'],
    supportRating: '😍 Rất hài lòng',
    supportAdjustments: ['Rất tốt, không cần điều chỉnh'],
    motivationFactors: ['Giáo viên', 'Huấn luyện viên', 'Sự tiến bộ bản thân'],
    feelProgress: true,
    wantContinue: true,
    npsScore: 10,
    knowReferralPolicy: true,
    additionalFeedback: 'Lớp học cá nhân PBL phản xạ rất nhanh, thầy cô theo sát và sửa phát âm từng từ rất kỹ.',
  },
  {
    id: 'SURV-202611-003',
    studentId: 'C-2200009',
    studentName: 'Nguyễn Quang Đạo',
    email: 'dao.nguyenquang@eastwestseed.com',
    classId: 'EWSB1-2300177',
    classLabel: 'Nguyễn Quang Đạo 24.2',
    programType: 'Cam',
    customerSegment: 'B2B',
    companyCode: 'East-West Seed (EWS)',
    surveyType: 'MIDTERM',
    checkpoint: 'CP2',
    submittedAt: '2026-11-17 14:15:00',
    teacherRating: '😊 Hài lòng',
    teacherPraises: ['Đúng giờ, tác phong chuyên nghiệp'],
    teacherAdjustments: ['Mức độ chỉnh sửa lỗi'],
    teacherMaterialsRating: '😊 Hài lòng',
    teacherMaterialsAdjustments: ['Tài liệu học quá dài'],
    coachRating: '😍 Rất hài lòng',
    coachPraises: ['Đồng hành sát sao, kiên nhẫn'],
    coachAdjustments: ['Rất tốt, không cần điều chỉnh'],
    coachMaterialsRating: '😊 Hài lòng',
    coachMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    hasApp: false,
    supportRating: '😍 Rất hài lòng',
    supportAdjustments: ['Rất tốt, không cần điều chỉnh'],
    motivationFactors: ['Huấn luyện viên', 'Yêu cầu của công ty'],
    feelProgress: true,
    wantContinue: true,
    npsScore: 9,
    knowReferralPolicy: false,
    additionalFeedback: 'Thầy và Coach nhiệt tình, mong thầy chỉnh phát âm kỹ hơn một chút ở các âm cuối.',
  },
  {
    id: 'SURV-202611-004',
    studentId: 'C-2600101',
    studentName: 'Trần Lê Hoàng',
    email: 'tranlehoang0612@gmail.com',
    classId: 'AXA2-2600101',
    classLabel: 'AXA2-2600101 · Trần Lê Hoàng',
    programType: 'Cam',
    customerSegment: 'B2C',
    companyCode: 'B2C (Cá nhân)',
    surveyType: 'FINAL',
    checkpoint: 'CP3',
    submittedAt: '2026-11-16 15:30:00',
    teacherRating: '😍 Rất hài lòng',
    teacherPraises: ['Giảng dạy lôi cuốn, tạo cảm hứng'],
    teacherAdjustments: ['Rất tốt, không cần điều chỉnh'],
    teacherMaterialsRating: '😍 Rất hài lòng',
    teacherMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    coachRating: '😍 Rất hài lòng',
    coachPraises: ['Tạo không khí thoải mái, không ngại nói'],
    coachAdjustments: ['Đúng giờ, đảm bảo đủ giờ học'],
    coachMaterialsRating: '😍 Rất hài lòng',
    coachMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    hasApp: false,
    supportRating: '😍 Rất hài lòng',
    supportAdjustments: ['Rất tốt, không cần điều chỉnh'],
    motivationFactors: ['Giáo viên', 'Huấn luyện viên', 'Sự tiến bộ bản thân'],
    feelProgress: true,
    wantContinue: true,
    npsScore: 10,
    knowReferralPolicy: true,
    additionalFeedback: 'Chương trình AX của Axcela rất chất lượng, mình đăng ký học tiếp B1 vào tháng tới.',
  },
  {
    id: 'SURV-202611-005',
    studentId: 'C-2200014',
    studentName: 'Nguyễn Văn Tuân',
    email: 'tuan.nguyenvan@eastwestseed.com',
    classId: 'EWSA20123',
    classLabel: 'Nguyễn Văn Tuân RS',
    programType: 'App',
    customerSegment: 'B2B',
    companyCode: 'East-West Seed (EWS)',
    surveyType: 'FINAL',
    checkpoint: 'CP3',
    submittedAt: '2026-11-12 11:20:00',
    teacherRating: '😍 Rất hài lòng',
    teacherPraises: ['Tác phong chuyên nghiệp, chuẩn mực', 'Phát âm chuẩn, dễ hiểu'],
    teacherAdjustments: ['Rất tốt, không cần điều chỉnh'],
    teacherMaterialsRating: '😊 Hài lòng',
    teacherMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    coachRating: '😍 Rất hài lòng',
    coachPraises: ['Đồng hành sát sao, kiên nhẫn'],
    coachAdjustments: ['Đúng giờ, đảm bảo đủ giờ học'],
    coachMaterialsRating: '😍 Rất hài lòng',
    coachMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    hasApp: true,
    appRating: '😐 Bình thường',
    appAdjustments: ['Cần điều chỉnh (Sự lặp lại)'],
    adviserRating: '😊 Hài lòng',
    adviserAdjustments: ['Giải quyết triệt để vấn đề'],
    supportRating: '😍 Rất hài lòng',
    supportAdjustments: ['Rất tốt, không cần điều chỉnh'],
    motivationFactors: ['Giáo viên', 'Huấn luyện viên', 'Campaigns từ Axcela'],
    feelProgress: true,
    wantContinue: true,
    npsScore: 9,
    knowReferralPolicy: true,
    additionalFeedback: 'App Rosetta Stone bài học hơi dài và lặp lại, nhưng học trực tiếp với giáo viên và coach thì cực kỳ xuất sắc.',
  },
  {
    id: 'SURV-202611-006',
    studentId: 'C-2600873',
    studentName: 'Nguyễn Thị Hồng Hương',
    email: 'Huong.Nguyen@newviet.vn',
    classId: 'NVDB1-2600233',
    classLabel: 'NVDB1-2600233 · Cambridge',
    programType: 'Cam',
    customerSegment: 'B2B',
    companyCode: 'New Viet Dairy (NV)',
    surveyType: 'MIDTERM',
    checkpoint: 'CP2',
    submittedAt: '2026-11-18 11:00:00',
    teacherRating: '😍 Rất hài lòng',
    teacherPraises: ['Giảng dạy lôi cuốn, tạo cảm hứng', 'Sửa lỗi phát âm tỉ mỉ, kiên nhẫn'],
    teacherAdjustments: ['Rất tốt, không cần điều chỉnh'],
    teacherComment: 'Rất cảm ơn cô đã hỗ trợ em vượt qua giai đoạn giữa kỳ với kết quả speaking tiến bộ!',
    teacherMaterialsRating: '😍 Rất hài lòng',
    teacherMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    coachRating: '😍 Rất hài lòng',
    coachPraises: ['Chỉnh phản xạ nói rất kỹ, tự nhiên'],
    coachAdjustments: ['Rất tốt, không cần điều chỉnh'],
    coachMaterialsRating: '😍 Rất hài lòng',
    coachMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    hasApp: false,
    supportRating: '😍 Rất hài lòng',
    supportAdjustments: ['Rất tốt, không cần điều chỉnh'],
    motivationFactors: ['Giáo viên', 'Huấn luyện viên', 'Sự tiến bộ bản thân'],
    feelProgress: true,
    wantContinue: true,
    npsScore: 10,
    knowReferralPolicy: true,
    additionalFeedback: 'Khóa học New Viet Dairy tổ chức rất thực tế, giúp em tự tin viết email và trao đổi với đối tác nước ngoài.',
  },
  {
    id: 'SURV-202611-007',
    studentId: 'C-2400192',
    studentName: 'Lê Hoàng Nam',
    email: 'nam.le@hmclause.com',
    classId: 'HMB1-2400192',
    classLabel: 'HM Clause B1 Training',
    programType: 'App',
    customerSegment: 'B2B',
    companyCode: 'HM.Clause (HM)',
    surveyType: 'FINAL',
    checkpoint: 'CP3',
    submittedAt: '2026-11-05 16:20:00',
    teacherRating: '😍 Rất hài lòng',
    teacherPraises: ['Phương pháp truyền đạt dễ hiểu', 'Vui vẻ, nhiệt tình, tạo động lực'],
    teacherAdjustments: ['Rất tốt, không cần điều chỉnh'],
    teacherMaterialsRating: '😊 Hài lòng',
    teacherMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    coachRating: '😍 Rất hài lòng',
    coachPraises: ['Đồng hành sát sao, kiên nhẫn'],
    coachAdjustments: ['Rất tốt, không cần điều chỉnh'],
    coachMaterialsRating: '😍 Rất hài lòng',
    coachMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    hasApp: true,
    appRating: '😊 Hài lòng',
    appPraises: ['Giao diện tiện lợi, dễ học'],
    appAdjustments: ['Rất tốt, không cần điều chỉnh'],
    adviserRating: '😍 Rất hài lòng',
    adviserAdjustments: ['Thời gian phản hồi'],
    supportRating: '😍 Rất hài lòng',
    supportAdjustments: ['Rất tốt, không cần điều chỉnh'],
    motivationFactors: ['Giáo viên', 'Yêu cầu của công ty'],
    feelProgress: true,
    wantContinue: true,
    npsScore: 10,
    knowReferralPolicy: true,
    additionalFeedback: 'Chương trình đào tạo cho HM Clause rất bám sát công việc, đội ngũ học thuật phản hồi cực nhanh.',
  },
  {
    id: 'SURV-202611-008',
    studentId: 'C-2500331',
    studentName: 'Phạm Quỳnh Anh',
    email: 'quynhanh@coca-cola.com.vn',
    classId: 'COKE-A2-2500331',
    classLabel: 'Coca-Cola Sales Team English',
    programType: 'App',
    customerSegment: 'B2B',
    companyCode: 'Coca-Cola (COKE)',
    surveyType: 'CHECK_IN',
    checkpoint: 'CP1',
    submittedAt: '2026-10-28 09:30:00',
    teacherRating: '😍 Rất hài lòng',
    teacherPraises: ['Giảng dạy lôi cuốn, tạo cảm hứng'],
    teacherAdjustments: ['Rất tốt, không cần điều chỉnh'],
    teacherMaterialsRating: '😍 Rất hài lòng',
    teacherMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    coachRating: '😊 Hài lòng',
    coachPraises: ['Đúng giờ, hỗ trợ nhiệt tình'],
    coachAdjustments: ['Vui vẻ, nhiệt tình, tạo động lực'],
    coachMaterialsRating: '😊 Hài lòng',
    coachMaterialsAdjustments: ['Rất tốt, không cần điều chỉnh'],
    hasApp: true,
    appRating: '😍 Rất hài lòng',
    appPraises: ['Nội dung phong phú'],
    appAdjustments: ['Rất tốt, không cần điều chỉnh'],
    adviserRating: '😍 Rất hài lòng',
    adviserAdjustments: ['Thời gian phản hồi'],
    supportRating: '😍 Rất hài lòng',
    supportAdjustments: ['Rất tốt, không cần điều chỉnh'],
    motivationFactors: ['Giáo viên', 'App thực hành Tiếng Anh', 'Sự tiến bộ bản thân'],
    feelProgress: true,
    wantContinue: true,
    npsScore: 9,
    knowReferralPolicy: false,
    additionalFeedback: 'Lớp học sôi nổi, tài liệu sát thực tế doanh nghiệp đồ uống.',
  },
];

export function loadSurveyResponses(): SurveyResponse[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Lỗi đọc dữ liệu khảo sát từ localStorage:', err);
  }
  return INITIAL_MOCK_SURVEYS;
}

export function saveSurveyResponse(response: SurveyResponse): SurveyResponse[] {
  const current = loadSurveyResponses();
  const segment = response.customerSegment || inferCustomerSegment(response.classId, response.classLabel);
  const enrichedResponse: SurveyResponse = {
    ...response,
    customerSegment: segment,
  };

  const existingIdx = current.findIndex(
    (s) => s.studentId === enrichedResponse.studentId && s.surveyType === enrichedResponse.surveyType
  );

  let updated: SurveyResponse[];
  if (existingIdx >= 0) {
    updated = [...current];
    updated[existingIdx] = enrichedResponse;
  } else {
    updated = [enrichedResponse, ...current];
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn('Lỗi lưu khảo sát vào localStorage:', err);
  }
  return updated;
}

export function getSurveyForStudent(
  studentId: string,
  surveyType: SurveyType
): SurveyResponse | null {
  const all = loadSurveyResponses();
  return (
    all.find(
      (s) =>
        s.studentId.toUpperCase().trim() === studentId.toUpperCase().trim() &&
        s.surveyType === surveyType
    ) || null
  );
}

/**
 * Tính toán các chỉ số CSAT & NPS phục vụ Dashboard, có tách riêng B2B và B2C
 */
export function calculateSurveyMetrics(responses: SurveyResponse[]) {
  if (responses.length === 0) {
    return {
      total: 0,
      csatPct: 0,
      avgNps: 0,
      netPromoterScore: 0,
      promoters: 0,
      passives: 0,
      detractors: 0,
      veryHappyCount: 0,
      happyCount: 0,
      neutralCount: 0,
      unhappyCount: 0,
      veryHappyPct: 0,
      happyPct: 0,
      neutralPct: 0,
      unhappyPct: 0,
      progressPct: 0,
      continuePct: 0,
      knowReferralPct: 0,
      b2bCount: 0,
      b2cCount: 0,
      b2bCsatPct: 0,
      b2cCsatPct: 0,
      b2bAvgNps: 0,
      b2cAvgNps: 0,
      teacherSatisfactionPct: 0,
      teacherMaterialsSatisfactionPct: 0,
      coachSatisfactionPct: 0,
      coachMaterialsSatisfactionPct: 0,
      appSatisfactionPct: 0,
      supportSatisfactionPct: 0,
      topTeacherPraises: [] as [string, number][],
      topCoachPraises: [] as [string, number][],
      topTeacherAdjustments: [] as [string, number][],
      topCoachAdjustments: [] as [string, number][],
      topMotivations: [] as [string, number][],
      testimonials: [] as { name: string; company: string; quote: string; rating: string }[],
    };
  }

  let teacherHappy = 0;
  let teacherMatHappy = 0;
  let coachHappy = 0;
  let coachMatHappy = 0;
  let appHappy = 0;
  let appCount = 0;
  let supportHappy = 0;

  let totalNps = 0;
  let promoters = 0;
  let passives = 0;
  let detractors = 0;

  let veryHappyCount = 0;
  let happyCount = 0;
  let neutralCount = 0;
  let unhappyCount = 0;

  let progressCount = 0;
  let continueCount = 0;
  let knowReferralCount = 0;

  // B2B Stats
  let b2bTotal = 0;
  let b2bHappy = 0;
  let b2bNpsSum = 0;

  // B2C Stats
  let b2cTotal = 0;
  let b2cHappy = 0;
  let b2cNpsSum = 0;

  const teacherPraiseMap: Record<string, number> = {};
  const coachPraiseMap: Record<string, number> = {};
  const teacherAdjMap: Record<string, number> = {};
  const coachAdjMap: Record<string, number> = {};
  const motivationMap: Record<string, number> = {};
  const testimonials: { name: string; company: string; quote: string; rating: string }[] = [];

  responses.forEach((r) => {
    const isTeacherHappy = r.teacherRating.includes('Rất hài lòng') || r.teacherRating.includes('Hài lòng');
    const isCoachHappy = r.coachRating.includes('Rất hài lòng') || r.coachRating.includes('Hài lòng');
    const isTeacherMatHappy = r.teacherMaterialsRating.includes('Rất hài lòng') || r.teacherMaterialsRating.includes('Hài lòng');
    const isCoachMatHappy = r.coachMaterialsRating.includes('Rất hài lòng') || r.coachMaterialsRating.includes('Hài lòng');
    const isSupportHappy = r.supportRating.includes('Rất hài lòng') || r.supportRating.includes('Hài lòng');
    const seg = r.customerSegment || inferCustomerSegment(r.classId, r.classLabel);
    const compName = r.companyCode || extractCompanyCode(r.classId, r.classLabel);

    if (isTeacherHappy) teacherHappy++;
    if (isCoachHappy) coachHappy++;
    if (isTeacherMatHappy) teacherMatHappy++;
    if (isCoachMatHappy) coachMatHappy++;
    if (isSupportHappy) supportHappy++;

    // Overall rating sentiment
    if (r.teacherRating.includes('Rất hài lòng')) veryHappyCount++;
    else if (r.teacherRating.includes('Hài lòng')) happyCount++;
    else if (r.teacherRating.includes('Bình thường')) neutralCount++;
    else unhappyCount++;

    if (seg === 'B2B') {
      b2bTotal++;
      if (isTeacherHappy && isCoachHappy) b2bHappy++;
      b2bNpsSum += r.npsScore;
    } else {
      b2cTotal++;
      if (isTeacherHappy && isCoachHappy) b2cHappy++;
      b2cNpsSum += r.npsScore;
    }

    // App CSAT
    if (r.hasApp && r.appRating) {
      appCount++;
      if (r.appRating.includes('Rất hài lòng') || r.appRating.includes('Hài lòng')) {
        appHappy++;
      }
    }

    // NPS breakdown
    totalNps += r.npsScore;
    if (r.npsScore >= 9) promoters++;
    else if (r.npsScore >= 7) passives++;
    else detractors++;

    // Progress, continue & referral
    if (r.feelProgress) progressCount++;
    if (r.wantContinue) continueCount++;
    if (r.knowReferralPolicy) knowReferralCount++;

    // Praises
    (r.teacherPraises || []).forEach((p) => {
      teacherPraiseMap[p] = (teacherPraiseMap[p] || 0) + 1;
    });
    (r.coachPraises || []).forEach((p) => {
      coachPraiseMap[p] = (coachPraiseMap[p] || 0) + 1;
    });

    // Adjustments
    (r.teacherAdjustments || []).forEach((adj) => {
      if (!adj.includes('Rất tốt')) {
        teacherAdjMap[adj] = (teacherAdjMap[adj] || 0) + 1;
      }
    });
    (r.coachAdjustments || []).forEach((adj) => {
      if (!adj.includes('Rất tốt')) {
        coachAdjMap[adj] = (coachAdjMap[adj] || 0) + 1;
      }
    });

    // Motivations
    (r.motivationFactors || []).forEach((m) => {
      motivationMap[m] = (motivationMap[m] || 0) + 1;
    });

    // Testimonials
    const quote = r.teacherComment || r.coachComment || r.additionalFeedback;
    if (quote && quote.trim().length > 10) {
      testimonials.push({
        name: r.studentName,
        company: compName,
        quote: quote.trim(),
        rating: r.teacherRating.split(' ')[0] || '⭐',
      });
    }
  });

  const total = responses.length;
  const csatPct = Math.round(((teacherHappy + coachHappy) / (total * 2)) * 100);
  const avgNps = parseFloat((totalNps / total).toFixed(1));
  const netPromoterScore = Math.round(((promoters - detractors) / total) * 100);

  const veryHappyPct = Math.round((veryHappyCount / total) * 100);
  const happyPct = Math.round((happyCount / total) * 100);
  const neutralPct = Math.round((neutralCount / total) * 100);
  const unhappyPct = Math.round((unhappyCount / total) * 100);

  const progressPct = Math.round((progressCount / total) * 100);
  const continuePct = Math.round((continueCount / total) * 100);
  const knowReferralPct = Math.round((knowReferralCount / total) * 100);

  const teacherSatisfactionPct = Math.round((teacherHappy / total) * 100);
  const teacherMaterialsSatisfactionPct = Math.round((teacherMatHappy / total) * 100);
  const coachSatisfactionPct = Math.round((coachHappy / total) * 100);
  const coachMaterialsSatisfactionPct = Math.round((coachMatHappy / total) * 100);
  const appSatisfactionPct = appCount > 0 ? Math.round((appHappy / appCount) * 100) : 100;
  const supportSatisfactionPct = Math.round((supportHappy / total) * 100);

  const b2bCsatPct = b2bTotal > 0 ? Math.round((b2bHappy / b2bTotal) * 100) : 0;
  const b2cCsatPct = b2cTotal > 0 ? Math.round((b2cHappy / b2cTotal) * 100) : 0;
  const b2bAvgNps = b2bTotal > 0 ? parseFloat((b2bNpsSum / b2bTotal).toFixed(1)) : 0;
  const b2cAvgNps = b2cTotal > 0 ? parseFloat((b2cNpsSum / b2cTotal).toFixed(1)) : 0;

  const topTeacherPraises = Object.entries(teacherPraiseMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const topCoachPraises = Object.entries(coachPraiseMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const topTeacherAdjustments = Object.entries(teacherAdjMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const topCoachAdjustments = Object.entries(coachAdjMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const topMotivations = Object.entries(motivationMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  return {
    total,
    csatPct,
    avgNps,
    netPromoterScore,
    promoters,
    passives,
    detractors,
    veryHappyCount,
    happyCount,
    neutralCount,
    unhappyCount,
    veryHappyPct,
    happyPct,
    neutralPct,
    unhappyPct,
    progressPct,
    continuePct,
    knowReferralPct,
    b2bCount: b2bTotal,
    b2cCount: b2cTotal,
    b2bCsatPct,
    b2cCsatPct,
    b2bAvgNps,
    b2cAvgNps,
    teacherSatisfactionPct,
    teacherMaterialsSatisfactionPct,
    coachSatisfactionPct,
    coachMaterialsSatisfactionPct,
    appSatisfactionPct,
    supportSatisfactionPct,
    topTeacherPraises,
    topCoachPraises,
    topTeacherAdjustments,
    topCoachAdjustments,
    topMotivations,
    testimonials: testimonials.slice(0, 10),
  };
}

/**
 * Xuất dữ liệu khảo sát ra file CSV chuẩn UTF-8 có BOM
 */
export function exportSurveyResponsesToCsv(responses: SurveyResponse[]): string {
  const headers = [
    'Mã khảo sát',
    'Loại khảo sát',
    'Cột mốc',
    'Phân khúc (B2B/B2C)',
    'Công ty / Đơn vị',
    'Mã HV',
    'Họ và tên',
    'Email',
    'Mã lớp',
    'Tên lớp',
    'Kiểu lớp',
    'Ngày nộp',
    '1. Đánh giá Giáo viên',
    'Điểm khen ngợi GV',
    '2. Điểm cần điều chỉnh GV',
    'Góp ý nhanh GV',
    '3. Đánh giá Tài liệu GV',
    '4. Điểm cần điều chỉnh Tài liệu GV',
    '5. Đánh giá Huấn luyện viên',
    'Điểm khen ngợi HLV',
    '6. Điểm cần điều chỉnh HLV',
    'Góp ý nhanh HLV',
    '7. Đánh giá Tài liệu HLV',
    '8. Điểm cần điều chỉnh Tài liệu HLV',
    '9. Có học App không',
    '10. Đánh giá App',
    'Điểm khen ngợi App',
    '11. Điểm cần điều chỉnh App',
    'Góp ý nhanh App',
    '12. Đánh giá Learning Adviser',
    '13. Điểm cần điều chỉnh Adviser',
    '14. Đánh giá Đội ngũ Axcela',
    '15. Điểm cần điều chỉnh Axcela',
    '16. Yếu tố tạo động lực',
    '17. Cảm nhận tiến bộ',
    '18. Muốn học tiếp khóa sau',
    '19. Điểm giới thiệu (NPS 1-10)',
    '20. Biết chính sách giới thiệu',
    '21. Ý kiến đóng góp khác',
  ];

  const rows = responses.map((r) => {
    const seg = r.customerSegment || inferCustomerSegment(r.classId, r.classLabel);
    const comp = r.companyCode || extractCompanyCode(r.classId, r.classLabel);
    return [
      r.id,
      r.surveyType === 'CHECK_IN'
        ? 'Check-in (CP1)'
        : r.surveyType === 'MIDTERM'
        ? 'Giữa kỳ Mid-term (CP2)'
        : 'Đánh giá cuối kỳ (CP3)',
      r.checkpoint,
      seg,
      `"${comp.replace(/"/g, '""')}"`,
      r.studentId,
      `"${r.studentName.replace(/"/g, '""')}"`,
      r.email,
      r.classId || '',
      `"${(r.classLabel || '').replace(/"/g, '""')}"`,
      r.programType || 'Cam',
      r.submittedAt,
      r.teacherRating,
      `"${(r.teacherPraises || []).join(', ').replace(/"/g, '""')}"`,
      `"${r.teacherAdjustments.join(', ').replace(/"/g, '""')}"`,
      `"${(r.teacherComment || '').replace(/"/g, '""')}"`,
      r.teacherMaterialsRating,
      `"${r.teacherMaterialsAdjustments.join(', ').replace(/"/g, '""')}"`,
      r.coachRating,
      `"${(r.coachPraises || []).join(', ').replace(/"/g, '""')}"`,
      `"${r.coachAdjustments.join(', ').replace(/"/g, '""')}"`,
      `"${(r.coachComment || '').replace(/"/g, '""')}"`,
      r.coachMaterialsRating,
      `"${r.coachMaterialsAdjustments.join(', ').replace(/"/g, '""')}"`,
      r.hasApp ? 'Có' : 'Không',
      r.appRating || 'N/A',
      `"${(r.appPraises || []).join(', ').replace(/"/g, '""')}"`,
      `"${(r.appAdjustments || []).join(', ').replace(/"/g, '""')}"`,
      `"${(r.appComment || '').replace(/"/g, '""')}"`,
      r.adviserRating || 'N/A',
      `"${(r.adviserAdjustments || []).join(', ').replace(/"/g, '""')}"`,
      r.supportRating,
      `"${r.supportAdjustments.join(', ').replace(/"/g, '""')}"`,
      `"${r.motivationFactors.join(', ').replace(/"/g, '""')}"`,
      r.feelProgress ? 'Có' : 'Không',
      r.wantContinue ? 'Có' : 'Không',
      r.npsScore,
      r.knowReferralPolicy ? 'Đã biết' : 'Chưa biết',
      `"${(r.additionalFeedback || '').replace(/"/g, '""')}"`,
    ];
  });

  // Thêm UTF-8 BOM (\uFEFF) để Excel hiển thị tiếng Việt có dấu chuẩn 100%
  const csvContent =
    '\uFEFF' +
    [headers.join(','), ...rows.map((row) => row.join(','))].join('\r\n');

  return csvContent;
}

/* =========================================================================================
 * PORTAL VISIT & SURVEY ENGAGEMENT TRACKING
 * Theo dõi học viên mở link Portal xem báo cáo và trạng thái thực hiện khảo sát
 * ========================================================================================= */

export type PortalSurveyStatus = 'NOT_VIEWED' | 'VIEWED_NOT_SUBMITTED' | 'COMPLETED';

export interface PortalVisitRecord {
  id: string; // `${studentId}_${checkpoint}`
  studentId: string;
  studentName: string;
  email?: string;
  checkpoint: 'CP1' | 'CP2' | 'CP3';
  classCode?: string;
  classLabel?: string;
  customerSegment?: CustomerSegment;
  companyCode?: string;
  firstVisitedAt: string;
  lastVisitedAt: string;
  visitCount: number;
  source?: 'email' | 'direct' | 'portal';
  surveyStatus: PortalSurveyStatus;
  surveySubmittedAt?: string;
  npsScore?: number;
  csatRating?: EmojiRating;
}

const PORTAL_VISITS_STORAGE_KEY = 'axcela_portal_visits_v2';

export const INITIAL_MOCK_PORTAL_VISITS: PortalVisitRecord[] = [
  {
    id: 'C-2601003_CP1',
    studentId: 'C-2601003',
    studentName: 'Nguyễn Thế Lộc',
    email: 'pr.mr.loc@gmail.com',
    checkpoint: 'CP1',
    classCode: 'PBLB2-2600262',
    classLabel: 'PBL B2',
    customerSegment: 'B2C',
    companyCode: 'B2C (Cá nhân)',
    firstVisitedAt: '2026-11-18 10:15:30',
    lastVisitedAt: '2026-11-20 14:22:10',
    visitCount: 3,
    source: 'email',
    surveyStatus: 'COMPLETED',
    surveySubmittedAt: '2026-11-18 10:20:45',
    npsScore: 10,
    csatRating: '😍 Rất hài lòng',
  },
  {
    id: 'C-2600873_CP2',
    studentId: 'C-2600873',
    studentName: 'Nguyễn Thị Hồng Hương',
    email: 'Huong.Nguyen@newviet.vn',
    checkpoint: 'CP2',
    classCode: 'NVDB1-2600233',
    classLabel: 'New Viet B1',
    customerSegment: 'B2B',
    companyCode: 'New Viet Dairy (NV)',
    firstVisitedAt: '2026-11-19 08:30:15',
    lastVisitedAt: '2026-11-22 16:45:00',
    visitCount: 2,
    source: 'email',
    surveyStatus: 'VIEWED_NOT_SUBMITTED', // Đã vào xem Portal nhưng chưa làm survey!
  },
  {
    id: 'C-2600619_CP3',
    studentId: 'C-2600619',
    studentName: 'Trần Minh Quân',
    email: 'quan.tran@eastwestseed.com',
    checkpoint: 'CP3',
    classCode: 'EWSA20222',
    classLabel: 'EWS Cambridge A2',
    customerSegment: 'B2B',
    companyCode: 'East-West Seed (EWS)',
    firstVisitedAt: '2026-11-17 14:10:00',
    lastVisitedAt: '2026-11-19 09:12:34',
    visitCount: 5,
    source: 'email',
    surveyStatus: 'COMPLETED',
    surveySubmittedAt: '2026-11-17 14:18:22',
    npsScore: 10,
    csatRating: '😍 Rất hài lòng',
  },
  {
    id: 'C-2600976_CP1',
    studentId: 'C-2600976',
    studentName: 'Lê Hoàng Nam',
    email: 'nam.lh@shuttlerock.com',
    checkpoint: 'CP1',
    classCode: 'STRA2-2600107',
    classLabel: 'Shuttlerock A2',
    customerSegment: 'B2B',
    companyCode: 'Schaeffler (SR)',
    firstVisitedAt: '2026-11-20 11:05:22',
    lastVisitedAt: '2026-11-20 11:05:22',
    visitCount: 1,
    source: 'email',
    surveyStatus: 'VIEWED_NOT_SUBMITTED', // Đã vào xem Portal nhưng chưa làm survey!
  },
  {
    id: 'C-2600984_CP1',
    studentId: 'C-2600984',
    studentName: 'Phạm Thu Trang',
    email: 'trang.pham@deheus.com',
    checkpoint: 'CP1',
    classCode: 'DHVB1-2600300',
    classLabel: 'De Heus B1',
    customerSegment: 'B2B',
    companyCode: 'Dược Hậu Giang (DHG)',
    firstVisitedAt: '',
    lastVisitedAt: '',
    visitCount: 0,
    source: 'email',
    surveyStatus: 'NOT_VIEWED', // Chưa từng mở Portal
  },
  {
    id: 'C-2200003_CP1',
    studentId: 'C-2200003',
    studentName: 'Đỗ Minh Duyên',
    email: 'duyen.do@deheus.com',
    checkpoint: 'CP1',
    classCode: 'DHVA2-2600196',
    classLabel: 'De Heus A2',
    customerSegment: 'B2B',
    companyCode: 'Dược Hậu Giang (DHG)',
    firstVisitedAt: '2026-11-21 15:20:10',
    lastVisitedAt: '2026-11-21 15:22:45',
    visitCount: 2,
    source: 'email',
    surveyStatus: 'VIEWED_NOT_SUBMITTED', // Đã vào xem nhưng chưa làm survey
  },
  {
    id: 'C-2200006_CP2',
    studentId: 'C-2200006',
    studentName: 'Hoàng Thạch Bắc',
    email: 'bach.hoang@deheus.com',
    checkpoint: 'CP2',
    classCode: 'DHVB2-2600074',
    classLabel: 'De Heus B2',
    customerSegment: 'B2B',
    companyCode: 'Dược Hậu Giang (DHG)',
    firstVisitedAt: '2026-11-19 13:40:00',
    lastVisitedAt: '2026-11-20 10:15:00',
    visitCount: 4,
    source: 'email',
    surveyStatus: 'COMPLETED',
    surveySubmittedAt: '2026-11-19 13:45:12',
    npsScore: 9,
    csatRating: '😊 Hài lòng',
  },
];

export function loadPortalVisits(): PortalVisitRecord[] {
  try {
    const raw = localStorage.getItem(PORTAL_VISITS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Lỗi đọc dữ liệu portal visits từ localStorage:', err);
  }
  return INITIAL_MOCK_PORTAL_VISITS;
}

export function savePortalVisits(records: PortalVisitRecord[]): void {
  try {
    localStorage.setItem(PORTAL_VISITS_STORAGE_KEY, JSON.stringify(records));
  } catch (err) {
    console.warn('Lỗi lưu portal visits vào localStorage:', err);
  }
}

/**
 * Ghi nhận sự kiện học viên truy cập vào xem link báo cáo trên Portal
 * - Nếu học viên đã nộp survey rồi -> giữ nguyên COMPLETED
 * - Nếu học viên chưa nộp survey -> đặt là VIEWED_NOT_SUBMITTED
 * - Cập nhật lastVisitedAt và tăng visitCount
 */
export function recordPortalVisit(params: {
  studentId: string;
  studentName: string;
  checkpoint: 'CP1' | 'CP2' | 'CP3';
  classCode?: string;
  classLabel?: string;
  email?: string;
  source?: 'email' | 'direct' | 'portal';
}): PortalVisitRecord[] {
  const current = loadPortalVisits();
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19);
  const id = `${params.studentId.toUpperCase().trim()}_${params.checkpoint}`;

  const seg = inferCustomerSegment(params.classCode, params.classLabel);
  const comp = extractCompanyCode(params.classCode, params.classLabel);

  // Kiểm tra xem học viên này đã làm survey chưa
  const existingSurvey = getSurveyForStudent(
    params.studentId,
    params.checkpoint === 'CP1' ? 'CHECK_IN' : params.checkpoint === 'CP2' ? 'MIDTERM' : 'FINAL'
  );

  const idx = current.findIndex((r) => r.id === id);

  let updated: PortalVisitRecord[];
  if (idx >= 0) {
    const prev = current[idx];
    const isCompleted = prev.surveyStatus === 'COMPLETED' || Boolean(existingSurvey);
    const updatedRecord: PortalVisitRecord = {
      ...prev,
      lastVisitedAt: now,
      visitCount: (prev.visitCount || 0) + 1,
      source: params.source || prev.source || 'email',
      surveyStatus: isCompleted ? 'COMPLETED' : 'VIEWED_NOT_SUBMITTED',
      surveySubmittedAt: existingSurvey?.submittedAt || prev.surveySubmittedAt,
      npsScore: existingSurvey?.npsScore ?? prev.npsScore,
      csatRating: existingSurvey?.teacherRating || prev.csatRating,
    };
    updated = [...current];
    updated[idx] = updatedRecord;
  } else {
    const isCompleted = Boolean(existingSurvey);
    const newRecord: PortalVisitRecord = {
      id,
      studentId: params.studentId,
      studentName: params.studentName,
      email: params.email,
      checkpoint: params.checkpoint,
      classCode: params.classCode,
      classLabel: params.classLabel,
      customerSegment: seg,
      companyCode: comp,
      firstVisitedAt: now,
      lastVisitedAt: now,
      visitCount: 1,
      source: params.source || 'email',
      surveyStatus: isCompleted ? 'COMPLETED' : 'VIEWED_NOT_SUBMITTED',
      surveySubmittedAt: existingSurvey?.submittedAt,
      npsScore: existingSurvey?.npsScore,
      csatRating: existingSurvey?.teacherRating,
    };
    updated = [newRecord, ...current];
  }

  savePortalVisits(updated);

  // Sync ngầm lên server nếu có endpoint
  try {
    fetch('/api/portal-tracking', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        studentId: params.studentId,
        checkpoint: params.checkpoint,
        visitedAt: now,
        source: params.source,
      }),
    }).catch(() => {});
  } catch {}

  return updated;
}

/**
 * Khi học viên nộp survey thành công, cập nhật ngay trạng thái COMPLETED cho portal visit
 */
export function markPortalVisitCompleted(
  studentId: string,
  checkpoint: 'CP1' | 'CP2' | 'CP3',
  survey: SurveyResponse
): void {
  const current = loadPortalVisits();
  const id = `${studentId.toUpperCase().trim()}_${checkpoint}`;
  const now = survey.submittedAt || new Date().toISOString().replace('T', ' ').slice(0, 19);

  const idx = current.findIndex((r) => r.id === id);
  if (idx >= 0) {
    const updated = [...current];
    updated[idx] = {
      ...updated[idx],
      surveyStatus: 'COMPLETED',
      surveySubmittedAt: now,
      npsScore: survey.npsScore,
      csatRating: survey.teacherRating,
    };
    savePortalVisits(updated);
  }
}

/**
 * Tính toán số liệu thống kê Mở Portal & Khảo sát cho Dashboard QA
 */
export function calculatePortalTrackingMetrics(records: PortalVisitRecord[]) {
  const total = records.length;
  let viewedCount = 0;
  let completedCount = 0;
  let viewedNotSubmittedCount = 0;
  let notViewedCount = 0;

  records.forEach((r) => {
    if (r.surveyStatus === 'COMPLETED') {
      completedCount++;
      viewedCount++;
    } else if (r.surveyStatus === 'VIEWED_NOT_SUBMITTED') {
      viewedNotSubmittedCount++;
      viewedCount++;
    } else {
      notViewedCount++;
    }
  });

  const viewRatePct = total > 0 ? Math.round((viewedCount / total) * 100) : 0;
  const surveyConversionRatePct = viewedCount > 0 ? Math.round((completedCount / viewedCount) * 100) : 0;
  const totalSurveyPct = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  return {
    total,
    viewedCount,
    viewRatePct,
    completedCount,
    surveyConversionRatePct,
    totalSurveyPct,
    viewedNotSubmittedCount,
    notViewedCount,
  };
}

// =========================================================================
// FOLLOW-UP SAU 4 TUẦN CHO RATING 1 (CHƯA HÀI LÒNG) & RATING 2 (BÌNH THƯỜNG)
// =========================================================================

export interface LowRatingCriterionItem {
  key: string;
  labelVi: string;
  labelEn: string;
  ratingLevel: 1 | 2; // 1 = Chưa hài lòng, 2 = Bình thường
  ratingTextVi: string;
  ratingTextEn: string;
  adjustments: string[];
  comment?: string;
}

export function getRatingNumericLevel(rating?: EmojiRating): 1 | 2 | 3 | 4 | null {
  if (!rating) return null;
  if (rating.includes('Chưa hài lòng') || rating.includes('Không hài lòng') || rating.includes('😩')) return 1;
  if (rating.includes('Bình thường') || rating.includes('😐')) return 2;
  if (rating.includes('Rất hài lòng') || rating.includes('😍')) return 4;
  if (rating.includes('Hài lòng') || rating.includes('😊')) return 3;
  return null;
}

export function getLowRatingCriteria(survey: SurveyResponse): LowRatingCriterionItem[] {
  const candidates: Array<{
    key: string;
    labelVi: string;
    labelEn: string;
    rating?: EmojiRating;
    adjustments?: string[];
    comment?: string;
  }> = [
    {
      key: 'teacher',
      labelVi: 'Giáo viên (Lớp Foundation)',
      labelEn: 'Foundation Teacher',
      rating: survey.teacherRating,
      adjustments: survey.teacherAdjustments,
      comment: survey.teacherComment,
    },
    {
      key: 'teacherMaterials',
      labelVi: 'Tài liệu học với Giáo viên',
      labelEn: 'Foundation Learning Materials',
      rating: survey.teacherMaterialsRating,
      adjustments: survey.teacherMaterialsAdjustments,
    },
    {
      key: 'coach',
      labelVi: 'Huấn luyện viên (Coaching 1-1)',
      labelEn: '1-on-1 Coach',
      rating: survey.coachRating,
      adjustments: survey.coachAdjustments,
      comment: survey.coachComment,
    },
    {
      key: 'coachMaterials',
      labelVi: 'Tài liệu Coaching 1-1',
      labelEn: '1-on-1 Coaching Materials',
      rating: survey.coachMaterialsRating,
      adjustments: survey.coachMaterialsAdjustments,
    },
    ...(survey.hasApp
      ? [
          {
            key: 'app',
            labelVi: 'Ứng dụng tự luyện (RS App)',
            labelEn: 'Rosetta Stone App Practice',
            rating: survey.appRating,
            adjustments: survey.appAdjustments,
            comment: survey.appComment,
          },
          {
            key: 'adviser',
            labelVi: 'Learning Adviser (Hỗ trợ App)',
            labelEn: 'Learning Adviser Support',
            rating: survey.adviserRating,
            adjustments: survey.adviserAdjustments,
          },
        ]
      : []),
  ];

  const low: LowRatingCriterionItem[] = [];
  for (const c of candidates) {
    const num = getRatingNumericLevel(c.rating);
    if (num === 1 || num === 2) {
      low.push({
        key: c.key,
        labelVi: c.labelVi,
        labelEn: c.labelEn,
        ratingLevel: num,
        ratingTextVi: num === 1 ? 'Chưa hài lòng (Mức 1/4)' : 'Bình thường (Mức 2/4)',
        ratingTextEn: num === 1 ? 'Needs Improvement (1/4)' : 'Neutral (2/4)',
        adjustments: c.adjustments || [],
        comment: c.comment,
      });
    }
  }
  return low;
}

export function getFourWeekFollowUpDueDate(submittedAt: string): Date {
  const base = new Date((submittedAt || '').replace(' ', 'T'));
  const valid = Number.isNaN(base.getTime()) ? new Date() : base;
  return new Date(valid.getTime() + 28 * 24 * 60 * 60 * 1000);
}

export interface FollowUpClickResponse {
  id: string;
  studentId: string;
  studentName: string;
  email: string;
  checkpoint: string;
  criterion: string;
  previousRating: number;
  previousDate: string;
  newRating: number;
  newLabel: string;
  status: 'improved' | 'still_needs_attention';
  comment: string;
  clickedAt: string;
}

export async function fetchFollowUpResponsesFromServer(): Promise<FollowUpClickResponse[]> {
  try {
    const res = await fetch('/api/survey/followup-responses');
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json.data) ? json.data : [];
  } catch {
    return [];
  }
}

export async function sendFollowUpEmailViaServer(params: {
  to: string;
  subject: string;
  htmlBody: string;
  textBody: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await fetch('/api/survey/send-followup-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    return await res.json();
  } catch (e: any) {
    return { success: false, error: e?.message || String(e) };
  }
}

function formatViDateShort(rawDate?: string): string {
  if (!rawDate) return '';
  const d = new Date(rawDate.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return rawDate.slice(0, 10);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function buildFourWeekFollowUpEmail(params: {
  studentName: string;
  honorific: 'Anh' | 'Chị' | 'Bạn';
  studentId?: string;
  studentEmail?: string;
  classCode?: string;
  checkpoint: string;
  submittedAt?: string;
  lowCriteria: LowRatingCriterionItem[];
  reSurveyUrl: string;
  apiBaseUrl?: string;
}): { subject: string; htmlBody: string; textBody: string } {
  const parts = params.studentName.trim().split(/\s+/);
  const shortName = parts[parts.length - 1] || params.studentName;
  const addressVi = `${params.honorific} ${shortName}`;
  const salutationEn =
    params.honorific === 'Anh'
      ? `Mr. ${shortName}`
      : params.honorific === 'Chị'
        ? `Ms. ${shortName}`
        : shortName;

  const submittedDateVi = formatViDateShort(params.submittedAt) || '4 tuần trước';
  const baseUrl = (
    params.apiBaseUrl ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173')
  ).replace(/\/+$/, '');

  // Subject gọn, ấm áp, dễ mở
  const subject = `[Axcela QA] Hỏi thăm trải nghiệm học tập – ${addressVi} 💬`;

  const buildClickUrl = (c: LowRatingCriterionItem, choice: 4 | 3 | 1) => {
    const qs = new URLSearchParams({
      sid: params.studentId || '',
      name: params.studentName,
      email: params.studentEmail || '',
      cp: params.checkpoint,
      criterion: c.labelVi,
      prev: String(c.ratingLevel),
      prevDate: submittedDateVi,
      choice: String(choice),
    });
    return `${baseUrl}/api/survey/followup-click?${qs.toString()}`;
  };

  const criteriaCardsHtml = params.lowCriteria
    .map((c) => {
      const prevBadgeStyle =
        c.ratingLevel === 1
          ? 'background:#fee2e2;color:#991b1b;border:1px solid #fecaca;'
          : 'background:#fef3c7;color:#92400e;border:1px solid #fde68a;';
      return `
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid #00764B;border-radius:10px;padding:13px 15px;margin:12px 0;">
        <div style="margin-bottom:6px;">
          <strong style="color:#0f172a;font-size:14px;">📌 ${c.labelVi}</strong>
          <span style="display:inline-block;margin-left:6px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;${prevBadgeStyle}">Trước đó: ${c.ratingTextVi}</span>
        </div>
        ${
          c.adjustments.length > 0
            ? `<div style="font-size:12px;color:#475569;margin-bottom:4px;">Góp ý ngày ${submittedDateVi}: <em>${c.adjustments.join('; ')}</em></div>`
            : ''
        }
        ${
          c.comment
            ? `<div style="font-size:12px;color:#475569;margin-bottom:6px;">Lời nhắn của ${params.honorific}: <em>"${c.comment}"</em></div>`
            : ''
        }
        <div style="margin-top:10px;font-size:12px;font-weight:700;color:#182D4D;margin-bottom:7px;">👉 Hiện tại ${addressVi} cảm nhận thế nào về tiêu chí này? (Bấm chọn nhanh 1 chạm):</div>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="padding-right:6px;padding-bottom:4px;">
              <a href="${buildClickUrl(c, 4)}" target="_blank" style="display:inline-block;background:#00764B;color:#ffffff;text-decoration:none;padding:7px 12px;border-radius:7px;font-size:12px;font-weight:700;">😍 Rất hài lòng</a>
            </td>
            <td style="padding-right:6px;padding-bottom:4px;">
              <a href="${buildClickUrl(c, 3)}" target="_blank" style="display:inline-block;background:#0284c7;color:#ffffff;text-decoration:none;padding:7px 12px;border-radius:7px;font-size:12px;font-weight:700;">😊 Hài lòng</a>
            </td>
            <td style="padding-bottom:4px;">
              <a href="${buildClickUrl(c, 1)}" target="_blank" style="display:inline-block;background:#fff1f2;color:#be123c;border:1px solid #fecdd3;text-decoration:none;padding:6px 12px;border-radius:7px;font-size:12px;font-weight:700;">⚠️ Vẫn cần cải thiện</a>
            </td>
          </tr>
        </table>
      </div>`;
    })
    .join('');

  const htmlBody = `<div style="font-family:'DM Sans',Arial,sans-serif;max-width:580px;margin:0 auto;border:1px solid #cbd5e1;border-radius:14px;overflow:hidden;background:#ffffff;">
    <div style="background:linear-gradient(135deg,#182D4D 0%,#1e3a5f 100%);color:#ffffff;padding:18px 22px;">
      <div style="font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#34d399;font-weight:700;">Axcela Quality Assurance (QA) · 4-Week Check-in</div>
      <h2 style="margin:5px 0 3px;font-size:19px;font-weight:800;">Hỏi thăm trải nghiệm của ${addressVi} 💬</h2>
      <p style="margin:0;font-size:12px;color:#cbd5e1;">${params.studentName}${params.studentId ? ` (${params.studentId})` : ''}${params.classCode ? ` · Lớp ${params.classCode}` : ''} · Chặng ${params.checkpoint}</p>
    </div>

    <div style="padding:20px 22px;color:#1e293b;font-size:14px;line-height:1.6;">
      <p style="margin:0 0 10px;">Chào <strong>${addressVi}</strong> 👋</p>
      <p style="margin:0 0 12px;">
        Vào ngày <strong>${submittedDateVi}</strong> (khảo sát chặng <strong>${params.checkpoint}</strong>), ${addressVi} có chia sẻ góp ý giúp Axcela điều chỉnh chất lượng lớp học. Sau 4 tuần đồng hành, tụi em xin hỏi thăm <strong>hiện tại ${addressVi} đã cảm thấy hài lòng hơn chưa ạ?</strong>
      </p>

      ${criteriaCardsHtml}

      <p style="margin:14px 0 0;font-size:12.5px;color:#475569;">
        ${addressVi} chỉ cần bấm 1 nút bên trên (hoặc reply trực tiếp email này) — phản hồi sẽ được gửi thẳng về đội ngũ <strong>Axcela QA</strong> để kịp thời hỗ trợ mình tốt nhất ạ!
      </p>

      <div style="margin-top:16px;padding:11px 14px;background:#f8fafc;border:1px solid #e2e8f0;border-left:3px solid #182D4D;border-radius:9px;font-size:12px;color:#334155;line-height:1.55;">
        <div style="font-weight:700;color:#182D4D;margin-bottom:3px;">🇬🇧 Quick English Note</div>
        Hi <strong>${salutationEn}</strong> — on <strong>${submittedDateVi}</strong> (${params.checkpoint}), you shared valuable feedback with us. After 4 weeks of adjustments, please tap one of the quick buttons above to let our QA team know how you feel now!
      </div>

      <p style="margin:14px 0 0;font-size:13px;color:#334155;">Thân mến,<br/><strong>Axcela Quality Assurance (QA)</strong> · Hotline: 0902 417 955</p>
    </div>
  </div>`;

  const textBody = [
    `Chào ${addressVi},`,
    '',
    `Vào ngày ${submittedDateVi} (khảo sát chặng ${params.checkpoint}), ${addressVi} có chia sẻ góp ý ở các tiêu chí:`,
    ...params.lowCriteria.map(
      (c) =>
        `- ${c.labelVi} (Trước đó: ${c.ratingTextVi})\n  • Rất hài lòng: ${buildClickUrl(c, 4)}\n  • Hài lòng: ${buildClickUrl(c, 3)}\n  • Vẫn cần cải thiện: ${buildClickUrl(c, 1)}`
    ),
    '',
    `Sau 4 tuần đồng hành, ${addressVi} bấm nhanh 1 link trên (hoặc reply trực tiếp email này) để báo cảm nhận hiện tại cho Axcela QA nhé!`,
    '',
    `Thân mến,`,
    `Axcela Quality Assurance (QA) · Hotline: 0902 417 955`,
  ].join('\n');

  return { subject, htmlBody, textBody };
}

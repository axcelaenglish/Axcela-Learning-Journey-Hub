import {
  CheckpointKey,
  CustomizedOutreach,
  GenderType,
  HonorificOption,
  ReportRecord,
  StudentRecord,
} from '../types/lj';

export function isEnglishLevel(level: string): boolean {
  const upper = level.toUpperCase();
  return upper.includes('B1') || upper.includes('B2') || upper.includes('C1') || upper.includes('PET') || upper.includes('FCE');
}

export function isCambridgeProgram(program: string = '', level: string = ''): boolean {
  const p = program.toLowerCase();
  const l = level.toLowerCase();
  return p.includes('cam') || l.includes('ket') || l.includes('pet') || l.includes('fce');
}

export interface CheckpointEligibility {
  completedCps: CheckpointKey[];
  nextCp: CheckpointKey | null;
  status: 'overdue' | 'due' | 'upcoming' | 'on_track' | 'all_done';
  label: string;
  reason: string;
  progressPct: number;
}

export function getCheckpointEligibility(student: StudentRecord): CheckpointEligibility {
  const total = Math.max(6, student.totalWeek || 24);
  const completed = student.fAttended > 0 ? student.fAttended : Math.max(0, student.currentWeek || 0);
  const progressPct = Math.min(100, Math.round((completed / total) * 100));
  const isShortCourse = total < 20;

  const completedCps: CheckpointKey[] = (['CP1', 'CP2', 'CP3'] as CheckpointKey[]).filter((cp) =>
    Boolean(student.checkpoints[cp])
  );

  // KHÓA NGẮN (< 20 TUẦN): Chỉ có 1 Checkpoint duy nhất (CP1):
  // Completed = 5 -> Sắp tới CP1 | Completed = 6 (hoặc >= 6) -> Làm CP1 (đối chiếu xem đã có nhận xét GV chưa)
  if (isShortCourse) {
    if (student.checkpoints.CP1) {
      return {
        completedCps,
        nextCp: null,
        status: 'all_done',
        label: 'Đủ Checkpoint (<20w)',
        reason: 'Đã hoàn thành Checkpoint duy nhất (đã có nhận xét GV)',
        progressPct,
      };
    }
    if (completed > 6) {
      return {
        completedCps,
        nextCp: 'CP1',
        status: 'overdue',
        label: 'Quá hạn CP1',
        reason: `Completed ${completed}/${total} (mốc 6 buổi · chưa có nhận xét GV)`,
        progressPct,
      };
    }
    if (completed === 6) {
      return {
        completedCps,
        nextCp: 'CP1',
        status: 'due',
        label: 'Cần làm CP1',
        reason: `Completed 6/${total} (đạt mốc Checkpoint duy nhất · chưa có nhận xét GV)`,
        progressPct,
      };
    }
    if (completed === 5) {
      return {
        completedCps,
        nextCp: 'CP1',
        status: 'upcoming',
        label: 'Sắp tới CP1',
        reason: `Completed 5/${total} · còn 1 buổi tới Checkpoint duy nhất (mốc 6 · khóa <20w)`,
        progressPct,
      };
    }
    return {
      completedCps,
      nextCp: 'CP1',
      status: 'on_track',
      label: 'Theo lộ trình',
      reason: `Còn ${Math.max(1, 6 - completed)} buổi tới Checkpoint duy nhất (mốc 6 · khóa <20w)`,
      progressPct,
    };
  }

  // KHÓA CHUẨN (>= 20 TUẦN):
  // - CP1: Completed = 5 (Sắp tới), Completed = 6 (Làm CP1)
  // - CP2: Completed = 10 (Sắp tới), Completed = 11 (Làm CP2)
  // - CP3: Completed = 17 (Sắp tới), Completed = 18 (Làm CP3)
  // Nếu đã vượt qua mốc trước thì tự động đối chiếu sang Checkpoint phù hợp sắp tới.
  if (student.checkpoints.CP3) {
    return {
      completedCps,
      nextCp: null,
      status: 'all_done',
      label: 'Đủ 3 chặng',
      reason: 'Đã hoàn thành CP1, CP2, CP3',
      progressPct,
    };
  }

  // 1. Khớp đúng mốc Sắp tới (5, 10, 17)
  if (completed === 5 && !student.checkpoints.CP1) {
    return {
      completedCps,
      nextCp: 'CP1',
      status: 'upcoming',
      label: 'Sắp tới CP1',
      reason: `Completed 5/${total} · buổi tới (6) làm CP1`,
      progressPct,
    };
  }
  if (completed === 10 && !student.checkpoints.CP2) {
    return {
      completedCps,
      nextCp: 'CP2',
      status: 'upcoming',
      label: 'Sắp tới CP2',
      reason: `Completed 10/${total} · buổi tới (11) làm CP2${!student.checkpoints.CP1 ? ' · đã qua mốc CP1' : ''}`,
      progressPct,
    };
  }
  if (completed === 17 && !student.checkpoints.CP3) {
    return {
      completedCps,
      nextCp: 'CP3',
      status: 'upcoming',
      label: 'Sắp tới CP3',
      reason: `Completed 17/${total} · buổi tới (18) làm CP3${!student.checkpoints.CP2 ? ' · đã qua mốc CP2' : ''}`,
      progressPct,
    };
  }

  // 2. Khớp đúng mốc Cần làm Checkpoint (6, 11, 18+) — đối chiếu xem đã có nhận xét chưa
  if (completed === 6 && !student.checkpoints.CP1) {
    return {
      completedCps,
      nextCp: 'CP1',
      status: 'due',
      label: 'Cần làm CP1',
      reason: `Completed 6/${total} (đúng mốc CP1 · chưa có nhận xét GV)`,
      progressPct,
    };
  }
  if (completed === 11 && !student.checkpoints.CP2) {
    return {
      completedCps,
      nextCp: 'CP2',
      status: 'due',
      label: 'Cần làm CP2',
      reason: `Completed 11/${total} (đúng mốc CP2 · chưa có nhận xét GV)`,
      progressPct,
    };
  }
  if (completed === 18) {
    return {
      completedCps,
      nextCp: 'CP3',
      status: 'due',
      label: 'Cần làm CP3',
      reason: `Completed 18/${total} (đúng mốc CP3 · chưa có nhận xét GV)`,
      progressPct,
    };
  }
  if (completed > 18) {
    return {
      completedCps,
      nextCp: 'CP3',
      status: 'overdue',
      label: 'Quá hạn CP3',
      reason: `Completed ${completed}/${total} (mốc CP3: 18 buổi · chưa có nhận xét GV)`,
      progressPct,
    };
  }

  // 3. Các buổi ở giữa -> tự động hướng tới Checkpoint tiếp theo phù hợp
  if (completed < 6) {
    return {
      completedCps,
      nextCp: 'CP1',
      status: 'on_track',
      label: 'Hướng tới CP1',
      reason: `Còn ${6 - completed} buổi tới mốc CP1 (Completed 6)`,
      progressPct,
    };
  }
  if (completed < 11) {
    return {
      completedCps,
      nextCp: 'CP2',
      status: 'on_track',
      label: 'Hướng tới CP2',
      reason: `Còn ${11 - completed} buổi tới mốc CP2 (Completed 11${!student.checkpoints.CP1 ? ' · đã qua mốc CP1' : ''})`,
      progressPct,
    };
  }
  return {
    completedCps,
    nextCp: 'CP3',
    status: 'on_track',
    label: 'Hướng tới CP3',
    reason: `Còn ${18 - completed} buổi tới mốc CP3 (Completed 18${!student.checkpoints.CP2 ? ' · đã qua mốc CP2' : ''})`,
    progressPct,
  };
}

export function getCheckpointAverage(scores: {
  fluency: number;
  coherence: number;
  vocabulary: number;
  grammar: number;
  pronunciation: number;
}): number {
  return (
    (scores.fluency +
      scores.coherence +
      scores.vocabulary +
      scores.grammar +
      scores.pronunciation) /
    5
  );
}

export function cleanStudentFullName(rawName: string): string {
  if (!rawName) return '';
  let cleaned = String(rawName).trim();

  // Remove leading class prefixes like "N - ", "N: ", etc.
  cleaned = cleaned.replace(/^N\s*[-–—:]\s*/i, '').trim();

  // Strip trailing class tags or program identifiers commonly appended from sheets or class codes:
  // e.g.: "Tạ Đông Quân RS", "Nguyễn Quang Đạo RS", "Nguyễn Anh Toàn (RS)", "Đỗ Minh Duyên Cam",
  // "Bùi Minh Hiền 1-1", "Phạm Văn Nha - RS", "Trần Hiệp PBL", "Quang Đạo (App)", "Hương Giang - CAM",
  // "Group 1", "Group A", "Online", "Offline"
  const trailingClassPattern = /(?:^|\s+)[\(\[\/–—\-]?\s*(RS|Cam|CAM|App|PBL|AX|1-1|1:1|Internal|Online|Offline|Group\s+[A-Za-z0-9]+)\s*[\)\]]?$/i;

  let prev = '';
  while (prev !== cleaned) {
    prev = cleaned;
    cleaned = cleaned.replace(trailingClassPattern, '').trim();
  }

  return cleaned || rawName.trim();
}

export function getShortName(fullName: string): string {
  const cleaned = cleanStudentFullName(fullName);
  const parts = cleaned.split(/\s+/);
  return parts[parts.length - 1] || cleaned;
}

export function inferHonorific(
  fullName: string,
  explicitGender?: GenderType | string
): HonorificOption {
  const cleaned = cleanStudentFullName(fullName);
  const norm = cleaned.toLowerCase();
  const parts = norm.split(/\s+/).filter(Boolean);
  const first = parts[parts.length - 1] || '';

  // 1. Kiểm tra tên có dấu đặc trưng chắc chắn (tránh trường hợp data cũ gán nhầm 'female' cho tên Nam như Phong, Tiến...)
  if (/\bthị\b/.test(norm)) return 'Chị';

  const femaleFirstNames = new Set([
    'hương', 'huong', 'giang', 'vân', 'van', 'thảo', 'thao', 'hà', 'ha', 'nhi', 'hạnh', 'hanh',
    'thúy', 'thuy', 'thuý', 'thủy', 'thuỷ', 'trâm', 'tram', 'trang', 'tiên', 'quỳnh', 'quynh',
    'ngân', 'ngan', 'ngọc', 'ngoc', 'mai', 'oanh', 'duyên', 'duyen', 'linh', 'châu', 'chau',
    'uyên', 'uyen', 'hoa', 'lan', 'phượng', 'phuong', 'nga', 'vy', 'my', 'như', 'nhu',
    'ly', 'loan', 'sen', 'trưng', 'trung', 'hằng', 'hang', 'diễm', 'diem',
    'chi', 'tuyết', 'tuyet', 'nhung', 'dung', 'yến', 'yen', 'huyền', 'huyen', 'trinh',
    'nguyệt', 'nguyet', 'hiền', 'điệp', 'diep', 'thương', 'thuong', 'hường', 'phương',
    'nhàn', 'thắm', 'trúc', 'quyên', 'quyen', 'lệ', 'hồng', 'bích', 'hân',
  ]);
  const maleFirstNames = new Set([
    'phong', 'tiến', 'dũng', 'quân', 'quan', 'huy', 'khoa', 'nghĩa', 'nghia', 'khương', 'khuong',
    'hưng', 'hung', 'cường', 'cuong', 'thạnh', 'thuận', 'thuan', 'trung',
    'chính', 'chinh', 'toàn', 'toan', 'thịnh', 'thinh', 'nhơn', 'nhon', 'duy', 'minh',
    'sơn', 'son', 'tùng', 'tung', 'hiển', 'khang', 'quang',
    'tuấn', 'tuan', 'hoàng', 'hoang', 'nam', 'bình', 'binh', 'lộc', 'loc', 'bách', 'bach',
    'thắng', 'thang', 'đạt', 'dat', 'phúc', 'phuc', 'kiên', 'kien', 'long', 'đức', 'duc',
    'hải', 'hai', 'lâm', 'lam', 'chiến', 'chien', 'thành', 'thái', 'thai',
    'phước', 'phuoc', 'hùng', 'vinh', 'bảo', 'bao', 'trí', 'tri',
    'quý', 'quy', 'khôi', 'khoi', 'nguyên', 'nguyen', 'nhật', 'nhat', 'phát', 'phat',
    'hào', 'hao', 'hiếu', 'hieu', 'việt', 'viet', 'triết', 'triet',
    'trường', 'truong', 'thọ', 'tho', 'thế', 'the', 'sáng', 'sang', 'chương', 'chuong',
    'công', 'cong', 'đạo', 'dao', 'khánh', 'khanh', 'tài', 'tai', 'tân', 'tan', 'vũ', 'vu',
    'luân', 'luan', 'nhân', 'nhan', 'phú', 'phu', 'thiện', 'thien', 'tín', 'tin', 'danh',
    'ân', 'huân', 'huan', 'vĩnh', 'tuân', 'kiệt', 'kiet', 'mạnh', 'manh', 'hiệp', 'hiep',
    'giảng', 'giang_m', 'dương', 'duong', 'hoàn', 'khải', 'tấn', 'tuệ', 'vượng',
  ]);

  if (maleFirstNames.has(first)) return 'Anh';
  if (femaleFirstNames.has(first)) return 'Chị';
  if (/\b(văn|đức|quốc|trọng|hữu|đình|đăng|bá|mạnh|công|quang|tấn)\b/.test(norm)) return 'Anh';

  const g = (explicitGender || '').trim().toLowerCase();
  if (g === 'male' || g === 'nam' || g === 'anh') return 'Anh';
  if (g === 'female' || g === 'nữ' || g === 'nu' || g === 'chị') return 'Chị';

  return 'Chị';
}

export interface ParsedObjectiveFeedback {
  improvements: string[];
  recommendedFocus: string[];
}

export function parseNextObjectiveFeedback(rawText?: string): ParsedObjectiveFeedback {
  if (!rawText || !rawText.trim()) {
    return { improvements: [], recommendedFocus: [] };
  }

  let text = rawText.trim();
  let improvementsPart = text;
  let focusPart = '';

  // Check if text contains "Teacher's Recommended Focus:" or similar headers
  const focusRegex = /(?:Teacher(?:'s)?\s*Recommended\s*Focus|Recommended\s*Focus|Gợi\s*ý\s*rèn\s*luyện(?:\s*từ\s*giáo\s*viên)?|Học\s*viên\s*cần\s*tập\s*trung)[:\s]*/i;
  const match = text.match(focusRegex);
  if (match && match.index !== undefined) {
    improvementsPart = text.slice(0, match.index).trim();
    focusPart = text.slice(match.index + match[0].length).trim();
  }

  const splitBulletItems = (chunk: string): string[] => {
    if (!chunk) return [];
    let cleaned = chunk.replace(/^["']|["']$/g, '').trim();
    let items = cleaned
      .split(/(?:\r?\n|•|\s+-\s+|^-\s+)/)
      .map((item) => item.replace(/^[-\s•;]+/, '').trim())
      .filter((item) => item.length > 0 && !focusRegex.test(item));

    if (items.length === 0 && cleaned.length > 0) {
      items = [cleaned.replace(/^[-\s•;]+/, '').trim()];
    }
    return items;
  };

  return {
    improvements: splitBulletItems(improvementsPart),
    recommendedFocus: splitBulletItems(focusPart),
  };
}

export function translateFeedbackSentenceToVi(sentence?: string): string {
  if (!sentence) return '';
  const s = sentence.trim();
  if (!s) return '';
  // If already predominantly Vietnamese
  if (/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(s)) {
    return s;
  }

  const sLower = s.toLowerCase();

  if (/needs?\s+to\s+develop\s+and\s+expand\s+ideas/i.test(sLower)) {
    return 'Cần tập mở rộng câu trả lời và diễn đạt ý đầy đủ, chi tiết hơn (tránh chỉ trả lời cụt lủn 1-2 từ).';
  }
  if (/vocabulary\s+is\s+still\s+relatively\s+simple/i.test(sLower) || /simple\s+and\s+basic\s+vocabulary/i.test(sLower)) {
    return 'Vốn từ vựng còn ở mức cơ bản, cần học thêm từ vựng theo chủ đề để diễn đạt phong phú hơn.';
  }
  if (/practise\s+extending\s+answers/i.test(sLower)) {
    return 'Áp dụng công thức trả lời 2 bước: Đưa ra câu trả lời trực tiếp + giải thích lý do (because...) hoặc ví dụ thực tế.';
  }
  if (/expand\s+vocabulary\s+and\s+learn\s+to\s+use\s+more\s+varied/i.test(sLower)) {
    return 'Bổ sung các cụm từ nối và từ vựng thông dụng để phản xạ câu tự nhiên hơn.';
  }
  if (/pay\s+attention\s+to\s+ending\s+sounds/i.test(sLower) || /pronounce\s+ending\s+sounds/i.test(sLower)) {
    return 'Chú ý phát âm rõ các âm cuối quan trọng (ending sounds: /-s/, /-t/, /-d/, /-ed/) để người nghe hiểu chính xác.';
  }
  if (/use\s+full\s+sentences/i.test(sLower) || /complete\s+sentences/i.test(sLower)) {
    return 'Tập thói quen nói trọn vẹn cả câu (có đầy đủ Chủ ngữ - Vị ngữ) thay vì chỉ trả lời bằng từ đơn rời rạc.';
  }
  if (/active\s+participation|positive\s+attitude/i.test(sLower)) {
    return 'Thể hiện tinh thần học tập rất tích cực, chủ động tương tác và luyện tập cùng giáo viên trên lớp.';
  }
  if (/confident\s+and\s+proactive/i.test(sLower)) {
    return 'Phong thái giao tiếp tự tin, có tiến bộ rõ rệt về độ chủ động phản xạ khi trả lời câu hỏi.';
  }
  if (/good\s+pronunciation/i.test(sLower)) {
    return 'Phát âm to rõ, ngữ điệu tự nhiên và bắt nhịp hội thoại tốt.';
  }
  if (/hesitation|long\s+pauses/i.test(sLower)) {
    return 'Còn ngập ngừng hoặc dừng lại khá lâu khi suy nghĩ; nên dành 1-2 giây định hình ý trong đầu trước khi nói.';
  }
  if (/linking\s+words|connectors/i.test(sLower)) {
    return 'Tăng cường dùng các liên từ nối ý (and, but, so, because, however) để câu nói liền mạch và mượt mà hơn.';
  }
  if (/grammar\s+accuracy|grammatical\s+errors/i.test(sLower)) {
    return 'Chú ý chuẩn hóa các thì cơ bản (hiện tại đơn, quá khứ đơn) và chia đúng động từ khi nói.';
  }
  if (/good\s+progress/i.test(sLower) || /made\s+good\s+progress/i.test(sLower)) {
    return 'Có sự tiến bộ rõ rệt trong lộ trình học tập và hoàn thành tốt các bài thực hành.';
  }

  // Fallback: simple line-by-line replacement of common terms
  let translated = s
    .replace(/\bneeds to\b/gi, 'cần')
    .replace(/\bdevelop and expand\b/gi, 'phát triển và mở rộng')
    .replace(/\bmore effectively\b/gi, 'hiệu quả hơn')
    .replace(/\bvocabulary\b/gi, 'từ vựng')
    .replace(/\bpronunciation\b/gi, 'phát âm')
    .replace(/\bfluency\b/gi, 'độ trôi chảy')
    .replace(/\bcoherence\b/gi, 'độ mạch lạc')
    .replace(/\bgrammar\b/gi, 'ngữ pháp')
    .replace(/\bpractise\b/gi, 'luyện tập')
    .replace(/\bextending answers\b/gi, 'mở rộng câu trả lời')
    .replace(/\bexplanations and examples\b/gi, 'giải thích và ví dụ');

  return translated !== s ? translated : '';
}

export function formatNextObjectiveHtml(improvementsText?: string, checkpoint?: CheckpointKey): string {
  if (!improvementsText || !improvementsText.trim()) return '';

  const parsed = parseNextObjectiveFeedback(improvementsText);
  if (parsed.improvements.length === 0 && parsed.recommendedFocus.length === 0) return '';

  const headerTitle =
    checkpoint === 'CP3'
      ? '🎯 Mục tiêu hoàn thành &amp; Định hướng tiếp theo'
      : '🎯 Mục tiêu chặng tiếp theo &amp; Định hướng rèn luyện';
  const headerSub = checkpoint === 'CP3' ? '/ Key Objectives &amp; Next Steps' : '/ Next Objective &amp; Focus';

  const hasBoth = parsed.improvements.length > 0 && parsed.recommendedFocus.length > 0;

  return `
    <div style="margin-top: 14px; padding-top: 12px; border-top: 1px dashed #cbd5e1;">
      <div style="font-weight: 700; color: #0369a1; font-size: 13px; margin-bottom: 8px;">
        ${headerTitle} <span style="font-size: 11px; color: #64748b; font-weight: normal;">${headerSub}</span>
      </div>
      ${parsed.improvements.length > 0 ? `
        ${hasBoth ? `<div style="font-size: 12px; font-weight: 700; color: #475569; margin: 4px 0 2px;">Điểm cần hoàn thiện / Areas for Improvement:</div>` : ''}
        <ul style="margin: 0 0 ${hasBoth ? '8px' : '0'}; padding-left: 18px; color: #334155; font-size: 12.5px; line-height: 1.6;">
          ${parsed.improvements.map((it) => `<li style="margin-bottom: 3px;">${it}</li>`).join('')}
        </ul>
      ` : ''}
      ${parsed.recommendedFocus.length > 0 ? `
        <div style="font-size: 12px; font-weight: 700; color: #00764B; margin: ${hasBoth ? '6px 0 2px' : '4px 0 2px'};">💡 Gợi ý rèn luyện từ Giáo viên / Teacher's Recommended Focus:</div>
        <ul style="margin: 0; padding-left: 18px; color: #334155; font-size: 12.5px; line-height: 1.6;">
          ${parsed.recommendedFocus.map((it) => `<li style="margin-bottom: 3px;">${it}</li>`).join('')}
        </ul>
      ` : ''}
    </div>
  `;
}

export function formatNextObjectivePlainText(improvementsText?: string, checkpoint?: CheckpointKey): string[] {
  if (!improvementsText || !improvementsText.trim()) return [];

  const parsed = parseNextObjectiveFeedback(improvementsText);
  if (parsed.improvements.length === 0 && parsed.recommendedFocus.length === 0) return [];

  const headerTitle =
    checkpoint === 'CP3'
      ? '🎯 Mục tiêu hoàn thành & Định hướng tiếp theo / Key Objectives & Next Steps:'
      : '🎯 Mục tiêu chặng tiếp theo / Next Objective & Focus:';

  const lines: string[] = ['', headerTitle];
  const hasBoth = parsed.improvements.length > 0 && parsed.recommendedFocus.length > 0;

  if (parsed.improvements.length > 0) {
    if (hasBoth) {
      lines.push('- Điểm cần hoàn thiện (Areas for Improvement):');
      parsed.improvements.forEach((it) => lines.push(`  • ${it}`));
    } else {
      parsed.improvements.forEach((it) => lines.push(`- ${it}`));
    }
  }

  if (parsed.recommendedFocus.length > 0) {
    lines.push('- Gợi ý rèn luyện từ Giáo viên (Teacher\'s Recommended Focus):');
    parsed.recommendedFocus.forEach((it) => lines.push(`  • ${it}`));
  }

  return lines;
}

function getProgressContextNote(student: StudentRecord): {
  viEmailNote: string;
  viZaloHighlight: string;
} {
  const isCam = isCambridgeProgram(student.program, student.level);
  const weekPct = student.totalWeek > 0 ? student.currentWeek / student.totalWeek : 0;
  const appPct = student.appTarget > 0 ? student.appCompleted / student.appTarget : 0;

  if (student.currentWeek > student.totalWeek) {
    return {
      viEmailNote: `Hiện lộ trình của mình đã bước sang tuần ${student.currentWeek}/${student.totalWeek}, Axcela team sẽ đồng hành sát cùng mình để sắp xếp hoàn tất ${student.fRemain} buổi Foundation và ${student.cRemain} buổi Coaching còn lại một cách nhẹ nhàng và hiệu quả nhất.`,
      viZaloHighlight: `Mình tranh thủ sắp xếp các buổi Coach còn lại (${student.cRemain} buổi) để sớm cán mốc hoàn thành lộ trình nhé ạ.`,
    };
  }

  if (weekPct >= 0.85) {
    return {
      viEmailNote: isCam
        ? `Mình chỉ còn một chặng ngắn nữa là về đích (Tuần ${student.currentWeek}/${student.totalWeek}). Bên cạnh việc giữ phong độ phản xạ rất tốt trên lớp, mình duy trì đều các buổi Coaching (${student.cAttended}/${student.cTotal}) để tổng kết lộ trình Cambridge thật trọn vẹn nhé.`
        : `Mình chỉ còn một chặng ngắn nữa là về đích (Tuần ${student.currentWeek}/${student.totalWeek}). Bên cạnh việc giữ phong độ phản xạ rất tốt trên lớp, mình tranh thủ tăng thêm nhịp luyện App (${student.appCompleted}/${student.appTarget} bài) để tổng kết khóa thật trọn vẹn nhé.`,
      viZaloHighlight: isCam
        ? `Chỉ còn vài tuần nữa là mình hoàn thành chặng ${student.level}, cả team cổ vũ mình hoàn tất nốt ${student.cRemain} buổi Coach còn lại thật tốt nha.`
        : `Chỉ còn vài tuần nữa là mình hoàn thành chặng ${student.level}, cả team cổ vũ mình bứt tốc nốt phần App (${student.appCompleted}/${student.appTarget} bài) và ${student.cRemain} buổi Coach còn lại nha.`,
    };
  }

  if (!isCam && student.appTarget > 0 && appPct >= weekPct + 0.15) {
    return {
      viEmailNote: `Axcela team rất ấn tượng với tinh thần tự học của mình — tiến độ bài tập App hiện đã đạt ${student.appCompleted}/${student.appTarget} bài ngay từ tuần ${student.currentWeek}/${student.totalWeek}, tạo nền tảng rất vững cho các buổi phản xạ 1-1 sắp tới.`,
      viZaloHighlight: `Tiến độ App của mình (${student.appCompleted}/${student.appTarget} bài ở tuần ${student.currentWeek}) đang vượt kế hoạch luôn ạ, rất đáng khen ngợi!`,
    };
  }

  return {
    viEmailNote: isCam
      ? `Ở giai đoạn Tuần ${student.currentWeek}/${student.totalWeek}, mình đang giữ nhịp chuyên cần ổn định (${student.fAttended}/${student.fTotal} buổi Foundation và ${student.cAttended}/${student.cTotal} buổi 1-1) để tiếp tục duy trì đà tiến bộ và nâng cao phản xạ tiếng Anh mỗi ngày.`
      : `Ở giai đoạn Tuần ${student.currentWeek}/${student.totalWeek}, mình đang giữ nhịp chuyên cần khá ổn định (${student.fAttended}/${student.fTotal} buổi Foundation và ${student.cAttended}/${student.cTotal} buổi 1-1). Mình tiếp tục duy trì thêm bài tập App đều đặn mỗi tuần (${student.appCompleted}/${student.appTarget} bài) để phản xạ ngày càng tự nhiên hơn nhé.`,
    viZaloHighlight: isCam
      ? `Mình giữ nhịp học đều đặn cùng giáo viên trong các buổi Foundation & Coaching 1-1 sắp tới là phản xạ lên rất nhanh ạ.`
      : `Mình giữ nhịp học đều đặn cùng giáo viên và tranh thủ làm thêm vài bài App mỗi tuần (${student.appCompleted}/${student.appTarget} bài) là phản xạ lên rất nhanh ạ.`,
  };
}

export function formatTeacherName(teacherRaw?: string): string {
  const clean = (teacherRaw || '').trim();
  if (!clean || clean.toLowerCase() === 'teacher') return 'Teacher đồng hành';
  if (/^(Teacher|Mr\.|Ms\.|Mrs\.|Thầy|Cô)\s+/i.test(clean)) {
    return clean;
  }
  return `Teacher ${clean}`;
}

export interface FeedbackItem {
  category: string;
  icon: string;
  text: string;
}

export function parseTeacherFeedbackToItems(rawText?: string): FeedbackItem[] {
  if (!rawText) return [];

  // 1. Chuẩn hóa text
  const text = rawText.replace(/\r\n/g, '\n').trim();

  // Pattern nhận diện các mục đánh giá từ Form/Rubrics của Teacher (dùng horizontal whitespace để không nuốt dòng trống tiếp theo)
  const headerRegex = /(?:^|\n)[^\S\r\n]*(?:#{1,4}\s*)?(Strengths?|Areas for Improvement|Improvements?|Weaknesses?|Teacher.*?Focus|Recommended Focus|Focus Areas?|Next Steps?|Grammar(?:\s*&\s*Accuracy)?|Pronunciation|Vocabulary(?:\s*Range)?|Fluency(?:\s*&\s*Coherence)?|Writing(?:\s*Skill)?|Overall(?:\s*Speaking)?)[^\S\r\n]*:[^\S\r\n]*/gi;

  const matches = [...text.matchAll(headerRegex)];

  if (matches.length > 0) {
    const items: FeedbackItem[] = [];

    for (let i = 0; i < matches.length; i++) {
      const match = matches[i];
      const rawHeader = match[1].trim();
      const startIndex = match.index! + match[0].length;
      const endIndex = i + 1 < matches.length ? matches[i + 1].index! : text.length;

      const body = text.substring(startIndex, endIndex).trim();
      // Bỏ qua các mục rỗng hoặc chỉ chứa markdown rác không có nội dung thực
      if (!body || body.length < 5 || /^#{1,4}\s*/.test(body)) {
        continue;
      }

      const cleanBody = body.replace(/^[•\-*]\s*/, '').trim();

      if (/^Strengths?/i.test(rawHeader)) {
        items.push({ category: 'Điểm sáng nổi bật (Strengths)', icon: '🌟', text: cleanBody });
      } else if (/^(?:Areas for Improvement|Improvements?|Weaknesses?)/i.test(rawHeader)) {
        items.push({ category: 'Trọng tâm cải thiện (Areas for Improvement)', icon: '🎯', text: cleanBody });
      } else if (/^(?:Teacher's Recommended Focus|Recommended Focus|Focus Areas?|Next Steps?)/i.test(rawHeader)) {
        items.push({ category: 'Đề xuất hành động tiếp theo (Recommended Focus)', icon: '💡', text: cleanBody });
      } else if (/^Grammar/i.test(rawHeader)) {
        items.push({ category: 'Ngữ pháp & Dùng từ (Grammar & Accuracy)', icon: '🎯', text: cleanBody });
      } else if (/^Pronunciation/i.test(rawHeader)) {
        items.push({ category: 'Phát âm & Âm cuối (Pronunciation)', icon: '🗣️', text: cleanBody });
      } else if (/^Vocabulary/i.test(rawHeader)) {
        items.push({ category: 'Vốn từ vựng (Vocabulary Range)', icon: '📚', text: cleanBody });
      } else if (/^Fluency/i.test(rawHeader)) {
        items.push({ category: 'Độ trôi chảy & Mạch lạc (Fluency & Coherence)', icon: '⚡', text: cleanBody });
      } else if (/^Writing/i.test(rawHeader)) {
        items.push({ category: 'Kỹ năng Viết (Writing)', icon: '📌', text: cleanBody });
      } else if (/^Overall/i.test(rawHeader)) {
        items.push({ category: 'Đánh giá tổng quan (Overall Speaking)', icon: '🌟', text: cleanBody });
      } else {
        items.push({ category: `Ghi nhận chuyên môn (${rawHeader})`, icon: '💬', text: cleanBody });
      }
    }

    if (items.length > 0) return items;
  }

  // Fallback: nếu không match regex header, chia theo đoạn văn bản thường và lọc bỏ dòng header rỗng
  const paras = text
    .split(/\n{2,}/)
    .map((p) => p.replace(/^#{1,4}\s*/, '').replace(/^Speaking:\s*/i, '').trim())
    .filter((p) => p.length > 10 && !/^(?:Strengths|Areas for Improvement|Recommended Focus|Weaknesses):?$/i.test(p));

  const items: FeedbackItem[] = [];
  for (const p of paras) {
    if (/Writing\s*skill|test for Writing|Writing:/i.test(p)) {
      items.push({ category: 'Kỹ năng Viết (Writing)', icon: '📌', text: p.replace(/^Writing:\s*/i, '') });
    } else if (/^Overall|performing at|basic ideas/i.test(p)) {
      items.push({ category: 'Đánh giá tổng quan (Overall Speaking)', icon: '🌟', text: p.replace(/^Overall:\s*/i, '') });
    } else if (/grammar/i.test(p)) {
      items.push({ category: 'Ngữ pháp & Dùng từ (Grammar & Accuracy)', icon: '🎯', text: p.replace(/^Grammar:\s*/i, '') });
    } else if (/pronunciation|pronounce/i.test(p)) {
      items.push({ category: 'Phát âm & Âm cuối (Pronunciation)', icon: '🗣️', text: p.replace(/^Pronunciation:\s*/i, '') });
    } else {
      items.push({ category: 'Ghi nhận chuyên môn (Academic Feedback)', icon: '💬', text: p });
    }
  }

  return items;
}

export function formatTeacherFeedbackLeanText(rawText?: string): string {
  const items = parseTeacherFeedbackToItems(rawText);
  if (items.length === 0) return rawText?.trim() || '';

  return items
    .map((it) => `• ${it.icon} ${it.category}:\n  ${it.text}`)
    .join('\n\n');
}

export function sanitizeOutreach(
  outreach: CustomizedOutreach,
  student: StudentRecord,
  checkpoint: CheckpointKey,
  honorific?: HonorificOption,
  reportOverride?: Partial<ReportRecord>
): CustomizedOutreach {
  const cleanFullName = cleanStudentFullName(student.fullName);
  const autoHonorific = inferHonorific(cleanFullName, student.gender);
  // Auto-correct to 'Anh' if outreach.honorific was 'Chị' due to class suffix like 'RS'
  const resolvedHonorific =
    honorific ||
    (outreach.honorific && outreach.honorific !== autoHonorific && autoHonorific === 'Anh'
      ? 'Anh'
      : outreach.honorific || autoHonorific);
  const shortName = getShortName(cleanFullName);
  const address = `${resolvedHonorific} ${shortName}`;

  // 1. Tiêu đề email: Gửi [Anh/Chị] [Họ và tên đầy đủ] (không lặp lại tên 2 lần, không kèm hậu tố lớp)
  let subject =
    outreach.emailSubject ||
    `[Axcela Team] Báo cáo Learning Journey ${checkpoint} gửi ${resolvedHonorific} ${cleanFullName}`;

  // Loại bỏ các hậu tố lớp dính vào subject cũ (như " RS", " Cam", " (RS)")
  subject = subject.replace(/\s*[\(\[-–—/]?\s*(?:RS|Cam|CAM|App|PBL|AX|1-1|1:1)\s*[\)\]]?\b/gi, '').trim();
  // Loại bỏ các mẫu lặp tên cũ như "gửi Anh Tùng (Phan Sơn Tùng)" hoặc dính tên lớp "gửi Chị RS"
  subject = subject.replace(/gửi\s+(?:Anh|Chị)\s+[A-Za-zÀ-ỹ]+\s*\((?:Anh|Chị\s+)?([^)]+)\)/i, `gửi ${resolvedHonorific} $1`);
  subject = subject.replace(/gửi\s+(?:Anh|Chị)\s+(?:RS|Cam|App)\b/i, `gửi ${resolvedHonorific} ${cleanFullName}`);
  if (subject.includes('gửi ')) {
    subject = subject.replace(/gửi\s+(?:Anh|Chị)\s+.*$/i, `gửi ${resolvedHonorific} ${cleanFullName}`);
  }

  // 2. Lời chào & đoạn mở đầu
  let intro = outreach.emailGreetingIntro || '';
  // Thay thế dọn dẹp các xưng hô lỗi cũ như "Chị RS", "Anh RS"
  const staleAddressPattern = /\b(?:Anh|Chị)\s+(?:RS|Cam|CAM|App|PBL)\b/gi;
  intro = intro.replace(staleAddressPattern, address);
  // Nếu lời chào cũ bắt đầu với "Thân chào ...," cập nhật lại address chuẩn
  intro = intro.replace(/^Thân chào\s+(?:Anh|Chị)\s+[^,\n]+,/i, `Thân chào ${address},`);

  // Bỏ hẳn "củng cố nền tảng Cambridge"
  intro = intro.replace(/để\s+củng\s+cố\s+nền\s+tảng\s+Cambridge(?:\s+vững\s+chắc)?/gi, 'để tiếp tục duy trì đà tiến bộ và nâng cao phản xạ tiếng Anh mỗi ngày');
  intro = intro.replace(/củng\s+cố\s+nền\s+tảng\s+Cambridge/gi, 'tiếp tục duy trì đà tiến bộ và nâng cao phản xạ tiếng Anh mỗi ngày');
  intro = intro.replace(/Cambridge track/gi, 'lộ trình');

  // Thêm "Teacher" cho giáo viên nếu ghi trống không tên
  intro = intro.replace(
    /Ghi nhận từ\s+(?!(?:Teacher|Mr\.|Ms\.|Mrs\.|Thầy|Cô)\b)([A-ZÀ-Ỹ][a-zà-ỹ]+(?:\s+[A-ZÀ-Ỹ][a-zà-ỹ]+)+)/g,
    'Ghi nhận từ Teacher $1'
  );

  // Nếu intro chứa đoạn nhận xét thô chưa tách thành bullet items, tự động format lean
  const teacherRaw = reportOverride?.teacher || student.checkpoints[checkpoint]?.teacher;
  const formattedTeacher = formatTeacherName(teacherRaw);
  if (!intro.includes('• ') && (intro.includes('Because the student') || intro.includes('Speaking:') || intro.includes('Overall,'))) {
    const rawStrengths = reportOverride?.strengths || student.checkpoints[checkpoint]?.strengths || '';
    if (rawStrengths) {
      const leanFeedback = formatTeacherFeedbackLeanText(rawStrengths);
      const cpLabel = checkpoint === 'CP2' ? 'Progress Assessment (Giữa khóa · CP2)' : `Checkpoint ${checkpoint}`;
      const { viEmailNote } = getProgressContextNote(student);
      intro =
        `Thân chào ${address},\n\n` +
        `Axcela team xin phép gửi đến ${address} báo cáo cập nhật tiến độ học tập chặng ${cpLabel} (${student.level}). ` +
        `${viEmailNote}\n\n` +
        `Ghi nhận từ ${formattedTeacher}:\n\n${leanFeedback}`;
    }
  }

  // 3. Lời kết: Đổi "nút bên dưới" -> "nút bên trên", thêm cảm ơn & chúc mừng tạo động lực
  let closing = outreach.emailClosingNote || '';
  closing = closing.replace(staleAddressPattern, address);
  closing = closing.replace(/CC thầy\/cô/gi, 'CC giáo viên');
  closing = closing.replace(/thầy\/cô/gi, 'giáo viên');
  closing = closing.replace(/thầy cô/gi, 'giáo viên');
  closing = closing.replace(/bấm vào nút bên dưới/gi, 'bấm vào nút bên trên');
  closing = closing.replace(/nút bên dưới/gi, 'nút bên trên');
  // Tuyệt đối không dùng từ portal
  closing = closing.replace(/\bportal\b/gi, 'báo cáo trực tuyến');

  if (!closing.includes('chúc mừng') && !closing.includes('cảm ơn')) {
    closing =
      `${address} bấm vào nút bên trên để mở Báo cáo Axcela Learning Journey và xem chi tiết biểu đồ tiến độ của mình nhé. ` +
      `Trong email này tụi em cũng đã CC giáo viên đồng hành (${formattedTeacher}) để tiện phối hợp hỗ trợ ${address} nếu cần điều chỉnh lịch học hay bổ sung tài liệu.\n\n` +
      `Axcela team chúc mừng ${address} đã hoàn thành tốt chặng đánh giá này và cảm ơn ${address} đã luôn nỗ lực, đồng hành cùng Axcela. Chúc ${address} luôn giữ vững năng lượng để tiếp tục bứt phá hơn nữa ở chặng đường sắp tới nhé!\n\n` +
      `Thân mến / Warm regards,\nAxcela team`;
  }

  // 4. Tin nhắn Zalo
  let zalo = outreach.zaloMessage || '';
  zalo = zalo.replace(staleAddressPattern, address);
  zalo = zalo.replace(/thầy\/cô/gi, 'giáo viên');
  zalo = zalo.replace(/thầy cô/gi, 'giáo viên');
  zalo = zalo.replace(/củng cố nền tảng Cambridge/gi, 'nâng cao phản xạ tiếng Anh');
  zalo = zalo.replace(/\bportal\b/gi, 'báo cáo');

  return {
    ...outreach,
    honorific: resolvedHonorific,
    emailSubject: subject,
    emailGreetingIntro: intro,
    emailClosingNote: closing,
    zaloMessage: zalo,
  };
}

export function extractZaloFeedbackHighlight(rawText?: string): string {
  if (!rawText) return 'Tiến bộ rõ rệt và tinh thần học tập tích cực.';
  const items = parseTeacherFeedbackToItems(rawText);
  const highlightItem =
    items.find(
      (it) =>
        it.category.includes('Overall') ||
        it.category.includes('Strengths') ||
        it.category.includes('Điểm sáng')
    ) ||
    items.find((it) => !it.category.includes('Viết (Writing)')) ||
    items[0];

  if (!highlightItem) {
    return 'Tiến bộ rõ rệt và tinh thần học tập tích cực.';
  }

  const clean = highlightItem.text
    .replace(/^#{1,4}\s*.*$/gm, '')
    .replace(/^\d+[\.)]\s+/gm, '')
    .replace(/^[•\-*+]\s+/gm, '')
    .replace(/^Overall,\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const firstSentence = clean.split(/(?<=[.!?])\s+/)[0] || clean;
  const capitalized = firstSentence.charAt(0).toUpperCase() + firstSentence.slice(1);
  if (capitalized.length > 140) {
    return `${capitalized.slice(0, 135).trim()}...`;
  }
  return capitalized || 'Tiến bộ rõ rệt và tinh thần học tập tích cực.';
}

export function getDefaultOutreach(
  student: StudentRecord,
  checkpoint: CheckpointKey,
  reportUrl: string,
  honorific?: HonorificOption,
  includeLink = true,
  reportOverride?: Partial<ReportRecord>
): CustomizedOutreach {
  const cleanFullName = cleanStudentFullName(student.fullName);
  const resolvedHonorific = honorific || inferHonorific(cleanFullName, student.gender);
  const cpData = student.checkpoints[checkpoint];
  const shortName = getShortName(cleanFullName);
  const address = `${resolvedHonorific} ${shortName}`;
  const cpLabel =
    checkpoint === 'CP2'
      ? 'Progress Assessment (Giữa khóa · CP2)'
      : checkpoint === 'CP3'
      ? 'Final Checkpoint (CP3)'
      : 'Checkpoint 1 (CP1)';

  const rawStrengths = reportOverride?.strengths || cpData?.strengths || 'Tiến bộ rõ rệt và tinh thần học tập tích cực.';
  const teacherRaw = reportOverride?.teacher || cpData?.teacher;
  const formattedTeacher = formatTeacherName(teacherRaw);
  const leanFeedback = formatTeacherFeedbackLeanText(rawStrengths);
  const zaloHighlight = extractZaloFeedbackHighlight(rawStrengths);
  const { viEmailNote, viZaloHighlight } = getProgressContextNote(student);

  // Tiêu đề email: Gửi [Anh/Chị] [Họ và tên đầy đủ] - Tên thật đã được làm sạch, không lặp lại tên
  const emailSubject = `[Axcela] Chúc mừng ${resolvedHonorific} ${cleanFullName} hoàn thành chặng ${checkpoint} 🎉`;

  const emailGreetingIntro =
    `Chào ${address} 👋\n\n` +
    `Chúc mừng ${address} đã hoàn thành chặng ${cpLabel} (${student.level} · Tuần ${student.currentWeek}/${student.totalWeek})! ` +
    `${viEmailNote}\n\n` +
    `🌟 Điểm sáng nổi bật: ${zaloHighlight}`;

  const emailClosingNote =
    `Mời ${address} mở Báo cáo trực tuyến bên trên để xem biểu đồ 5 kỹ năng, nhận xét chi tiết và lộ trình cho chặng tới nhé. Tụi em đã CC Giáo viên & Coach đồng hành để theo sát và hỗ trợ tốt nhất cho ${address}.\n\n` +
    `Thân mến / Warm regards,\nAxcela team`;

  let zaloMessage =
    `Dạ chào ${address}, Axcela team chúc mừng ${address} vừa hoàn thành tốt chặng đánh giá ${checkpoint} (Tuần ${student.currentWeek}/${student.totalWeek}) nha! 🎉\n\n` +
    `Báo cáo chi tiết và nhận xét đã được gửi vào email (${student.email || 'cá nhân'}) của mình rồi ạ.\n\n` +
    `🌟 Điểm sáng nổi bật: ${zaloHighlight}\n` +
    `${viZaloHighlight ? `💪 ${viZaloHighlight}\n\n` : '\n'}` +
    `👉 ${address} dành 1 phút bấm xem biểu đồ 5 kỹ năng và tiến độ học tập trực tuyến tại đây nhé:`;

  if (includeLink && reportUrl) {
    zaloMessage += `\n${reportUrl}`;
  }

  zaloMessage +=
    `\n\nAxcela team cảm ơn sự nỗ lực của ${address} và chúc mình luôn tràn đầy năng lượng để tiếp tục bứt phá ở chặng đường sắp tới nhé!`;

  return {
    honorific: resolvedHonorific,
    emailSubject,
    emailGreetingIntro,
    emailClosingNote,
    zaloMessage,
    isAiCustomized: false,
    updatedAt: '',
  };
}

export function buildZaloMessage(
  student: StudentRecord,
  checkpoint: CheckpointKey,
  reportUrl: string,
  includeLink: boolean,
  honorific?: HonorificOption,
  customized?: CustomizedOutreach
): string {
  const resolvedHonorific = honorific || inferHonorific(student.fullName, student.gender);
  if (customized?.zaloMessage) {
    const baseMsg = customized.zaloMessage.trim();
    if (includeLink && reportUrl && !baseMsg.includes(reportUrl)) {
      return `${baseMsg}\nBáo cáo Axcela Learning Journey: ${reportUrl}`;
    }
    if (!includeLink && reportUrl && baseMsg.includes(reportUrl)) {
      return baseMsg
        .split('\n')
        .filter((line) => !line.includes(reportUrl))
        .join('\n')
        .trim();
    }
    return baseMsg;
  }
  return getDefaultOutreach(student, checkpoint, reportUrl, resolvedHonorific, includeLink).zaloMessage;
}

const EMAIL_LOGO_HTML = `<img src="/axcela-logo.svg" alt="Axcela Vietnam - Confidence for Life" width="110" height="50" style="display:block;height:38px;width:auto;border:0;" />`;

const EMAIL_SIGNATURE_HTML = `
  <div style="margin-top: 18px; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #475569; line-height: 1.5;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
      <tr>
        <td style="vertical-align: middle; width: 120px; padding-right: 12px;">${EMAIL_LOGO_HTML}</td>
        <td style="vertical-align: middle; border-left: 2px solid #e2e8f0; padding-left: 12px;">
          <div style="font-weight: 700; color: #182D4D; font-size: 13px; margin-bottom: 2px;">Academic Team · Axcela Vietnam</div>
          <div style="color: #64748b; font-size: 11px;">
            Hotline: <a href="tel:0902417955" style="color: #0284c7; text-decoration: none; font-weight: 600;">0902 417 955</a> ·
            <a href="mailto:academicteam@axcelavietnam.com" style="color: #0284c7; text-decoration: none;">academicteam@axcelavietnam.com</a> ·
            <a href="https://www.axcelavietnam.com" target="_blank" style="color: #0284c7; text-decoration: none;">axcelavietnam.com</a>
          </div>
          <div style="color: #94a3b8; font-size: 11px; margin-top: 2px;">14F HM Town, 412 Nguyen Thi Minh Khai, District 3, HCMC</div>
        </td>
      </tr>
    </table>
  </div>`;

export type ReportLanguage = 'bilingual' | 'vi' | 'en';

function getEnglishSalutation(honorific: HonorificOption, shortName: string): string {
  if (honorific === 'Anh') return `Mr. ${shortName}`;
  if (honorific === 'Chị') return `Ms. ${shortName}`;
  return shortName;
}

function extractConciseEmailHighlight(rawText?: string, maxLen = 210): string {
  if (!rawText || !rawText.trim()) return '';
  const items = parseTeacherFeedbackToItems(rawText);
  const preferred =
    items.find(
      (it) =>
        it.category.includes('Strengths') ||
        it.category.includes('Điểm sáng') ||
        it.category.includes('Overall')
    ) ||
    items.find((it) => !it.category.includes('Viết (Writing)')) ||
    items[0];

  let cleaned = (preferred?.text || rawText)
    .replace(/^#{1,4}\s*.*$/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/^[•\-*+]\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/^(?:Overall|Speaking|Strengths?|Good points?)\s*[:,\-–]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  // Keep 1-2 crisp sentences within maxLen
  const sentences = cleaned.split(/(?<=[.!?])\s+/).filter(Boolean);
  let result = sentences[0] || cleaned;
  if (sentences.length > 1 && result.length < 110 && result.length + sentences[1].length + 1 <= maxLen) {
    result = `${result} ${sentences[1]}`;
  }
  if (result.length > maxLen) {
    result = `${result.slice(0, maxLen - 3).replace(/\s+\S*$/, '').trim()}...`;
  }
  return result.charAt(0).toUpperCase() + result.slice(1);
}

function buildKpiStripHtml(student: StudentRecord, isCam: boolean, isEnOnly: boolean): string {
  const fPct = student.fTotal > 0 ? Math.min(100, Math.round((student.fAttended / student.fTotal) * 100)) : 0;
  const cPct = student.cTotal > 0 ? Math.min(100, Math.round((student.cAttended / student.cTotal) * 100)) : 0;
  const hasApp = !isCam && student.appTarget > 0;
  const aPct = hasApp ? Math.min(100, Math.round((student.appCompleted / student.appTarget) * 100)) : 0;
  const colWidth = hasApp ? '33.33%' : '50%';

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 14px 0;">
      <tr>
        <td width="${colWidth}" style="padding-right: 6px; vertical-align: top;">
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; text-align: center;">
            <div style="font-size: 11px; color: #64748b; font-weight: 600;">👩‍🏫 ${isEnOnly ? 'Foundation' : 'Lớp GV (Foundation)'}</div>
            <div style="font-size: 18px; font-weight: 800; color: #182D4D; margin: 3px 0 1px;">${student.fAttended}/${student.fTotal}</div>
            <div style="font-size: 11px; font-weight: 700; color: #0284c7;">${fPct}% ${isEnOnly ? 'completed' : 'hoàn thành'}</div>
          </div>
        </td>
        <td width="${colWidth}" style="padding: ${hasApp ? '0 3px' : '0 0 0 6px'}; vertical-align: top;">
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; text-align: center;">
            <div style="font-size: 11px; color: #64748b; font-weight: 600;">🎯 ${isEnOnly ? 'Coaching 1-1' : 'Phản xạ 1-1'}</div>
            <div style="font-size: 18px; font-weight: 800; color: #182D4D; margin: 3px 0 1px;">${student.cAttended}/${student.cTotal}</div>
            <div style="font-size: 11px; font-weight: 700; color: #00764B;">${cPct}% ${isEnOnly ? 'completed' : 'hoàn thành'}</div>
          </div>
        </td>
        ${hasApp ? `
        <td width="${colWidth}" style="padding-left: 6px; vertical-align: top;">
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; text-align: center;">
            <div style="font-size: 11px; color: #64748b; font-weight: 600;">📱 Rosetta Stone App</div>
            <div style="font-size: 18px; font-weight: 800; color: #182D4D; margin: 3px 0 1px;">${student.appCompleted}/${student.appTarget}</div>
            <div style="font-size: 11px; font-weight: 700; color: ${aPct >= 50 ? '#00764B' : '#d97706'};">${aPct}% ${isEnOnly ? 'lessons' : 'bài tập'}</div>
          </div>
        </td>` : ''}
      </tr>
    </table>`;
}

export function buildEmailHtmlPreview(
  student: StudentRecord,
  report: ReportRecord,
  reportUrl: string,
  customized?: CustomizedOutreach,
  honorific?: HonorificOption,
  lang: ReportLanguage = 'bilingual'
): { subject: string; htmlBody: string } {
  const cleanFullName = cleanStudentFullName(student.fullName);
  const resolvedHonorific =
    honorific || report.honorific || inferHonorific(cleanFullName, report.gender || student.gender);
  const shortName = getShortName(cleanFullName);
  const address = `${resolvedHonorific} ${shortName}`;
  const isCam = isCambridgeProgram(student.program, student.level);
  const cpData = student.checkpoints[report.checkpoint];
  const cpLabelEn =
    report.checkpoint === 'CP1'
      ? 'Checkpoint 1'
      : report.checkpoint === 'CP2'
        ? 'Checkpoint 2 (Mid-term)'
        : 'Checkpoint 3 (Final)';
  const cpLabelVi =
    report.checkpoint === 'CP1'
      ? 'Chặng 1 (CP1)'
      : report.checkpoint === 'CP2'
        ? 'Giữa khóa (CP2)'
        : 'Chặng 3 (CP3)';

  const salutation = getEnglishSalutation(resolvedHonorific, shortName);
  const teacherName = formatTeacherName(report.teacher || cpData?.teacher);
  const urlJoiner = reportUrl.includes('?') ? '&' : '?';
  const viPortalUrl = `${reportUrl}${urlJoiner}src=email`;
  const enPortalUrl = `${reportUrl}${urlJoiner}src=email&lang=en`;
  const viSurveyUrl = `${reportUrl}${urlJoiner}openSurvey=true&src=email`;
  const enSurveyUrl = `${reportUrl}${urlJoiner}openSurvey=true&src=email&lang=en`;

  const coursePct =
    student.fTotal > 0
      ? Math.min(100, Math.round((student.fAttended / student.fTotal) * 100))
      : Math.min(100, Math.round(((student.currentWeek || 0) / Math.max(1, student.totalWeek || 24)) * 100));

  const rawStrengths = cpData?.strengths || '';
  const conciseHighlight = extractConciseEmailHighlight(rawStrengths, 210);
  const avgScore = cpData ? getCheckpointAverage(cpData) : 0;

  // Compact hero header shared across all 3 modes
  const heroHeaderHtml = (isEnOnly: boolean) => `
    <div style="background: #ffffff; border-bottom: 1px solid #e2e8f0; padding: 12px 22px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td style="vertical-align: middle;">${EMAIL_LOGO_HTML}</td>
          <td style="text-align: right; vertical-align: middle;">
            <span style="display: inline-block; background: #ecfdf5; color: #00764B; border: 1px solid #a7f3d0; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; letter-spacing: 0.03em;">
              ${report.checkpoint} · ${student.level}
            </span>
          </td>
        </tr>
      </table>
    </div>
    <div style="background: linear-gradient(135deg, #182D4D 0%, #1e3a5f 100%); color: #ffffff; padding: 18px 22px;">
      <div style="font-size: 11px; letter-spacing: 0.07em; text-transform: uppercase; color: #5eead4; font-weight: 700;">
        ✨ ${isEnOnly ? `Learning Journey Milestone · Week ${student.currentWeek}/${student.totalWeek}` : `Hành Trình Học Tập Axcela · Tuần ${student.currentWeek}/${student.totalWeek}`}
      </div>
      <h2 style="margin: 5px 0 4px; font-size: 20px; font-weight: 800; color: #ffffff;">${cleanFullName} <span style="font-size: 13px; font-weight: 500; color: #94a3b8;">(${student.studentId})</span></h2>
      <div style="margin-top: 10px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="font-size: 11px; color: #cbd5e1; padding-bottom: 4px;">${isEnOnly ? `${cpLabelEn} · Course Progress` : `${cpLabelVi} · Tiến độ chặng học`}</td>
            <td style="text-align: right; font-size: 11px; font-weight: 700; color: #34d399; padding-bottom: 4px;">${coursePct}%</td>
          </tr>
          <tr>
            <td colspan="2">
              <div style="background: rgba(255,255,255,0.16); border-radius: 999px; height: 6px; overflow: hidden;">
                <div style="background: #10b981; width: ${Math.max(6, coursePct)}%; height: 6px; border-radius: 999px;"></div>
              </div>
            </td>
          </tr>
        </table>
      </div>
    </div>`;

  // Concise Highlight Teaser Card (Hook to click CTA)
  const highlightCardHtml = (isEnOnly: boolean) => {
    const scoreBadge =
      avgScore > 0
        ? `<span style="float: right; background: #e0f2fe; color: #0369a1; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px;">Speaking ${avgScore.toFixed(1)}/5.0</span>`
        : '';
    return `
      <div style="background: #f0f9ff; border: 1px solid #bae6fd; border-left: 4px solid #0284c7; border-radius: 10px; padding: 12px 14px; margin: 12px 0 16px;">
        <div style="font-weight: 700; color: #0369a1; font-size: 12px; margin-bottom: 5px;">
          ${scoreBadge}
          🌟 ${isEnOnly ? 'Key Highlight' : lang === 'bilingual' ? 'Điểm sáng nổi bật / Key Highlight' : 'Điểm sáng nổi bật'}
        </div>
        <div style="color: #1e293b; font-size: 13px; line-height: 1.55;">
          ${conciseHighlight || (isEnOnly ? 'Consistent learning attitude and encouraging progress across recent speaking sessions.' : 'Tinh thần học tập tích cực và có sự tiến bộ rõ rệt qua các buổi thực hành gần đây.')}
        </div>
        <div style="margin-top: 6px; font-size: 12px; color: #0369a1; font-weight: 600;">
          → ${isEnOnly ? 'Open the report below for your 5-skill chart, full feedback & next-step plan.' : 'Bấm nút bên dưới để xem biểu đồ 5 kỹ năng, nhận xét chi tiết & lộ trình tăng tốc nhé!'}
        </div>
      </div>`;
  };

  // Compact 1-row Survey Nudge (clean, engaging, never heavy)
  const compactSurveyHtml = (isEnOnly: boolean) => {
    const surveyMins = report.checkpoint === 'CP3' ? (isEnOnly ? '2 mins' : '2 phút') : (isEnOnly ? '1 min' : '1 phút');
    const surveyUrl = isEnOnly ? enSurveyUrl : viSurveyUrl;
    const surveyText = isEnOnly
      ? `Have ${surveyMins}? Rate your Teacher & Coach experience so we can support you even better.`
      : `Dành ${surveyMins} chia sẻ cảm nhận về Giáo viên & Coach để Axcela đồng hành tốt nhất cùng ${address} nhé!`;
    const surveyCta = isEnOnly ? '⭐ Quick Survey' : '⭐ Đánh giá nhanh';

    return `
      <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 10px 14px; margin: 14px 0;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="font-size: 12px; color: #166534; line-height: 1.45; vertical-align: middle; padding-right: 10px;">
              <strong>💬 ${isEnOnly ? 'Quick Feedback:' : 'Góp ý nhanh:'}</strong> ${surveyText}
            </td>
            <td style="text-align: right; vertical-align: middle; white-space: nowrap;">
              <a href="${surveyUrl}" target="_blank" style="display: inline-block; background: #00764B; color: #ffffff; text-decoration: none; padding: 7px 12px; border-radius: 7px; font-weight: 700; font-size: 12px;">${surveyCta}</a>
            </td>
          </tr>
        </table>
      </div>`;
  };

  // ENGLISH-ONLY MODE
  if (lang === 'en') {
    const enSubject = `[Axcela] Congrats ${salutation}! Your ${cpLabelEn} Report is ready 🎉`;
    const htmlBody = `<div style="font-family: 'DM Sans', Arial, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 14px; overflow: hidden; background: #ffffff;">
      ${heroHeaderHtml(true)}
      <div style="padding: 20px 22px; color: #1e293b; line-height: 1.6; font-size: 14px;">
        <p style="margin: 0 0 10px;">Hi <strong>${salutation}</strong> 👋</p>
        <p style="margin: 0 0 12px;">Congratulations on reaching <strong>${cpLabelEn}</strong> in your <strong>${student.level}</strong> journey! Here is a quick snapshot of your progress:</p>
        ${buildKpiStripHtml(student, isCam, true)}
        ${highlightCardHtml(true)}
        <div style="text-align: center; margin: 18px 0 14px;">
          <a href="${enPortalUrl}" target="_blank" style="background: #0284c7; color: #ffffff; text-decoration: none; padding: 12px 26px; border-radius: 9px; font-weight: 700; display: inline-block; font-size: 14px; box-shadow: 0 3px 10px rgba(2, 132, 199, 0.28);">🚀 Open Your Learning Journey Report</a>
          <div style="margin-top: 6px; font-size: 11px; color: #64748b;">Private report for ${cleanFullName} · ID ${student.studentId}</div>
        </div>
        ${compactSurveyHtml(true)}
        <p style="margin: 12px 0 0; font-size: 13px; color: #475569;">We've CC'd <strong>your Teacher &amp; Coach</strong> so we can stay aligned and support your next milestone. Keep up the great momentum! 💪</p>
        ${EMAIL_SIGNATURE_HTML}
      </div>
    </div>`;

    return { subject: enSubject, htmlBody };
  }

  // VIETNAMESE & BILINGUAL MODES (Clean, punchy, ZERO duplication!)
  const rawEffective =
    customized ||
    getDefaultOutreach(student, report.checkpoint, reportUrl, resolvedHonorific, true, report);
  const effective = sanitizeOutreach(rawEffective, student, report.checkpoint, resolvedHonorific, report);

  const bilingualEnNoteHtml =
    lang === 'bilingual'
      ? `
      <div style="margin: 14px 0 4px; padding: 11px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 3px solid #182D4D; border-radius: 9px; font-size: 12px; color: #334155; line-height: 1.55;">
        <div style="font-weight: 700; color: #182D4D; margin-bottom: 3px;">🇬🇧 English Summary · For Learner &amp; CC'd Teacher / Coach</div>
        Hi <strong>${salutation}</strong> — congrats on completing <strong>${cpLabelEn}</strong> (Week ${student.currentWeek}/${student.totalWeek})! Click the button above (or <a href="${enPortalUrl}" target="_blank" style="color: #0284c7; font-weight: 700; text-decoration: none;">view directly in English →</a>) for your 5-skill chart, full feedback, and next-step plan. Your <strong>Teacher &amp; Coach</strong> are CC'd for continuity in upcoming sessions.
      </div>`
      : `
      <div style="margin: 12px 0 4px; padding: 9px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-left: 3px solid #64748b; border-radius: 8px; font-size: 11.5px; color: #475569; line-height: 1.5;">
        <strong style="color: #182D4D;">📌 Note to Teacher &amp; Coach (CC):</strong> Shared for your awareness and continuity in upcoming sessions. Thank you!
      </div>`;

  const htmlBody = `<div style="font-family: 'DM Sans', Arial, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 14px; overflow: hidden; background: #ffffff;">
    ${heroHeaderHtml(false)}
    <div style="padding: 20px 22px; color: #1e293b; line-height: 1.6; font-size: 14px;">
      <p style="margin: 0 0 8px;">Chào <strong>${address}</strong> 👋</p>
      <p style="margin: 0 0 12px;">Chúc mừng ${address} đã hoàn thành cột mốc <strong>${cpLabelVi}</strong> (${student.level} · Tuần ${student.currentWeek}/${student.totalWeek})! Báo cáo hành trình học tập của mình đã sẵn sàng rồi đây:</p>
      ${buildKpiStripHtml(student, isCam, false)}
      ${highlightCardHtml(false)}
      <div style="text-align: center; margin: 18px 0 14px;">
        <a href="${viPortalUrl}" target="_blank" style="background: #0284c7; color: #ffffff; text-decoration: none; padding: 12px 26px; border-radius: 9px; font-weight: 700; display: inline-block; font-size: 14px; box-shadow: 0 3px 10px rgba(2, 132, 199, 0.28);">🚀 Mở Báo cáo Learning Journey (${address})</a>
        <div style="margin-top: 7px; font-size: 11px; color: #64748b;">
          Liên kết bảo mật mã ${student.studentId}${lang === 'bilingual' ? ` · <a href="${enPortalUrl}" target="_blank" style="color: #0284c7; font-weight: 600; text-decoration: none;">🇬🇧 Open in English</a>` : ''}
        </div>
      </div>
      ${compactSurveyHtml(false)}
      <p style="margin: 12px 0 0; font-size: 13px; color: #475569;">Tụi em đã CC <strong>Giáo viên &amp; Coach đồng hành</strong> trong email này để theo sát và hỗ trợ tốt nhất cho ${address}. Chúc ${address} giữ vững năng lượng cho chặng bứt phá tiếp theo nhé! 💪</p>
      ${bilingualEnNoteHtml}
      ${EMAIL_SIGNATURE_HTML}
    </div>
  </div>`;

  const subject =
    lang === 'bilingual'
      ? `[Axcela] Chúc mừng ${resolvedHonorific} ${cleanFullName} hoàn thành ${report.checkpoint} | Learning Journey Report 🎉`
      : effective.emailSubject;

  return { subject, htmlBody };
}

export function buildEmailPlainText(
  student: StudentRecord,
  report: ReportRecord,
  reportUrl: string,
  customized?: CustomizedOutreach,
  honorific?: HonorificOption,
  lang: ReportLanguage = 'bilingual'
): { subject: string; body: string } {
  const cleanFullName = cleanStudentFullName(student.fullName);
  const resolvedHonorific =
    honorific || report.honorific || inferHonorific(cleanFullName, report.gender || student.gender);
  const shortName = getShortName(cleanFullName);
  const address = `${resolvedHonorific} ${shortName}`;
  const isCam = isCambridgeProgram(student.program, student.level);
  const cpData = student.checkpoints[report.checkpoint];
  const cpLabelEn =
    report.checkpoint === 'CP1'
      ? 'Checkpoint 1'
      : report.checkpoint === 'CP2'
        ? 'Checkpoint 2 (Mid-term)'
        : 'Checkpoint 3 (Final)';
  const cpLabelVi =
    report.checkpoint === 'CP1'
      ? 'Chặng 1 (CP1)'
      : report.checkpoint === 'CP2'
        ? 'Giữa khóa (CP2)'
        : 'Chặng 3 (CP3)';

  const salutation = getEnglishSalutation(resolvedHonorific, shortName);
  const teacherName = formatTeacherName(report.teacher || cpData?.teacher);
  const urlJoiner = reportUrl.includes('?') ? '&' : '?';
  const viPortalUrl = `${reportUrl}${urlJoiner}src=email`;
  const enPortalUrl = `${reportUrl}${urlJoiner}src=email&lang=en`;
  const viSurveyUrl = `${reportUrl}${urlJoiner}openSurvey=true&src=email`;
  const enSurveyUrl = `${reportUrl}${urlJoiner}openSurvey=true&src=email&lang=en`;
  const conciseHighlight = extractConciseEmailHighlight(cpData?.strengths, 210);

  const kpiLineEn = [
    `👩‍🏫 Foundation: ${student.fAttended}/${student.fTotal}`,
    `🎯 Coaching 1-1: ${student.cAttended}/${student.cTotal}`,
    ...(!isCam && student.appTarget > 0 ? [`📱 RS App: ${student.appCompleted}/${student.appTarget}`] : []),
  ].join('  |  ');

  const kpiLineVi = [
    `👩‍🏫 Lớp GV: ${student.fAttended}/${student.fTotal}`,
    `🎯 Phản xạ 1-1: ${student.cAttended}/${student.cTotal}`,
    ...(!isCam && student.appTarget > 0 ? [`📱 RS App: ${student.appCompleted}/${student.appTarget}`] : []),
  ].join('  |  ');

  if (lang === 'en') {
    const enSubject = `[Axcela] Congrats ${salutation}! Your ${cpLabelEn} Report is ready 🎉`;
    const body = [
      `Hi ${salutation} 👋`,
      '',
      `Congratulations on reaching ${cpLabelEn} in your ${student.level} journey (Week ${student.currentWeek}/${student.totalWeek})!`,
      '',
      `📊 Progress Snapshot:`,
      kpiLineEn,
      ...(conciseHighlight ? ['', `🌟 Key Highlight: ${conciseHighlight}`] : []),
      '',
      `🚀 Open your full interactive report (5-skill chart & action plan):`,
      enPortalUrl,
      '',
      `⭐ Quick Experience Survey (${report.checkpoint === 'CP3' ? '2 mins' : '1 min'}): ${enSurveyUrl}`,
      '',
      `We've CC'd your Teacher & Coach to stay aligned for your upcoming sessions. Keep up the great momentum! 💪`,
      '',
      'Warm regards,',
      'Academic Team · Axcela Vietnam',
      'Hotline: 0902 417 955 | https://axcelavietnam.com',
    ].join('\n');
    return { subject: enSubject, body };
  }

  const rawEffective =
    customized ||
    getDefaultOutreach(student, report.checkpoint, reportUrl, resolvedHonorific, true, report);
  const effective = sanitizeOutreach(rawEffective, student, report.checkpoint, resolvedHonorific, report);

  const lines = [
    `Chào ${address} 👋`,
    '',
    `Chúc mừng ${address} đã hoàn thành cột mốc ${cpLabelVi} (${student.level} · Tuần ${student.currentWeek}/${student.totalWeek})! Báo cáo hành trình học tập của mình đã sẵn sàng:`,
    '',
    `📊 Tiến độ hiện tại:`,
    kpiLineVi,
    ...(conciseHighlight ? ['', `🌟 Điểm sáng nổi bật: ${conciseHighlight}`] : []),
    '',
    `🚀 Mở Báo cáo Learning Journey đầy đủ (biểu đồ 5 kỹ năng & lộ trình tăng tốc):`,
    viPortalUrl,
    '',
    `⭐ Góp ý nhanh (${report.checkpoint === 'CP3' ? '2 phút' : '1 phút'}): ${viSurveyUrl}`,
    '',
    `Tụi em đã CC Giáo viên & Coach đồng hành để theo sát và hỗ trợ tốt nhất cho ${address}. Chúc ${address} giữ vững năng lượng cho chặng tiếp theo nhé! 💪`,
    ...(lang === 'bilingual'
      ? [
          '',
          '---',
          `🇬🇧 English Summary: Hi ${salutation} — congrats on completing ${cpLabelEn} (Week ${student.currentWeek}/${student.totalWeek})! View your full report in English here: ${enPortalUrl}. Your Teacher & Coach are CC'd for continuity in upcoming sessions.`,
        ]
      : [
          '',
          `📌 Note to Teacher & Coach (CC): Shared for your awareness and continuity in upcoming sessions. Thank you!`,
        ]),
    '',
    'Thân mến / Warm regards,',
    'Academic Team · Axcela Vietnam',
    'Hotline: 0902 417 955 | https://axcelavietnam.com',
  ];

  const subject =
    lang === 'bilingual'
      ? `[Axcela] Chúc mừng ${resolvedHonorific} ${cleanFullName} hoàn thành ${report.checkpoint} | Learning Journey Report 🎉`
      : effective.emailSubject;

  return { subject, body: lines.join('\n') };
}

export function buildGmailComposeUrl(params: {
  to: string;
  cc?: string[];
  subject: string;
  body: string;
}): string {
  const query = new URLSearchParams();
  query.set('view', 'cm');
  query.set('fs', '1');
  if (params.to) query.set('to', params.to.trim());
  if (params.cc && params.cc.length > 0) {
    const cleanCc = params.cc.filter(Boolean).map((e) => e.trim()).join(',');
    if (cleanCc) query.set('cc', cleanCc);
  }
  if (params.subject) query.set('su', params.subject);
  if (params.body) query.set('body', params.body);
  return `https://mail.google.com/mail/?${query.toString()}`;
}


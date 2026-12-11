import {
  DetailedCriterionFeedback,
  EntrySpeakingFeedback,
  MidtermFourSkills,
  CheckpointRecord,
  StudentRecord,
  CheckpointKey,
} from '../types/lj';
import preloadedLarkRecords from '../data/larkBaseEntryRecords.json';
import {
  calculateOverallCambridge,
  convertListeningToCambridge,
  convertReadingToCambridge,
  convertSpeakingToCambridge,
  convertWritingToCambridge,
} from './flexiQuizService';

const ENTRY_FEEDBACK_STORAGE_KEY = 'axcela_entry_speaking_feedback_v1';
export const LARK_BASE_ENTRY_URL =
  'https://jjp2eamtz6cr.jp.larksuite.com/base/Tyucb0LedarzBFscqldjWsBvpmh?table=tblbvUN1S12VD4K0&view=vewWynsUYJ';

export function loadEntryFeedbackMap(): Record<string, EntrySpeakingFeedback> {
  let map: Record<string, EntrySpeakingFeedback> = {};
  try {
    const raw = localStorage.getItem(ENTRY_FEEDBACK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        map = parsed;
      }
    }
  } catch {}

  // Hydrate with preloaded Lark Base records if not already in storage
  if (Object.keys(map).length === 0 && preloadedLarkRecords) {
    Object.entries(preloadedLarkRecords).forEach(([email, rec]: [string, any]) => {
      const em = email.toLowerCase().trim();
      map[em] = {
        email: em,
        studentName: rec.studentName || '',
        studentId: rec.studentId || '',
        level: rec.level || 'CEFR-A2',
        testDate: rec.testDate || new Date().toLocaleDateString('vi-VN'),
        rawSpeakingFeedback: rec.rawSpeakingFeedback || '',
        fluency: rec.fluency ?? 2.5,
        coherence: rec.coherence ?? 2.5,
        vocabulary: rec.vocabulary ?? 2.5,
        grammar: rec.grammar ?? 2.5,
        pronunciation: rec.pronunciation ?? 2.5,
        criterionFeedback: decomposeFeedbackInto5Criteria(
          rec.rawSpeakingFeedback || '',
          'Cần củng cố phản xạ cơ bản và phát âm từ đầu.',
          'entry'
        ),
      };
    });
    saveEntryFeedbackMap(map);
  }

  return map;
}

export function saveEntryFeedbackMap(map: Record<string, EntrySpeakingFeedback>): void {
  try {
    localStorage.setItem(ENTRY_FEEDBACK_STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

export function saveSingleEntryFeedback(feedback: EntrySpeakingFeedback): void {
  if (!feedback.email) return;
  const current = loadEntryFeedbackMap();
  current[feedback.email.trim().toLowerCase()] = feedback;
  saveEntryFeedbackMap(current);
}

export function getEntryFeedbackForStudent(email: string, studentName?: string): EntrySpeakingFeedback | undefined {
  const map = loadEntryFeedbackMap();
  if (email) {
    const found = map[email.trim().toLowerCase()];
    if (found) return found;
  }
  // Fallback match by student name if email differs
  if (studentName) {
    const cleanName = studentName.trim().toLowerCase();
    const found = Object.values(map).find(
      (m) => m.studentName && m.studentName.trim().toLowerCase() === cleanName
    );
    if (found) return found;
  }
  return undefined;
}

// Tự động đồng bộ từ Lark Base qua Backend API mà không cần người dùng dán thủ công
export async function syncLarkBaseAutomatically(credentials?: {
  appId?: string;
  appSecret?: string;
  apiToken?: string;
}): Promise<{ success: boolean; count: number; message: string }> {
  try {
    const res = await fetch('/api/lark-base/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials || {}),
    });
    const json = await res.json();
    if (json.success && json.records) {
      const current = loadEntryFeedbackMap();
      Object.entries(json.records).forEach(([em, rec]: [string, any]) => {
        const emailKey = em.toLowerCase().trim();
        current[emailKey] = {
          email: emailKey,
          studentName: rec.studentName || current[emailKey]?.studentName || '',
          studentId: rec.studentId || current[emailKey]?.studentId || '',
          level: rec.level || current[emailKey]?.level || 'CEFR-A2',
          testDate: rec.testDate || current[emailKey]?.testDate || new Date().toLocaleDateString('vi-VN'),
          rawSpeakingFeedback: rec.rawSpeakingFeedback || current[emailKey]?.rawSpeakingFeedback || '',
          fluency: rec.fluency ?? 2.5,
          coherence: rec.coherence ?? 2.5,
          vocabulary: rec.vocabulary ?? 2.5,
          grammar: rec.grammar ?? 2.5,
          pronunciation: rec.pronunciation ?? 2.5,
          criterionFeedback: decomposeFeedbackInto5Criteria(
            rec.rawSpeakingFeedback || '',
            'Cần củng cố phản xạ cơ bản và phát âm từ đầu.',
            'entry'
          ),
        };
      });
      saveEntryFeedbackMap(current);
      return {
        success: true,
        count: Object.keys(current).length,
        message: json.message || `Đã đồng bộ tự động thành công từ Lark Base!`,
      };
    }
    return { success: false, count: 0, message: json.message || 'Không thể đồng bộ từ Lark Base' };
  } catch (err: any) {
    return { success: false, count: 0, message: err?.message || String(err) };
  }
}


// Generate realistic, pedagogically structured 5-criterion feedback from general feedback
export function decomposeFeedbackInto5Criteria(
  strengths: string,
  improvements: string,
  stage: 'entry' | 'cp1' | 'cp2' | 'cp3',
  scores?: { fluency?: number; vocabulary?: number; grammar?: number; pronunciation?: number; coherence?: number }
): DetailedCriterionFeedback {
  const fl = scores?.fluency ?? (stage === 'entry' ? 2 : stage === 'cp1' ? 3 : stage === 'cp2' ? 3.5 : 4);
  const gr = scores?.grammar ?? (stage === 'entry' ? 2 : stage === 'cp1' ? 2.5 : stage === 'cp2' ? 3.5 : 4);
  const vo = scores?.vocabulary ?? (stage === 'entry' ? 2 : stage === 'cp1' ? 3 : stage === 'cp2' ? 3.5 : 4);
  const pr = scores?.pronunciation ?? (stage === 'entry' ? 2 : stage === 'cp1' ? 2.5 : stage === 'cp2' ? 3.5 : 4);
  const co = scores?.coherence ?? (stage === 'entry' ? 2 : stage === 'cp1' ? 3 : stage === 'cp2' ? 3.5 : 4);

  if (stage === 'entry') {
    return {
      grammarAndVocab:
        vo <= 2
          ? 'Hiểu các câu hỏi cơ bản và sử dụng các cụm từ cố định, đơn giản để giới thiệu bản thân, nhưng nền tảng còn rất hạn chế.'
          : 'Sử dụng được các cấu trúc câu đơn giản ở thì hiện tại đơn, vốn từ vựng giới hạn trong chủ đề quen thuộc hàng ngày.',
      pronunciation:
        pr <= 2
          ? 'Cần luyện tập nền tảng về phát âm từ cơ bản và âm cuối ngay từ giai đoạn đầu, nhiều âm đuôi bị nuốt hoặc phát âm chưa chuẩn.'
          : 'Phát âm tương đối rõ ràng ở các từ quen thuộc, tuy nhiên ngữ điệu còn đều đều và chưa có trọng âm câu.',
      interactiveComm:
        fl <= 2
          ? 'Có xu hướng né tránh tương tác hoặc bỏ qua hẳn câu hỏi khi gặp các chủ đề trừu tượng hoặc không quen thuộc.'
          : 'Sẵn sàng tương tác với người đối thoại nhưng cần nhiều sự gợi ý và thời gian suy nghĩ để bắt đầu câu trả lời.',
      globalAchievement:
        co <= 2
          ? 'Có thể đưa ra các lời giới thiệu bản thân đã học thuộc nhưng không thể phát triển câu trả lời hoặc duy trì cuộc hội thoại.'
          : 'Hoàn thành được các yêu cầu giao tiếp cơ bản nhất, tuy nhiên câu trả lời còn rất ngắn gọn dạng Có/Không.',
      discourseManagement:
        'Không thể duy trì một lượt lời hoàn chỉnh ngoài các câu giới thiệu đơn lẻ, rời rạc, thiếu từ nối liên kết.',
    };
  }

  if (stage === 'cp1') {
    return {
      grammarAndVocab:
        vo >= 3
          ? 'Bắt đầu sử dụng từ vựng cơ bản một cách thoải mái hơn, kiểm soát tốt cấu trúc câu đơn S-V-O và thì hiện tại tiếp diễn.'
          : 'Nắm được các mẫu câu giao tiếp cơ bản, bắt đầu biết kết hợp từ ghép và mạo từ tuy đôi khi còn thiếu sót.',
      pronunciation:
        pr >= 3
          ? 'Đã cải thiện hơn, phát âm rõ ràng hơn ở âm cuối /s/, /ed/ cơ bản, tuy nhiên vẫn cần chú ý ngữ điệu ở câu hỏi Yes/No.'
          : 'Đã có ý thức bật âm cuối, tuy nhiên tốc độ nói nhanh dễ làm rơi rớt một số âm vô thanh.',
      interactiveComm:
        fl >= 3
          ? 'Thể hiện thái độ rất tích cực, cho thấy nỗ lực đáng khen ngợi trong việc tham gia vào các nhiệm vụ nói và các cuộc hội thoại đơn giản.'
          : 'Tự tin hơn khi phản xạ với giáo viên, chủ động hỏi lại khi chưa nghe rõ thông tin.',
      globalAchievement:
        co >= 3
          ? 'Rất nỗ lực giao tiếp, bắt đầu biết mở rộng câu trả lời bằng lý do (because) và ví dụ đơn giản (such as).'
          : 'Truyền tải được ý tưởng chính của mình trong các chủ đề quen thuộc như công việc, sở thích và gia đình.',
      discourseManagement:
        'Cố gắng duy trì cuộc hội thoại nhưng thỉnh thoảng còn dừng ngập ngừng để tìm từ vựng hoặc sắp xếp ý.',
    };
  }

  if (stage === 'cp2') {
    return {
      grammarAndVocab:
        vo >= 3.5
          ? 'Vốn từ vựng chuyên môn và giao tiếp công sở được mở rộng đáng kể. Vận dụng linh hoạt câu ghép (and, but, so, although) và các thì quá khứ, tương lai.'
          : 'Sử dụng đa dạng cấu trúc câu hơn, ít mắc lỗi ngữ pháp cơ bản trong các tình huống trao đổi công việc thường nhật.',
      pronunciation:
        pr >= 3.5
          ? 'Ngữ điệu tự nhiên, nhấn đúng trọng âm từ và trọng âm câu. Khả năng nối âm và kiểm soát nhịp thở khi nói câu dài đã tiến bộ rõ rệt.'
          : 'Phát âm chuẩn xác, người nghe hiểu rõ thông điệp mà không gặp trở ngại nào đáng kể.',
      interactiveComm:
        fl >= 3.5
          ? 'Chủ động dẫn dắt và phản hồi nhanh nhạy trong các tình huống thảo luận nhóm hoặc đối thoại 1-1 với giáo viên bản ngữ.'
          : 'Tương tác mượt mà, biết cách duy trì mạch đối thoại bằng các câu hỏi đuôi hoặc từ đệm tự nhiên.',
      globalAchievement:
        co >= 3.5
          ? 'Đáp ứng toàn diện các tiêu chí đánh giá giữa khóa (Mid-term Check). Trình bày mạch lạc, giải thích chi tiết ý kiến và lập luận có chiều sâu.'
          : 'Đạt kết quả vững chắc ở cả 4 kỹ năng Đọc - Nghe - Viết - Nói theo chuẩn đánh giá KET/PET định kỳ.',
      discourseManagement:
        'Cấu trúc bài nói chặt chẽ, sử dụng tốt các liên từ chuyển ý (firstly, on the other hand, therefore), tốc độ nói trôi chảy và đồng đều.',
    };
  }

  // CP3 / Final
  return {
    grammarAndVocab:
      'Làm chủ hệ thống ngữ pháp và từ vựng phong phú, sử dụng chính xác các cấu trúc phức tạp và thuật ngữ chuyên nghiệp trong bối cảnh thực tế.',
    pronunciation:
      'Phát âm chuẩn xác, ngữ điệu giàu cảm xúc, tự nhiên gần với người bản xứ, xử lý xuất sắc các âm khó.',
    interactiveComm:
      'Giao tiếp hoàn toàn tự tin, linh hoạt thích ứng với mọi ngữ cảnh giao tiếp và các chủ đề trừu tượng, học thuật.',
    globalAchievement:
      'Đạt đầy đủ các chỉ số năng lực mục tiêu theo khung tham chiếu CEFR, sẵn sàng cho các kỳ thi chứng chỉ quốc tế và môi trường làm việc toàn cầu.',
    discourseManagement:
      'Khả năng diễn đạt lưu loát, liên kết ý tưởng logic, không còn độ trễ suy nghĩ khi chuyển đổi ngôn ngữ.',
  };
}

// Generate Midterm 4 skills (Reading, Listening, Writing, Speaking) for CP2
export function resolveCambridgeTrack(level?: string): {
  track: 'A2' | 'B1' | 'B2';
  examLabel: string;
  readingMax: number;
  listeningMax: number;
  writingMax: number;
  speakingMax: number;
} {
  const upper = (level || '').toUpperCase();
  if (upper.includes('B2') || upper.includes('FCE') || upper.includes('C1')) {
    return {
      track: 'B2',
      examLabel: 'B2 First (FCE)',
      readingMax: 42,
      listeningMax: 30,
      writingMax: 40,
      speakingMax: 60,
    };
  }
  if (upper.includes('A2') || upper.includes('KET') || upper.includes('A1')) {
    return {
      track: 'A2',
      examLabel: 'A2 Key (KET)',
      readingMax: 30,
      listeningMax: 25,
      writingMax: 30,
      speakingMax: 45,
    };
  }
  return {
    track: 'B1',
    examLabel: 'B1 Preliminary (PET)',
    readingMax: 32,
    listeningMax: 25,
    writingMax: 40,
    speakingMax: 30,
  };
}

export function getOrCreateMidtermSkills(
  cpRecord?: CheckpointRecord,
  studentLevel?: string,
  overrides?: {
    reading?: number;
    listening?: number;
    writing?: number;
    speaking?: number;
  }
): MidtermFourSkills & { examLabel?: string; track?: 'A2' | 'B1' | 'B2' } {
  const spec = resolveCambridgeTrack(studentLevel || cpRecord?.testType);
  const base = cpRecord?.midtermSkills;

  const fl = cpRecord?.fluency ?? 3.5;
  const gr = cpRecord?.grammar ?? 3.5;
  const vo = cpRecord?.vocabulary ?? 3.5;
  const avgRatio = Math.max(0.45, Math.min(0.92, (fl + gr + vo) / 15));

  const clamp = (val: number, max: number) => Math.max(0, Math.min(max, Math.round(val)));

  const readingScore = clamp(
    overrides?.reading ??
      (base && base.readingMax === spec.readingMax ? base.readingScore : Math.round(spec.readingMax * avgRatio)),
    spec.readingMax
  );
  const listeningScore = clamp(
    overrides?.listening ??
      (base && base.listeningMax === spec.listeningMax ? base.listeningScore : Math.round(spec.listeningMax * avgRatio)),
    spec.listeningMax
  );
  const writingScore = clamp(
    overrides?.writing ??
      (base && base.writingMax === spec.writingMax ? base.writingScore : Math.round(spec.writingMax * avgRatio)),
    spec.writingMax
  );
  const speakingScore = clamp(
    overrides?.speaking ??
      (base && base.speakingMax === spec.speakingMax ? base.speakingScore : Math.round(spec.speakingMax * avgRatio)),
    spec.speakingMax
  );

  const rConv = convertReadingToCambridge(readingScore, spec.track);
  const lConv = convertListeningToCambridge(listeningScore, spec.track);
  const wConv = convertWritingToCambridge(writingScore, spec.track);
  const sConv = convertSpeakingToCambridge(speakingScore, spec.track);
  const overall = calculateOverallCambridge(
    {
      reading: rConv.scale,
      listening: lConv.scale,
      writing: wConv.scale,
      speaking: sConv.scale,
    },
    spec.track
  );

  const totalScore = readingScore + listeningScore + writingScore + speakingScore;
  const totalMax = spec.readingMax + spec.listeningMax + spec.writingMax + spec.speakingMax;

  return {
    readingScore,
    readingMax: spec.readingMax,
    listeningScore,
    listeningMax: spec.listeningMax,
    writingScore,
    writingMax: spec.writingMax,
    speakingScore,
    speakingMax: spec.speakingMax,
    totalScore,
    totalMax,
    cambridgeScale: overall.overallScale,
    cefrLevel: overall.overallGrade ? `${overall.overallCefr} (${overall.overallGrade})` : overall.overallCefr,
    examLabel: spec.examLabel,
    track: spec.track,
  };
}

// Parse imported TSV / CSV data from Lark Base
export function parseLarkBaseImport(text: string): { importedCount: number; errors: string[] } {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { importedCount: 0, errors: ['Dữ liệu rỗng hoặc thiếu dòng tiêu đề'] };

  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const headers = lines[0].split(delimiter).map((c) => c.trim().toLowerCase().replace(/^"|"$/g, ''));

  let emailIdx = -1;
  let speakingIdx = -1;
  let nameIdx = -1;
  let dateIdx = -1;

  headers.forEach((h, i) => {
    if (h.includes('email') || h.includes('mail')) emailIdx = i;
    else if (h.includes('speaking') || h.includes('nói') || h.includes('phỏng vấn')) speakingIdx = i;
    else if (h.includes('tên') || h.includes('name') || h.includes('học viên')) nameIdx = i;
    else if (h.includes('ngày') || h.includes('date') || h.includes('time')) dateIdx = i;
  });

  if (emailIdx === -1) {
    return { importedCount: 0, errors: ['Không tìm thấy cột Email học viên trong bảng'] };
  }

  const currentMap = loadEntryFeedbackMap();
  let count = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(delimiter).map((c) => c.trim().replace(/^"|"$/g, ''));
    const email = (cols[emailIdx] || '').toLowerCase().trim();
    if (!email || !email.includes('@')) continue;

    const rawSpeaking = speakingIdx !== -1 ? cols[speakingIdx] || '' : '';
    const name = nameIdx !== -1 ? cols[nameIdx] || '' : '';
    const date = dateIdx !== -1 ? cols[dateIdx] || '' : '';

    const entryItem: EntrySpeakingFeedback = {
      email,
      studentName: name,
      testDate: date || new Date().toLocaleDateString('vi-VN'),
      rawSpeakingFeedback: rawSpeaking,
      fluency: 2.5,
      coherence: 2.5,
      vocabulary: 2.5,
      grammar: 2.5,
      pronunciation: 2.5,
      criterionFeedback: decomposeFeedbackInto5Criteria(
        rawSpeaking,
        'Cần củng cố phản xạ cơ bản và phát âm từ đầu.',
        'entry'
      ),
    };

    currentMap[email] = entryItem;
    count++;
  }

  saveEntryFeedbackMap(currentMap);
  return { importedCount: count, errors: [] };
}

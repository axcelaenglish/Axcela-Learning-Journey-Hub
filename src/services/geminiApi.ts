import { CheckpointKey, CustomizedOutreach, HonorificOption, StudentRecord } from '../types/lj';

interface GeneratedOutreachPayload {
  emailSubject: string;
  emailGreetingIntro: string;
  emailClosingNote: string;
  zaloMessage: string;
}

function buildStudentPayload(student: StudentRecord, checkpoint: CheckpointKey) {
  const cp = student.checkpoints[checkpoint] || Object.values(student.checkpoints)[0];
  if (!cp) {
    throw new Error('Không tìm thấy dữ liệu đánh giá của checkpoint này.');
  }
  return {
    studentId: student.studentId,
    fullName: student.fullName,
    email: student.email,
    level: student.level,
    program: student.program,
    currentWeek: student.currentWeek,
    totalWeek: student.totalWeek,
    fAttended: student.fAttended,
    fTotal: student.fTotal,
    cAttended: student.cAttended,
    cTotal: student.cTotal,
    appCompleted: student.appCompleted,
    appTarget: student.appTarget,
    checkpoint: {
      cp: cp.cp,
      teacher: cp.teacher,
      fluency: cp.fluency,
      coherence: cp.coherence,
      vocabulary: cp.vocabulary,
      grammar: cp.grammar,
      pronunciation: cp.pronunciation,
      strengths: cp.strengths,
      improvements: cp.improvements,
      recommendedFocus: cp.recommendedFocus,
    },
  };
}

export async function customizeOutreachWithGemini(params: {
  student: StudentRecord;
  checkpoint: CheckpointKey;
  honorific: HonorificOption;
  reportUrl: string;
  toneNote?: string;
}): Promise<CustomizedOutreach> {
  const response = await fetch('/api/gemini/customize-message', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      student: buildStudentPayload(params.student, params.checkpoint),
      honorific: params.honorific,
      reportUrl: params.reportUrl,
      toneNote: params.toneNote,
    }),
  });

  const json = (await response.json()) as {
    success?: boolean;
    data?: GeneratedOutreachPayload;
    error?: string;
  };

  if (!response.ok || !json.success || !json.data) {
    throw new Error(json.error || `HTTP ${response.status}`);
  }

  return {
    honorific: params.honorific,
    emailSubject: json.data.emailSubject,
    emailGreetingIntro: json.data.emailGreetingIntro,
    emailClosingNote: json.data.emailClosingNote,
    zaloMessage: json.data.zaloMessage,
    isAiCustomized: true,
    updatedAt: new Date().toISOString(),
  };
}

export async function customizeBatchOutreachWithGemini(
  items: {
    reportId: string;
    student: StudentRecord;
    checkpoint: CheckpointKey;
    honorific: HonorificOption;
    reportUrl: string;
  }[]
): Promise<Record<string, CustomizedOutreach>> {
  const response = await fetch('/api/gemini/customize-batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: items.map((item) => ({
        reportId: item.reportId,
        student: buildStudentPayload(item.student, item.checkpoint),
        honorific: item.honorific,
        reportUrl: item.reportUrl,
      })),
    }),
  });

  const json = (await response.json()) as {
    success?: boolean;
    results?: Record<string, GeneratedOutreachPayload>;
    error?: string;
  };

  if (!response.ok || !json.success || !json.results) {
    throw new Error(json.error || `HTTP ${response.status}`);
  }

  const out: Record<string, CustomizedOutreach> = {};
  const now = new Date().toISOString();
  items.forEach((item) => {
    const generated = json.results?.[item.reportId];
    if (generated) {
      out[item.reportId] = {
        honorific: item.honorific,
        emailSubject: generated.emailSubject,
        emailGreetingIntro: generated.emailGreetingIntro,
        emailClosingNote: generated.emailClosingNote,
        zaloMessage: generated.zaloMessage,
        isAiCustomized: true,
        updatedAt: now,
      };
    }
  });
  return out;
}

export interface PolishedFeedbackResponse {
  generalAttitude: string;
  improvements: string;
  recommendedFocus: string;
}

export async function polishFeedbackWithGemini(params: {
  fullName: string;
  gender?: string;
  checkpoint: string;
  rawStrengths?: string;
  rawImprovements?: string;
  rawRecommendedFocus?: string;
}): Promise<PolishedFeedbackResponse> {
  const response = await fetch('/api/gemini/polish-feedback', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const json = (await response.json()) as {
    success?: boolean;
    data?: PolishedFeedbackResponse;
    error?: string;
  };

  if (!response.ok || !json.success || !json.data) {
    throw new Error(json.error || `HTTP ${response.status}`);
  }

  return json.data;
}

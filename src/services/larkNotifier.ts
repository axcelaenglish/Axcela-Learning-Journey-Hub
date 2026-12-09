import { ReportRecord } from '../types/lj';
import { DEFAULT_GAS_API_URL } from '../data/mockData';

const STORAGE_KEY = 'axcela_lark_webhook_url';
const NOTIFIED_KEY = 'axcela_lark_notified_submission_keys_v1';
export const DEFAULT_LARK_WEBHOOK_URL =
  'https://open.larksuite.com/open-apis/bot/v2/hook/b2135434-c701-47a4-8d0e-d3166a76fcf3';

export function getLarkWebhookUrl(): string {
  try {
    return (localStorage.getItem(STORAGE_KEY) || '').trim() || DEFAULT_LARK_WEBHOOK_URL;
  } catch {
    return DEFAULT_LARK_WEBHOOK_URL;
  }
}

export function setLarkWebhookUrl(url: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, url.trim());
  } catch {}
}

function getNotifiedKeys(): Set<string> {
  try {
    const raw = localStorage.getItem(NOTIFIED_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveNotifiedKeys(keys: Set<string>): void {
  try {
    const arr = Array.from(keys).slice(-1500);
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(arr));
  } catch {}
}

let isDispatching = false;

export async function sendLarkNotification(
  reports: ReportRecord[],
  targetWebhookUrl?: string
): Promise<{ success: boolean; message: string }> {
  const webhookUrl = (targetWebhookUrl || getLarkWebhookUrl()).trim();
  if (!webhookUrl) {
    return { success: false, message: 'Chưa cấu hình Lark Webhook URL' };
  }

  if (reports.length === 0) {
    return { success: true, message: 'Không có báo cáo nào để gửi' };
  }

  // Deduplication guard: ignore items already successfully sent to Lark
  const isTest = reports.length === 1 && reports[0].reportId === 'TEST-001';
  const notifiedKeys = getNotifiedKeys();

  let toSend = reports;
  if (!isTest) {
    toSend = reports.filter((r) => {
      const k = r.submissionKey || r.reportId;
      return k && !notifiedKeys.has(k);
    });

    if (toSend.length === 0) {
      return { success: true, message: 'Tất cả đánh giá này đã được gửi Lark trước đó.' };
    }
  }

  // Concurrency guard: avoid double-sending when two calls overlap
  if (isDispatching) {
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
  isDispatching = true;

  const markDelivered = () => {
    if (!isTest) {
      toSend.forEach((r) => {
        const k = r.submissionKey || r.reportId;
        if (k) notifiedKeys.add(k);
      });
      saveNotifiedKeys(notifiedKeys);
    }
  };

  try {
    const first = toSend[0];
    const count = toSend.length;

    const sheetUrl =
      'https://docs.google.com/spreadsheets/d/1VrHIx0_y9LPNs_gq7RukZ9LgdK0eev0Bb9qJmWMiTR4/edit?resourcekey=&gid=1986501619#gid=1986501619';
    const hubUrl = typeof window !== 'undefined' ? window.location.origin : '';

    let title = '';
    let mainContent = '';

    const cleanVal = (val: any, fallback = '---') => {
      if (
        val === undefined ||
        val === null ||
        val === 'undefined' ||
        val === '' ||
        String(val).trim() === 'undefined' ||
        String(val).trim() === 'null' ||
        String(val).trim() === 'NaN' ||
        (typeof val === 'number' && isNaN(val))
      ) {
        return fallback;
      }
      return val;
    };

    if (count === 1) {
      title = `🔔 Đánh giá mới: ${first.fullName} (${first.checkpoint})`;
      const timeStr =
        new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) +
        ' - ' +
        new Date().toLocaleDateString('vi-VN');
      const recordingText = first.recordingUrl
        ? `[Bấm vào đây để nghe bài nói](${first.recordingUrl})`
        : '*(Chưa đính kèm file ghi âm)*';

      const teacherName = cleanVal(first.teacher, 'Teacher đồng hành');
      const fl = cleanVal(first.fluency);
      const coh = cleanVal(first.coherence);
      const voc = cleanVal(first.vocabulary);
      const gr = cleanVal(first.grammar);
      const pro = cleanVal(first.pronunciation);

      mainContent =
        `**👩‍🏫 Giáo viên:** ${teacherName}\n` +
        `**🎓 Học viên:** ${first.fullName} | **Mốc:** ${first.checkpoint}\n` +
        `**📊 Điểm số:** Fl **${fl}** · Coh **${coh}** · Voc **${voc}** · Gr **${gr}** · Pro **${pro}**\n` +
        `**⏰ Nộp lúc:** ${timeStr}\n` +
        `**🎙️ Recording:** ${recordingText}`;
    } else {
      title = `🔔 Có ${count} đánh giá mới từ Giáo Viên`;
      mainContent = toSend
        .slice(0, 5)
        .map((r) => {
          const teacherName = cleanVal(r.teacher, 'Teacher đồng hành');
          const fl = cleanVal(r.fluency);
          const coh = cleanVal(r.coherence);
          const voc = cleanVal(r.vocabulary);
          const gr = cleanVal(r.grammar);
          const pro = cleanVal(r.pronunciation);
          const codeTag = r.studentId ? ` (\`${r.studentId}\` · ${r.checkpoint})` : ` (${r.checkpoint})`;
          return `• **${r.fullName}**${codeTag}\n  GV: *${teacherName}* | Điểm: Fl **${fl}** · Coh **${coh}** · Voc **${voc}** · Gr **${gr}** · Pro **${pro}**`;
        })
        .join('\n\n');
    }

    const actions = [
      {
        tag: 'button',
        text: {
          tag: 'plain_text',
          content: "👉 Mở Sheet Teacher's Feedback",
        },
        type: 'primary',
        url: sheetUrl,
      },
    ];

    if (hubUrl) {
      actions.unshift({
        tag: 'button',
        text: {
          tag: 'plain_text',
          content: '🚀 Mở Hub Duyệt QC',
        },
        type: 'default',
        url: hubUrl,
      });
    }

    const card = {
      header: {
        title: {
          tag: 'plain_text',
          content: title,
        },
        template: 'turquoise',
      },
      elements: [
        {
          tag: 'div',
          text: {
            tag: 'lark_md',
            content: mainContent.trim(),
          },
        },
        {
          tag: 'action',
          actions,
        },
        {
          tag: 'note',
          elements: [
            {
              tag: 'plain_text',
              content: `Nộp lúc: ${new Date().toLocaleTimeString('vi-VN')} ${new Date().toLocaleDateString('vi-VN')} · Tab Teacher's Feedback`,
            },
          ],
        },
      ],
    };

    // CHANNEL 1: Local Vite dev proxy / Node server API (/api/notify-lark)
    try {
      const proxyRes = await fetch('/api/notify-lark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl, card }),
      });

      if (proxyRes.ok) {
        const ct = proxyRes.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const json = await proxyRes.json().catch(() => ({}));
          if (json.error) {
            return { success: false, message: `Lark thông báo lỗi: ${json.error}` };
          }
          if (json.data?.msg && json.data?.code !== 0 && json.data?.code !== undefined) {
            return { success: false, message: `Lark thông báo: ${json.data.msg}` };
          }
        }
        markDelivered();
        return { success: true, message: 'Đã gửi thông báo thành công đến nhóm Lark!' };
      }
    } catch {}

    // CHANNEL 2: Netlify Serverless Function (/.netlify/functions/notify-lark)
    try {
      const netlifyRes = await fetch('/.netlify/functions/notify-lark', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webhookUrl, card }),
      });

      if (netlifyRes.ok) {
        const ct = netlifyRes.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const json = await netlifyRes.json().catch(() => ({}));
          if (json.error) {
            return { success: false, message: `Lark thông báo lỗi: ${json.error}` };
          }
          if (json.data?.msg && json.data?.code !== 0 && json.data?.code !== undefined) {
            return { success: false, message: `Lark thông báo: ${json.data.msg}` };
          }
        }
        markDelivered();
        return { success: true, message: 'Đã gửi thông báo thành công đến nhóm Lark qua Netlify!' };
      }
    } catch {}

    // CHANNEL 3: Google Apps Script API Gateway
    try {
      const savedGasUrl = (localStorage.getItem('axcela_gas_api_url') || DEFAULT_GAS_API_URL).trim();
      if (savedGasUrl) {
        const gasRes = await fetch(savedGasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'notifyLark',
            webhookUrl,
            card,
          }),
        });

        if (gasRes.ok) {
          const gasData = await gasRes.json().catch(() => ({}));
          if (gasData.success) {
            markDelivered();
            return { success: true, message: 'Đã gửi thông báo thành công đến Lark qua Google Script Gateway!' };
          }
        }
      }
    } catch {}

    return {
      success: false,
      message:
        'Không thể gửi đến Lark qua bất kỳ kênh nào. Hãy kiểm tra lại Lark Webhook URL hoặc cấu hình Google Apps Script.',
    };
  } finally {
    isDispatching = false;
  }
}

export async function testLarkNotification(
  webhookUrl: string
): Promise<{ success: boolean; message: string }> {
  const url = webhookUrl.trim();
  if (!url) {
    return { success: false, message: 'Vui lòng nhập Lark Webhook URL' };
  }

  const sampleReport: ReportRecord = {
    reportId: 'TEST-001',
    studentId: 'C-2600619',
    fullName: 'Nguyễn Thị Hương Giang (Test)',
    level: 'CEFR-A2',
    checkpoint: 'CP3',
    currentWeek: 23,
    totalWeek: 24,
    program: 'App',
    teacher: 'Trần Thị Hoài Anh',
    fluency: 4,
    coherence: 4,
    vocabulary: 3,
    grammar: 4,
    pronunciation: 3,
    strengths: 'Learner can give an extended answer with reasons and examples.',
    improvements: 'Needs to be more conscious about pronunciation.',
    recordingUrl: '',
    evalDate: new Date().toLocaleDateString('vi-VN'),
    status: 'Ready QC',
  };

  return sendLarkNotification([sampleReport], url);
}

export interface EarlyAlertItem {
  studentName: string;
  classId: string;
  className?: string;
  studyLevel?: string;
  classAttendanceRatio: string;
  coachingRatio: string;
  coachingPct?: string;
  currentSession: number;
  totalSession: number;
  alertCheckpoint?: 'CP1' | 'CP2' | 'CP3';
  checkpointLabel?: string;
}

export async function sendLarkEarlyAlertNotification(
  students: EarlyAlertItem[],
  targetWebhookUrl?: string
): Promise<{ success: boolean; message: string }> {
  const webhookUrl = (targetWebhookUrl || getLarkWebhookUrl()).trim();
  if (!webhookUrl) {
    return { success: false, message: 'Chưa cấu hình Lark Webhook URL' };
  }

  if (students.length === 0) {
    return { success: true, message: 'Không có học viên nào trong danh sách cảnh báo sớm' };
  }

  const cpCounts = { CP1: 0, CP2: 0, CP3: 0 };
  students.forEach((s) => {
    if (s.alertCheckpoint === 'CP1' || s.currentSession === 5) cpCounts.CP1++;
    else if (s.alertCheckpoint === 'CP2' || s.currentSession === 10) cpCounts.CP2++;
    else if (s.alertCheckpoint === 'CP3' || s.currentSession === 17) cpCounts.CP3++;
  });

  const cpSummary: string[] = [];
  if (cpCounts.CP1 > 0) cpSummary.push(`${cpCounts.CP1} HV mốc CP1 (Buổi 5/Tổng)`);
  if (cpCounts.CP2 > 0) cpSummary.push(`${cpCounts.CP2} HV mốc CP2 Midterm (Buổi 10/Tổng)`);
  if (cpCounts.CP3 > 0) cpSummary.push(`${cpCounts.CP3} HV mốc CP3 Final (Buổi 17/Tổng)`);

  const title =
    students.length === 1
      ? `🔔 Cảnh báo sớm Checkpoint: ${students[0].studentName} (${students[0].alertCheckpoint || (students[0].currentSession === 5 ? 'CP1' : students[0].currentSession === 10 ? 'CP2' : 'CP3')})`
      : `🔔 Cảnh báo sớm Checkpoint (${students.length} học viên đạt mốc Cột I = 5 · 10 · 17)`;

  const studentLines = students.slice(0, 10).map((st) => {
    const cpName = st.alertCheckpoint || (st.currentSession === 5 ? 'CP1' : st.currentSession === 10 ? 'CP2' : 'CP3');
    const nextPrompt =
      cpName === 'CP1'
        ? '👉 Buổi tiếp theo (Buổi 6) là Checkpoint 1'
        : cpName === 'CP2'
        ? '👉 Buổi tiếp theo (Buổi 11/12) là Midterm Check 4 kỹ năng'
        : '👉 Buổi tiếp theo (Buổi 18/24) là Final Checkpoint 3';

    return (
      `• **${st.studentName}** (\`${st.classId}\` · ${st.studyLevel || 'CEFR'})\n` +
      `  - **Teacher Attendance (Cột I/H):** **${st.classAttendanceRatio} buổi**\n` +
      `  - **Coaching:** ${st.coachingRatio} buổi (${st.coachingPct || 0}%)\n` +
      `  - ⚠️ **${nextPrompt}**`
    );
  }).join('\n\n');

  const mainContent =
    `**📋 Tổng hợp:** ${cpSummary.join(' · ')}\n\n` +
    `${studentLines}\n\n` +
    `*(TCM & Điều phối lớp vui lòng nhắc nhở Giáo viên chuẩn bị đề kiểm tra và theo dõi tiến độ)*`;

  const hubUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const card = {
    header: {
      title: {
        tag: 'plain_text',
        content: title,
      },
      template: 'orange',
    },
    elements: [
      {
        tag: 'div',
        text: {
          tag: 'lark_md',
          content: mainContent.trim(),
        },
      },
      {
        tag: 'action',
        actions: [
          {
            tag: 'button',
            text: {
              tag: 'plain_text',
              content: '🚀 Mở Hub Kiểm Tra Checkpoint',
            },
            type: 'primary',
            url: hubUrl,
          },
        ],
      },
      {
        tag: 'note',
        elements: [
          {
            tag: 'plain_text',
            content: `Axcela Early Warning System · ${new Date().toLocaleTimeString('vi-VN')} ${new Date().toLocaleDateString('vi-VN')}`,
          },
        ],
      },
    ],
  };

  try {
    const proxyRes = await fetch('/api/notify-lark', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ webhookUrl, card }),
    });

    if (proxyRes.ok) {
      return { success: true, message: `Đã gửi cảnh báo sớm ${students.length} học viên đến nhóm Lark!` };
    }
  } catch {}

  // Fallback to Netlify or GAS
  try {
    const savedGasUrl = (localStorage.getItem('axcela_gas_api_url') || DEFAULT_GAS_API_URL).trim();
    if (savedGasUrl) {
      await fetch(savedGasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'notifyLark', webhookUrl, card }),
      });
      return { success: true, message: `Đã gửi cảnh báo sớm ${students.length} học viên đến Lark qua GAS Gateway!` };
    }
  } catch {}

  return { success: false, message: 'Không thể gửi cảnh báo sớm tới Lark Webhook' };
}

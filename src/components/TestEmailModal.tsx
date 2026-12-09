import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  Paperclip,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { CheckpointKey, StudentRecord } from '../types/lj';
import {
  buildEmailHtmlPreview,
  buildEmailPlainText,
  buildGmailComposeUrl,
  inferHonorific,
} from '../utils/formatters';
import {
  getGmailAccessToken,
  sendHtmlEmailViaGmail,
} from '../services/gmailAuth';
import { generateSelfContainedInteractiveReportHtml } from '../utils/reportExporter';
import { GoogleSignInButton } from './GoogleSignInButton';

interface TestEmailModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: StudentRecord[];
  gmailUserEmail?: string | null;
  hasGmailToken?: boolean;
  isSigningInGmail?: boolean;
  onSignInGoogle?: () => Promise<void>;
  portalBaseUrl: string;
}

export const TestEmailModal: React.FC<TestEmailModalProps> = ({
  isOpen,
  onClose,
  students,
  gmailUserEmail,
  hasGmailToken,
  isSigningInGmail,
  onSignInGoogle,
  portalBaseUrl,
}) => {
  const [testRecipient, setTestRecipient] = useState<string>('');
  const [testCc, setTestCc] = useState<string>('academicteam@axcelavietnam.com');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    students[0]?.studentId || 'C-2600619'
  );
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<CheckpointKey>('CP2');
  const [includeAttachment, setIncludeAttachment] = useState<boolean>(true);

  const [isSendingApi, setIsSendingApi] = useState<boolean>(false);
  const [sendResult, setSendResult] = useState<{
    type: 'success' | 'error' | 'info';
    message: string;
    details?: string;
  } | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const student = useMemo(() => {
    return (
      students.find((s) => s.studentId === selectedStudentId) ||
      students[0] || {
        studentId: 'C-2600619',
        fullName: 'Nguyễn Thị Hương Giang',
        gender: 'F' as const,
        level: 'CEFR-A2',
        program: 'RS / App',
        startDate: '01/06/2026',
        currentWeek: 22,
        totalWeek: 24,
        fAttended: 18,
        fTotal: 24,
        fRemain: 6,
        cAttended: 53,
        cTotal: 72,
        cRemain: 19,
        appCompleted: 84,
        appTarget: 160,
        checkpoints: {
          CP1: {
            cp: 'CP1' as const,
            fluency: 2.5,
            coherence: 2.5,
            vocabulary: 2.5,
            grammar: 2.0,
            pronunciation: 2.5,
            strengths: 'Nhiệt tình luyện tập, phản xạ tự nhiên.',
            improvements: 'Cần chú ý âm đuôi và thì quá khứ.',
            teacher: 'Mr. Rowan',
            timestamp: '01/07/2026',
          },
          CP2: {
            cp: 'CP2' as const,
            fluency: 3.5,
            coherence: 3.5,
            vocabulary: 3.5,
            grammar: 3.0,
            pronunciation: 3.0,
            strengths: 'Mở rộng câu dài tốt, tự tin thảo luận công việc.',
            improvements: 'Tăng tốc độ phát âm chuẩn xác hơn.',
            teacher: 'Mr. Rowan',
            timestamp: '15/10/2026',
          },
        },
      }
    );
  }, [students, selectedStudentId]);

  const reportUrl = `${portalBaseUrl}?id=${encodeURIComponent(
    `${student.studentId}_${selectedCheckpoint}`
  )}`;

  const mockReportRecord = useMemo(() => {
    return {
      reportId: `REP_${student.studentId}_${selectedCheckpoint}`,
      studentId: student.studentId,
      studentName: student.fullName,
      checkpoint: selectedCheckpoint,
      status: 'Ready' as const,
      qcStatus: 'Approved' as const,
      gender: student.gender,
      honorific: inferHonorific(student.fullName, student.gender),
    };
  }, [student, selectedCheckpoint]);

  const emailContent = useMemo(() => {
    return buildEmailHtmlPreview(
      student,
      mockReportRecord,
      reportUrl,
      undefined,
      mockReportRecord.honorific
    );
  }, [student, mockReportRecord, reportUrl]);

  const plainTextContent = useMemo(() => {
    return buildEmailPlainText(
      student,
      mockReportRecord,
      reportUrl,
      undefined,
      mockReportRecord.honorific
    );
  }, [student, mockReportRecord, reportUrl]);

  if (!isOpen) return null;

  const handleOpenGmailWeb = () => {
    const targetEmail = testRecipient.trim();
    if (!targetEmail) {
      setSendResult({
        type: 'error',
        message: 'Vui lòng nhập Email người nhận thử nghiệm (Test Recipient) trước khi gửi.',
      });
      return;
    }

    const ccList = testCc
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e.length > 0 && e.includes('@'));

    const composeUrl = buildGmailComposeUrl({
      to: targetEmail,
      cc: ccList,
      subject: `[TEST EMAIL] ${plainTextContent.subject}`,
      body: plainTextContent.body,
    });

    window.open(composeUrl, '_blank');
    setSendResult({
      type: 'info',
      message: `Đã mở tab Gmail Web với người gửi axcela.english@gmail.com và người nhận test là ${targetEmail}.`,
      details: 'Bạn chỉ cần nhấn Send trong tab Gmail vừa mở để hoàn tất thử nghiệm.',
    });
  };

  const handleSendViaGmailApi = async () => {
    const targetEmail = testRecipient.trim();
    if (!targetEmail) {
      setSendResult({
        type: 'error',
        message: 'Vui lòng nhập Email người nhận thử nghiệm trước.',
      });
      return;
    }

    const token = getGmailAccessToken();
    if (!token) {
      if (onSignInGoogle) {
        setSendResult({
          type: 'info',
          message: 'Đang mở cửa sổ đăng nhập Google để kết nối axcela.english@gmail.com...',
        });
        try {
          await onSignInGoogle();
        } catch (err: any) {
          const errStr = err?.message || String(err);
          if (errStr.includes('unauthorized-domain')) {
            setSendResult({
              type: 'info',
              message: 'Tên miền web này chưa cấu hình Firebase Authorized Domains.',
              details:
                'Bạn chỉ cần bấm nút màu xanh lá "Mở Gmail Web gửi thử (1-Click)" bên dưới là gửi được ngay 100% từ axcela.english@gmail.com mà không gặp bất kỳ lỗi nào!',
            });
          } else {
            setSendResult({
              type: 'error',
              message: 'Đăng nhập Google thất bại hoặc bị hủy.',
              details: errStr,
            });
          }
          return;
        }
      } else {
        setSendResult({
          type: 'error',
          message: 'Chưa có token Gmail. Vui lòng bấm Sign in with Google trước.',
        });
        return;
      }
    }

    const activeToken = getGmailAccessToken();
    if (!activeToken) {
      setSendResult({
        type: 'error',
        message: 'Không tìm thấy access token sau khi đăng nhập. Hãy thử lại.',
      });
      return;
    }

    setIsSendingApi(true);
    setSendResult(null);

    try {
      const ccList = testCc
        .split(',')
        .map((e) => e.trim())
        .filter((e) => e.length > 0 && e.includes('@'));

      let attachmentHtml = '';
      let attachmentFilename = '';
      if (includeAttachment) {
        attachmentHtml = generateSelfContainedInteractiveReportHtml(
          student,
          selectedCheckpoint,
          reportUrl
        );
        attachmentFilename = `Axcela_Report_${student.studentId}_${selectedCheckpoint}.html`;
      }

      const res = await sendHtmlEmailViaGmail({
        accessToken: activeToken,
        fromEmail: 'axcela.english@gmail.com',
        toEmail: targetEmail,
        ccEmails: ccList,
        subject: `[TEST EMAIL] ${emailContent.subject}`,
        htmlBody: emailContent.htmlBody,
        attachmentFilename: includeAttachment ? attachmentFilename : undefined,
        attachmentHtml: includeAttachment ? attachmentHtml : undefined,
      });

      setSendResult({
        type: 'success',
        message: `ĐÃ GỬI TEST THÀNH CÔNG từ axcela.english@gmail.com đến ${targetEmail}!`,
        details: `Message ID: ${res.id}. Vui lòng mở hộp thư ${targetEmail} (kiểm tra cả mục Inbox lẫn Spam).`,
      });
    } catch (err: any) {
      setSendResult({
        type: 'error',
        message: 'Gửi qua Gmail API thất bại.',
        details: err?.message || String(err),
      });
    } finally {
      setIsSendingApi(false);
    }
  };

  const handleCopyContent = async () => {
    const full = `To: ${testRecipient.trim()}\nCc: ${testCc}\nSubject: [TEST EMAIL] ${plainTextContent.subject}\n\n${plainTextContent.body}`;
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="test-email-modal-title"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-100 text-sky-700">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="test-email-modal-title"
                className="font-display text-base font-extrabold text-[#182D4D]"
              >
                Kiểm Tra &amp; Thử Nghiệm Gửi Email (Test Email Gateway)
              </h2>
              <p className="text-xs text-slate-500">
                Thử nghiệm gửi email báo cáo thực tế từ hòm thư của Axcela đến email cá nhân của bạn.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Sender card */}
          <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-sky-900">
                  Người gửi (Sender):
                </span>
                <span className="font-mono-num font-extrabold text-sm text-[#182D4D]">
                  axcela.english@gmail.com
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  (Academic Team - Axcela Vietnam)
                </span>
              </div>

              {hasGmailToken ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  Đã kết nối Google API ({gmailUserEmail || 'axcela.english@gmail.com'})
                </span>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-amber-700 font-medium">
                    Chưa đăng nhập Google API
                  </span>
                  {onSignInGoogle && (
                    <GoogleSignInButton
                      onClick={onSignInGoogle}
                      disabled={isSigningInGmail || isSendingApi}
                      label={isSigningInGmail ? 'Đang xác thực...' : 'Liên kết ngay'}
                    />
                  )}
                </div>
              )}
            </div>
            <p className="text-[12px] text-slate-600 leading-relaxed">
              💡 <strong>Lưu ý:</strong> Để gửi ngầm tự động qua API, bạn chỉ cần bấm nút <em>Liên kết ngay</em> 1 lần để Google cấp quyền cho hòm thư <code className="text-slate-800 font-mono">axcela.english@gmail.com</code>. Hoặc bạn luôn có thể dùng nút <strong>Mở Gmail Web (1-Click)</strong> để gửi ngay lập tức mà không cần cấp quyền API.
            </p>
          </div>

          {/* Test Recipient Input Form */}
          <div className="space-y-4">
            <div>
              <label
                htmlFor="testRecipientInput"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                Email người nhận thử nghiệm (Test Recipient) <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <input
                  id="testRecipientInput"
                  type="email"
                  value={testRecipient}
                  onChange={(e) => setTestRecipient(e.target.value)}
                  placeholder="Nhập email cá nhân/công việc của bạn (VD: thaovo@axcelavietnam.com)"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Email nhận bài test. Bạn có thể gõ bất kỳ email nào bạn đang mở hộp thư để kiểm tra ngay kết quả hiển thị.
              </p>
            </div>

            <div>
              <label
                htmlFor="testCcInput"
                className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
              >
                CC thử nghiệm (Tùy chọn)
              </label>
              <input
                id="testCcInput"
                type="text"
                value={testCc}
                onChange={(e) => setTestCc(e.target.value)}
                placeholder="email1@axcela.com, email2@axcela.com"
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
              <span className="text-[10px] text-slate-400 block mt-0.5">
                Mặc định CC cho Academic Team để lưu bản sao lưu trữ.
              </span>
            </div>

            {/* Student & Milestone Picker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Chọn học viên mẫu để test:
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                >
                  {students.slice(0, 15).map((st) => (
                    <option key={st.studentId} value={st.studentId}>
                      {st.studentId} · {st.fullName} ({st.level})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Mốc đánh giá (Checkpoint):
                </label>
                <select
                  value={selectedCheckpoint}
                  onChange={(e) => setSelectedCheckpoint(e.target.value as CheckpointKey)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                >
                  <option value="CP1">CP1 · Đầu khóa</option>
                  <option value="CP2">CP2 · Giữa khóa</option>
                  <option value="CP3">CP3 · Cuối khóa</option>
                </select>
              </div>
            </div>

            {/* Attachment checkbox */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="attachHtmlTest"
                checked={includeAttachment}
                onChange={(e) => setIncludeAttachment(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
              />
              <label
                htmlFor="attachHtmlTest"
                className="text-xs text-slate-700 font-medium cursor-pointer inline-flex items-center gap-1.5"
              >
                <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                Đính kèm file báo cáo tương tác tự chạy (
                <span className="font-mono text-slate-900 font-semibold">
                  Axcela_Report_{student.studentId}_{selectedCheckpoint}.html
                </span>
                )
              </label>
            </div>
          </div>

          {/* Feedback / Send Status Alert */}
          {sendResult && (
            <div
              className={`rounded-xl p-4 border text-xs sm:text-sm ${
                sendResult.type === 'success'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : sendResult.type === 'error'
                  ? 'bg-rose-50 border-rose-300 text-rose-900'
                  : 'bg-sky-50 border-sky-300 text-sky-900'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {sendResult.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : sendResult.type === 'error' ? (
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                ) : (
                  <Sparkles className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold">{sendResult.message}</div>
                  {sendResult.details && (
                    <div className="mt-1 font-normal opacity-90 leading-relaxed font-mono-num">
                      {sendResult.details}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Preview Box */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2 text-xs">
            <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
              Nội dung tiêu đề email sẽ gửi:
            </div>
            <div className="font-semibold text-slate-900 bg-white p-2.5 rounded-lg border border-slate-200">
              [TEST EMAIL] {emailContent.subject}
            </div>
            <div className="text-[11px] text-slate-500">
              Link xem báo cáo online:{' '}
              <a
                href={reportUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sky-600 underline font-mono-num"
              >
                {reportUrl}
              </a>
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4 bg-slate-50">
          <button
            type="button"
            onClick={handleCopyContent}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shadow-xs transition-colors"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>{copied ? 'Đã sao chép' : 'Chép nội dung'}</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Đóng
            </button>

            {/* 1-Click Web Compose Test */}
            <button
              type="button"
              onClick={handleOpenGmailWeb}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
              title="Mở tab Gmail Web với toàn bộ thông tin test điền sẵn"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Mở Gmail Web gửi thử (1-Click)</span>
            </button>

            {/* Direct Background API Test */}
            <button
              type="button"
              disabled={isSendingApi}
              onClick={handleSendViaGmailApi}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
              title="Gửi trực tiếp qua Gmail API ngầm với file đính kèm"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {isSendingApi
                  ? 'Đang gửi test qua API...'
                  : hasGmailToken
                  ? 'Gửi ngầm qua Gmail API'
                  : 'Đăng nhập & Gửi qua Gmail API'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

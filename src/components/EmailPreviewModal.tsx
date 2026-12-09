import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Mail, Paperclip, PenTool, Send, Sparkles, X } from 'lucide-react';
import {
  CustomizedOutreach,
  HonorificOption,
  ReportRecord,
  StudentRecord,
} from '../types/lj';
import {
  buildEmailHtmlPreview,
  buildEmailPlainText,
  buildGmailComposeUrl,
  cleanStudentFullName,
  inferHonorific,
  ReportLanguage,
} from '../utils/formatters';
import { fineTuneFieldWithGemini } from '../services/portalEditService';
import { GoogleSignInButton } from './GoogleSignInButton';

interface EmailPreviewModalProps {
  student: StudentRecord;
  report: ReportRecord;
  reportUrl: string;
  toEmail: string;
  ccEmails: string[];
  gmailUserEmail?: string | null;
  hasGmailToken?: boolean;
  isSigningInGmail?: boolean;
  customized?: CustomizedOutreach;
  honorific?: HonorificOption;
  isSending: boolean;
  onSignInGoogle?: () => Promise<void>;
  onClose: () => void;
  onConfirmSend: (viaGmail: boolean, overrideTo?: string, overrideCc?: string[], channel?: string) => void;
}

export const EmailPreviewModal: React.FC<EmailPreviewModalProps> = ({
  student,
  report,
  reportUrl,
  toEmail: initialToEmail,
  ccEmails: initialCcEmails,
  gmailUserEmail,
  hasGmailToken,
  isSigningInGmail,
  customized,
  honorific,
  isSending,
  onSignInGoogle,
  onClose,
  onConfirmSend,
}) => {
  const [toEmail, setToEmail] = React.useState(initialToEmail);
  const [ccInput, setCcInput] = React.useState(initialCcEmails.join(', '));
  const [isEditingRecipients, setIsEditingRecipients] = React.useState(false);
  const [copied, setCopied] = useState(false);
  const [forceFresh, setForceFresh] = useState(false);
  const [lang, setLang] = useState<ReportLanguage>('bilingual');
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [isFineTuningEmail, setIsFineTuningEmail] = useState(false);
  const [emailDraftSaved, setEmailDraftSaved] = useState(false);

  const cleanFullName = cleanStudentFullName(student.fullName);
  const autoHonorific = inferHonorific(cleanFullName, report.gender || student.gender);
  const explicitHonorific = honorific || report.honorific;
  const resolvedHonorific =
    explicitHonorific === 'Chị' && autoHonorific === 'Anh'
      ? 'Anh'
      : explicitHonorific || autoHonorific;

  const activeCustomized = forceFresh ? undefined : customized;

  const { subject: generatedSubject, htmlBody } = buildEmailHtmlPreview(
    student,
    report,
    reportUrl,
    activeCustomized,
    resolvedHonorific,
    lang
  );
  const generatedPlain = buildEmailPlainText(
    student,
    report,
    reportUrl,
    activeCustomized,
    resolvedHonorific,
    lang
  );

  const emailDraftKey = `axcela_email_inline_draft_${report.reportId}_${lang}`;
  const [customSubject, setCustomSubject] = useState<string>('');
  const [customBody, setCustomBody] = useState<string>('');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(emailDraftKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        setCustomSubject(parsed.subject || generatedSubject);
        setCustomBody(parsed.body || generatedPlain.body);
        return;
      }
    } catch {}
    setCustomSubject(generatedSubject);
    setCustomBody(generatedPlain.body);
  }, [emailDraftKey, generatedSubject, generatedPlain.body]);

  const saveEmailDraft = (nextSub: string, nextBody: string) => {
    setCustomSubject(nextSub);
    setCustomBody(nextBody);
    try {
      localStorage.setItem(
        emailDraftKey,
        JSON.stringify({ subject: nextSub, body: nextBody, updatedAt: new Date().toISOString() })
      );
      setEmailDraftSaved(true);
      setTimeout(() => setEmailDraftSaved(false), 1800);
    } catch {}
  };

  const effectiveSubject = customSubject || generatedSubject;
  const effectivePlainBody = customBody || generatedPlain.body;
  const hasCustomEmailEdit =
    customSubject.trim() !== generatedSubject.trim() ||
    customBody.trim() !== generatedPlain.body.trim();

  const handleFineTuneEmailBody = async () => {
    setIsFineTuningEmail(true);
    try {
      const refined = await fineTuneFieldWithGemini({
        text: effectivePlainBody,
        fieldLabel: 'Email gửi học viên',
        studentName: cleanFullName,
        honorific: resolvedHonorific,
        lang: lang === 'en' ? 'en' : 'vi',
        level: student.level,
        checkpoint: report.checkpoint,
      });
      saveEmailDraft(effectiveSubject, refined);
    } catch {
      // ignore
    } finally {
      setIsFineTuningEmail(false);
    }
  };

  const parsedCcEmails = React.useMemo(() => {
    return ccInput
      .split(',')
      .map((e) => e.trim())
      .filter((e) => e.length > 0 && e.includes('@'));
  }, [ccInput]);

  const handleSend = (viaGmail: boolean) => {
    onConfirmSend(viaGmail, toEmail.trim(), parsedCcEmails);
  };

  const handleOpenGmailWeb = () => {
    if (!toEmail.trim()) {
      setIsEditingRecipients(true);
      return;
    }
    const composeUrl = buildGmailComposeUrl({
      to: toEmail.trim(),
      cc: parsedCcEmails,
      subject: effectiveSubject,
      body: effectivePlainBody,
    });
    window.open(composeUrl, '_blank');
    onConfirmSend(false, toEmail.trim(), parsedCcEmails, 'Gmail Web Compose');
  };

  const handleCopyEmailText = async () => {
    const fullText = `To: ${toEmail.trim()}\nCc: ${parsedCcEmails.join(', ')}\nSubject: ${effectiveSubject}\n\n${effectivePlainBody}`;
    try {
      await navigator.clipboard.writeText(fullText);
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
      aria-labelledby="email-preview-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-sky-600" />
            <h2 id="email-preview-title" className="font-display text-sm font-bold text-slate-900">
              Email Output Preview · {resolvedHonorific} {cleanFullName}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {/* Language Switch Song ngữ / VI / EN */}
            <div
              className="inline-flex items-center rounded-lg border border-slate-300 bg-white p-0.5 text-[11px] font-bold shadow-xs"
              role="group"
              aria-label="Email language toggle"
            >
              <button
                type="button"
                onClick={() => setLang('bilingual')}
                className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                  lang === 'bilingual'
                    ? 'bg-[#182D4D] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Gửi kèm cả bản Tiếng Việt (học viên) & English Version (GV nước ngoài CC)"
              >
                🇻🇳+🇬🇧 Song ngữ
              </button>
              <button
                type="button"
                onClick={() => setLang('vi')}
                className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                  lang === 'vi'
                    ? 'bg-[#182D4D] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                🇻🇳 VI
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2 py-0.5 rounded-md cursor-pointer transition-colors ${
                  lang === 'en'
                    ? 'bg-[#182D4D] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                🇬🇧 EN
              </button>
            </div>
            <button
              type="button"
              onClick={() => setIsEditingEmail((prev) => !prev)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold cursor-pointer transition-colors border ${
                isEditingEmail
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300'
              }`}
              title="Sửa trực tiếp Tiêu đề & Nội dung Email ngay tại đây (tự động lưu)"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{isEditingEmail ? 'Đang sửa Email' : 'Sửa trực tiếp'}</span>
            </button>
            {customized && lang !== 'en' && (
              <button
                type="button"
                onClick={() => setForceFresh((prev) => !prev)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  forceFresh
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'
                }`}
                title={forceFresh ? 'Bấm để dùng lại bản AI/tuỳ chỉnh ban đầu' : 'Bấm để nạp lại bản mẫu chuẩn mới nhất của Axcela'}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>{forceFresh ? 'Đang dùng chuẩn mới nhất' : 'Làm mới theo chuẩn mới'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="border-b border-slate-200 px-5 py-3 text-xs space-y-1.5 bg-white">
          <div className="flex gap-2 items-center justify-between">
            <div className="flex gap-2 min-w-0">
              <span className="font-semibold text-slate-500 w-24 shrink-0">From (Gmail):</span>
              <span className={`font-mono-num font-semibold truncate ${hasGmailToken ? 'text-emerald-700' : 'text-slate-700'}`}>
                {hasGmailToken && gmailUserEmail
                  ? `${gmailUserEmail} (Connected)`
                  : 'axcela.english@gmail.com (Chưa đăng nhập Gmail)'}
              </span>
            </div>
            {!hasGmailToken && onSignInGoogle && (
              <GoogleSignInButton
                onClick={() => onSignInGoogle()}
                disabled={isSigningInGmail || isSending}
                label={isSigningInGmail ? 'Đang kết nối...' : 'Sign in with Google'}
              />
            )}
          </div>
          <div className="flex gap-2 items-center justify-between">
            <div className="flex gap-2 items-center flex-1 min-w-0">
              <span className="font-semibold text-slate-500 w-24 shrink-0">To (Học viên):</span>
              {isEditingRecipients ? (
                <input
                  type="email"
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                  className="flex-1 px-2 py-1 text-xs border border-slate-300 rounded font-medium text-slate-900 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                  placeholder="email@example.com"
                />
              ) : (
                <span className="text-slate-900 font-medium">{toEmail || 'Chưa có email học viên'}</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsEditingRecipients(true);
                  if (!toEmail.includes('test')) {
                    setToEmail('');
                  }
                }}
                className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-300 transition-colors cursor-pointer"
                title="Thay đổi người nhận thành email của bạn để gửi thử"
              >
                Gửi thử đến email của tôi
              </button>
              <button
                type="button"
                onClick={() => setIsEditingRecipients(!isEditingRecipients)}
                className="text-[11px] font-semibold text-sky-600 hover:text-sky-800 underline cursor-pointer"
              >
                {isEditingRecipients ? 'Xong' : 'Sửa người nhận / CC'}
              </button>
            </div>
          </div>
          <div className="flex gap-2 items-start">
            <span className="font-semibold text-slate-500 w-24 shrink-0 mt-0.5">CC (GV/Coach):</span>
            {isEditingRecipients ? (
              <div className="flex-1 space-y-1">
                <input
                  type="text"
                  value={ccInput}
                  onChange={(e) => setCcInput(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-slate-300 rounded text-slate-700 bg-white focus:outline-none focus:ring-1 focus:ring-sky-500"
                  placeholder="gv@axcela.com, coach@axcela.com, academicteam@axcelavietnam.com"
                />
                <span className="text-[10px] text-slate-400 block">
                  Phân cách bằng dấu phẩy (,). Hệ thống tự điền email Giáo viên &amp; Coach phân công.
                </span>
              </div>
            ) : (
              <div className="flex-1 flex flex-wrap gap-1.5 items-center">
                {parsedCcEmails.length > 0 ? (
                  parsedCcEmails.map((email, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-mono"
                    >
                      <Mail className="w-2.5 h-2.5 text-slate-400" />
                      {email}
                    </span>
                  ))
                ) : (
                  <span className="text-slate-400 italic">academicteam@axcelavietnam.com</span>
                )}
              </div>
            )}
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold text-slate-500 w-24 shrink-0">Subject:</span>
            {isEditingEmail ? (
              <input
                type="text"
                value={effectiveSubject}
                onChange={(e) => saveEmailDraft(e.target.value, effectivePlainBody)}
                className="flex-1 px-2 py-1 text-xs border border-amber-400 rounded font-semibold text-slate-900 bg-amber-50/40 focus:bg-white focus:outline-none"
              />
            ) : (
              <span className="text-slate-900 font-semibold">{effectiveSubject}</span>
            )}
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold text-slate-500 w-24 shrink-0">Report URL:</span>
            <a
              href={`${reportUrl}${reportUrl.includes('?') ? '&' : '?'}admin=1`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sky-700 hover:underline font-mono-num truncate inline-flex items-center gap-1"
              title="Mở trực tiếp Portal thật với quyền Admin Edit"
            >
              <span>{reportUrl}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          </div>
          <div className="flex gap-2 items-center">
            <span className="font-semibold text-slate-500 w-24 shrink-0">Attachment:</span>
            <span className="inline-flex items-center gap-1.5 text-slate-700 font-mono-num">
              <Paperclip className="w-3.5 h-3.5 text-slate-400" />
              {student.studentId}_{report.checkpoint}_Axcela_Report.html
            </span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto bg-slate-100 p-4">
          {isEditingEmail ? (
            <div className="bg-white rounded-xl border border-amber-300 p-4 space-y-2.5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800">
                  Chỉnh sửa trực tiếp nội dung Email (tự động lưu · áp dụng ngay khi Chép hoặc Mở Gmail)
                </span>
                <div className="flex items-center gap-2">
                  {emailDraftSaved && (
                    <span className="text-[11px] font-semibold text-emerald-700">✓ Đã tự lưu</span>
                  )}
                  <button
                    type="button"
                    onClick={handleFineTuneEmailBody}
                    disabled={isFineTuningEmail}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className={`w-3 h-3 ${isFineTuningEmail ? 'animate-spin' : ''}`} />
                    <span>{isFineTuningEmail ? 'Đang fine-tune...' : '✨ Gemini Fine-tune'}</span>
                  </button>
                  {hasCustomEmailEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        localStorage.removeItem(emailDraftKey);
                        setCustomSubject(generatedSubject);
                        setCustomBody(generatedPlain.body);
                      }}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                    >
                      Khôi phục bản gốc
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={16}
                value={effectivePlainBody}
                onChange={(e) => saveEmailDraft(effectiveSubject, e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-3 text-xs font-sans text-slate-900 leading-relaxed focus:border-emerald-500 focus:outline-none"
              />
            </div>
          ) : (
            <div dangerouslySetInnerHTML={{ __html: htmlBody }} />
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-5 py-3.5 bg-slate-50">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyEmailText}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shadow-xs transition-colors"
              title="Sao chép toàn bộ tiêu đề, người nhận, CC và nội dung email"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>{copied ? 'Đã sao chép' : 'Chép nội dung'}</span>
            </button>

            <button
              type="button"
              disabled={isSending || !toEmail.trim()}
              onClick={() => handleSend(false)}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 text-xs font-semibold text-slate-700 cursor-pointer shadow-xs transition-colors"
              title="Gửi email tự động qua Apps Script backend"
            >
              Gửi qua Apps Script
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Đóng
            </button>

            {/* 1-Click Open Gmail Web Compose: 100% Guaranteed to work on any machine */}
            <button
              type="button"
              disabled={!toEmail.trim()}
              onClick={handleOpenGmailWeb}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-xs font-bold text-white shadow-sm cursor-pointer transition-colors"
              title="Mở thẳng tab soạn thư Gmail của bạn với To, CC, Tiêu đề và Nội dung sẵn sàng"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Mở Gmail gửi ngay (1-Click)</span>
            </button>

            {/* Direct Gmail API sending if token is connected */}
            {hasGmailToken && (
              <button
                type="button"
                disabled={isSending || !toEmail.trim()}
                onClick={() => handleSend(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 text-xs font-bold text-white shadow-sm cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isSending ? 'Đang gửi...' : 'Gửi ngầm qua Gmail API'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

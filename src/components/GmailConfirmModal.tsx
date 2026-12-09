import React from 'react';
import { AlertCircle, Mail, Send, X } from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';

export interface PendingEmailDispatchItem {
  reportId: string;
  fullName: string;
  checkpoint: string;
  toEmail: string;
  ccEmails: string[];
  subject: string;
}

interface GmailConfirmModalProps {
  items: PendingEmailDispatchItem[];
  gmailUserEmail: string | null;
  hasGmailToken: boolean;
  isSigningIn: boolean;
  isSending: boolean;
  hasGasFallback: boolean;
  onSignInGoogle: () => Promise<void>;
  onConfirmGmailSend: () => Promise<void>;
  onConfirmGasSend: () => Promise<void>;
  onClose: () => void;
}

export const GmailConfirmModal: React.FC<GmailConfirmModalProps> = ({
  items,
  gmailUserEmail,
  hasGmailToken,
  isSigningIn,
  isSending,
  hasGasFallback,
  onSignInGoogle,
  onConfirmGmailSend,
  onConfirmGasSend,
  onClose,
}) => {
  if (items.length === 0) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gmail-confirm-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
          <div className="flex items-center gap-2">
            <Mail className="w-4 h-4 text-sky-600" />
            <h2 id="gmail-confirm-title" className="font-display text-sm font-bold text-slate-900">
              Xác nhận gửi {items.length} Email Learning Journey
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
            aria-label="Đóng hộp thoại xác nhận"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Sender Gmail Status */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs space-y-0.5">
              <div className="font-semibold text-slate-800">
                Tài khoản Gmail gửi đi:
              </div>
              {hasGmailToken && gmailUserEmail ? (
                <div className="font-mono-num text-emerald-700 font-semibold">
                  {gmailUserEmail} (Đã kết nối Gmail trực tiếp)
                </div>
              ) : (
                <div className="text-slate-600">
                  Đăng nhập <span className="font-mono-num font-semibold">axcela.english@gmail.com</span> để gửi trực tiếp qua Gmail.
                </div>
              )}
            </div>

            {!hasGmailToken && (
              <GoogleSignInButton
                onClick={onSignInGoogle}
                disabled={isSigningIn || isSending}
                label={isSigningIn ? 'Đang kết nối...' : 'Sign in with Google'}
              />
            )}
          </div>

          {!hasGmailToken && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Bấm <strong>Sign in with Google</strong> (chọn <span className="font-mono-num">axcela.english@gmail.com</span>) để gửi thẳng từ hộp thư Gmail của bạn, kèm chữ ký Academic Team & file đính kèm HTML.
              </span>
            </div>
          )}

          {/* Affected Recipients List */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-700">
              Danh sách người nhận ({items.length} học viên):
            </div>
            <div className="rounded-lg border border-slate-200 divide-y divide-slate-200 max-h-60 overflow-y-auto text-xs">
              {items.map((item) => (
                <div key={item.reportId} className="px-3.5 py-2.5 space-y-0.5 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">
                      {item.fullName} ({item.checkpoint})
                    </span>
                    <span className="font-mono-num text-sky-700 font-medium">
                      To: {item.toEmail}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">
                    Subject: {item.subject}
                  </div>
                  {item.ccEmails.length > 0 && (
                    <div className="text-[11px] text-slate-500 font-mono-num truncate">
                      CC: {item.ccEmails.join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3 bg-slate-50">
          {hasGasFallback && !hasGmailToken ? (
            <button
              type="button"
              disabled={isSending}
              onClick={onConfirmGasSend}
              className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Gửi qua Apps Script
            </button>
          ) : (
            <span className="text-[11px] text-slate-500">
              Email kèm link báo cáo trực tuyến &amp; chữ ký Academic Team - Axcela Vietnam
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSending}
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={isSending || !hasGmailToken}
              onClick={onConfirmGmailSend}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-xs font-semibold text-white cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {isSending
                  ? 'Đang gửi Gmail...'
                  : `Xác nhận gửi ${items.length} Email via Gmail`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

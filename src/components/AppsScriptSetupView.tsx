import React, { useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  Globe,
  PlayCircle,
  Send,
  Sheet,
} from 'lucide-react';
import {
  FULL_CODE_GS_SCRIPT,
  MASTER_SHEET_URL,
  TEACHER_FEEDBACK_FORM_URL,
} from '../data/mockData';
import {
  getLarkWebhookUrl,
  setLarkWebhookUrl,
  testLarkNotification,
} from '../services/larkNotifier';

interface AppsScriptSetupViewProps {
  gasUrl: string;
  masterSheetId: string;
  portalBaseUrl: string;
  onChangeGasUrl: (url: string) => void;
  onChangeMasterSheetId: (id: string) => void;
  onChangePortalBaseUrl: (url: string) => void;
  onSavePortalBaseUrl: () => void;
  onSaveAndTest: () => Promise<void>;
  isTesting: boolean;
}

export const AppsScriptSetupView: React.FC<AppsScriptSetupViewProps> = ({
  gasUrl,
  masterSheetId,
  portalBaseUrl,
  onChangeGasUrl,
  onChangeMasterSheetId,
  onChangePortalBaseUrl,
  onSavePortalBaseUrl,
  onSaveAndTest,
  isTesting,
}) => {
  const [copied, setCopied] = useState(false);
  const [larkWebhook, setLarkWebhook] = useState(() => getLarkWebhookUrl());
  const [isTestingLark, setIsTestingLark] = useState(false);
  const [larkStatus, setLarkStatus] = useState<{ success: boolean; message: string } | null>(null);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(FULL_CODE_GS_SCRIPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveLark = () => {
    setLarkWebhookUrl(larkWebhook);
    setLarkStatus({ success: true, message: 'Đã lưu Lark Webhook URL vào cài đặt trình duyệt!' });
    setTimeout(() => setLarkStatus(null), 3000);
  };

  const handleTestLark = async () => {
    if (!larkWebhook.trim()) {
      setLarkStatus({ success: false, message: 'Vui lòng dán Lark Webhook URL trước khi thử!' });
      return;
    }
    setLarkWebhookUrl(larkWebhook);
    setIsTestingLark(true);
    setLarkStatus(null);
    const res = await testLarkNotification(larkWebhook);
    setIsTestingLark(false);
    setLarkStatus(res);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900">
              Master Sheet, Teacher's Feedback &amp; Report Link Setup
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Kết nối trực tiếp với Master Sheet (<code className="font-mono-num">Master</code>,{' '}
              <code className="font-mono-num">Teacher's Feedback</code>,{' '}
              <code className="font-mono-num">Student</code>,{' '}
              <code className="font-mono-num">Emails</code>), tùy chỉnh domain cổng học viên Axcela và triển khai Apps Script.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={MASTER_SHEET_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800"
            >
              <Sheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Open Master Sheet</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
            <a
              href={TEACHER_FEEDBACK_FORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800"
              title="Mở tab Teacher's Feedback trong Master Sheet (gid=1986501619)"
            >
              <Sheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Open Teacher's Feedback Sheet</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>
          </div>
        </div>

        {/* Branded Portal Domain + Master Sheet ID */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
            <label
              htmlFor="portalBaseDomainInput"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <Globe className="w-3.5 h-3.5 text-sky-600" />
              <span>Branded Domain (Tên miền báo cáo học viên)</span>
            </label>
            <div className="flex gap-2">
              <input
                id="portalBaseDomainInput"
                type="url"
                value={portalBaseUrl}
                onChange={(e) => onChangePortalBaseUrl(e.target.value)}
                placeholder="https://report.axcelavietnam.com"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-num text-slate-900 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={onSavePortalBaseUrl}
                className="rounded-lg bg-slate-900 hover:bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer shrink-0"
              >
                Save Domain
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Link báo cáo sẽ có dạng gọn sạch: <code className="font-mono-num">/axcela-report/C-2600619-CP3</code> (không chứa <code className="font-mono-num">?id=</code>). Khi gắn custom domain Axcela, thay domain ở ô trên để link gửi học viên hoàn toàn mang thương hiệu Axcela.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
            <label
              htmlFor="masterSheetIdInput"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
            >
              <Sheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Connected Master Google Sheet ID</span>
            </label>
            <input
              id="masterSheetIdInput"
              type="text"
              value={masterSheetId}
              onChange={(e) => onChangeMasterSheetId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-num text-slate-900 focus:border-sky-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Tự động đọc đồng thời 5 tab: <strong>Master</strong> (tiến độ), <strong>Teacher's Feedback</strong> (điểm + nhận xét GV), <strong>Student</strong> (email HV), <strong>Emails</strong> (giới tính Nam/Nữ + CC1/CC2), <strong>Project Tracking</strong>.
            </p>
          </div>
        </div>

        {/* GAS_API_URL Tester */}
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
          <label
            htmlFor="setupGasUrl"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Active Apps Script Web App URL (`GAS_API_URL` for MailApp Two-Way Dispatch)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="setupGasUrl"
              type="url"
              value={gasUrl}
              onChange={(e) => onChangeGasUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono-num text-slate-900 focus:border-sky-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={isTesting}
              onClick={onSaveAndTest}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:bg-slate-400 text-xs font-semibold text-white transition-colors cursor-pointer shrink-0"
            >
              <PlayCircle className="w-4 h-4" />
              <span>{isTesting ? 'Syncing Sheet...' : 'Sync Master Sheet & Test'}</span>
            </button>
          </div>
        </div>

        {/* Lark & Notification Webhook Configuration */}
        <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-sky-600 text-white">
                <Bell className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-xs font-bold text-sky-950">
                  Thông Báo Tức Thì Qua Lark Bot / Email Khi Có Đánh Giá Mới
                </h3>
                <p className="text-[11px] text-slate-600">
                  Nhận tin nhắn vào nhóm chat Lark hoặc Gmail của team ngay khi GV vừa submit — không bỏ sót bài.
                </p>
              </div>
            </div>
            <span className="self-start sm:self-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
              Khuyên dùng cho Điều Phối
            </span>
          </div>

          <div className="space-y-2 pt-1">
            <label className="block text-xs font-semibold text-slate-700">
              Lark Group Bot Webhook URL
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={larkWebhook}
                onChange={(e) => setLarkWebhook(e.target.value)}
                placeholder="https://open.larksuite.com/open-apis/bot/v2/hook/xxxx-xxxx-xxxx"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSaveLark}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Lưu Webhook
              </button>
              <button
                type="button"
                disabled={isTestingLark}
                onClick={handleTestLark}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:bg-slate-400 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{isTestingLark ? 'Đang gửi...' : 'Gửi thử tin nhắn test lên Lark'}</span>
              </button>
            </div>
            {larkStatus && (
              <div
                className={`text-xs px-3 py-1.5 rounded-lg font-medium ${
                  larkStatus.success
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-rose-100 text-rose-900'
                }`}
              >
                {larkStatus.message}
              </div>
            )}
          </div>

          <div className="rounded-lg bg-white border border-slate-200 p-3 space-y-1.5 text-[11px] text-slate-600">
            <div className="font-bold text-slate-800">
              💡 Cách nhận thông báo 24/7 (kể cả khi không mở trang web):
            </div>
            <ul className="list-disc list-inside space-y-1 pl-1">
              <li>
                <strong>Tập trung 100% vào tab "Teacher's Feedback":</strong> Hệ thống chỉ kích hoạt thông báo khi có đánh giá mới tại đúng tab <code>Teacher's Feedback</code> (gid <code>1986501619</code>). Mọi chỉnh sửa ở các tab khác như <code>Master</code>, <code>Student</code>, <code>Emails</code>, <code>Project Tracking</code> đều được tự động bỏ qua, không gây thông báo rác.
              </li>
              <li>
                <strong>Báo qua Lark Bot:</strong> Trong group Lark của team, chọn <em>Cài đặt nhóm → Bots → Add Bot → Custom Bot</em>. Copy link Webhook dán vào ô trên và vào <code>CONFIG.LARK_WEBHOOK_URL</code> trong file <code>Code.gs</code>.
              </li>
              <li>
                <strong>Báo qua Gmail:</strong> Trong file <code>Code.gs</code> bên dưới, điền email nhận thông báo vào <code>CONFIG.ALERT_EMAIL_RECIPIENT = 'academicteam@axcelavietnam.com'</code>.
              </li>
              <li>
                <strong>So sánh với Zalo:</strong> Lark Bot hoàn toàn miễn phí, tạo bot trong 1 phút và thông báo tức thì lên điện thoại/máy tính của cả team. Zalo không hỗ trợ mở Webhook tự do mà bắt buộc dùng Zalo Doanh Nghiệp (OA) có kiểm duyệt mẫu và trả phí theo lượt gửi.
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Self-Contained Code.gs Viewer */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50">
          <div className="flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-slate-700" />
            <span className="font-mono-num text-xs font-bold text-slate-800">
              Code.gs (Complete Backend REST + Sheet + Drive + Teacher/Coach CC Automation)
            </span>
          </div>
          <button
            type="button"
            onClick={handleCopyCode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-xs font-semibold text-white transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied Code.gs' : 'Copy Code.gs'}</span>
          </button>
        </div>
        <pre className="max-h-[460px] overflow-auto bg-slate-950 p-5 text-[11px] leading-relaxed text-slate-200 font-mono-num">
          <code>{FULL_CODE_GS_SCRIPT}</code>
        </pre>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { KeyRound, Lock, ShieldAlert, X } from 'lucide-react';
import { TeamMember } from '../services/supabaseClient';

interface PinVerifyModalProps {
  isOpen: boolean;
  member: TeamMember | null;
  onSuccess: () => void;
  onClose: () => void;
}

export const PinVerifyModal: React.FC<PinVerifyModalProps> = ({
  isOpen,
  member,
  onSuccess,
  onClose,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !member) return null;

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const correctPin = member.pin || '1234';

    if (pinInput.trim() === correctPin.trim()) {
      setError(null);
      setPinInput('');
      onSuccess();
    } else {
      setError('Mã PIN không chính xác. Vui lòng kiểm tra lại!');
    }
  };

  const isThao = member.id === 'member_thao' || member.name.toLowerCase().includes('thảo');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-sky-600" />
            <h3 className="font-display text-sm font-bold text-[#182D4D]">
              Xác thực danh tính điều phối
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleVerify} className="p-5 space-y-4">
          <div className="text-center space-y-1">
            <div className="inline-flex p-3 rounded-2xl bg-sky-50 text-sky-700 mb-1">
              <KeyRound className="w-6 h-6" />
            </div>
            <h4 className="font-display text-base font-extrabold text-[#182D4D]">
              {member.name}
            </h4>
            <div className="flex items-center justify-center gap-1.5">
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                  member.role === 'admin'
                    ? 'bg-rose-100 text-rose-800 border border-rose-200'
                    : 'bg-sky-100 text-sky-800 border border-sky-200'
                }`}
              >
                {member.role === 'admin' ? '🛡️ Admin chính' : '👤 Điều phối viên'}
              </span>
              <span className="text-xs text-slate-500 font-mono">{member.email}</span>
            </div>
          </div>

          <div>
            <label
              htmlFor="memberPinInput"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1 text-center"
            >
              Nhập mã PIN bảo mật
            </label>
            <input
              id="memberPinInput"
              type="password"
              maxLength={8}
              autoFocus
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                if (error) setError(null);
              }}
              placeholder="••••"
              className="w-full text-center tracking-[0.5em] text-xl font-bold font-mono py-2.5 px-4 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 bg-slate-50"
            />
            {error && (
              <p className="mt-1.5 text-xs text-rose-600 font-semibold text-center flex items-center justify-center gap-1">
                <ShieldAlert className="w-3.5 h-3.5" />
                {error}
              </p>
            )}
            <p className="mt-2 text-[11px] text-slate-400 text-center leading-relaxed">
              {isThao
                ? 'Mã PIN mặc định ban đầu của Admin Thảo là 2026 (bạn có thể đổi mã mới bất kỳ lúc nào).'
                : 'Mã PIN mặc định ban đầu là 1234.'}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={!pinInput.trim()}
              className="px-4 py-2 rounded-lg bg-sky-700 hover:bg-sky-800 disabled:bg-slate-300 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
            >
              Xác nhận
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

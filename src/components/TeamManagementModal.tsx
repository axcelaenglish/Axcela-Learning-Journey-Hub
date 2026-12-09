import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  KeyRound,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  deleteTeamMember,
  saveTeamMember,
  TeamMember,
  TeamRole,
} from '../services/supabaseClient';

interface TeamManagementModalProps {
  isOpen: boolean;
  onClose: () => void;
  members: TeamMember[];
  currentMember: TeamMember;
  onMembersUpdated: () => void;
  onNotify: (tone: 'success' | 'warning' | 'error' | 'info', msg: string) => void;
}

export const TeamManagementModal: React.FC<TeamManagementModalProps> = ({
  isOpen,
  onClose,
  members,
  currentMember,
  onMembersUpdated,
  onNotify,
}) => {
  const [editingList, setEditingList] = useState<TeamMember[]>(members);
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<TeamRole>('coordinator');
  const [newPin, setNewPin] = useState('1234');
  const [isSaving, setIsSaving] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  React.useEffect(() => {
    setEditingList(members);
  }, [members]);

  if (!isOpen) return null;

  const isAdmin = currentMember.role === 'admin';

  const handleUpdateRole = async (memberId: string, role: TeamRole) => {
    const target = editingList.find((m) => m.id === memberId);
    if (!target) return;
    const updated = { ...target, role };
    setIsSaving(true);
    const success = await saveTeamMember(updated, currentMember.name);
    setIsSaving(false);
    if (success) {
      onNotify('success', `Đã cập nhật vai trò ${role} cho ${target.name}.`);
      onMembersUpdated();
    } else {
      onNotify('error', 'Lưu vào Supabase thất bại. Hãy chắc chắn bạn đã tạo bảng lj_team_members.');
    }
  };

  const handleFieldChange = (memberId: string, field: 'name' | 'email', value: string) => {
    setEditingList((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, [field]: value } : m))
    );
  };

  const handleSaveField = async (memberId: string, field: 'name' | 'email') => {
    const target = editingList.find((m) => m.id === memberId);
    if (!target) return;
    const original = members.find((m) => m.id === memberId);
    const trimmed = target[field].trim();
    if (!trimmed) {
      onNotify('warning', `${field === 'name' ? 'Họ tên' : 'Email'} không được để trống.`);
      if (original) {
        setEditingList((prev) =>
          prev.map((m) => (m.id === memberId ? { ...m, [field]: original[field] } : m))
        );
      }
      return;
    }
    if (original && original[field] === trimmed) {
      return;
    }

    const updated = { ...target, [field]: trimmed };
    setIsSaving(true);
    const success = await saveTeamMember(updated, currentMember.name);
    setIsSaving(false);
    if (success) {
      onNotify('success', `Đã cập nhật ${field === 'name' ? 'họ tên' : 'email'} của ${updated.name}.`);
      onMembersUpdated();
    } else {
      onNotify('error', 'Lưu thay đổi thất bại.');
    }
  };

  const handleUpdatePin = async (memberId: string, newPinVal: string) => {
    const target = editingList.find((m) => m.id === memberId);
    if (!target) return;
    const updated = { ...target, pin: newPinVal.trim() };
    setIsSaving(true);
    const success = await saveTeamMember(updated, currentMember.name);
    setIsSaving(false);
    if (success) {
      onNotify('success', `Đã đổi mã PIN cho ${target.name}.`);
      onMembersUpdated();
    }
  };

  const handleDelete = async (memberId: string, memberName: string) => {
    if (memberId === 'member_thao') {
      onNotify('warning', 'Không thể xóa tài khoản Admin chính của Thảo Võ.');
      return;
    }
    if (!window.confirm(`Bạn có chắc muốn xóa nhân sự "${memberName}" khỏi hệ thống điều phối?`)) {
      return;
    }
    setIsSaving(true);
    const success = await deleteTeamMember(memberId, currentMember.name);
    setIsSaving(false);
    if (success) {
      onNotify('success', `Đã xóa ${memberName} khỏi hệ thống.`);
      onMembersUpdated();
    }
  };

  const handleAddNewMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newEmail.trim()) {
      onNotify('warning', 'Vui lòng điền đầy đủ tên và email nhân sự.');
      return;
    }
    const id = `member_${Date.now()}`;
    const newMember: TeamMember = {
      id,
      name: newName.trim(),
      email: newEmail.trim(),
      role: newRole,
      pin: newPin.trim() || '1234',
      is_active: true,
    };

    setIsSaving(true);
    const success = await saveTeamMember(newMember, currentMember.name);
    setIsSaving(false);
    if (success) {
      onNotify('success', `Đã thêm thành viên mới: ${newMember.name} (${newRole}).`);
      setNewName('');
      setNewEmail('');
      setNewPin('1234');
      setIsAdding(false);
      onMembersUpdated();
    } else {
      onNotify('error', 'Thêm thành viên thất bại. Vui lòng kiểm tra kết nối Supabase.');
    }
  };

  const copySqlScript = async () => {
    const sql = `-- Tạo bảng phân quyền nhân sự trên Supabase
CREATE TABLE IF NOT EXISTS public.lj_team_members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'coordinator',
  pin TEXT NOT NULL DEFAULT '1234',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.lj_team_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow full access to lj_team_members" ON public.lj_team_members;
CREATE POLICY "Allow full access to lj_team_members" ON public.lj_team_members FOR ALL USING (true) WITH CHECK (true);
ALTER PUBLICATION supabase_realtime ADD TABLE public.lj_team_members;

INSERT INTO public.lj_team_members (id, name, email, role, pin, is_active)
VALUES 
  ('member_thao', 'Thảo Võ', 'thaovo@axcelavietnam.com', 'admin', '2026', true),
  ('member_thang', 'Thắng NT', 'thang.nt@axcelavietnam.com', 'coordinator', '1234', true),
  ('member_nhi', 'Nhi NT', 'nhi.nt@axcelavietnam.com', 'coordinator', '1234', true),
  ('member_quyen', 'Quyên NM', 'quyen.nm@axcelavietnam.com', 'coordinator', '1234', true),
  ('member_hang', 'Hằng NT', 'hang.nt@axcelavietnam.com', 'coordinator', '1234', true)
ON CONFLICT (id) DO NOTHING;`;

    await navigator.clipboard.writeText(sql);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
    onNotify('info', 'Đã sao chép mã SQL tạo bảng lj_team_members.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-rose-100 text-rose-700">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-[#182D4D]">
                Quản Lý Tài Khoản Điều Phối &amp; Phân Quyền (Team &amp; Roles)
              </h2>
              <p className="text-xs text-slate-500">
                Thảo Võ (Admin chính) có toàn quyền chỉnh sửa trực tiếp Tên, Email, Vai trò, phân quyền Admin và đổi mã PIN bảo mật.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Admin status banner */}
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <span className="p-1.5 rounded-lg bg-rose-600 text-white">
                <UserCheck className="w-4 h-4" />
              </span>
              <div>
                <div className="text-xs font-bold text-rose-950">
                  Tài khoản hiện tại: {currentMember.name} ({currentMember.role === 'admin' ? 'Super Admin' : 'Coordinator'})
                </div>
                <div className="text-[11px] text-slate-600">
                  {isAdmin
                    ? 'Bạn có toàn quyền sửa trực tiếp Tên, Email, đổi vai trò, cấp quyền Admin và đặt mã PIN cho các nhân sự.'
                    : 'Chỉ Admin mới có quyền thay đổi thông tin và phân quyền tài khoản khác.'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={copySqlScript}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-rose-300 text-rose-800 hover:bg-rose-50 shadow-xs cursor-pointer"
              title="Sao chép SQL để chạy trên Supabase nếu bảng chưa tạo"
            >
              {copiedSql ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-rose-600" />}
              <span>{copiedSql ? 'Đã chép SQL' : 'Chép SQL tạo bảng'}</span>
            </button>
          </div>

          {/* Members list table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-2">
                <Users className="w-4 h-4 text-sky-600" />
                <span>Danh sách nhân sự điều phối ({editingList.length})</span>
              </div>
              {isAdmin && !isAdding && (
                <button
                  type="button"
                  onClick={() => setIsAdding(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Thêm nhân sự mới</span>
                </button>
              )}
            </div>

            {/* Add new form */}
            {isAdding && (
              <form
                onSubmit={handleAddNewMember}
                className="rounded-xl border border-emerald-300 bg-emerald-50/40 p-4 space-y-3 animate-in fade-in"
              >
                <div className="text-xs font-bold text-emerald-900">
                  + Thêm điều phối viên hoặc Admin mới
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Họ và Tên *
                    </label>
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="VD: Minh Nhật"
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Email Axcela *
                    </label>
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="nhat.nm@axcelavietnam.com"
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Vai trò (Role)
                    </label>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as TeamRole)}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white font-semibold"
                    >
                      <option value="coordinator">Coordinator (Điều phối)</option>
                      <option value="admin">Admin (Toàn quyền như Thảo)</option>
                      <option value="viewer">Viewer (Chỉ xem)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Mã PIN ban đầu
                    </label>
                    <input
                      type="text"
                      maxLength={6}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white font-mono"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAdding(false)}
                    className="px-3 py-1.5 rounded border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
                  >
                    Lưu nhân sự
                  </button>
                </div>
              </form>
            )}

            {/* Table */}
            <div className="rounded-xl border border-slate-200 overflow-hidden shadow-xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                  <tr>
                    <th className="py-2.5 px-3.5">Họ và Tên</th>
                    <th className="py-2.5 px-3.5">Email tài khoản</th>
                    <th className="py-2.5 px-3.5">Phân quyền (Role)</th>
                    <th className="py-2.5 px-3.5">Mã PIN bảo mật</th>
                    <th className="py-2.5 px-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {editingList.map((m) => {
                    const isThao = m.id === 'member_thao';
                    return (
                      <tr key={m.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-2.5 px-3.5">
                          {isAdmin ? (
                            <input
                              type="text"
                              value={m.name}
                              onChange={(e) => handleFieldChange(m.id, 'name', e.target.value)}
                              onBlur={() => handleSaveField(m.id, 'name')}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              className="w-full px-2.5 py-1.5 font-bold text-slate-900 border border-slate-200 rounded-lg hover:border-sky-400 focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-100 transition-all text-xs bg-slate-50/60"
                              placeholder="Họ và tên..."
                              title="Nhấp để sửa tên (Enter hoặc nhấp ra ngoài để lưu)"
                            />
                          ) : (
                            <span className="font-bold text-slate-900 px-2 py-1 block">{m.name}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5">
                          {isAdmin ? (
                            <input
                              type="email"
                              value={m.email}
                              onChange={(e) => handleFieldChange(m.id, 'email', e.target.value)}
                              onBlur={() => handleSaveField(m.id, 'email')}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              className="w-full px-2.5 py-1.5 font-mono text-slate-700 border border-slate-200 rounded-lg hover:border-sky-400 focus:border-sky-500 focus:bg-white focus:ring-2 focus:ring-sky-100 transition-all text-xs bg-slate-50/60"
                              placeholder="email@axcelavietnam.com"
                              title="Nhấp để sửa email (Enter hoặc nhấp ra ngoài để lưu)"
                            />
                          ) : (
                            <span className="font-mono text-slate-600 px-2 py-1 block">{m.email}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5">
                          {isAdmin ? (
                            <select
                              value={m.role}
                              disabled={isThao}
                              onChange={(e) => handleUpdateRole(m.id, e.target.value as TeamRole)}
                              className={`px-2 py-1.5 rounded-lg text-xs font-bold border ${
                                m.role === 'admin'
                                  ? 'bg-rose-50 text-rose-900 border-rose-200'
                                  : m.role === 'coordinator'
                                  ? 'bg-sky-50 text-sky-900 border-sky-200'
                                  : 'bg-slate-50 text-slate-700 border-slate-200'
                              } ${isThao ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'}`}
                            >
                              <option value="admin">🛡️ Admin (Toàn quyền)</option>
                              <option value="coordinator">👤 Điều phối viên</option>
                              <option value="viewer">👁️ Chỉ xem (Viewer)</option>
                            </select>
                          ) : (
                            <span className="font-bold uppercase text-[11px] text-slate-700">
                              {m.role}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5">
                          {isAdmin ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                maxLength={6}
                                defaultValue={m.pin || '1234'}
                                onBlur={(e) => {
                                  if (e.target.value.trim() && e.target.value.trim() !== m.pin) {
                                    handleUpdatePin(m.id, e.target.value);
                                  }
                                }}
                                className="w-16 px-1.5 py-1 font-mono text-xs text-center border border-slate-300 rounded-lg bg-white font-bold"
                                title="Nhấp vào để đổi mã PIN bảo mật cho người này"
                              />
                              <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                            </div>
                          ) : (
                            <span className="font-mono text-slate-400">••••</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3.5 text-right">
                          {isAdmin && !isThao && (
                            <button
                              type="button"
                              onClick={() => handleDelete(m.id, m.name)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Xóa nhân sự này"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 px-6 py-3.5 bg-slate-50 flex items-center justify-between">
          <div className="text-xs text-slate-500">
            Mọi thay đổi về phân quyền và mã PIN sẽ được đồng bộ ngay lập tức qua Supabase Realtime.
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
          >
            Hoàn tất &amp; Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useMemo } from 'react';
import {
  Users,
  Search,
  Upload,
  FileText,
  CheckCircle2,
  X,
  Mail,
  Phone,
  GraduationCap,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Copy,
  Check,
} from 'lucide-react';
import {
  StaffAssignment,
  saveStaffDirectory,
  resetStaffDirectoryToDefault,
  parseDBeaverCsv,
} from '../services/staffDirectory';

interface StaffDirectoryModalProps {
  directory: StaffAssignment[];
  onUpdateDirectory: (newDirectory: StaffAssignment[]) => void;
  onClose: () => void;
}

export const StaffDirectoryModal: React.FC<StaffDirectoryModalProps> = ({
  directory,
  onUpdateDirectory,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'list' | 'import'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [csvInput, setCsvInput] = useState('');
  const [importPreview, setImportPreview] = useState<StaffAssignment[] | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  // Filtered list
  const filteredList = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return directory;
    return directory.filter((item) => {
      const sid = (item.studentId || '').toLowerCase();
      const sname = (item.studentName || '').toLowerCase();
      const clabel = (item.classLabel || '').toLowerCase();
      const hasTeacher = item.teachers.some(
        (t) => t.name.toLowerCase().includes(q) || t.email.toLowerCase().includes(q)
      );
      const hasCoach = item.coaches.some(
        (c) => c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q)
      );
      return sid.includes(q) || sname.includes(q) || clabel.includes(q) || hasTeacher || hasCoach;
    });
  }, [directory, searchQuery]);

  // Handle file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvInput(text);
      processPreview(text);
    };
    reader.readAsText(file);
  };

  const processPreview = (text: string) => {
    try {
      setImportError(null);
      const parsed = parseDBeaverCsv(text);
      if (parsed.length === 0) {
        setImportError('Không tìm thấy dữ liệu hợp lệ trong file. Vui lòng kiểm tra định dạng CSV từ DBeaver.');
        setImportPreview(null);
        return;
      }
      setImportPreview(parsed);
    } catch (err) {
      setImportError('Lỗi khi đọc file CSV: ' + (err instanceof Error ? err.message : String(err)));
      setImportPreview(null);
    }
  };

  const handleApplyImport = () => {
    if (!importPreview || importPreview.length === 0) return;

    // Merge with current directory: overwrite by ID or add new
    const map = new Map<string, StaffAssignment>();
    directory.forEach((item) => {
      const key = item.studentId || item.studentName || item.classLabel || '';
      if (key) map.set(key.toUpperCase(), item);
    });

    importPreview.forEach((imp) => {
      const key = imp.studentId || imp.studentName || imp.classLabel || '';
      if (key) {
        map.set(key.toUpperCase(), imp);
      }
    });

    const merged = Array.from(map.values());
    saveStaffDirectory(merged);
    onUpdateDirectory(merged);
    setImportPreview(null);
    setCsvInput('');
    setActiveTab('list');
  };

  const handleResetDefault = () => {
    if (confirm('Bạn có chắc chắn muốn đặt lại danh bạ phân công về 376 hồ sơ gốc từ DBeaver không?')) {
      const def = resetStaffDirectoryToDefault();
      onUpdateDirectory(def);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedEmail(text);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="staff-dir-modal-title"
    >
      <div className="w-full max-w-4xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-sky-50 via-teal-50/40 to-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-700 text-white flex items-center justify-center shadow-md shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="staff-dir-modal-title" className="font-display text-base font-bold text-slate-900">
                  Phân Công Giáo Viên &amp; Coach (DBeaver)
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-sky-600" />
                  {directory.length} học viên đã lập chỉ mục
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Tự động điền email CC của Giáo viên &amp; Coach khi gửi báo cáo hành trình học tập.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-800 transition-colors cursor-pointer"
            aria-label="Đóng cửa sổ"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Controls */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-2.5 bg-slate-50">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('list')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'list'
                  ? 'bg-sky-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              Danh sách phân công ({directory.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('import')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'import'
                  ? 'bg-sky-700 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Nhập file CSV / Dán DBeaver
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetDefault}
            className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer"
            title="Khôi phục lại dữ liệu gốc 376 học viên"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Khôi phục mặc định
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'list' ? (
          <div className="flex-1 overflow-hidden flex flex-col p-6 space-y-4">
            {/* Search Bar */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm theo Mã học viên, Tên học viên, Tên Giáo viên, Coach hoặc Email..."
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
              />
            </div>

            {/* Table Container */}
            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 font-semibold sticky top-0 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Học viên</th>
                    <th className="px-4 py-2.5">Giáo viên phụ trách (CC 1)</th>
                    <th className="px-4 py-2.5">Coach 1-1 phụ trách (CC 2)</th>
                    <th className="px-4 py-2.5 text-right">Email CC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono-num">
                  {filteredList.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="text-center py-10 text-slate-400">
                        Không tìm thấy học viên nào phù hợp với từ khóa &ldquo;{searchQuery}&rdquo;.
                      </td>
                    </tr>
                  ) : (
                    filteredList.map((item, idx) => {
                      const t = item.teachers[0];
                      const c = item.coaches[0];
                      return (
                        <tr key={idx} className="hover:bg-sky-50/40 transition-colors">
                          <td className="px-4 py-3">
                            <div className="font-sans font-bold text-slate-900">
                              {item.studentName || item.classLabel}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              {item.studentId ? item.studentId : `(Lớp: ${item.classLabel})`}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            {t ? (
                              <div className="space-y-0.5 font-sans">
                                <div className="font-medium text-slate-800 flex items-center gap-1.5">
                                  <GraduationCap className="w-3.5 h-3.5 text-indigo-600" />
                                  {t.name}
                                </div>
                                <div className="text-[11px] text-slate-500 flex items-center gap-1">
                                  <Mail className="w-3 h-3 text-slate-400" />
                                  <span>{t.email}</span>
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Chưa chỉ định</span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {c ? (
                              <div className="space-y-0.5 font-sans">
                                <div className="font-medium text-slate-800 flex items-center gap-1.5">
                                  <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                                  {c.name}
                                </div>
                                <div className="text-[11px] text-slate-500 flex items-center gap-1">
                                  <Mail className="w-3 h-3 text-slate-400" />
                                  <span>{c.email}</span>
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Chưa chỉ định</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {t?.email || c?.email ? (
                              <button
                                type="button"
                                onClick={() =>
                                  copyToClipboard(
                                    [t?.email, c?.email].filter(Boolean).join(', ')
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] transition-colors cursor-pointer"
                                title="Sao chép danh sách email CC"
                              >
                                {copiedEmail === [t?.email, c?.email].filter(Boolean).join(', ') ? (
                                  <>
                                    <Check className="w-3 h-3 text-emerald-600" />
                                    <span>Đã chép</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3 text-slate-500" />
                                    <span>Chép CC</span>
                                  </>
                                )}
                              </button>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Upload Area */}
            <div className="border-2 border-dashed border-sky-200 rounded-2xl p-6 text-center hover:bg-sky-50/50 transition-colors">
              <Upload className="w-8 h-8 text-sky-600 mx-auto mb-2" />
              <h3 className="font-display text-sm font-bold text-slate-900">
                Tải lên file CSV xuất từ DBeaver
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Hệ thống tự động nhận diện các cột: <code className="font-mono text-sky-700">student_id</code>, <code className="font-mono text-sky-700">teacher_email</code>, <code className="font-mono text-sky-700">coach_email</code>, v.v.
              </p>
              <label className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold hover:bg-sky-800 transition-colors cursor-pointer shadow-sm">
                <FileText className="w-4 h-4" />
                Chọn file .csv từ máy tính
                <input
                  type="file"
                  accept=".csv,.tsv,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {/* Direct Paste Area */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">
                  Hoặc dán trực tiếp nội dung CSV / TSV từ DBeaver vào đây:
                </label>
                {csvInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setCsvInput('');
                      setImportPreview(null);
                    }}
                    className="text-[11px] text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    Xóa trắng
                  </button>
                )}
              </div>
              <textarea
                rows={6}
                value={csvInput}
                onChange={(e) => {
                  setCsvInput(e.target.value);
                  if (e.target.value.trim().length > 20) {
                    processPreview(e.target.value);
                  } else {
                    setImportPreview(null);
                  }
                }}
                placeholder="&quot;task_id&quot;,&quot;student_id&quot;,&quot;student_last_name&quot;,&quot;student_first_name&quot;,&quot;teacher_email&quot;,&quot;coach_email&quot;..."
                className="w-full p-3 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-sky-500 bg-white"
              />
            </div>

            {/* Error Message */}
            {importError && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{importError}</span>
              </div>
            )}

            {/* Preview Section */}
            {importPreview && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span className="text-xs font-bold text-emerald-900">
                      Đã đọc thành công {importPreview.length} học viên từ file CSV!
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyImport}
                    className="px-4 py-2 rounded-xl bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 transition-colors shadow-sm cursor-pointer"
                  >
                    Áp dụng &amp; Lưu phân công này
                  </button>
                </div>

                <div className="max-h-48 overflow-y-auto border border-emerald-200/60 rounded-lg bg-white p-2">
                  <table className="w-full text-left text-[11px]">
                    <thead className="text-slate-500 font-semibold border-b border-slate-100">
                      <tr>
                        <th className="p-1.5">Mã / Tên</th>
                        <th className="p-1.5">Giáo viên</th>
                        <th className="p-1.5">Coach</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {importPreview.slice(0, 10).map((r, i) => (
                        <tr key={i}>
                          <td className="p-1.5 font-bold text-slate-800">
                            {r.studentId || r.studentName}
                          </td>
                          <td className="p-1.5 text-slate-600">
                            {r.teachers[0]?.name} ({r.teachers[0]?.email})
                          </td>
                          <td className="p-1.5 text-slate-600">
                            {r.coaches[0]?.name} ({r.coaches[0]?.email})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {importPreview.length > 10 && (
                    <p className="text-[10px] text-slate-400 text-center mt-2">
                      ...và {importPreview.length - 10} học viên khác
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="border-t border-slate-200 px-6 py-3.5 bg-slate-50 flex items-center justify-between text-xs">
          <span className="text-slate-500">
            Dữ liệu phân công được lưu an toàn trong trình duyệt và tự động khớp khi gửi Email.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold transition-colors cursor-pointer"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};

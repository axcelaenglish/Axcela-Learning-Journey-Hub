import React, { useMemo, useState } from 'react';
import {
  GraduationCap,
  Search,
  Upload,
  Copy,
  Check,
  X,
  Mail,
  AlertCircle,
  FileSpreadsheet,
  RefreshCw,
  Sparkles,
  Download,
  Filter,
  Layers,
  Smartphone,
  BookOpen,
  Briefcase,
  ChevronDown,
  Tag,
  Building2,
  Users,
} from 'lucide-react';
import {
  StudentDirectoryItem,
  ClassProgramType,
  CustomerSegment,
  inferCustomerSegment,
  parseStudentDirectoryText,
  saveStudentDirectory,
  resetStudentDirectoryToDefault,
  exportStudentDirectoryToTsv,
} from '../services/studentDirectory';

interface FilterOption {
  value: string;
  label?: string;
  count?: number;
}

interface MultiSelectDropdownProps {
  label: string;
  icon?: React.ReactNode;
  options: FilterOption[];
  selectedValues: string[];
  onChange: (vals: string[]) => void;
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  align?: 'left' | 'right';
}

const MultiSelectDropdown: React.FC<MultiSelectDropdownProps> = ({
  label,
  icon,
  options,
  selectedValues,
  onChange,
  isOpen,
  onToggle,
  onClose,
  searchable = false,
  searchPlaceholder = 'Tìm nhanh...',
  align = 'left',
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredOptions = useMemo(() => {
    if (!searchTerm.trim()) return options;
    const term = searchTerm.toLowerCase();
    return options.filter((o) => (o.label || o.value).toLowerCase().includes(term));
  }, [options, searchTerm]);

  return (
    <div className="relative inline-block text-left">
      <button
        type="button"
        onClick={onToggle}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors border shadow-2xs ${
          selectedValues.length > 0
            ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-1 ring-emerald-500/20'
            : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
        }`}
        title={`Lọc theo ${label} (có thể chọn nhiều)`}
      >
        {icon}
        <span>{label}</span>
        {selectedValues.length > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-bold leading-none">
            {selectedValues.length}
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform ${
            isOpen ? 'rotate-180 text-emerald-700' : 'text-slate-400'
          }`}
        />
      </button>

      {isOpen && (
        <>
          {/* Backdrop for click-away */}
          <div className="fixed inset-0 z-40" onClick={onClose} />

          {/* Popover Panel */}
          <div
            className={`absolute ${
              align === 'right' ? 'right-0' : 'left-0'
            } mt-1.5 z-50 w-72 max-w-[90vw] rounded-xl border border-slate-200 bg-white p-3 shadow-2xl space-y-2 text-xs`}
          >
            <div className="flex items-center justify-between pb-1.5 border-b border-slate-100">
              <span className="font-bold text-slate-900 flex items-center gap-1.5">
                {icon}
                <span>Lọc theo {label}</span>
              </span>
              <button
                type="button"
                onClick={onClose}
                className="text-slate-400 hover:text-slate-600 p-0.5 rounded cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick Actions: Select all / Deselect all */}
            <div className="flex items-center justify-between text-[11px] px-0.5">
              <span className="text-slate-500">
                Đã chọn: <strong className="text-slate-900 font-bold">{selectedValues.length}</strong>/{options.length}
              </span>
              <div className="flex items-center gap-2 font-medium">
                <button
                  type="button"
                  onClick={() => onChange(options.map((o) => o.value))}
                  className="text-emerald-700 hover:underline cursor-pointer"
                >
                  Chọn tất cả
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="text-rose-600 hover:underline cursor-pointer"
                >
                  Bỏ chọn
                </button>
              </div>
            </div>

            {/* Optional Search */}
            {searchable && options.length > 5 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full pl-8 pr-2.5 py-1 rounded-md border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
                  autoFocus
                />
              </div>
            )}

            {/* Options Checkbox List */}
            <div className="max-h-56 overflow-y-auto space-y-0.5 pr-0.5 divide-y divide-slate-50">
              {filteredOptions.length === 0 ? (
                <div className="py-4 text-center text-slate-400 text-xs">
                  Không tìm thấy lựa chọn nào
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isChecked = selectedValues.includes(opt.value);
                  return (
                    <label
                      key={opt.value}
                      className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-md cursor-pointer select-none transition-colors ${
                        isChecked
                          ? 'bg-emerald-50 text-emerald-950 font-semibold'
                          : 'hover:bg-slate-50 text-slate-700 font-normal'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {
                            if (isChecked) {
                              onChange(selectedValues.filter((v) => v !== opt.value));
                            } else {
                              onChange([...selectedValues, opt.value]);
                            }
                          }}
                          className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer shrink-0"
                        />
                        <span className="truncate text-xs">{opt.label || opt.value}</span>
                      </div>
                      {typeof opt.count === 'number' && (
                        <span className="text-[11px] font-mono text-slate-400 shrink-0 ml-1">
                          {opt.count.toLocaleString()}
                        </span>
                      )}
                    </label>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="pt-1.5 border-t border-slate-100 flex items-center justify-end">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer transition-colors"
              >
                Áp dụng
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

interface StudentDirectoryModalProps {
  directory: StudentDirectoryItem[];
  onUpdateDirectory: (newDirectory: StudentDirectoryItem[]) => void;
  onClose: () => void;
  onNotify?: (tone: 'success' | 'info' | 'warning' | 'error', msg: string) => void;
}

export const StudentDirectoryModal: React.FC<StudentDirectoryModalProps> = ({
  directory,
  onUpdateDirectory,
  onClose,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'list' | 'import'>('list');
  const [searchQuery, setSearchQuery] = useState('');

  // Independent multi-select filters for each exact field (empty = all)
  const [selectedPrograms, setSelectedPrograms] = useState<string[]>([]);
  const [selectedSegments, setSelectedSegments] = useState<string[]>([]);
  const [selectedLevels, setSelectedLevels] = useState<string[]>([]);
  const [selectedClassPrefixes, setSelectedClassPrefixes] = useState<string[]>([]);
  const [selectedStatuses, setSelectedStatuses] = useState<string[]>([]);
  const [selectedDomains, setSelectedDomains] = useState<string[]>([]);
  const [emailStatusFilter, setEmailStatusFilter] = useState<'all' | 'has_email' | 'no_email' | 'multi_class'>('all');

  // Currently open popover for column filtering ('program' | 'segment' | 'level' | 'classCode' | 'status' | 'domain' | null)
  const [activePopover, setActivePopover] = useState<string | null>(null);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Import Tab State
  const [rawInput, setRawInput] = useState('');
  const [previewItems, setPreviewItems] = useState<StudentDirectoryItem[] | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  // Dynamic Options for each field, calculated directly from the dataset
  const programOptions: FilterOption[] = useMemo(() => {
    const counts: Record<string, number> = { Cam: 0, App: 0, Internal: 0 };
    directory.forEach((item) => {
      const p = item.programType || 'Cam';
      counts[p] = (counts[p] || 0) + 1;
    });
    return [
      { value: 'Cam', label: 'Lớp Cam (Teacher + Coach)', count: counts.Cam },
      { value: 'App', label: 'Lớp App RS (Teacher + Coach + RS)', count: counts.App },
      { value: 'Internal', label: 'Lớp Nội bộ / Test / Phỏng vấn', count: counts.Internal },
    ];
  }, [directory]);

  const segmentOptions: FilterOption[] = useMemo(() => {
    let b2b = 0;
    let b2c = 0;
    directory.forEach((item) => {
      const s = item.customerSegment || inferCustomerSegment(item.classCode, item.classLabel);
      if (s === 'B2C') b2c++;
      else b2b++;
    });
    return [
      { value: 'B2B', label: 'B2B - Doanh nghiệp', count: b2b },
      { value: 'B2C', label: 'B2C - Cá nhân (PBL / AX)', count: b2c },
    ];
  }, [directory]);

  const levelOptions: FilterOption[] = useMemo(() => {
    const map: Record<string, number> = {};
    directory.forEach((item) => {
      const l = item.level?.trim() || '(Chưa có Level)';
      map[l] = (map[l] || 0) + 1;
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([val, count]) => ({ value: val, label: val, count }));
  }, [directory]);

  const statusOptions: FilterOption[] = useMemo(() => {
    const map: Record<string, number> = {};
    directory.forEach((item) => {
      const s = item.status?.trim() || '(Chưa có)';
      map[s] = (map[s] || 0) + 1;
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([val, count]) => ({ value: val, label: val, count }));
  }, [directory]);

  const classPrefixOptions: FilterOption[] = useMemo(() => {
    const map: Record<string, { label: string; count: number }> = {};
    directory.forEach((item) => {
      const code = (item.classCode || '').trim().toUpperCase();
      if (!code) {
        if (!map['(Chưa có mã)']) map['(Chưa có mã)'] = { label: '(Chưa có mã lớp)', count: 0 };
        map['(Chưa có mã)'].count++;
        return;
      }
      let key = 'Khác';
      let label = 'Khác';
      if (code.startsWith('PBL')) { key = 'PBL'; label = 'PBL (Học viên cá nhân PBL)'; }
      else if (code.startsWith('AX')) { key = 'AX'; label = 'AX (Học viên cá nhân AX)'; }
      else if (code.startsWith('DHV') || code.startsWith('DH')) { key = 'DH'; label = 'DH / DHV (De Heus)'; }
      else if (code.startsWith('ITV') || code.startsWith('INT')) { key = 'ITV'; label = 'ITV / INT (Interview / Phỏng vấn)'; }
      else if (code.startsWith('STR') || code.startsWith('SR')) { key = 'STR'; label = 'STR / SR (Shuttlerock)'; }
      else if (code.startsWith('VNG')) { key = 'VNG'; label = 'VNG (VNG Corporation)'; }
      else if (code.startsWith('NVD') || code.startsWith('NV')) { key = 'NV'; label = 'NV / NVD (New Viet Dairy)'; }
      else if (code.startsWith('ISB')) { key = 'ISB'; label = 'ISB (ISB Vietnam)'; }
      else if (code.startsWith('TAG')) { key = 'TAG'; label = 'TAG (Taisho)'; }
      else if (code.startsWith('AIT')) { key = 'AIT'; label = 'AIT (AIT Corp)'; }
      else if (code.startsWith('HCV')) { key = 'HCV'; label = 'HCV (HCV)'; }
      else if (code.startsWith('EWS')) { key = 'EWS'; label = 'EWS'; }
      else if (code.startsWith('HM')) { key = 'HM'; label = 'HM (HM Clause)'; }
      else {
        const m = code.match(/^[A-Z]+/);
        key = m ? m[0] : 'Khác';
        label = key;
      }

      if (!map[key]) map[key] = { label, count: 0 };
      map[key].count++;
    });

    return Object.entries(map)
      .sort((a, b) => b[1].count - a[1].count)
      .map(([val, info]) => ({ value: val, label: info.label, count: info.count }));
  }, [directory]);

  const domainOptions: FilterOption[] = useMemo(() => {
    const map: Record<string, number> = {};
    directory.forEach((item) => {
      if (item.email && item.email.includes('@')) {
        const d = item.email.split('@')[1]?.toLowerCase().trim();
        if (d) map[d] = (map[d] || 0) + 1;
      }
    });
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 30)
      .map(([dom, count]) => ({ value: dom, label: `@${dom}`, count }));
  }, [directory]);

  // Overall Stats
  const stats = useMemo(() => {
    let hasEmail = 0;
    let noEmail = 0;
    let appCount = 0;
    let camCount = 0;
    let internalCount = 0;
    const domainCounts: Record<string, number> = {};
    const studentCountMap = new Map<string, number>();

    directory.forEach((item) => {
      const sid = (item.studentId || '').toUpperCase().trim();
      if (sid) {
        studentCountMap.set(sid, (studentCountMap.get(sid) || 0) + 1);
      }

      if (item.email && item.email.includes('@')) {
        hasEmail++;
        const domain = item.email.split('@')[1]?.toLowerCase();
        if (domain) {
          domainCounts[domain] = (domainCounts[domain] || 0) + 1;
        }
      } else {
        noEmail++;
      }

      const pType = item.programType || 'Cam';
      if (pType === 'App') appCount++;
      else if (pType === 'Internal') internalCount++;
      else camCount++;
    });

    let b2bCount = 0;
    let b2cCount = 0;
    directory.forEach((item) => {
      const seg = item.customerSegment || inferCustomerSegment(item.classCode, item.classLabel);
      if (seg === 'B2C') b2cCount++;
      else b2bCount++;
    });

    const uniqueStudents = studentCountMap.size;
    let multiClassStudents = 0;
    studentCountMap.forEach((cnt) => {
      if (cnt > 1) multiClassStudents++;
    });

    const topDomains = Object.entries(domainCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return {
      totalRecords: directory.length,
      uniqueStudents,
      multiClassStudents,
      hasEmail,
      noEmail,
      pct: directory.length > 0 ? Math.round((hasEmail / directory.length) * 100) : 0,
      topDomains,
      appCount,
      camCount,
      internalCount,
      b2bCount,
      b2cCount,
      studentCountMap,
    };
  }, [directory]);

  // Check if any filter is active
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedPrograms.length > 0 ||
    selectedSegments.length > 0 ||
    selectedLevels.length > 0 ||
    selectedStatuses.length > 0 ||
    selectedClassPrefixes.length > 0 ||
    selectedDomains.length > 0 ||
    emailStatusFilter !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedPrograms([]);
    setSelectedSegments([]);
    setSelectedLevels([]);
    setSelectedStatuses([]);
    setSelectedClassPrefixes([]);
    setSelectedDomains([]);
    setEmailStatusFilter('all');
    setActivePopover(null);
  };

  // Filtered List - strict, separate field evaluation with multi-select support
  const filteredList = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return directory.filter((item) => {
      // 1. Program Type (Kiểu lớp)
      if (selectedPrograms.length > 0) {
        const p = item.programType || 'Cam';
        if (!selectedPrograms.includes(p)) return false;
      }

      // 2. Customer Segment (Phân khúc)
      if (selectedSegments.length > 0) {
        const s = item.customerSegment || inferCustomerSegment(item.classCode, item.classLabel);
        if (!selectedSegments.includes(s)) return false;
      }

      // 3. Level (Trình độ)
      if (selectedLevels.length > 0) {
        const l = item.level?.trim() || '(Chưa có Level)';
        if (!selectedLevels.includes(l)) return false;
      }

      // 4. Status (Trạng thái)
      if (selectedStatuses.length > 0) {
        const st = item.status?.trim() || '(Chưa có)';
        if (!selectedStatuses.includes(st)) return false;
      }

      // 5. Class Prefix / Code (Mã lớp)
      if (selectedClassPrefixes.length > 0) {
        const code = (item.classCode || '').trim().toUpperCase();
        const matches = selectedClassPrefixes.some((pfx) => {
          if (pfx === '(Chưa có mã)') return !code;
          if (pfx === 'PBL') return code.startsWith('PBL');
          if (pfx === 'AX') return code.startsWith('AX');
          if (pfx === 'DH') return code.startsWith('DH');
          if (pfx === 'ITV') return code.startsWith('ITV') || code.startsWith('INT');
          if (pfx === 'STR') return code.startsWith('STR') || code.startsWith('SR');
          if (pfx === 'VNG') return code.startsWith('VNG');
          if (pfx === 'NV') return code.startsWith('NV');
          if (pfx === 'ISB') return code.startsWith('ISB');
          if (pfx === 'TAG') return code.startsWith('TAG');
          if (pfx === 'AIT') return code.startsWith('AIT');
          if (pfx === 'HCV') return code.startsWith('HCV');
          if (pfx === 'EWS') return code.startsWith('EWS');
          if (pfx === 'HM') return code.startsWith('HM');
          return code.startsWith(pfx);
        });
        if (!matches) return false;
      }

      // 6. Domain (Domain email)
      if (selectedDomains.length > 0) {
        if (!item.email || !item.email.includes('@')) return false;
        const d = item.email.split('@')[1]?.toLowerCase().trim();
        if (!d || !selectedDomains.includes(d)) return false;
      }

      // 7. Email presence & multi-class
      if (emailStatusFilter === 'has_email' && (!item.email || !item.email.includes('@'))) return false;
      if (emailStatusFilter === 'no_email' && item.email && item.email.includes('@')) return false;
      if (emailStatusFilter === 'multi_class') {
        const sid = (item.studentId || '').toUpperCase().trim();
        const cnt = stats.studentCountMap.get(sid) || 0;
        if (cnt <= 1) return false;
      }

      // 8. Text Search query
      if (!q) return true;
      const sid = (item.studentId || '').toLowerCase();
      const sname = (item.fullName || '').toLowerCase();
      const semail = (item.email || '').toLowerCase();
      const sclass = (item.classCode || '').toLowerCase();
      const slabel = (item.classLabel || '').toLowerCase();
      const slevel = (item.level || '').toLowerCase();

      return (
        sid.includes(q) ||
        sname.includes(q) ||
        semail.includes(q) ||
        sclass.includes(q) ||
        slabel.includes(q) ||
        slevel.includes(q)
      );
    });
  }, [
    directory,
    searchQuery,
    selectedPrograms,
    selectedSegments,
    selectedLevels,
    selectedStatuses,
    selectedClassPrefixes,
    selectedDomains,
    emailStatusFilter,
    stats.studentCountMap,
  ]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(id);
    setTimeout(() => {
      setCopiedText((prev) => (prev === id ? null : prev));
    }, 1800);
  };

  const handleExportTsv = () => {
    const tsv = exportStudentDirectoryToTsv(directory);
    const blob = new Blob([tsv], { type: 'text/tab-separated-values;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Axcela_Student_Directory_${new Date().toISOString().slice(0, 10)}.tsv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    if (onNotify) onNotify('success', `Đã xuất ${directory.length} lượt lớp ra file TSV.`);
  };

  // Quick direct setter for class program type (1-click to any type: App / Cam / Internal)
  const handleSetProgramType = (studentId: string, classCode: string | undefined, targetType: ClassProgramType) => {
    const updated = directory.map((item) => {
      if (item.studentId === studentId && (item.classCode || '') === (classCode || '')) {
        return { ...item, programType: targetType };
      }
      return item;
    });
    saveStudentDirectory(updated);
    onUpdateDirectory(updated);
  };

  // Import Handlers
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setRawInput(val);
    if (!val.trim()) {
      setPreviewItems(null);
      setParseError(null);
      return;
    }
    try {
      const parsed = parseStudentDirectoryText(val);
      if (parsed.length === 0) {
        setParseError('Không nhận diện được dòng dữ liệu học viên nào. Vui lòng kiểm tra định dạng.');
        setPreviewItems(null);
      } else {
        setParseError(null);
        setPreviewItems(parsed);
      }
    } catch (err) {
      setParseError('Lỗi khi phân tích dữ liệu: ' + (err instanceof Error ? err.message : String(err)));
      setPreviewItems(null);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = (event.target?.result as string) || '';
      setRawInput(text);
      try {
        const parsed = parseStudentDirectoryText(text);
        if (parsed.length === 0) {
          setParseError('Không tìm thấy học viên trong file.');
          setPreviewItems(null);
        } else {
          setParseError(null);
          setPreviewItems(parsed);
        }
      } catch (err) {
        setParseError('Lỗi file: ' + (err instanceof Error ? err.message : String(err)));
        setPreviewItems(null);
      }
    };
    reader.readAsText(file);
  };

  const handleApplyImport = () => {
    if (!previewItems || previewItems.length === 0) return;

    // Merge preview into directory using composite key (studentId + classCode)
    const byKey = new Map<string, StudentDirectoryItem>();
    directory.forEach((d) => {
      const k = d.classCode
        ? `${d.studentId.toUpperCase()}__${d.classCode.toUpperCase().trim()}`
        : `${d.studentId.toUpperCase()}__SINGLE`;
      byKey.set(k, d);
    });

    let updatedCount = 0;
    let newCount = 0;

    previewItems.forEach((item) => {
      const k = item.classCode
        ? `${item.studentId.toUpperCase()}__${item.classCode.toUpperCase().trim()}`
        : `${item.studentId.toUpperCase()}__SINGLE`;
      const existing = byKey.get(k);
      if (existing) {
        byKey.set(k, {
          ...existing,
          fullName: item.fullName || existing.fullName,
          email: item.email || existing.email,
          level: item.level || existing.level,
          classCode: item.classCode || existing.classCode,
          classType: item.classType || existing.classType,
          classLabel: item.classLabel || existing.classLabel,
          programType: item.programType || existing.programType,
          status: item.status || existing.status,
          startDate: item.startDate || existing.startDate,
        });
        updatedCount++;
      } else {
        byKey.set(k, item);
        newCount++;
      }
    });

    const newDir = Array.from(byKey.values()).sort((a, b) => {
      const c = a.studentId.localeCompare(b.studentId);
      if (c !== 0) return c;
      return (a.classCode || '').localeCompare(b.classCode || '');
    });

    saveStudentDirectory(newDir);
    onUpdateDirectory(newDir);

    const uniqueStudents = new Set(newDir.map((i) => i.studentId.toUpperCase())).size;
    const msg = `Đã cập nhật danh bạ: thêm mới ${newCount} lượt lớp, cập nhật ${updatedCount} lượt. Tổng cộng ${newDir.length} lượt lớp (${uniqueStudents} học viên duy nhất)!`;
    if (onNotify) onNotify('success', msg);

    // Switch back to list tab
    setRawInput('');
    setPreviewItems(null);
    setActiveTab('list');
  };

  const handleResetToDefault = () => {
    if (window.confirm('Khôi phục danh bạ về mặc định chuẩn của Axcela (3,088 lượt đăng ký lớp)?')) {
      const resetList = resetStudentDirectoryToDefault();
      onUpdateDirectory(resetList);
      if (onNotify) onNotify('info', `Đã khôi phục danh bạ về mặc định (${resetList.length} lượt đăng ký lớp).`);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-6xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shadow-xs">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Danh bạ Học viên &amp; Lớp học
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold" title="Tổng số lượt đăng ký học viên - lớp">
                  {stats.totalRecords.toLocaleString()} lượt lớp
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold" title="Số học viên cá nhân duy nhất">
                  {stats.uniqueStudents.toLocaleString()} học viên duy nhất
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-xs font-bold border border-slate-300" title="Khách hàng Doanh nghiệp">
                  B2B: {stats.b2bCount.toLocaleString()}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-xs font-bold border border-purple-200" title="Học viên Cá nhân (Mã PBL / AX)">
                  B2C: {stats.b2cCount.toLocaleString()}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-xs font-semibold">
                  {stats.hasEmail.toLocaleString()} có email ({stats.pct}%)
                </span>
                {stats.multiClassStudents > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-medium" title="Học viên đã học từ 2 lớp trở lên">
                    {stats.multiClassStudents} học viên đa lớp
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Quản lý chi tiết từng lớp học theo cặp Mã HV &amp; Mã Lớp, nhận diện kiểu lớp (App RS / Cam / Nội bộ) và đồng bộ email cho toàn hệ thống
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tab navigation */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveTab('list')}
                className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  activeTab === 'list'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Danh sách ({filteredList.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('import')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                  activeTab === 'import'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Nhập / Paste dữ liệu</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer ml-1"
              title="Đóng (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab 1: Directory List */}
        {activeTab === 'list' && (
          <div className="flex-1 overflow-hidden flex flex-col p-5 space-y-3.5">
            {/* Search Bar & Primary Actions */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm theo Mã HV (C-2200003), Họ tên, Email, Mã lớp (EWSA20222), Tên lớp..."
                  className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-300 text-xs text-slate-900 placeholder-slate-400 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none bg-white shadow-2xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportTsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors cursor-pointer shadow-2xs"
                  title="Xuất danh sách ra file TSV"
                >
                  <Download className="w-3.5 h-3.5 text-slate-600" />
                  <span>Xuất TSV</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetToDefault}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 hover:bg-slate-100 p-2 text-slate-500 hover:text-slate-800 transition-colors cursor-pointer shadow-2xs"
                  title="Khôi phục danh bạ về mặc định 3,088 lượt lớp"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Filter Theo Từng Trường Riêng Biệt (Hỗ trợ Multiple Options) */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="text-xs font-bold text-slate-500 flex items-center gap-1 mr-0.5">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span>Lọc theo trường:</span>
              </span>

              {/* 1. Kiểu lớp */}
              <MultiSelectDropdown
                label="Kiểu lớp"
                icon={<Smartphone className="w-3.5 h-3.5 text-emerald-600" />}
                options={programOptions}
                selectedValues={selectedPrograms}
                onChange={setSelectedPrograms}
                isOpen={activePopover === 'program'}
                onToggle={() => setActivePopover(activePopover === 'program' ? null : 'program')}
                onClose={() => setActivePopover(null)}
              />

              {/* 2. Phân khúc (B2B, B2C) */}
              <MultiSelectDropdown
                label="Phân khúc"
                icon={<Building2 className="w-3.5 h-3.5 text-purple-600" />}
                options={segmentOptions}
                selectedValues={selectedSegments}
                onChange={setSelectedSegments}
                isOpen={activePopover === 'segment'}
                onToggle={() => setActivePopover(activePopover === 'segment' ? null : 'segment')}
                onClose={() => setActivePopover(null)}
              />

              {/* 3. Mã lớp / Khóa */}
              <MultiSelectDropdown
                label="Mã lớp / Khóa"
                icon={<Tag className="w-3.5 h-3.5 text-blue-600" />}
                options={classPrefixOptions}
                selectedValues={selectedClassPrefixes}
                onChange={setSelectedClassPrefixes}
                isOpen={activePopover === 'classCode'}
                onToggle={() => setActivePopover(activePopover === 'classCode' ? null : 'classCode')}
                onClose={() => setActivePopover(null)}
                searchable
                searchPlaceholder="Tìm mã lớp (PBL, AX, DH...)"
              />

              {/* 4. Trình độ (Level) */}
              <MultiSelectDropdown
                label="Trình độ (Level)"
                icon={<GraduationCap className="w-3.5 h-3.5 text-amber-600" />}
                options={levelOptions}
                selectedValues={selectedLevels}
                onChange={setSelectedLevels}
                isOpen={activePopover === 'level'}
                onToggle={() => setActivePopover(activePopover === 'level' ? null : 'level')}
                onClose={() => setActivePopover(null)}
                searchable
                searchPlaceholder="Tìm level (CEFR-A1, B1, B2...)"
              />

              {/* 5. Trạng thái */}
              <MultiSelectDropdown
                label="Trạng thái"
                icon={<Briefcase className="w-3.5 h-3.5 text-slate-600" />}
                options={statusOptions}
                selectedValues={selectedStatuses}
                onChange={setSelectedStatuses}
                isOpen={activePopover === 'status'}
                onToggle={() => setActivePopover(activePopover === 'status' ? null : 'status')}
                onClose={() => setActivePopover(null)}
              />

              {/* 6. Domain Email */}
              <MultiSelectDropdown
                label="Domain Email"
                icon={<Mail className="w-3.5 h-3.5 text-indigo-600" />}
                options={domainOptions}
                selectedValues={selectedDomains}
                onChange={setSelectedDomains}
                isOpen={activePopover === 'domain'}
                onToggle={() => setActivePopover(activePopover === 'domain' ? null : 'domain')}
                onClose={() => setActivePopover(null)}
                searchable
                searchPlaceholder="Tìm domain (@deheus, @gmail...)"
              />

              {/* 7. Email & Đa lớp */}
              <select
                value={emailStatusFilter}
                onChange={(e) => setEmailStatusFilter(e.target.value as any)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer focus:outline-none focus:border-emerald-500 shadow-2xs transition-colors ${
                  emailStatusFilter !== 'all'
                    ? 'bg-teal-50 border-teal-500 text-teal-900 ring-1 ring-teal-500/20'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
                title="Lọc theo tình trạng Email & Đa lớp"
              >
                <option value="all">Email &amp; Lớp học (Tất cả)</option>
                <option value="has_email">Có Email ({stats.hasEmail.toLocaleString()})</option>
                <option value="no_email">Chưa có Email ({stats.noEmail.toLocaleString()})</option>
                <option value="multi_class">Học viên đa lớp ({stats.multiClassStudents.toLocaleString()})</option>
              </select>
            </div>

            {/* Active Filters Summary Bar */}
            {hasActiveFilters && (
              <div className="flex flex-wrap items-center gap-1.5 p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                <span className="text-slate-500 font-semibold text-[11px] mr-0.5">Đang lọc:</span>

                {selectedPrograms.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-semibold text-[11px]">
                    Kiểu lớp: {selectedPrograms.join(', ')}
                    <button
                      type="button"
                      onClick={() => setSelectedPrograms([])}
                      className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {selectedSegments.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 font-semibold text-[11px]">
                    Phân khúc: {selectedSegments.join(', ')}
                    <button
                      type="button"
                      onClick={() => setSelectedSegments([])}
                      className="text-purple-700 hover:text-purple-950 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {selectedClassPrefixes.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100 text-blue-900 font-semibold text-[11px]">
                    Mã lớp: {selectedClassPrefixes.join(', ')}
                    <button
                      type="button"
                      onClick={() => setSelectedClassPrefixes([])}
                      className="text-blue-700 hover:text-blue-950 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {selectedLevels.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-semibold text-[11px]">
                    Level: {selectedLevels.length > 2 ? `${selectedLevels.slice(0, 2).join(', ')} (+${selectedLevels.length - 2})` : selectedLevels.join(', ')}
                    <button
                      type="button"
                      onClick={() => setSelectedLevels([])}
                      className="text-amber-700 hover:text-amber-950 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {selectedStatuses.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-200 text-slate-800 font-semibold text-[11px]">
                    Trạng thái: {selectedStatuses.join(', ')}
                    <button
                      type="button"
                      onClick={() => setSelectedStatuses([])}
                      className="text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {selectedDomains.length > 0 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 font-semibold text-[11px]">
                    Domain: {selectedDomains.length > 2 ? `${selectedDomains.slice(0, 2).join(', ')} (+${selectedDomains.length - 2})` : selectedDomains.join(', ')}
                    <button
                      type="button"
                      onClick={() => setSelectedDomains([])}
                      className="text-indigo-700 hover:text-indigo-950 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {emailStatusFilter !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-100 text-teal-900 font-semibold text-[11px]">
                    {emailStatusFilter === 'has_email'
                      ? 'Có Email'
                      : emailStatusFilter === 'no_email'
                      ? 'Chưa có Email'
                      : 'Học viên đa lớp'}
                    <button
                      type="button"
                      onClick={() => setEmailStatusFilter('all')}
                      className="text-teal-700 hover:text-teal-950 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {searchQuery && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-300 text-slate-800 font-semibold text-[11px]">
                    Tìm kiếm: &ldquo;{searchQuery}&rdquo;
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="text-slate-500 hover:text-slate-900 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <span className="text-[11px] text-slate-600 font-medium">
                    Khớp <strong className="text-emerald-700 font-bold">{filteredList.length.toLocaleString()}</strong> / {stats.totalRecords.toLocaleString()} lượt lớp
                  </span>
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer transition-colors shadow-2xs"
                    title="Xóa tất cả các bộ lọc đang chọn"
                  >
                    <X className="w-3 h-3" />
                    <span>Xóa tất cả</span>
                  </button>
                </div>
              </div>
            )}

            {/* Student Directory Table */}
            <div className="flex-1 overflow-auto rounded-xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full min-w-[960px] table-fixed text-left border-collapse text-xs">
                <colgroup>
                  <col className="w-[105px]" />
                  <col className="w-[160px]" />
                  <col className="w-[210px]" />
                  <col />
                  <col className="w-[170px]" />
                  <col className="w-[75px]" />
                  <col className="w-[85px]" />
                  <col className="w-[95px]" />
                </colgroup>
                <thead className="bg-slate-50 sticky top-0 z-10 border-b border-slate-200 text-slate-600 text-[11px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-2.5 whitespace-nowrap">Mã HV</th>
                    <th className="py-2.5 px-3">Họ và tên</th>
                    <th className="py-2.5 px-3">
                      <div className="flex items-center justify-between">
                        <span>Email chính thức</span>
                        <button
                          type="button"
                          onClick={() => setActivePopover(activePopover === 'domain' ? null : 'domain')}
                          className={`p-1 rounded hover:bg-slate-200 cursor-pointer transition-colors ${
                            selectedDomains.length > 0 ? 'text-indigo-600 font-bold' : 'text-slate-400'
                          }`}
                          title="Lọc theo Domain Email (click để chọn nhiều)"
                        >
                          <Filter className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                    <th className="py-2.5 px-3">
                      <div className="flex items-center justify-between">
                        <span>Mã &amp; Tên Lớp</span>
                        <button
                          type="button"
                          onClick={() => setActivePopover(activePopover === 'classCode' ? null : 'classCode')}
                          className={`p-1 rounded hover:bg-slate-200 cursor-pointer transition-colors ${
                            selectedClassPrefixes.length > 0 ? 'text-blue-600 font-bold' : 'text-slate-400'
                          }`}
                          title="Lọc Mã lớp / Khóa học (click để chọn nhiều)"
                        >
                          <Filter className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                    <th className="py-2.5 px-2 text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1">
                        <span>Kiểu lớp</span>
                        <button
                          type="button"
                          onClick={() => setActivePopover(activePopover === 'program' ? null : 'program')}
                          className={`p-1 rounded hover:bg-slate-200 cursor-pointer transition-colors ${
                            selectedPrograms.length > 0 ? 'text-emerald-600 font-bold' : 'text-slate-400'
                          }`}
                          title="Lọc Kiểu lớp (click để chọn nhiều)"
                        >
                          <Filter className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                    <th className="py-2.5 px-2.5">
                      <div className="flex items-center justify-between">
                        <span>Level</span>
                        <button
                          type="button"
                          onClick={() => setActivePopover(activePopover === 'level' ? null : 'level')}
                          className={`p-1 rounded hover:bg-slate-200 cursor-pointer transition-colors ${
                            selectedLevels.length > 0 ? 'text-amber-600 font-bold' : 'text-slate-400'
                          }`}
                          title="Lọc Trình độ / Level (click để chọn nhiều)"
                        >
                          <Filter className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                    <th className="py-2.5 px-2.5">
                      <div className="flex items-center justify-between">
                        <span>Trạng thái</span>
                        <button
                          type="button"
                          onClick={() => setActivePopover(activePopover === 'status' ? null : 'status')}
                          className={`p-1 rounded hover:bg-slate-200 cursor-pointer transition-colors ${
                            selectedStatuses.length > 0 ? 'text-slate-800 font-bold' : 'text-slate-400'
                          }`}
                          title="Lọc Trạng thái (click để chọn nhiều)"
                        >
                          <Filter className="w-3 h-3" />
                        </button>
                      </div>
                    </th>
                    <th className="py-2.5 px-2.5">Khai giảng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredList.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <AlertCircle className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                        <p className="font-medium text-slate-600">Không tìm thấy học viên hoặc lớp học phù hợp</p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          Thử đổi từ khóa tìm kiếm hoặc bấm tab &ldquo;Nhập / Paste dữ liệu&rdquo; để thêm học viên mới
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredList.map((item, idx) => {
                      const sid = item.studentId.toUpperCase().trim();
                      const classCount = stats.studentCountMap.get(sid) || 1;
                      const hasEmail = Boolean(item.email && item.email.includes('@'));
                      const statusClean = (item.status || 'Active').toLowerCase();
                      const statusBadge =
                        statusClean === 'finish'
                          ? 'bg-slate-100 text-slate-700'
                          : statusClean === 'active'
                          ? 'bg-emerald-100 text-emerald-800 font-bold'
                          : statusClean === 'withdraw'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-amber-50 text-amber-800';

                      const prog = item.programType || 'Cam';
                      const progBadge =
                        prog === 'App'
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-200'
                          : prog === 'Internal'
                          ? 'bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-200'
                          : 'bg-blue-100 text-blue-800 border-blue-300 hover:bg-blue-200';

                      const compositeKey = `${item.studentId}_${item.classCode || idx}`;

                      return (
                        <tr
                          key={compositeKey}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            classCount > 1 ? 'bg-amber-50/20' : ''
                          }`}
                        >
                          {/* Mã HV - nhỏ gọn, tinh tế */}
                          <td className="py-2 px-2.5 font-mono text-[11px] font-bold text-slate-800 whitespace-nowrap w-[110px]">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopy(item.studentId, `id-${compositeKey}`)}
                                className="inline-flex items-center gap-1 hover:text-emerald-700 cursor-pointer"
                                title="Click để copy Mã HV"
                              >
                                <span>{item.studentId}</span>
                                {copiedText === `id-${compositeKey}` ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 text-slate-400" />
                                )}
                              </button>
                              {classCount > 1 && (
                                <span
                                  className="px-1 py-0.2 rounded bg-amber-100 text-amber-800 text-[9px] font-bold shrink-0"
                                  title={`Học viên này có ${classCount} lớp trong hệ thống`}
                                >
                                  {classCount}L
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Họ và tên */}
                          <td className="py-2 px-3 font-semibold text-slate-900 truncate" title={item.fullName}>
                            {item.fullName}
                          </td>

                          {/* Email chính thức */}
                          <td className="py-2 px-3 truncate" title={item.email || ''}>
                            {hasEmail ? (
                              <button
                                type="button"
                                onClick={() => handleCopy(item.email, `mail-${compositeKey}`)}
                                className="inline-flex items-center gap-1.5 text-emerald-700 hover:text-emerald-900 font-medium cursor-pointer"
                                title="Click để copy Email"
                              >
                                <Mail className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>{item.email}</span>
                                {copiedText === `mail-${compositeKey}` && (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                )}
                              </button>
                            ) : (
                              <span className="text-slate-400 italic text-[11px]">Chưa có email</span>
                            )}
                          </td>

                          {/* Mã & Tên lớp */}
                          <td className="py-2 px-3 text-slate-700">
                            <div className="flex flex-col">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono text-[11px] font-bold text-slate-800">
                                  {item.classCode || '-'}
                                </span>
                                {item.classCode && (
                                  (item.customerSegment || inferCustomerSegment(item.classCode, item.classLabel)) === 'B2C' ? (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-purple-100 text-purple-800 border border-purple-200" title="Khách hàng Cá nhân (Mã PBL hoặc AX)">
                                      B2C
                                    </span>
                                  ) : (
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-100 text-slate-700 border border-slate-200" title="Khách hàng Doanh nghiệp">
                                      B2B
                                    </span>
                                  )
                                )}
                              </div>
                              {item.classLabel && item.classLabel !== item.classCode && (
                                <span className="text-[10px] text-slate-500 line-clamp-1" title={item.classLabel}>
                                  {item.classLabel}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Kiểu lớp (1-Click Direct Selector: App / Cam / Nội bộ) */}
                          <td className="py-2 px-3 text-center whitespace-nowrap">
                            <div className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 border border-slate-200 shadow-2xs">
                              {/* Option 1: App (RS) */}
                              <button
                                type="button"
                                onClick={() => handleSetProgramType(item.studentId, item.classCode, 'App')}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                  prog === 'App'
                                    ? 'bg-emerald-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:text-emerald-700 hover:bg-white/80'
                                }`}
                                title="1-Click Chọn Lớp App (RS): Gồm Teacher + Coach + App Rosetta Stone (Có track tiến độ App)"
                              >
                                <Smartphone className="w-2.5 h-2.5" />
                                <span>App</span>
                              </button>

                              {/* Option 2: Cam */}
                              <button
                                type="button"
                                onClick={() => handleSetProgramType(item.studentId, item.classCode, 'Cam')}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                  prog === 'Cam'
                                    ? 'bg-sky-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:text-sky-700 hover:bg-white/80'
                                }`}
                                title="1-Click Chọn Lớp Cam: Gồm Teacher + Coach (Không track cột App)"
                              >
                                <BookOpen className="w-2.5 h-2.5" />
                                <span>Cam</span>
                              </button>

                              {/* Option 3: Internal */}
                              <button
                                type="button"
                                onClick={() => handleSetProgramType(item.studentId, item.classCode, 'Internal')}
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold transition-all cursor-pointer ${
                                  prog === 'Internal'
                                    ? 'bg-amber-600 text-white shadow-xs'
                                    : 'text-slate-400 hover:text-amber-700 hover:bg-white/80'
                                }`}
                                title="1-Click Chọn Lớp Nội bộ: Lớp Test / Interview nội bộ"
                              >
                                <Briefcase className="w-2.5 h-2.5" />
                                <span>Nội bộ</span>
                              </button>
                            </div>
                          </td>

                          {/* Level */}
                          <td className="py-2 px-3 font-mono text-[11px] text-slate-700 whitespace-nowrap">
                            {item.level || '-'}
                          </td>

                          {/* Trạng thái */}
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] ${statusBadge}`}>
                              {item.status || 'Active'}
                            </span>
                          </td>

                          {/* Khai giảng */}
                          <td className="py-2 px-3 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                            {item.startDate ? item.startDate.split(' ')[0] : '-'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Footer Note */}
            <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-1 gap-2">
              <span>
                Hiển thị <strong>{filteredList.length.toLocaleString()}</strong> / {directory.length.toLocaleString()} lượt lớp ({stats.uniqueStudents.toLocaleString()} học viên)
              </span>
              <span className="text-slate-400">
                Mẹo: Bấm trực tiếp 1-click vào <strong>App</strong>, <strong>Cam</strong> hoặc <strong>Nội bộ</strong> để đổi kiểu lớp ngay lập tức.
              </span>
            </div>
          </div>
        )}

        {/* Tab 2: Nhập nhanh / Paste dữ liệu */}
        {activeTab === 'import' && (
          <div className="flex-1 overflow-auto p-5 space-y-4">
            {/* Guidance banner */}
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-4 text-xs text-sky-900 space-y-1.5">
              <div className="flex items-center gap-2 font-bold text-sky-950">
                <Sparkles className="w-4 h-4 text-sky-600" />
                <span>Hỗ trợ dán trực tiếp từ Google Sheets, Excel hoặc DBeaver (Bảo toàn 100% học viên có nhiều lớp)</span>
              </div>
              <p className="text-slate-700 leading-relaxed">
                Hệ thống tự động sử dụng cặp <strong>Mã HV + Mã lớp</strong> làm định danh độc lập, bảo toàn trọn vẹn tất cả các lớp của học viên (không bị ghi đè khi 1 học viên học 2, 3 lớp).
                Tự động nhận diện <strong>Mã HV</strong>, <strong>Họ tên</strong>, <strong>Email</strong>, <strong>Mã lớp</strong>, <strong>Tên lớp</strong>, <strong>Kiểu lớp (App/Cam/Nội bộ)</strong>, <strong>Level</strong> và <strong>Trạng thái</strong>.
              </p>
              <div className="font-mono text-[11px] bg-white/80 p-2 rounded-lg border border-sky-100 text-slate-600">
                C-2200003 &nbsp; Đỗ Minh &nbsp; Duyên &nbsp; Finish &nbsp; EWSA20222 &nbsp; Fixed &nbsp; CEFR-A2 &nbsp; Đỗ Minh Duyên &nbsp; 2022-01-01 &nbsp; duyen.dominh@eastwestseed.com
              </div>
            </div>

            {/* Input Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-bold text-slate-800">
                Dán dữ liệu học viên (TSV/CSV) hoặc tải file:
              </label>

              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer shadow-xs transition-colors">
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Tải file .csv / .tsv</span>
                  <input
                    type="file"
                    accept=".csv,.tsv,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                {rawInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setRawInput('');
                      setPreviewItems(null);
                      setParseError(null);
                    }}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  >
                    Xóa trắng
                  </button>
                )}
              </div>
            </div>

            {/* Big Textarea */}
            <textarea
              rows={8}
              value={rawInput}
              onChange={handleTextChange}
              placeholder="Dán dữ liệu từ Sheet hoặc Excel vào đây... Ví dụ:&#10;C-2200003&#9;Đỗ Minh&#9;Duyên&#9;Finish&#9;EWSA20222&#9;Fixed&#9;CEFR-A2&#9;Đỗ Minh Duyên&#9;2022-01-01&#9;duyen.dominh@eastwestseed.com&#10;C-2200003&#9;Đỗ Minh&#9;Duyên&#9;Finish&#9;EWSB10223&#9;Fixed&#9;CEFR-B1&#9;Đỗ Minh Duyên&#9;2023-04-08&#9;duyen.dominh@eastwestseed.com"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 p-3.5 font-mono text-xs text-slate-900 leading-relaxed placeholder-slate-400 focus:bg-white focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-none"
            />

            {/* Error banner if any */}
            {parseError && (
              <div className="flex items-center gap-2 rounded-lg bg-rose-50 border border-rose-200 p-3 text-xs text-rose-800">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            {/* Instant Preview Section */}
            {previewItems && previewItems.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-xs text-slate-900">
                      Kết quả phân tích xem trước:
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                      {previewItems.length.toLocaleString()} lượt đăng ký lớp hợp lệ
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-xs font-bold">
                      {new Set(previewItems.map((i) => i.studentId.toUpperCase())).size.toLocaleString()} học viên duy nhất
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-xs font-semibold">
                      {previewItems.filter((i) => i.email && i.email.includes('@')).length.toLocaleString()} có email
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleApplyImport}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2 text-xs shadow-md hover:shadow-lg transition-all cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Áp dụng vào hệ thống ({previewItems.length.toLocaleString()} lượt lớp)</span>
                  </button>
                </div>

                {/* Preview Table (first 8 rows) */}
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-xs">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-[11px] font-semibold">
                      <tr>
                        <th className="py-2 px-2.5 w-[110px] whitespace-nowrap">Mã HV</th>
                        <th className="py-2 px-3">Họ và tên</th>
                        <th className="py-2 px-3">Email</th>
                        <th className="py-2 px-3">Mã lớp</th>
                        <th className="py-2 px-3">Tên lớp</th>
                        <th className="py-2 px-3 text-center">Kiểu lớp</th>
                        <th className="py-2 px-3">Level</th>
                        <th className="py-2 px-3">Trạng thái</th>
                        <th className="py-2 px-3">Khai giảng</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                      {previewItems.slice(0, 8).map((it, idx) => (
                        <tr key={`${it.studentId}_${it.classCode || idx}`} className="hover:bg-slate-50/80">
                          <td className="py-1.5 px-2.5 font-bold text-slate-900 w-[110px] whitespace-nowrap">{it.studentId}</td>
                          <td className="py-1.5 px-3 font-sans font-medium text-slate-800">{it.fullName}</td>
                          <td className="py-1.5 px-3 text-emerald-700 font-medium">
                            {it.email || <span className="text-slate-400 italic">Trống</span>}
                          </td>
                          <td className="py-1.5 px-3 text-slate-600">{it.classCode || '-'}</td>
                          <td className="py-1.5 px-3 font-sans text-slate-600 text-[10px]">{it.classLabel || '-'}</td>
                          <td className="py-1.5 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              it.programType === 'App' ? 'bg-emerald-100 text-emerald-800' :
                              it.programType === 'Internal' ? 'bg-amber-100 text-amber-800' :
                              'bg-blue-100 text-blue-800'
                            }`}>
                              {it.programType || 'Cam'}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 text-slate-600">{it.level || '-'}</td>
                          <td className="py-1.5 px-3">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px]">
                              {it.status || 'Active'}
                            </span>
                          </td>
                          <td className="py-1.5 px-3 text-slate-500">{it.startDate ? it.startDate.split(' ')[0] : '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {previewItems.length > 8 && (
                    <div className="p-2 text-center text-xs text-slate-500 bg-slate-50 border-t border-slate-100">
                      ... và còn {(previewItems.length - 8).toLocaleString()} lượt đăng ký lớp khác
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

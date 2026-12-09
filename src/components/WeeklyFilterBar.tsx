import React, { useEffect, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import {
  WeeklyDispatchStatus,
  formatLiveTodayVi,
  formatWeekRangeLabel,
  formatWeekShortStart,
  getCurrentWeekMondayIso,
  getWeekMonday,
  parseIsoDate,
  shiftWeekIso,
  toIsoDate,
} from '../services/weeklyDispatchService';

export type WeekFilterMode = 'all' | 'week';
export type DispatchStatusFilter = 'all' | WeeklyDispatchStatus;

interface WeeklyFilterBarProps {
  mode: WeekFilterMode;
  selectedWeekMondayIso: string;
  statusFilter: DispatchStatusFilter;
  counts: {
    totalInWeek: number;
    notSent: number;
    sent: number;
    sendLater: number;
    pendingUpdate: number;
  };
  onChangeMode: (mode: WeekFilterMode) => void;
  onChangeWeek: (mondayIso: string) => void;
  onChangeStatusFilter: (status: DispatchStatusFilter) => void;
}

export const WeeklyFilterBar: React.FC<WeeklyFilterBarProps> = ({
  mode,
  selectedWeekMondayIso,
  statusFilter,
  counts,
  onChangeMode,
  onChangeWeek,
  onChangeStatusFilter,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const currentMondayIso = getCurrentWeekMondayIso(now);
  const isCurrentWeek = mode === 'week' && selectedWeekMondayIso === currentMondayIso;
  const isNextWeek = mode === 'week' && selectedWeekMondayIso === shiftWeekIso(currentMondayIso, 1);
  const isPrevWeek = mode === 'week' && selectedWeekMondayIso === shiftWeekIso(currentMondayIso, -1);

  return (
    <section className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs space-y-2.5">
      {/* Row 1: Live Today Clock + Week Navigator */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        {/* Live Today Date & Time */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 text-white px-2.5 py-1 text-xs font-semibold">
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
            <span>Today:</span>
            <span className="font-mono-num tabular-nums text-emerald-300">
              {formatLiveTodayVi(now)}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 border border-sky-200 px-2.5 py-1 text-[11px] font-semibold text-sky-900">
            <Calendar className="w-3.5 h-3.5 text-sky-600" />
            <span>Tuần hiện tại:</span>
            <span className="font-mono-num">{formatWeekRangeLabel(currentMondayIso)}</span>
          </span>
        </div>

        {/* Week Selector Controls */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onChangeMode('all')}
            className={`px-2.5 py-1 rounded-md font-semibold border cursor-pointer transition-colors ${
              mode === 'all'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            Tất cả tuần
          </button>

          <div className="inline-flex items-center rounded-md border border-slate-300 bg-slate-50 p-0.5 gap-0.5">
            <button
              type="button"
              onClick={() => {
                onChangeMode('week');
                onChangeWeek(shiftWeekIso(selectedWeekMondayIso, -1));
              }}
              className={`p-1 rounded hover:bg-white text-slate-700 cursor-pointer ${
                isPrevWeek ? 'bg-white shadow-2xs text-slate-900' : ''
              }`}
              title="Tuần trước"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                onChangeMode('week');
                onChangeWeek(currentMondayIso);
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                isCurrentWeek
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
              title={`Lọc đúng lượt tuần này (${formatWeekRangeLabel(currentMondayIso)})`}
            >
              Tuần này ({formatWeekShortStart(currentMondayIso)})
            </button>

            <button
              type="button"
              onClick={() => {
                onChangeMode('week');
                onChangeWeek(shiftWeekIso(currentMondayIso, 1));
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer transition-colors ${
                isNextWeek
                  ? 'bg-sky-600 text-white shadow-2xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
              title="Xem lượt tuần tới (Upcoming)"
            >
              Tuần tới
            </button>

            <button
              type="button"
              onClick={() => {
                onChangeMode('week');
                onChangeWeek(shiftWeekIso(selectedWeekMondayIso, 1));
              }}
              className="p-1 rounded hover:bg-white text-slate-700 cursor-pointer"
              title="Tuần sau"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <input
            type="date"
            value={selectedWeekMondayIso}
            onChange={(e) => {
              const parsed = parseIsoDate(e.target.value);
              if (parsed) {
                onChangeMode('week');
                onChangeWeek(toIsoDate(getWeekMonday(parsed)));
              }
            }}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-mono-num text-slate-800 focus:border-sky-500 focus:outline-none cursor-pointer"
            title="Chọn ngày bất kỳ để lọc theo tuần chứa ngày đó"
          />
        </div>
      </div>

      {/* Row 2: Weekly Count Summary + Dispatch Status Filter Pills */}
      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="font-semibold text-slate-700">
          {mode === 'week' ? (
            <>
              Lượt tuần{' '}
              <span className="font-mono-num font-bold text-slate-900">
                {formatWeekRangeLabel(selectedWeekMondayIso)}
              </span>
              :{' '}
              <span className="font-mono-num font-bold text-emerald-700">
                {counts.totalInWeek} report
              </span>{' '}
              cần theo dõi đúng hạn
            </>
          ) : (
            <>
              Đang xem tất cả các tuần:{' '}
              <span className="font-mono-num font-bold text-slate-900">
                {counts.totalInWeek} report
              </span>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              {
                id: 'all',
                label: 'Tất cả',
                count: counts.totalInWeek,
                activeCls: 'bg-slate-900 text-white border-slate-900',
                idleCls: 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50',
              },
              {
                id: 'not_sent',
                label: '⬜ Chưa gửi',
                count: counts.notSent,
                activeCls: 'bg-slate-800 text-white border-slate-800',
                idleCls: 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100',
              },
              {
                id: 'sent',
                label: '✅ Đã gửi',
                count: counts.sent,
                activeCls: 'bg-emerald-600 text-white border-emerald-600',
                idleCls: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
              },
              {
                id: 'send_later',
                label: '🕒 Gửi sau',
                count: counts.sendLater,
                activeCls: 'bg-sky-600 text-white border-sky-600',
                idleCls: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
              },
              {
                id: 'pending_update',
                label: '⏳ Pending update KQ',
                count: counts.pendingUpdate,
                activeCls: 'bg-amber-600 text-white border-amber-600',
                idleCls: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
              },
            ] as const
          ).map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => onChangeStatusFilter(pill.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer transition-colors ${
                statusFilter === pill.id ? pill.activeCls : pill.idleCls
              }`}
            >
              {pill.label}{' '}
              <span className="font-mono-num tabular-nums opacity-85">({pill.count})</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

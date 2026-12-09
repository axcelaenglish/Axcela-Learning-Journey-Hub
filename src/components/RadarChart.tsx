import React, { useState } from 'react';
import { CheckpointRecord } from '../types/lj';

interface RadarChartProps {
  current: CheckpointRecord;
  baseline?: CheckpointRecord;
  isEnglish?: boolean;
}

const AXES: {
  key: keyof Pick<
    CheckpointRecord,
    'fluency' | 'coherence' | 'vocabulary' | 'grammar' | 'pronunciation'
  >;
  en: string;
  vi: string;
}[] = [
  { key: 'fluency', en: 'Fluency', vi: 'Độ trôi chảy' },
  { key: 'coherence', en: 'Coherence', vi: 'Độ mạch lạc' },
  { key: 'vocabulary', en: 'Vocabulary', vi: 'Từ vựng' },
  { key: 'grammar', en: 'Grammar', vi: 'Ngữ pháp' },
  { key: 'pronunciation', en: 'Pronunciation', vi: 'Phát âm' },
];

export const RadarChart: React.FC<RadarChartProps> = ({
  current,
  baseline,
  isEnglish = false,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 108;
  const levels = [1, 2, 3, 4, 5];

  const getPoint = (axisIdx: number, score: number) => {
    const angle = -Math.PI / 2 + (axisIdx * 2 * Math.PI) / AXES.length;
    const r = (Math.max(0, Math.min(5, score)) / 5) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const buildPolygonPoints = (record: CheckpointRecord) =>
    AXES.map((axis, idx) => {
      const pt = getPoint(idx, record[axis.key]);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    }).join(' ');

  const showBaseline = Boolean(baseline && baseline.cp !== current.cp);

  return (
    <div className="relative flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[340px] overflow-visible select-none"
        role="img"
        aria-label={isEnglish ? '5-Skill Snapshot Radar Chart' : 'Biểu đồ Radar 5 kỹ năng'}
      >
        {/* Concentric grid pentagons */}
        {levels.map((lvl) => {
          const pts = AXES.map((_, idx) => {
            const p = getPoint(idx, lvl);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth={lvl === 5 ? 1.5 : 1}
            />
          );
        })}

        {/* Axis lines & scale tick labels */}
        {AXES.map((axis, idx) => {
          const end = getPoint(idx, 5);
          const labelPos = getPoint(idx, 6.05);
          const isHovered = hoveredIdx === idx;
          return (
            <g key={axis.key}>
              <line
                x1={cx}
                y1={cy}
                x2={end.x}
                y2={end.y}
                stroke={isHovered ? '#0284C7' : '#E2E8F0'}
                strokeWidth={isHovered ? 1.75 : 1}
              />
              <text
                x={labelPos.x}
                y={labelPos.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className={`text-[11px] font-semibold transition-colors ${
                  isHovered ? 'fill-sky-700 font-bold' : 'fill-slate-700'
                }`}
              >
                {isEnglish ? axis.en : axis.en}
              </text>
            </g>
          );
        })}

        {/* Numeric ring labels along top vertical axis */}
        {levels.map((lvl) => {
          const p = getPoint(0, lvl);
          return (
            <text
              key={`tick-${lvl}`}
              x={p.x + 7}
              y={p.y + 1}
              className="fill-slate-400 text-[9px] font-mono-num font-semibold"
            >
              {lvl}
            </text>
          );
        })}

        {/* Baseline CP1 polygon (dashed) */}
        {showBaseline && baseline && (
          <polygon
            points={buildPolygonPoints(baseline)}
            fill="rgba(148, 163, 184, 0.15)"
            stroke="#94a3b8"
            strokeWidth={1.75}
            strokeDasharray="5 4"
          />
        )}

        {/* Active checkpoint polygon */}
        <polygon
          points={buildPolygonPoints(current)}
          fill="rgba(2, 132, 199, 0.20)"
          stroke="#0284c7"
          strokeWidth={2.5}
          className="transition-all duration-300"
        />

        {/* Interactive vertices */}
        {AXES.map((axis, idx) => {
          const score = current[axis.key];
          const pt = getPoint(idx, score);
          const basePt = showBaseline && baseline ? getPoint(idx, baseline[axis.key]) : null;
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={`pt-${axis.key}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              {basePt && (
                <circle
                  cx={basePt.x}
                  cy={basePt.y}
                  r={3.5}
                  fill="#94a3b8"
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 6.5 : 4.5}
                fill="#0284c7"
                stroke="#ffffff"
                strokeWidth={2}
                className="transition-all duration-150"
              />
            </g>
          );
        })}
      </svg>

      {/* Legend + Active Vertex Readout */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-5 text-xs text-slate-600 font-medium">
        <div className="flex items-center gap-2">
          <span className="inline-block h-1 w-5 rounded-full bg-sky-600" />
          <span>
            {current.cp} ({isEnglish ? 'Current' : 'Hiện tại'})
          </span>
        </div>
        {showBaseline && baseline && (
          <div className="flex items-center gap-2">
            <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-slate-400" />
            <span>
              {baseline.cp} ({isEnglish ? 'Baseline' : 'Mốc đầu'})
            </span>
          </div>
        )}
      </div>

      {hoveredIdx !== null && (
        <div className="mt-2 text-xs text-sky-800 font-mono-num bg-sky-50 px-3 py-1 rounded-full border border-sky-200">
          {isEnglish ? AXES[hoveredIdx].en : `${AXES[hoveredIdx].en} (${AXES[hoveredIdx].vi})`}:{' '}
          <strong>{current[AXES[hoveredIdx].key].toFixed(1)} / 5.0</strong>
          {showBaseline && baseline && (
            <span className="text-slate-500">
              {' '}
              (vs {baseline.cp}: {baseline[AXES[hoveredIdx].key].toFixed(1)})
            </span>
          )}
        </div>
      )}
    </div>
  );
};

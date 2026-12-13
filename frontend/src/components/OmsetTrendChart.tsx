import { useState, useMemo, useRef } from 'react';

export interface OmsetChartPoint {
  key: string;
  label: string;
  fullLabel: string;
  omset: number;
  count: number;
  sublabel?: string;
}

export type ChartMetric = 'omset' | 'trx';
export type ChartPeriod = 1 | 7 | 30;

interface OmsetTrendChartProps {
  title: string;
  points: OmsetChartPoint[];
  metric: ChartMetric;
  onMetricChange: (m: ChartMetric) => void;
  period: ChartPeriod;
  onPeriodChange: (p: ChartPeriod) => void;
  loading?: boolean;
}

interface CoordPoint {
  x: number;
  y: number;
  data: OmsetChartPoint;
}

/**
 * Monotone cubic Hermite spline (Fritsch-Carlson) agar kurva halus tanpa overshoot di bawah nol.
 */
function buildMonotonePath(pts: CoordPoint[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;

  const n = pts.length;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    d.push(dx === 0 ? 0 : (pts[i + 1].y - pts[i].y) / dx);
  }

  const m: number[] = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = (d[i - 1] + d[i]) / 2;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const h = Math.hypot(a, b);
      if (h > 3) {
        const t = 3 / h;
        m[i] = t * a * d[i];
        m[i + 1] = t * b * d[i];
      }
    }
  }

  let path = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (pts[i + 1].x - pts[i].x) / 3;
    const cp1x = pts[i].x + dx;
    const cp1y = pts[i].y + m[i] * dx;
    const cp2x = pts[i + 1].x - dx;
    const cp2y = pts[i + 1].y - m[i + 1] * dx;
    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${pts[i + 1].x.toFixed(2)} ${pts[i + 1].y.toFixed(2)}`;
  }
  return path;
}

function formatYAxisTick(value: number, metric: ChartMetric): string {
  if (metric === 'trx') {
    return `${Math.round(value)} Trx`;
  }
  if (value === 0) return 'Rp 0rb';
  if (value >= 1_000_000) {
    return `Rp ${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}jt`;
  }
  return `Rp ${Math.round(value / 1000)}rb`;
}

function computeNiceMax(rawMax: number, metric: ChartMetric): number {
  if (metric === 'trx') {
    if (rawMax <= 0) return 4;
    return Math.max(4, Math.ceil(rawMax / 4) * 4);
  }
  if (rawMax <= 0) return 350000;
  if (rawMax <= 350000) return 350000;
  if (rawMax <= 1_000_000) return Math.ceil(rawMax / 100_000) * 100_000;
  return Math.ceil(rawMax / 250_000) * 250_000;
}

const VB_W = 860;
const VB_H = 265;
const PAD_L = 72;
const PAD_R = 26;
const PAD_T = 22;
const PAD_B = 34;
const PLOT_W = VB_W - PAD_L - PAD_R;
const PLOT_H = VB_H - PAD_T - PAD_B;
const BASE_Y = PAD_T + PLOT_H;

export default function OmsetTrendChart({
  title,
  points,
  metric,
  onMetricChange,
  period,
  onPeriodChange,
  loading = false,
}: OmsetTrendChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const { coords, maxVal, linePath, areaPath, yTicks } = useMemo(() => {
    const vals = points.map((p) => (metric === 'omset' ? p.omset : p.count));
    const rawMax = Math.max(...vals, 0);
    const niceMax = computeNiceMax(rawMax, metric);

    const mapped: CoordPoint[] = points.map((p, idx) => {
      const val = metric === 'omset' ? p.omset : p.count;
      const x = points.length <= 1 ? PAD_L + PLOT_W / 2 : PAD_L + (idx / (points.length - 1)) * PLOT_W;
      const y = BASE_Y - (val / niceMax) * PLOT_H;
      return { x, y, data: p };
    });

    const line = buildMonotonePath(mapped);
    const area =
      mapped.length > 0
        ? `${line} L ${mapped[mapped.length - 1].x.toFixed(2)} ${BASE_Y} L ${mapped[0].x.toFixed(2)} ${BASE_Y} Z`
        : '';

    const ticks = [1, 0.75, 0.5, 0.25, 0].map((ratio) => ({
      value: niceMax * ratio,
      y: BASE_Y - ratio * PLOT_H,
    }));

    return { coords: mapped, maxVal: niceMax, linePath: line, areaPath: area, yTicks: ticks };
  }, [points, metric]);

  const updateHoverFromClientX = (clientX: number) => {
    if (!svgRef.current || coords.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * VB_W;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < coords.length; i++) {
      const dist = Math.abs(coords[i].x - svgX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    setHoverIndex(bestIdx);
  };

  const activePoint = hoverIndex !== null && coords[hoverIndex] ? coords[hoverIndex] : null;

  // Tentukan label X-axis yang ditampilkan agar rapi di 30 hari
  const shouldShowXLabel = (idx: number, total: number) => {
    if (total <= 10) return true;
    if (idx === 0 || idx === total - 1) return true;
    return idx % 5 === 0;
  };

  // Hitung posisi tooltip agar tidak terpotong di kiri/kanan/atas
  const tooltipStyle = useMemo(() => {
    if (!activePoint) return undefined;
    const leftPct = (activePoint.x / VB_W) * 100;
    const topPct = (activePoint.y / VB_H) * 100;
    const translateX = leftPct < 18 ? '-12%' : leftPct > 82 ? '-88%' : '-50%';
    const placeBelow = topPct < 38;
    const translateY = placeBelow ? '16px' : 'calc(-100% - 16px)';
    return {
      left: `${leftPct}%`,
      top: `${topPct}%`,
      transform: `translate(${translateX}, ${translateY})`,
    };
  }, [activePoint]);

  return (
    <div className="metallic-glass rounded-2xl p-5 sm:p-6 bg-[#1c2432]/95 border border-white/15 shadow-2xl space-y-5 transition-all duration-300 ease-out hover:border-slate-300/35 hover:shadow-[0_24px_50px_rgba(0,0,0,0.42),0_0_24px_rgba(155,183,212,0.16)]">
      {/* Header & Toggle Pills */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-headline font-black text-sm sm:text-base text-white uppercase tracking-wider">
            {title}
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-400">
            Arahkan kursor pada kurva grafik untuk melihat rincian secara interaktif.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Toggle Metric: OMSET (RP) vs JUMLAH TRX */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#101620] border border-white/10">
            <button
              type="button"
              onClick={() => onMetricChange('omset')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-headline uppercase tracking-wider transition-all cursor-pointer active:scale-95 ${
                metric === 'omset'
                  ? 'bg-white text-neutral-900 font-black shadow-sm'
                  : 'text-slate-300 hover:text-white font-bold'
              }`}
            >
              Omset (Rp)
            </button>
            <button
              type="button"
              onClick={() => onMetricChange('trx')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-headline uppercase tracking-wider transition-all cursor-pointer active:scale-95 ${
                metric === 'trx'
                  ? 'bg-white text-neutral-900 font-black shadow-sm'
                  : 'text-slate-300 hover:text-white font-bold'
              }`}
            >
              Jumlah Trx
            </button>
          </div>

          {/* Toggle Period: HARI INI, 7 HARI, 30 HARI */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#101620] border border-white/10">
            {[
              { id: 1 as ChartPeriod, label: 'Hari Ini' },
              { id: 7 as ChartPeriod, label: '7 Hari' },
              { id: 30 as ChartPeriod, label: '30 Hari' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onPeriodChange(p.id)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-headline uppercase tracking-wider transition-all cursor-pointer active:scale-95 ${
                  period === p.id
                    ? 'bg-white text-neutral-900 font-black shadow-sm'
                    : 'text-slate-300 hover:text-white font-bold'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart SVG Plot */}
      <div className="relative w-full select-none">
        {loading ? (
          <div className="h-[220px] sm:h-[260px] flex items-center justify-center text-xs text-slate-400">
            Memuat grafik transaksi...
          </div>
        ) : coords.length === 0 ? (
          <div className="h-[220px] sm:h-[260px] flex items-center justify-center text-xs text-slate-400">
            Belum ada data grafik untuk rentang waktu ini.
          </div>
        ) : (
          <div className="relative w-full">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${VB_W} ${VB_H}`}
              className="w-full h-auto overflow-visible touch-pan-y cursor-crosshair"
              onMouseMove={(e) => updateHoverFromClientX(e.clientX)}
              onTouchMove={(e) => {
                if (e.touches[0]) updateHoverFromClientX(e.touches[0].clientX);
              }}
              onMouseLeave={() => setHoverIndex(null)}
            >
              <defs>
                <linearGradient id="omsetAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#9cb4cc" stopOpacity="0.34" />
                  <stop offset="65%" stopColor="#7b92ad" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#1c2432" stopOpacity="0" />
                </linearGradient>
                <filter id="omsetCurveGlow" x="-15%" y="-30%" width="130%" height="160%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Y-Axis Gridlines & Labels */}
              {yTicks.map((t, i) => (
                <g key={i}>
                  <line
                    x1={PAD_L}
                    y1={t.y}
                    x2={VB_W - PAD_R}
                    y2={t.y}
                    stroke="rgba(255,255,255,0.07)"
                    strokeDasharray="3 4"
                    strokeWidth="1"
                  />
                  <text
                    x={PAD_L - 12}
                    y={t.y + 3.5}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {formatYAxisTick(t.value, metric)}
                  </text>
                </g>
              ))}

              {/* Area Fill */}
              <path d={areaPath} fill="url(#omsetAreaGrad)" />

              {/* Glowing Smooth Curve */}
              <path
                d={linePath}
                fill="none"
                stroke="#dce8f5"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                filter="url(#omsetCurveGlow)"
              />

              {/* Hover Vertical Dashed Line */}
              {activePoint && (
                <line
                  x1={activePoint.x}
                  y1={PAD_T}
                  x2={activePoint.x}
                  y2={BASE_Y}
                  stroke="rgba(255,255,255,0.5)"
                  strokeDasharray="3 4"
                  strokeWidth="1.25"
                />
              )}

              {/* Data Points */}
              {coords.map((pt, idx) => {
                const isActive = hoverIndex === idx;
                if (coords.length > 14 && !isActive && pt.data.omset === 0 && pt.data.count === 0) {
                  return null;
                }
                return (
                  <g key={pt.data.key}>
                    {isActive && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={8}
                        fill="rgba(167, 201, 248, 0.25)"
                        stroke="rgba(167, 201, 248, 0.6)"
                        strokeWidth="1"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isActive ? 4.5 : coords.length > 15 ? 3 : 4}
                      fill={isActive ? '#ffffff' : '#141b25'}
                      stroke="#c2d4e6"
                      strokeWidth={isActive ? 2.5 : 2}
                    />
                  </g>
                );
              })}

              {/* X-Axis Labels */}
              {coords.map((pt, idx) =>
                shouldShowXLabel(idx, coords.length) ? (
                  <text
                    key={`x-${pt.data.key}`}
                    x={pt.x}
                    y={VB_H - 8}
                    textAnchor="middle"
                    fill={hoverIndex === idx ? '#e2ecf5' : '#94a3b8'}
                    fontSize="10"
                    fontWeight={hoverIndex === idx ? '700' : '600'}
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {pt.data.label}
                  </text>
                ) : null
              )}
            </svg>

            {/* Interactive Floating Tooltip */}
            {activePoint && tooltipStyle && (
              <div
                style={tooltipStyle}
                className="absolute z-20 pointer-events-none min-w-[165px] rounded-xl bg-[#0f1621]/95 border border-white/20 px-3.5 py-2.5 shadow-[0_14px_35px_rgba(0,0,0,0.65)] backdrop-blur-md transition-all duration-75"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300">
                  <span className="material-symbols-outlined text-[14px] text-[#9cb4cc]">
                    {period === 1 ? 'schedule' : 'calendar_today'}
                  </span>
                  <span>{activePoint.data.fullLabel}</span>
                </div>
                <div className="mt-1 font-headline font-black text-base sm:text-lg text-white tabular-nums">
                  {metric === 'omset'
                    ? `Rp ${activePoint.data.omset.toLocaleString('id-ID')}`
                    : `${activePoint.data.count} Transaksi`}
                </div>
                <div className="mt-0.5 text-[10px] text-slate-400">
                  {activePoint.data.count} Trx
                  {activePoint.data.sublabel ? ` • ${activePoint.data.sublabel}` : ''}
                </div>
              </div>
            )}

            {/* Invisible accessible max indicator */}
            <span className="sr-only">Skala maksimum {maxVal}</span>
          </div>
        )}
      </div>
    </div>
  );
}

import React, { useId, useMemo, useState } from 'react';
import { generateDataVisPalette } from '../../core/engines/color-engine/cvd-palettes';
import type { ChartSeriesSpec, DonutSegmentSpec } from '../../core/schemas/page.schema';
import { useUIControl } from '../../react/providers/UIControlProvider';
import { Badge } from '../../react/primitives/BadgeAvatar';

export interface ChartDataPoint {
  id: string;
  label: string;
  value: number;
}

export interface ChartBlockProps {
  title?: string;
  subtitle?: string;
  badge?: string;
  variant?: 'bar' | 'area' | 'line' | 'donut';
  /** Legacy/bar dataset */
  data?: ChartDataPoint[];
  selectedId?: string | null;
  onSelectPoint?: (point: ChartDataPoint) => void;
  /** Area / Line multi-series dataset */
  categories?: string[];
  series?: ChartSeriesSpec[];
  highlightIndex?: number;
  metricTabs?: string[];
  granularityTabs?: string[];
  footerNote?: string;
  /** Donut / Ring dataset */
  segments?: DonutSegmentSpec[];
  donutCenter?: { label: string; value: string; delta?: string };
  pipelineStages?: Array<{ label: string; share: number; tone?: 'primary' | 'secondary' | 'info' | 'warning' }>;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${points[0].x},${points[0].y}`;
  let d = `M${points[0].x},${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C${cx},${p0.y} ${cx},${p1.y} ${p1.x},${p1.y}`;
  }
  return d;
}

const STAGE_BG: Record<string, string> = {
  primary: 'bg-[var(--uie-accent-primary)]',
  secondary: 'bg-[var(--uie-success)]',
  info: 'bg-[var(--uie-info)]',
  warning: 'bg-[var(--uie-warning)]',
};

export const ChartBlock: React.FC<ChartBlockProps> = ({
  title,
  subtitle,
  badge,
  variant = 'bar',
  data = [],
  selectedId,
  onSelectPoint,
  categories = [],
  series = [],
  highlightIndex,
  metricTabs,
  granularityTabs,
  footerNote,
  segments = [],
  donutCenter,
  pipelineStages,
}) => {
  const { resolved } = useUIControl();
  const uid = useId().replace(/:/g, '');
  const paletteCount =
    variant === 'donut'
      ? Math.max(segments.length, 4)
      : variant === 'area' || variant === 'line'
        ? Math.max(series.length, 2)
        : data.length;
  const palette = useMemo(
    () => generateDataVisPalette(paletteCount, resolved.theme.cvdSafeMode),
    [paletteCount, resolved.theme.cvdSafeMode]
  );

  const [activeMetric, setActiveMetric] = useState(0);
  const [activeGranularity, setActiveGranularity] = useState(Math.min(1, (granularityTabs?.length ?? 1) - 1));
  const [hoveredIdx, setHoveredIdx] = useState<number>(
    highlightIndex ?? Math.max(0, Math.floor(categories.length * 0.65))
  );

  if (variant === 'area' || variant === 'line') {
    const scaleFactor = activeMetric === 0 ? 1 : activeMetric === 1 ? 0.78 : 0.34;
    const granOffset = activeGranularity === 0 ? 0.92 : activeGranularity === 2 ? 1.12 : 1;
    const effectiveSeries = series.map((s, si) => ({
      ...s,
      color: s.color ?? palette[si] ?? 'var(--uie-accent-primary)',
      scaled: s.values.map((v) => Math.round(v * scaleFactor * granOffset)),
    }));
    const allVals = effectiveSeries.flatMap((s) => s.scaled);
    const maxVal = Math.max(1, ...allVals);
    const w = 800;
    const h = 230;
    const padY = 20;
    const safeHover = Math.min(hoveredIdx, Math.max(0, categories.length - 1));

    const coordsPerSeries = effectiveSeries.map((s) =>
      s.scaled.map((v, i) => ({
        x: categories.length <= 1 ? w / 2 : Math.round((i / (categories.length - 1)) * w),
        y: Math.round(h - padY - (v / maxVal) * (h - padY * 2)),
        val: v,
      }))
    );

    const activeX = coordsPerSeries[0]?.[safeHover]?.x ?? Math.round(w * 0.65);

    return (
      <div className="space-y-3">
        {(title || metricTabs || granularityTabs) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                {title && <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">{title}</h3>}
                {badge && <Badge tone="success">{badge}</Badge>}
              </div>
              {subtitle && <p className="text-xs text-[var(--uie-text-muted)] mt-0.5">{subtitle}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {metricTabs && metricTabs.length > 0 && (
                <div className="inline-flex items-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-0.5 text-[11px]">
                  {metricTabs.map((tab, idx) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveMetric(idx)}
                      className={`px-2 py-0.5 rounded-[4px] font-medium cursor-pointer transition-colors ${
                        activeMetric === idx
                          ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold'
                          : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>
              )}
              {granularityTabs && granularityTabs.length > 0 && (
                <div className="inline-flex items-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-0.5 text-[11px]">
                  {granularityTabs.map((g, idx) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setActiveGranularity(idx)}
                      className={`px-2 py-0.5 rounded-[4px] font-mono cursor-pointer transition-colors ${
                        activeGranularity === idx
                          ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] font-semibold shadow-xs'
                          : 'text-[var(--uie-text-secondary)]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <div className="relative w-full h-64">
          <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="w-full h-full overflow-visible">
            <defs>
              {effectiveSeries.map((s, si) => (
                <linearGradient key={s.id} id={`${uid}-grad-${si}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
                  <stop offset="95%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>

            {[30, 85, 140, 195].map((yLine) => (
              <line
                key={yLine}
                x1={0}
                x2={w}
                y1={yLine}
                y2={yLine}
                stroke="var(--uie-border-subtle)"
                strokeDasharray="3 3"
              />
            ))}

            {effectiveSeries.map((s, si) => {
              const pts = coordsPerSeries[si] ?? [];
              const linePath = buildSmoothPath(pts);
              const areaPath = pts.length ? `${linePath} L${w},${h} L0,${h} Z` : '';
              return (
                <g key={s.id}>
                  {variant === 'area' && areaPath && (
                    <path d={areaPath} fill={`url(#${uid}-grad-${si})`} />
                  )}
                  {linePath && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke={s.color}
                      strokeWidth={si === 0 ? 2.5 : 2}
                      strokeLinecap="round"
                    />
                  )}
                </g>
              );
            })}

            {/* Interactive Crosshair */}
            <line
              x1={activeX}
              x2={activeX}
              y1={8}
              y2={h - 6}
              stroke="var(--uie-accent-primary)"
              strokeDasharray="2 2"
              strokeWidth={1.2}
            />
            {coordsPerSeries.map((pts, si) => {
              const pt = pts[safeHover];
              if (!pt) return null;
              return (
                <circle
                  key={si}
                  cx={pt.x}
                  cy={pt.y}
                  r={si === 0 ? 4.5 : 3.5}
                  fill="var(--uie-bg-surface)"
                  stroke={effectiveSeries[si].color}
                  strokeWidth={2}
                />
              );
            })}

            {/* Invisible hover/click hit strips */}
            {categories.map((cat, idx) => {
              const step = w / Math.max(1, categories.length);
              return (
                <rect
                  key={cat}
                  x={idx * step}
                  y={0}
                  width={step}
                  height={h}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => setHoveredIdx(idx)}
                />
              );
            })}
          </svg>

          {/* Crisp Floating Tooltip */}
          {categories[safeHover] && (
            <div className="pointer-events-none absolute top-3 right-4 z-10 w-44 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)]/95 backdrop-blur-md p-2.5 shadow-[var(--uie-shadow-md)] text-[11px]">
              <div className="flex items-center justify-between pb-1 mb-1 border-b border-[var(--uie-border-subtle)] font-mono text-[10px] text-[var(--uie-text-muted)]">
                <span>{categories[safeHover]}</span>
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--uie-success)]" />
              </div>
              {effectiveSeries.map((s, si) => (
                <div key={s.id} className="flex items-center justify-between py-0.5">
                  <span className="inline-flex items-center gap-1.5 text-[var(--uie-text-secondary)]">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </span>
                  <span className="font-mono font-semibold text-[var(--uie-text-primary)]">
                    ${(coordsPerSeries[si]?.[safeHover]?.val ?? 0).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {categories.length > 0 && (
          <div className="flex items-center justify-between text-[10px] font-mono text-[var(--uie-text-muted)] px-1">
            {categories.map((cat, i) => (
              <button
                key={cat}
                type="button"
                onClick={() => setHoveredIdx(i)}
                className={`cursor-pointer ${
                  i === safeHover ? 'text-[var(--uie-accent-primary)] font-bold' : ''
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)] text-xs">
          <div className="flex flex-wrap items-center gap-4">
            {effectiveSeries.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5 font-medium text-[var(--uie-text-primary)]">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                {s.label}
              </span>
            ))}
          </div>
          {footerNote && (
            <span className="font-mono text-[11px] text-[var(--uie-text-muted)]">{footerNote}</span>
          )}
        </div>
      </div>
    );
  }

  if (variant === 'donut') {
    const total = Math.max(1, segments.reduce((sum, s) => sum + s.value, 0));
    const r = 38;
    const circ = 2 * Math.PI * r;
    let accum = 0;

    return (
      <div className="space-y-3">
        {(title || subtitle) && (
          <div>
            {title && <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">{title}</h3>}
            {subtitle && <p className="text-xs text-[var(--uie-text-muted)] mt-0.5">{subtitle}</p>}
          </div>
        )}

        <div className="relative flex items-center justify-center py-2">
          <svg className="w-44 h-44 -rotate-90" viewBox="0 0 100 100" role="img" aria-label={title ?? 'Donut chart'}>
            <circle cx="50" cy="50" r={r} fill="transparent" stroke="var(--uie-bg-subtle)" strokeWidth="9" />
            {segments.map((seg, idx) => {
              const frac = seg.value / total;
              const dash = frac * circ;
              const offset = -accum;
              accum += dash;
              const color = seg.color ?? palette[idx] ?? 'var(--uie-accent-primary)';
              return (
                <circle
                  key={seg.id}
                  cx="50"
                  cy="50"
                  r={r}
                  fill="transparent"
                  stroke={color}
                  strokeWidth="9"
                  strokeDasharray={`${dash.toFixed(2)} ${circ.toFixed(2)}`}
                  strokeDashoffset={offset.toFixed(2)}
                />
              );
            })}
          </svg>
          {donutCenter && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)]">
                {donutCenter.label}
              </span>
              <span className="text-xl font-bold text-[var(--uie-text-primary)] leading-tight">
                {donutCenter.value}
              </span>
              {donutCenter.delta && (
                <span className="text-[10px] font-mono font-semibold text-[var(--uie-success)]">
                  {donutCenter.delta}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
          {segments.map((seg, idx) => {
            const color = seg.color ?? palette[idx] ?? 'var(--uie-accent-primary)';
            const pct = seg.shareText ?? `${Math.round((seg.value / total) * 100)}%`;
            return (
              <div
                key={seg.id}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                <span className="text-[var(--uie-text-secondary)] truncate">{seg.label}:</span>
                <span className="ml-auto font-semibold text-[var(--uie-text-primary)]">{pct}</span>
              </div>
            );
          })}
        </div>

        {pipelineStages && pipelineStages.length > 0 && (
          <div className="pt-2 space-y-1.5">
            <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)]">
              Conversion Pipeline Efficiency
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono text-[var(--uie-text-secondary)]">
              {pipelineStages.map((st, idx) => (
                <React.Fragment key={st.label}>
                  <span className={idx === pipelineStages.length - 1 ? 'text-[var(--uie-success)] font-semibold' : ''}>
                    {st.label}
                  </span>
                  {idx < pipelineStages.length - 1 && <span aria-hidden="true">→</span>}
                </React.Fragment>
              ))}
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--uie-bg-subtle)] flex overflow-hidden">
              {pipelineStages.map((st) => (
                <div
                  key={st.label}
                  className={`h-full ${STAGE_BG[st.tone ?? 'primary'] ?? 'bg-[var(--uie-accent-primary)]'}`}
                  style={{ width: `${st.share}%` }}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="space-y-3">
      {title && (
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[var(--uie-text-primary)]">{title}</span>
          {resolved.theme.cvdSafeMode !== 'none' && (
            <Badge tone="info">CVD: {resolved.theme.cvdSafeMode}</Badge>
          )}
        </div>
      )}

      <svg viewBox="0 0 420 170" className="w-full h-44 overflow-visible" role="img" aria-label={title ?? 'Chart'}>
        {data.map((d, idx) => {
          const barW = Math.max(18, Math.floor(380 / Math.max(1, data.length)) - 12);
          const x = 20 + idx * (barW + 12);
          const h = Math.round((d.value / max) * 120);
          const y = 135 - h;
          const active = !selectedId || selectedId === d.id;

          return (
            <g
              key={d.id}
              onClick={() => onSelectPoint?.(d)}
              className="cursor-pointer"
              opacity={active ? 1 : 0.4}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={h}
                rx={4}
                fill={palette[idx] ?? 'var(--uie-accent-primary)'}
              />
              <text x={x + barW / 2} y={152} fontSize="10" textAnchor="middle" fill="var(--uie-text-secondary)">
                {d.label}
              </text>
              <text x={x + barW / 2} y={y - 5} fontSize="10" textAnchor="middle" fill="var(--uie-text-primary)">
                {d.value}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export default ChartBlock;

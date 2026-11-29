import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Chart as ChartInstance,
  ChartConfiguration,
  ChartType,
  Plugin,
} from 'chart.js';
import { Download } from 'lucide-react';
import { generateDataVisPalette } from '../../core/engines/color-engine/cvd-palettes';
import { compileColorTokens } from '../../core/engines/color-engine/scale-generator';
import type { ChartSeriesSpec, DonutSegmentSpec } from '../../core/schemas/page.schema';
import { useUIControl } from '../../react/providers/UIControlProvider';
import { Badge } from '../../react/primitives/BadgeAvatar';
import { EngineButton } from '../../react/primitives/Button';
import { barValueLabels, canRenderCanvasChart, loadChartJs } from './chart-js';

export type ChartVariant =
  | 'bar'
  | 'horizontal-bar'
  | 'stacked-bar'
  | 'area'
  | 'line'
  | 'donut'
  | 'pie'
  | 'radar'
  | 'polar-area'
  | 'bubble'
  | 'mixed'
  | 'scatter';

export interface ChartDataPoint {
  id: string;
  label: string;
  value: number;
}

export interface ChartBlockProps {
  title?: string;
  subtitle?: string;
  badge?: string;
  variant?: ChartVariant;
  /** Bar / Radar / Polar dataset */
  data?: ChartDataPoint[];
  selectedId?: string | null;
  onSelectPoint?: (point: ChartDataPoint) => void;
  /** Multi-series dataset (Area, Line, Stacked Bar, Radar) */
  categories?: string[];
  series?: ChartSeriesSpec[];
  highlightIndex?: number;
  metricTabs?: string[];
  granularityTabs?: string[];
  footerNote?: string;
  /** Donut / Pie / Polar dataset */
  segments?: DonutSegmentSpec[];
  donutCenter?: { label: string; value: string; delta?: string };
  pipelineStages?: Array<{ label: string; share: number; tone?: 'primary' | 'secondary' | 'info' | 'warning' }>;
  /** Allow switching chart visualization live */
  allowTypeSwitch?: boolean;
  /** Show PNG export button powered by Chart.js toBase64Image() */
  allowExportPng?: boolean;
  /** Chart canvas height in pixels */
  heightPx?: number;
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
  allowTypeSwitch = false,
  allowExportPng = false,
  heightPx,
}) => {
  const { resolved, resolvedThemeMode } = useUIControl();
  const [liveVariant, setLiveVariant] = useState<ChartVariant>(variant);
  useEffect(() => {
    setLiveVariant(variant);
  }, [variant]);

  const [activeMetric, setActiveMetric] = useState(0);
  const [activeGranularity, setActiveGranularity] = useState(
    Math.min(1, Math.max(0, (granularityTabs?.length ?? 1) - 1))
  );
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(highlightIndex ?? null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<ChartInstance | null>(null);

  const isRadialSegments =
    liveVariant === 'donut' || liveVariant === 'pie' || liveVariant === 'polar-area';
  const isMultiSeries =
    series.length > 0 &&
    (liveVariant === 'area' ||
      liveVariant === 'line' ||
      liveVariant === 'stacked-bar' ||
      liveVariant === 'radar' ||
      liveVariant === 'bar' ||
      liveVariant === 'mixed' ||
      liveVariant === 'scatter' ||
      liveVariant === 'bubble');

  const paletteCount = isRadialSegments
    ? Math.max(segments.length, 4)
    : isMultiSeries
      ? Math.max(series.length, 2)
      : Math.max(data.length, 4);

  const palette = useMemo(
    () => generateDataVisPalette(paletteCount, resolved.theme.cvdSafeMode),
    [paletteCount, resolved.theme.cvdSafeMode]
  );

  // Theme colors come from the compiled token sheet, not from DOM lookup, so a
  // light→dark switch repaints the canvas with the new theme on the same tick.
  const themeVars = useMemo(
    () => compileColorTokens(resolved.theme, resolvedThemeMode).cssVars,
    [resolved.theme, resolvedThemeMode]
  );

  const resolveColorInput = (color: string | undefined, fallback: string): string => {
    if (!color) return fallback;
    const varMatch = /^var\((--[^)]+)\)$/.exec(color.trim());
    if (varMatch) return themeVars[varMatch[1]] ?? fallback;
    return color;
  };

  // Scaled values for multi-series tabs
  const effectiveSeries = useMemo(() => {
    const scaleFactor = activeMetric === 0 ? 1 : activeMetric === 1 ? 0.78 : 0.34;
    const granOffset = activeGranularity === 0 ? 0.92 : activeGranularity === 2 ? 1.12 : 1;
    return series.map((s, si) => ({
      ...s,
      resolvedColor: s.color ?? palette[si] ?? '#4f46e5',
      scaled: (s.values ?? []).map((v) => Math.round(v * scaleFactor * granOffset)),
    }));
  }, [series, activeMetric, activeGranularity, palette]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canRenderCanvasChart()) return;
    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    const textPrimary = themeVars['--uie-text-primary'] ?? '#0f172a';
    const textMuted = themeVars['--uie-text-muted'] ?? '#64748b';
    const borderSubtle = themeVars['--uie-border-subtle'] ?? '#e2e8f0';
    const bgSurface = themeVars['--uie-bg-surface'] ?? '#ffffff';
    const bgElevated = themeVars['--uie-bg-elevated'] ?? '#ffffff';
    const accentPrimary = themeVars['--uie-accent-primary'] ?? '#4f46e5';
    const successColor = themeVars['--uie-success'] ?? '#16a34a';

    // Paint the canvas with the app surface so charts never sit on an unstyled
    // light/dark patch after a theme switch.
    const chartSurface: Plugin = {
      id: 'uieChartSurface',
      beforeDraw(chart) {
        const { ctx } = chart;
        ctx.save();
        ctx.fillStyle = bgSurface;
        ctx.fillRect(0, 0, chart.width, chart.height);
        ctx.restore();
      },
    };

    chartInstanceRef.current?.destroy();

    const makeVerticalGradient = (hexOrRgb: string) => {
      const grad = ctx!.createLinearGradient(0, 0, 0, heightPx ?? 240);
      if (hexOrRgb.startsWith('#') && hexOrRgb.length === 7) {
        grad.addColorStop(0, `${hexOrRgb}42`);
        grad.addColorStop(0.9, `${hexOrRgb}05`);
      } else {
        grad.addColorStop(0, 'rgba(79, 70, 229, 0.25)');
        grad.addColorStop(1, 'rgba(79, 70, 229, 0)');
      }
      return grad;
    };

    const commonTooltip = {
      backgroundColor: bgElevated,
      titleColor: textPrimary,
      bodyColor: textPrimary,
      borderColor: borderSubtle,
      borderWidth: 1,
      padding: 10,
      cornerRadius: 8,
    };

    let config: ChartConfiguration;

    if (isRadialSegments) {
      const chartType: ChartType =
        liveVariant === 'pie'
          ? 'pie'
          : liveVariant === 'polar-area'
            ? 'polarArea'
            : 'doughnut';
      const colors = segments.map((seg, idx) =>
        resolveColorInput(seg.color, palette[idx] ?? accentPrimary)
      );

      // Center content is painted on the canvas below Chart.js tooltips, so it
      // stays visible without covering the hover tooltip.
      const donutCenterPlugin: Plugin = {
        id: 'uieDonutCenter',
        afterDatasetsDraw(chart) {
          if (!donutCenter) return;
          const { ctx, chartArea } = chart;
          if (!chartArea) return;
          const cx = (chartArea.left + chartArea.right) / 2;
          const cy = (chartArea.top + chartArea.bottom) / 2;
          const mono = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
          ctx.save();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = textMuted;
          ctx.font = `600 10px ${mono}`;
          ctx.fillText(donutCenter.label.toUpperCase(), cx, cy - 20);
          ctx.fillStyle = textPrimary;
          ctx.font = '700 20px system-ui, -apple-system, Segoe UI, sans-serif';
          ctx.fillText(donutCenter.value, cx, cy + 1);
          if (donutCenter.delta) {
            ctx.fillStyle = successColor;
            ctx.font = `600 10px ${mono}`;
            ctx.fillText(donutCenter.delta, cx, cy + 22);
          }
          ctx.restore();
        },
      };

      config = {
        type: chartType,
        plugins:
          chartType === 'doughnut' && donutCenter
            ? [chartSurface, donutCenterPlugin]
            : [chartSurface],
        data: {
          labels: segments.map((s) => s.label),
          datasets: [
            {
              data: segments.map((s) => s.value),
              backgroundColor: colors,
              borderColor: bgSurface,
              borderWidth: 2,
              hoverOffset: 6,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          ...(chartType === 'doughnut' ? { cutout: '72%' } : {}),
          plugins: {
            legend: { display: false },
            tooltip: commonTooltip,
          },
          scales:
            chartType === 'polarArea'
              ? {
                  r: {
                    grid: { color: borderSubtle },
                    ticks: { color: textMuted, backdropColor: 'transparent' },
                  },
                }
              : undefined,
        },
      };
    } else if (liveVariant === 'bubble' || liveVariant === 'scatter') {
      const isBubble = liveVariant === 'bubble';
      const fallbackMax = Math.max(1, ...data.map((d) => d.value));
      const datasets = (
        series.length > 0
          ? series.map((s, si) => {
              const c = resolveColorInput(s.color, palette[si] ?? accentPrimary);
              const seriesMax = Math.max(1, ...(s.values ?? []));
              const points = isBubble
                ? s.bubbles && s.bubbles.length > 0
                  ? s.bubbles
                  : (s.values ?? []).map((v, i) => ({
                      x: i + 1,
                      y: v,
                      r: 6 + (v / seriesMax) * 18,
                    }))
                : s.points && s.points.length > 0
                  ? s.points
                  : (s.values ?? []).map((v, i) => ({ x: i + 1, y: v }));
              return {
                label: s.label,
                data: points,
                backgroundColor: isBubble ? `${c}88` : c,
                borderColor: c,
                borderWidth: isBubble ? 1.5 : 0,
                pointRadius: isBubble ? undefined : 4,
                pointHoverRadius: isBubble ? undefined : 6,
                showLine: false,
              };
            })
          : [
              {
                label: title ?? 'Value',
                data: data.map((d, i) =>
                  isBubble
                    ? { x: i + 1, y: d.value, r: 8 + (d.value / fallbackMax) * 20 }
                    : { x: i + 1, y: d.value }
                ),
                backgroundColor: isBubble ? `${accentPrimary}88` : accentPrimary,
                borderColor: accentPrimary,
                borderWidth: isBubble ? 1.5 : 0,
                pointRadius: isBubble ? undefined : 4,
                pointHoverRadius: isBubble ? undefined : 6,
                showLine: false,
              },
            ]
      );

      config = {
        type: isBubble ? 'bubble' : 'scatter',
        plugins: [chartSurface],
        data: { datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          interaction: { mode: 'nearest', intersect: true },
          plugins: {
            legend: { display: false },
            tooltip: commonTooltip,
          },
          scales: {
            x: {
              type: 'linear',
              position: 'bottom',
              beginAtZero: true,
              grid: { color: borderSubtle },
              ticks: { color: textMuted, font: { size: 11 } },
            },
            y: {
              beginAtZero: true,
              grid: { color: borderSubtle },
              ticks: { color: textMuted, font: { size: 11 } },
            },
          },
        },
      } as ChartConfiguration;
    } else if (isMultiSeries) {
      const isArea = liveVariant === 'area';
      const isRadar = liveVariant === 'radar';
      const isStackedBar = liveVariant === 'stacked-bar';
      const isMixed = liveVariant === 'mixed';
      const chartType: ChartType = isRadar
        ? 'radar'
        : isStackedBar || liveVariant === 'bar' || isMixed
          ? 'bar'
          : 'line';

      config = {
        type: chartType,
        plugins: [chartSurface],
        data: {
          labels: categories,
          datasets: effectiveSeries.map((s, si) => {
            const c = resolveColorInput(s.resolvedColor, accentPrimary);
            return {
              label: s.label,
              data: s.scaled,
              ...(isMixed ? { type: s.type ?? (si % 2 === 0 ? 'bar' : 'line') } : {}),
              borderColor: c,
              backgroundColor:
                chartType === 'line'
                  ? isArea
                    ? makeVerticalGradient(c)
                    : 'transparent'
                  : isRadar
                    ? `${c}33`
                    : c,
              fill: isArea ? 'origin' : isRadar ? true : false,
              tension: 0.36,
              borderWidth: si === 0 ? 2.5 : 2,
              pointRadius: (ctxArg: { dataIndex: number }) =>
                hoveredIdx !== null && ctxArg.dataIndex === hoveredIdx ? 5 : 2.5,
              pointHoverRadius: 6,
              pointBackgroundColor: bgSurface,
              pointBorderColor: c,
              ...(chartType === 'bar' ? { borderRadius: 5, maxBarThickness: 36 } : {}),
            };
          }),
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: { display: false },
            tooltip: commonTooltip,
          },
          scales: isRadar
            ? {
                r: {
                  grid: { color: borderSubtle },
                  angleLines: { color: borderSubtle },
                  pointLabels: { color: textPrimary, font: { size: 11 } },
                  ticks: { color: textMuted, backdropColor: 'transparent' },
                },
              }
            : {
                x: {
                  stacked: isStackedBar,
                  grid: { display: false },
                  ticks: { color: textMuted, font: { size: 11 } },
                },
                y: {
                  stacked: isStackedBar,
                  beginAtZero: true,
                  grid: { color: borderSubtle },
                  ticks: { color: textMuted, font: { size: 11 } },
                },
              },
        },
      };
    } else {
      // Single-series bar / horizontal-bar / line / area / radar from ChartDataPoint[]
      const isHorizontal = liveVariant === 'horizontal-bar';
      const isLineOrArea = liveVariant === 'line' || liveVariant === 'area';
      const isRadar = liveVariant === 'radar';
      const chartType: ChartType = isRadar ? 'radar' : isLineOrArea ? 'line' : 'bar';
      const colors = data.map((_, idx) => {
        const base = palette[idx] ?? accentPrimary;
        if (!selectedId || selectedId === data[idx].id) return base;
        return `${base}55`;
      });

      config = {
        type: chartType,
        plugins: chartType === 'bar' ? [chartSurface, barValueLabels] : [chartSurface],
        data: {
          labels: data.map((d) => d.label),
          datasets: [
            {
              label: title ?? 'Value',
              data: data.map((d) => d.value),
              backgroundColor: isLineOrArea
                ? liveVariant === 'area'
                  ? makeVerticalGradient(accentPrimary)
                  : 'transparent'
                : isRadar
                  ? `${accentPrimary}33`
                  : colors,
              borderColor: isLineOrArea || isRadar ? accentPrimary : colors,
              borderWidth: isLineOrArea || isRadar ? 2.5 : 0,
              borderRadius: chartType === 'bar' ? 6 : undefined,
              fill: liveVariant === 'area' ? 'origin' : isRadar ? true : false,
              tension: 0.36,
              maxBarThickness: 44,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          indexAxis: isHorizontal ? 'y' : 'x',
          layout: chartType === 'bar' ? { padding: { top: 18 } } : undefined,
          onClick: (_event, elements) => {
            if (elements.length > 0 && onSelectPoint) {
              const point = data[elements[0].index];
              if (point) onSelectPoint(point);
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: commonTooltip,
          },
          scales: isRadar
            ? {
                r: {
                  grid: { color: borderSubtle },
                  pointLabels: { color: textPrimary },
                  ticks: { color: textMuted, backdropColor: 'transparent' },
                },
              }
            : {
                x: {
                  grid: { display: isHorizontal },
                  ticks: { color: textMuted, font: { size: 11 } },
                },
                y: {
                  beginAtZero: true,
                  grid: { color: isHorizontal ? undefined : borderSubtle },
                  ticks: { color: textMuted, font: { size: 11 } },
                },
              },
        },
      };
    }

    let cancelled = false;
    let instance: ChartInstance | null = null;
    loadChartJs()
      .then(({ Chart }) => {
        if (cancelled) return;
        instance = new Chart(ctx!, config);
        chartInstanceRef.current = instance;
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      instance?.destroy();
      chartInstanceRef.current = null;
    };
  }, [
    liveVariant,
    data,
    selectedId,
    onSelectPoint,
    categories,
    effectiveSeries,
    segments,
        palette,
    themeVars,

    hoveredIdx,
    title,
    heightPx,
    resolvedThemeMode,
    resolved.theme.seeds.brand,
    resolved.theme.cvdSafeMode,
    isRadialSegments,
    isMultiSeries,
  ]);

  const exportPng = () => {
    const uri = chartInstanceRef.current?.toBase64Image();
    if (!uri || typeof document === 'undefined') return;
    const link = document.createElement('a');
    link.href = uri;
    link.download = `${(title ?? 'chart').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.click();
  };

  const totalRadial = useMemo(
    () => Math.max(1, segments.reduce((sum, s) => sum + s.value, 0)),
    [segments]
  );

  const canvasSupported = canRenderCanvasChart();

  const chartSummary = useMemo(() => {
    const center = donutCenter
      ? `${donutCenter.label}: ${donutCenter.value}${donutCenter.delta ? ` (${donutCenter.delta})` : ''}`
      : '';
    if (isRadialSegments) {
      return [center, segments.map((s) => `${s.label}: ${s.value}`).join('; ')].filter(Boolean).join('; ');
    }
    if (series.length > 0) {
      return series
        .map((s) => `${s.label}: ${(s.values ?? []).join(', ') || `${s.points?.length ?? 0} points`}`)
        .join('; ');
    }
    return data.map((d) => `${d.label}: ${d.value}`).join('; ');
  }, [isRadialSegments, segments, series, data, donutCenter]);

  const switchableOptions: ChartVariant[] = isRadialSegments
    ? ['donut', 'pie', 'polar-area']
    : isMultiSeries
      ? ['area', 'line', 'stacked-bar', 'mixed', 'radar', 'scatter', 'bubble']
      : ['bar', 'horizontal-bar', 'area', 'radar', 'scatter', 'bubble'];

  // One shared default keeps every chart type the same height; blocks that
  // fill a stretched card (DashboardCanvas) grow from this as a minimum.
  const canvasHeight = heightPx ?? 240;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      {(title || subtitle || badge || metricTabs || granularityTabs || allowTypeSwitch || allowExportPng) && (
        <div className="flex shrink-0 flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {title && <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">{title}</h3>}
              {badge && <Badge tone="success">{badge}</Badge>}
              {resolved.theme.cvdSafeMode !== 'none' && (
                <Badge tone="info">CVD: {resolved.theme.cvdSafeMode}</Badge>
              )}
              <Badge tone="neutral">Chart.js</Badge>
            </div>
            {subtitle && <p className="text-xs text-[var(--uie-text-muted)] mt-0.5">{subtitle}</p>}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {allowTypeSwitch && (
              <div className="inline-flex max-w-full flex-wrap items-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-0.5 text-[10px]">
                {switchableOptions.map((opt) => (
                  <EngineButton
                    key={opt}
                    onClick={() => setLiveVariant(opt)}
                    className={`px-1.5 py-0.5 rounded-[4px] font-mono transition-colors ${
                      liveVariant === opt
                        ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold'
                        : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                    }`}
                  >
                    {opt}
                  </EngineButton>
                ))}
              </div>
            )}

            {metricTabs && metricTabs.length > 0 && (
              <div className="inline-flex max-w-full flex-wrap items-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-0.5 text-[11px]">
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
              <div className="inline-flex max-w-full flex-wrap items-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-0.5 text-[11px]">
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

            {allowExportPng && (
              <EngineButton
                onClick={exportPng}
                aria-label="Export PNG"
                title="Export Chart as PNG"
                className="p-1.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]"
              >
                <Download className="w-3.5 h-3.5" />
              </EngineButton>
            )}
          </div>
        </div>
      )}

      {/* Chart.js Canvas Viewport */}
      <div
        className="relative w-full flex-1 overflow-hidden rounded-[var(--uie-radius-md)]"
        style={{ minHeight: canvasHeight }}
      >
        {canvasSupported ? (
          <canvas ref={canvasRef} role="img" aria-label={title ?? `${liveVariant} chart`} />
        ) : (
          <div
            role="img"
            aria-label={`${title ?? `${liveVariant} chart`}. ${chartSummary}`}
            className="h-full w-full flex flex-col items-center justify-center gap-1 text-center text-[11px] font-mono text-[var(--uie-text-muted)]"
          >
            {isRadialSegments && donutCenter ? (
              <div className="flex flex-col items-center leading-tight">
                <span className="text-[9px] uppercase tracking-wider">{donutCenter.label}</span>
                <span className="text-lg font-bold text-[var(--uie-text-primary)]">{donutCenter.value}</span>
                {donutCenter.delta && (
                  <span className="text-[10px] text-[var(--uie-success)]">{donutCenter.delta}</span>
                )}
              </div>
            ) : (
              <span>{chartSummary || `${liveVariant} chart`}</span>
            )}
          </div>
        )}
      </div>

      {/* Category Quick-Inspect Strip for Multi-Series */}
      {isMultiSeries && liveVariant !== 'scatter' && liveVariant !== 'bubble' && categories.length > 0 && (
        <div className="flex shrink-0 items-center justify-between text-[10px] font-mono text-[var(--uie-text-muted)] px-1">
          {categories.map((cat, i) => (
            <button
              key={cat}
              type="button"
              onClick={() => setHoveredIdx(i)}
              className={`cursor-pointer ${
                hoveredIdx === i ? 'text-[var(--uie-accent-primary)] font-bold' : ''
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Multi-Series Footer Legend */}
      {isMultiSeries && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)] text-xs">
          <div className="flex flex-wrap items-center gap-4">
            {effectiveSeries.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5 font-medium text-[var(--uie-text-primary)]">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.resolvedColor }} />
                {s.label}
              </span>
            ))}
          </div>
          {footerNote && (
            <span className="font-mono text-[11px] text-[var(--uie-text-muted)]">{footerNote}</span>
          )}
        </div>
      )}

      {/* Radial Breakdown Legend Pills */}
      {isRadialSegments && segments.length > 0 && (
        <div className="grid shrink-0 grid-cols-2 gap-1.5 font-mono text-[11px]">
          {segments.map((seg, idx) => {
            const color = seg.color ?? palette[idx] ?? 'var(--uie-accent-primary)';
            const pct = seg.shareText ?? `${Math.round((seg.value / totalRadial) * 100)}%`;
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
      )}

      {/* Conversion Pipeline Efficiency Bar */}
      {isRadialSegments && pipelineStages && pipelineStages.length > 0 && (
        <div className="shrink-0 pt-2 space-y-1.5">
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
};

export default ChartBlock;

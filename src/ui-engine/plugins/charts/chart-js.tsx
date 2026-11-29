import React, { useEffect, useRef } from 'react';
import type {
  Chart as ChartInstance,
  ChartConfiguration,
  ChartOptions,
  ScriptableContext,
} from 'chart.js';

// Chart.js is the single rendering backend for every chart in the engine. It is
// loaded on first draw so pages without charts (and jsdom tests) never pay for it.
let chartJsPromise: Promise<typeof import('chart.js')> | null = null;

export function loadChartJs(): Promise<typeof import('chart.js')> {
  if (!chartJsPromise) {
    chartJsPromise = import('chart.js').then((mod) => {
      mod.Chart.register(...mod.registerables);
      return mod;
    });
  }
  return chartJsPromise;
}

export interface ChartTheme {
  text: string;
  muted: string;
  border: string;
  surface: string;
  elevated: string;
  accent: string;
  font: string;
  radius: number;
}

let canvasSupport: boolean | null = null;

/** jsdom/SSR have no 2D context: charts fall back to accessible text summaries. */
export function canRenderCanvasChart(): boolean {
  if (canvasSupport !== null) return canvasSupport;
  if (typeof document === 'undefined') {
    canvasSupport = false;
    return canvasSupport;
  }
  if (typeof navigator !== 'undefined' && /jsdom|happy-dom/i.test(navigator.userAgent)) {
    canvasSupport = false;
    return canvasSupport;
  }
  try {
    const probe = document.createElement('canvas');
    canvasSupport = !!probe.getContext('2d');
  } catch {
    canvasSupport = false;
  }
  return canvasSupport;
}

/** Resolves design-token colors (including `var(--uie-*)`) for the canvas. */
export function resolveCssColor(input: string | undefined, fallback: string): string {
  if (!input) return fallback;
  const match = /^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/.exec(input.trim());
  if (!match || typeof window === 'undefined') {
    return input.trim().startsWith('var(') ? fallback : input;
  }
  const value = getComputedStyle(document.documentElement).getPropertyValue(match[1]).trim();
  return value || match[2]?.trim() || fallback;
}

export function readChartTheme(): ChartTheme {
  if (typeof window === 'undefined') {
    return {
      text: '#f8fafc',
      muted: '#94a3b8',
      border: 'rgba(148, 163, 184, 0.22)',
      surface: '#0f172a',
      elevated: '#111827',
      accent: '#14b8a6',
      font: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      radius: 8,
    };
  }
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
  const radiusRaw = token('--uie-radius-md', '8px');
  const radius = Number.parseFloat(radiusRaw) || 8;
  return {
    text: token('--uie-text-primary', '#f8fafc'),
    muted: token('--uie-text-muted', '#94a3b8'),
    border: token('--uie-border-subtle', 'rgba(148, 163, 184, 0.22)'),
    surface: token('--uie-bg-surface', '#0f172a'),
    elevated: token('--uie-bg-elevated', '#111827'),
    accent: token('--uie-accent-primary', '#14b8a6'),
    font: token(
      '--uie-font-mono',
      'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
    ),
    radius,
  };
}

export function tooltipOptions(theme: ChartTheme) {
  return {
    backgroundColor: theme.elevated,
    titleColor: theme.muted,
    bodyColor: theme.text,
    borderColor: theme.border,
    borderWidth: 1,
    padding: 10,
    cornerRadius: theme.radius,
    displayColors: true,
    boxPadding: 4,
    titleFont: { family: theme.font, size: 10, weight: 600 as const },
    bodyFont: { family: theme.font, size: 11, weight: 500 as const },
  };
}

/** Converts a resolved color to an rgba() string with the requested alpha. */
export function withAlpha(color: string, alpha: number): string {
  const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(color.trim());
  if (hex) {
    let raw = hex[1];
    if (raw.length === 3) raw = raw.split('').map((c) => c + c).join('');
    const r = parseInt(raw.slice(0, 2), 16);
    const g = parseInt(raw.slice(2, 4), 16);
    const b = parseInt(raw.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(color.trim());
  if (rgb) {
    const [r, g, b] = rgb[1].split(',').map((part) => part.trim());
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return color;
}

/** Vertical gradient fill for area series, built from the live chart area. */
export function areaGradient(context: ScriptableContext<'line'>, color: string) {
  const { chart } = context;
  const { ctx, chartArea } = chart;
  if (!chartArea) return withAlpha(color, 0.18);
  const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
  gradient.addColorStop(0, withAlpha(color, 0.28));
  gradient.addColorStop(1, withAlpha(color, 0));
  return gradient;
}

/** Draws the value above each bar, preserving the previous chart's data labels. */
export const barValueLabels = {
  id: 'uieBarValueLabels',
  afterDatasetsDraw(chart: ChartInstance) {
    const meta = chart.getDatasetMeta(0);
    const dataset = chart.data.datasets[0];
    if (!meta?.data?.length || !dataset) return;
    const { ctx } = chart;
    const theme = readChartTheme();
    ctx.save();
    ctx.font = `600 10px ${theme.font}`;
    ctx.fillStyle = theme.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    meta.data.forEach((element, index) => {
      const raw = dataset.data[index];
      if (typeof raw !== 'number') return;
      ctx.fillText(String(raw), element.x, element.y - 5);
    });
    ctx.restore();
  },
};

export interface ChartCanvasProps {
  config: ChartConfiguration;
  ariaLabel: string;
  className?: string;
  fallback?: React.ReactNode;
}

/** Mounts a Chart.js instance and destroys it when the config or data changes. */
export const ChartCanvas: React.FC<ChartCanvasProps> = ({ config, ariaLabel, className, fallback }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const supported = canRenderCanvasChart();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !supported) return;
    let cancelled = false;
    let chart: ChartInstance | null = null;
    loadChartJs()
      .then(({ Chart }) => {
        if (cancelled || !canvasRef.current) return;
        chart = new Chart(canvasRef.current, config);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      chart?.destroy();
    };
  }, [config, supported]);

  if (!supported) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className={`flex items-center justify-center text-center text-[11px] font-mono text-[var(--uie-text-muted)] ${className ?? ''}`}
      >
        {fallback ?? ariaLabel}
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={ariaLabel}
      className={className}
    />
  );
};

export interface ChartSparklineProps {
  values: number[];
  color: string;
  className?: string;
  ariaLabel?: string;
}

/** Minimal Chart.js line used for KPI and table-cell sparklines. */
export const ChartSparkline: React.FC<ChartSparklineProps> = ({
  values,
  color,
  className,
  ariaLabel = 'Trend sparkline',
}) => {
  const supported = canRenderCanvasChart();
  const stroke = supported ? resolveCssColor(color, readChartTheme().accent) : color;
  const valuesKey = values.join(',');
  const textSummary = valuesKey
    ? `${ariaLabel}: ${valuesKey.replace(/,/g, ', ')}`
    : ariaLabel;

  const config = React.useMemo<ChartConfiguration<'line'>>(
    () => ({
      type: 'line',
      data: {
        labels: values.map((_, i) => String(i + 1)),
        datasets: [
          {
            data: values,
            borderColor: stroke,
            borderWidth: 1.8,
            fill: true,
            backgroundColor: withAlpha(stroke, 0.16),
            tension: 0.35,
            pointRadius: 0,
            pointHitRadius: 0,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        events: [],
        layout: { padding: 1 },
        plugins: { legend: { display: false }, tooltip: { enabled: false } },
        scales: {
          x: { display: false },
          y: { display: false, beginAtZero: false },
        },
      } as ChartOptions<'line'>,
    }),
    // valuesKey keeps the chart stable when an equal-valued array is recreated.
    [valuesKey, stroke]
  );

  return (
    <div className={`relative ${className ?? ''}`}>
      <ChartCanvas
        config={config}
        ariaLabel={textSummary}
        className="absolute inset-0 h-full w-full"
        fallback={<span className="sr-only">{textSummary}</span>}
      />
    </div>
  );
};

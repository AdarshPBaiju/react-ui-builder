import type { ConditionRule, PermissionRule } from './expression.types';
import type { FormSchema } from './form.schema';
import type { TableSchema } from './table.schema';

export type PageLayoutMode =
  | 'single'
  | 'two-column-right-rail'
  | 'two-column-left-rail'
  | 'bento-grid'
  | 'split-screen';

export interface HeroPageBlock {
  kind: 'hero';
  id: string;
  variant?: 'banner' | 'compact-header';
  eyebrow?: string;
  title: string;
  subtitle?: string;
  dateRangeLabel?: string;
  actions?: Array<{ id: string; label: string; variant?: 'solid' | 'outline' | 'soft'; actionId?: string }>;
  visibleWhen?: ConditionRule;
  themeOverride?: 'light' | 'dark' | 'dark-oled' | 'dim';
}

export interface BreadcrumbBarPageBlock {
  kind: 'breadcrumb-bar';
  id: string;
  items: Array<{ label: string; actionId?: string }>;
  statusText?: string;
  statusTone?: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  clusterTag?: string;
  colSpan?: number;
  visibleWhen?: ConditionRule;
}

export interface KpiMetricSchema {
  id: string;
  label: string;
  value?: string | number;
  bindPath?: string;
  prefix?: string;
  suffix?: string;
  delta?: string;
  deltaLabel?: string;
  deltaTone?: 'positive' | 'negative' | 'neutral';
  sparkline?: number[];
  progressPercent?: number;
  progressLabel?: string;
  microBars?: number[];
  leftMeta?: string;
  footnote?: string;
  icon?: 'payments' | 'verified' | 'cart' | 'conversion' | 'activity' | 'users';
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'neutral';
}

export interface ChartPointSpec {
  x: number;
  y: number;
}

export interface ChartBubbleSpec extends ChartPointSpec {
  r: number;
}

export interface ChartSeriesSpec {
  id: string;
  label: string;
  /** Category values for bar / line / area / radar / mixed charts */
  values?: number[];
  color?: string;
  /** Per-dataset type override used by mixed charts */
  type?: 'bar' | 'line';
  /** Scatter points */
  points?: ChartPointSpec[];
  /** Bubble points (radius is in pixels, per Chart.js) */
  bubbles?: ChartBubbleSpec[];
}

export type ChartKind =
  | 'bar'
  | 'horizontal-bar'
  | 'stacked-bar'
  | 'area'
  | 'line'
  | 'donut'
  | 'pie'
  | 'bubble'
  | 'mixed'
  | 'polar-area'
  | 'radar'
  | 'scatter';

export interface DonutSegmentSpec {
  id: string;
  label: string;
  value: number;
  shareText?: string;
  color?: string;
}

export interface ChartPageBlock {
  kind: 'chart';
  id: string;
  chartType: ChartKind;
  title: string;
  subtitle?: string;
  badge?: string;
  colSpan?: number;
  categories?: string[];
  series?: ChartSeriesSpec[];
  highlightIndex?: number;
  metricTabs?: string[];
  granularityTabs?: string[];
  footerNote?: string;
  data?: Array<{ id: string; label: string; value: number }>;
  segments?: DonutSegmentSpec[];
  donutCenter?: { label: string; value: string; delta?: string };
  pipelineStages?: Array<{ label: string; share: number; tone?: 'primary' | 'secondary' | 'info' | 'warning' }>;
  visibleWhen?: ConditionRule;
}

export interface AuditListPageBlock {
  kind: 'audit-list';
  id: string;
  title: string;
  rightLabel?: string;
  items: Array<{ id: string; title: string; meta: string; tone?: 'success' | 'warning' | 'danger' | 'info' }>;
  footerText?: string;
  actionLabel?: string;
  actionId?: string;
  colSpan?: number;
  visibleWhen?: ConditionRule;
}

export interface LeaderboardPageBlock {
  kind: 'leaderboard';
  id: string;
  title: string;
  badge?: string;
  items: Array<{
    id: string;
    name: string;
    role?: string;
    initials?: string;
    avatarSrc?: string;
    metricText: string;
    percent: number;
    tone?: 'primary' | 'success' | 'warning';
  }>;
  footerText?: string;
  actionLabel?: string;
  actionId?: string;
  colSpan?: number;
  visibleWhen?: ConditionRule;
}

export interface QuickActionsPageBlock {
  kind: 'quick-actions';
  id: string;
  title: string;
  badge?: string;
  items: Array<{
    id: string;
    label: string;
    subtitle?: string;
    icon?: 'receipt' | 'user-plus' | 'diagnostics' | 'bolt' | 'shield';
    tone?: 'primary' | 'success' | 'warning';
    actionId?: string;
  }>;
  footerLeft?: string;
  footerRight?: string;
  colSpan?: number;
  visibleWhen?: ConditionRule;
}

export interface KpiStripPageBlock {
  kind: 'kpi-strip';
  id: string;
  metrics: KpiMetricSchema[];
  colSpan?: number;
  visibleWhen?: ConditionRule;
}

export interface FormPageBlock {
  kind: 'form';
  id: string;
  form: FormSchema;
  /** Binds form values into PageStateStore under this namespace */
  bindPageNamespace?: string;
  colSpan?: number;
  visibleWhen?: ConditionRule;
  themeOverride?: 'light' | 'dark' | 'dark-oled' | 'dim';
}

export interface TablePageBlock {
  kind: 'data-table';
  id: string;
  table: TableSchema;
  colSpan?: number;
  visibleWhen?: ConditionRule;
}

export interface CardPageBlock {
  kind: 'card';
  id: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  colSpan?: number;
  rowSpan?: number;
  visibleWhen?: ConditionRule;
  themeOverride?: 'light' | 'dark' | 'dark-oled' | 'dim';
  children: PageBlock[];
}

export interface GridPageBlock {
  kind: 'grid';
  id: string;
  columns?: number;
  gap?: string;
  colSpan?: number;
  children: PageBlock[];
}

export interface TabsPageBlock {
  kind: 'tabs';
  id: string;
  defaultTabId?: string;
  colSpan?: number;
  tabs: Array<{ id: string; label: string; children: PageBlock[] }>;
}

export interface CalloutPageBlock {
  kind: 'callout';
  id: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  message: string;
  colSpan?: number;
  visibleWhen?: ConditionRule;
}

export interface LivePreviewPageBlock {
  kind: 'live-binding-preview';
  id: string;
  title: string;
  namespace: string;
  template: 'invoice' | 'summary-card' | 'json';
  colSpan?: number;
}

export interface CustomPageBlock {
  kind: 'custom';
  id: string;
  componentName: string;
  props?: Record<string, unknown>;
  colSpan?: number;
  visibleWhen?: ConditionRule;
  permissions?: PermissionRule;
}

export type PageBlock =
  | HeroPageBlock
  | BreadcrumbBarPageBlock
  | KpiStripPageBlock
  | FormPageBlock
  | TablePageBlock
  | ChartPageBlock
  | AuditListPageBlock
  | LeaderboardPageBlock
  | QuickActionsPageBlock
  | CardPageBlock
  | GridPageBlock
  | TabsPageBlock
  | CalloutPageBlock
  | LivePreviewPageBlock
  | CustomPageBlock;

export interface PageSchema {
  id: string;
  schemaVersion?: string;
  title: string;
  subtitle?: string;
  badge?: string;
  layoutMode?: PageLayoutMode;
  initialState?: Record<string, unknown>;
  blocks: PageBlock[];
}

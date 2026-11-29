import React, { useMemo, useState, useSyncExternalStore } from 'react';
import {
  Activity,
  Award,
  Bolt,
  Calendar,
  ChevronDown,
  ChevronRight,
  CreditCard,
  FileCheck2,
  GitBranch,
  Receipt,
  Shield,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import type { KpiMetricSchema, PageBlock, PageSchema } from '../../core/schemas/page.schema';
import { evaluateCondition } from '../../core/engines/rule-engine/expression';
import { getByPath, setByPath } from '../../core/engines/form-engine/path-utils';
import { formatCurrencyValue } from '../../core/engines/intl-engine/intl';
import { useEngine } from '../providers/EngineProvider';
import { useComponentRegistry } from '../providers/RegistryProvider';
import { useUIControl } from '../providers/UIControlProvider';
import { ThemeScope } from '../theme/ThemeScope';
import { Avatar, Badge } from '../primitives/BadgeAvatar';
import { Button, EngineButton } from '../primitives/Button';
import { Alert } from '../primitives/FeedbackStates';
import { Card } from '../primitives/SurfacePrimitives';
import { FormRenderer } from '../form/FormRenderer';
import { DataTableBlock } from '../table/DataTableBlock';
import { ChartBlock } from '../../plugins/charts/ChartBlock';
import { EngineErrorBoundary } from '../form/ErrorBoundary';

export class PageStateStore {
  private state: Record<string, unknown>;
  private listeners = new Set<() => void>();

  constructor(initial: Record<string, unknown> = {}) {
    this.state = initial;
  }

  getSnapshot = (): Record<string, unknown> => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setNamespace(ns: string, val: unknown) {
    if (getByPath(this.state, ns) === val) return;
    this.state = setByPath(this.state, ns, val);
    for (const l of this.listeners) l();
  }
}

function renderKpiIcon(icon?: KpiMetricSchema['icon']) {
  if (icon === 'payments') return <CreditCard className="w-4 h-4" />;
  if (icon === 'verified') return <FileCheck2 className="w-4 h-4" />;
  if (icon === 'cart') return <ShoppingCart className="w-4 h-4" />;
  if (icon === 'conversion') return <GitBranch className="w-4 h-4" />;
  if (icon === 'users') return <Users className="w-4 h-4" />;
  return <Activity className="w-4 h-4" />;
}

const KPI_ICON_TONE: Record<string, string> = {
  primary: 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]',
  success: 'bg-[var(--uie-success-soft)] text-[var(--uie-success)]',
  warning: 'bg-[var(--uie-warning-soft)] text-[var(--uie-warning)]',
  danger: 'bg-[var(--uie-danger-soft)] text-[var(--uie-danger)]',
  neutral: 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]',
};

function renderQuickIcon(icon?: string) {
  if (icon === 'receipt') return <Receipt className="w-4 h-4" />;
  if (icon === 'user-plus') return <UserPlus className="w-4 h-4" />;
  if (icon === 'diagnostics') return <FileCheck2 className="w-4 h-4" />;
  if (icon === 'shield') return <Shield className="w-4 h-4" />;
  return <Bolt className="w-4 h-4" />;
}

function buildSparklinePath(values: number[]): string {
  if (values.length === 0) return '';
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = Math.max(1, max - min);
  return values
    .map((v, i) => {
      const x = values.length <= 1 ? 0 : Math.round((i / (values.length - 1)) * 120);
      const y = Math.round(14 - ((v - min) / span) * 12);
      return `${i === 0 ? 'M' : 'L'}${x} ${y}`;
    })
    .join(' ');
}

export const PageRenderer: React.FC<{
  schema: PageSchema;
  onAction?: (actionId: string, payload?: unknown) => void;
}> = ({ schema, onAction }) => {
  const { adapters } = useEngine();
  const { resolvePageUI } = useUIControl();
  const pageUI = resolvePageUI(schema.id);
  const registry = useComponentRegistry();

  const pageStore = useMemo(
    () => new PageStateStore(schema.initialState ?? {}),
    [schema.id, schema.initialState]
  );
  const pageState = useSyncExternalStore(
    pageStore.subscribe,
    pageStore.getSnapshot,
    pageStore.getSnapshot
  );

  const [tabMap, setTabMap] = useState<Record<string, string>>({});

  const renderBlock = (block: PageBlock): React.ReactNode => {
    if ('visibleWhen' in block && block.visibleWhen) {
      if (!evaluateCondition(block.visibleWhen, { values: pageState, permissions: adapters.permissions }, true)) {
        return null;
      }
    }

    const colSpan = 'colSpan' in block && block.colSpan ? block.colSpan : 12;
    const style = { '--uie-col-span': colSpan } as React.CSSProperties;

    let content: React.ReactNode = null;

    switch (block.kind) {
      case 'breadcrumb-bar':
        content = (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 text-xs">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[var(--uie-text-muted)]">
              {block.items.map((item, idx) => (
                <React.Fragment key={item.label}>
                  <span
                    className={
                      idx === block.items.length - 1
                        ? 'text-[var(--uie-text-primary)] font-semibold'
                        : ''
                    }
                  >
                    {item.label}
                  </span>
                  {idx < block.items.length - 1 && <span>/</span>}
                </React.Fragment>
              ))}
            </nav>
            <div className="flex flex-wrap items-center gap-2">
              {block.statusText && (
                <Badge tone={block.statusTone ?? 'success'} variant="dot">
                  {block.statusText}
                </Badge>
              )}
              {block.clusterTag && (
                <span className="font-mono text-[11px] text-[var(--uie-text-secondary)] px-2 py-0.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                  {block.clusterTag}
                </span>
              )}
            </div>
          </div>
        );
        break;

      case 'hero':
        content =
          block.variant === 'compact-header' ? (
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-[var(--uie-text-primary)]">
                  {block.title}
                </h1>
                {block.subtitle && (
                  <p className="text-xs text-[var(--uie-text-secondary)] mt-0.5 leading-relaxed">
                    {block.subtitle}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {block.dateRangeLabel && (
                  <EngineButton
                    type="button"
                    onClick={() => onAction?.('change-date-range')}
                    className="h-8 px-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:bg-[var(--uie-bg-hover)] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />
                    <span>{block.dateRangeLabel}</span>
                    <ChevronDown className="w-3 h-3 text-[var(--uie-text-muted)]" />
                  </EngineButton>
                )}
                {block.actions?.map((act) => (
                  <Button
                    key={act.id}
                    size="sm"
                    variant={act.variant ?? 'solid'}
                    intent={act.variant === 'outline' ? 'neutral' : 'primary'}
                    onClick={() => onAction?.(act.actionId ?? act.id)}
                  >
                    {act.label}
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-6 md:p-7 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-subtle)] bg-gradient-to-br from-[var(--uie-accent-soft)] via-[var(--uie-bg-surface)] to-[var(--uie-bg-subtle)] shadow-[var(--uie-shadow-sm)] space-y-3">
              {block.eyebrow && <Badge tone="primary">{block.eyebrow}</Badge>}
              <h1 className="text-2xl font-bold tracking-tight text-[var(--uie-text-primary)]">{block.title}</h1>
              {block.subtitle && (
                <p className="text-sm text-[var(--uie-text-secondary)] max-w-2xl leading-relaxed">{block.subtitle}</p>
              )}
              {block.actions && block.actions.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1.5">
                  {block.actions.map((act) => (
                    <Button
                      key={act.id}
                      variant={act.variant ?? 'solid'}
                      onClick={() => onAction?.(act.actionId ?? act.id)}
                    >
                      {act.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          );
        break;

      case 'kpi-strip':
        content = (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {block.metrics.map((m) => {
              const bound = m.bindPath ? getByPath(pageState, m.bindPath) : undefined;
              const display = bound !== undefined ? bound : m.value ?? '0';
              const sparkPath = m.sparkline ? buildSparklinePath(m.sparkline) : '';
              const toneColor =
                m.tone === 'warning'
                  ? 'text-[var(--uie-warning)]'
                  : m.tone === 'danger'
                    ? 'text-[var(--uie-danger)]'
                    : m.tone === 'primary'
                      ? 'text-[var(--uie-accent-primary)]'
                      : 'text-[var(--uie-success)]';

              return (
                <Card key={m.id} className="relative overflow-hidden">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-[var(--uie-text-muted)]">
                        {m.label}
                      </div>
                      <div className="text-2xl font-bold font-mono tracking-tight text-[var(--uie-text-primary)] mt-1">
                        {m.prefix}
                        {typeof display === 'number' && m.prefix === '$'
                          ? formatCurrencyValue(display).replace('$', '')
                          : String(display)}
                        {m.suffix}
                      </div>
                    </div>
                    {m.icon && (
                      <div
                        className={`w-8 h-8 rounded-[var(--uie-radius-sm)] flex items-center justify-center shrink-0 ${
                          KPI_ICON_TONE[m.tone ?? 'success']
                        }`}
                      >
                        {renderKpiIcon(m.icon)}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {m.delta && (
                        <Badge
                          tone={
                            m.deltaTone === 'positive'
                              ? 'success'
                              : m.deltaTone === 'negative'
                                ? 'danger'
                                : 'neutral'
                          }
                        >
                          <span className="inline-flex items-center gap-0.5 font-mono">
                            {m.deltaTone === 'positive' ? (
                              <TrendingUp className="w-3 h-3" />
                            ) : m.deltaTone === 'negative' ? (
                              <TrendingDown className="w-3 h-3" />
                            ) : null}
                            {m.delta}
                          </span>
                        </Badge>
                      )}
                      {m.deltaLabel && (
                        <span className="text-[11px] text-[var(--uie-text-muted)] truncate">
                          {m.deltaLabel}
                        </span>
                      )}
                    </div>

                    {m.leftMeta && (
                      <span className="font-mono text-[10px] text-[var(--uie-text-muted)] shrink-0">
                        {m.leftMeta}
                      </span>
                    )}

                    {m.microBars && m.microBars.length > 0 && (
                      <div className="flex items-end gap-0.5 h-4 shrink-0" aria-hidden="true">
                        {m.microBars.map((val, bi) => {
                          const maxBar = Math.max(1, ...m.microBars!);
                          const hPx = Math.max(4, Math.round((val / maxBar) * 16));
                          const highlight = bi >= m.microBars!.length - 2;
                          return (
                            <span
                              key={bi}
                              className={`w-1.5 rounded-[2px] ${
                                highlight ? 'bg-[var(--uie-success)]' : 'bg-[var(--uie-border-strong)]'
                              }`}
                              style={{ height: hPx }}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {typeof m.progressPercent === 'number' && (
                    <div className="mt-2.5 space-y-1">
                      {m.progressLabel && (
                        <div className="text-[10px] font-mono text-[var(--uie-text-muted)] text-right">
                          {m.progressLabel}
                        </div>
                      )}
                      <div className="w-full h-1.5 rounded-full bg-[var(--uie-bg-subtle)] overflow-hidden">
                        <div
                          className="h-full bg-[var(--uie-accent-primary)] rounded-full"
                          style={{ width: `${Math.min(100, Math.max(0, m.progressPercent))}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {sparkPath && (
                    <div className="w-full h-4 mt-2.5">
                      <svg viewBox="0 0 120 16" preserveAspectRatio="none" className={`w-full h-full ${toneColor}`} fill="none">
                        <path d={sparkPath} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  )}

                  {m.footnote && (
                    <div className="mt-2 text-[10px] font-mono text-[var(--uie-text-muted)]">
                      {m.footnote}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        );
        break;

      case 'chart':
        content = (
          <Card>
            <ChartBlock
              variant={block.chartType}
              title={block.title}
              subtitle={block.subtitle}
              badge={block.badge}
              categories={block.categories}
              series={block.series}
              highlightIndex={block.highlightIndex}
              metricTabs={block.metricTabs}
              granularityTabs={block.granularityTabs}
              footerNote={block.footerNote}
              segments={block.segments}
              donutCenter={block.donutCenter}
              pipelineStages={block.pipelineStages}
              data={block.data}
            />
          </Card>
        );
        break;

      case 'audit-list':
        content = (
          <Card
            title={block.title}
            headerActions={
              block.rightLabel ? (
                <span className="font-mono text-[11px] text-[var(--uie-text-muted)]">{block.rightLabel}</span>
              ) : undefined
            }
          >
            <div className="space-y-2 text-xs">
              {block.items.map((item) => {
                const dotClass =
                  item.tone === 'danger'
                    ? 'bg-[var(--uie-danger)]'
                    : item.tone === 'warning'
                      ? 'bg-[var(--uie-warning)]'
                      : item.tone === 'info'
                        ? 'bg-[var(--uie-info)]'
                        : 'bg-[var(--uie-success)]';
                return (
                  <div
                    key={item.id}
                    className="flex items-start gap-2.5 p-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
                  >
                    <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${dotClass}`} />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-[var(--uie-text-primary)] truncate">{item.title}</div>
                      <div className="text-[10px] font-mono text-[var(--uie-text-muted)] truncate mt-0.5">
                        {item.meta}
                      </div>
                    </div>
                  </div>
                );
              })}

              {(block.footerText || block.actionLabel) && (
                <div className="pt-2 flex items-center justify-between text-[11px] text-[var(--uie-text-muted)]">
                  <span>{block.footerText}</span>
                  {block.actionLabel && (
                    <EngineButton
                      type="button"
                      onClick={() => onAction?.(block.actionId ?? `${block.id}:action`)}
                      className="text-[var(--uie-accent-primary)] font-semibold inline-flex items-center gap-0.5 cursor-pointer hover:underline"
                    >
                      {block.actionLabel}
                      <ChevronRight className="w-3.5 h-3.5" />
                    </EngineButton>
                  )}
                </div>
              )}
            </div>
          </Card>
        );
        break;

      case 'leaderboard':
        content = (
          <Card
            title={block.title}
            headerActions={
              <div className="flex items-center gap-1.5">
                <Award className="w-4 h-4 text-[var(--uie-accent-primary)]" />
                {block.badge && <Badge tone="success">{block.badge}</Badge>}
              </div>
            }
          >
            <div className="space-y-2 text-xs">
              {block.items.map((rep) => (
                <div
                  key={rep.id}
                  className="p-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Avatar name={rep.name} src={rep.avatarSrc} sizePx={24} />
                      <div className="min-w-0">
                        <span className="font-semibold text-[var(--uie-text-primary)] truncate">{rep.name}</span>
                        {rep.role && (
                          <span className="ml-1.5 text-[10px] text-[var(--uie-text-muted)]">{rep.role}</span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`font-mono font-semibold shrink-0 ${
                        rep.tone === 'success' ? 'text-[var(--uie-success)]' : 'text-[var(--uie-text-primary)]'
                      }`}
                    >
                      {rep.metricText}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-[var(--uie-bg-surface)] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        rep.tone === 'success' ? 'bg-[var(--uie-success)]' : 'bg-[var(--uie-accent-primary)]'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, rep.percent))}%` }}
                    />
                  </div>
                </div>
              ))}

              {(block.footerText || block.actionLabel) && (
                <div className="pt-2 flex items-center justify-between text-[11px] text-[var(--uie-text-muted)]">
                  <span>{block.footerText}</span>
                  {block.actionLabel && (
                    <EngineButton
                      type="button"
                      onClick={() => onAction?.(block.actionId ?? `${block.id}:action`)}
                      className="text-[var(--uie-accent-primary)] font-semibold inline-flex items-center gap-0.5 cursor-pointer hover:underline"
                    >
                      {block.actionLabel}
                      <ChevronRight className="w-3.5 h-3.5" />
                    </EngineButton>
                  )}
                </div>
              )}
            </div>
          </Card>
        );
        break;

      case 'quick-actions':
        content = (
          <Card
            title={block.title}
            headerActions={block.badge ? <Badge tone="success">{block.badge}</Badge> : undefined}
          >
            <div className="space-y-2 text-xs">
              {block.items.map((item) => (
                <EngineButton
                  key={item.id}
                  type="button"
                  onClick={() => onAction?.(item.actionId ?? item.id)}
                  className="w-full flex items-center justify-between gap-2 p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)] hover:border-[var(--uie-accent-primary)] hover:bg-[var(--uie-bg-hover)] transition-colors text-left cursor-pointer group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-[var(--uie-radius-sm)] flex items-center justify-center shrink-0 ${
                        KPI_ICON_TONE[item.tone ?? 'primary']
                      }`}
                    >
                      {renderQuickIcon(item.icon)}
                    </span>
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--uie-text-primary)] truncate">{item.label}</div>
                      {item.subtitle && (
                        <div className="text-[10px] text-[var(--uie-text-muted)] truncate">{item.subtitle}</div>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[var(--uie-text-muted)] group-hover:text-[var(--uie-text-primary)] shrink-0" />
                </EngineButton>
              ))}

              {(block.footerLeft || block.footerRight) && (
                <div className="pt-2 flex items-center justify-between text-[10px] font-mono text-[var(--uie-text-muted)]">
                  <span>{block.footerLeft}</span>
                  <span className="text-[var(--uie-success)] font-semibold">{block.footerRight}</span>
                </div>
              )}
            </div>
          </Card>
        );
        break;

      case 'form':
        content = (
          <Card>
            <FormRenderer
              schema={block.form}
              onValuesChange={(vals) => {
                if (block.bindPageNamespace) {
                  pageStore.setNamespace(block.bindPageNamespace, vals);
                }
              }}
              onSubmit={(payload) => onAction?.(`submit:${block.form.id}`, payload)}
            />
          </Card>
        );
        break;

      case 'data-table':
        content = (
          <Card title={block.table.title} subtitle={block.table.subtitle}>
            <DataTableBlock
              schema={block.table}
              onRowAction={(actId, row) => onAction?.(actId, row)}
              onBulkAction={(actionId, selectedIds) => onAction?.(actionId, { selectedIds })}
            />
          </Card>
        );
        break;

      case 'card':
        content = (
          <Card
            title={block.title}
            subtitle={block.subtitle}
            headerActions={block.badge ? <Badge tone="primary">{block.badge}</Badge> : undefined}
          >
            <div className="uie-grid" style={{ '--uie-grid-cols': 12 } as React.CSSProperties}>
              {block.children.map((ch) => renderBlock(ch))}
            </div>
          </Card>
        );
        break;

      case 'grid':
        content = (
          <div className="uie-grid" style={{ '--uie-grid-cols': block.columns ?? 12 } as React.CSSProperties}>
            {block.children.map((ch) => renderBlock(ch))}
          </div>
        );
        break;

      case 'tabs': {
        const curTab = tabMap[block.id] ?? block.defaultTabId ?? block.tabs[0]?.id;
        const active = block.tabs.find((t) => t.id === curTab) ?? block.tabs[0];
        content = (
          <Card>
            <div className="flex flex-wrap gap-1.5 pb-3 mb-4 border-b border-[var(--uie-border-subtle)]">
              {block.tabs.map((t) => (
                <Button
                  key={t.id}
                  size="xs"
                  variant={t.id === active?.id ? 'solid' : 'ghost'}
                  intent={t.id === active?.id ? 'primary' : 'neutral'}
                  onClick={() => setTabMap((p) => ({ ...p, [block.id]: t.id }))}
                >
                  {t.label}
                </Button>
              ))}
            </div>
            {active && (
              <div className="uie-grid" style={{ '--uie-grid-cols': 12 } as React.CSSProperties}>
                {active.children.map((ch) => renderBlock(ch))}
              </div>
            )}
          </Card>
        );
        break;
      }

      case 'callout':
        content = <Alert tone={block.tone} title={block.title} message={block.message} />;
        break;

      case 'live-binding-preview': {
        const boundData = (getByPath(pageState, block.namespace) ?? {}) as Record<string, unknown>;
        content = (
          <div className="lg:sticky lg:top-20">
            <Card title={block.title} headerActions={<Badge tone="info">Live Sync</Badge>}>
              {block.template === 'invoice' ? (
                <div className="space-y-3 text-xs">
                  <div className="flex justify-between pb-3 border-b border-[var(--uie-border-subtle)]">
                    <div>
                      <div className="font-bold text-sm text-[var(--uie-text-primary)]">
                        {String(boundData.customerName || 'Customer Name')}
                      </div>
                      <div className="font-mono text-[11px] text-[var(--uie-text-muted)]">
                        {String(boundData.invoiceNumber || 'INV-DRAFT')}
                      </div>
                    </div>
                    <div className="text-right font-mono space-y-0.5">
                      <div>{String(boundData.currency || 'USD')}</div>
                      <div className="text-[var(--uie-text-muted)]">{String(boundData.issueDate || 'Draft')}</div>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[11px] text-[var(--uie-text-secondary)]">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="font-mono">
                        {formatCurrencyValue(Number(boundData.subtotal ?? 0), String(boundData.currency || 'USD'))}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tax</span>
                      <span className="font-mono">
                        {formatCurrencyValue(Number(boundData.tax ?? 0), String(boundData.currency || 'USD'))}
                      </span>
                    </div>
                  </div>
                  <div className="flex justify-between items-center font-bold text-sm pt-2.5 border-t border-[var(--uie-border-default)]">
                    <span>Grand Total</span>
                    <span className="font-mono text-base text-[var(--uie-accent-primary)]">
                      {formatCurrencyValue(Number(boundData.grandTotal ?? 0), String(boundData.currency || 'USD'))}
                    </span>
                  </div>
                </div>
              ) : (
                <pre className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] text-[11px] font-mono overflow-x-auto max-h-72">
                  {JSON.stringify(boundData, null, 2)}
                </pre>
              )}
            </Card>
          </div>
        );
        break;
      }

      case 'custom': {
        const Custom = registry.blocks[block.componentName];
        content = Custom ? <Custom {...(block.props ?? {})} pageState={pageState} /> : null;
        break;
      }
    }

    const wrapped = 'themeOverride' in block && block.themeOverride ? (
      <ThemeScope mode={block.themeOverride} className="rounded-[var(--uie-radius-md)]">
        {content}
      </ThemeScope>
    ) : (
      content
    );

    return (
      <div key={block.id} className="uie-grid-item" style={style}>
        <EngineErrorBoundary fallbackTitle={block.id}>{wrapped}</EngineErrorBoundary>
      </div>
    );
  };

  const usesCompactHero = schema.blocks.some((b) => b.kind === 'hero' && b.variant === 'compact-header');

  return (
    <div className="space-y-5">
      {!usesCompactHero && pageUI.shell.pageHeaderStyle !== 'compact-toolbar' && (
        <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--uie-border-subtle)]">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-[var(--uie-text-primary)]">{schema.title}</h1>
              {schema.badge && <Badge tone="primary">{schema.badge}</Badge>}
            </div>
            {schema.subtitle && (
              <p className="text-xs text-[var(--uie-text-secondary)] max-w-3xl leading-relaxed">{schema.subtitle}</p>
            )}
          </div>
        </header>
      )}

      <div className="uie-grid" style={{ '--uie-grid-cols': 12 } as React.CSSProperties}>
        {schema.blocks.map((block) => renderBlock(block))}
      </div>
    </div>
  );
};

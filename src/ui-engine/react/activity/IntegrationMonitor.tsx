import { EngineButton } from '../primitives/Button';
import { useMemo, useState } from 'react';
import { Activity, AlertTriangle, Check, Clock3, RefreshCw } from 'lucide-react';

export type ConnectionHealth = 'healthy' | 'delayed' | 'degraded' | 'offline' | 'unknown';
export interface IntegrationRecord { id: string; name: string; description?: string; health: ConnectionHealth; lastSyncAt?: string; latencyMs?: number; message?: string; endpointLabel?: string }
export interface IntegrationMonitorProps {
  integrations: IntegrationRecord[];
  title?: string;
  onRetry?: (integration: IntegrationRecord) => void;
  onOpen?: (integration: IntegrationRecord) => void;
  className?: string;
}
const healthStyle: Record<ConnectionHealth, string> = {
  healthy: 'bg-[var(--uie-success-soft)] text-[var(--uie-success)]', delayed: 'bg-[var(--uie-warning-soft)] text-[var(--uie-warning)]',
  degraded: 'bg-[var(--uie-warning-soft)] text-[var(--uie-warning)]', offline: 'bg-[var(--uie-danger-soft)] text-[var(--uie-danger)]', unknown: 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]',
};
const formatDate = (value?: string) => { if (!value) return 'No sync recorded'; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date); };

/** Read-only connection health summary with host-provided retry and detail actions. */
export function IntegrationMonitor({ integrations, title = 'Integration health', onRetry, onOpen, className = '' }: IntegrationMonitorProps) {
  const [message, setMessage] = useState('');
  const totals = useMemo(() => integrations.reduce((result, item) => ({ ...result, [item.health]: (result[item.health] ?? 0) + 1 }), {} as Partial<Record<ConnectionHealth, number>>), [integrations]);
  return <section data-uie-universal-actions className={`min-w-0 space-y-4 ${className}`} aria-labelledby="integration-monitor-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="integration-monitor-title" className="text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Current connection and synchronization status.</p></div><div className="flex flex-wrap gap-2 text-xs">{(['healthy', 'delayed', 'offline'] as const).map((health) => <span key={health} className={`rounded px-2 py-1 ${healthStyle[health]}`}>{totals[health] ?? 0} {health}</span>)}</div></header>
    {integrations.length ? <ul className="divide-y divide-[var(--uie-border-subtle)] rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">{integrations.map((item) => <li key={item.id} className="flex flex-wrap items-center gap-3 p-4"><span className={`grid h-10 w-10 place-items-center rounded-full ${healthStyle[item.health]}`} aria-hidden="true">{item.health === 'healthy' ? <Check className="h-4 w-4" /> : item.health === 'offline' ? <AlertTriangle className="h-4 w-4" /> : <Activity className="h-4 w-4" />}</span><EngineButton type="button" onClick={() => onOpen?.(item)} className="min-w-0 flex-1 rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><span className="block truncate text-sm font-medium text-[var(--uie-text-primary)]">{item.name}</span><span className="mt-1 block text-xs text-[var(--uie-text-secondary)]">{item.description ?? item.endpointLabel ?? 'Connected service'}</span>{item.message && <span className="mt-1 block text-xs text-[var(--uie-text-muted)]">{item.message}</span>}</EngineButton><div className="flex items-center gap-3 text-xs text-[var(--uie-text-secondary)]"><span className="hidden items-center gap-1 sm:inline-flex"><Clock3 className="h-3.5 w-3.5" />{formatDate(item.lastSyncAt)}</span>{item.latencyMs != null && <span className="tabular-nums">{item.latencyMs} ms</span>}</div>{onRetry && item.health !== 'healthy' && <EngineButton type="button" onClick={() => { onRetry(item); setMessage(`Retry requested for ${item.name}.`); }} aria-label={`Retry ${item.name}`} className="grid min-h-10 min-w-10 place-items-center rounded border border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><RefreshCw className="h-4 w-4" /></EngineButton>}</li>)}</ul> : <div className="rounded-[var(--uie-radius-md)] border border-dashed border-[var(--uie-border-default)] p-8 text-center text-sm text-[var(--uie-text-secondary)]">No integrations are configured.</div>}
    {message && <p role="status" className="text-xs text-[var(--uie-text-secondary)]">{message}</p>}
  </section>;
}

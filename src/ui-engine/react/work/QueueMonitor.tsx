import { useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, Layers3 } from 'lucide-react';

export interface MonitoredQueueItem { id: string; title: string; status: string; enteredAt: string; priority?: 'low' | 'normal' | 'high' | 'urgent'; owner?: string }
export interface QueueMonitorProps { items: MonitoredQueueItem[]; completedStatuses?: string[]; title?: string; targetWaitMinutes?: number; className?: string }

/** Summarize volume, aging, and status distribution for an operating queue. */
export function QueueMonitor({ items, completedStatuses = ['complete', 'done', 'resolved'], title = 'Queue monitor', targetWaitMinutes = 60, className = '' }: QueueMonitorProps) {
  const stats = useMemo(() => {
    const completedSet = new Set(completedStatuses.map((value) => value.toLocaleLowerCase()));
    const active = items.filter((item) => !completedSet.has(item.status.toLocaleLowerCase()));
    const waits = active.map((item) => Math.max(0, (Date.now() - Date.parse(item.enteredAt)) / 60000)).filter(Number.isFinite).sort((a, b) => a - b);
    const medianWait = waits.length ? waits[Math.floor(waits.length / 2)] : 0;
    const statuses = [...new Set(items.map((item) => item.status))].map((status) => ({ status, count: items.filter((item) => item.status === status).length })).sort((a, b) => b.count - a.count);
    return { active, medianWait, overdue: active.filter((item) => Date.now() - Date.parse(item.enteredAt) > targetWaitMinutes * 60000).length, completed: items.length - active.length, statuses };
  }, [items, completedStatuses, targetWaitMinutes]);
  const cards = [{ label: 'Open items', value: stats.active.length, icon: <Layers3 className="h-4 w-4" /> }, { label: 'Median wait', value: `${Math.round(stats.medianWait)} min`, icon: <Clock3 className="h-4 w-4" /> }, { label: 'Past target', value: stats.overdue, icon: <AlertTriangle className="h-4 w-4" /> }, { label: 'Completed', value: stats.completed, icon: <CheckCircle2 className="h-4 w-4" /> }];
  const max = Math.max(1, ...stats.statuses.map((status) => status.count));
  return <section data-uie-universal-actions className={`space-y-4 ${className}`} aria-labelledby="queue-monitor-title"><header><h2 id="queue-monitor-title" className="text-xl font-semibold text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Current workload, wait time, and throughput against a {targetWaitMinutes} minute service target.</p></header><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map((card) => <article key={card.label} className="rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-3"><p className="flex items-center gap-2 text-xs text-[var(--uie-text-secondary)]">{card.icon}{card.label}</p><p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--uie-text-primary)]">{card.value}</p></article>)}</div><section className="space-y-3 rounded border border-[var(--uie-border-subtle)] p-4"><h3 className="text-sm font-semibold text-[var(--uie-text-primary)]">Items by status</h3>{stats.statuses.length ? stats.statuses.map((status) => <div key={status.status} className="grid grid-cols-[minmax(80px,120px)_minmax(0,1fr)_2rem] items-center gap-3 text-sm"><span className="truncate text-[var(--uie-text-secondary)]">{status.status}</span><div className="h-2 overflow-hidden rounded-full bg-[var(--uie-bg-subtle)]"><div className="h-full rounded-full bg-[var(--uie-accent-primary)]" style={{ width: `${status.count / max * 100}%` }} /></div><span className="text-right tabular-nums text-[var(--uie-text-primary)]">{status.count}</span></div>) : <p className="text-sm text-[var(--uie-text-secondary)]">No queue items to summarize.</p>}</section></section>;
}

import { EngineInput, EngineCheckboxControl } from '../primitives/EngineInput';
import { EngineSelect } from '../primitives/EngineSelect';
import { useMemo, useState } from 'react';
import { Check, Clock3, Search, UserRound, X } from 'lucide-react';
import { Button, EngineButton } from '../primitives/Button';

export type WorkItemStatus = 'open' | 'in-progress' | 'waiting' | 'complete';
export interface WorkQueueItem {
  id: string;
  title: string;
  description?: string;
  category?: string;
  owner?: string;
  dueAt?: string;
  status: WorkItemStatus;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  href?: string;
  data?: Record<string, unknown>;
}
export interface WorkQueueProps {
  items: WorkQueueItem[];
  title?: string;
  description?: string;
  mode?: 'tasks' | 'approvals' | 'triage';
  onItemOpen?: (item: WorkQueueItem) => void;
  onResolve?: (items: WorkQueueItem[]) => void;
  onAssign?: (items: WorkQueueItem[], owner: string) => void;
  onStatusChange?: (item: WorkQueueItem, status: WorkItemStatus) => void;
  emptyTitle?: string;
  className?: string;
}

const buttonClass = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm font-medium text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50';
const priorityTone: Record<NonNullable<WorkQueueItem['priority']>, string> = {
  low: 'text-[var(--uie-text-muted)]', normal: 'text-[var(--uie-text-secondary)]', high: 'text-[var(--uie-warning)]', urgent: 'text-[var(--uie-danger)]',
};

/** Generic work queue for tasks, reviews, and incoming items. Mutations are host-owned. */
export function WorkQueue({
  items, title = 'Work queue', description = 'Review and update the items that need attention.', mode = 'tasks', onItemOpen, onResolve, onAssign, onStatusChange,
  emptyTitle = 'Nothing needs attention', className = '',
}: WorkQueueProps) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'all' | WorkItemStatus>('all');
  const [selected, setSelected] = useState<string[]>([]);
  const [owner, setOwner] = useState('');
  const [message, setMessage] = useState('');
  const visible = useMemo(() => items.filter((item) => (status === 'all' || item.status === status) && `${item.title} ${item.description ?? ''} ${item.category ?? ''} ${item.owner ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [items, query, status]);
  const chosen = items.filter((item) => selected.includes(item.id));
  const noun = mode === 'approvals' ? 'reviews' : mode === 'triage' ? 'incoming items' : 'tasks';
  const resolveLabel = mode === 'approvals' ? 'Approve selected' : mode === 'triage' ? 'Resolve selected' : 'Complete selected';
  const act = (label: string, callback: (() => void) | undefined) => { callback?.(); setMessage(label); setSelected([]); };
  return <section aria-labelledby="work-queue-title" data-uie-universal-actions className={`min-w-0 space-y-4 ${className}`}>
    <header className="flex flex-wrap items-end justify-between gap-4"><div><h2 id="work-queue-title" className="text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">{description}</p></div><div className="flex min-h-10 items-center gap-2 text-sm text-[var(--uie-text-secondary)]"><span className="font-semibold tabular-nums text-[var(--uie-text-primary)]">{items.filter((item) => item.status !== 'complete').length}</span><span>open {noun}</span></div></header>
    <div className="flex flex-wrap items-center gap-2">
      <label className="relative min-w-[220px] flex-1"><span className="sr-only">Search {noun}</span><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--uie-text-muted)]" /><EngineInput className="min-h-10 w-full rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] pl-9 pr-3 text-sm text-[var(--uie-text-primary)] outline-none placeholder:text-[var(--uie-text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--uie-accent-soft)]" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${noun}`} /></label>
      <label className="sr-only" htmlFor="work-queue-status">Filter by status</label><EngineSelect id="work-queue-status" className="min-h-10 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" value={status} onChange={(event) => setStatus(event.target.value as typeof status)}><option value="all">All statuses</option><option value="open">Open</option><option value="in-progress">In progress</option><option value="waiting">Waiting</option><option value="complete">Complete</option></EngineSelect>
      {selected.length > 0 && <div className="flex flex-wrap items-center gap-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] p-1.5" aria-label={`${selected.length} selected`}><span className="px-2 text-xs text-[var(--uie-text-secondary)]">{selected.length} selected</span><Button size="sm" onClick={() => act(resolveLabel, () => onResolve?.(chosen))}>{resolveLabel}</Button>{onAssign && <><label className="sr-only" htmlFor="queue-owner">Assign selected</label><EngineInput id="queue-owner" className="min-h-8 w-36 rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-2 text-sm" value={owner} onChange={(event) => setOwner(event.target.value)} placeholder="Owner" /><EngineButton disabled={!owner.trim()} className={buttonClass} onClick={() => act('Selected items assigned.', () => onAssign(chosen, owner.trim()))}>Assign</EngineButton></>}<EngineButton className={buttonClass} aria-label="Clear selection" onClick={() => setSelected([])}><X className="h-4 w-4" /></EngineButton></div>}
    </div>
    {message && <p role="status" className="text-sm text-[var(--uie-text-secondary)]">{message}</p>}
    {visible.length === 0 ? <div className="rounded-[var(--uie-radius-md)] border border-dashed border-[var(--uie-border-default)] px-6 py-12 text-center"><h3 className="font-medium text-[var(--uie-text-primary)]">{emptyTitle}</h3><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">{query || status !== 'all' ? 'Adjust the search or status filter to see more items.' : `New ${noun} will appear here.`}</p></div> : <ul className="divide-y divide-[var(--uie-border-subtle)] overflow-hidden rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">{visible.map((item) => <li key={item.id} className="flex min-w-0 items-start gap-3 p-4 hover:bg-[var(--uie-bg-canvas)] sm:items-center">
      <EngineCheckboxControl type="checkbox" aria-label={`Select ${item.title}`} checked={selected.includes(item.id)} onChange={() => setSelected((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])} className="mt-1 h-4 w-4 shrink-0 accent-[var(--uie-accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)] sm:mt-0" />
      <div className="min-w-0 flex-1"><EngineButton type="button" onClick={() => onItemOpen?.(item)} className="max-w-full truncate text-left font-medium text-[var(--uie-text-primary)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]">{item.title}</EngineButton>{item.description && <p className="mt-1 max-w-3xl text-sm text-[var(--uie-text-secondary)]">{item.description}</p>}<div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--uie-text-secondary)]">{item.category && <span>{item.category}</span>}{item.owner && <span className="inline-flex items-center gap-1"><UserRound className="h-3.5 w-3.5" />{item.owner}</span>}{item.dueAt && <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" /><time dateTime={item.dueAt}>{new Date(item.dueAt).toLocaleString()}</time></span>}{item.priority && <span className={priorityTone[item.priority]}>{item.priority} priority</span>}</div></div>
      <span className="hidden rounded bg-[var(--uie-bg-subtle)] px-2 py-1 text-xs text-[var(--uie-text-secondary)] sm:inline-flex">{item.status.replace('-', ' ')}</span>
      {onStatusChange && item.status !== 'complete' && <EngineButton aria-label={mode === 'approvals' ? `Approve ${item.title}` : `Complete ${item.title}`} className="grid min-h-10 min-w-10 shrink-0 place-items-center rounded-[var(--uie-radius-sm)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-success-soft)] hover:text-[var(--uie-success)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" onClick={() => { onStatusChange(item, 'complete'); setMessage(`${item.title} marked complete.`); }}><Check className="h-4 w-4" /></EngineButton>}
    </li>)}</ul>}
  </section>;
}

export const TaskInbox = WorkQueue;
export const ApprovalQueue = (props: Omit<WorkQueueProps, 'mode'>) => <WorkQueue {...props} mode="approvals" title={props.title ?? 'Approval queue'} />;
export const IntakeTriageBoard = (props: Omit<WorkQueueProps, 'mode'>) => <WorkQueue {...props} mode="triage" title={props.title ?? 'Intake triage'} />;

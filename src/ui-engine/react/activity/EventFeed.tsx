import { EngineButton } from '../primitives/Button';
import { EngineInput, EngineCheckboxControl } from '../primitives/EngineInput';
import { useMemo, useState } from 'react';
import { Bell, CheckCheck, ChevronDown, CircleDot, Search } from 'lucide-react';

export type EventKind = 'update' | 'created' | 'deleted' | 'comment' | 'approval' | 'warning' | 'error' | 'message' | 'system';
export interface EventRecord {
  id: string;
  title: string;
  summary?: string;
  actor?: string;
  occurredAt: string;
  kind?: EventKind;
  read?: boolean;
  href?: string;
  entityLabel?: string;
  changes?: Array<{ field: string; before?: string; after?: string }>;
  metadata?: Record<string, string>;
}
export interface EventFeedProps {
  events: EventRecord[];
  title?: string;
  description?: string;
  variant?: 'activity' | 'audit' | 'notifications' | 'runs';
  onOpen?: (event: EventRecord) => void;
  onMarkRead?: (eventIds: string[]) => void;
  onAction?: (event: EventRecord, action: 'retry' | 'dismiss') => void;
  className?: string;
}

const kindTone: Record<EventKind, string> = {
  update: 'bg-[var(--uie-info-soft)] text-[var(--uie-info)]', created: 'bg-[var(--uie-success-soft)] text-[var(--uie-success)]',
  deleted: 'bg-[var(--uie-danger-soft)] text-[var(--uie-danger)]', comment: 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]',
  approval: 'bg-[var(--uie-success-soft)] text-[var(--uie-success)]', warning: 'bg-[var(--uie-warning-soft)] text-[var(--uie-warning)]',
  error: 'bg-[var(--uie-danger-soft)] text-[var(--uie-danger)]', message: 'bg-[var(--uie-info-soft)] text-[var(--uie-info)]', system: 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]',
};
const timeLabel = (value: string) => { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date); };

/** Reusable activity, audit, delivery, and notification history. */
export function EventFeed({ events, title = 'Activity', description = 'Recent events and changes.', variant = 'activity', onOpen, onMarkRead, onAction, className = '' }: EventFeedProps) {
  const [query, setQuery] = useState('');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const shown = useMemo(() => events.filter((event) => (!unreadOnly || event.read === false) && `${event.title} ${event.summary ?? ''} ${event.actor ?? ''} ${event.entityLabel ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [events, query, unreadOnly]);
  const unread = events.filter((event) => event.read === false).map((event) => event.id);
  const noun = variant === 'audit' ? 'change history' : variant === 'notifications' ? 'notifications' : variant === 'runs' ? 'runs' : 'events';
  return <section className={`min-w-0 space-y-4 ${className}`} aria-labelledby="event-feed-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="event-feed-title" className="text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">{description}</p></div>{variant === 'notifications' && <span className="text-sm text-[var(--uie-text-secondary)]" aria-live="polite">{unread.length} unread</span>}</header>
    <div className="flex flex-wrap items-center gap-2"><label className="relative min-w-[220px] flex-1"><span className="sr-only">Search {noun}</span><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--uie-text-muted)]" /><EngineInput className="min-h-10 w-full rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] pl-9 pr-3 text-sm text-[var(--uie-text-primary)] outline-none placeholder:text-[var(--uie-text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--uie-accent-soft)]" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${noun}`} /></label>{variant === 'notifications' && <><label className="inline-flex min-h-10 items-center gap-2 px-2 text-sm text-[var(--uie-text-secondary)]"><EngineCheckboxControl type="checkbox" checked={unreadOnly} onChange={(event) => setUnreadOnly(event.target.checked)} className="h-4 w-4 accent-[var(--uie-accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" />Unread only</label><EngineButton type="button" disabled={!unread.length} onClick={() => onMarkRead?.(unread)} className="inline-flex min-h-10 items-center gap-2 rounded-[var(--uie-radius-sm)] px-3 text-sm text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] disabled:opacity-50"><CheckCheck className="h-4 w-4" />Mark all read</EngineButton></>}</div>
    {!shown.length ? <div className="rounded-[var(--uie-radius-md)] border border-dashed border-[var(--uie-border-default)] px-6 py-10 text-center"><Bell className="mx-auto h-5 w-5 text-[var(--uie-text-muted)]" /><p className="mt-2 font-medium text-[var(--uie-text-primary)]">No {noun} to show</p><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Try changing your search or filters.</p></div> : <ol className="divide-y divide-[var(--uie-border-subtle)] rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">{shown.map((event) => {
      const open = expanded.includes(event.id); const kind = event.kind ?? 'system';
      return <li key={event.id} className={`min-w-0 p-4 ${event.read === false ? 'bg-[var(--uie-accent-soft)]/30' : ''}`}>
        <div className="flex items-start gap-3"><span aria-hidden="true" className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full ${kindTone[kind]}`}><CircleDot className="h-4 w-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1"><EngineButton type="button" onClick={() => { onOpen?.(event); setExpanded((current) => current.includes(event.id) ? current.filter((id) => id !== event.id) : [...current, event.id]); }} className="text-left font-medium text-[var(--uie-text-primary)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]">{event.title}</EngineButton><time className="text-xs text-[var(--uie-text-secondary)]" dateTime={event.occurredAt}>{timeLabel(event.occurredAt)}</time></div>{event.summary && <p className="mt-1 text-sm text-[var(--uie-text-secondary)]">{event.summary}</p>}<div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--uie-text-muted)]">{event.actor && <span>{event.actor}</span>}{event.entityLabel && <span>{event.entityLabel}</span>}</div>
          {open && event.changes?.length ? <dl className="mt-3 divide-y divide-[var(--uie-border-subtle)] rounded border border-[var(--uie-border-subtle)]">{event.changes.map((change) => <div key={change.field} className="grid gap-1 p-2 sm:grid-cols-[minmax(100px,.5fr)_1fr_1fr]"><dt className="text-xs font-medium text-[var(--uie-text-secondary)]">{change.field}</dt><dd className="break-words text-xs text-[var(--uie-text-muted)]">{change.before ?? '—'}</dd><dd className="break-words text-xs text-[var(--uie-text-primary)]">{change.after ?? '—'}</dd></div>)}</dl> : null}
          {open && event.metadata && <dl className="mt-3 grid gap-2 rounded bg-[var(--uie-bg-canvas)] p-3 sm:grid-cols-2">{Object.entries(event.metadata).map(([label, value]) => <div key={label}><dt className="text-xs text-[var(--uie-text-muted)]">{label}</dt><dd className="mt-0.5 break-all text-sm text-[var(--uie-text-primary)]">{value}</dd></div>)}</dl>}
        </div></div><EngineButton type="button" aria-label={open ? `Collapse ${event.title}` : `Expand ${event.title}`} aria-expanded={open} onClick={() => setExpanded((current) => current.includes(event.id) ? current.filter((id) => id !== event.id) : [...current, event.id])} className="grid min-h-10 min-w-10 place-items-center rounded text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><ChevronDown className={`h-4 w-4 motion-safe:transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`} /></EngineButton>
        {onAction && (kind === 'error' || kind === 'warning') && <EngineButton type="button" onClick={() => onAction(event, 'retry')} className="min-h-10 rounded px-3 text-sm text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]">Retry</EngineButton>}
      </li>;
    })}</ol>}
  </section>;
}

export const AuditHistory = (props: Omit<EventFeedProps, 'variant'>) => <EventFeed {...props} variant="audit" title={props.title ?? 'Change history'} />;
export const NotificationCenter = (props: Omit<EventFeedProps, 'variant'>) => <EventFeed {...props} variant="notifications" title={props.title ?? 'Notifications'} />;
export const WorkflowRunHistory = (props: Omit<EventFeedProps, 'variant'>) => <EventFeed {...props} variant="runs" title={props.title ?? 'Run history'} />;

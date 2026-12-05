import { useState } from 'react';
import { Check, LoaderCircle, X } from 'lucide-react';
import { EngineButton } from './Button';

export interface BulkActionOutcome { succeeded?: string[]; failed?: Array<{ id: string; message: string }> }
export interface BulkAction<TId extends string = string> {
  id: string;
  label: string;
  intent?: 'primary' | 'neutral' | 'success' | 'warning' | 'danger';
  run: (selectedIds: TId[]) => void | BulkActionOutcome | Promise<void | BulkActionOutcome>;
}
export interface BulkActionBarProps<TId extends string = string> {
  selectedIds: TId[];
  actions: BulkAction<TId>[];
  onClear?: () => void;
  onComplete?: (action: BulkAction<TId>, outcome?: BulkActionOutcome) => void;
  title?: string;
  className?: string;
}

/** Keep allowed bulk actions beside selection count and report partial failures. */
export function BulkActionBar<TId extends string = string>({ selectedIds, actions, onClear, onComplete, title = 'Selected records', className = '' }: BulkActionBarProps<TId>) {
  const [running, setRunning] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [failures, setFailures] = useState<Array<{ id: string; message: string }>>([]);
  const execute = async (action: BulkAction<TId>) => {
    setRunning(action.id); setMessage(''); setFailures([]);
    try {
      const outcome = await action.run(selectedIds) as BulkActionOutcome | undefined;
      const failed = outcome?.failed ?? [];
      const done = outcome?.succeeded?.length ?? Math.max(0, selectedIds.length - failed.length);
      setFailures(failed); setMessage(`${done} of ${selectedIds.length} records ${failed.length ? 'processed' : 'updated'}${failed.length ? ` · ${failed.length} need attention` : ''}.`);
      onComplete?.(action, outcome);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The action could not be completed.');
    } finally { setRunning(null); }
  };
  if (!selectedIds.length) return null;
  const intentClass = { primary: 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]', neutral: 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]', success: 'bg-[var(--uie-success-soft)] text-[var(--uie-success)]', warning: 'bg-[var(--uie-warning-soft)] text-[var(--uie-warning)]', danger: 'bg-[var(--uie-danger-soft)] text-[var(--uie-danger)]' };
  return <section data-uie-universal-actions className={`rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-3 shadow-sm ${className}`} aria-label="Bulk actions" aria-live="polite">
    <div className="flex flex-wrap items-center gap-2"><strong className="mr-1 text-sm text-[var(--uie-text-primary)]">{selectedIds.length} {title.toLocaleLowerCase()}</strong>{actions.map((action) => <EngineButton type="button" key={action.id} onClick={() => void execute(action)} disabled={Boolean(running)} className={`inline-flex min-h-9 items-center gap-2 rounded-[var(--uie-radius-sm)] px-3 text-sm font-medium hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] disabled:opacity-60 ${intentClass[action.intent ?? 'neutral']}`}>{running === action.id ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}{action.label}</EngineButton>)}{onClear && <EngineButton type="button" onClick={onClear} disabled={Boolean(running)} className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded px-2 text-sm text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] disabled:opacity-60"><X className="h-4 w-4" />Clear selection</EngineButton>}</div>
    {message && <p role="status" className={`mt-2 inline-flex items-center gap-2 text-sm ${failures.length ? 'text-[var(--uie-warning)]' : 'text-[var(--uie-success)]'}`}>{failures.length ? null : <Check className="h-4 w-4" />}{message}</p>}{failures.length > 0 && <ul className="mt-2 space-y-1 text-xs text-[var(--uie-danger)]">{failures.slice(0, 5).map((failure) => <li key={failure.id}>{failure.id}: {failure.message}</li>)}</ul>}
  </section>;
}

import { EngineInput } from '../primitives/EngineInput';
import { useMemo, useState } from 'react';
import { Check, Circle, Plus, Trash2 } from 'lucide-react';
import { EngineButton } from '../primitives/Button';

export interface ChecklistItem { id: string; label: string; completed: boolean; owner?: string; dueAt?: string; details?: string }
export interface ChecklistProps {
  items: ChecklistItem[];
  title?: string;
  description?: string;
  editable?: boolean;
  onChange?: (items: ChecklistItem[]) => void;
  className?: string;
}

/** Configurable checklist for repeatable work, reviews, and handoffs. */
export function Checklist({ items, title = 'Checklist', description = 'Track the steps needed to complete this work.', editable = true, onChange, className = '' }: ChecklistProps) {
  const [localItems, setLocalItems] = useState(items);
  const [draft, setDraft] = useState('');
  const [notice, setNotice] = useState('');
  const current = onChange ? items : localItems;
  const completed = useMemo(() => current.filter((item) => item.completed).length, [current]);
  const update = (next: ChecklistItem[]) => { setLocalItems(next); onChange?.(next); };
  const toggle = (id: string) => {
    const next = current.map((item) => item.id === id ? { ...item, completed: !item.completed } : item);
    update(next); setNotice('Checklist progress updated.');
  };
  const add = () => {
    const label = draft.trim(); if (!label) return;
    update([...current, { id: globalThis.crypto?.randomUUID?.() ?? `check-${Date.now()}`, label, completed: false }]);
    setDraft(''); setNotice('Checklist item added.');
  };
  const remove = (id: string) => update(current.filter((item) => item.id !== id));
  return <section data-uie-universal-actions className={`min-w-0 space-y-4 ${className}`} aria-labelledby="checklist-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="checklist-title" className="text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">{description}</p></div><span className="text-sm tabular-nums text-[var(--uie-text-secondary)]">{completed} of {current.length} complete</span></header>
    <div className="h-1.5 overflow-hidden rounded-full bg-[var(--uie-bg-subtle)]" role="progressbar" aria-label="Checklist completion" aria-valuenow={current.length ? Math.round(completed / current.length * 100) : 0} aria-valuemin={0} aria-valuemax={100}><div className="h-full w-full origin-left rounded-full bg-[var(--uie-accent-primary)] transition-transform duration-200 motion-reduce:transition-none" style={{ transform: `scaleX(${current.length ? completed / current.length : 0})` }} /></div>
    {current.length ? <ul className="divide-y divide-[var(--uie-border-subtle)] rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">{current.map((item) => <li key={item.id} className="flex items-start gap-3 p-4"><EngineButton type="button" aria-pressed={item.completed} onClick={() => toggle(item.id)} className="grid min-h-10 min-w-10 shrink-0 place-items-center rounded-full text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]">{item.completed ? <Check className="h-5 w-5" /> : <Circle className="h-5 w-5" />}</EngineButton><div className="min-w-0 flex-1"><p className={`text-sm font-medium ${item.completed ? 'text-[var(--uie-text-muted)] line-through' : 'text-[var(--uie-text-primary)]'}`}>{item.label}</p>{item.details && <p className="mt-1 text-sm text-[var(--uie-text-secondary)]">{item.details}</p>}<div className="mt-1 flex flex-wrap gap-x-3 text-xs text-[var(--uie-text-muted)]">{item.owner && <span>{item.owner}</span>}{item.dueAt && <time dateTime={item.dueAt}>{new Date(item.dueAt).toLocaleDateString()}</time>}</div></div>{editable && <EngineButton onClick={() => remove(item.id)} aria-label={`Remove ${item.label}`} className="grid min-h-10 min-w-10 place-items-center rounded text-[var(--uie-text-muted)] hover:bg-[var(--uie-danger-soft)] hover:text-[var(--uie-danger)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-danger)]"><Trash2 className="h-4 w-4" /></EngineButton>}</li>)}</ul> : <div className="rounded-[var(--uie-radius-md)] border border-dashed border-[var(--uie-border-default)] p-8 text-center text-sm text-[var(--uie-text-secondary)]">No checklist items yet.</div>}
    {editable && <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); add(); }}><label htmlFor="checklist-new-item" className="sr-only">New checklist item</label><EngineInput id="checklist-new-item" className="min-h-10 min-w-0 flex-1 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)] outline-none placeholder:text-[var(--uie-text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--uie-accent-soft)]" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Add a step" /><EngineButton type="submit" disabled={!draft.trim()} className="inline-flex min-h-10 items-center gap-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] px-3 text-sm font-medium text-[var(--uie-on-accent)] hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)] disabled:cursor-not-allowed disabled:opacity-50"><Plus className="h-4 w-4" />Add</EngineButton></form>}
    {notice && <p role="status" className="text-xs text-[var(--uie-text-secondary)]">{notice}</p>}
  </section>;
}

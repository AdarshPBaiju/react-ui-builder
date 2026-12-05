import { EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Users } from 'lucide-react';

export interface CapacityResource { id: string; label: string; group?: string; capacity: number; allocated: number; unit?: string; status?: string }
export interface CapacityPlannerProps {
  resources: CapacityResource[];
  title?: string;
  periodLabel?: string;
  onCapacityChange?: (resource: CapacityResource, allocated: number) => void;
  className?: string;
}

/** Compare planned allocation with available capacity and allow host-managed adjustments. */
export function CapacityPlanner({ resources, title = 'Capacity planner', periodLabel = 'Current period', onCapacityChange, className = '' }: CapacityPlannerProps) {
  const [query, setQuery] = useState('');
  const [localValues, setLocalValues] = useState<Record<string, number>>({});
  const [message, setMessage] = useState('');
  const filtered = resources.filter((resource) => `${resource.label} ${resource.group ?? ''} ${resource.status ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const totals = useMemo(() => resources.reduce((result, resource) => ({ capacity: result.capacity + resource.capacity, allocated: result.allocated + (localValues[resource.id] ?? resource.allocated) }), { capacity: 0, allocated: 0 }), [resources, localValues]);
  const adjust = (resource: CapacityResource, delta: number) => {
    const next = Math.max(0, (localValues[resource.id] ?? resource.allocated) + delta);
    setLocalValues((current) => ({ ...current, [resource.id]: next })); onCapacityChange?.(resource, next); setMessage(`${resource.label} allocation updated.`);
  };
  return <section data-uie-universal-actions className={`min-w-0 space-y-4 ${className}`} aria-labelledby="capacity-planner-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="capacity-planner-title" className="text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">{periodLabel} · {totals.allocated} of {totals.capacity} units allocated</p></div><div className="inline-flex items-center gap-2 text-sm text-[var(--uie-text-secondary)]"><Users className="h-4 w-4" />{resources.length} resources</div></header>
    <label className="block"><span className="sr-only">Search resources</span><EngineInput className="min-h-10 w-full rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)] outline-none placeholder:text-[var(--uie-text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--uie-accent-soft)]" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search resources" /></label>
    {filtered.length ? <ul className="divide-y divide-[var(--uie-border-subtle)] rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">{filtered.map((resource) => { const allocated = localValues[resource.id] ?? resource.allocated; const percent = resource.capacity ? allocated / resource.capacity * 100 : 0; const overflow = percent > 100; return <li key={resource.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(150px,.8fr)_minmax(140px,1.5fr)_auto] sm:items-center"><div className="min-w-0"><h3 className="truncate text-sm font-medium text-[var(--uie-text-primary)]">{resource.label}</h3><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">{resource.group ?? resource.status ?? 'Resource'}</p></div><div className="min-w-0"><div className="mb-1 flex justify-between text-xs"><span className={overflow ? 'text-[var(--uie-danger)]' : 'text-[var(--uie-text-secondary)]'}>{allocated} {resource.unit ?? 'units'}</span><span className="text-[var(--uie-text-muted)]">of {resource.capacity}</span></div><div className="h-2 overflow-hidden rounded-full bg-[var(--uie-bg-subtle)]" role="meter" aria-label={`${resource.label} capacity`} aria-valuemin={0} aria-valuenow={allocated} aria-valuemax={resource.capacity}><div className={`h-full rounded-full ${overflow ? 'bg-[var(--uie-danger)]' : 'bg-[var(--uie-accent-primary)]'}`} style={{ width: `${Math.min(100, Math.max(2, percent))}%` }} /></div></div><div className="flex items-center justify-between gap-2 sm:justify-end"><span className={`min-w-16 text-right text-xs ${overflow ? 'text-[var(--uie-danger)]' : 'text-[var(--uie-text-secondary)]'}`}>{overflow ? `${Math.round(percent - 100)}% over` : `${Math.round(percent)}% used`}</span><EngineButton type="button" aria-label={`Reduce ${resource.label} allocation`} onClick={() => adjust(resource, -1)} className="grid min-h-10 min-w-10 place-items-center rounded border border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><ArrowDown className="h-4 w-4" /></EngineButton><EngineButton type="button" aria-label={`Increase ${resource.label} allocation`} onClick={() => adjust(resource, 1)} className="grid min-h-10 min-w-10 place-items-center rounded border border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><ArrowUp className="h-4 w-4" /></EngineButton></div></li>; })}</ul> : <div className="rounded-[var(--uie-radius-md)] border border-dashed border-[var(--uie-border-default)] p-8 text-center text-sm text-[var(--uie-text-secondary)]">No resources match this search.</div>}
    {message && <p role="status" className="text-xs text-[var(--uie-text-secondary)]">{message}</p>}
  </section>;
}

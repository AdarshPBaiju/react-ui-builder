import { EngineInput, EngineCheckboxControl } from '../primitives/EngineInput';
import { useMemo, useState } from 'react';
import { Copy, Search, Star, Trash2 } from 'lucide-react';
import { EngineButton } from '../primitives/Button';

export interface SavedSearch<TFilter = unknown> {
  id: string;
  name: string;
  description?: string;
  filters: TFilter;
  scope?: string;
  shared?: boolean;
  isDefault?: boolean;
  updatedAt?: string;
}

export interface SavedSearchManagerProps<TFilter = unknown> {
  searches: SavedSearch<TFilter>[];
  onSelect?: (search: SavedSearch<TFilter>) => void;
  onChange?: (searches: SavedSearch<TFilter>[]) => void;
  allowShare?: boolean;
  title?: string;
  className?: string;
}

/** Organize reusable filters, choose a default, and apply a saved search. */
export function SavedSearchManager<TFilter = unknown>({ searches, onSelect, onChange, allowShare = true, title = 'Saved searches', className = '' }: SavedSearchManagerProps<TFilter>) {
  const [query, setQuery] = useState('');
  const visible = useMemo(() => searches.filter((item) => `${item.name} ${item.description ?? ''} ${item.scope ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [searches, query]);
  const update = (next: SavedSearch<TFilter>[]) => onChange?.(next);
  const setDefault = (target: SavedSearch<TFilter>) => update(searches.map((item) => ({ ...item, isDefault: item.id === target.id })));
  const toggleShared = (target: SavedSearch<TFilter>) => update(searches.map((item) => item.id === target.id ? { ...item, shared: !item.shared } : item));
  const duplicate = (target: SavedSearch<TFilter>) => update([{ ...target, id: globalThis.crypto?.randomUUID?.() ?? `search-${Date.now()}`, name: `${target.name} copy`, isDefault: false, shared: false }, ...searches]);
  const control = 'min-h-10 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]';

  return <section data-uie-universal-actions className={`space-y-4 ${className}`} aria-labelledby="saved-search-manager-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="saved-search-manager-title" className="text-xl font-semibold text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Apply a reusable filter, choose a default, or share it with your workspace.</p></div><label className="relative block w-full sm:max-w-64"><span className="sr-only">Search saved searches</span><Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--uie-text-muted)]" /><EngineInput className={`${control} w-full pl-9`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a saved search" /></label></header>
    {!visible.length ? <p role="status" className="rounded-[var(--uie-radius-md)] border border-dashed border-[var(--uie-border-default)] p-6 text-center text-sm text-[var(--uie-text-secondary)]">{searches.length ? 'No saved searches match this query.' : 'Saved searches will appear here.'}</p> : <ul className="divide-y divide-[var(--uie-border-subtle)] overflow-hidden rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">{visible.map((item) => <li key={item.id} className="flex flex-wrap items-center gap-3 p-3 sm:p-4">
      <div className="min-w-0 flex-1"><EngineButton type="button" onClick={() => onSelect?.(item)} className="rounded text-left text-sm font-medium text-[var(--uie-text-primary)] hover:text-[var(--uie-accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]">{item.name}</EngineButton><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">{item.description || item.scope || 'Reusable filter'}{item.scope && item.description ? ` · ${item.scope}` : ''}{item.shared ? ' · Shared' : ''}</p></div>
      <EngineButton type="button" onClick={() => setDefault(item)} aria-pressed={Boolean(item.isDefault)} className={`inline-flex min-h-10 items-center gap-1.5 rounded px-2 text-xs ${item.isDefault ? 'text-[var(--uie-accent-primary)]' : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'}`}><Star className="h-4 w-4" fill={item.isDefault ? 'currentColor' : 'none'} />{item.isDefault ? 'Default' : 'Set default'}</EngineButton>
      {allowShare && <label className="inline-flex min-h-10 items-center gap-2 rounded px-2 text-xs text-[var(--uie-text-secondary)]"><EngineCheckboxControl type="checkbox" checked={Boolean(item.shared)} onChange={() => toggleShared(item)} className="h-4 w-4 accent-[var(--uie-accent-primary)]" />Share</label>}
      <EngineButton type="button" onClick={() => duplicate(item)} className="grid min-h-10 min-w-10 place-items-center rounded text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]" aria-label={`Duplicate ${item.name}`}><Copy className="h-4 w-4" /></EngineButton>
      <EngineButton type="button" onClick={() => update(searches.filter((entry) => entry.id !== item.id))} className="grid min-h-10 min-w-10 place-items-center rounded text-[var(--uie-text-secondary)] hover:bg-[var(--uie-danger-soft)] hover:text-[var(--uie-danger)]" aria-label={`Delete ${item.name}`}><Trash2 className="h-4 w-4" /></EngineButton>
    </li>)}</ul>}
  </section>;
}

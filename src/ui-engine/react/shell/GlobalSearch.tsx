import { EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Clock3, LoaderCircle, Search, X } from 'lucide-react';

export interface GlobalSearchResult {
  id: string;
  title: string;
  subtitle?: string;
  group: string;
  href?: string;
  keywords?: string[];
  payload?: unknown;
}
export type GlobalSearchAdapter = (query: string, signal: AbortSignal) => Promise<GlobalSearchResult[]>;
export interface GlobalSearchProps {
  search: GlobalSearchAdapter;
  onSelect: (result: GlobalSearchResult) => void;
  recent?: GlobalSearchResult[];
  placeholder?: string;
  minQueryLength?: number;
  className?: string;
}

/** Async, abortable search surface for records, pages, files, and actions. */
export function GlobalSearch({ search, onSelect, recent = [], placeholder = 'Search this workspace', minQueryLength = 2, className = '' }: GlobalSearchProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const [recentItems, setRecentItems] = useState(recent);
  const [retryKey, setRetryKey] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const trimmed = query.trim();

  useEffect(() => {
    if (trimmed.length < minQueryLength) { requestRef.current?.abort(); setResults([]); setLoading(false); setError(null); return; }
    const controller = new AbortController(); requestRef.current?.abort(); requestRef.current = controller;
    const timer = window.setTimeout(async () => {
      setLoading(true); setError(null);
      try { const next = await search(trimmed, controller.signal); if (!controller.signal.aborted) { setResults(next); setActiveIndex(0); } }
      catch (reason) { if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : 'Search failed. Try again.'); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [trimmed, minQueryLength, search, retryKey]);

  const grouped = useMemo(() => results.reduce<Record<string, GlobalSearchResult[]>>((groups, result) => { (groups[result.group] ??= []).push(result); return groups; }, {}), [results]);
  const flattened = results;
  const select = (result: GlobalSearchResult) => { setRecentItems((current) => [result, ...current.filter((item) => item.id !== result.id)].slice(0, 6)); setOpen(false); onSelect(result); };
  const move = (direction: number) => setActiveIndex((current) => flattened.length ? (current + direction + flattened.length) % flattened.length : 0);

  return <div data-uie-universal-actions className={`relative min-w-0 ${className}`}>
    <label className="relative block"><span className="sr-only">Search records, pages, files, and actions</span><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--uie-text-muted)]" /><EngineInput ref={inputRef} role="combobox" aria-expanded={open} aria-controls="global-search-results" aria-autocomplete="list" aria-activedescendant={open && flattened[activeIndex] ? `global-search-${flattened[activeIndex].id}` : undefined} className="min-h-11 w-full rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] py-2 pl-9 pr-10 text-sm text-[var(--uie-text-primary)] outline-none placeholder:text-[var(--uie-text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--uie-accent-soft)]" value={query} onFocus={() => setOpen(true)} onChange={(event) => { setQuery(event.target.value); setOpen(true); }} onKeyDown={(event) => { if (event.key === 'ArrowDown') { event.preventDefault(); setOpen(true); move(1); } else if (event.key === 'ArrowUp') { event.preventDefault(); move(-1); } else if (event.key === 'Enter' && flattened[activeIndex]) { event.preventDefault(); select(flattened[activeIndex]); } else if (event.key === 'Escape') { setOpen(false); inputRef.current?.blur(); } }} placeholder={placeholder} />{loading ? <LoaderCircle className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--uie-text-muted)] motion-reduce:animate-none" aria-label="Searching" /> : query && <EngineButton type="button" aria-label="Clear search" onClick={() => { setQuery(''); inputRef.current?.focus(); }} className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded text-[var(--uie-text-muted)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><X className="h-4 w-4" /></EngineButton>}</label>
    {open && <><EngineButton type="button" aria-label="Close search results" className="fixed inset-0 z-30 cursor-default" onClick={() => setOpen(false)} /><div id="global-search-results" role="listbox" aria-label="Search results" className="absolute z-40 mt-2 max-h-[min(70vh,520px)] w-full overflow-y-auto rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] p-2 shadow-[var(--uie-shadow-lg)]">
      {trimmed.length < minQueryLength ? recentItems.length ? <><p className="px-3 py-2 text-xs font-medium text-[var(--uie-text-secondary)]">Recent items</p>{recentItems.map((result) => <EngineButton key={result.id} type="button" role="option" aria-selected={false} onClick={() => select(result)} className="flex min-h-11 w-full items-center gap-3 rounded px-3 text-left hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><Clock3 className="h-4 w-4 shrink-0 text-[var(--uie-text-muted)]" /><span className="min-w-0 flex-1 truncate text-sm text-[var(--uie-text-primary)]">{result.title}</span><span className="text-xs text-[var(--uie-text-muted)]">{result.group}</span></EngineButton>)}</> : <p className="px-3 py-6 text-center text-sm text-[var(--uie-text-secondary)]">Type at least {minQueryLength} characters to search.</p>
      : error ? <div className="px-3 py-5 text-center"><p className="text-sm text-[var(--uie-danger)]">{error}</p><EngineButton type="button" onClick={() => setRetryKey((current) => current + 1)} className="mt-2 min-h-10 rounded px-3 text-sm text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]">Try again</EngineButton></div>
      : loading ? <p role="status" className="px-3 py-6 text-center text-sm text-[var(--uie-text-secondary)]">Searching…</p>
      : results.length === 0 ? <p className="px-3 py-6 text-center text-sm text-[var(--uie-text-secondary)]">No results for “{trimmed}”.</p>
      : Object.entries(grouped).map(([group, items]) => <div key={group}><p className="px-3 py-2 text-xs font-medium text-[var(--uie-text-secondary)]">{group}</p>{items.map((result) => { const index = flattened.findIndex((item) => item.id === result.id); return <EngineButton id={`global-search-${result.id}`} key={result.id} type="button" role="option" aria-selected={index === activeIndex} onMouseEnter={() => setActiveIndex(index)} onClick={() => select(result)} className={`flex min-h-11 w-full items-center gap-3 rounded px-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] ${index === activeIndex ? 'bg-[var(--uie-bg-hover)]' : ''}`}><span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-[var(--uie-text-primary)]">{result.title}</span>{result.subtitle && <span className="block truncate text-xs text-[var(--uie-text-secondary)]">{result.subtitle}</span>}</span><ArrowUpRight className="h-4 w-4 shrink-0 text-[var(--uie-text-muted)]" /></EngineButton>; })}</div>)}
      <div className="border-t border-[var(--uie-border-subtle)] px-3 py-2 text-[10px] text-[var(--uie-text-muted)]">Use the arrow keys to navigate. Press Enter to open or Escape to close.</div>
    </div></>}
  </div>;
}

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Check, ChevronDown, Loader2, Plus, RefreshCw, Search, X } from 'lucide-react';
import type { RuleContext } from '../../core/schemas/expression.types';
import type { SelectOption, SelectSourceConfig } from '../../core/schemas/form.schema';
import {
  filterAndNormalizeOptions,
  splitHighlightSegments,
} from '../../core/engines/select-engine/option-index';
import { hydrateMissingSelectedOptions } from '../../core/engines/select-engine/value-hydrator';
import { evaluateCreatableGate } from '../../core/engines/select-engine/creatable-gate';
import { SelectStore } from '../../core/engines/select-engine/select-store';
import type { FieldComponentProps } from '../providers/RegistryProvider';
import { useEngine } from '../providers/EngineProvider';
import { useUIControl } from '../providers/UIControlProvider';
import { AnchoredPopover, isInsideFloatingPanel } from '../primitives/AnchoredPopover';
import { Badge } from '../primitives/BadgeAvatar';
import { EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';

const VIRTUAL_ROW_PX = 40;
const VIRTUAL_OVERSCAN = 6;

type MultiSelectValue = string | number | boolean | null;

function normalizeMultiSelection(value: unknown): MultiSelectValue[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (entry === null || typeof entry === 'boolean' || typeof entry === 'string' || typeof entry === 'number') return [entry];
    if (entry && typeof entry === 'object' && 'value' in entry) {
      const item = (entry as { value?: unknown }).value;
      return item === null || typeof item === 'boolean' || typeof item === 'string' || typeof item === 'number' ? [item] : [];
    }
    return [];
  });
}

function serializeMultiSelection(field: FieldComponentProps['field'], values: MultiSelectValue[]): unknown[] {
  return field.selectConfig?.outputFormat === 'indexed'
    ? values.map((selectedValue, index) => ({ index, value: selectedValue }))
    : values;
}

const HighlightText: React.FC<{ text: string; query: string; enabled: boolean }> = ({
  text,
  query,
  enabled,
}) => {
  if (!enabled || !query.trim()) return <>{text}</>;
  const segments = splitHighlightSegments(text, query);
  return (
    <>
      {segments.map((seg, i) =>
        seg.match ? (
          <mark
            key={i}
            className="bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] rounded-[2px] px-0.5 font-semibold"
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={i}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
};

export const AdvancedSelectField: React.FC<
  FieldComponentProps & {
    variantClass: string;
    inputId: string;
    ruleContext: RuleContext;
    excludedSiblingValues?: Set<unknown>;
    onOpenQuickCreate?: (query: string) => void;
  }
> = React.memo(({
  field,
  value,
  onChange,
  onBlur,
  disabled,
  readOnly,
  hasError,
  describedById,
  variantClass,
  inputId,
  ruleContext,
  excludedSiblingValues,
  onOpenQuickCreate,
}) => {
  const { adapters } = useEngine();
  const { resolved } = useUIControl();
  const store = useMemo(() => new SelectStore(), []);
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  useEffect(() => () => store.pager.destroy(), [store]);

  const isMulti = field.type === 'multi-select';
  const source: SelectSourceConfig = useMemo(
    () => field.selectSource ?? { driver: 'fe', options: field.options ?? [] },
    [field.selectSource, field.options]
  );

  const [hydratedMap, setHydratedMap] = useState<Map<string | number, SelectOption>>(new Map());
  const [creating, setCreating] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const depValues = useMemo(() => {
    const deps: Record<string, unknown> = {};
    for (const d of source.dependsOn ?? []) {
      deps[d] = ruleContext.values[d] ?? ruleContext.row?.[d];
    }
    return deps;
  }, [source.dependsOn, ruleContext.values, ruleContext.row]);

  const depJson = JSON.stringify(depValues);

  // Combine FE/pinned options + BE items (deduped cleanly)
  const combinedPool = useMemo(() => {
    const pinned = source.options ?? [];
    if (source.driver === 'fe') return pinned;
    const seen = new Set(pinned.map((p) => p.value));
    const remote = snap.items.filter((i) => !seen.has(i.value));
    return [...pinned, ...remote];
  }, [source.driver, source.options, snap.items]);

  // O(1) lookup map so selected chip/label resolution never performs linear scans
  const optionByValueMap = useMemo(() => {
    const map = new Map<string | number, SelectOption>();
    for (const opt of combinedPool) {
      if (opt.value !== null && typeof opt.value !== 'boolean') {
        map.set(opt.value, opt);
      }
    }
    return map;
  }, [combinedPool]);

  const selectedArray = useMemo<MultiSelectValue[]>(() => {
    if (isMulti) return normalizeMultiSelection(value);
    return value !== null && value !== undefined && value !== '' && typeof value !== 'boolean'
      ? [value as string | number]
      : [];
  }, [isMulti, value]);

  // Smart hydration: only run resolveByIds when selected IDs are genuinely missing from loaded & cached maps
  useEffect(() => {
    if (selectedArray.length === 0) return;
    const missing = selectedArray.filter((id): id is string | number =>
      (typeof id === 'string' || typeof id === 'number') && !optionByValueMap.has(id) && !hydratedMap.has(id)
    );
    if (missing.length === 0) return;

    let cancelled = false;
    void hydrateMissingSelectedOptions(missing, combinedPool, source.resolveByIds).then(
      (nextMap) => {
        if (!cancelled) {
          setHydratedMap((prev) => {
            const merged = new Map(prev);
            nextMap.forEach((v, k) => merged.set(k, v));
            return merged;
          });
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, [selectedArray, optionByValueMap, hydratedMap, combinedPool, source.resolveByIds]);

  const loadRemoteFirstPage = useMemo(
    () => async () => {
      if (source.driver === 'fe' || !source.loader) return;
      store.patch({ loading: true, loadingMore: false, error: null, items: [], hasMore: false, nextCursor: null, page: 1 });
      try {
        const res = await store.pager.fetchFirstPage(source.loader, {
          query: store.getSnapshot().query,
          pageSize: source.pageSize ?? resolved.select.defaultPageSize,
          deps: depValues,
        });
        if (res) {
          store.patch({
            loading: false,
            items: res.items,
            hasMore: res.hasMore,
            nextCursor: res.nextCursor ?? null,
            page: 1,
          });
        } else {
          store.patch({ loading: false });
        }
      } catch (err: unknown) {
        store.patch({
          loading: false,
          error: err instanceof Error ? err.message : 'Failed to load options',
        });
      }
    },
    [source.driver, source.loader, source.pageSize, resolved.select.defaultPageSize, depValues, store]
  );

  // Fetch initial/search page for BE / Hybrid drivers
  useEffect(() => {
    if (!snap.open || source.driver === 'fe' || !source.loader) return;
    const minLen = source.minSearchLength ?? 0;
    if (snap.query.trim().length < minLen) return;

    const timer = setTimeout(
      () => void loadRemoteFirstPage(),
      source.debounceMs ?? resolved.select.defaultDebounceMs
    );
    return () => {
      clearTimeout(timer);
      store.pager.abort();
      store.patch({ loading: false, loadingMore: false });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snap.open, snap.query, depJson, source.driver, source.loader, loadRemoteFirstPage, store]);

  // Infinite scroll sentinel
  useEffect(() => {
    if (!snap.open || !snap.hasMore || snap.loadingMore || !source.loader) return;
    const el = sentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(async (entries) => {
      if (!entries[0]?.isIntersecting) return;
      store.patch({ loadingMore: true });
      const nextPage = snap.page + 1;
      try {
        const res = await store.pager.fetchNextPage(source.loader!, {
          query: snap.query,
          cursor: snap.nextCursor,
          page: nextPage,
          pageSize: source.pageSize ?? resolved.select.defaultPageSize,
          deps: depValues,
        });
        if (res) {
          store.patch({
            loadingMore: false,
            items: [...snap.items, ...res.items],
            hasMore: res.hasMore,
            nextCursor: res.nextCursor ?? null,
            page: nextPage,
          });
        } else {
          store.patch({ loadingMore: false });
        }
      } catch {
        store.patch({ loadingMore: false });
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [
    snap.open,
    snap.hasMore,
    snap.loadingMore,
    snap.page,
    snap.nextCursor,
    snap.items,
    snap.query,
    source.loader,
    source.pageSize,
    resolved.select.defaultPageSize,
    depValues,
    store,
  ]);

  // Stabilized evaluation context for filtering
  const evalCtx = useMemo<RuleContext>(
    () => ({
      values: ruleContext.values,
      row: ruleContext.row,
      permissions: adapters.permissions,
    }),
    [ruleContext.values, ruleContext.row, adapters.permissions]
  );

  // WeakMap-cached filtering (zero NFD normalization on repeat keystrokes)
  const visibleIndexed = useMemo(
    () =>
      filterAndNormalizeOptions(combinedPool, snap.query, evalCtx, {
        searchFields: source.searchFields,
        excludedSiblingValues,
      }),
    [combinedPool, snap.query, evalCtx, source.searchFields, excludedSiblingValues]
  );

  const creatableEval = useMemo(
    () =>
      evaluateCreatableGate(field.creatable, evalCtx, {
        query: snap.query,
        visibleOptionCount: visibleIndexed.length,
        totalOptionCount: combinedPool.length,
      }),
    [field.creatable, evalCtx, snap.query, visibleIndexed.length, combinedPool.length]
  );

  // Close on outside click + measure viewport when opening
  useEffect(() => {
    if (!snap.open) {
      setScrollTop(0);
      return;
    }
    if (listRef.current) {
      setViewportH(listRef.current.clientHeight || 240);
    }
    const onOutside = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) {
        store.setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        store.setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [snap.open, store]);

  const handleSelectOption = (opt: SelectOption) => {
    if (isMulti) {
      const arr = [...selectedArray];
      const exists = arr.includes(opt.value);
      const maxSelections = field.selectConfig?.maxSelections;
      const minSelections = Math.max(0, field.selectConfig?.minSelections ?? 0);
      if (!exists && typeof maxSelections === 'number' && maxSelections >= 0 && arr.length >= maxSelections) return;
      if (exists && arr.length - 1 < minSelections) return;
      const next = exists ? arr.filter((v) => v !== opt.value) : [...arr, opt.value];
      onChange(serializeMultiSelection(field, next), { discrete: true });
    } else {
      onChange(opt.value, { discrete: true });
      store.setOpen(false);
      triggerRef.current?.focus();
    }
    onBlur();
  };

  const handleCreate = async () => {
    if (!field.creatable || creatableEval.disabled) return;
    if (field.creatable.onQuickCreate) {
      setCreating(true);
      try {
        const created = await field.creatable.onQuickCreate(snap.query, depValues);
        store.patch({ items: [created, ...snap.items] });
        if (field.creatable.autoSelectCreated !== false) {
          handleSelectOption(created);
        }
      } finally {
        setCreating(false);
      }
    } else if (onOpenQuickCreate) {
      onOpenQuickCreate(snap.query);
    }
  };

  const handleListKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      store.moveActive(1, visibleIndexed.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      store.moveActive(-1, visibleIndexed.length);
    } else if (e.key === 'Home') {
      e.preventDefault();
      store.setActiveIndex(0, visibleIndexed.length);
    } else if (e.key === 'End') {
      e.preventDefault();
      store.setActiveIndex(visibleIndexed.length - 1, visibleIndexed.length);
    } else if (e.key === 'Enter') {
      const entry = visibleIndexed[snap.activeIndex];
      if (entry && !entry.disabled) {
        e.preventDefault();
        handleSelectOption(entry.option);
      }
    } else if (e.key === 'Backspace' && isMulti && snap.query === '' && selectedArray.length > 0) {
      if (selectedArray.length <= Math.max(0, field.selectConfig?.minSelections ?? 0)) return;
      const next = selectedArray.slice(0, -1);
      onChange(serializeMultiSelection(field, next), { discrete: true });
    }
  };

  // Optional DOM virtualization for large lists (> virtualizeThreshold) when layout geometry is available
  const useVirtual =
    visibleIndexed.length > resolved.select.virtualizeThreshold && viewportH > 0;
  const startIdx = useVirtual
    ? Math.max(0, Math.floor(scrollTop / VIRTUAL_ROW_PX) - VIRTUAL_OVERSCAN)
    : 0;
  const endIdx = useVirtual
    ? Math.min(
        visibleIndexed.length,
        Math.ceil((scrollTop + viewportH) / VIRTUAL_ROW_PX) + VIRTUAL_OVERSCAN
      )
    : visibleIndexed.length;
  const renderedWindow = visibleIndexed.slice(startIdx, endIdx);
  const topPadPx = useVirtual ? startIdx * VIRTUAL_ROW_PX : 0;
  const bottomPadPx = useVirtual
    ? Math.max(0, (visibleIndexed.length - endIdx) * VIRTUAL_ROW_PX)
    : 0;

  const selectedLabel = () => {
    if (isMulti) {
      const arr = selectedArray;
      if (arr.length === 0) return null;
      return (
        <div className="flex flex-wrap gap-1 py-0.5">
          {arr.map((v) => {
            const opt =
              (typeof v === 'string' || typeof v === 'number' ? hydratedMap.get(v) ?? optionByValueMap.get(v) : undefined);
            return (
              <span
                key={String(v)}
                className={`inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-[var(--uie-radius-pill)] text-[11px] font-semibold border ${
                  opt?.archived
                    ? 'bg-[var(--uie-warning-soft)] text-[var(--uie-warning)] border-[var(--uie-warning)]/30'
                    : 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] border-[var(--uie-accent-primary)]/25'
                }`}
              >
                <span className="truncate max-w-[140px]">
                  {opt?.label ?? String(v)}
                  {opt?.archived ? ' (Archived)' : ''}
                </span>
                {!disabled && !readOnly && (
                  <EngineButton
                    type="button"
                    aria-label={selectedArray.length <= Math.max(0, field.selectConfig?.minSelections ?? 0) ? `Minimum selections required; cannot remove ${opt?.label ?? String(v)}` : `Remove ${opt?.label ?? String(v)}`}
                    disabled={selectedArray.length <= Math.max(0, field.selectConfig?.minSelections ?? 0)}
                    onClick={(e) => {
                      e.stopPropagation();
                      const next = arr.filter((item) => item !== v);
                      if (next.length < Math.max(0, field.selectConfig?.minSelections ?? 0)) return;
                      onChange(serializeMultiSelection(field, next), { discrete: true });
                      onBlur();
                    }}
                    className="p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-2.5 h-2.5" />
                  </EngineButton>
                )}
              </span>
            );
          })}
        </div>
      );
    }
    if (value === null || value === undefined || value === '') return null;
    const opt =
      (typeof value !== 'boolean'
        ? hydratedMap.get(value as string | number) ?? optionByValueMap.get(value as string | number)
        : undefined);
    return (
      <span className="inline-flex items-center gap-1.5 truncate">
        <span className="font-medium text-[var(--uie-text-primary)]">{opt?.label ?? String(value)}</span>
        {opt?.badge && <Badge tone="neutral">{opt.badge}</Badge>}
        {opt?.archived && <Badge tone="warning">Archived</Badge>}
      </span>
    );
  };

  const hasClearableValue = isMulti
    ? selectedArray.length > 0
    : value !== null && value !== undefined && value !== '';

  return (
    <div ref={rootRef} className="relative w-full">
      <div
        ref={triggerRef}
        id={inputId}
        role="combobox"
        aria-expanded={snap.open}
        aria-invalid={hasError || undefined}
        aria-describedby={describedById}
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && !readOnly && store.setOpen(!snap.open)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
            e.preventDefault();
            if (!disabled && !readOnly) store.setOpen(true);
          }
        }}
        className={`${variantClass} flex items-center justify-between gap-2 cursor-pointer select-none ${
          snap.open ? 'uie-focus-active' : ''
        }`}
      >
        <div className="min-w-0 flex-1">
          {selectedLabel() ?? (
            <span className="text-[var(--uie-text-muted)]">{field.placeholder || 'Select…'}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {field.nullPolicy?.allowClear !== false && hasClearableValue && !readOnly && !disabled && (
            <EngineButton
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isMulti && selectedArray.length < Math.max(0, field.selectConfig?.minSelections ?? 0)) return;
                onChange(isMulti ? serializeMultiSelection(field, []) : (field.nullPolicy?.emptyValue ?? null), { discrete: true });
                onBlur();
              }}
              disabled={isMulti && selectedArray.length <= Math.max(0, field.selectConfig?.minSelections ?? 0)}
              aria-label={isMulti && selectedArray.length <= Math.max(0, field.selectConfig?.minSelections ?? 0) ? 'Minimum selections required' : 'Clear selection'}
              className="p-1 rounded-full hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
            >
              <X className="w-3.5 h-3.5" />
            </EngineButton>
          )}
          <ChevronDown
            className={`w-4 h-4 text-[var(--uie-text-muted)] transition-transform duration-150 ${
              snap.open ? 'rotate-180 text-[var(--uie-accent-primary)]' : ''
            }`}
          />
        </div>
      </div>

      <AnchoredPopover
        open={snap.open}
        anchorRef={triggerRef}
        matchWidth="exact"
        maxHeight={440}
        scroll={false}
        role="listbox"
        className="uie-dropdown-panel flex flex-col overflow-hidden"
      >
          <div className="p-2 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/55 flex items-center gap-1.5">
            <div className="flex-1 min-w-0">
              <EngineInput
                ref={searchInputRef}
                size="sm"
                autoFocus
                value={snap.query}
                onChange={(e) => store.setQuery(e.target.value)}
                onKeyDown={handleListKeyDown}
                leadingIcon={<Search className="w-3.5 h-3.5 text-[var(--uie-text-muted)]" />}
                clearable
                onClear={() => {
                  store.setQuery('');
                  searchInputRef.current?.focus();
                }}
                placeholder="Search options…"
                aria-label="Filter options"
                className="text-xs"
              />
            </div>
            {snap.loading && (
              <Loader2 className="w-4 h-4 animate-spin text-[var(--uie-accent-primary)] shrink-0" />
            )}
          </div>

          <div
            ref={listRef}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            style={{ maxHeight: `${resolved.select.maxDropdownHeightPx}px` }}
            className="uie-scroll-thin min-h-0 flex-1 overflow-y-auto p-1"
          >
            {field.nullPolicy?.explicitNullOption && (
              <EngineButton
                type="button"
                role="option"
                aria-selected={value === null}
                onClick={() => {
                  onChange(null, { discrete: true });
                  store.setOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs italic rounded-[var(--uie-radius-sm)] transition-colors cursor-pointer mb-0.5 ${
                  value === null
                    ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-medium'
                    : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                }`}
              >
                {field.nullPolicy.explicitNullOption.label}
              </EngineButton>
            )}

            {snap.error && (
              <div className="m-1 p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-danger-soft)] text-[var(--uie-danger)] text-xs flex items-center justify-between gap-2">
                <span className="truncate">{snap.error}</span>
                <EngineButton
                  type="button"
                  onClick={() => void loadRemoteFirstPage()}
                  className="inline-flex items-center gap-1 font-semibold underline shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Retry
                </EngineButton>
              </div>
            )}

            {topPadPx > 0 && <div style={{ height: `${topPadPx}px` }} aria-hidden="true" />}

            {renderedWindow.map(({ option, disabled: optDisabled, disabledReason }, localIdx) => {
              const globalIdx = startIdx + localIdx;
              const prevOption = globalIdx > 0 ? visibleIndexed[globalIdx - 1]?.option : undefined;
              const showGroup = option.group && option.group !== prevOption?.group;
              const isSelected = isMulti
                ? selectedArray.includes(option.value)
                : value === option.value;
              const selectionLimitReached = isMulti && !isSelected && typeof field.selectConfig?.maxSelections === 'number' && field.selectConfig.maxSelections >= 0 && selectedArray.length >= field.selectConfig.maxSelections;
              const minimumSelectionLocked = isMulti && isSelected && selectedArray.length <= Math.max(0, field.selectConfig?.minSelections ?? 0);
              const isActive = globalIdx === snap.activeIndex;

              return (
                <React.Fragment key={String(option.value)}>
                  {showGroup && (
                    <div className="px-2.5 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
                      {option.group}
                    </div>
                  )}
                  <EngineButton
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={optDisabled || selectionLimitReached || minimumSelectionLocked}
                    title={disabledReason ?? (selectionLimitReached ? `Select up to ${field.selectConfig?.maxSelections} options.` : minimumSelectionLocked ? `Keep at least ${field.selectConfig?.minSelections} selection${field.selectConfig?.minSelections === 1 ? '' : 's'}.` : undefined)}
                    onMouseEnter={() => store.setActiveIndex(globalIdx, visibleIndexed.length)}
                    onClick={() => handleSelectOption(option)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-xs text-left rounded-[var(--uie-radius-sm)] transition-colors disabled:opacity-45 cursor-pointer ${
                      isSelected
                        ? 'bg-[var(--uie-accent-soft)] font-semibold text-[var(--uie-accent-primary)]'
                        : isActive
                          ? 'bg-[var(--uie-bg-hover)] text-[var(--uie-text-primary)]'
                          : 'text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate">
                        <HighlightText
                          text={option.label}
                          query={snap.query}
                          enabled={resolved.select.showSearchHighlight}
                        />
                      </div>
                      {option.sublabel && (
                        <div className="text-[11px] text-[var(--uie-text-muted)] truncate">
                          <HighlightText
                            text={option.sublabel}
                            query={snap.query}
                            enabled={resolved.select.showSearchHighlight}
                          />
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {option.badge && <Badge tone="neutral">{option.badge}</Badge>}
                      {isSelected && <Check className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />}
                    </div>
                  </EngineButton>
                </React.Fragment>
              );
            })}

            {bottomPadPx > 0 && <div style={{ height: `${bottomPadPx}px` }} aria-hidden="true" />}

            {visibleIndexed.length === 0 && !snap.loading && !snap.error && (
              <div className="px-3 py-6 text-center text-xs text-[var(--uie-text-muted)]">
                No matching options found.
              </div>
            )}

            {snap.hasMore && (
              <div ref={sentinelRef} className="py-2 text-center text-xs text-[var(--uie-text-muted)]">
                {snap.loadingMore ? 'Loading more…' : 'Scroll for more'}
              </div>
            )}
          </div>

          {resolved.select.showOptionCountFooter && visibleIndexed.length > 0 && (
            <div className="px-3 py-1.5 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/40 text-[10px] font-medium text-[var(--uie-text-muted)] flex items-center justify-between">
              <span>
                {visibleIndexed.length} option{visibleIndexed.length === 1 ? '' : 's'}
                {snap.query ? ' matched' : ''}
              </span>
              <span>↑↓ navigate · ↵ select</span>
            </div>
          )}

          {creatableEval.visible && (
            <div className="p-2 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]">
              <EngineButton
                type="button"
                disabled={creatableEval.disabled || creating}
                title={creatableEval.disabledReason}
                onClick={handleCreate}
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] hover:bg-[var(--uie-accent-hover)] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {creating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{creatableEval.label}</span>
              </EngineButton>
            </div>
          )}
      </AnchoredPopover>
    </div>
  );
});
AdvancedSelectField.displayName = 'AdvancedSelectField';

/** Clear purpose-named alias for AdvancedSelectField */
export const SearchableSelect = AdvancedSelectField;
export const SearchableSelectField = AdvancedSelectField;
AdvancedSelectField.displayName = 'AdvancedSelectField';

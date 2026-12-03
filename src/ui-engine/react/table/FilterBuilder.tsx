import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Filter, Plus, RotateCcw, Search, Sparkles, Trash2, X } from 'lucide-react';
import type {
  ColumnFilterOption,
  ColumnSchema,
  FilterGroup,
  FilterOperator,
  PredefinedFilterConfig,
} from '../../core/schemas/table.schema';
import type { FieldNode } from '../../core/schemas/form.schema';
import { AnchoredPopover, isInsideFloatingPanel } from '../primitives/AnchoredPopover';
import { Button, EngineButton, IconButton } from '../primitives/Button';
import { EngineInput, EngineNumberInput } from '../primitives/EngineInput';
import { StyledSelect } from '../primitives/StyledSelect';
import { TemporalSegmentInput } from '../fields/temporal/TemporalSegmentInput';
import { useI18n } from '../hooks/useI18n';
import { useOptionalUIControl } from '../providers/UIControlProvider';

const OPERATORS: Array<{ value: FilterOperator; label: string }> = [
  { value: 'contains', label: 'Contains' },
  { value: 'notContains', label: 'Does not contain' },
  { value: 'eq', label: 'Equals' },
  { value: 'neq', label: 'Not equal' },
  { value: 'startsWith', label: 'Starts with' },
  { value: 'endsWith', label: 'Ends with' },
  { value: 'gt', label: 'Greater than (>)' },
  { value: 'gte', label: 'Greater or equal (>=)' },
  { value: 'lt', label: 'Less than (<)' },
  { value: 'lte', label: 'Less or equal (<=)' },
  { value: 'between', label: 'Between (range)' },
  { value: 'in', label: 'In list (comma separated)' },
  { value: 'notIn', label: 'Not in list' },
  { value: 'before', label: 'Before date' },
  { value: 'after', label: 'After date' },
  { value: 'isEmpty', label: 'Is empty' },
  { value: 'isNotEmpty', label: 'Is not empty' },
];

function inferColumnOptions(col: ColumnSchema<any> | undefined, rows: Array<Record<string, unknown>>): ColumnFilterOption[] {
  if (!col) return [];
  if (col.filterOptions?.length) return col.filterOptions;
  if (col.badgeToneMap) {
    return Object.keys(col.badgeToneMap).map((k) => ({ label: k, value: k }));
  }
  const key = col.accessorKey ?? col.id;
  const seen = new Set<string>();
  const out: ColumnFilterOption[] = [];
  for (const r of rows) {
    const raw = r[key];
    if (raw === null || raw === undefined || raw === '') continue;
    const s = String(raw);
    if (!seen.has(s)) {
      seen.add(s);
      out.push({ label: s, value: raw as string | number | boolean });
    }
  }
  return out;
}

function inferPredefinedOptions(
  def: PredefinedFilterConfig,
  rows: Array<Record<string, unknown>>,
  columns: ColumnSchema<any>[]
): ColumnFilterOption[] {
  if (def.options?.length) return def.options;
  const col = columns.find((c) => (c.accessorKey ?? c.id) === def.field || c.id === def.field);
  if (col?.filterOptions?.length) return col.filterOptions;
  if (col?.badgeToneMap && def.autoOptionsFromData !== true) {
    return Object.keys(col.badgeToneMap).map((k) => ({ label: k, value: k }));
  }
  const seen = new Set<string>();
  const out: ColumnFilterOption[] = [];
  for (const r of rows) {
    const raw = r[def.field];
    if (raw === null || raw === undefined || raw === '') continue;
    const s = String(raw);
    if (!seen.has(s)) {
      seen.add(s);
      out.push({ label: s, value: raw as string | number | boolean });
    }
  }
  return out;
}

function summarizeFilterValue(val: unknown): string | null {
  if (val === undefined || val === null || val === '') return null;
  if (Array.isArray(val)) {
    if (val.length === 0) return null;
    return val.length <= 2 ? val.join(', ') : `${val.length} selected`;
  }
  if (typeof val === 'object') {
    const r = val as { min?: string; max?: string; start?: string; end?: string };
    const a = r.min || r.start;
    const b = r.max || r.end;
    if (!a && !b) return null;
    return `${a || '…'} – ${b || '…'}`;
  }
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  return String(val);
}

function hasFilterValue(val: unknown): boolean {
  if (val === undefined || val === null || val === '') return false;
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === 'object') return Object.values(val as Record<string, unknown>).some(Boolean);
  return true;
}

function getScopedRowsForDef(
  def: PredefinedFilterConfig,
  allDefs: PredefinedFilterConfig[],
  rows: Array<Record<string, unknown>>,
  values: Record<string, unknown>
): Array<Record<string, unknown>> {
  const deps = Array.isArray(def.dependsOn)
    ? def.dependsOn
    : def.dependsOn
      ? [def.dependsOn]
      : [];
  if (deps.length === 0) return rows;

  const activeParents = deps
    .map((depId) => ({ def: allDefs.find((d) => d.id === depId), val: values[depId] }))
    .filter((entry): entry is { def: PredefinedFilterConfig; val: unknown } => Boolean(entry.def) && hasFilterValue(entry.val));

  if (activeParents.length === 0) return rows;

  return rows.filter((row) =>
    activeParents.every(({ def: pDef, val }) => {
      const cellStr = String(row[pDef.field] ?? '').toLowerCase();
      if (Array.isArray(val)) {
        return val.map((x) => String(x).toLowerCase()).includes(cellStr);
      }
      return cellStr === String(val).toLowerCase();
    })
  );
}

function pruneHiddenPredefinedValues(
  definitions: PredefinedFilterConfig[],
  values: Record<string, unknown>
): Record<string, unknown> {
  const next = { ...values };
  let changed = true;
  let guard = 0;
  while (changed && guard < definitions.length + 2) {
    changed = false;
    guard += 1;
    for (const def of definitions) {
      if (def.clearOnHide === false) continue;
      if (def.visibleWhen && !def.visibleWhen(next) && next[def.id] !== undefined) {
        delete next[def.id];
        changed = true;
      }
    }
  }
  return next;
}

function buildOptionsWithCounts(
  def: PredefinedFilterConfig,
  allDefs: PredefinedFilterConfig[],
  rows: Array<Record<string, unknown>>,
  columns: ColumnSchema<any>[],
  values: Record<string, unknown>
): { options: ColumnFilterOption[]; counts: Map<string, number> } {
  const scopedRows = getScopedRowsForDef(def, allDefs, rows, values);
  const counts = new Map<string, number>();
  for (const r of scopedRows) {
    const raw = r[def.field];
    if (raw === null || raw === undefined || raw === '') continue;
    const s = String(raw);
    counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  const options = inferPredefinedOptions(def, scopedRows, columns);
  return { options, counts };
}

/**
 * UI-Engine Temporal filter controls replacing raw <input type="date"> across all filter bars & modals.
 */
const NOOP_BLUR = () => {};

export const FilterDateInput: React.FC<{
  label: string;
  value: string;
  onChange: (nextVal: string) => void;
  id?: string;
}> = memo(({ label, value, onChange, id }) => {
  const controls = useOptionalUIControl();
  const inputVariant = controls?.resolved.forms.inputVariant ?? 'outlined';
  const fieldNode = useMemo<FieldNode>(
    () => ({
      kind: 'field',
      id: id ?? `filter_date_${label}`,
      name: label,
      label,
      type: 'date',
      temporalConfig: { showPresets: true },
    }),
    [id, label]
  );

  return (
    <TemporalSegmentInput
      field={fieldNode}
      path={fieldNode.name}
      value={value}
      onChange={(nextVal) => onChange(typeof nextVal === 'string' ? nextVal : '')}
      onBlur={NOOP_BLUR}
      disabled={false}
      readOnly={false}
      hasError={false}
      variantClass={`uie-input-base uie-input-sm uie-input-${inputVariant}`}
      inputId={id ?? `uie_flt_date_${label.replace(/\W+/g, '_')}`}
      compact
    />
  );
});
FilterDateInput.displayName = 'FilterDateInput';

export const FilterDateRangeInput: React.FC<{
  label: string;
  start?: string;
  end?: string;
  onChange: (next: { start?: string; end?: string }) => void;
  id?: string;
}> = memo(({ label, start = '', end = '', onChange, id }) => {
  const controls = useOptionalUIControl();
  const inputVariant = controls?.resolved.forms.inputVariant ?? 'outlined';
  const fieldNode = useMemo<FieldNode>(
    () => ({
      kind: 'field',
      id: id ?? `filter_daterange_${label}`,
      name: label,
      label,
      type: 'date-range',
      temporalConfig: { showPresets: true },
    }),
    [id, label]
  );

  return (
    <TemporalSegmentInput
      field={fieldNode}
      path={fieldNode.name}
      value={{ start, end }}
      onChange={(nextVal) => {
        if (nextVal && typeof nextVal === 'object') {
          const obj = nextVal as { start?: string; end?: string };
          onChange({ start: obj.start ?? '', end: obj.end ?? '' });
        } else {
          onChange({});
        }
      }}
      onBlur={NOOP_BLUR}
      disabled={false}
      readOnly={false}
      hasError={false}
      variantClass={`uie-input-base uie-input-sm uie-input-${inputVariant}`}
      inputId={id ?? `uie_flt_daterange_${label.replace(/\W+/g, '_')}`}
      compact
    />
  );
});
FilterDateRangeInput.displayName = 'FilterDateRangeInput';

/**
 * Click-to-open Anchored Dropdown Filter Modal (portaled via AnchoredPopover so cards/tables never clip it,
 * with viewport-aware placement, live option search, facet counts, and Select All / Clear / Done actions).
 */
const FilterDropdownTrigger: React.FC<{
  def: PredefinedFilterConfig;
  val: unknown;
  opts: ColumnFilterOption[];
  counts: Map<string, number>;
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  onChange: (nextVal: unknown) => void;
}> = memo(({ def, val, opts, counts, isOpen, onToggleOpen, onClose, onChange }) => {
  const { t } = useI18n();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [optionQuery, setOptionQuery] = useState('');
  const summary = summarizeFilterValue(val);
  const isActive = summary !== null;
  const showOptionSearch =
    (def.type === 'chips' || def.type === 'multi-select' || def.type === 'select') && opts.length > 5;

  useEffect(() => {
    if (!isOpen) {
      setOptionQuery('');
      return;
    }
    if (showOptionSearch) {
      const id = requestAnimationFrame(() => searchInputRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [isOpen, showOptionSearch]);

  const visibleOpts = useMemo(() => {
    const q = optionQuery.trim().toLowerCase();
    if (!q) return opts;
    return opts.filter(
      (o) => o.label.toLowerCase().includes(q) || String(o.value).toLowerCase().includes(q)
    );
  }, [opts, optionQuery]);

  const selectedArr = useMemo(
    () => (Array.isArray(val) ? val.map(String) : []),
    [val]
  );

  return (
    <div className="relative">
      <EngineButton
        ref={triggerRef}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={`${def.label} filter`}
        onClick={onToggleOpen}
        className={`h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[var(--uie-radius-sm)] border text-xs transition-colors ${
          isActive
            ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
            : isOpen
              ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] font-medium'
              : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] hover:text-[var(--uie-text-primary)] font-medium'
        }`}
      >
        <span className="text-[10px] uppercase tracking-wider opacity-75">{def.label}:</span>
        <span className="truncate max-w-[140px]">
          {def.type === 'preset' ? (val === true ? 'Enabled' : 'Off') : (summary ?? 'All')}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 opacity-75 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </EngineButton>

      <AnchoredPopover
        open={isOpen}
        anchorRef={triggerRef}
        align="start"
        minWidthPx={def.type === 'date-range' ? 320 : 260}
        maxHeight={400}
        scroll={false}
        role="dialog"
        aria-label={`${def.label} filter options`}
        className={`uie-dropdown-panel ${def.type === 'date-range' ? 'w-84' : 'w-72'} flex flex-col p-3 space-y-2.5`}
      >
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--uie-border-subtle)] text-[11px]">
          <span className="font-bold uppercase tracking-wider text-[var(--uie-text-muted)] truncate">
            {t('filter.by', { label: def.label })}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {isActive && (
              <EngineButton
                onClick={() => onChange(undefined)}
                className="text-[11px] font-semibold text-[var(--uie-danger)] hover:underline"
              >
                {t('table.clear')}
              </EngineButton>
            )}
            <EngineButton
              aria-label={`Close ${def.label} filter`}
              onClick={onClose}
              className="p-0.5 rounded text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]"
            >
              <X className="w-3.5 h-3.5" />
            </EngineButton>
          </div>
        </div>

        {showOptionSearch && (
          <EngineInput
            ref={searchInputRef}
            size="sm"
            type="text"
            aria-label={`Search ${def.label} options`}
            value={optionQuery}
            clearable
            onClear={() => setOptionQuery('')}
            leadingIcon={<Search className="w-3.5 h-3.5" />}
            onChange={(e) => setOptionQuery(e.target.value)}
            placeholder={`Search ${def.label.toLowerCase()}…`}
            className="text-xs"
          />
        )}

        {(def.type === 'chips' || def.type === 'multi-select') && (
          <>
            <div className="uie-scroll-thin min-h-0 max-h-52 flex-1 overflow-y-auto space-y-0.5">
              {visibleOpts.length === 0 ? (
                <div className="py-3 text-center text-[11px] text-[var(--uie-text-muted)]">
                  No matching options
                </div>
              ) : (
                visibleOpts.map((opt) => {
                  const strV = String(opt.value);
                  const checked = selectedArr.includes(strV);
                  const rowCnt = counts.get(strV);
                  return (
                    <EngineButton
                      key={strV}
                      aria-label={opt.label}
                      aria-pressed={checked}
                      onClick={() => {
                        const next = checked
                          ? selectedArr.filter((x) => x !== strV)
                          : [...selectedArr, strV];
                        onChange(next.length > 0 ? next : undefined);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--uie-radius-sm)] text-xs text-left transition-colors ${
                        checked
                          ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                          : 'text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`w-3.5 h-3.5 rounded-[3px] border inline-flex items-center justify-center shrink-0 ${
                            checked
                              ? 'bg-[var(--uie-accent-primary)] border-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                              : 'border-[var(--uie-border-strong)] bg-[var(--uie-bg-surface)]'
                          }`}
                        >
                          {checked && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span className="truncate">{opt.label}</span>
                      </span>
                      {rowCnt !== undefined && (
                        <span
                          aria-hidden="true"
                          className="px-1.5 py-0.2 rounded-full bg-[var(--uie-bg-subtle)] font-mono text-[10px] text-[var(--uie-text-muted)] shrink-0"
                        >
                          {rowCnt}
                        </span>
                      )}
                    </EngineButton>
                  );
                })
              )}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--uie-border-subtle)] text-[11px]">
              <EngineButton
                onClick={() => {
                  const allVals = visibleOpts.map((o) => String(o.value));
                  const allSelected = allVals.length > 0 && allVals.every((v) => selectedArr.includes(v));
                  onChange(allSelected ? undefined : allVals);
                }}
                className="font-medium text-[var(--uie-text-secondary)] hover:text-[var(--uie-accent-primary)]"
              >
                {visibleOpts.length > 0 && visibleOpts.every((o) => selectedArr.includes(String(o.value)))
                  ? 'Deselect All'
                  : 'Select All'}
              </EngineButton>
              <Button size="xs" variant="soft" onClick={onClose}>
                Done
              </Button>
            </div>
          </>
        )}

        {def.type === 'select' && (
          <div className="uie-scroll-thin min-h-0 max-h-56 overflow-y-auto space-y-0.5">
            <EngineButton
              onClick={() => {
                onChange(undefined);
                onClose();
              }}
              className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--uie-radius-sm)] text-xs text-left ${
                !isActive
                  ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                  : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
              }`}
            >
              <span>{def.placeholder ?? `All ${def.label}`}</span>
              {!isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
            </EngineButton>
            {visibleOpts.map((opt) => {
              const strV = String(opt.value);
              const active = String(val ?? '') === strV;
              const rowCnt = counts.get(strV);
              return (
                <EngineButton
                  key={strV}
                  aria-label={opt.label}
                  onClick={() => {
                    onChange(strV);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--uie-radius-sm)] text-xs text-left ${
                    active
                      ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                      : 'text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  <span aria-hidden="true" className="inline-flex items-center gap-1.5 shrink-0">
                    {rowCnt !== undefined && (
                      <span className="px-1.5 rounded-full bg-[var(--uie-bg-subtle)] font-mono text-[10px] text-[var(--uie-text-muted)]">
                        {rowCnt}
                      </span>
                    )}
                    {active && <Check className="w-3.5 h-3.5" />}
                  </span>
                </EngineButton>
              );
            })}
          </div>
        )}

        {def.type === 'boolean' && (
          <div className="grid grid-cols-3 gap-1">
            {[
              { id: 'all', label: 'All', v: undefined },
              { id: 'true', label: 'Yes', v: true },
              { id: 'false', label: 'No', v: false },
            ].map((item) => {
              const cur = val === undefined ? 'all' : String(val);
              return (
                <EngineButton
                  key={item.id}
                  onClick={() => {
                    onChange(item.v);
                    onClose();
                  }}
                  className={`h-7 text-xs font-medium rounded-[var(--uie-radius-sm)] transition-colors ${
                    cur === item.id
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                  }`}
                >
                  {item.label}
                </EngineButton>
              );
            })}
          </div>
        )}

        {(def.type === 'number-range' || def.type === 'date-range') && (() => {
          const r = (val && typeof val === 'object' ? val : {}) as {
            min?: string;
            max?: string;
            start?: string;
            end?: string;
          };
          const isDate = def.type === 'date-range';
          return (
            <div className="space-y-2.5">
              {isDate ? (
                <FilterDateRangeInput
                  label={def.label}
                  start={String(r.start ?? '')}
                  end={String(r.end ?? '')}
                  onChange={(next) =>
                    onChange(!next.start && !next.end ? undefined : { start: next.start ?? '', end: next.end ?? '' })
                  }
                />
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <EngineNumberInput
                    size="sm"
                    align="left"
                    aria-label={`${def.label} from`}
                    value={String(r.min ?? '')}
                    placeholder={t('filter.min')}
                    onValueChange={(nextV) => onChange({ ...r, min: nextV })}
                  />
                  <EngineNumberInput
                    size="sm"
                    align="left"
                    aria-label={`${def.label} to`}
                    value={String(r.max ?? '')}
                    placeholder={t('filter.max')}
                    onValueChange={(nextV) => onChange({ ...r, max: nextV })}
                  />
                </div>
              )}
              <div className="flex justify-end">
                <Button size="xs" onClick={onClose}>
                  {t('filter.applySingle')}
                </Button>
              </div>
            </div>
          );
        })()}

        {def.type === 'date' && (
          <div className="space-y-2.5">
            <FilterDateInput
              label={def.label}
              value={val === undefined || val === null ? '' : String(val)}
              onChange={(nextV) => onChange(nextV || undefined)}
            />
            <div className="flex justify-end">
              <Button size="xs" onClick={onClose}>
                {t('table.done')}
              </Button>
            </div>
          </div>
        )}

        {def.type === 'text' && (
          <div className="space-y-2.5">
            <EngineInput
              size="sm"
              type="text"
              aria-label={`${def.label} value`}
              value={val === undefined || val === null ? '' : String(val)}
              clearable
              onClear={() => onChange(undefined)}
              placeholder={def.placeholder ?? `Filter ${def.label.toLowerCase()}…`}
              onChange={(e) => onChange(e.target.value || undefined)}
              className="text-xs"
            />
            <div className="flex justify-end">
              <Button size="xs" onClick={onClose}>
                {t('table.done')}
              </Button>
            </div>
          </div>
        )}

        {def.type === 'preset' && (
          <div className="space-y-2.5 text-xs">
            <div className="text-[11px] text-[var(--uie-text-secondary)]">
              Applies curated rule constraints for <strong>{def.label}</strong>:
            </div>
            {def.presetConditions && def.presetConditions.length > 0 && (
              <div className="space-y-1">
                {def.presetConditions.map((c) => (
                  <div
                    key={c.id}
                    className="px-2 py-1 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] font-mono text-[11px] text-[var(--uie-text-primary)]"
                  >
                    {c.field} {c.op} {String(c.value ?? '')}
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-[var(--uie-border-subtle)]">
              <Button
                size="xs"
                variant={val === true ? 'outline' : 'solid'}
                intent={val === true ? 'neutral' : 'primary'}
                onClick={() => {
                  onChange(val === true ? undefined : true);
                  onClose();
                }}
              >
                {val === true ? 'Disable Preset' : 'Enable Preset'}
              </Button>
            </div>
          </div>
        )}
      </AnchoredPopover>
    </div>
  );
});

/**
 * Compact Quick Filters Ribbon: renders predefined filter triggers that open viewport-safe AnchoredPopover
 * dropdown modals when clicked (with click-outside, Escape, facet counts, and URL-ready callbacks).
 */
export const PredefinedQuickFiltersBar: React.FC<{
  definitions: PredefinedFilterConfig[];
  values: Record<string, unknown>;
  columns: ColumnSchema<any>[];
  rows?: Array<Record<string, unknown>>;
  onChange: (filterId: string, nextVal: unknown) => void;
  onReset?: () => void;
}> = memo(({ definitions, values, columns, rows = [], onChange, onReset }) => {
  const [openFilterId, setOpenFilterId] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openFilterId) return;
    const onOutside = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) {
        setOpenFilterId(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenFilterId(null);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [openFilterId]);

  const visibleDefinitions = useMemo(
    () => definitions.filter((def) => !def.visibleWhen || def.visibleWhen(values)),
    [definitions, values]
  );

  const optionsByDefId = useMemo(() => {
    const map = new Map<string, { options: ColumnFilterOption[]; counts: Map<string, number> }>();
    for (const def of visibleDefinitions) {
      map.set(def.id, buildOptionsWithCounts(def, definitions, rows, columns, values));
    }
    return map;
  }, [visibleDefinitions, definitions, rows, columns, values]);

  if (definitions.length === 0) return null;

  const hasAnyActive = Object.keys(values).some((k) => hasFilterValue(values[k]));

  return (
    <div
      ref={rootRef}
      aria-label="Quick predefined filters"
      className="flex flex-wrap items-center gap-2"
    >
      {visibleDefinitions.map((def) => {
        const val = values[def.id];
        const meta = optionsByDefId.get(def.id) ?? { options: [], counts: new Map<string, number>() };
        const opts = meta.options;

        if (def.type === 'preset' && def.presentation !== 'dropdown') {
          const active = val === true;
          return (
            <EngineButton
              key={def.id}
              aria-pressed={active}
              onClick={() => onChange(def.id, active ? undefined : true)}
              className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-[var(--uie-radius-pill)] text-xs font-semibold border transition-colors transition-shadow duration-150 ${
                active
                  ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] shadow-sm'
                  : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:border-[var(--uie-accent-primary)] hover:text-[var(--uie-text-primary)]'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              {def.label}
            </EngineButton>
          );
        }

        if (def.presentation === 'inline' && (def.type === 'chips' || def.type === 'multi-select')) {
          const selectedArr = Array.isArray(val) ? val.map(String) : [];
          return (
            <div key={def.id} className="inline-flex flex-wrap items-center gap-1">
              {opts.map((opt) => {
                const strV = String(opt.value);
                const active = selectedArr.includes(strV);
                return (
                  <EngineButton
                    key={strV}
                    aria-pressed={active}
                    onClick={() => {
                      const next = active
                        ? selectedArr.filter((x) => x !== strV)
                        : [...selectedArr, strV];
                      onChange(def.id, next);
                    }}
                    className={`h-8 px-2.5 rounded-[var(--uie-radius-pill)] text-xs font-medium border transition-colors ${
                      active
                        ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                        : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                    }`}
                  >
                    {opt.label}
                  </EngineButton>
                );
              })}
            </div>
          );
        }

        return (
          <FilterDropdownTrigger
            key={def.id}
            def={def}
            val={val}
            opts={opts}
            counts={meta.counts}
            isOpen={openFilterId === def.id}
            onToggleOpen={() => setOpenFilterId((cur) => (cur === def.id ? null : def.id))}
            onClose={() => setOpenFilterId(null)}
            onChange={(nextVal) => onChange(def.id, nextVal)}
          />
        );
      })}

      {hasAnyActive && onReset && (
        <EngineButton
          onClick={onReset}
          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-[var(--uie-accent-primary)] hover:underline"
        >
          <RotateCcw className="w-3 h-3" />
          Reset filters
        </EngineButton>
      )}
    </div>
  );
});

export const FilterBuilder: React.FC<{
  columns: ColumnSchema<any>[];
  filters: FilterGroup;
  rows?: Array<Record<string, unknown>>;
  onChange: (next: FilterGroup) => void;
  onClose?: () => void;
}> = ({ columns, filters, rows = [], onChange, onClose }) => {
  const filterableCols = columns.filter((c) => c.filterable !== false);

  const addRule = () => {
    const firstCol = filterableCols[0] ?? columns[0];
    const firstField = firstCol ? firstCol.accessorKey ?? firstCol.id : '';
    onChange({
      ...filters,
      conditions: [
        ...filters.conditions,
        { id: `flt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, field: firstField, op: 'contains', value: '' },
      ],
    });
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-semibold text-[var(--uie-text-primary)]">
          <Filter className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />
          <span>Advanced Filter Builder</span>
          {filters.conditions.length > 1 && (
            <StyledSelect
              ariaLabel="Filter combinator"
              size="xs"
              value={filters.combinator}
              onChange={(nextV) => onChange({ ...filters, combinator: nextV as 'and' | 'or' })}
              className="w-36"
              options={[
                { value: 'and', label: 'Match ALL (AND)' },
                { value: 'or', label: 'Match ANY (OR)' },
              ]}
            />
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {filters.conditions.length > 0 && (
            <Button
              size="xs"
              variant="ghost"
              intent="neutral"
              onClick={() => onChange({ combinator: filters.combinator, conditions: [] })}
            >
              Clear rules
            </Button>
          )}
          <Button size="xs" variant="soft" leftIcon={<Plus className="w-3 h-3" />} onClick={addRule}>
            Add Filter
          </Button>
          {onClose && (
            <IconButton
              ariaLabel="Close filter builder"
              size="xs"
              variant="ghost"
              intent="neutral"
              icon={<X className="w-3.5 h-3.5" />}
              onClick={onClose}
            />
          )}
        </div>
      </div>

      {filters.conditions.length === 0 && (
        <div className="text-xs text-[var(--uie-text-muted)] py-1">
          No custom rules active. Click <strong>Add Filter</strong> to build complex AND/OR expressions.
        </div>
      )}

      {filters.conditions.map((cond) => {
        const col = columns.find((c) => (c.accessorKey ?? c.id) === cond.field || c.id === cond.field);
        const colOpts = inferColumnOptions(col, rows);
        const isNumeric = col?.filterType === 'number' || col?.format === 'currency' || col?.format === 'percentage';
        const isDateCol = col?.filterType === 'date' || col?.format === 'date' || col?.format === 'datetime' || cond.op === 'before' || cond.op === 'after';

        return (
          <div key={cond.id} className="flex flex-wrap items-center gap-2 text-xs">
            <StyledSelect
              ariaLabel="Filter column"
              searchable
              size="sm"
              value={cond.field}
              onChange={(nextField) =>
                onChange({
                  ...filters,
                  conditions: filters.conditions.map((c) =>
                    c.id === cond.id ? { ...c, field: nextField } : c
                  ),
                })
              }
              className="w-44"
              options={filterableCols.map((c) => ({
                value: c.accessorKey ?? c.id,
                label: c.header,
              }))}
            />

            <StyledSelect
              ariaLabel="Filter operator"
              searchable
              size="sm"
              value={cond.op}
              onChange={(nextOp) =>
                onChange({
                  ...filters,
                  conditions: filters.conditions.map((c) =>
                    c.id === cond.id ? { ...c, op: nextOp as FilterOperator } : c
                  ),
                })
              }
              className="w-48"
              options={OPERATORS}
            />

            {cond.op === 'between' ? (
              isDateCol ? (
                <div className="flex-1 min-w-[240px]">
                  <FilterDateRangeInput
                    label={col?.header ?? cond.field}
                    start={String(cond.value ?? '')}
                    end={String(cond.valueTo ?? '')}
                    onChange={(next) =>
                      onChange({
                        ...filters,
                        conditions: filters.conditions.map((c) =>
                          c.id === cond.id ? { ...c, value: next.start ?? '', valueTo: next.end ?? '' } : c
                        ),
                      })
                    }
                  />
                </div>
              ) : isNumeric ? (
                <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                  <EngineNumberInput
                    size="sm"
                    align="left"
                    value={String(cond.value ?? '')}
                    onValueChange={(nextV) =>
                      onChange({
                        ...filters,
                        conditions: filters.conditions.map((c) =>
                          c.id === cond.id ? { ...c, value: nextV } : c
                        ),
                      })
                    }
                    placeholder="From…"
                    wrapperClassName="flex-1"
                  />
                  <span className="text-[var(--uie-text-muted)]">to</span>
                  <EngineNumberInput
                    size="sm"
                    align="left"
                    value={String(cond.valueTo ?? '')}
                    onValueChange={(nextV) =>
                      onChange({
                        ...filters,
                        conditions: filters.conditions.map((c) =>
                          c.id === cond.id ? { ...c, valueTo: nextV } : c
                        ),
                      })
                    }
                    placeholder="To…"
                    wrapperClassName="flex-1"
                  />
                </div>
              ) : (
                <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                  <EngineInput
                    size="sm"
                    type="text"
                    value={String(cond.value ?? '')}
                    onChange={(e) =>
                      onChange({
                        ...filters,
                        conditions: filters.conditions.map((c) =>
                          c.id === cond.id ? { ...c, value: e.target.value } : c
                        ),
                      })
                    }
                    placeholder="From…"
                    className="flex-1 text-xs font-mono"
                  />
                  <span className="text-[var(--uie-text-muted)]">to</span>
                  <EngineInput
                    size="sm"
                    type="text"
                    value={String(cond.valueTo ?? '')}
                    onChange={(e) =>
                      onChange({
                        ...filters,
                        conditions: filters.conditions.map((c) =>
                          c.id === cond.id ? { ...c, valueTo: e.target.value } : c
                        ),
                      })
                    }
                    placeholder="To…"
                    className="flex-1 text-xs font-mono"
                  />
                </div>
              )
            ) : cond.op !== 'isEmpty' && cond.op !== 'isNotEmpty' ? (
              (cond.op === 'eq' || cond.op === 'neq') && colOpts.length > 0 ? (
                <StyledSelect
                  ariaLabel="Filter value"
                  searchable
                  size="sm"
                  value={String(cond.value ?? '')}
                  placeholder="Choose value…"
                  onChange={(nextV) =>
                    onChange({
                      ...filters,
                      conditions: filters.conditions.map((c) =>
                        c.id === cond.id ? { ...c, value: nextV } : c
                      ),
                    })
                  }
                  className="flex-1 min-w-[160px]"
                  options={[
                    { value: '', label: 'Choose value…' },
                    ...colOpts.map((o) => ({ value: String(o.value), label: o.label })),
                  ]}
                />
              ) : isDateCol ? (
                <div className="flex-1 min-w-[175px]">
                  <FilterDateInput
                    label={col?.header ?? cond.field}
                    value={String(cond.value ?? '')}
                    onChange={(nextV) =>
                      onChange({
                        ...filters,
                        conditions: filters.conditions.map((c) =>
                          c.id === cond.id ? { ...c, value: nextV } : c
                        ),
                      })
                    }
                  />
                </div>
              ) : isNumeric && cond.op !== 'in' && cond.op !== 'notIn' ? (
                <EngineNumberInput
                  size="sm"
                  align="left"
                  value={String(cond.value ?? '')}
                  onValueChange={(nextV) =>
                    onChange({
                      ...filters,
                      conditions: filters.conditions.map((c) =>
                        c.id === cond.id ? { ...c, value: nextV } : c
                      ),
                    })
                  }
                  placeholder="Value…"
                  wrapperClassName="flex-1 min-w-[140px]"
                />
              ) : (
                <EngineInput
                  size="sm"
                  type="text"
                  value={Array.isArray(cond.value) ? cond.value.join(', ') : String(cond.value ?? '')}
                  clearable
                  onClear={() =>
                    onChange({
                      ...filters,
                      conditions: filters.conditions.map((c) =>
                        c.id === cond.id ? { ...c, value: '' } : c
                      ),
                    })
                  }
                  onChange={(e) =>
                    onChange({
                      ...filters,
                      conditions: filters.conditions.map((c) =>
                        c.id === cond.id ? { ...c, value: e.target.value } : c
                      ),
                    })
                  }
                  placeholder={cond.op === 'in' || cond.op === 'notIn' ? 'val1, val2, val3…' : 'Value…'}
                  wrapperClassName="flex-1 min-w-[140px]"
                />
              )
            ) : null}

            <IconButton
              ariaLabel="Remove filter"
              size="xs"
              variant="ghost"
              intent="danger"
              icon={<Trash2 className="w-3.5 h-3.5" />}
              onClick={() =>
                onChange({ ...filters, conditions: filters.conditions.filter((c) => c.id !== cond.id) })
              }
            />
          </div>
        );
      })}
    </div>
  );
};

/**
 * Unified "Filter ▾" Dropdown Modal: presents all static/predefined filters vertically inside a single
 * portaled AnchoredPopover modal with searchable StyledSelect controls ("Search or select..."),
 * range inputs, Reset, and Apply Filters CTA (staged commit).
 */
export const UnifiedFilterModalTrigger: React.FC<{
  label?: string;
  definitions: PredefinedFilterConfig[];
  values: Record<string, unknown>;
  columns: ColumnSchema<any>[];
  rows?: Array<Record<string, unknown>>;
  onApply: (nextValues: Record<string, unknown>) => void;
  onReset?: () => void;
}> = memo(({ label, definitions, values, columns, rows = [], onApply, onReset }) => {
  const { t } = useI18n();
  const displayLabel = label ?? t('table.filter');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, unknown>>(values);
  const anchorRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (open) setDraft(values);
  }, [open, values]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!anchorRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const visibleDefinitions = useMemo(
    () => definitions.filter((def) => !def.visibleWhen || def.visibleWhen(draft)),
    [definitions, draft]
  );

  const optionsMap = useMemo(() => {
    const map = new Map<string, ColumnFilterOption[]>();
    for (const def of visibleDefinitions) {
      const scopedRows = getScopedRowsForDef(def, definitions, rows, draft);
      map.set(def.id, inferPredefinedOptions(def, scopedRows, columns));
    }
    return map;
  }, [visibleDefinitions, definitions, rows, columns, draft]);

  const previewMatchCount = useMemo(() => {
    const activeEntries = visibleDefinitions.filter((def) => hasFilterValue(draft[def.id]));
    if (activeEntries.length === 0) return rows.length;
    return rows.filter((row) =>
      activeEntries.every((def) => {
        const val = draft[def.id];
        const cell = row[def.field];
        if (Array.isArray(val)) return val.map(String).includes(String(cell ?? ''));
        if (def.type === 'number-range' || def.type === 'date-range') {
          const r = val as { min?: string; max?: string; start?: string; end?: string };
          const lo = def.type === 'number-range' ? r.min : r.start;
          const hi = def.type === 'number-range' ? r.max : r.end;
          if (def.type === 'number-range') {
            const n = Number(cell);
            if (lo && n < Number(lo)) return false;
            if (hi && n > Number(hi)) return false;
            return true;
          }
          const s = String(cell ?? '');
          if (lo && s < lo) return false;
          if (hi && s > hi) return false;
          return true;
        }
        return String(cell ?? '').toLowerCase() === String(val).toLowerCase();
      })
    ).length;
  }, [visibleDefinitions, draft, rows]);

  if (definitions.length === 0) return null;

  const updateDraftValue = (defId: string, nextVal: unknown) => {
    setDraft((prev) => {
      const nextRaw = { ...prev, [defId]: nextVal };
      if (!hasFilterValue(nextVal)) delete nextRaw[defId];
      // Clear stale values for any child filters that depend on this field
      for (const child of definitions) {
        const deps = Array.isArray(child.dependsOn)
          ? child.dependsOn
          : child.dependsOn
            ? [child.dependsOn]
            : [];
        if (deps.includes(defId) && child.id !== defId) {
          delete nextRaw[child.id];
        }
      }
      return pruneHiddenPredefinedValues(definitions, nextRaw);
    });
  };

  const draftCount = visibleDefinitions.filter((def) => hasFilterValue(draft[def.id])).length;
  const activeCount = definitions.filter((def) => hasFilterValue(values[def.id])).length;
  const isWideGrid = visibleDefinitions.length >= 4 || definitions.length >= 4;

  return (
    <div className="uie-control-trigger relative inline-flex">
      <EngineButton
        ref={anchorRef}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${displayLabel} modal`}
        onClick={() => setOpen((o) => !o)}
        className={`h-8 px-3 inline-flex items-center gap-1.5 rounded-[var(--uie-radius-sm)] border text-xs font-medium transition-colors ${
          activeCount > 0 || open
            ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
            : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
        }`}
      >
        <Filter className="w-3.5 h-3.5 shrink-0" />
        <span>{displayLabel}</span>
        {activeCount > 0 && (
          <span className="px-1.5 py-0.2 rounded-full bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-mono text-[10px] leading-tight">
            {activeCount}
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 opacity-75 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </EngineButton>

      <AnchoredPopover
        open={open}
        anchorRef={anchorRef}
        align="end"
        minWidthPx={isWideGrid ? 540 : 340}
        maxHeight={620}
        gap={6}
        scroll={false}
        role="dialog"
        aria-label={`${displayLabel} options modal`}
        className={`uie-dropdown-panel ${isWideGrid ? 'w-[min(580px,94vw)]' : 'w-[min(360px,94vw)]'} flex flex-col p-0 overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] shrink-0">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[var(--uie-text-primary)] min-w-0">
            <Search className="w-3.5 h-3.5 text-[var(--uie-accent-primary)] shrink-0" />
            <span>{t('filter.criteriaTitle', { label: displayLabel })}</span>
            {draftCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-mono text-[10px] tabular-nums">
                {t('filter.selected', { count: draftCount })}
              </span>
            )}
          </div>
          <EngineButton
            aria-label={`Close ${displayLabel} modal`}
            onClick={() => setOpen(false)}
            className="p-1 rounded-[var(--uie-radius-sm)] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] transition-colors"
          >
            <X className="w-4 h-4" />
          </EngineButton>
        </div>

        <div
          className={`uie-scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-4 ${
            isWideGrid ? 'grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 items-start' : 'space-y-3.5'
          }`}
        >
          {visibleDefinitions.map((def) => {
            const val = draft[def.id];
            const opts = optionsMap.get(def.id) ?? [];
            const isConditional = Boolean(def.visibleWhen || def.dependsOn);
            const spanClass = isWideGrid && def.colSpan === 2 ? 'sm:col-span-2' : '';

            const labelHeader = (
              <div className="flex items-center justify-between gap-2 min-w-0">
                <label className="text-[11px] font-semibold text-[var(--uie-text-secondary)] truncate">
                  {def.label}
                </label>
                {isConditional && (
                  <span className="px-1.5 py-0.2 rounded bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-mono text-[9.5px] shrink-0">
                    {t('filter.conditional')}
                  </span>
                )}
              </div>
            );

            if (def.type === 'number-range' || def.type === 'date-range') {
              const r = (val && typeof val === 'object' ? val : {}) as {
                min?: string;
                max?: string;
                start?: string;
                end?: string;
              };
              const isDate = def.type === 'date-range';
              const rangeSpan = isWideGrid && def.colSpan !== 1 ? 'sm:col-span-2' : spanClass;
              return (
                <div key={def.id} className={`space-y-1.5 min-w-0 w-full ${rangeSpan}`}>
                  {labelHeader}
                  {isDate ? (
                    <FilterDateRangeInput
                      label={def.label}
                      start={String(r.start ?? '')}
                      end={String(r.end ?? '')}
                      onChange={(next) =>
                        updateDraftValue(
                          def.id,
                          !next.start && !next.end ? undefined : { start: next.start ?? '', end: next.end ?? '' }
                        )
                      }
                    />
                  ) : (
                    <div className="grid grid-cols-2 gap-2">
                      <EngineNumberInput
                        size="sm"
                        align="left"
                        aria-label={`${def.label} from`}
                        value={String(r.min ?? '')}
                        placeholder={t('filter.min')}
                        onValueChange={(nextV) => updateDraftValue(def.id, { ...r, min: nextV })}
                      />
                      <EngineNumberInput
                        size="sm"
                        align="left"
                        aria-label={`${def.label} to`}
                        value={String(r.max ?? '')}
                        placeholder={t('filter.max')}
                        onValueChange={(nextV) => updateDraftValue(def.id, { ...r, max: nextV })}
                      />
                    </div>
                  )}
                </div>
              );
            }

            if (def.type === 'date') {
              return (
                <div key={def.id} className={`space-y-1.5 min-w-0 w-full ${spanClass}`}>
                  {labelHeader}
                  <FilterDateInput
                    label={def.label}
                    value={val === undefined || val === null ? '' : String(val)}
                    onChange={(nextV) => updateDraftValue(def.id, nextV || undefined)}
                  />
                </div>
              );
            }

            if (def.type === 'text') {
              return (
                <div key={def.id} className={`space-y-1.5 min-w-0 w-full ${spanClass}`}>
                  {labelHeader}
                  <EngineInput
                    size="sm"
                    type="text"
                    aria-label={def.label}
                    value={val === undefined || val === null ? '' : String(val)}
                    clearable
                    onClear={() => updateDraftValue(def.id, undefined)}
                    placeholder={def.placeholder ?? t('filter.searchOrSelect')}
                    onChange={(e) => updateDraftValue(def.id, e.target.value || undefined)}
                    className="text-xs w-full min-w-0"
                  />
                </div>
              );
            }

            const strVal = Array.isArray(val)
              ? String(val[0] ?? '')
              : val === undefined || val === null
                ? ''
                : String(val);

            return (
              <div key={def.id} className={`space-y-1.5 min-w-0 w-full ${spanClass}`}>
                {labelHeader}
                <StyledSelect
                  ariaLabel={def.label}
                  searchable
                  size="sm"
                  value={strVal}
                  placeholder={def.placeholder ?? t('filter.searchOrSelect')}
                  className="w-full min-w-0"
                  onChange={(nextV) => {
                    updateDraftValue(
                      def.id,
                      !nextV
                        ? undefined
                        : def.type === 'chips' || def.type === 'multi-select'
                          ? [nextV]
                          : nextV
                    );
                  }}
                  options={[
                    { value: '', label: def.placeholder ?? t('filter.searchOrSelect') },
                    ...opts.map((o) => ({ value: String(o.value), label: o.label })),
                  ]}
                />
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/35 shrink-0">
          <span className="text-[11px] font-mono tabular-nums text-[var(--uie-text-muted)]">
            {rows.length > 0 ? t('filter.matches', { matched: previewMatchCount, total: rows.length }) : t('filter.selected', { count: draftCount })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="xs"
              variant="outline"
              intent="neutral"
              onClick={() => {
                setDraft({});
                onApply({});
                onReset?.();
                setOpen(false);
              }}
            >
              {t('filter.reset')}
            </Button>
            <Button
              size="xs"
              variant="solid"
              intent="primary"
              onClick={() => {
                onApply(pruneHiddenPredefinedValues(definitions, draft));
                setOpen(false);
              }}
            >
              {t('filter.apply')}
            </Button>
          </div>
        </div>
      </AnchoredPopover>
    </div>
  );
});

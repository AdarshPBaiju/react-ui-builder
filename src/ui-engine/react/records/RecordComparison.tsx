import { EngineCheckboxControl, EngineRadioControl } from '../primitives/EngineInput';
import { useMemo, useState } from 'react';
import { ArrowLeftRight, Check } from 'lucide-react';
import { Button } from '../primitives/Button';

export interface CompareField<T extends Record<string, unknown>> {
  id: string;
  label: string;
  getValue?: (record: T) => unknown;
  formatValue?: (value: unknown, record: T) => string;
  canMerge?: boolean;
}
export interface RecordComparisonProps<T extends Record<string, unknown>> {
  left: T;
  right: T;
  leftLabel?: string;
  rightLabel?: string;
  fields: CompareField<T>[];
  onMerge?: (record: Partial<T>, sources: { left: T; right: T }) => void;
  title?: string;
  onlyDifferences?: boolean;
  className?: string;
}

const defaultRead = (record: Record<string, unknown>, path: string): unknown => path.split('.').reduce<unknown>((value, segment) => value && typeof value === 'object' ? (value as Record<string, unknown>)[segment] : undefined, record);
const renderValue = (value: unknown) => value == null || value === '' ? '—' : typeof value === 'object' ? JSON.stringify(value) : String(value);

/** Compare two records and optionally compose a merged result for the host to persist. */
export function RecordComparison<T extends Record<string, unknown>>({ left, right, leftLabel = 'Record A', rightLabel = 'Record B', fields, onMerge, title = 'Compare records', onlyDifferences = false, className = '' }: RecordComparisonProps<T>) {
  const [choices, setChoices] = useState<Record<string, 'left' | 'right'>>({});
  const [differencesOnly, setDifferencesOnly] = useState(onlyDifferences);
  const rows = useMemo(() => fields.map((field) => {
    const leftValue = field.getValue ? field.getValue(left) : defaultRead(left, field.id);
    const rightValue = field.getValue ? field.getValue(right) : defaultRead(right, field.id);
    return { field, leftValue, rightValue, leftText: field.formatValue?.(leftValue, left) ?? renderValue(leftValue), rightText: field.formatValue?.(rightValue, right) ?? renderValue(rightValue), changed: JSON.stringify(leftValue) !== JSON.stringify(rightValue) };
  }), [fields, left, right]);
  const shown = differencesOnly ? rows.filter((row) => row.changed) : rows;
  const applyMerge = () => {
    if (!onMerge) return;
    const result: Partial<T> = {};
    for (const row of rows) {
      const side = choices[row.field.id] ?? (row.changed ? undefined : 'left');
      if (!side || row.field.canMerge === false) continue;
      (result as Record<string, unknown>)[row.field.id] = side === 'left' ? row.leftValue : row.rightValue;
    }
    onMerge(result, { left, right });
  };
  return <section data-uie-universal-actions className={`min-w-0 space-y-4 ${className}`} aria-labelledby="record-comparison-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="record-comparison-title" className="text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Review differences and choose values for a combined record.</p></div><label className="inline-flex min-h-10 items-center gap-2 px-2 text-sm text-[var(--uie-text-secondary)]"><EngineCheckboxControl type="checkbox" checked={differencesOnly} onChange={(event) => setDifferencesOnly(event.target.checked)} className="h-4 w-4 accent-[var(--uie-accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" />Differences only</label></header>
    <div className="overflow-x-auto rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]"><table className="w-full min-w-[640px] table-fixed border-collapse text-left text-sm"><thead><tr className="bg-[var(--uie-bg-canvas)]"><th className="w-1/4 px-4 py-3 font-medium text-[var(--uie-text-secondary)]">Field</th><th className="w-[37.5%] px-4 py-3 font-medium text-[var(--uie-text-primary)]">{leftLabel}</th><th className="w-[37.5%] px-4 py-3 font-medium text-[var(--uie-text-primary)]">{rightLabel}</th></tr></thead><tbody className="divide-y divide-[var(--uie-border-subtle)]">{shown.map(({ field, leftValue, rightValue, leftText, rightText, changed }) => <tr key={field.id} className={changed ? 'bg-[var(--uie-warning-soft)]/20' : ''}><th scope="row" className="px-4 py-3 align-top font-medium text-[var(--uie-text-secondary)] break-words">{field.label}{changed ? <span className="ml-2 rounded bg-[var(--uie-warning-soft)] px-1.5 py-0.5 text-[10px] text-[var(--uie-warning)]">Changed</span> : <span className="ml-2 text-[10px] text-[var(--uie-text-muted)]">Same</span>}</th><td className="px-4 py-3 align-top"><label className="flex min-w-0 items-start gap-2"><EngineRadioControl type="radio" name={`merge-${field.id}`} aria-label={`Use ${field.label} from ${leftLabel}`} disabled={!changed || field.canMerge === false} checked={changed && choices[field.id] === 'left'} onChange={() => setChoices((current) => ({ ...current, [field.id]: 'left' }))} className="mt-1 h-4 w-4 shrink-0 accent-[var(--uie-accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" /><span className="min-w-0 break-words text-[var(--uie-text-primary)]">{leftText}</span></label><span className="sr-only">{renderValue(leftValue)}</span></td><td className="px-4 py-3 align-top"><label className="flex min-w-0 items-start gap-2"><EngineRadioControl type="radio" name={`merge-${field.id}`} aria-label={`Use ${field.label} from ${rightLabel}`} disabled={!changed || field.canMerge === false} checked={changed && choices[field.id] === 'right'} onChange={() => setChoices((current) => ({ ...current, [field.id]: 'right' }))} className="mt-1 h-4 w-4 shrink-0 accent-[var(--uie-accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" /><span className="min-w-0 break-words text-[var(--uie-text-primary)]">{rightText}</span></label><span className="sr-only">{renderValue(rightValue)}</span></td></tr>)}</tbody></table>{shown.length === 0 && <p className="p-6 text-center text-sm text-[var(--uie-text-secondary)]">These records have no differences in the selected fields.</p>}</div>
    {onMerge && <div className="flex flex-wrap items-center justify-between gap-3"><p className="inline-flex items-center gap-2 text-xs text-[var(--uie-text-secondary)]"><ArrowLeftRight className="h-4 w-4" />Unchanged fields keep their shared value. Select a source for each changed field.</p><Button onClick={applyMerge} leftIcon={<Check className="h-4 w-4" />}>Preview merge</Button></div>}
  </section>;
}

import { EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { useMemo, useState } from 'react';
import { AlertTriangle, Check, Copy, Search } from 'lucide-react';

export interface DataQualityCheck<T extends Record<string, unknown>> {
  id: string;
  label: string;
  inspect: (record: T) => string | null;
  severity?: 'warning' | 'error';
}
export type DataQualityIssue<T extends Record<string, unknown>> = {
  id: string;
  record: T;
  recordId: string;
  checkId: string;
  checkLabel: string;
  message: string;
  severity: 'warning' | 'error';
};
export interface DataQualityReviewProps<T extends Record<string, unknown>> {
  records: T[];
  fields: Array<{ id: string; label: string }>;
  requiredFields?: string[];
  uniqueBy?: string[];
  checks?: DataQualityCheck<T>[];
  getRecordId?: (record: T, index: number) => string;
  onOpenRecord?: (record: T) => void;
  onResolve?: (issue: DataQualityIssue<T>) => void;
  title?: string;
  className?: string;
}

const valueAt = (record: Record<string, unknown>, key: string): unknown => key.split('.').reduce<unknown>((value, part) => value && typeof value === 'object' ? (value as Record<string, unknown>)[part] : undefined, record);

/** Find incomplete or duplicate records using host-configured fields and checks. */
export function DataQualityReview<T extends Record<string, unknown>>({ records, fields, requiredFields = [], uniqueBy = [], checks = [], getRecordId = (_record, index) => String(index), onOpenRecord, onResolve, title = 'Data quality review', className = '' }: DataQualityReviewProps<T>) {
  const [query, setQuery] = useState('');
  const [resolved, setResolved] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const issues = useMemo(() => {
    const found: DataQualityIssue<T>[] = [];
    const seen = new Map<string, number>();
    records.forEach((record, index) => {
      const recordId = getRecordId(record, index);
      for (const fieldId of requiredFields) {
        if (valueAt(record, fieldId) == null || valueAt(record, fieldId) === '') {
          const label = fields.find((field) => field.id === fieldId)?.label ?? fieldId;
          found.push({ id: `${recordId}:required:${fieldId}`, record, recordId, checkId: `required:${fieldId}`, checkLabel: label, message: `${label} is missing.`, severity: 'error' });
        }
      }
      if (uniqueBy.length) {
        const uniqueValues = uniqueBy.map((fieldId) => String(valueAt(record, fieldId) ?? '').trim().toLocaleLowerCase());
        const signature = uniqueValues.join('\u001f');
        if (uniqueValues.every(Boolean)) {
          const firstIndex = seen.get(signature);
          if (firstIndex != null) found.push({ id: `${recordId}:duplicate:${signature}`, record, recordId, checkId: 'duplicate', checkLabel: 'Possible duplicate', message: `Matches ${getRecordId(records[firstIndex], firstIndex)} on selected fields.`, severity: 'warning' });
          else seen.set(signature, index);
        }
      }
      for (const check of checks) {
        const result = check.inspect(record);
        if (result) found.push({ id: `${recordId}:${check.id}`, record, recordId, checkId: check.id, checkLabel: check.label, message: result, severity: check.severity ?? 'warning' });
      }
    });
    return found;
  }, [records, fields, requiredFields, uniqueBy, checks, getRecordId]);
  const visible = issues.filter((issue) => !resolved.includes(issue.id) && `${issue.recordId} ${issue.checkLabel} ${issue.message} ${JSON.stringify(issue.record)}`.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  const resolve = (issue: DataQualityIssue<T>) => { setResolved((current) => [...current, issue.id]); setMessage(`${issue.checkLabel} for ${issue.recordId} was marked resolved.`); onResolve?.(issue); };
  return <section data-uie-universal-actions className={`min-w-0 space-y-4 ${className}`} aria-labelledby="data-quality-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="data-quality-title" className="text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Review records that need attention, based on rules configured by the host.</p></div><div className="flex gap-4 text-sm"><span><strong className="tabular-nums text-[var(--uie-danger)]">{issues.filter((issue) => issue.severity === 'error' && !resolved.includes(issue.id)).length}</strong><span className="ml-1 text-[var(--uie-text-secondary)]">errors</span></span><span><strong className="tabular-nums text-[var(--uie-warning)]">{issues.filter((issue) => issue.severity === 'warning' && !resolved.includes(issue.id)).length}</strong><span className="ml-1 text-[var(--uie-text-secondary)]">warnings</span></span></div></header>
    <label className="relative block"><span className="sr-only">Search quality issues</span><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--uie-text-muted)]" /><EngineInput className="min-h-10 w-full rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] pl-9 pr-3 text-sm text-[var(--uie-text-primary)] outline-none placeholder:text-[var(--uie-text-muted)] focus-visible:ring-2 focus-visible:ring-[var(--uie-accent-soft)]" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search issues or records" /></label>
    {message && <p role="status" className="text-sm text-[var(--uie-text-secondary)]">{message}</p>}
    {visible.length === 0 ? <div className="rounded-[var(--uie-radius-md)] border border-dashed border-[var(--uie-border-default)] p-8 text-center"><Check className="mx-auto h-5 w-5 text-[var(--uie-success)]" /><p className="mt-2 font-medium text-[var(--uie-text-primary)]">No unresolved data issues</p><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">New issues appear when records fail the configured checks.</p></div> : <ul className="divide-y divide-[var(--uie-border-subtle)] rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">{visible.map((issue) => <li key={issue.id} className="flex flex-wrap items-center gap-3 p-4"><span className={`grid h-9 w-9 place-items-center rounded-full ${issue.severity === 'error' ? 'bg-[var(--uie-danger-soft)] text-[var(--uie-danger)]' : 'bg-[var(--uie-warning-soft)] text-[var(--uie-warning)]'}`}><AlertTriangle className="h-4 w-4" /></span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="text-sm font-medium text-[var(--uie-text-primary)]">{issue.checkLabel}</span><span className="font-mono text-xs text-[var(--uie-text-muted)]">{issue.recordId}</span></div><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">{issue.message}</p></div><EngineButton type="button" onClick={() => onOpenRecord?.(issue.record)} className="inline-flex min-h-10 items-center gap-2 rounded px-3 text-sm text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] [&:active]:translate-y-px [&:disabled]:cursor-not-allowed [&:disabled]:opacity-50"><Copy className="h-4 w-4" />Open record</EngineButton><EngineButton type="button" onClick={() => resolve(issue)} className="min-h-10 rounded border border-[var(--uie-border-default)] px-3 text-sm text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] [&:active]:translate-y-px [&:disabled]:cursor-not-allowed [&:disabled]:opacity-50">Mark reviewed</EngineButton></li>)}</ul>}
  </section>;
}

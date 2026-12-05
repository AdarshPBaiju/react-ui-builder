import { EngineInput, EngineCheckboxControl } from '../primitives/EngineInput';
import { EngineSelect } from '../primitives/EngineSelect';
import { useMemo, useState } from 'react';
import { Download, FileJson, FileSpreadsheet } from 'lucide-react';
import { EngineButton } from '../primitives/Button';

export interface ExportField<TRecord> { id: string; label: string; getValue?: (record: TRecord) => unknown }
export interface ExportJob { id: string; fileName: string; format: 'csv' | 'json'; rowCount: number; createdAt: string; content: string }
export interface ExportCenterProps<TRecord extends Record<string, unknown>> {
  records: TRecord[];
  fields: ExportField<TRecord>[];
  selectedIds?: string[];
  getRecordId?: (record: TRecord, index: number) => string;
  onExport?: (job: ExportJob, records: TRecord[]) => void | Promise<void>;
  title?: string;
  className?: string;
}

const safeName = (value: string) => value.trim().replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').toLocaleLowerCase() || 'records';
const csvCell = (value: unknown) => {
  const text = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** Configure a local data export, download it, and retain a small job history. */
export function ExportCenter<TRecord extends Record<string, unknown>>({ records, fields, selectedIds = [], getRecordId = (_record, index) => String(index), onExport, title = 'Export center', className = '' }: ExportCenterProps<TRecord>) {
  const [name, setName] = useState('workspace-records');
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [scope, setScope] = useState<'all' | 'selected'>('all');
  const [selectedFields, setSelectedFields] = useState<string[]>(() => fields.map((field) => field.id));
  const [jobs, setJobs] = useState<ExportJob[]>([]);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const exportFields = useMemo(() => fields.filter((field) => selectedFields.includes(field.id)), [fields, selectedFields]);
  const targetRecords = useMemo(() => scope === 'selected' ? records.filter((record, index) => selectedIds.includes(getRecordId(record, index))) : records, [scope, records, selectedIds, getRecordId]);
  const dataFor = (record: TRecord) => Object.fromEntries(exportFields.map((field) => [field.label, field.getValue ? field.getValue(record) : field.id.split('.').reduce<unknown>((value, key) => value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined, record)]));
  const downloadJob = (job: ExportJob) => {
    const blob = new Blob([job.content], { type: job.format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a'); anchor.href = url; anchor.download = job.fileName; anchor.click(); URL.revokeObjectURL(url);
  };
  const createExport = async () => {
    if (!exportFields.length) { setError('Choose at least one field to include.'); return; }
    if (!targetRecords.length) { setError(scope === 'selected' ? 'Select at least one record to export.' : 'There are no records to export.'); return; }
    setPending(true); setError('');
    try {
      const data = targetRecords.map(dataFor);
      const content = format === 'json' ? JSON.stringify(data, null, 2) : [exportFields.map((field) => csvCell(field.label)).join(','), ...data.map((row) => exportFields.map((field) => csvCell(row[field.label])).join(','))].join('\r\n');
      const job: ExportJob = { id: globalThis.crypto?.randomUUID?.() ?? `export-${Date.now()}`, fileName: `${safeName(name)}.${format}`, format, rowCount: data.length, createdAt: new Date().toISOString(), content };
      await onExport?.(job, targetRecords); setJobs((current) => [job, ...current].slice(0, 10)); downloadJob(job);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'The export could not be generated.'); }
    finally { setPending(false); }
  };
  const inputClass = 'min-h-10 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]';
  return <section data-uie-universal-actions className={`space-y-4 ${className}`} aria-labelledby="export-center-title">
    <header><h2 id="export-center-title" className="text-xl font-semibold text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Choose fields and a format, then generate a file for the selected record scope.</p></header>
    <div className="grid gap-4 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-4 sm:grid-cols-2">
      <label className="grid gap-1.5 text-sm font-medium text-[var(--uie-text-primary)]">File name<EngineInput className={inputClass} value={name} onChange={(event) => setName(event.target.value)} /></label>
      <label className="grid gap-1.5 text-sm font-medium text-[var(--uie-text-primary)]">Format<EngineSelect className={inputClass} value={format} onChange={(event) => setFormat(event.target.value as 'csv' | 'json')}><option value="csv">CSV</option><option value="json">JSON</option></EngineSelect></label>
      <label className="grid gap-1.5 text-sm font-medium text-[var(--uie-text-primary)]">Records<EngineSelect className={inputClass} value={scope} onChange={(event) => setScope(event.target.value as 'all' | 'selected')}><option value="all">All records ({records.length})</option><option value="selected" disabled={!selectedIds.length}>Selected records ({selectedIds.length})</option></EngineSelect></label>
      <fieldset className="sm:col-span-2"><legend className="mb-2 text-sm font-medium text-[var(--uie-text-primary)]">Fields to include</legend><div className="flex flex-wrap gap-x-4 gap-y-2">{fields.map((field) => <label key={field.id} className="inline-flex min-h-8 items-center gap-2 text-sm text-[var(--uie-text-secondary)]"><EngineCheckboxControl type="checkbox" checked={selectedFields.includes(field.id)} onChange={(event) => setSelectedFields((current) => event.target.checked ? [...current, field.id] : current.filter((id) => id !== field.id))} className="h-4 w-4 accent-[var(--uie-accent-primary)]" />{field.label}</label>)}</div><div className="mt-2 flex gap-3"><EngineButton type="button" onClick={() => setSelectedFields(fields.map((field) => field.id))} className="text-xs text-[var(--uie-accent-primary)] hover:underline">Select all</EngineButton><EngineButton type="button" onClick={() => setSelectedFields([])} className="text-xs text-[var(--uie-text-secondary)] hover:underline">Clear fields</EngineButton></div></fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2"><p className="text-xs text-[var(--uie-text-secondary)]">This export contains {targetRecords.length} {targetRecords.length === 1 ? 'record' : 'records'} and {exportFields.length} {exportFields.length === 1 ? 'field' : 'fields'}.</p><EngineButton type="button" onClick={() => void createExport()} disabled={pending} className="inline-flex min-h-10 items-center gap-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] px-4 text-sm font-medium text-[var(--uie-on-accent)] hover:brightness-95 disabled:opacity-60">{format === 'csv' ? <FileSpreadsheet className="h-4 w-4" /> : <FileJson className="h-4 w-4" />}{pending ? 'Preparing…' : 'Generate and download'}</EngineButton></div>
    </div>
    {error && <p role="alert" className="text-sm text-[var(--uie-danger)]">{error}</p>}
    {jobs.length > 0 && <section aria-label="Recent exports"><h3 className="mb-2 text-sm font-semibold text-[var(--uie-text-primary)]">Recent exports</h3><ul className="divide-y divide-[var(--uie-border-subtle)] rounded border border-[var(--uie-border-subtle)]">{jobs.map((job) => <li key={job.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"><span className="min-w-0 truncate text-sm text-[var(--uie-text-primary)]">{job.fileName} <span className="text-xs text-[var(--uie-text-secondary)]">· {job.rowCount} rows</span></span><EngineButton type="button" onClick={() => downloadJob(job)} className="inline-flex min-h-9 items-center gap-2 rounded px-2 text-xs text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)]"><Download className="h-4 w-4" />Download again</EngineButton></li>)}</ul></section>}
  </section>;
}

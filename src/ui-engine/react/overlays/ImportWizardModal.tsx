import { EngineSelect } from '../primitives/EngineSelect';
import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Upload } from 'lucide-react';
import type { FieldNode } from '../../core/schemas/form.schema';
import { Button } from '../primitives/Button';
import { EngineTextarea, EngineCheckboxControl } from '../primitives/EngineInput';
import { ModalDialog } from './ModalDialog';

export interface ImportPreviewRow { index: number; values: Record<string, unknown>; errors: string[] }
export interface ImportWizardModalProps {
  open: boolean;
  targetFields: FieldNode[];
  onImportRows: (rows: Array<Record<string, unknown>>) => void;
  onClose: () => void;
}

export function parseDelimitedInput(source: string): string[][] {
  const firstLine = source.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = firstLine.includes('\t') ? '\t' : ',';
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (char === '"' && quoted && source[index + 1] === '"') { cell += '"'; index += 1; }
    else if (char === '"') quoted = !quoted;
    else if (!quoted && char === delimiter) { row.push(cell.trim()); cell = ''; }
    else if (!quoted && (char === '\n' || char === '\r')) { if (char === '\r' && source[index + 1] === '\n') index += 1; row.push(cell.trim()); if (row.some((value) => value !== '')) rows.push(row); row = []; cell = ''; }
    else cell += char;
  }
  row.push(cell.trim()); if (row.some((value) => value !== '')) rows.push(row);
  return rows;
}

const autoMap = (headers: string[], fields: FieldNode[]) => headers.map((header, index) => fields.find((field) => [field.name, field.label].some((value) => value.trim().toLocaleLowerCase() === header.trim().toLocaleLowerCase()))?.name ?? (index < fields.length ? fields[index].name : ''));
const parseValue = (raw: string, field: FieldNode): { value: unknown; error?: string } => {
  if (raw === '') return { value: '' };
  if (['number', 'currency', 'slider'].includes(field.type)) {
    const normalized = raw.replace(/[,$\s]/g, ''); const value = Number(normalized);
    return Number.isFinite(value) ? { value } : { value: raw, error: `${field.label} must be a number.` };
  }
  if (['checkbox', 'switch'].includes(field.type)) {
    const value = raw.toLocaleLowerCase();
    if (['true', '1', 'yes', 'on'].includes(value)) return { value: true };
    if (['false', '0', 'no', 'off'].includes(value)) return { value: false };
    return { value: raw, error: `${field.label} must be true or false.` };
  }
  return { value: raw };
};

export const ImportWizardModal: React.FC<ImportWizardModalProps> = ({ open, targetFields, onImportRows, onClose }) => {
  const [rawText, setRawText] = useState('');
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<string[]>([]);
  const table = useMemo(() => parseDelimitedInput(rawText), [rawText]);
  const sourceHeaders = table.length ? hasHeader ? table[0].map((name, index) => name || `Column ${index + 1}`) : table[0].map((_, index) => `Column ${index + 1}`) : [];
  const sourceRows = hasHeader ? table.slice(1) : table;
  const resolvedMapping = mapping.length === sourceHeaders.length ? mapping : autoMap(sourceHeaders, targetFields);
  const preview = useMemo<ImportPreviewRow[]>(() => sourceRows.map((cells, rowIndex) => {
    const values: Record<string, unknown> = {}; const errors: string[] = [];
    cells.forEach((raw, columnIndex) => {
      const fieldName = resolvedMapping[columnIndex]; if (!fieldName) return;
      const field = targetFields.find((item) => item.name === fieldName); if (!field) return;
      const parsed = parseValue(raw, field); values[field.name] = parsed.value;
      if (parsed.error) errors.push(parsed.error);
    });
    for (const field of targetFields) if (field.validation?.required && (values[field.name] == null || values[field.name] === '')) errors.push(`${field.label} is required.`);
    return { index: rowIndex + 1, values, errors };
  }), [sourceRows, resolvedMapping, targetFields]);
  const validRows = preview.filter((row) => row.errors.length === 0);
  const sourceCount = sourceHeaders.length;
  const setColumnMapping = (index: number, fieldName: string) => setMapping((current) => {
    const base = current.length === sourceCount ? current : [...autoMap(sourceHeaders, targetFields)];
    return base.map((value, column) => column === index ? fieldName : value);
  });
  const updateSource = (value: string) => { setRawText(value); setMapping([]); };
  const importRows = () => { onImportRows(validRows.map((row) => row.values)); onClose(); };

  return <ModalDialog open={open} onClose={onClose} size="xl" zIndex={95} ariaLabel="Import data" title="Import mapper" subtitle="Map source columns to fields, review typed values, then import valid rows." footer={<><Button size="sm" variant="ghost" intent="neutral" onClick={onClose}>Cancel</Button><Button size="sm" disabled={validRows.length === 0} onClick={importRows}>Import {validRows.length} valid rows</Button></>}>
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><label className="inline-flex min-h-10 items-center gap-2 text-sm text-[var(--uie-text-secondary)]"><EngineCheckboxControl type="checkbox" checked={hasHeader} onChange={(event) => { setHasHeader(event.target.checked); setMapping([]); }} className="h-4 w-4 accent-[var(--uie-accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" />First row contains column names</label><label className="inline-flex min-h-10 items-center gap-2 rounded px-3 text-sm font-medium text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)] focus-within:outline focus-within:outline-2 focus-within:outline-[var(--uie-accent-primary)]"><Upload className="h-4 w-4" /><span>Choose a text file</span><input type="file" accept=".csv,.tsv,.txt" className="sr-only" onChange={async (event) => { const file = event.target.files?.[0]; if (file) updateSource(await file.text()); event.target.value = ''; }} /></label></div>
      <EngineTextarea size="sm" rows={5} value={rawText} onChange={(event) => updateSource(event.target.value)} placeholder="Paste CSV or tab-separated rows here" className="font-mono text-xs" />
      {sourceCount > 0 && <section className="space-y-3" aria-label="Column mapping"><div><h3 className="text-sm font-semibold text-[var(--uie-text-primary)]">Column mapping</h3><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">Unmapped source columns are skipped. Column names are matched automatically when possible.</p></div><div className="grid gap-2 sm:grid-cols-2">{sourceHeaders.map((header, index) => <label key={`${header}-${index}`} className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded border border-[var(--uie-border-subtle)] p-2"><span className="truncate text-xs font-medium text-[var(--uie-text-primary)]">{header}</span><span aria-hidden="true" className="text-xs text-[var(--uie-text-muted)]">→</span><EngineSelect aria-label={`Map ${header}`} className="min-h-9 min-w-0 rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-2 text-xs text-[var(--uie-text-primary)]" value={resolvedMapping[index] ?? ''} onChange={(event) => setColumnMapping(index, event.target.value)}><option value="">Skip column</option>{targetFields.map((field) => <option key={field.name} value={field.name}>{field.label}</option>)}</EngineSelect></label>)}</div></section>}
      {table.length > 0 && <section aria-label="Import preview" className="space-y-2"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold text-[var(--uie-text-primary)]">Preview</h3><span className="inline-flex items-center gap-1 text-xs text-[var(--uie-text-secondary)]"><Check className="h-3.5 w-3.5 text-[var(--uie-success)]" />{validRows.length} valid<span className="mx-1">·</span><AlertTriangle className="h-3.5 w-3.5 text-[var(--uie-warning)]" />{preview.length - validRows.length} with errors</span></div><div className="max-h-64 overflow-auto rounded border border-[var(--uie-border-subtle)]"><table className="w-full min-w-[520px] text-left text-xs"><thead className="sticky top-0 bg-[var(--uie-bg-canvas)] text-[var(--uie-text-secondary)]"><tr><th className="px-3 py-2">Row</th>{targetFields.map((field) => <th key={field.name} className="px-3 py-2">{field.label}</th>)}<th className="px-3 py-2">Validation</th></tr></thead><tbody className="divide-y divide-[var(--uie-border-subtle)]">{preview.slice(0, 12).map((row) => <tr key={row.index} className={row.errors.length ? 'bg-[var(--uie-danger-soft)]/20' : ''}><th scope="row" className="px-3 py-2 tabular-nums text-[var(--uie-text-muted)]">{row.index}</th>{targetFields.map((field) => <td key={field.name} className="max-w-48 truncate px-3 py-2 text-[var(--uie-text-primary)]">{String(row.values[field.name] ?? '—')}</td>)}<td className="max-w-64 px-3 py-2 text-[var(--uie-danger)]">{row.errors.join(' ') || 'Ready'}</td></tr>)}</tbody></table></div>{preview.length > 12 && <p className="text-xs text-[var(--uie-text-muted)]">Showing 12 of {preview.length} rows.</p>}</section>}
    </div>
  </ModalDialog>;
};

import { EngineInput } from '../primitives/EngineInput';
import { EngineSelect } from '../primitives/EngineSelect';
import { useMemo, useState } from 'react';
import { Download, Plus, X } from 'lucide-react';
import { Button, EngineButton } from '../primitives/Button';

export interface ReportField { id: string; label: string; type?: 'text' | 'number' | 'date' | 'select'; options?: Array<{ label: string; value: string | number }> }
export interface ReportBuilderProps<T extends Record<string, unknown>> {
  records: T[];
  fields: ReportField[];
  title?: string;
  onSave?: (report: { name: string; groupBy: string; pivotBy: string; measure: string; aggregate: 'count' | 'sum' | 'average'; filters: Array<{ field: string; value: string }> }) => void;
  className?: string;
}
const read = (row: Record<string, unknown>, path: string) => path.split('.').reduce<unknown>((value, key) => value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined, row);
const csvCell = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;

/** Configure a grouped report, preview its aggregates, save its definition, or download CSV. */
export function ReportBuilder<T extends Record<string, unknown>>({ records, fields, title = 'Report builder', onSave, className = '' }: ReportBuilderProps<T>) {
  const [name, setName] = useState('');
  const [groupBy, setGroupBy] = useState(fields[0]?.id ?? '');
  const [pivotBy, setPivotBy] = useState('');
  const [measure, setMeasure] = useState(fields.find((field) => field.type === 'number')?.id ?? fields[0]?.id ?? '');
  const [aggregate, setAggregate] = useState<'count' | 'sum' | 'average'>('count');
  const [filters, setFilters] = useState<Array<{ id: string; field: string; value: string }>>([]);
  const [notice, setNotice] = useState('');
  const filtered = useMemo(() => records.filter((row) => filters.every((filter) => String(read(row, filter.field) ?? '').toLocaleLowerCase().includes(filter.value.toLocaleLowerCase()))), [records, filters]);
  const summary = useMemo(() => {
    const groups = new Map<string, { label: string; count: number; total: number }>();
    for (const row of filtered) {
      const key = String(read(row, groupBy) ?? 'Unassigned');
      const group = groups.get(key) ?? { label: key, count: 0, total: 0 };
      const value = Number(read(row, measure));
      group.count += 1; if (Number.isFinite(value)) group.total += value;
      groups.set(key, group);
    }
    return [...groups.values()].map((group) => ({ ...group, result: aggregate === 'count' ? group.count : aggregate === 'average' ? group.total / Math.max(group.count, 1) : group.total })).sort((a, b) => b.result - a.result);
  }, [filtered, groupBy, measure, aggregate]);
  const pivot = useMemo(() => {
    if (!pivotBy) return null;
    const rowKeys = new Set<string>(); const columnKeys = new Set<string>();
    const cells = new Map<string, { count: number; total: number }>();
    for (const record of filtered) {
      const row = String(read(record, groupBy) ?? 'Unassigned');
      const column = String(read(record, pivotBy) ?? 'Unassigned');
      rowKeys.add(row); columnKeys.add(column);
      const key = `${row}\u001f${column}`;
      const cell = cells.get(key) ?? { count: 0, total: 0 };
      cell.count += 1;
      const value = Number(read(record, measure)); if (Number.isFinite(value)) cell.total += value;
      cells.set(key, cell);
    }
    const rows = [...rowKeys].sort(); const columns = [...columnKeys].sort();
    const value = (row: string, column: string) => { const cell = cells.get(`${row}\u001f${column}`); if (!cell) return 0; return aggregate === 'count' ? cell.count : aggregate === 'average' ? cell.total / cell.count : cell.total; };
    return { rows, columns, value };
  }, [filtered, groupBy, pivotBy, measure, aggregate]);
  const exportCsv = () => {
    const rows = pivot ? [[fields.find((field) => field.id === groupBy)?.label ?? 'Group', ...pivot.columns], ...pivot.rows.map((row) => [row, ...pivot.columns.map((column) => String(pivot.value(row, column)))])] : [['Group', 'Count', `${aggregate} ${fields.find((field) => field.id === measure)?.label ?? measure}`], ...summary.map((item) => [item.label, String(item.count), String(item.result)])];
    const body = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([body], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${(name.trim() || 'report').replace(/[^\w-]+/g, '-')}.csv`; anchor.click(); URL.revokeObjectURL(url);
  };
  const save = () => { if (!name.trim()) { setNotice('Enter a report name first.'); return; } onSave?.({ name: name.trim(), groupBy, pivotBy, measure, aggregate, filters: filters.map(({ field, value }) => ({ field, value })) }); setNotice(`“${name.trim()}” is ready to save.`); };
  return <section data-uie-universal-actions className={`min-w-0 space-y-4 ${className}`} aria-labelledby="report-builder-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="report-builder-title" className="text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Choose a grouping and calculation to build a reusable report.</p></div><Button variant="outline" onClick={exportCsv} leftIcon={<Download className="h-4 w-4" />}>Download CSV</Button></header>
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(240px,.7fr)_minmax(0,1.3fr)]"><div className="space-y-4 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-4">
      <label className="block space-y-1.5 text-sm"><span className="font-medium text-[var(--uie-text-primary)]">Report name</span><EngineInput className="min-h-10 w-full rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--uie-accent-soft)]" value={name} onChange={(event) => setName(event.target.value)} placeholder="Name this report" /></label>
      <label className="block space-y-1.5 text-sm"><span className="font-medium text-[var(--uie-text-primary)]">Group rows by</span><EngineSelect className="min-h-10 w-full rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)]" value={groupBy} onChange={(event) => setGroupBy(event.target.value)}>{fields.map((field) => <option key={field.id} value={field.id}>{field.label}</option>)}</EngineSelect></label>
      <label className="block space-y-1.5 text-sm"><span className="font-medium text-[var(--uie-text-primary)]">Break columns by</span><EngineSelect aria-label="Pivot columns by" className="min-h-10 w-full rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)]" value={pivotBy} onChange={(event) => setPivotBy(event.target.value)}><option value="">No pivot</option>{fields.filter((field) => field.id !== groupBy).map((field) => <option key={field.id} value={field.id}>{field.label}</option>)}</EngineSelect></label>
      <label className="block space-y-1.5 text-sm"><span className="font-medium text-[var(--uie-text-primary)]">Calculation</span><div className="grid grid-cols-2 gap-2"><EngineSelect aria-label="Calculation type" className="min-h-10 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)]" value={aggregate} onChange={(event) => setAggregate(event.target.value as typeof aggregate)}><option value="count">Count</option><option value="sum">Sum</option><option value="average">Average</option></EngineSelect><EngineSelect aria-label="Measure field" className="min-h-10 min-w-0 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)]" value={measure} onChange={(event) => setMeasure(event.target.value)}>{fields.map((field) => <option key={field.id} value={field.id}>{field.label}</option>)}</EngineSelect></div></label>
      <div><div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-medium text-[var(--uie-text-primary)]">Filters</h3><EngineButton className="inline-flex min-h-9 items-center gap-1 rounded px-2 text-xs text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" onClick={() => fields.length && setFilters((current) => [...current, { id: `filter-${Date.now()}`, field: fields[0].id, value: '' }])}><Plus className="h-4 w-4" />Add filter</EngineButton></div><div className="space-y-2">{filters.map((filter) => <div key={filter.id} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_40px] gap-2"><EngineSelect aria-label="Filter field" className="min-h-10 min-w-0 rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-2 text-xs text-[var(--uie-text-primary)]" value={filter.field} onChange={(event) => setFilters((current) => current.map((item) => item.id === filter.id ? { ...item, field: event.target.value } : item))}>{fields.map((field) => <option key={field.id} value={field.id}>{field.label}</option>)}</EngineSelect><EngineInput aria-label="Filter contains" className="min-h-10 min-w-0 rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-2 text-xs text-[var(--uie-text-primary)]" value={filter.value} onChange={(event) => setFilters((current) => current.map((item) => item.id === filter.id ? { ...item, value: event.target.value } : item))} placeholder="Contains" /><EngineButton aria-label="Remove filter" className="grid min-h-10 min-w-10 place-items-center rounded text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" onClick={() => setFilters((current) => current.filter((item) => item.id !== filter.id))}><X className="h-4 w-4" /></EngineButton></div>)}</div></div>
      <Button onClick={save}>Save report</Button>{notice && <p role="status" className="text-xs text-[var(--uie-text-secondary)]">{notice}</p>}
    </div><div className="min-w-0 overflow-hidden rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]"><div className="flex items-center justify-between border-b border-[var(--uie-border-subtle)] px-4 py-3"><div><h3 className="font-medium text-[var(--uie-text-primary)]">{pivot ? 'Pivot table preview' : 'Report preview'}</h3><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">{filtered.length} records included</p></div></div>{pivot ? <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-[var(--uie-bg-canvas)] text-xs text-[var(--uie-text-secondary)]"><tr><th className="px-4 py-3 font-medium">{fields.find((field) => field.id === groupBy)?.label ?? 'Group'}</th>{pivot.columns.map((column) => <th key={column} className="px-4 py-3 text-right font-medium">{column}</th>)}</tr></thead><tbody className="divide-y divide-[var(--uie-border-subtle)]">{pivot.rows.map((row) => <tr key={row}><th scope="row" className="px-4 py-3 font-medium text-[var(--uie-text-primary)]">{row}</th>{pivot.columns.map((column) => <td key={column} className="px-4 py-3 text-right tabular-nums text-[var(--uie-text-primary)]">{new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(pivot.value(row, column))}</td>)}</tr>)}</tbody></table></div> : summary.length ? <div className="overflow-x-auto"><table className="w-full min-w-[440px] text-left text-sm"><thead className="bg-[var(--uie-bg-canvas)] text-xs text-[var(--uie-text-secondary)]"><tr><th className="px-4 py-3 font-medium">{fields.find((field) => field.id === groupBy)?.label ?? 'Group'}</th><th className="px-4 py-3 text-right font-medium">Records</th><th className="px-4 py-3 text-right font-medium">{aggregate === 'count' ? 'Count' : fields.find((field) => field.id === measure)?.label ?? 'Value'}</th></tr></thead><tbody className="divide-y divide-[var(--uie-border-subtle)]">{summary.map((item) => <tr key={item.label}><th scope="row" className="px-4 py-3 font-medium text-[var(--uie-text-primary)]">{item.label}</th><td className="px-4 py-3 text-right tabular-nums text-[var(--uie-text-secondary)]">{item.count}</td><td className="px-4 py-3 text-right tabular-nums text-[var(--uie-text-primary)]">{new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(item.result)}</td></tr>)}</tbody></table></div> : <div className="px-4 py-10 text-center text-sm text-[var(--uie-text-secondary)]">No rows match the selected filters.</div>}</div></div>
  </section>;
}

export const PivotTable = ReportBuilder;

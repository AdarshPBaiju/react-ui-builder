import { useMemo, useState } from 'react';
import { GitBranch, ArrowUp, Check, CircleHelp, Copy, Plus, Save, Trash2, Users, X } from 'lucide-react';
import { EngineButton } from '../primitives/Button';
import { SchemaFieldControl } from '../form/SchemaFieldControl';

export type SegmentOperator = 'equals' | 'not-equals' | 'contains' | 'not-contains' | 'starts-with' | 'gt' | 'gte' | 'lt' | 'lte' | 'is-empty' | 'is-not-empty' | 'in';
export interface SegmentField {
  id: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'boolean' | 'select';
  options?: Array<{ label: string; value: string | number | boolean }>;
}
export interface SegmentCondition {
  id: string;
  field: string;
  operator: SegmentOperator;
  value: string;
}
export interface SavedSegment {
  id: string;
  name: string;
  description?: string;
  join: 'all' | 'any';
  conditions: SegmentCondition[];
  mode?: 'dynamic' | 'snapshot';
  recordIds?: string[];
}
export interface SegmentBuilderProps<TRecord extends Record<string, unknown> = Record<string, unknown>> {
  fields: SegmentField[];
  records: TRecord[];
  getRecordId?: (record: TRecord, index: number) => string;
  initialSegments?: SavedSegment[];
  onSave?: (segment: SavedSegment, matchingRecords: TRecord[]) => void;
  onSelect?: (segment: SavedSegment, matchingRecords: TRecord[]) => void;
  title?: string;
  description?: string;
  emptyLabel?: string;
  allowSnapshot?: boolean;
  entityLabel?: string;
  className?: string;
}

const OPERATORS: Array<{ id: SegmentOperator; label: string; value?: boolean }> = [
  { id: 'equals', label: 'is' }, { id: 'not-equals', label: 'is not' }, { id: 'contains', label: 'contains' },
  { id: 'not-contains', label: 'does not contain' }, { id: 'starts-with', label: 'starts with' },
  { id: 'gt', label: 'is greater than' }, { id: 'gte', label: 'is at least' }, { id: 'lt', label: 'is less than' },
  { id: 'lte', label: 'is at most' }, { id: 'in', label: 'is one of' }, { id: 'is-empty', label: 'is empty', value: false },
  { id: 'is-not-empty', label: 'is not empty', value: false },
];

function readPath(record: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((value, key) => value && typeof value === 'object' ? (value as Record<string, unknown>)[key] : undefined, record);
}

function matches(record: Record<string, unknown>, condition: SegmentCondition): boolean {
  const actual = readPath(record, condition.field);
  const empty = actual == null || actual === '';
  const expected = condition.value;
  const left = actual instanceof Date ? actual.toISOString() : String(actual ?? '').toLocaleLowerCase();
  const right = expected.toLocaleLowerCase();
  switch (condition.operator) {
    case 'is-empty': return empty;
    case 'is-not-empty': return !empty;
    case 'equals': return left === right;
    case 'not-equals': return left !== right;
    case 'contains': return left.includes(right);
    case 'not-contains': return !left.includes(right);
    case 'starts-with': return left.startsWith(right);
    case 'gt': return Number(actual) > Number(expected);
    case 'gte': return Number(actual) >= Number(expected);
    case 'lt': return Number(actual) < Number(expected);
    case 'lte': return Number(actual) <= Number(expected);
    case 'in': return expected.split(',').map((item) => item.trim().toLocaleLowerCase()).includes(left);
  }
}

const newCondition = (field: string): SegmentCondition => ({ id: `condition-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2)}`, field, operator: 'equals', value: '' });


/** A host-neutral saved segment editor. Supply the host's field and record metadata. */
export function SegmentBuilder<TRecord extends Record<string, unknown>>({
  fields, records, getRecordId = (_record, index) => String(index), initialSegments = [], onSave, onSelect,
  title = 'Segment builder', description = 'Create a reusable group from records using fields available to this workspace.',
  emptyLabel = 'No records match these rules yet.', allowSnapshot = true, entityLabel = 'segment', className = '',
}: SegmentBuilderProps<TRecord>) {
  const entityPlural = entityLabel.toLocaleLowerCase().endsWith('s') ? entityLabel : `${entityLabel}s`;
  const [join, setJoin] = useState<'all' | 'any'>('all');
  const [conditions, setConditions] = useState<SegmentCondition[]>(() => [newCondition(fields[0]?.id ?? '')]);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [mode, setMode] = useState<'dynamic' | 'snapshot'>('dynamic');
  const [saved, setSaved] = useState(initialSegments);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  const matched = useMemo(() => records.filter((record) => {
    if (excludedIds.includes(getRecordId(record, records.indexOf(record)))) return false;
    if (!conditions.length) return true;
    const outcomes = conditions.map((condition) => matches(record, condition));
    return join === 'all' ? outcomes.every(Boolean) : outcomes.some(Boolean);
  }), [records, conditions, excludedIds, getRecordId, join]);
  const visibleRecords = useMemo(() => matched.filter((record) => JSON.stringify(record).toLocaleLowerCase().includes(search.toLocaleLowerCase())), [matched, search]);
  const activeSegment = saved.find((segment) => segment.id === activeId);

  const updateCondition = (id: string, patch: Partial<SegmentCondition>) => setConditions((current) => current.map((condition) => condition.id === id ? { ...condition, ...patch } : condition));
  const saveSegment = () => {
    const trimmed = name.trim();
    if (!trimmed) { setNotice(`Give this ${entityLabel.toLocaleLowerCase()} a name before saving.`); return; }
    const segment: SavedSegment = {
      id: globalThis.crypto?.randomUUID?.() ?? `segment-${Date.now()}`, name: trimmed, join, conditions: conditions.map((condition) => ({ ...condition })), mode,
      ...(mode === 'snapshot' ? { recordIds: matched.map((record) => getRecordId(record, records.indexOf(record))) } : {}),
    };
    setSaved((current) => [segment, ...current]); setActiveId(segment.id); setName(''); setNotice(`Saved “${trimmed}”.`); onSave?.(segment, matched);
  };
  const chooseSegment = (segment: SavedSegment) => {
    setActiveId(segment.id); setJoin(segment.join); setConditions(segment.conditions.map((condition) => ({ ...condition })));
    setExcludedIds([]); setNotice(`Loaded “${segment.name}”.`);
  };
  const removeSegment = (id: string) => { setSaved((current) => current.filter((segment) => segment.id !== id)); if (activeId === id) setActiveId(null); };
  const toggleExcluded = (id: string) => setExcludedIds((current) => current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]);

  return <section aria-labelledby="segment-builder-title" className={`space-y-5 ${className}`}>
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="max-w-2xl space-y-1">
        <h2 id="segment-builder-title" className="text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]">{title}</h2>
        <p className="text-sm leading-6 text-[var(--uie-text-secondary)]">{description}</p>
      </div>
      <div className="inline-flex min-h-10 items-center gap-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-3 text-sm" aria-live="polite">
        <Users className="h-4 w-4 text-[var(--uie-text-secondary)]" aria-hidden="true" />
        <strong className="tabular-nums text-[var(--uie-text-primary)]">{matched.length}</strong>
        <span className="text-[var(--uie-text-secondary)]">matching records</span>
      </div>
    </header>

    <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(340px,.85fr)]">
      <div className="min-w-0 space-y-4">
        <section aria-label={`${entityLabel} rules`} className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--uie-border-subtle)] pb-4">
            <div><h3 className="font-semibold text-[var(--uie-text-primary)]">Membership rules</h3><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">Choose how the conditions combine.</p></div>
            <div role="group" aria-label="Match conditions" className="flex rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] p-1">
              {(['all', 'any'] as const).map((value) => <EngineButton key={value} aria-pressed={join === value} onClick={() => setJoin(value)} className={`min-h-8 rounded px-3 text-xs font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)] ${join === value ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]' : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'}`}>{value === 'all' ? 'Match all' : 'Match any'}</EngineButton>)}
            </div>
          </div>
          <div className="space-y-3 py-4">
            {conditions.map((condition, index) => {
              const field = fields.find((item) => item.id === condition.field);
              const needsValue = OPERATORS.find((operator) => operator.id === condition.operator)?.value !== false;
              return <div key={condition.id} className="grid min-w-0 gap-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-canvas)] p-3 sm:grid-cols-[minmax(110px,1fr)_minmax(120px,1fr)_minmax(120px,1fr)_auto] sm:items-center">
                <label className="sr-only" htmlFor={`${condition.id}-field`}>Rule {index + 1} field</label>
                <SchemaFieldControl field={{ name: `${condition.id}-field`, type: 'select', label: `Rule ${index + 1} field`, options: fields.map((item) => ({ label: item.label, value: item.id })) }} value={condition.field} onChange={(value) => updateCondition(condition.id, { field: String(value ?? ''), operator: 'equals', value: '' })} />
                <label className="sr-only" htmlFor={`${condition.id}-operator`}>Rule {index + 1} comparison</label>
                <SchemaFieldControl field={{ name: `${condition.id}-operator`, type: 'select', label: `Rule ${index + 1} comparison`, options: OPERATORS.filter((operator) => !['gt', 'gte', 'lt', 'lte'].includes(operator.id) || field?.type === 'number' || field?.type === 'date').map((operator) => ({ label: operator.label, value: operator.id })) }} value={condition.operator} onChange={(value) => updateCondition(condition.id, { operator: String(value) as SegmentOperator })} />
                {needsValue ? field?.options?.length ? <SchemaFieldControl field={{ name: `${condition.id}-value`, type: 'select', label: `Rule ${index + 1} value`, placeholder: 'Choose a value', options: field.options }} value={condition.value} onChange={(value) => updateCondition(condition.id, { value: String(value ?? '') })} /> : <SchemaFieldControl field={{ name: `${condition.id}-value`, type: field?.type === 'number' ? 'number' : field?.type === 'date' ? 'date' : 'text', label: `Rule ${index + 1} value`, placeholder: 'Enter a value' }} value={condition.value} onChange={(value) => updateCondition(condition.id, { value: String(value ?? '') })} /> : <span className="px-3 text-xs text-[var(--uie-text-muted)]">No value needed</span>}
                <EngineButton aria-label={`Remove rule ${index + 1}`} onClick={() => setConditions((current) => current.length > 1 ? current.filter((item) => item.id !== condition.id) : current)} disabled={conditions.length === 1} className="grid min-h-10 min-w-10 place-items-center rounded text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] disabled:opacity-50"><Trash2 className="h-4 w-4" /></EngineButton>
              </div>;
            })}
            <EngineButton onClick={() => fields.length && setConditions((current) => [...current, newCondition(fields[0].id)])} disabled={!fields.length} className="inline-flex min-h-10 items-center gap-2 rounded-[var(--uie-radius-sm)] px-3 text-sm font-medium text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] disabled:cursor-not-allowed disabled:opacity-50"><Plus className="h-4 w-4" />Add condition</EngineButton>
          </div>
          <div className="grid gap-3 border-t border-[var(--uie-border-subtle)] pt-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <div className="flex flex-col gap-2 sm:flex-row">
              <label className="sr-only" htmlFor="segment-name">{entityLabel} name</label>
              <SchemaFieldControl field={{ name: 'segment-name', type: 'text', label: `${entityLabel} name`, placeholder: `Name this ${entityLabel.toLocaleLowerCase()}` }} value={name} onChange={(value) => setName(String(value ?? ''))} />
              {allowSnapshot && <SchemaFieldControl field={{ name: 'segment-mode', type: 'select', label: 'Membership mode', options: [{ label: 'Dynamic', value: 'dynamic' }, { label: 'Snapshot', value: 'snapshot' }] }} value={mode} onChange={(value) => setMode(String(value) as 'dynamic' | 'snapshot')} />}
            </div>
            <EngineButton type="button" onClick={saveSegment} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] px-4 text-sm font-medium text-[var(--uie-on-accent)] hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)] active:translate-y-px disabled:cursor-not-allowed disabled:opacity-60"><Save className="h-4 w-4" />Save {entityLabel.toLocaleLowerCase()}</EngineButton>
          </div>
          {notice && <p role="status" className="mt-3 flex items-center gap-2 text-sm text-[var(--uie-text-secondary)]"><Check className="h-4 w-4 text-[var(--uie-success)]" />{notice}</p>}
        </section>
        <section aria-label="Matching records" className="overflow-hidden rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--uie-border-subtle)] px-4 py-3">
            <div><h3 className="font-semibold text-[var(--uie-text-primary)]">Preview</h3><p className="text-xs text-[var(--uie-text-secondary)]">{matched.length} of {records.length} records match</p></div>
            <SchemaFieldControl field={{ name: 'segment-preview-search', type: 'text', label: 'Search matching records', placeholder: 'Search preview' }} value={search} onChange={(value) => setSearch(String(value ?? ''))} className="sm:max-w-56" />
          </div>
          {!fields.length ? <div className="p-6 text-sm text-[var(--uie-text-secondary)]">Add fields to this workspace to build rules.</div> : visibleRecords.length === 0 ? <div className="p-6 text-sm text-[var(--uie-text-secondary)]" role="status">{emptyLabel}</div> : <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="bg-[var(--uie-bg-canvas)] text-xs text-[var(--uie-text-secondary)]"><tr><th className="w-12 px-4 py-3 font-medium">Include</th>{fields.slice(0, 4).map((field) => <th key={field.id} className="px-4 py-3 font-medium">{field.label}</th>)}</tr></thead><tbody className="divide-y divide-[var(--uie-border-subtle)]">{visibleRecords.slice(0, 8).map((record) => { const id = getRecordId(record, records.indexOf(record)); const checked = !excludedIds.includes(id); return <tr key={id} className="hover:bg-[var(--uie-bg-canvas)]"><td className="px-4 py-3"><SchemaFieldControl field={{ name: `include-${id}`, type: 'checkbox', label: `Include record ${id}` }} value={checked} onChange={() => toggleExcluded(id)} /></td>{fields.slice(0, 4).map((field) => <td key={field.id} className="max-w-52 truncate px-4 py-3 text-[var(--uie-text-primary)]">{String(readPath(record, field.id) ?? '—')}</td>)}</tr>; })}</tbody></table></div>}
          {visibleRecords.length > 8 && <p className="border-t border-[var(--uie-border-subtle)] px-4 py-2 text-xs text-[var(--uie-text-secondary)]">Showing 8 of {visibleRecords.length} matching records.</p>}
        </section>
      </div>

      <aside className="min-w-0 space-y-4" aria-label={`Saved ${entityPlural.toLocaleLowerCase()}`}>
        <section className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-4 sm:p-5">
          <div className="mb-4 flex items-start justify-between gap-3"><div><h3 className="font-semibold text-[var(--uie-text-primary)]">Saved {entityPlural.toLocaleLowerCase()}</h3><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">Reusable groups for any record type.</p></div><span className="rounded bg-[var(--uie-bg-subtle)] px-2 py-1 text-xs tabular-nums text-[var(--uie-text-secondary)]">{saved.length}</span></div>
          {saved.length === 0 ? <p className="rounded bg-[var(--uie-bg-canvas)] p-4 text-sm text-[var(--uie-text-secondary)]">Saved {entityPlural.toLocaleLowerCase()} will appear here.</p> : <ul className="space-y-2">{saved.map((segment) => <li key={segment.id} className={`flex items-center gap-2 rounded-[var(--uie-radius-sm)] border p-3 ${activeId === segment.id ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]' : 'border-[var(--uie-border-subtle)]'}`}>
            <EngineButton type="button" onClick={() => chooseSegment(segment)} className="min-w-0 flex-1 rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><span className="block truncate text-sm font-medium text-[var(--uie-text-primary)]">{segment.name}</span><span className="mt-1 block text-xs text-[var(--uie-text-secondary)]">{segment.conditions.length} conditions · {segment.mode === 'snapshot' ? 'Snapshot' : 'Dynamic'}</span></EngineButton>
            <EngineButton type="button" onClick={() => { const copy = { ...segment, id: globalThis.crypto?.randomUUID?.() ?? `segment-${Date.now()}`, name: `${segment.name} copy` }; setSaved((current) => [copy, ...current]); setNotice(`Copied “${segment.name}”.`); }} className="grid min-h-10 min-w-10 place-items-center rounded text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" aria-label={`Duplicate ${segment.name}`}><Copy className="h-4 w-4" /></EngineButton>
            {onSelect && <EngineButton type="button" onClick={() => onSelect(segment, segment.mode === 'snapshot' ? records.filter((record, index) => segment.recordIds?.includes(getRecordId(record, index))) : matched)} className="grid min-h-10 min-w-10 place-items-center rounded text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" aria-label={`Use ${segment.name}`}><ArrowUp className="h-4 w-4 rotate-45" /></EngineButton>}
            <EngineButton type="button" onClick={() => removeSegment(segment.id)} className="grid min-h-10 min-w-10 place-items-center rounded text-[var(--uie-text-secondary)] hover:bg-[var(--uie-danger-soft)] hover:text-[var(--uie-danger)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-danger)]" aria-label={`Delete ${segment.name}`}><X className="h-4 w-4" /></EngineButton>
          </li>)}</ul>}
          {activeSegment && <div className="mt-4 flex items-center gap-2 border-t border-[var(--uie-border-subtle)] pt-3 text-xs text-[var(--uie-text-secondary)]"><CircleHelp className="h-4 w-4 shrink-0" /><span>“{activeSegment.name}” is loaded in the rule editor.</span></div>}
        </section>
        <div className="rounded-[var(--uie-radius-md)] bg-[var(--uie-bg-subtle)] p-4 text-sm text-[var(--uie-text-secondary)]"><div className="flex gap-2"><GitBranch className="mt-0.5 h-4 w-4 shrink-0" /><p>Segment rules use the fields and records provided by the host. Sensitive field access and persistence stay under host permissions and adapters.</p></div></div>
      </aside>
    </div>
  </section>;
}

export default SegmentBuilder;

export const AudienceBuilder = <TRecord extends Record<string, unknown>>(props: SegmentBuilderProps<TRecord>) => (
  <SegmentBuilder<TRecord>
    {...props}
    title={props.title ?? 'Audience builder'}
    description={props.description ?? 'Define a reusable audience with live membership rules, optional record exclusions, and a dynamic or snapshot membership mode.'}
    entityLabel="Audience"
  />
);

import { useState } from 'react';
import { Check, ChevronRight } from 'lucide-react';
import { EngineButton } from '../primitives/Button';
import { RecordComparison, type CompareField } from './RecordComparison';

export interface MergeCandidate<TRecord extends Record<string, unknown>> { id: string; left: TRecord; right: TRecord; leftLabel?: string; rightLabel?: string; confidence?: number; reason?: string }
export interface RecordMergeReviewProps<TRecord extends Record<string, unknown>> {
  candidates: MergeCandidate<TRecord>[];
  fields: CompareField<TRecord>[];
  onConfirm?: (candidate: MergeCandidate<TRecord>, merged: Partial<TRecord>) => void;
  title?: string;
  className?: string;
}

/** Review likely duplicate pairs, choose retained values, and confirm a merge. */
export function RecordMergeReview<TRecord extends Record<string, unknown>>({ candidates, fields, onConfirm, title = 'Record merge review', className = '' }: RecordMergeReviewProps<TRecord>) {
  const [selectedId, setSelectedId] = useState(candidates[0]?.id ?? '');
  const [draft, setDraft] = useState<{ candidate: MergeCandidate<TRecord>; record: Partial<TRecord> } | null>(null);
  const [message, setMessage] = useState('');
  const candidate = candidates.find((item) => item.id === selectedId);
  const confirm = () => { if (!draft) return; onConfirm?.(draft.candidate, draft.record); setMessage(`Merge confirmed for ${draft.candidate.leftLabel ?? 'Record A'} and ${draft.candidate.rightLabel ?? 'Record B'}.`); setDraft(null); };
  return <section data-uie-universal-actions className={`space-y-4 ${className}`} aria-labelledby="record-merge-review-title">
    <header><h2 id="record-merge-review-title" className="text-xl font-semibold text-[var(--uie-text-primary)]">{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Review candidate duplicates, select which values to retain, then confirm the merged record through the host adapter.</p></header>
    {!candidates.length ? <p className="rounded border border-dashed border-[var(--uie-border-default)] p-6 text-sm text-[var(--uie-text-secondary)]">No candidate record pairs need review.</p> : <div className="grid gap-4 lg:grid-cols-[minmax(220px,.55fr)_minmax(0,1.45fr)]">
      <ul className="space-y-2" aria-label="Duplicate candidates">{candidates.map((item) => <li key={item.id}><EngineButton type="button" onClick={() => { setSelectedId(item.id); setDraft(null); setMessage(''); }} aria-pressed={selectedId === item.id} className={`w-full rounded border p-3 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] ${selectedId === item.id ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]' : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] hover:bg-[var(--uie-bg-hover)]'}`}><span className="flex items-center justify-between gap-2 text-sm font-medium text-[var(--uie-text-primary)]"><span className="truncate">{item.leftLabel ?? 'Record A'} <ChevronRight className="inline h-3 w-3" /> {item.rightLabel ?? 'Record B'}</span>{item.confidence != null && <span className="shrink-0 text-xs tabular-nums text-[var(--uie-text-secondary)]">{Math.round(item.confidence * 100)}%</span>}</span>{item.reason && <span className="mt-1 block text-xs text-[var(--uie-text-secondary)]">{item.reason}</span>}</EngineButton></li>)}</ul>
      {candidate && <div className="min-w-0 space-y-3"><RecordComparison left={candidate.left} right={candidate.right} leftLabel={candidate.leftLabel} rightLabel={candidate.rightLabel} fields={fields} onMerge={(record) => { setDraft({ candidate, record }); setMessage(''); }} title="Compare candidate records" />{draft?.candidate.id === candidate.id && <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] p-3"><p className="text-sm text-[var(--uie-text-primary)]">Merge preview is ready. Confirm to pass the selected values to the host.</p><EngineButton type="button" onClick={confirm} className="inline-flex min-h-10 items-center gap-2 rounded bg-[var(--uie-accent-primary)] px-4 text-sm font-medium text-[var(--uie-on-accent)] hover:brightness-95"><Check className="h-4 w-4" />Confirm merge</EngineButton></div>}</div>}
    </div>}
    {message && <p role="status" className="text-sm text-[var(--uie-success)]">{message}</p>}
  </section>;
}

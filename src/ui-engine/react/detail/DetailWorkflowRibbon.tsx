import React from 'react';
import { Check } from 'lucide-react';
import type { DetailActionSchema } from '../../core/schemas/detail.schema';
import { Button } from '../primitives/Button';

export interface DetailWorkflowRibbonProps<TRecord = Record<string, unknown>> {
  stages: Array<{ id: string; label: string }>;
  currentStageId: string;
  actions?: Array<DetailActionSchema<TRecord>>;
  record: TRecord;
  hideActions?: boolean;
}

export function DetailWorkflowRibbon<TRecord = Record<string, unknown>>({
  stages,
  currentStageId,
  actions = [],
  record,
  hideActions = false,
}: DetailWorkflowRibbonProps<TRecord>) {
  const activeIdx = Math.max(
    0,
    stages.findIndex((s) => s.id === currentStageId)
  );

  return (
    <div className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {stages.map((st, idx) => {
          const done = idx < activeIdx;
          const active = idx === activeIdx;
          return (
            <React.Fragment key={st.id}>
              {idx > 0 && <span className="w-5 h-px bg-[var(--uie-border-default)]" />}
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--uie-radius-pill)] font-semibold ${
                  active
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                    : done
                      ? 'bg-[var(--uie-success-soft)] text-[var(--uie-success)]'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)]'
                }`}
              >
                {done ? <Check className="w-3 h-3" /> : <span className="font-mono">{idx + 1}</span>}
                <span>{st.label}</span>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {!hideActions && actions.length > 0 && (
        <div className="flex items-center gap-1.5">
          {actions.map((act) => (
            <Button
              key={act.id}
              size="xs"
              variant={act.tone === 'primary' || act.tone === 'success' ? 'solid' : 'outline'}
              intent={act.tone ?? 'neutral'}
              onClick={() => void act.onAction(record)}
            >
              {act.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

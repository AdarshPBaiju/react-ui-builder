import React, { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import {
  applyConflictResolutions,
  buildConflictEntries,
} from '../../core/engines/detail-engine/detail-utils';
import { Button, EngineButton } from '../primitives/Button';
import { ModalDialog } from '../overlays/ModalDialog';

export interface ConflictMergeModalProps {
  open: boolean;
  localDraft: Record<string, unknown>;
  serverRecord: Record<string, unknown>;
  fieldLabels?: Record<string, string>;
  onClose: () => void;
  onResolve: (mergedRecord: Record<string, unknown>) => void;
}

export const ConflictMergeModal: React.FC<ConflictMergeModalProps> = ({
  open,
  localDraft,
  serverRecord,
  fieldLabels,
  onClose,
  onResolve,
}) => {
  const initialConflicts = useMemo(
    () => buildConflictEntries(localDraft, serverRecord, fieldLabels),
    [localDraft, serverRecord, fieldLabels]
  );
  const [choices, setChoices] = useState<Record<string, 'yours' | 'server'>>({});

  const resolvedList = initialConflicts.map((c) => ({
    ...c,
    choice: choices[c.field] ?? c.choice,
  }));

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      size="lg"
      role="alertdialog"
      icon={<AlertTriangle className="w-4 h-4 text-[var(--uie-warning)]" />}
      title="409 Conflict — Resolve Concurrent Edits"
      subtitle="Another user modified this record while you were editing. Pick which value to keep per field."
      footer={
        <>
          <Button size="sm" variant="ghost" intent="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            intent="primary"
            onClick={() => onResolve(applyConflictResolutions(serverRecord, resolvedList))}
          >
            Apply Merged Record ({resolvedList.length} fields)
          </Button>
        </>
      }
    >
      <div className="space-y-2 text-xs">
        {resolvedList.length === 0 ? (
          <p className="text-[var(--uie-text-secondary)]">No conflicting fields detected.</p>
        ) : (
          resolvedList.map((item) => (
            <div
              key={item.field}
              className="grid grid-cols-1 sm:grid-cols-[140px_1fr_1fr] gap-2 items-center p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]"
            >
              <div className="font-semibold text-[var(--uie-text-primary)]">{item.label}</div>

              <EngineButton
                aria-pressed={item.choice === 'yours'}
                onClick={() => setChoices((prev) => ({ ...prev, [item.field]: 'yours' }))}
                className={`text-left p-2 rounded-[var(--uie-radius-sm)] border transition-colors ${
                  item.choice === 'yours'
                    ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]/50'
                    : 'border-[var(--uie-border-subtle)] opacity-75'
                }`}
              >
                <div className="text-[10px] font-bold uppercase text-[var(--uie-accent-primary)]">
                  Yours
                </div>
                <div className="font-mono truncate">{String(item.yours ?? '—')}</div>
              </EngineButton>

              <EngineButton
                aria-pressed={item.choice === 'server'}
                onClick={() => setChoices((prev) => ({ ...prev, [item.field]: 'server' }))}
                className={`text-left p-2 rounded-[var(--uie-radius-sm)] border transition-colors ${
                  item.choice === 'server'
                    ? 'border-[var(--uie-warning)] bg-[var(--uie-warning-soft)]/50'
                    : 'border-[var(--uie-border-subtle)] opacity-75'
                }`}
              >
                <div className="text-[10px] font-bold uppercase text-[var(--uie-warning)]">
                  Server
                </div>
                <div className="font-mono truncate">{String(item.server ?? '—')}</div>
              </EngineButton>
            </div>
          ))
        )}
      </div>
    </ModalDialog>
  );
};

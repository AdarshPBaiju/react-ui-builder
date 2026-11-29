import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { FormIssue } from '../../../core/engines/validation-engine/issue-store';
import { Button, IconButton } from '../../primitives/Button';

export const ErrorStepperBar: React.FC<{
  issues: FormIssue[];
  onJumpToIssue: (issue: FormIssue) => void;
}> = ({ issues, onJumpToIssue }) => {
  const errors = issues.filter((i) => i.severity === 'error');
  const [idx, setIdx] = useState(0);

  if (errors.length === 0) return null;
  const safeIdx = Math.min(idx, errors.length - 1);

  const step = (delta: number) => {
    const next = (safeIdx + delta + errors.length) % errors.length;
    setIdx(next);
    onJumpToIssue(errors[next]);
  };

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-[var(--uie-danger)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-md)] text-xs">
      <span className="font-semibold text-[var(--uie-danger)]">
        Error {safeIdx + 1} of {errors.length}
      </span>
      <IconButton
        ariaLabel="Previous error"
        size="xs"
        variant="ghost"
        intent="danger"
        icon={<ChevronUp className="w-3.5 h-3.5" />}
        onClick={() => step(-1)}
      />
      <IconButton
        ariaLabel="Next error"
        size="xs"
        variant="ghost"
        intent="danger"
        icon={<ChevronDown className="w-3.5 h-3.5" />}
        onClick={() => step(1)}
      />
    </div>
  );
};

export const WarningAcknowledgeBar: React.FC<{
  issues: FormIssue[];
  acknowledged: boolean;
  onAcknowledge: () => void;
}> = ({ issues, acknowledged, onAcknowledge }) => {
  const warnings = issues.filter((i) => i.severity === 'warning');
  if (warnings.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-warning)] bg-[var(--uie-warning-soft)] text-xs">
      <div className="space-y-0.5">
        <div className="font-semibold text-[var(--uie-warning)]">
          {warnings.length} advisory warning(s)
        </div>
        <ul className="list-disc pl-4 text-[var(--uie-text-primary)]">
          {warnings.map((w) => (
            <li key={w.id}>{w.message}</li>
          ))}
        </ul>
      </div>
      {!acknowledged ? (
        <Button size="xs" intent="warning" onClick={onAcknowledge}>
          Acknowledge warnings & continue
        </Button>
      ) : (
        <span className="font-semibold text-[var(--uie-success)]">Warnings acknowledged</span>
      )}
    </div>
  );
};

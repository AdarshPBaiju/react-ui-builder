import React from 'react';
import { AlertCircle, AlertTriangle, Wrench } from 'lucide-react';
import type { FormIssue } from '../../../core/engines/validation-engine/issue-store';
import { Button } from '../../primitives/Button';

export const FieldErrorSlot: React.FC<{
  id?: string;
  issues: FormIssue[];
  maxVisible?: 1 | 2 | 'all';
  onQuickFix?: (issue: FormIssue) => void;
}> = ({ id, issues, maxVisible = 2, onQuickFix }) => {
  if (issues.length === 0) {
    return <div className="min-h-[1rem]" aria-hidden="true" />;
  }

  const sorted = [...issues].sort((a, b) => {
    const rank = { error: 0, warning: 1, info: 2 };
    return rank[a.severity] - rank[b.severity];
  });

  const shown = maxVisible === 'all' ? sorted : sorted.slice(0, maxVisible);
  const hiddenCount = sorted.length - shown.length;
  const hasErrors = sorted.some((issue) => issue.severity === 'error');

  return (
    <div
      id={id}
      className="space-y-1 text-xs mt-1"
      role={hasErrors ? 'alert' : 'status'}
      aria-live={hasErrors ? 'assertive' : 'polite'}
      aria-atomic="true"
    >
      {shown.map((issue) => {
        const isWarn = issue.severity === 'warning';
        return (
          <div
            key={issue.id}
            className={`flex items-start justify-between gap-2 ${
              isWarn ? 'text-[var(--uie-warning)]' : 'text-[var(--uie-danger)]'
            }`}
          >
            <span className="inline-flex min-w-0 items-start gap-1">
              {isWarn ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="break-words">{issue.message}</span>
            </span>

            {issue.quickFix && onQuickFix && (
              <Button
                size="xs"
                variant="soft"
                intent={isWarn ? 'warning' : 'danger'}
                leftIcon={<Wrench className="w-3 h-3" />}
                onClick={() => onQuickFix(issue)}
              >
                {issue.quickFix.label}
              </Button>
            )}
          </div>
        );
      })}
      {hiddenCount > 0 && (
        <span className="text-[11px] text-[var(--uie-text-muted)]">+{hiddenCount} more issue(s)</span>
      )}
    </div>
  );
};

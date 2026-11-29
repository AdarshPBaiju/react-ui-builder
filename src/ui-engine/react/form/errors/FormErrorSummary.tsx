import React from 'react';
import { AlertCircle, ArrowUpRight, RefreshCw } from 'lucide-react';
import type { FormIssue } from '../../../core/engines/validation-engine/issue-store';
import { Button, EngineButton, CopyButton } from '../../primitives/Button';

export const FormErrorSummary: React.FC<{
  issues: FormIssue[];
  onJumpToIssue: (issue: FormIssue) => void;
  onRetrySubmit?: () => void;
}> = ({ issues, onJumpToIssue, onRetrySubmit }) => {
  const blocking = issues.filter((i) => i.severity === 'error');
  if (blocking.length === 0) return null;

  const systemIssue = blocking.find((i) => i.source === 'system');

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-danger)] bg-[var(--uie-danger-soft)] space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--uie-danger)]">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>
            {blocking.length} {blocking.length === 1 ? 'issue needs' : 'issues need'} attention
          </span>
        </div>

        <div className="flex items-center gap-2">
          {systemIssue?.traceId && (
            <span className="inline-flex items-center gap-1 text-xs text-[var(--uie-text-secondary)]">
              Trace: <code className="font-mono">{systemIssue.traceId}</code>
              <CopyButton value={systemIssue.traceId} />
            </span>
          )}
          {systemIssue && onRetrySubmit && (
            <Button
              size="xs"
              intent="danger"
              variant="solid"
              leftIcon={<RefreshCw className="w-3 h-3" />}
              onClick={onRetrySubmit}
            >
              Retry Submit
            </Button>
          )}
        </div>
      </div>

      <ul className="space-y-1 text-xs">
        {blocking.map((issue) => (
          <li key={issue.id} className="flex items-center justify-between gap-2">
            <span className="text-[var(--uie-text-primary)]">
              {issue.source === 'be-form' || issue.source === 'system' ? (
                issue.message
              ) : (
                <EngineButton
                  type="button"
                  onClick={() => onJumpToIssue(issue)}
                  className="inline-flex items-center gap-1 hover:underline text-left font-medium text-[var(--uie-danger)] cursor-pointer"
                >
                  <span>{issue.message}</span>
                  <ArrowUpRight className="w-3 h-3" />
                </EngineButton>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

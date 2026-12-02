import React, { useState } from 'react';
import { Check, Clock, MessageSquare, X } from 'lucide-react';
import { Badge } from '../../react/primitives/BadgeAvatar';
import { Button } from '../../react/primitives/Button';
import { EngineInput } from '../../react/primitives/EngineInput';

export interface ApprovalStep {
  id: string;
  role: string;
  approver: string;
  status: 'approved' | 'pending' | 'rejected';
  slaText?: string;
}

export const ApprovalFlow: React.FC<{
  steps: ApprovalStep[];
  onDecision?: (stepId: string, decision: 'approved' | 'rejected', reason?: string) => void;
}> = ({ steps: initialSteps, onDecision }) => {
  const [steps, setSteps] = useState(initialSteps);

  const act = (id: string, status: 'approved' | 'rejected') => {
    setSteps((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
    onDecision?.(id, status);
  };

  return (
    <div className="space-y-2">
      {steps.map((s) => (
        <div
          key={s.id}
          className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] text-xs"
        >
          <div>
            <div className="font-semibold text-[var(--uie-text-primary)]">
              {s.role} · {s.approver}
            </div>
            {s.slaText && (
              <div className="inline-flex items-center gap-1 text-[11px] text-[var(--uie-text-muted)]">
                <Clock className="w-3 h-3" /> {s.slaText}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            <Badge
              tone={s.status === 'approved' ? 'success' : s.status === 'rejected' ? 'danger' : 'warning'}
            >
              {s.status}
            </Badge>
            {s.status === 'pending' && (
              <>
                <Button size="xs" intent="success" leftIcon={<Check className="w-3 h-3" />} onClick={() => act(s.id, 'approved')}>
                  Approve
                </Button>
                <Button size="xs" intent="danger" variant="soft" leftIcon={<X className="w-3 h-3" />} onClick={() => act(s.id, 'rejected')}>
                  Reject
                </Button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export const ActivityFeed: React.FC<{
  entries: Array<{ id: string; actor: string; message: string; timestamp: string }>;
}> = ({ entries: initialEntries }) => {
  const [entries, setEntries] = useState(initialEntries);
  const [comment, setComment] = useState('');

  return (
    <div className="space-y-3 text-xs">
      <div className="flex gap-2">
        <EngineInput
          type="text"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Add comment or @mention…"
          size="sm"
          className="text-xs flex-1"
        />
        <Button
          size="sm"
          leftIcon={<MessageSquare className="w-3.5 h-3.5" />}
          onClick={() => {
            if (!comment.trim()) return;
            setEntries((p) => [
              { id: `act_${Date.now()}`, actor: 'You', message: comment.trim(), timestamp: 'Just now' },
              ...p,
            ]);
            setComment('');
          }}
        >
          Post
        </Button>
      </div>
      <ul className="space-y-2">
        {entries.map((e) => (
          <li
            key={e.id}
            className="p-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
          >
            <div className="flex justify-between text-[11px] text-[var(--uie-text-muted)]">
              <span className="font-semibold text-[var(--uie-text-primary)]">{e.actor}</span>
              <span>{e.timestamp}</span>
            </div>
            <p className="mt-0.5 text-[var(--uie-text-secondary)]">{e.message}</p>
          </li>
        ))}
      </ul>
    </div>
  );
};

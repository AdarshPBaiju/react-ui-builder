import React, { useState } from 'react';
import { Send } from 'lucide-react';
import type { DetailActivityEvent } from '../../core/schemas/detail.schema';
import { Badge } from '../primitives/BadgeAvatar';
import { Button, EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';

export interface DetailActivityTimelineProps {
  title?: string;
  events: DetailActivityEvent[];
  allowComments?: boolean;
  onAddComment?: (text: string) => Promise<void> | void;
}

export const DetailActivityTimeline: React.FC<DetailActivityTimelineProps> = ({
  title = 'Activity & Audit Trail',
  events,
  allowComments = true,
  onAddComment,
}) => {
  const [filter, setFilter] = useState<'all' | DetailActivityEvent['category']>('all');
  const [commentText, setCommentText] = useState('');

  const filtered = filter === 'all' ? events : events.filter((e) => e.category === filter);

  const handlePost = async () => {
    const trimmed = commentText.trim();
    if (!trimmed) return;
    setCommentText('');
    await onAddComment?.(trimmed);
  };

  return (
    <div className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-4 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--uie-text-secondary)]">
          {title}
        </h3>
        <div className="flex items-center gap-1">
          {(['all', 'change', 'comment', 'workflow'] as const).map((cat) => (
            <EngineButton
              key={cat}
              aria-pressed={filter === cat}
              onClick={() => setFilter(cat)}
              className={`px-2 py-0.5 rounded-[var(--uie-radius-pill)] text-[10px] font-semibold capitalize ${
                filter === cat
                  ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                  : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
              }`}
            >
              {cat}
            </EngineButton>
          ))}
        </div>
      </div>

      <ul className="space-y-2.5">
        {filtered.map((ev) => (
          <li
            key={ev.id}
            className="p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)]/50 border border-[var(--uie-border-subtle)] space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[var(--uie-text-primary)]">{ev.actor}</span>
                <Badge tone="neutral">{ev.category}</Badge>
              </div>
              <span className="font-mono text-[10px] text-[var(--uie-text-muted)]">
                {ev.timestamp}
              </span>
            </div>
            <p className="text-[var(--uie-text-secondary)]">{ev.message}</p>
            {ev.diffs && ev.diffs.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {ev.diffs.map((d, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--uie-bg-surface)] border border-[var(--uie-border-subtle)] font-mono text-[10px]"
                  >
                    <span className="font-semibold">{d.field}:</span>
                    <span className="text-[var(--uie-danger)] line-through">
                      {String(d.before ?? '—')}
                    </span>
                    <span>→</span>
                    <span className="text-[var(--uie-success)] font-bold">
                      {String(d.after ?? '—')}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      {allowComments && onAddComment && (
        <div className="flex items-center gap-2 pt-2 border-t border-[var(--uie-border-subtle)]">
          <EngineInput
            size="xs"
            type="text"
            aria-label="Add activity comment"
            placeholder="Write a note or @mention..."
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handlePost();
              }
            }}
          />
          <Button
            size="xs"
            intent="primary"
            leftIcon={<Send className="w-3 h-3" />}
            onClick={() => void handlePost()}
          >
            Post
          </Button>
        </div>
      )}
    </div>
  );
};

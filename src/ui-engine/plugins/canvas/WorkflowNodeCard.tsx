import React from 'react';
import { Clock } from 'lucide-react';
import type { CanvasLodTier, CanvasNode } from '../../core/schemas/canvas.schema';
import { Badge } from '../../react/primitives/BadgeAvatar';
import { EngineButton } from '../../react/primitives/Button';

export interface WorkflowNodeCardProps {
  node: CanvasNode<any>;
  lodTier: CanvasLodTier;
  selected: boolean;
  dimmed?: boolean;
  onSelect: () => void;
  onStartConnect?: (nodeId: string, portId?: string) => void;
  onFinishConnect?: (nodeId: string, portId?: string) => void;
}

const STATUS_TONE: Record<string, 'neutral' | 'info' | 'warning' | 'success' | 'danger'> = {
  idle: 'neutral',
  pending: 'warning',
  running: 'info',
  approved: 'success',
  rejected: 'danger',
  skipped: 'neutral',
};

export const WorkflowNodeCard: React.FC<WorkflowNodeCardProps> = ({
  node,
  lodTier,
  selected,
  dimmed = false,
  onSelect,
  onStartConnect,
  onFinishConnect,
}) => {
  if (lodTier === 'overview') {
    return (
      <EngineButton
        aria-label={node.label}
        onClick={onSelect}
        className={`w-full h-full rounded-[var(--uie-radius-sm)] border-2 transition-opacity ${
          selected
            ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]'
            : 'border-[var(--uie-border-strong)] bg-[var(--uie-bg-surface)]'
        } ${dimmed ? 'opacity-35' : 'opacity-100'}`}
      >
        <span className="sr-only">{node.label}</span>
      </EngineButton>
    );
  }

  return (
    <div
      onClick={onSelect}
      className={`w-full h-full rounded-[var(--uie-radius-md)] border bg-[var(--uie-bg-surface)] p-2.5 flex flex-col justify-between shadow-sm cursor-pointer transition-[border-color,box-shadow,opacity,transform] duration-150 select-none ${
        selected
          ? 'border-[var(--uie-accent-primary)] ring-2 ring-[var(--uie-accent-primary)]/25'
          : 'border-[var(--uie-border-default)] hover:border-[var(--uie-accent-primary)]/60'
      } ${node.status === 'running' ? 'animate-pulse' : ''} ${dimmed ? 'opacity-40' : 'opacity-100'}`}
    >
      <div className="flex items-start justify-between gap-1.5">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--uie-text-primary)] truncate">
            {node.label}
          </div>
          {lodTier === 'detail' && node.subtitle && (
            <div className="text-[10px] text-[var(--uie-text-secondary)] truncate">
              {node.subtitle}
            </div>
          )}
        </div>
        {node.status && node.status !== 'idle' && (
          <Badge tone={STATUS_TONE[node.status] ?? 'neutral'}>{node.status}</Badge>
        )}
      </div>

      {lodTier === 'detail' && (
        <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--uie-text-muted)] pt-1 border-t border-[var(--uie-border-subtle)]/70">
          <span className="inline-flex items-center gap-1">
            {node.durationLabel && (
              <>
                <Clock className="w-2.5 h-2.5" />
                <span className="font-mono">{node.durationLabel}</span>
              </>
            )}
          </span>
          <div className="flex items-center gap-1">
            {onFinishConnect && (
              <EngineButton
                aria-label={`Connect into ${node.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onFinishConnect(node.id, 'in');
                }}
                className="px-1.5 py-0.5 rounded bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-accent-soft)] text-[9px] font-semibold"
              >
                In
              </EngineButton>
            )}
            {onStartConnect && (
              <EngineButton
                aria-label={`Connect from ${node.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onStartConnect(node.id, 'out');
                }}
                className="px-1.5 py-0.5 rounded bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-accent-soft)] text-[9px] font-semibold"
              >
                Out →
              </EngineButton>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

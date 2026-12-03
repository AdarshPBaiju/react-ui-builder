import React from 'react';
import { ChevronDown, ChevronRight, FolderTree } from 'lucide-react';
import type { CanvasLodTier, CanvasNode } from '../../core/schemas/canvas.schema';
import { Badge } from '../../react/primitives/BadgeAvatar';
import { EngineButton } from '../../react/primitives/Button';

export interface TreeNodeCardProps {
  node: CanvasNode<any>;
  lodTier: CanvasLodTier;
  selected: boolean;
  inLineage: boolean;
  dimmed: boolean;
  hasChildren: boolean;
  isCollapsed: boolean;
  descendantCount: number;
  allowCollapse?: boolean;
  onSelect: () => void;
  onToggleCollapse: () => void;
}

export const TreeNodeCard: React.FC<TreeNodeCardProps> = ({
  node,
  lodTier,
  selected,
  inLineage,
  dimmed,
  hasChildren,
  isCollapsed,
  descendantCount,
  allowCollapse = true,
  onSelect,
  onToggleCollapse,
}) => {
  if (lodTier === 'overview') {
    return (
      <EngineButton
        aria-label={node.label}
        onClick={onSelect}
        className={`w-full h-full rounded-[var(--uie-radius-sm)] border-2 transition-opacity ${
          inLineage || selected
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
      data-lineage-active={inLineage ? 'true' : undefined}
      className={`w-full h-full rounded-[var(--uie-radius-md)] border bg-[var(--uie-bg-surface)] p-2.5 flex items-center justify-between gap-2 shadow-sm cursor-pointer transition-[border-color,box-shadow,opacity,transform] duration-150 select-none ${
        selected
          ? 'border-[var(--uie-accent-primary)] ring-2 ring-[var(--uie-accent-primary)]/25'
          : inLineage
            ? 'border-[var(--uie-accent-primary)]/80 bg-[var(--uie-accent-soft)]/20'
            : 'border-[var(--uie-border-default)] hover:border-[var(--uie-accent-primary)]/60'
      } ${dimmed ? 'opacity-40' : 'opacity-100'}`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <span className="w-7 h-7 rounded-full bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-bold text-[11px] flex items-center justify-center shrink-0">
          {node.avatarText || <FolderTree className="w-3.5 h-3.5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-[var(--uie-text-primary)] truncate">
            {node.label}
          </div>
          {lodTier === 'detail' && node.subtitle && (
            <div className="text-[10px] text-[var(--uie-text-secondary)] truncate">
              {node.subtitle}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {lodTier === 'detail' && node.rollupBadge && (
          <Badge tone="info">{node.rollupBadge}</Badge>
        )}
        {hasChildren && allowCollapse && (
          <EngineButton
            aria-label={isCollapsed ? `Expand ${node.label}` : `Collapse ${node.label}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse();
            }}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[var(--uie-radius-pill)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] hover:border-[var(--uie-accent-primary)] text-[10px] font-mono font-bold text-[var(--uie-text-primary)]"
          >
            {isCollapsed ? (
              <>
                <ChevronRight className="w-3 h-3" />
                <span>+{descendantCount}</span>
              </>
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
          </EngineButton>
        )}
      </div>
    </div>
  );
};

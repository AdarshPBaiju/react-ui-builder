import React from 'react';
import { Edit3, Trash2 } from 'lucide-react';
import type { TableFormColumnSchema } from '../../core/schemas/form.schema';
import type { TableFormRowEnvelope } from '../../core/engines/table-form-engine/table-form-core';
import { Badge } from '../primitives/BadgeAvatar';
import { EngineButton, IconButton } from '../primitives/Button';

export interface MobileRowCardListProps {
  rows: TableFormRowEnvelope[];
  columns: TableFormColumnSchema[];
  errorRowIds: Set<string>;
  allowDelete?: boolean;
  onOpenRow: (rowId: string) => void;
  onDeleteRow: (rowId: string) => void;
}

export const MobileRowCardList: React.FC<MobileRowCardListProps> = ({
  rows,
  columns,
  errorRowIds,
  allowDelete = true,
  onOpenRow,
  onDeleteRow,
}) => {
  const previewCols = columns.slice(0, 3);

  return (
    <div className="space-y-2">
      {rows.map((env, idx) => {
        const hasErr = errorRowIds.has(env._rowId);
        return (
          <div
            key={env._rowId}
            className={`rounded-[var(--uie-radius-md)] border p-3 bg-[var(--uie-bg-surface)] flex items-start justify-between gap-2 ${
              hasErr
                ? 'border-[var(--uie-danger)]'
                : 'border-[var(--uie-border-default)]'
            }`}
          >
            <EngineButton
              onClick={() => onOpenRow(env._rowId)}
              className="flex-1 min-w-0 text-left space-y-1"
            >
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-bold text-[var(--uie-text-muted)]">
                  #{idx + 1}
                </span>
                {hasErr && <Badge tone="danger">Error</Badge>}
                {env._status !== 'synced' && <Badge tone="info">{env._status}</Badge>}
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                {previewCols.map((col) => (
                  <div key={col.name} className="truncate">
                    <span className="text-[var(--uie-text-muted)]">{col.label}: </span>
                    <span className="font-medium text-[var(--uie-text-primary)]">
                      {String(env.data[col.name] ?? '—')}
                    </span>
                  </div>
                ))}
              </div>
            </EngineButton>

            <div className="flex items-center gap-1 shrink-0">
              <IconButton
                ariaLabel={`Edit row ${idx + 1}`}
                size="xs"
                variant="ghost"
                intent="primary"
                icon={<Edit3 className="w-3.5 h-3.5" />}
                onClick={() => onOpenRow(env._rowId)}
              />
              {allowDelete && (
                <IconButton
                  ariaLabel={`Delete row ${idx + 1}`}
                  size="xs"
                  variant="ghost"
                  intent="danger"
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => onDeleteRow(env._rowId)}
                />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

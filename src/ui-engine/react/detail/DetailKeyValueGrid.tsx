import React, { useState } from 'react';
import { Check, Copy, Eye, EyeOff, Pencil, X } from 'lucide-react';
import type { DetailKeyValueItem } from '../../core/schemas/detail.schema';
import type { PermissionContext } from '../../core/schemas/expression.types';
import { evaluatePermission } from '../../core/engines/rule-engine/permissions';
import { formatDetailScalar } from '../../core/engines/detail-engine/detail-utils';
import { Badge } from '../primitives/BadgeAvatar';
import { IconButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';

export interface DetailKeyValueGridProps {
  title?: string;
  columns?: 1 | 2 | 3;
  items: DetailKeyValueItem[];
  record: Record<string, unknown>;
  enableInlineEdit?: boolean;
  permCtx?: PermissionContext;
  onInlinePatch?: (key: string, nextVal: unknown) => Promise<void> | void;
  onAuditReveal?: (key: string) => void;
}

export const DetailKeyValueGrid: React.FC<DetailKeyValueGridProps> = ({
  title,
  columns = 2,
  items,
  record,
  enableInlineEdit = false,
  permCtx,
  onInlinePatch,
  onAuditReveal,
}) => {
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [draftVal, setDraftVal] = useState('');
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(() => new Set());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const colsCls =
    columns === 3
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : columns === 1
        ? 'grid-cols-1'
        : 'grid-cols-1 sm:grid-cols-2';

  const commitInline = async (key: string) => {
    setEditingKey(null);
    await onInlinePatch?.(key, draftVal);
  };

  return (
    <div className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-4 space-y-3">
      {title && (
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--uie-text-secondary)]">
          {title}
        </h3>
      )}

      <div className={`grid ${colsCls} gap-x-5 gap-y-3`}>
        {items.map((item) => {
          if (item.permissions && permCtx && evaluatePermission(item.permissions, permCtx) === 'hidden') {
            return null;
          }
          const raw = record[item.key];
          const isRevealed = revealedKeys.has(item.key);
          const formatted = formatDetailScalar(raw, item.format ?? 'text', item.emptyValue ?? '—', isRevealed);
          const isEditing = editingKey === item.key;
          const canEdit =
            enableInlineEdit &&
            item.inlineEditable !== false &&
            (!item.permissions || !permCtx || evaluatePermission(item.permissions, permCtx) === 'editable');

          return (
            <div key={item.key} className="space-y-0.5 min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--uie-text-muted)]">
                {item.label ?? item.key}
              </div>

              {isEditing ? (
                <div className="flex items-center gap-1">
                  <EngineInput
                    size="xs"
                    autoFocus
                    aria-label={`Edit ${item.label ?? item.key}`}
                    value={draftVal}
                    onChange={(e) => setDraftVal(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void commitInline(item.key);
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        setEditingKey(null);
                      }
                    }}
                  />
                  <IconButton
                    ariaLabel="Save inline field"
                    size="xs"
                    variant="solid"
                    intent="primary"
                    icon={<Check className="w-3 h-3" />}
                    onClick={() => void commitInline(item.key)}
                  />
                  <IconButton
                    ariaLabel="Cancel inline edit"
                    size="xs"
                    variant="ghost"
                    intent="neutral"
                    icon={<X className="w-3 h-3" />}
                    onClick={() => setEditingKey(null)}
                  />
                </div>
              ) : (
                <div className="flex items-center gap-1.5 min-w-0 group">
                  {item.format === 'badge' ? (
                    <Badge tone="info">{formatted}</Badge>
                  ) : (
                    <span className="text-sm font-medium text-[var(--uie-text-primary)] truncate">
                      {formatted}
                    </span>
                  )}

                  {item.auditReveal && item.format === 'masked' && (
                    <IconButton
                      ariaLabel={isRevealed ? `Hide ${item.label ?? item.key}` : `Reveal ${item.label ?? item.key}`}
                      size="xs"
                      variant="ghost"
                      intent="neutral"
                      icon={isRevealed ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      onClick={() => {
                        setRevealedKeys((prev) => {
                          const next = new Set(prev);
                          if (next.has(item.key)) next.delete(item.key);
                          else {
                            next.add(item.key);
                            onAuditReveal?.(item.key);
                          }
                          return next;
                        });
                      }}
                    />
                  )}

                  {item.copyable && raw !== undefined && raw !== null && raw !== '' && (
                    <IconButton
                      ariaLabel={`Copy ${item.label ?? item.key}`}
                      size="xs"
                      variant="ghost"
                      intent="neutral"
                      icon={copiedKey === item.key ? <Check className="w-3 h-3 text-[var(--uie-success)]" /> : <Copy className="w-3 h-3" />}
                      onClick={() => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                          void navigator.clipboard.writeText(String(raw));
                        }
                        setCopiedKey(item.key);
                        setTimeout(() => setCopiedKey(null), 1200);
                      }}
                    />
                  )}

                  {canEdit && onInlinePatch && (
                    <IconButton
                      ariaLabel={`Edit ${item.label ?? item.key}`}
                      size="xs"
                      variant="ghost"
                      intent="primary"
                      icon={<Pencil className="w-3 h-3" />}
                      onClick={() => {
                        setDraftVal(raw === undefined || raw === null ? '' : String(raw));
                        setEditingKey(item.key);
                      }}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

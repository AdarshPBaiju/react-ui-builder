import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  Lock,
  MoreHorizontal,
  RotateCcw,
} from 'lucide-react';
import type { PermissionContext } from '../../core/schemas/expression.types';
import type { TreeListSchema, TreeNodeItem } from '../../core/schemas/tree-list.schema';
import type { FlatTreeRow } from '../../core/engines/tree-list-engine/tree-list-store';
import {
  evaluateTreeNodeActions,
  resolveTreeNodeIcon,
} from '../../core/engines/tree-list-engine/icon-action-resolver';
import { Badge } from '../primitives/BadgeAvatar';
import { EngineButton, IconButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { DropdownMenu, type MenuItemConfig } from '../primitives/Menu';

export interface TreeNodeRowProps<TData = Record<string, unknown>> {
  flatRow: FlatTreeRow<TData>;
  schema: TreeListSchema<TData>;
  selected: boolean;
  isRenaming: boolean;
  permCtx?: PermissionContext;
  iconRenderer?: (iconKey: string, node: TreeNodeItem<TData>, state: { expanded: boolean }) => React.ReactNode;
  onSelect: (e: React.MouseEvent) => void;
  onToggleExpand: () => void;
  onStartRename: () => void;
  onCommitRename: (nextLabel: string) => void;
  onCancelRename: () => void;
  onDragStartRow?: (e: React.DragEvent) => void;
  onDropOnRow?: (e: React.DragEvent) => void;
}

const DEFAULT_ICON_MAP: Record<string, React.ReactNode> = {
  folder: <Folder className="w-4 h-4 text-[var(--uie-warning)]" />,
  'folder-open': <FolderOpen className="w-4 h-4 text-[var(--uie-warning)]" />,
  pdf: <FileText className="w-4 h-4 text-[var(--uie-danger)]" />,
  spreadsheet: <FileSpreadsheet className="w-4 h-4 text-[var(--uie-success)]" />,
  image: <ImageIcon className="w-4 h-4 text-[var(--uie-info)]" />,
  lock: <Lock className="w-4 h-4 text-[var(--uie-text-muted)]" />,
  file: <FileText className="w-4 h-4 text-[var(--uie-text-secondary)]" />,
};

export function TreeNodeRow<TData = Record<string, unknown>>({
  flatRow,
  schema,
  selected,
  isRenaming,
  permCtx,
  iconRenderer,
  onSelect,
  onToggleExpand,
  onStartRename,
  onCommitRename,
  onCancelRename,
  onDragStartRow,
  onDropOnRow,
}: TreeNodeRowProps<TData>) {
  const { node, depth, isExpandable, isExpanded, isLoading, loadError } = flatRow;
  const [renameDraft, setRenameDraft] = useState(node.label);
  const [dragOver, setDragOver] = useState(false);

  const indentPx = schema.indentPx ?? 20;
  const resolvedIcon = resolveTreeNodeIcon(node, schema, {
    expanded: isExpanded,
    loading: isLoading,
    selected,
  });

  const actions = evaluateTreeNodeActions(node, schema, permCtx);
  const inlineActions = actions.filter(
    (a) => a.action.placement === 'inline-hover' || a.action.placement === 'both'
  );
  const menuActions = actions.filter(
    (a) => !a.action.placement || a.action.placement === 'menu' || a.action.placement === 'both'
  );

  const helpers = {
    expand: () => !isExpanded && onToggleExpand(),
    startRename: onStartRename,
    refresh: () => onToggleExpand(),
  };

  const menuItems: MenuItemConfig[] = menuActions.map((a) => ({
    id: a.action.id,
    label: a.action.label,
    danger: a.action.tone === 'danger',
    disabled: a.disabled,
    onSelect: () => {
      if (a.action.effect === 'rename') {
        setRenameDraft(node.label);
        onStartRename();
      } else {
        void a.action.onAction(node, helpers);
      }
    },
  }));

  const iconEl = iconRenderer
    ? iconRenderer(resolvedIcon.iconKey, node, { expanded: isExpanded })
    : DEFAULT_ICON_MAP[resolvedIcon.iconKey] ?? DEFAULT_ICON_MAP.file;

  const isDriveTable = schema.viewMode === 'drive-table' && (schema.columns?.length ?? 0) > 0;

  return (
    <div
      role="treeitem"
      aria-expanded={isExpandable ? isExpanded : undefined}
      aria-selected={selected}
      data-tree-node-id={node.id}
      draggable={Boolean(schema.allowDragDrop && !node.locked)}
      onDragStart={onDragStartRow}
      onDragOver={(e) => {
        if (!schema.allowDragDrop) return;
        const typeAllow = schema.nodeTypes[node.nodeType]?.allowDropInto;
        if (isExpandable && typeAllow !== false) {
          e.preventDefault();
          setDragOver(true);
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        setDragOver(false);
        onDropOnRow?.(e);
      }}
      onClick={onSelect}
      onDoubleClick={() => {
        if (isExpandable) onToggleExpand();
        else schema.onLeafClick?.(node);
      }}
      className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-[var(--uie-radius-sm)] text-xs transition-colors cursor-pointer select-none ${
        selected
          ? 'bg-[var(--uie-accent-soft)]/70 text-[var(--uie-text-primary)] font-semibold'
          : 'hover:bg-[var(--uie-bg-hover)]/70 text-[var(--uie-text-primary)]'
      } ${dragOver ? 'ring-2 ring-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]/30' : ''}`}
    >
      {/* Indentation + Chevron / Leaf Spacer + Icon + Label */}
      <div
        style={{ paddingLeft: `${depth * indentPx}px` }}
        className="flex items-center gap-1.5 flex-1 min-w-0"
      >
        {isExpandable ? (
          <EngineButton
            aria-label={isExpanded ? `Collapse ${node.label}` : `Expand ${node.label}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand();
            }}
            className="w-5 h-5 inline-flex items-center justify-center rounded hover:bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] shrink-0"
          >
            {isLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--uie-accent-primary)]" />
            ) : isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </EngineButton>
        ) : (
          <span className="w-5 h-5 shrink-0" aria-hidden="true" />
        )}

        <span
          className="shrink-0 inline-flex items-center justify-center"
          style={resolvedIcon.color ? { color: resolvedIcon.color } : undefined}
        >
          {iconEl}
        </span>

        {isRenaming ? (
          <EngineInput
            size="xs"
            autoFocus
            aria-label={`Rename ${node.label}`}
            value={renameDraft}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setRenameDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onCommitRename(renameDraft);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setRenameDraft(node.label);
                onCancelRename();
              }
            }}
            onBlur={() => onCommitRename(renameDraft)}
            className="max-w-xs"
          />
        ) : (
          <span className="truncate">{node.label}</span>
        )}

        {node.locked && <Lock className="w-3 h-3 text-[var(--uie-text-muted)] shrink-0" />}
        {node.badge && <Badge tone={node.badge.tone ?? 'neutral'}>{node.badge.text}</Badge>}

        {loadError && (
          <EngineButton
            aria-label={`Retry loading ${node.label}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand();
            }}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--uie-danger-soft)] text-[var(--uie-danger)] text-[10px] font-semibold"
          >
            <RotateCcw className="w-2.5 h-2.5" />
            Retry
          </EngineButton>
        )}
      </div>

      {/* Drive-Table Metadata Columns */}
      {isDriveTable &&
        schema.columns!.map((col) => (
          <div
            key={col.id}
            style={{ width: col.width ? `${col.width}px` : '110px' }}
            className={`text-[11px] text-[var(--uie-text-secondary)] truncate shrink-0 ${
              col.align === 'right' ? 'text-right font-mono tabular-nums' : 'text-left'
            }`}
          >
            {col.accessor(node)}
          </div>
        ))}

      {/* Contextual Actions (Hover inline + Trailing Menu) */}
      <div
        className="flex items-center gap-1 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        {inlineActions.slice(0, 2).map((item) => (
          <EngineButton
            key={item.action.id}
            disabled={item.disabled}
            title={item.disabledReason ?? item.action.label}
            onClick={() => {
              if (item.action.effect === 'rename') {
                setRenameDraft(node.label);
                onStartRename();
              } else {
                void item.action.onAction(node, helpers);
              }
            }}
            className="opacity-0 group-hover:opacity-100 focus:opacity-100 px-1.5 py-0.5 rounded bg-[var(--uie-bg-surface)] border border-[var(--uie-border-subtle)] text-[10px] font-semibold text-[var(--uie-text-secondary)] hover:text-[var(--uie-accent-primary)] transition-opacity"
          >
            {item.action.label}
          </EngineButton>
        ))}

        {menuItems.length > 0 && (
          <DropdownMenu
            align="right"
            items={menuItems}
            trigger={
              <IconButton
                ariaLabel={`Actions for ${node.label}`}
                size="xs"
                variant="ghost"
                intent="neutral"
                icon={<MoreHorizontal className="w-3.5 h-3.5" />}
              />
            }
          />
        )}
      </div>
    </div>
  );
}

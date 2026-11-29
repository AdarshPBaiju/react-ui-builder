import React, { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Search } from 'lucide-react';
import type { PermissionContext } from '../../core/schemas/expression.types';
import type { TreeListSchema, TreeNodeItem } from '../../core/schemas/tree-list.schema';
import { TreeListStore } from '../../core/engines/tree-list-engine/tree-list-store';
import { Badge } from '../primitives/BadgeAvatar';
import { Button } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { TreeNodeRow } from './TreeNodeRow';

export interface TreeListBlockProps<TData = Record<string, unknown>> {
  schema: TreeListSchema<TData>;
  data: Array<TreeNodeItem<TData>>;
  defaultExpandedIds?: string[];
  permCtx?: PermissionContext;
  maxHeightPx?: number;
  iconRenderer?: (iconKey: string, node: TreeNodeItem<TData>, state: { expanded: boolean }) => React.ReactNode;
}

export function TreeListBlock<TData = Record<string, unknown>>({
  schema,
  data,
  defaultExpandedIds = [],
  permCtx,
  maxHeightPx = 440,
  iconRenderer,
}: TreeListBlockProps<TData>) {
  const store = useMemo(
    () => new TreeListStore(schema, data, defaultExpandedIds),
    [schema, data]
  );
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const [windowStart, setWindowStart] = useState(0);
  const draggedIdRef = useRef<string | null>(null);

  const WINDOW_SIZE = 60;
  const isVirtualWindow = snap.visibleRows.length > WINDOW_SIZE;
  const visibleSlice = isVirtualWindow
    ? snap.visibleRows.slice(windowStart, windowStart + WINDOW_SIZE)
    : snap.visibleRows;

  return (
    <div className="rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] overflow-hidden flex flex-col">
      {/* Header Search + Columns Strip */}
      <div className="px-3 py-2 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/50 flex flex-wrap items-center justify-between gap-2">
        <EngineInput
          size="xs"
          type="text"
          aria-label="Filter tree items"
          placeholder="Search folders & items..."
          leadingIcon={<Search className="w-3 h-3" />}
          value={snap.searchQuery}
          onChange={(e) => {
            setWindowStart(0);
            store.setSearchQuery(e.target.value);
          }}
          className="w-56"
        />

        {snap.selectedIds.size > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <Badge tone="primary">{snap.selectedIds.size} selected</Badge>
            <Button size="xs" variant="ghost" intent="neutral" onClick={() => store.clearSelection()}>
              Clear
            </Button>
          </div>
        )}
      </div>

      {schema.viewMode === 'drive-table' && (schema.columns?.length ?? 0) > 0 && (
        <div className="flex items-center gap-2 px-3 py-1.5 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/30 text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
          <div className="flex-1">Name</div>
          {schema.columns!.map((col) => (
            <div
              key={col.id}
              style={{ width: col.width ? `${col.width}px` : '110px' }}
              className={col.align === 'right' ? 'text-right shrink-0' : 'text-left shrink-0'}
            >
              {col.label}
            </div>
          ))}
          <div className="w-24 text-right shrink-0">Actions</div>
        </div>
      )}

      {/* Tree Rows */}
      <div
        role="tree"
        aria-label={schema.id}
        data-uie-scrollbar="thin"
        style={{ maxHeight: `${maxHeightPx}px` }}
        className="overflow-y-auto p-1.5 space-y-0.5"
      >
        {visibleSlice.length === 0 ? (
          <div className="py-6 text-center text-xs text-[var(--uie-text-muted)]">
            No matching nodes found.
          </div>
        ) : (
          visibleSlice.map((row) => (
            <TreeNodeRow
              key={row.id}
              flatRow={row}
              schema={schema}
              selected={snap.selectedIds.has(row.id)}
              isRenaming={snap.renamingId === row.id}
              permCtx={permCtx}
              iconRenderer={iconRenderer}
              onSelect={(e) => store.selectNode(row.id, e.metaKey || e.ctrlKey)}
              onToggleExpand={() => void store.toggleExpand(row.id)}
              onStartRename={() => store.startRename(row.id)}
              onCommitRename={(label) => store.commitRename(row.id, label)}
              onCancelRename={() => store.startRename(null)}
              onDragStartRow={() => {
                draggedIdRef.current = row.id;
              }}
              onDropOnRow={(e) => {
                e.preventDefault();
                const dragId = draggedIdRef.current;
                draggedIdRef.current = null;
                if (!dragId) return;
                const moveSet = snap.selectedIds.has(dragId)
                  ? Array.from(snap.selectedIds)
                  : [dragId];
                store.moveNodes(moveSet, row.id);
              }}
            />
          ))
        )}
      </div>

      {isVirtualWindow && (
        <div className="px-3 py-1.5 border-t border-[var(--uie-border-subtle)] flex items-center justify-between text-[11px] text-[var(--uie-text-secondary)]">
          <span>
            {windowStart + 1}–{Math.min(snap.visibleRows.length, windowStart + WINDOW_SIZE)} of{' '}
            {snap.visibleRows.length} items
          </span>
          <div className="flex items-center gap-1">
            <Button
              size="xs"
              variant="outline"
              disabled={windowStart === 0}
              onClick={() => setWindowStart((s) => Math.max(0, s - WINDOW_SIZE))}
            >
              Prev
            </Button>
            <Button
              size="xs"
              variant="outline"
              disabled={windowStart + WINDOW_SIZE >= snap.visibleRows.length}
              onClick={() => setWindowStart((s) => s + WINDOW_SIZE)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

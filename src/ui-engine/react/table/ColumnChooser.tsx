import React, { useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Columns3, GripVertical, Lock, Pin, RotateCcw, Search } from 'lucide-react';
import type { TableStore } from '../../core/engines/table-engine/table-store';
import { AnchoredPopover } from '../primitives/AnchoredPopover';
import { Button, EngineButton } from '../primitives/Button';
import { EngineCheckbox, EngineInput } from '../primitives/EngineInput';

export const ColumnChooser: React.FC<{
  store: TableStore<any>;
  label?: string;
  columnOrder: string[];
  visibleColumnIds: string[];
  pinnedLeftIds: string[];
  pinnedRightIds: string[];
  actionsPinnedRight?: boolean;
  hasActionsColumn?: boolean;
  enableColumnPinning?: boolean;
}> = ({
  store,
  label,
  columnOrder,
  visibleColumnIds,
  pinnedLeftIds,
  pinnedRightIds,
  actionsPinnedRight = false,
  hasActionsColumn = false,
  enableColumnPinning = true,
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const cols = store.getPermittedColumns();

  const orderedCols = useMemo(() => {
    const map = new Map(cols.map((c) => [c.id, c]));
    const ordered = columnOrder.filter((id) => map.has(id)).map((id) => map.get(id)!);
    const remaining = cols.filter((c) => !columnOrder.includes(c.id));
    return [...ordered, ...remaining];
  }, [cols, columnOrder]);

  const filteredCols = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? orderedCols.filter((c) => c.header.toLowerCase().includes(q)) : orderedCols;
  }, [orderedCols, search]);

  const groups = useMemo(() => {
    const set = new Set<string>();
    cols.forEach((c) => {
      if (c.group) set.add(c.group);
    });
    return [...set];
  }, [cols]);

  return (
    <div data-toolbar-item="columns" ref={anchorRef} className="uie-control-trigger relative">
      <Button
        size="sm"
        variant="outline"
        intent="neutral"
        leftIcon={<Columns3 className="w-3.5 h-3.5" />}
        onClick={() => setOpen((o) => !o)}
      >
        {label ?? `Columns (${visibleColumnIds.length}/${cols.length})`}
      </Button>

      <AnchoredPopover
        open={open}
        anchorRef={anchorRef}
        align="end"
        maxHeight={480}
        className="uie-dropdown-panel w-84 p-3 space-y-2.5"
      >
        <div className="flex items-center justify-between text-xs font-semibold text-[var(--uie-text-primary)]">
          <span>
            Columns & Order ({visibleColumnIds.length}/{cols.length})
          </span>
          <div className="flex items-center gap-2">
            <EngineButton
              onClick={() => store.resetLayout()}
              className="inline-flex items-center gap-1 text-[11px] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)]"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </EngineButton>
            <EngineButton onClick={() => setOpen(false)} className="text-[var(--uie-accent-primary)]">
              Done
            </EngineButton>
          </div>
        </div>

        <EngineInput
          size="sm"
          type="text"
          value={search}
          clearable
          onClear={() => setSearch('')}
          leadingIcon={<Search className="w-3.5 h-3.5" />}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search headers…"
          className="text-xs"
        />

        <div className="flex flex-wrap gap-1.5">
          <Button size="xs" variant="soft" intent="neutral" onClick={() => store.applyColumnPreset('essential')}>
            Essential Only
          </Button>
          <Button size="xs" variant="soft" intent="neutral" onClick={() => store.applyColumnPreset('all')}>
            Show All
          </Button>
          <Button size="xs" variant="ghost" intent="neutral" onClick={() => store.applyColumnPreset('default')}>
            Default Visible
          </Button>
        </div>

        {enableColumnPinning && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[var(--uie-border-subtle)]">
            <Button size="xs" variant="soft" intent="primary" onClick={() => store.pinFirstNColumns(2)}>
              Fix First 2
            </Button>
            {hasActionsColumn && (
              <Button
                size="xs"
                variant={actionsPinnedRight ? 'solid' : 'outline'}
                intent={actionsPinnedRight ? 'primary' : 'neutral'}
                onClick={() => store.toggleActionsPin()}
              >
                {actionsPinnedRight ? 'Actions Fixed' : 'Fix Actions'}
              </Button>
            )}
            {(pinnedLeftIds.length > 0 || pinnedRightIds.length > 0 || actionsPinnedRight) && (
              <Button size="xs" variant="ghost" intent="danger" onClick={() => store.unpinAll()}>
                Unpin All
              </Button>
            )}
          </div>
        )}

        {groups.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-1 border-t border-[var(--uie-border-subtle)]">
            {groups.map((grp) => (
              <EngineButton
                key={grp}
                onClick={() => store.setColumnGroupVisibility(grp, true)}
                className="px-2 py-0.5 text-[11px] rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]"
              >
                + {grp}
              </EngineButton>
            ))}
          </div>
        )}

        <div className="uie-scroll-thin max-h-60 overflow-y-auto space-y-1 pt-1 border-t border-[var(--uie-border-subtle)]">
          {filteredCols.map((col, idx) => {
            const checked = visibleColumnIds.includes(col.id);
            const locked = Boolean(col.lockedVisible || col.hideable === false);
            const isLeft = pinnedLeftIds.includes(col.id);
            const isRight = pinnedRightIds.includes(col.id);
            const isPinned = isLeft || isRight;

            return (
              <div
                key={col.id}
                draggable={!search.trim()}
                onDragStart={() => setDraggedId(col.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (draggedId && draggedId !== col.id) {
                    store.moveColumn(draggedId, col.id);
                  }
                  setDraggedId(null);
                }}
                className="flex items-center justify-between gap-1.5 px-1.5 py-1 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-xs"
              >
                <span className="text-[var(--uie-text-muted)] cursor-grab shrink-0" title="Drag to reorder column">
                  <GripVertical className="w-3.5 h-3.5" />
                </span>
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <EngineCheckbox
                    checked={checked}
                    disabled={locked}
                    onChange={() => store.toggleColumnVisibility(col.id)}
                    ariaLabel={col.header}
                    label={<span className="truncate text-[var(--uie-text-primary)]">{col.header}</span>}
                    className="min-w-0 flex-1"
                  />
                  {locked && <Lock className="w-3 h-3 text-[var(--uie-text-muted)] shrink-0" />}
                </div>
                <div className="flex items-center gap-0.5 shrink-0">
                  <EngineButton
                    aria-label={`Move ${col.header} left`}
                    disabled={idx === 0}
                    onClick={() => store.moveColumnByOffset(col.id, -1)}
                    className="p-1 rounded-[var(--uie-radius-sm)] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] disabled:opacity-35"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </EngineButton>
                  <EngineButton
                    aria-label={`Move ${col.header} right`}
                    disabled={idx === filteredCols.length - 1}
                    onClick={() => store.moveColumnByOffset(col.id, 1)}
                    className="p-1 rounded-[var(--uie-radius-sm)] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] disabled:opacity-35"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </EngineButton>
                  {enableColumnPinning && (
                    <EngineButton
                      aria-label={`Pin ${col.header}`}
                      title={
                        isLeft
                          ? 'Pinned Left (click to pin Right)'
                          : isRight
                            ? 'Pinned Right (click to unpin)'
                            : 'Pin Left'
                      }
                      onClick={() => store.togglePin(col.id, isLeft ? 'right' : isRight ? null : 'left')}
                      className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[var(--uie-radius-sm)] text-[10px] font-mono ${
                        isPinned
                          ? 'text-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] font-bold'
                          : 'text-[var(--uie-text-muted)] hover:bg-[var(--uie-bg-hover)]'
                      }`}
                    >
                      <Pin className="w-3 h-3" />
                      {isLeft && <span>L</span>}
                      {isRight && <span>R</span>}
                    </EngineButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </AnchoredPopover>
    </div>
  );
};

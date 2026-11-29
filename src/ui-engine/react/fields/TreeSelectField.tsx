import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, Search, X } from 'lucide-react';
import { TreeEngine } from '../../core/engines/tree-engine/tree-store';
import type { FieldComponentProps } from '../providers/RegistryProvider';
import { Badge } from '../primitives/BadgeAvatar';
import { EngineButton } from '../primitives/Button';
import { EngineCheckbox, EngineInput } from '../primitives/EngineInput';
import { AnchoredPopover, isInsideFloatingPanel } from '../primitives/AnchoredPopover';

export const TreeSelectField: React.FC<FieldComponentProps & { variantClass: string; inputId: string }> = React.memo(({
  field,
  value,
  onChange,
  onBlur,
  disabled,
  readOnly,
  variantClass,
  inputId,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [, setTick] = useState(0);

  const engine = useMemo(
    () => new TreeEngine(field.selectSource?.treeNodes ?? [], field.treeCascade ?? 'cascade-both'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [field.selectSource?.treeNodes, field.treeCascade]
  );

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const selectedIds = useMemo(() => (Array.isArray(value) ? (value as string[]) : value ? [String(value)] : []), [value]);
  const flatNodes = engine.flatten(selectedIds, query);

  return (
    <div ref={rootRef} className="relative w-full">
      <EngineButton
        id={inputId}
        type="button"
        disabled={disabled || readOnly}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`${variantClass} flex items-center justify-between gap-2 text-left cursor-pointer ${
          open ? 'uie-focus-active' : ''
        }`}
      >
        <div className="flex flex-wrap gap-1 min-w-0">
          {selectedIds.length === 0 ? (
            <span className="text-[var(--uie-text-muted)]">{field.placeholder || 'Select from hierarchy…'}</span>
          ) : (
            selectedIds.slice(0, 4).map((id) => (
              <Badge key={id} tone="primary">
                {engine.getNode(id)?.label ?? id}
              </Badge>
            ))
          )}
          {selectedIds.length > 4 && <Badge tone="neutral">+{selectedIds.length - 4} more</Badge>}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {selectedIds.length > 0 && !disabled && !readOnly && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear tree selection"
              onClick={(e) => {
                e.stopPropagation();
                onChange([], { discrete: true });
                onBlur();
              }}
              className="p-0.5 rounded-full hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-muted)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-4 h-4 text-[var(--uie-text-muted)] transition-transform duration-150 ${
              open ? 'rotate-180 text-[var(--uie-accent-primary)]' : ''
            }`}
          />
        </div>
      </EngineButton>

      <AnchoredPopover
        open={open}
        anchorRef={rootRef}
        matchWidth="exact"
        maxHeight={420}
        scroll={false}
        className="uie-dropdown-panel flex flex-col p-2"
      >
          <div className="mb-2">
            <EngineInput
              size="sm"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              leadingIcon={<Search className="w-3.5 h-3.5 text-[var(--uie-text-muted)]" />}
              clearable
              onClear={() => setQuery('')}
              placeholder="Filter tree…"
              className="text-xs"
            />
          </div>
          <div className="uie-scroll-thin min-h-0 max-h-60 flex-1 overflow-y-auto space-y-0.5 pr-0.5">
            {flatNodes.length === 0 ? (
              <div className="py-5 text-center text-xs text-[var(--uie-text-muted)]">No matching hierarchy nodes.</div>
            ) : (
              flatNodes.map(({ node, depth, hasChildren, expanded, checkedState }) => (
                <div
                  key={node.id}
                  style={{ paddingInlineStart: `${depth * 18 + 6}px` }}
                  className={`flex items-center gap-1.5 py-1.5 pr-2 rounded-[var(--uie-radius-sm)] text-xs transition-colors ${
                    checkedState === 'checked'
                      ? 'bg-[var(--uie-accent-soft)]/55 font-medium'
                      : 'hover:bg-[var(--uie-bg-hover)]'
                  }`}
                >
                  {hasChildren ? (
                    <EngineButton
                      type="button"
                      aria-label={expanded ? 'Collapse branch' : 'Expand branch'}
                      onClick={async () => {
                        await engine.toggleExpand(node.id, field.selectSource?.loadChildren);
                        setTick((t) => t + 1);
                      }}
                      className="p-0.5 rounded hover:bg-[var(--uie-bg-active)] text-[var(--uie-text-muted)] cursor-pointer"
                    >
                      {engine.isBranchLoading(node.id) ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--uie-accent-primary)]" />
                      ) : expanded ? (
                        <ChevronDown className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronRight className="w-3.5 h-3.5" />
                      )}
                    </EngineButton>
                  ) : (
                    <span className="w-4" />
                  )}

                  <EngineCheckbox
                    checked={checkedState === 'checked'}
                    indeterminate={checkedState === 'indeterminate'}
                    onChange={() => {
                      const next = engine.toggleSelection(node.id, selectedIds);
                      onChange(next, { discrete: true });
                      onBlur();
                    }}
                    label={node.label}
                    className="flex-1"
                  />
                </div>
              ))
            )}
          </div>
      </AnchoredPopover>
    </div>
  );
});
TreeSelectField.displayName = 'TreeSelectField';

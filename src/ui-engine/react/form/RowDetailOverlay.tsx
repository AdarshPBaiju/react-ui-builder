import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, PanelRight, Square } from 'lucide-react';
import type { RepeaterLayoutNode } from '../../core/schemas/form.schema';
import type { OverlaySurface } from '../../core/schemas/overlay.schema';
import { RowDraftBuffer } from '../../core/engines/form-engine/row-draft-buffer';
import type { FormStore } from '../../core/engines/form-engine/form-store';
import { getByPath } from '../../core/engines/form-engine/path-utils';
import { Button, IconButton } from '../primitives/Button';
import { Badge } from '../primitives/BadgeAvatar';
import { FormLayoutList, type LayoutNavigationHandles } from './FormLayoutRenderer';

export interface RowDetailOverlayProps {
  store: FormStore;
  repeater: RepeaterLayoutNode;
  rowId: string;
  onSelectRowId: (nextRowId: string) => void;
  onClose: () => void;
}

/**
 * Renders ALL structured fields (itemLayout or all fields) for a single line item
 * inside a Modal or Side Drawer with live Drawer <-> Modal surface switching,
 * staged-apply vs live-sync, Prev/Next stepping, and Apply & Next / Apply & Add.
 */
export const RowDetailOverlay: React.FC<RowDetailOverlayProps> = ({
  store,
  repeater,
  rowId,
  onSelectRowId,
  onClose,
}) => {
  const rows = (getByPath(store.getSnapshot().values, repeater.name) as Array<Record<string, unknown>>) ?? [];
  const rowIndex = Math.max(
    0,
    rows.findIndex((r) => r._rowId === rowId)
  );
  const currentRow = rows[rowIndex];

  const cfg = repeater.rowEditor ?? {};
  const commitMode = cfg.commitMode ?? 'staged-apply';
  const [surface, setSurface] = useState<OverlaySurface>(cfg.defaultSurface ?? 'drawer-right');
  const [activeTabs, setActiveTabs] = useState<Record<string, string>>({});
  const [openAccordions, setOpenAccordions] = useState<Record<string, string[]>>({});
  const draftBuffer = useMemo(() => new RowDraftBuffer(), []);
  const [, setDraftTick] = useState(0);

  useEffect(() => {
    if (commitMode === 'staged-apply' && currentRow) {
      draftBuffer.open(repeater.name, currentRow);
      setDraftTick((t) => t + 1);
    }
  }, [commitMode, currentRow, draftBuffer, repeater.name, rowId]);

  if (!currentRow) return null;

  const isModal = surface === 'modal';
  const layoutNodes =
    repeater.itemLayout && repeater.itemLayout.length > 0
      ? repeater.itemLayout
      : repeater.fields;

  const nav: LayoutNavigationHandles = {
    activeTabs,
    setActiveTab: (tid, id) => setActiveTabs((p) => ({ ...p, [tid]: id })),
    openAccordions,
    setOpenAccordions: (aid, ids) => setOpenAccordions((p) => ({ ...p, [aid]: ids })),
  };

  const applyCommitted = () => {
    if (commitMode === 'staged-apply') {
      const committed = draftBuffer.commit();
      if (committed) {
        store.replaceRepeaterRowById(repeater.name, rowId, committed);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[80]">
      <div className="fixed inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        className={
          isModal
            ? 'fixed inset-0 flex items-center justify-center p-4'
            : 'fixed inset-y-0 right-0 flex'
        }
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${repeater.label} Line #${rowIndex + 1}`}
          style={{
            width: isModal ? 'min(92vw, 820px)' : 'min(94vw, 640px)',
            maxHeight: isModal ? '90vh' : '100vh',
            height: isModal ? 'auto' : '100vh',
          }}
          className="relative flex flex-col bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] border border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)] rounded-[var(--uie-radius-md)] overflow-hidden"
        >
          <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)]">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">
                {repeater.label} · Line #{rowIndex + 1}
              </h3>
              <Badge tone="neutral">{commitMode}</Badge>
            </div>

            <div className="flex items-center gap-1.5">
              {cfg.allowUserSurfaceSwitch !== false && (
                <Button
                  size="xs"
                  variant="outline"
                  intent="neutral"
                  leftIcon={isModal ? <PanelRight className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                  onClick={() => setSurface((s) => (s === 'modal' ? 'drawer-right' : 'modal'))}
                >
                  {isModal ? 'Switch to Drawer' : 'Switch to Modal'}
                </Button>
              )}

              {cfg.enableRowStepping !== false && (
                <>
                  <IconButton
                    ariaLabel="Previous row"
                    size="xs"
                    variant="outline"
                    intent="neutral"
                    disabled={rowIndex <= 0}
                    icon={<ChevronLeft className="w-3.5 h-3.5" />}
                    onClick={() => onSelectRowId(String(rows[rowIndex - 1]._rowId))}
                  />
                  <IconButton
                    ariaLabel="Next row"
                    size="xs"
                    variant="outline"
                    intent="neutral"
                    disabled={rowIndex >= rows.length - 1}
                    icon={<ChevronRight className="w-3.5 h-3.5" />}
                    onClick={() => onSelectRowId(String(rows[rowIndex + 1]._rowId))}
                  />
                </>
              )}
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-4">
            <div className="uie-grid" style={{ '--uie-grid-cols': 12 } as React.CSSProperties}>
              <FormLayoutList
                nodes={layoutNodes}
                store={store}
                prefix={`${repeater.name}.${rowId}`}
                row={currentRow}
                nav={nav}
              />
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)]">
            <Button
              size="sm"
              variant="ghost"
              intent="neutral"
              onClick={() => {
                draftBuffer.discard();
                onClose();
              }}
            >
              Cancel
            </Button>

            <div className="flex items-center gap-2">
              {rowIndex < rows.length - 1 && (
                <Button
                  size="sm"
                  variant="outline"
                  intent="neutral"
                  onClick={() => {
                    applyCommitted();
                    onSelectRowId(String(rows[rowIndex + 1]._rowId));
                  }}
                >
                  Apply & Next Row
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => {
                  applyCommitted();
                  onClose();
                }}
              >
                Apply & Close
              </Button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};

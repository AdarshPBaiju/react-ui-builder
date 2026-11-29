import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Edit3, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useUIControl } from '../../react/providers/UIControlProvider';
import { Button, IconButton } from '../../react/primitives/Button';
import { Card } from '../../react/primitives/SurfacePrimitives';

export interface DashboardWidgetItem {
  id: string;
  title: string;
  colSpan: number; // 1..12
  minW?: number;
  staticLocked?: boolean;
  render: () => React.ReactNode;
}

export const DashboardCanvas: React.FC<{
  initialWidgets: DashboardWidgetItem[];
  catalogWidgets?: DashboardWidgetItem[];
}> = ({ initialWidgets, catalogWidgets = [] }) => {
  const { resolved } = useUIControl();
  const [widgets, setWidgets] = useState<DashboardWidgetItem[]>(initialWidgets);
  const [editMode, setEditMode] = useState(false);

  const moveWidget = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= widgets.length) return;
    const next = [...widgets];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setWidgets(next);
  };

  const resizeWidget = (id: string, deltaCols: number) => {
    setWidgets((prev) =>
      prev.map((w) =>
        w.id === id
          ? { ...w, colSpan: Math.min(12, Math.max(w.minW ?? 3, w.colSpan + deltaCols)) }
          : w
      )
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-[var(--uie-text-secondary)]">
          {editMode ? 'Edit Mode active — reorder, resize, or add widgets.' : 'Live Executive Dashboard'}
        </div>
        {resolved.dashboard.allowUserCustomization && (
          <div className="flex items-center gap-2">
            {editMode && (
              <Button
                size="xs"
                variant="ghost"
                intent="neutral"
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => setWidgets(initialWidgets)}
              >
                Reset Default
              </Button>
            )}
            <Button
              size="sm"
              variant={editMode ? 'solid' : 'outline'}
              intent={editMode ? 'primary' : 'neutral'}
              leftIcon={<Edit3 className="w-3.5 h-3.5" />}
              onClick={() => setEditMode((e) => !e)}
            >
              {editMode ? 'Done Editing' : 'Customize Dashboard'}
            </Button>
          </div>
        )}
      </div>

      {editMode && catalogWidgets.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-[var(--uie-radius-sm)] border border-dashed border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] text-xs">
          <span className="font-medium text-[var(--uie-text-secondary)]">Catalog:</span>
          {catalogWidgets
            .filter((cw) => !widgets.some((w) => w.id === cw.id))
            .map((cw) => (
              <Button
                key={cw.id}
                size="xs"
                variant="soft"
                leftIcon={<Plus className="w-3 h-3" />}
                onClick={() => setWidgets((prev) => [...prev, cw])}
              >
                {cw.title}
              </Button>
            ))}
        </div>
      )}

      <div
        className="uie-grid"
        style={{ '--uie-grid-cols': 12, '--uie-grid-align': 'stretch' } as React.CSSProperties}
      >
        {widgets.map((w, idx) => (
          <div
            key={w.id}
            className="uie-grid-item uie-container-scope"
            style={{ '--uie-col-span': w.colSpan } as React.CSSProperties}
          >
            <Card
              className="h-full flex flex-col"
              title={w.title}
              headerActions={
                editMode ? (
                  <div className="flex items-center gap-1">
                    <Button size="xs" variant="ghost" intent="neutral" onClick={() => resizeWidget(w.id, -2)}>
                      −W
                    </Button>
                    <Button size="xs" variant="ghost" intent="neutral" onClick={() => resizeWidget(w.id, 2)}>
                      +W
                    </Button>
                    <IconButton
                      ariaLabel="Move up"
                      size="xs"
                      variant="ghost"
                      intent="neutral"
                      icon={<ArrowUp className="w-3 h-3" />}
                      onClick={() => moveWidget(idx, -1)}
                    />
                    <IconButton
                      ariaLabel="Move down"
                      size="xs"
                      variant="ghost"
                      intent="neutral"
                      icon={<ArrowDown className="w-3 h-3" />}
                      onClick={() => moveWidget(idx, 1)}
                    />
                    {!w.staticLocked && (
                      <IconButton
                        ariaLabel="Remove widget"
                        size="xs"
                        variant="ghost"
                        intent="danger"
                        icon={<Trash2 className="w-3 h-3" />}
                        onClick={() => setWidgets((prev) => prev.filter((item) => item.id !== w.id))}
                      />
                    )}
                  </div>
                ) : undefined
              }
            >
              {w.render()}
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
};

export default DashboardCanvas;

import React, { useMemo } from 'react';
import type { CanvasNode, CanvasSchema } from '../../core/schemas/canvas.schema';
import { FormStore } from '../../core/engines/form-engine/form-store';
import { FormRenderer } from '../../react/form/FormRenderer';
import { SideDrawer } from '../../react/overlays/SideDrawer';
import { EngineInput } from '../../react/primitives/EngineInput';
import { StyledSelect } from '../../react/primitives/StyledSelect';

export interface CanvasInspectorDrawerProps {
  open: boolean;
  node: CanvasNode<any> | null;
  schema: CanvasSchema<any>;
  onClose: () => void;
  onUpdateNode: (nodeId: string, patch: Partial<CanvasNode<any>>) => void;
}

export const CanvasInspectorDrawer: React.FC<CanvasInspectorDrawerProps> = ({
  open,
  node,
  schema,
  onClose,
  onUpdateNode,
}) => {
  const customInspectorSchema =
    node?.type && schema.nodeTypes?.[node.type]?.inspectorSchema;

  const inspectorStore = useMemo(() => {
    if (!customInspectorSchema || !node) return null;
    return new FormStore({
      ...customInspectorSchema,
      initialValues: { label: node.label, ...(node.data ?? {}) },
    });
  }, [customInspectorSchema, node]);

  return (
    <SideDrawer
      open={open && Boolean(node)}
      onClose={onClose}
      side="right"
      size="sm"
      title={node ? `Inspect: ${node.label}` : 'Inspector'}
      subtitle={node?.id}
    >
      {node &&
        (customInspectorSchema && inspectorStore ? (
          <FormRenderer
            schema={customInspectorSchema}
            store={inspectorStore}
            onSubmit={(vals) => {
              onUpdateNode(node.id, {
                label: typeof vals.label === 'string' ? vals.label : node.label,
                data: { ...(node.data ?? {}), ...vals },
              });
              onClose();
            }}
          />
        ) : (
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-[var(--uie-text-secondary)] mb-1">
                Label
              </label>
              <EngineInput
                size="sm"
                aria-label="Node label"
                value={node.label}
                onChange={(e) => onUpdateNode(node.id, { label: e.target.value })}
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--uie-text-secondary)] mb-1">
                Subtitle / Role
              </label>
              <EngineInput
                size="sm"
                aria-label="Node subtitle"
                value={node.subtitle ?? ''}
                onChange={(e) => onUpdateNode(node.id, { subtitle: e.target.value || undefined })}
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--uie-text-secondary)] mb-1">
                Status
              </label>
              <StyledSelect
                size="sm"
                ariaLabel="Node status"
                value={node.status ?? 'idle'}
                options={[
                  { value: 'idle', label: 'Idle' },
                  { value: 'pending', label: 'Pending' },
                  { value: 'running', label: 'Running' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'rejected', label: 'Rejected' },
                  { value: 'skipped', label: 'Skipped' },
                ]}
                onChange={(val) =>
                  onUpdateNode(node.id, { status: val as CanvasNode['status'] })
                }
              />
            </div>
          </div>
        ))}
    </SideDrawer>
  );
};

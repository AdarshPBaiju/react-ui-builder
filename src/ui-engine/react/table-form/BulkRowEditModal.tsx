import React, { useState } from 'react';
import type { TableFormColumnSchema } from '../../core/schemas/form.schema';
import { Button } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { StyledSelect } from '../primitives/StyledSelect';
import { ModalDialog } from '../overlays/ModalDialog';

export interface BulkRowEditModalProps {
  open: boolean;
  selectedCount: number;
  columns: TableFormColumnSchema[];
  onClose: () => void;
  onApply: (patch: Record<string, unknown>) => void;
}

export const BulkRowEditModal: React.FC<BulkRowEditModalProps> = ({
  open,
  selectedCount,
  columns,
  onClose,
  onApply,
}) => {
  const editableCols = columns.filter((c) => c.allowBulkEdit !== false && !c.compute);
  const [colName, setColName] = useState<string>(editableCols[0]?.name ?? '');
  const [draftVal, setDraftVal] = useState<string>('');

  const selectedCol = editableCols.find((c) => c.name === colName) ?? editableCols[0];

  const handleApply = () => {
    if (!selectedCol) return;
    let parsed: unknown = draftVal;
    if (selectedCol.type === 'number' || selectedCol.type === 'currency') {
      parsed = draftVal.trim() === '' ? '' : Number(draftVal);
    }
    onApply({ [selectedCol.name]: parsed });
    setDraftVal('');
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      size="sm"
      title={`Bulk Edit ${selectedCount} Selected Rows`}
      subtitle="Applied as one atomic undoable update"
      footer={
        <>
          <Button size="sm" variant="ghost" intent="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" intent="primary" onClick={handleApply} disabled={!selectedCol}>
            Apply to {selectedCount} Rows
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-xs">
        <div>
          <label className="block font-semibold text-[var(--uie-text-secondary)] mb-1">
            Target Column
          </label>
          <StyledSelect
            ariaLabel="Bulk edit column"
            size="sm"
            value={colName}
            options={editableCols.map((c) => ({ label: c.label, value: c.name }))}
            onChange={(val) => {
              setColName(String(val));
              setDraftVal('');
            }}
          />
        </div>

        {selectedCol && (
          <div>
            <label className="block font-semibold text-[var(--uie-text-secondary)] mb-1">
              New Value ({selectedCol.label})
            </label>
            {selectedCol.options && selectedCol.options.length > 0 ? (
              <StyledSelect
                ariaLabel="Bulk edit value"
                size="sm"
                value={draftVal}
                options={selectedCol.options.map((o) => ({ label: o.label, value: String(o.value) }))}
                onChange={(v) => setDraftVal(String(v))}
              />
            ) : (
              <EngineInput
                size="sm"
                type={selectedCol.type === 'number' || selectedCol.type === 'currency' ? 'number' : 'text'}
                aria-label="Bulk edit value"
                placeholder={`Enter ${selectedCol.label.toLowerCase()}...`}
                value={draftVal}
                onChange={(e) => setDraftVal(e.target.value)}
              />
            )}
          </div>
        )}
      </div>
    </ModalDialog>
  );
};

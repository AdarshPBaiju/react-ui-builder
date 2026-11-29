import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import type { FieldNode } from '../../core/schemas/form.schema';
import { parseClipboardGrid } from '../../core/engines/form-engine/clipboard-grid';
import { Button } from '../primitives/Button';
import { EngineTextarea } from '../primitives/EngineInput';
import { ModalDialog } from './ModalDialog';

export const ImportWizardModal: React.FC<{
  open: boolean;
  targetFields: FieldNode[];
  onImportRows: (rows: Array<Record<string, unknown>>) => void;
  onClose: () => void;
}> = ({ open, targetFields, onImportRows, onClose }) => {
  const [rawCsv, setRawCsv] = useState('');
  const previewRows = parseClipboardGrid(rawCsv, targetFields);

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      size="lg"
      zIndex={95}
      ariaLabel="Bulk Import Wizard"
      title="Bulk CSV / Excel Importer"
      subtitle={`Columns: ${targetFields.map((f) => f.label).join(' · ')}`}
      footer={
        <>
          <Button size="sm" variant="ghost" intent="neutral" onClick={onClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={previewRows.length === 0}
            onClick={() => {
              onImportRows(previewRows);
              onClose();
            }}
          >
            Import {previewRows.length} Row(s)
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <EngineTextarea
          size="sm"
          rows={6}
          value={rawCsv}
          onChange={(e) => setRawCsv(e.target.value)}
          placeholder="Paste TSV/CSV rows here or upload a CSV file…"
          className="font-mono text-xs"
        />

        <div className="flex items-center justify-between text-xs">
          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--uie-accent-primary)] font-medium">
            <Upload className="w-3.5 h-3.5" />
            <span>Load .csv file</span>
            <input
              type="file"
              accept=".csv,.tsv,.txt"
              className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) setRawCsv(await file.text());
              }}
            />
          </label>
          <span className="text-[var(--uie-text-secondary)]">Parsed {previewRows.length} row(s)</span>
        </div>
      </div>
    </ModalDialog>
  );
};

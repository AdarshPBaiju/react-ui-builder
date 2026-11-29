import React, { useState } from 'react';
import { Barcode, Download, Filter, Plus, Search, Undo2 } from 'lucide-react';
import { Button, EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';

export type TableFormTriageFilter = 'all' | 'errors' | 'modified';

export interface TableFormToolbarProps {
  title?: string;
  totalCount: number;
  errorCount: number;
  modifiedCount: number;
  triageFilter: TableFormTriageFilter;
  onChangeTriage: (filter: TableFormTriageFilter) => void;
  searchQuery: string;
  onChangeSearch: (q: string) => void;
  enableQuickScanBar?: boolean;
  onQuickScanSubmit?: (code: string) => void;
  enableErrorAndDirtyFilters?: boolean;
  allowAddRow?: boolean;
  canUndo?: boolean;
  onAddRow: () => void;
  onUndo?: () => void;
  onCopyTsv?: () => void;
}

export const TableFormToolbar: React.FC<TableFormToolbarProps> = ({
  title,
  totalCount,
  errorCount,
  modifiedCount,
  triageFilter,
  onChangeTriage,
  searchQuery,
  onChangeSearch,
  enableQuickScanBar = false,
  onQuickScanSubmit,
  enableErrorAndDirtyFilters = true,
  allowAddRow = true,
  canUndo = false,
  onAddRow,
  onUndo,
  onCopyTsv,
}) => {
  const [scanText, setScanText] = useState('');

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
      <div className="flex flex-wrap items-center gap-2">
        {title && (
          <span className="text-sm font-bold text-[var(--uie-text-primary)]">{title}</span>
        )}

        {enableErrorAndDirtyFilters && (
          <div className="inline-flex items-center gap-1 rounded-[var(--uie-radius-pill)] bg-[var(--uie-bg-subtle)] p-0.5 border border-[var(--uie-border-subtle)] text-[11px]">
            <EngineButton
              aria-pressed={triageFilter === 'all'}
              onClick={() => onChangeTriage('all')}
              className={`px-2 py-0.5 rounded-[var(--uie-radius-pill)] font-semibold ${
                triageFilter === 'all'
                  ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] shadow-xs'
                  : 'text-[var(--uie-text-muted)]'
              }`}
            >
              All ({totalCount})
            </EngineButton>
            {errorCount > 0 && (
              <EngineButton
                aria-pressed={triageFilter === 'errors'}
                onClick={() => onChangeTriage('errors')}
                className={`px-2 py-0.5 rounded-[var(--uie-radius-pill)] font-semibold inline-flex items-center gap-1 ${
                  triageFilter === 'errors'
                    ? 'bg-[var(--uie-danger)] text-[var(--uie-on-danger)]'
                    : 'text-[var(--uie-danger)]'
                }`}
              >
                <Filter className="w-3 h-3" />
                Errors ({errorCount})
              </EngineButton>
            )}
            {modifiedCount > 0 && (
              <EngineButton
                aria-pressed={triageFilter === 'modified'}
                onClick={() => onChangeTriage('modified')}
                className={`px-2 py-0.5 rounded-[var(--uie-radius-pill)] font-semibold ${
                  triageFilter === 'modified'
                    ? 'bg-[var(--uie-warning)] text-[var(--uie-on-warning)]'
                    : 'text-[var(--uie-warning)]'
                }`}
              >
                Modified ({modifiedCount})
              </EngineButton>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {enableQuickScanBar && onQuickScanSubmit && (
          <div className="inline-flex items-center gap-1">
            <EngineInput
              size="xs"
              type="text"
              aria-label="Quick scan SKU or code"
              placeholder="Scan / enter SKU + Enter"
              leadingIcon={<Barcode className="w-3.5 h-3.5" />}
              value={scanText}
              onChange={(e) => setScanText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && scanText.trim()) {
                  e.preventDefault();
                  onQuickScanSubmit(scanText.trim());
                  setScanText('');
                }
              }}
              className="w-44"
            />
          </div>
        )}

        <EngineInput
          size="xs"
          type="text"
          aria-label="Search grid rows"
          placeholder="Search grid..."
          leadingIcon={<Search className="w-3 h-3" />}
          value={searchQuery}
          onChange={(e) => onChangeSearch(e.target.value)}
          className="w-36"
        />

        {canUndo && onUndo && (
          <Button
            size="xs"
            variant="ghost"
            intent="neutral"
            leftIcon={<Undo2 className="w-3.5 h-3.5" />}
            onClick={onUndo}
          >
            Undo
          </Button>
        )}

        {onCopyTsv && (
          <Button
            size="xs"
            variant="outline"
            intent="neutral"
            leftIcon={<Download className="w-3.5 h-3.5" />}
            onClick={onCopyTsv}
          >
            Copy TSV
          </Button>
        )}

        {allowAddRow && (
          <Button
            size="xs"
            variant="soft"
            intent="primary"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={onAddRow}
          >
            Add Row
          </Button>
        )}
      </div>
    </div>
  );
};

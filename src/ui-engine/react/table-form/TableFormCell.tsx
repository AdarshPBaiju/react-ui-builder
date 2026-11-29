import React from 'react';
import { ArrowDownToLine } from 'lucide-react';
import type { TableFormColumnSchema } from '../../core/schemas/form.schema';
import { EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { StyledSelect } from '../primitives/StyledSelect';

export interface TableFormCellProps {
  rowId: string;
  rowIdx: number;
  colIdx: number;
  column: TableFormColumnSchema;
  value: unknown;
  isEditing: boolean;
  isFocused: boolean;
  hasError?: boolean;
  isDisabled?: boolean;
  excludedSiblingValues?: Set<string | number>;
  enableDragFill?: boolean;
  onActivate: () => void;
  onChange: (nextVal: unknown) => void;
  onKeyNavigate: (e: React.KeyboardEvent, rowIdx: number, colIdx: number) => void;
  onDragFillDown?: (rowIdx: number, colName: string) => void;
}

export const TableFormCell: React.FC<TableFormCellProps> = React.memo(
  ({
    rowId,
    rowIdx,
    colIdx,
    column,
    value,
    isEditing,
    isFocused,
    hasError = false,
    isDisabled = false,
    excludedSiblingValues,
    enableDragFill = false,
    onActivate,
    onChange,
    onKeyNavigate,
    onDragFillDown,
  }) => {
    const isComputed = Boolean(column.compute);
    const displayStr =
      value === undefined || value === null || value === ''
        ? '—'
        : column.options
          ? column.options.find((o) => String(o.value) === String(value))?.label ?? String(value)
          : String(value);

    const alignCls =
      column.align === 'right' || column.type === 'number' || column.type === 'currency'
        ? 'text-right font-mono tabular-nums'
        : column.align === 'center'
          ? 'text-center'
          : 'text-left';

    if (!isEditing || isComputed || isDisabled) {
      return (
        <div
          role="gridcell"
          data-cell-coord={`${rowIdx}:${colIdx}`}
          tabIndex={isDisabled ? -1 : 0}
          onClick={() => !isDisabled && !isComputed && onActivate()}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === 'F2') && !isDisabled && !isComputed) {
              e.preventDefault();
              onActivate();
              return;
            }
            onKeyNavigate(e, rowIdx, colIdx);
          }}
          className={`relative group/cell min-h-[30px] px-2 py-1 flex items-center justify-between gap-1 text-xs rounded-[var(--uie-radius-sm)] outline-none transition-colors ${
            !isDisabled && !isComputed ? 'cursor-text hover:bg-[var(--uie-bg-hover)]/70' : ''
          } ${isFocused ? 'ring-1 ring-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]/25' : ''} ${
            hasError ? 'ring-1 ring-[var(--uie-danger)] bg-[var(--uie-danger-soft)]/30' : ''
          }`}
        >
          <span
            className={`flex-1 truncate ${alignCls} ${
              value === undefined || value === null || value === ''
                ? 'text-[var(--uie-text-muted)]'
                : 'text-[var(--uie-text-primary)]'
            }`}
          >
            {displayStr}
          </span>

          {enableDragFill && column.allowDragFill !== false && !isComputed && !isDisabled && onDragFillDown && (
            <EngineButton
              tabIndex={-1}
              aria-label={`Fill down ${column.label} from row ${rowIdx + 1}`}
              title="Fill value down to remaining rows"
              onClick={(e) => {
                e.stopPropagation();
                onDragFillDown(rowIdx, column.name);
              }}
              className="opacity-0 group-hover/cell:opacity-100 focus:opacity-100 p-0.5 rounded bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-primary)] hover:text-[var(--uie-on-accent)] shrink-0"
            >
              <ArrowDownToLine className="w-3 h-3" />
            </EngineButton>
          )}
        </div>
      );
    }

    if (column.options && column.options.length > 0) {
      const filteredOpts = excludedSiblingValues
        ? column.options.map((o) => ({
            label: o.label,
            value: String(o.value),
            disabled: o.disabled || (excludedSiblingValues.has(o.value) && String(o.value) !== String(value ?? '')),
          }))
        : column.options.map((o) => ({ label: o.label, value: String(o.value), disabled: o.disabled }));

      return (
        <div role="gridcell" data-cell-coord={`${rowIdx}:${colIdx}`} className="min-w-0">
          <StyledSelect
            size="xs"
            ariaLabel={`${column.label} row ${rowIdx + 1}`}
            value={value !== undefined && value !== null ? String(value) : ''}
            options={filteredOpts}
            onChange={(next) => onChange(next)}
          />
        </div>
      );
    }

    const isNumeric = column.type === 'number' || column.type === 'currency' || column.type === 'slider';

    return (
      <div
        role="gridcell"
        data-cell-coord={`${rowIdx}:${colIdx}`}
        className="relative group/cell min-w-0"
      >
        <EngineInput
          id={`tf-${rowId}-${column.name}`}
          size="xs"
          type={isNumeric ? 'number' : column.type === 'date' ? 'date' : 'text'}
          aria-label={`${column.label} row ${rowIdx + 1}`}
          step={column.step}
          placeholder={column.placeholder}
          error={hasError}
          value={value === undefined || value === null ? '' : String(value)}
          onChange={(e) => {
            const raw = e.target.value;
            if (isNumeric) {
              onChange(raw === '' ? '' : Number(raw));
            } else {
              onChange(raw);
            }
          }}
          onKeyDown={(e) => onKeyNavigate(e, rowIdx, colIdx)}
          className={isNumeric ? 'font-mono text-right tabular-nums' : 'text-xs'}
        />
      </div>
    );
  }
);

TableFormCell.displayName = 'TableFormCell';

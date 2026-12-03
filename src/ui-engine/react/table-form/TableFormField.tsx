import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Edit3,
  Lock,
  PanelRight,
  Scale,
  Square,
  Trash2,
} from 'lucide-react';
import type { FieldComponentProps } from '../providers/RegistryProvider';
import type {
  TableFormColumnSchema,
  TableFormConfig,
} from '../../core/schemas/form.schema';
import type { FormStore } from '../../core/engines/form-engine/form-store';
import {
  computeColumnAggregate,
  createStableRowId,
  evaluateColumnBalance,
  evaluateTargetSum,
  exportSpreadsheetClipboard,
  exportSpreadsheetTemplate,
  findCompositeDuplicates,
  parseSpreadsheetClipboard,
  type TableFormRowEnvelope,
} from '../../core/engines/table-form-engine/table-form-core';
import {
  computeDragFillValues,
  moveCellFocus,
  type CellCoord,
} from '../../core/engines/table-form-engine/cell-navigation';
import { Badge } from '../primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../primitives/Button';
import { EngineCheckbox, EngineInput } from '../primitives/EngineInput';
import { ModalDialog } from '../overlays/ModalDialog';
import { SideDrawer } from '../overlays/SideDrawer';
import { TableFormCell } from './TableFormCell';
import { TableFormToolbar, type TableFormTriageFilter } from './TableFormToolbar';
import { BulkRowEditModal } from './BulkRowEditModal';
import { MobileRowCardList } from './MobileRowCardList';

export interface TableFormFieldProps extends Partial<FieldComponentProps> {
  config?: TableFormConfig;
  store?: FormStore;
  displayMode?: 'edit' | 'detail' | 'inline-edit';
  inputId?: string;
}

/** Zero-eval safe binary arithmetic evaluator for column.compute formulas like "qty * rate * (1 - disc / 100)" */
function evaluateRowComputeFormula(
  formula: string,
  row: Record<string, unknown>
): number | string {
  const substituted = formula.replace(/\b[a-zA-Z_][a-zA-Z0-9_]*\b/g, (ident) => {
    const raw = row[ident];
    const num = typeof raw === 'number' ? raw : Number(raw);
    return Number.isFinite(num) ? String(num) : '0';
  });
  // Accept strictly numbers, operators, parentheses, whitespace, and dots
  if (!/^[0-9+\-*/().\s]+$/.test(substituted)) return '';
  try {
    const tokens = substituted.match(/(\d+(?:\.\d+)?|[+\-*/()])/g);
    if (!tokens) return '';
    let pos = 0;
    const parseExpr = (): number => {
      let left = parseTerm();
      while (tokens[pos] === '+' || tokens[pos] === '-') {
        const op = tokens[pos++];
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };
    const parseTerm = (): number => {
      let left = parseFactor();
      while (tokens[pos] === '*' || tokens[pos] === '/') {
        const op = tokens[pos++];
        const right = parseFactor();
        left = op === '*' ? left * right : right === 0 ? 0 : left / right;
      }
      return left;
    };
    const parseFactor = (): number => {
      const tok = tokens[pos];
      if (tok === '(') {
        pos++;
        const v = parseExpr();
        if (tokens[pos] === ')') pos++;
        return v;
      }
      if (tok === '-') {
        pos++;
        return -parseFactor();
      }
      pos++;
      const n = Number(tok);
      return Number.isFinite(n) ? n : 0;
    };
    const result = parseExpr();
    return Number.isFinite(result) ? Number(result.toFixed(4)) : '';
  } catch {
    return '';
  }
}

function applyRowComputations(
  row: Record<string, unknown>,
  columns: TableFormColumnSchema[]
): Record<string, unknown> {
  let next = row;
  let mutated = false;
  for (const col of columns) {
    if (!col.compute) continue;
    const val = evaluateRowComputeFormula(col.compute, next);
    if (!Object.is(next[col.name], val)) {
      if (!mutated) {
        next = { ...next };
        mutated = true;
      }
      next[col.name] = val;
    }
  }
  return next;
}

export const TableFormField: React.FC<TableFormFieldProps> = ({
  field,
  config: propConfig,
  value,
  onChange,
  onBlur,
  disabled = false,
  readOnly = false,
  displayMode = 'edit',
  store,
}) => {
  const cfg: TableFormConfig = useMemo(
    () =>
      propConfig ??
      field?.tableFormConfig ?? {
        columns: [
          { name: 'item', type: 'text', label: 'Item', placement: 'inline-pinned' },
          { name: 'qty', type: 'number', label: 'Qty', defaultValue: 1 },
          { name: 'rate', type: 'currency', label: 'Rate', defaultValue: 0 },
          {
            name: 'total',
            type: 'currency',
            label: 'Total',
            compute: 'qty * rate',
            aggregate: 'sum',
          },
        ],
      },
    [propConfig, field?.tableFormConfig]
  );

  const rawArray = useMemo<Array<Record<string, unknown>>>(
    () => (Array.isArray(value) ? (value as Array<Record<string, unknown>>) : []),
    [value]
  );

  // Track stable rowIds alongside row array
  const rowIdsRef = useRef<string[]>([]);
  const envelopes = useMemo<TableFormRowEnvelope[]>(() => {
    const nextIds: string[] = [];
    const list = rawArray.map((item, idx) => {
      const existingId =
        typeof item._rowId === 'string'
          ? item._rowId
          : rowIdsRef.current[idx] ?? createStableRowId('tfr');
      nextIds.push(existingId);
      const computed = applyRowComputations(item, cfg.columns);
      return {
        _rowId: existingId,
        _status: (item.id ? 'synced' : 'new') as 'synced' | 'new' | 'modified',
        data: computed,
      };
    });
    rowIdsRef.current = nextIds;
    return list;
  }, [rawArray, cfg.columns]);

  const [modifiedRowIds, setModifiedRowIds] = useState<Set<string>>(() => new Set());
  const [undoStack, setUndoStack] = useState<Array<Array<Record<string, unknown>>>>([]);
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(() => new Set());
  const [editingCell, setEditingCell] = useState<{ rowId: string; colName: string } | null>(null);
  const [focusedCoord, setFocusedCoord] = useState<CellCoord | null>(null);
  const [lockedEditingRowId, setLockedEditingRowId] = useState<string | null>(null);
  const [triageFilter, setTriageFilter] = useState<TableFormTriageFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [overlayRowId, setOverlayRowId] = useState<string | null>(null);
  const [overlaySurface, setOverlaySurface] = useState<'drawer-right' | 'modal'>('drawer-right');
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(1200);
  const [scrollWindowStart, setScrollWindowStart] = useState(0);
  const rootContainerRef = useRef<HTMLDivElement | null>(null);

  const editMode = cfg.editMode ?? 'click-to-edit-cell';
  const inlineColumns = useMemo(
    () =>
      cfg.columns.filter((c) => {
        if (c.placement === 'overlay-only') return false;
        return true;
      }),
    [cfg.columns]
  );

  // Sync totals to parent FormStore if configured
  useEffect(() => {
    if (!store || !cfg.syncTotalsToParent) return;
    const rawDataRows = envelopes.map((e) => e.data);
    for (const [parentField, rule] of Object.entries(cfg.syncTotalsToParent)) {
      const agg = computeColumnAggregate(rawDataRows, rule.column, rule.aggregate, 2);
      const num = rule.aggregate === 'count' ? Number(agg) : Number(agg);
      if (store.getFieldValue(parentField) !== num) {
        store.setValue(parentField, Number.isFinite(num) ? num : agg, { discrete: true });
      }
    }
  }, [envelopes, cfg.syncTotalsToParent, store]);

  // Measure container width for @max-md responsive fallback
  useEffect(() => {
    const el = rootContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setViewportWidth(entry.contentRect.width);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const commitRows = useCallback(
    (
      nextRows: Array<Record<string, unknown>>,
      opts?: { recordUndo?: boolean; markModifiedIds?: string[] }
    ) => {
      if (disabled || readOnly) return;
      if (opts?.recordUndo !== false) {
        setUndoStack((prev) => [...prev.slice(-19), rawArray]);
      }
      if (opts?.markModifiedIds?.length) {
        setModifiedRowIds((prev) => {
          const next = new Set(prev);
          opts.markModifiedIds!.forEach((id) => next.add(id));
          return next;
        });
      }
      const normalized = nextRows.map((r) => applyRowComputations(r, cfg.columns));
      onChange?.(normalized, { discrete: true });
      onBlur?.();
    },
    [disabled, readOnly, rawArray, cfg.columns, onChange, onBlur]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prevSnapshot = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    onChange?.(prevSnapshot, { discrete: true });
  }, [undoStack, onChange]);

  const buildNewRow = useCallback((): Record<string, unknown> => {
    const row: Record<string, unknown> = {};
    const prevData = envelopes[envelopes.length - 1]?.data;
    for (const col of cfg.columns) {
      if (col.carryForwardOnAdd && prevData && prevData[col.name] !== undefined) {
        row[col.name] = prevData[col.name];
      } else if (col.defaultValue !== undefined) {
        row[col.name] = col.defaultValue;
      } else {
        row[col.name] = col.type === 'number' || col.type === 'currency' ? 0 : '';
      }
    }
    return applyRowComputations(row, cfg.columns);
  }, [envelopes, cfg.columns]);

  const handleAddRow = useCallback(
    (customRow?: Record<string, unknown>) => {
      if (cfg.maxRows !== undefined && rawArray.length >= cfg.maxRows) return;
      const newRow = customRow ? applyRowComputations(customRow, cfg.columns) : buildNewRow();
      const newId = createStableRowId('tfr');
      rowIdsRef.current = [...rowIdsRef.current, newId];
      commitRows([...rawArray, newRow], { markModifiedIds: [newId] });
      return newId;
    },
    [cfg.maxRows, cfg.columns, rawArray, buildNewRow, commitRows]
  );

  const handleUpdateCell = useCallback(
    (rowIdx: number, rowId: string, colName: string, nextVal: unknown) => {
      const updated = rawArray.map((r, i) =>
        i === rowIdx ? applyRowComputations({ ...r, [colName]: nextVal }, cfg.columns) : r
      );
      commitRows(updated, { markModifiedIds: [rowId] });
    },
    [rawArray, cfg.columns, commitRows]
  );

  const handleDeleteRow = useCallback(
    (rowIdx: number, rowId: string) => {
      if (cfg.minRows !== undefined && rawArray.length <= cfg.minRows) return;
      rowIdsRef.current = rowIdsRef.current.filter((id) => id !== rowId);
      setSelectedRowIds((prev) => {
        const next = new Set(prev);
        next.delete(rowId);
        return next;
      });
      commitRows(rawArray.filter((_, i) => i !== rowIdx));
    },
    [cfg.minRows, rawArray, commitRows]
  );

  const handleDuplicateRow = useCallback(
    (rowIdx: number) => {
      if (cfg.maxRows !== undefined && rawArray.length >= cfg.maxRows) return;
      const source = rawArray[rowIdx];
      if (!source) return;
      const copy: Record<string, unknown> = { ...source };
      if (cfg.rowKey) delete copy[cfg.rowKey];
      else delete copy.id;
      const newId = createStableRowId('tfr');
      const nextIds = [...rowIdsRef.current];
      nextIds.splice(rowIdx + 1, 0, newId);
      rowIdsRef.current = nextIds;

      const nextRows = [...rawArray];
      nextRows.splice(rowIdx + 1, 0, copy);
      commitRows(nextRows, { markModifiedIds: [newId] });
    },
    [cfg.maxRows, cfg.rowKey, rawArray, commitRows]
  );

  const handleDragFillDown = useCallback(
    (sourceRowIdx: number, colName: string) => {
      const sourceRow = envelopes[sourceRowIdx]?.data;
      if (!sourceRow) return;
      const remaining = rawArray.length - 1 - sourceRowIdx;
      if (remaining <= 0) return;
      const seed = sourceRow[colName];
      const fillVals = computeDragFillValues(seed, remaining, {
        incrementSeries: typeof seed === 'string' && /\d+$/.test(seed),
      });
      const updated = rawArray.map((r, i) => {
        if (i <= sourceRowIdx) return r;
        const fillVal = fillVals[i - sourceRowIdx - 1];
        return applyRowComputations({ ...r, [colName]: fillVal }, cfg.columns);
      });
      commitRows(updated, {
        markModifiedIds: envelopes.slice(sourceRowIdx + 1).map((e) => e._rowId),
      });
      setStatusNote(`Filled ${colName} across ${remaining} row(s).`);
    },
    [envelopes, rawArray, cfg.columns, commitRows]
  );

  const handleKeyNavigate = useCallback(
    (e: React.KeyboardEvent, rowIdx: number, colIdx: number) => {
      let dir: 'up' | 'down' | 'left' | 'right' | 'next' | 'prev' | null = null;
      if (e.key === 'Tab') dir = e.shiftKey ? 'prev' : 'next';
      else if (e.key === 'Enter' && !e.shiftKey) dir = 'down';
      else if (e.key === 'ArrowDown' && (e.altKey || !editingCell)) dir = 'down';
      else if (e.key === 'ArrowUp' && (e.altKey || !editingCell)) dir = 'up';
      else if (e.key === 'Escape') {
        setEditingCell(null);
        return;
      }

      if (!dir) return;
      e.preventDefault();

      const res = moveCellFocus({
        current: { rowIdx, colIdx },
        direction: dir,
        rowCount: envelopes.length,
        colCount: inlineColumns.length,
        autoAppendOnLastCell: cfg.autoAppendOnLastCell !== false && cfg.allowAddRow !== false,
      });

      if (res.shouldAppendRow) {
        const addedId = handleAddRow();
        if (addedId) {
          setFocusedCoord(res.next);
          if (editMode === 'click-to-edit-cell') {
            const col = inlineColumns[res.next.colIdx];
            if (col) setEditingCell({ rowId: addedId, colName: col.name });
          }
        }
        return;
      }

      setFocusedCoord(res.next);
      const nextEnv = envelopes[res.next.rowIdx];
      const nextCol = inlineColumns[res.next.colIdx];
      if (nextEnv && nextCol && editMode === 'click-to-edit-cell') {
        setEditingCell({ rowId: nextEnv._rowId, colName: nextCol.name });
      }
      requestAnimationFrame(() => {
        const el = rootContainerRef.current?.querySelector(
          `[data-cell-coord="${res.next.rowIdx}:${res.next.colIdx}"]`
        ) as HTMLElement | null;
        if (el) {
          const input = el.querySelector('input') as HTMLElement | null;
          (input ?? el).focus();
        }
      });
    },
    [
      editingCell,
      envelopes,
      inlineColumns,
      cfg.autoAppendOnLastCell,
      cfg.allowAddRow,
      editMode,
      handleAddRow,
    ]
  );

  // Validation: required cells + composite uniqueness + balance/target checks
  const errorRowIds = useMemo(() => {
    const errs = new Set<string>();
    const dupIssues = cfg.uniqueBy ? findCompositeDuplicates(envelopes, cfg.uniqueBy) : [];
    for (const d of dupIssues) {
      d.rowIds.forEach((id) => errs.add(id));
    }
    for (const env of envelopes) {
      for (const col of cfg.columns) {
        if (col.required && (env.data[col.name] === undefined || env.data[col.name] === null || env.data[col.name] === '')) {
          errs.add(env._rowId);
        }
      }
    }
    return errs;
  }, [envelopes, cfg.uniqueBy, cfg.columns]);

  const compositeDupes = useMemo(
    () => (cfg.uniqueBy ? findCompositeDuplicates(envelopes, cfg.uniqueBy) : []),
    [envelopes, cfg.uniqueBy]
  );

  const balanceResults = useMemo(
    () =>
      (cfg.balanceRules ?? []).map((rule) => ({
        rule,
        res: evaluateColumnBalance(envelopes, rule.leftField, rule.rightField, rule.precision ?? 2),
      })),
    [envelopes, cfg.balanceRules]
  );

  const targetSumResults = useMemo(
    () =>
      (cfg.targetSumRules ?? []).map((rule) => ({
        rule,
        res: evaluateTargetSum(envelopes, rule.field, rule.target, rule.precision ?? 2),
      })),
    [envelopes, cfg.targetSumRules]
  );

  // Sibling exclusions per column
  const siblingUsedByCol = useMemo(() => {
    const map = new Map<string, Set<string | number>>();
    for (const col of cfg.columns) {
      if (!col.excludeValuesFromSiblingRows) continue;
      const used = new Set<string | number>();
      for (const env of envelopes) {
        const v = env.data[col.name];
        if (v !== undefined && v !== null && v !== '') used.add(v as string | number);
      }
      map.set(col.name, used);
    }
    return map;
  }, [cfg.columns, envelopes]);

  // Filtered view (triage + search)
  const filteredEnvelopes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return envelopes.filter((env) => {
      if (triageFilter === 'errors' && !errorRowIds.has(env._rowId)) return false;
      if (triageFilter === 'modified' && !modifiedRowIds.has(env._rowId) && env._status === 'synced') {
        return false;
      }
      if (q) {
        const matched = cfg.columns.some((c) =>
          String(env.data[c.name] ?? '')
            .toLowerCase()
            .includes(q)
        );
        if (!matched) return false;
      }
      return true;
    });
  }, [envelopes, triageFilter, errorRowIds, modifiedRowIds, searchQuery, cfg.columns]);

  // Windowed virtualization slice above threshold
  const virtualThreshold = cfg.virtualizeAbove ?? 40;
  const isWindowed = filteredEnvelopes.length > virtualThreshold;
  const WINDOW_SIZE = 30;
  const visibleEnvelopes = isWindowed
    ? filteredEnvelopes.slice(scrollWindowStart, scrollWindowStart + WINDOW_SIZE)
    : filteredEnvelopes;

  const handlePaste = (e: React.ClipboardEvent) => {
    if (cfg.enableExcelPaste === false || disabled || readOnly) return;
    const text = e.clipboardData?.getData('text');
    if (!text || (!text.includes('\t') && !text.includes('\n'))) return;
    e.preventDefault();
    const matrix = parseSpreadsheetClipboard(text);
    if (matrix.length === 0) return;

    const editableCols = inlineColumns.filter((c) => !c.compute);
    const startCol = focusedCoord?.colIdx ?? 0;
    const headers = editableCols.slice(startCol, startCol + matrix[0].length);
    if (matrix.length > 1 && headers.length === matrix[0].length && matrix[0].every((cell, idx) => {
      const normalized = cell.trim().toLowerCase();
      return normalized === headers[idx].name.toLowerCase() || normalized === headers[idx].label.trim().toLowerCase();
    })) matrix.shift();

    const maxRows = cfg.maxRows ?? Number.POSITIVE_INFINITY;
    const availableRows = Math.max(0, maxRows - rawArray.length);
    const acceptedMatrix = matrix.slice(0, availableRows);
    if (acceptedMatrix.length === 0) {
      setStatusNote(maxRows <= rawArray.length ? `Maximum row limit (${maxRows}) reached.` : 'No data rows found in pasted content.');
      return;
    }
    const pastedRows: Array<Record<string, unknown>> = [];

    for (const rowCells of acceptedMatrix) {
      const rowObj = buildNewRow();
      rowCells.forEach((rawCell, offset) => {
        const col = editableCols[startCol + offset];
        if (!col) return;
        if (col.type === 'number' || col.type === 'currency') {
          const num = Number(rawCell.replace(/,/g, ''));
          rowObj[col.name] = Number.isFinite(num) ? num : rawCell;
        } else if (col.options?.length) {
          const matched = col.options.find(
            (o) =>
              o.label.toLowerCase() === rawCell.trim().toLowerCase() ||
              String(o.value) === rawCell.trim()
          );
          rowObj[col.name] = matched ? matched.value : rawCell;
        } else {
          rowObj[col.name] = rawCell;
        }
      });
      pastedRows.push(applyRowComputations(rowObj, cfg.columns));
    }

    commitRows([...rawArray, ...pastedRows]);
    const skippedRows = matrix.length - pastedRows.length;
    setStatusNote(`Pasted ${pastedRows.length} row(s) from spreadsheet.${skippedRows ? ` ${skippedRows} row(s) skipped at the maximum row limit.` : ''}`);
  };

  const handleCopyTsv = () => {
    const tsv = exportSpreadsheetClipboard(
      envelopes.map((e) => e.data),
      inlineColumns.map((c) => c.name)
    );
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(tsv);
    }
    setStatusNote(`Copied ${envelopes.length} row(s) as TSV.`);
  };

  const handleDownloadTemplate = () => {
    const columns = inlineColumns.filter((column) => !column.compute);
    const template = exportSpreadsheetTemplate(columns, cfg.templateExampleRows);
    const blobUrl = URL.createObjectURL(new Blob([template], { type: 'text/tab-separated-values;charset=utf-8' }));
    const anchor = document.createElement('a');
    const requestedName = cfg.templateFileName?.trim() || `${field?.name || 'table-form'}-template.tsv`;
    anchor.href = blobUrl;
    anchor.download = requestedName.toLowerCase().endsWith('.tsv') ? requestedName : `${requestedName}.tsv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 0);
    setStatusNote('Spreadsheet template downloaded. Fill rows below the header, then paste them into the grid.');
  };

  const handleQuickScanSubmit = (code: string) => {
    const firstKeyCol = inlineColumns[0];
    if (!firstKeyCol) return;
    const matchIdx = rawArray.findIndex(
      (r) => String(r[firstKeyCol.name] ?? '').toLowerCase() === code.toLowerCase()
    );
    const qtyCol = cfg.columns.find((c) => c.name === 'qty' || c.name === 'quantity');
    if (matchIdx >= 0 && qtyCol) {
      const next = rawArray.map((r, i) =>
        i === matchIdx
          ? { ...r, [qtyCol.name]: (Number(r[qtyCol.name]) || 0) + 1 }
          : r
      );
      commitRows(next);
      setStatusNote(`Incremented ${qtyCol.name} on ${code}.`);
      return;
    }
    const row = buildNewRow();
    row[firstKeyCol.name] = code;
    handleAddRow(row);
    setStatusNote(`Added ${code}.`);
  };

  const isDetailView = displayMode === 'detail' || readOnly;
  const isMobileCardView =
    cfg.mobileFallback !== 'horizontal-scroll' && viewportWidth < 560 && !isDetailView;

  const hasAggregates = inlineColumns.some((c) => Boolean(c.aggregate));
  const allVisibleSelected =
    visibleEnvelopes.length > 0 && visibleEnvelopes.every((e) => selectedRowIds.has(e._rowId));

  const activeOverlayIdx = overlayRowId
    ? envelopes.findIndex((e) => e._rowId === overlayRowId)
    : -1;
  const activeOverlayEnv = activeOverlayIdx >= 0 ? envelopes[activeOverlayIdx] : null;

  const renderOverlayBody = () => {
    if (!activeOverlayEnv) return null;
    return (
      <div className="space-y-3">
        {cfg.columns.map((col) => {
          const val = activeOverlayEnv.data[col.name];
          const isNumeric = col.type === 'number' || col.type === 'currency';
          return (
            <div key={col.name} className="space-y-1">
              <label className="block text-xs font-semibold text-[var(--uie-text-secondary)]">
                {col.label}
                {col.required && <span className="text-[var(--uie-danger)] ml-1">*</span>}
              </label>
              <EngineInput
                size="sm"
                type={isNumeric ? 'number' : col.type === 'date' ? 'date' : 'text'}
                disabled={Boolean(col.compute) || isDetailView}
                value={val === undefined || val === null ? '' : String(val)}
                onChange={(e) =>
                  handleUpdateCell(
                    activeOverlayIdx,
                    activeOverlayEnv._rowId,
                    col.name,
                    isNumeric ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value
                  )
                }
              />
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div ref={rootContainerRef} onPaste={handlePaste} className="space-y-2.5 w-full">
      {!isDetailView && (
        <TableFormToolbar
          title={field?.label}
          totalCount={envelopes.length}
          errorCount={errorRowIds.size}
          modifiedCount={modifiedRowIds.size}
          triageFilter={triageFilter}
          onChangeTriage={setTriageFilter}
          searchQuery={searchQuery}
          onChangeSearch={setSearchQuery}
          enableQuickScanBar={cfg.enableQuickScanBar}
          onQuickScanSubmit={handleQuickScanSubmit}
          enableErrorAndDirtyFilters={cfg.enableErrorAndDirtyFilters !== false}
          allowAddRow={cfg.allowAddRow !== false}
          canUndo={undoStack.length > 0}
          onAddRow={() => handleAddRow()}
          onUndo={handleUndo}
          onCopyTsv={handleCopyTsv}
          onDownloadTemplate={cfg.enableTemplateDownload === false || cfg.enableExcelPaste === false ? undefined : handleDownloadTemplate}
        />
      )}

      {/* Accounting / Uniqueness Integrity Banners */}
      {compositeDupes.length > 0 && (
        <div
          role="alert"
          className="px-3 py-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-danger)]/40 bg-[var(--uie-danger-soft)]/50 text-xs text-[var(--uie-danger)] flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            Duplicate composite key detected on{' '}
            <strong>{compositeDupes.map((d) => d.keyFields.join(' + ')).join(', ')}</strong> (
            {compositeDupes.reduce((acc, d) => acc + d.rowIds.length, 0)} rows).
          </span>
        </div>
      )}

      {balanceResults.map(({ rule, res }) => (
        <div
          key={`${rule.leftField}-${rule.rightField}`}
          className={`px-3 py-1.5 rounded-[var(--uie-radius-sm)] border text-xs flex flex-wrap items-center justify-between gap-2 ${
            res.isBalanced
              ? 'border-[var(--uie-success)]/40 bg-[var(--uie-success-soft)]/40 text-[var(--uie-success)]'
              : 'border-[var(--uie-warning)]/50 bg-[var(--uie-warning-soft)]/50 text-[var(--uie-warning)]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            {res.isBalanced ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Scale className="w-3.5 h-3.5" />}
            {res.isBalanced
              ? `Balanced (${rule.leftField} = ${res.leftTotal}, ${rule.rightField} = ${res.rightTotal})`
              : `Out of balance by ${res.difference} (${rule.leftField}: ${res.leftTotal} vs ${rule.rightField}: ${res.rightTotal})`}
          </span>
          {!res.isBalanced && rule.allowAutoBalanceLine !== false && !isDetailView && (
            <Button
              size="xs"
              variant="soft"
              intent="warning"
              onClick={() => {
                const l = Number(res.leftTotal);
                const r = Number(res.rightTotal);
                const row = buildNewRow();
                if (l > r) row[rule.rightField] = Number((l - r).toFixed(rule.precision ?? 2));
                else row[rule.leftField] = Number((r - l).toFixed(rule.precision ?? 2));
                handleAddRow(row);
              }}
            >
              Add Balancing Line
            </Button>
          )}
        </div>
      ))}

      {targetSumResults.map(({ rule, res }) => (
        <div
          key={rule.field}
          className={`px-3 py-1.5 rounded-[var(--uie-radius-sm)] border text-xs flex flex-wrap items-center justify-between gap-2 ${
            res.isExact
              ? 'border-[var(--uie-success)]/40 bg-[var(--uie-success-soft)]/40 text-[var(--uie-success)]'
              : 'border-[var(--uie-info)]/40 bg-[var(--uie-info-soft)]/40 text-[var(--uie-text-primary)]'
          }`}
        >
          <span>
            Allocation on <strong>{rule.field}</strong>: {res.currentTotal} / {res.targetTotal} (Remaining:{' '}
            <strong>{res.remaining}</strong>)
          </span>
          {!res.isExact && rule.allowFillRemainder !== false && !isDetailView && (
            <Button
              size="xs"
              variant="soft"
              intent="primary"
              onClick={() => {
                const row = buildNewRow();
                row[rule.field] = Number(res.remaining);
                handleAddRow(row);
              }}
            >
              Fill Remainder ({res.remaining})
            </Button>
          )}
        </div>
      ))}

      {statusNote && (
        <div className="text-[11px] text-[var(--uie-accent-primary)] font-medium">{statusNote}</div>
      )}

      {/* Mobile Stacked Card Fallback vs Desktop Table */}
      {isMobileCardView ? (
        <MobileRowCardList
          rows={visibleEnvelopes}
          columns={cfg.columns}
          errorRowIds={errorRowIds}
          allowDelete={cfg.allowDeleteRow !== false}
          onOpenRow={(rId) => setOverlayRowId(rId)}
          onDeleteRow={(rId) => {
            const idx = envelopes.findIndex((e) => e._rowId === rId);
            if (idx >= 0) handleDeleteRow(idx, rId);
          }}
        />
      ) : (
        <div
          data-uie-scroll-viewport="true"
          data-uie-scrollbar="comfortable"
          data-uie-scroll-gutter="stable"
          style={cfg.maxBodyHeight ? { maxHeight: `${cfg.maxBodyHeight}px` } : undefined}
          className="overflow-auto rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]"
        >
          <table role="grid" className="w-full border-collapse text-xs">
            <thead className="sticky top-0 z-10 bg-[var(--uie-bg-subtle)] border-b border-[var(--uie-border-default)]">
              <tr>
                {cfg.enableBulkSelectAndEdit !== false && !isDetailView && (
                  <th className="w-8 px-2 py-2 text-center">
                    <EngineCheckbox
                      aria-label="Select all visible rows"
                      checked={allVisibleSelected}
                      onChange={(checked) => {
                        if (checked) {
                          setSelectedRowIds(new Set(visibleEnvelopes.map((e) => e._rowId)));
                        } else {
                          setSelectedRowIds(new Set());
                        }
                      }}
                    />
                  </th>
                )}
                {cfg.enableRowNumbers !== false && (
                  <th className="w-9 px-2 py-2 text-center font-mono text-[11px] text-[var(--uie-text-muted)]">
                    #
                  </th>
                )}
                {inlineColumns.map((col) => (
                  <th
                    key={col.name}
                    style={col.width ? { width: `${col.width}px` } : undefined}
                    className={`px-2.5 py-2 font-semibold text-[11px] uppercase tracking-wider text-[var(--uie-text-secondary)] ${
                      cfg.enableColumnBorders ? 'border-r border-[var(--uie-border-subtle)]' : ''
                    } ${col.align === 'right' || col.type === 'number' || col.type === 'currency' ? 'text-right' : 'text-left'}`}
                  >
                    <span className="inline-flex items-center gap-1">
                      {col.label}
                      {col.compute && <Lock className="w-2.5 h-2.5 text-[var(--uie-text-muted)]" />}
                    </span>
                  </th>
                ))}
                {!isDetailView && <th className="w-24 px-2 py-2 text-right font-semibold text-[11px]">Actions</th>}
              </tr>
            </thead>

            <tbody className="divide-y divide-[var(--uie-border-subtle)]">
              {visibleEnvelopes.length === 0 ? (
                <tr>
                  <td
                    colSpan={inlineColumns.length + 3}
                    className="py-6 text-center text-xs text-[var(--uie-text-muted)]"
                  >
                    No rows yet. Click <strong>Add Row</strong> or paste cells from Excel.
                  </td>
                </tr>
              ) : (
                visibleEnvelopes.map((env, visIdx) => {
                  const actualIdx = envelopes.findIndex((e) => e._rowId === env._rowId);
                  const rowSelected = selectedRowIds.has(env._rowId);
                  const rowHasErr = errorRowIds.has(env._rowId);
                  const rowLocked = editMode === 'row-edit-lock' && lockedEditingRowId !== env._rowId;

                  return (
                    <tr
                      key={env._rowId}
                      data-uie-hover-shield="true"
                      className={`${
                        cfg.enableStripedRows && visIdx % 2 === 1
                          ? 'bg-[var(--uie-bg-subtle)]/35'
                          : ''
                      } ${rowSelected ? 'bg-[var(--uie-accent-soft)]/30' : ''} ${
                        rowHasErr ? 'border-l-2 border-l-[var(--uie-danger)]' : ''
                      }`}
                    >
                      {cfg.enableBulkSelectAndEdit !== false && !isDetailView && (
                        <td className="px-2 py-1 text-center">
                          <EngineCheckbox
                            aria-label={`Select row ${actualIdx + 1}`}
                            checked={rowSelected}
                            onChange={(checked) => {
                              setSelectedRowIds((prev) => {
                                const next = new Set(prev);
                                if (checked) next.add(env._rowId);
                                else next.delete(env._rowId);
                                return next;
                              });
                            }}
                          />
                        </td>
                      )}
                      {cfg.enableRowNumbers !== false && (
                        <td className="px-2 py-1 text-center font-mono text-[11px] text-[var(--uie-text-muted)]">
                          {actualIdx + 1}
                        </td>
                      )}

                      {inlineColumns.map((col, colIdx) => {
                        const cellEditing =
                          !isDetailView &&
                          !rowLocked &&
                          (editMode === 'always-inline' ||
                            (editMode === 'row-edit-lock' && lockedEditingRowId === env._rowId) ||
                            (editMode === 'hybrid-inline-overlay' && col.placement === 'inline-pinned') ||
                            (editingCell?.rowId === env._rowId && editingCell?.colName === col.name));

                        const isCellErr =
                          Boolean(col.required) &&
                          (env.data[col.name] === undefined ||
                            env.data[col.name] === null ||
                            env.data[col.name] === '');

                        return (
                          <td
                            key={col.name}
                            className={`px-1 py-1 align-middle ${
                              cfg.enableColumnBorders
                                ? 'border-r border-[var(--uie-border-subtle)]'
                                : ''
                            }`}
                          >
                            <TableFormCell
                              rowId={env._rowId}
                              rowIdx={actualIdx}
                              colIdx={colIdx}
                              column={col}
                              value={env.data[col.name]}
                              isEditing={cellEditing}
                              isFocused={
                                focusedCoord?.rowIdx === actualIdx && focusedCoord?.colIdx === colIdx
                              }
                              hasError={isCellErr}
                              isDisabled={disabled || rowLocked}
                              excludedSiblingValues={siblingUsedByCol.get(col.name)}
                              enableDragFill={cfg.enableDragFill !== false && !isDetailView}
                              onActivate={() =>
                                setEditingCell({ rowId: env._rowId, colName: col.name })
                              }
                              onChange={(nextVal) =>
                                handleUpdateCell(actualIdx, env._rowId, col.name, nextVal)
                              }
                              onKeyNavigate={handleKeyNavigate}
                              onDragFillDown={handleDragFillDown}
                            />
                          </td>
                        );
                      })}

                      {!isDetailView && (
                        <td className="px-1.5 py-1 text-right">
                          <div className="inline-flex items-center gap-0.5">
                            {(editMode === 'hybrid-inline-overlay' || editMode === 'row-edit-lock') && (
                              <IconButton
                                ariaLabel={`Edit row ${actualIdx + 1} details`}
                                size="xs"
                                variant="ghost"
                                intent="primary"
                                icon={<Edit3 className="w-3.5 h-3.5" />}
                                onClick={() => {
                                  if (editMode === 'row-edit-lock') {
                                    setLockedEditingRowId((cur) =>
                                      cur === env._rowId ? null : env._rowId
                                    );
                                  } else {
                                    setOverlayRowId(env._rowId);
                                  }
                                }}
                              />
                            )}
                            {cfg.allowDuplicateRow !== false && (
                              <IconButton
                                ariaLabel={`Duplicate row ${actualIdx + 1}`}
                                size="xs"
                                variant="ghost"
                                intent="neutral"
                                icon={<Copy className="w-3.5 h-3.5" />}
                                onClick={() => handleDuplicateRow(actualIdx)}
                              />
                            )}
                            {cfg.allowDeleteRow !== false && (
                              <IconButton
                                ariaLabel={`Delete row ${actualIdx + 1}`}
                                size="xs"
                                variant="ghost"
                                intent="danger"
                                icon={<Trash2 className="w-3.5 h-3.5" />}
                                onClick={() => handleDeleteRow(actualIdx, env._rowId)}
                              />
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>

            {hasAggregates && (
              <tfoot className="bg-[var(--uie-bg-subtle)] border-t border-[var(--uie-border-default)] font-semibold">
                <tr>
                  {cfg.enableBulkSelectAndEdit !== false && !isDetailView && <td />}
                  {cfg.enableRowNumbers !== false && (
                    <td className="px-2 py-2 text-center text-[10px] text-[var(--uie-text-muted)]">
                      Σ
                    </td>
                  )}
                  {inlineColumns.map((col) => (
                    <td
                      key={col.name}
                      className={`px-2.5 py-2 text-xs font-mono tabular-nums ${
                        col.align === 'right' || col.type === 'number' || col.type === 'currency'
                          ? 'text-right'
                          : 'text-left'
                      }`}
                    >
                      {col.aggregate
                        ? computeColumnAggregate(
                            envelopes.map((e) => e.data),
                            col.name,
                            col.aggregate,
                            col.aggregatePrecision ?? col.precision ?? 2
                          )
                        : ''}
                    </td>
                  ))}
                  {!isDetailView && <td />}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}

      {/* Windowed Pagination Controls when rows exceed threshold */}
      {isWindowed && (
        <div className="flex items-center justify-between text-[11px] text-[var(--uie-text-secondary)]">
          <span>
            Showing {scrollWindowStart + 1}–
            {Math.min(filteredEnvelopes.length, scrollWindowStart + WINDOW_SIZE)} of{' '}
            {filteredEnvelopes.length} rows
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              size="xs"
              variant="outline"
              intent="neutral"
              disabled={scrollWindowStart === 0}
              onClick={() => setScrollWindowStart((s) => Math.max(0, s - WINDOW_SIZE))}
            >
              Prev Window
            </Button>
            <Button
              size="xs"
              variant="outline"
              intent="neutral"
              disabled={scrollWindowStart + WINDOW_SIZE >= filteredEnvelopes.length}
              onClick={() => setScrollWindowStart((s) => s + WINDOW_SIZE)}
            >
              Next Window
            </Button>
          </div>
        </div>
      )}

      {/* Floating Bottom Bulk Dock */}
      {selectedRowIds.size > 0 && !isDetailView && (
        <div
          role="region"
          aria-label="Bulk row actions"
          className="sticky bottom-2 z-20 mx-auto max-w-xl px-3.5 py-2 rounded-[var(--uie-radius-pill)] border border-[var(--uie-border-strong)] bg-[var(--uie-bg-elevated)] shadow-lg flex items-center justify-between gap-3 text-xs"
        >
          <Badge tone="primary">{selectedRowIds.size} selected</Badge>
          <div className="flex items-center gap-1.5">
            <Button size="xs" intent="primary" onClick={() => setBulkModalOpen(true)}>
              Bulk Edit
            </Button>
            <Button
              size="xs"
              variant="soft"
              intent="danger"
              onClick={() => {
                const kept = rawArray.filter((_, i) => !selectedRowIds.has(rowIdsRef.current[i]));
                rowIdsRef.current = rowIdsRef.current.filter((id) => !selectedRowIds.has(id));
                setSelectedRowIds(new Set());
                commitRows(kept);
              }}
            >
              Delete Selected
            </Button>
            <EngineButton
              onClick={() => setSelectedRowIds(new Set())}
              className="px-2 py-1 text-[11px] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)]"
            >
              Clear
            </EngineButton>
          </div>
        </div>
      )}

      <BulkRowEditModal
        open={bulkModalOpen}
        selectedCount={selectedRowIds.size}
        columns={cfg.columns}
        onClose={() => setBulkModalOpen(false)}
        onApply={(patch) => {
          const updated = rawArray.map((r, i) =>
            selectedRowIds.has(rowIdsRef.current[i])
              ? applyRowComputations({ ...r, ...patch }, cfg.columns)
              : r
          );
          commitRows(updated, { markModifiedIds: Array.from(selectedRowIds) });
        }}
      />

      {/* Hybrid Inline Overlay (User-switchable Drawer <-> Modal) */}
      {activeOverlayEnv && overlaySurface === 'drawer-right' && (
        <SideDrawer
          open={Boolean(activeOverlayEnv)}
          onClose={() => setOverlayRowId(null)}
          side="right"
          size="md"
          title={`Row #${activeOverlayIdx + 1} Details`}
          headerActions={
            <div className="inline-flex items-center gap-1">
              <EngineButton
                aria-label="Switch to Modal"
                onClick={() => setOverlaySurface('modal')}
                className="p-1 rounded hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
              >
                <Square className="w-3.5 h-3.5" />
              </EngineButton>
            </div>
          }
          footer={
            <div className="flex w-full items-center justify-between">
              <div className="flex items-center gap-1">
                <Button
                  size="xs"
                  variant="ghost"
                  intent="neutral"
                  disabled={activeOverlayIdx <= 0}
                  onClick={() => setOverlayRowId(envelopes[activeOverlayIdx - 1]._rowId)}
                >
                  Prev
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  intent="neutral"
                  disabled={activeOverlayIdx >= envelopes.length - 1}
                  onClick={() => setOverlayRowId(envelopes[activeOverlayIdx + 1]._rowId)}
                >
                  Next
                </Button>
              </div>
              <Button size="xs" intent="primary" onClick={() => setOverlayRowId(null)}>
                Done
              </Button>
            </div>
          }
        >
          {renderOverlayBody()}
        </SideDrawer>
      )}

      {activeOverlayEnv && overlaySurface === 'modal' && (
        <ModalDialog
          open={Boolean(activeOverlayEnv)}
          onClose={() => setOverlayRowId(null)}
          size="md"
          title={`Row #${activeOverlayIdx + 1} Details`}
          headerActions={
            <EngineButton
              aria-label="Switch to Drawer"
              onClick={() => setOverlaySurface('drawer-right')}
              className="p-1 rounded hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
            >
              <PanelRight className="w-3.5 h-3.5" />
            </EngineButton>
          }
          footer={
            <Button size="xs" intent="primary" onClick={() => setOverlayRowId(null)}>
              Done
            </Button>
          }
        >
          {renderOverlayBody()}
        </ModalDialog>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { AlertTriangle, ClipboardPaste, Edit3, Filter, Plus, Trash2 } from 'lucide-react';
import type { RepeaterLayoutNode } from '../../core/schemas/form.schema';
import type { FormStore } from '../../core/engines/form-engine/form-store';
import { parseClipboardGrid } from '../../core/engines/form-engine/clipboard-grid';
import { getOffGridRowErrors } from '../../core/engines/form-engine/row-draft-buffer';
import { useAllFormIssues, useFormFieldValue } from '../hooks/useFormEngine';
import { Button, IconButton } from '../primitives/Button';
import { FieldRenderer } from '../fields/FieldRenderer';
import { RowDetailOverlay } from './RowDetailOverlay';

export const EditableGridForm: React.FC<{
  store: FormStore;
  node: RepeaterLayoutNode;
}> = ({ store, node }) => {
  const rows = (useFormFieldValue<Array<Record<string, unknown>>>(store, node.name) ?? []) as Array<
    Record<string, unknown>
  >;
  const allIssues = useAllFormIssues(store);
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [errorOnlyFilter, setErrorOnlyFilter] = useState(false);

  const inlineColumns = node.fields.filter(
    (f) => f.gridPlacement !== 'overlay-only' && f.gridPlacement !== 'optional-inline'
  );
  const inlineNames = new Set(inlineColumns.map((f) => f.name));
  const hasOverlayFields = node.fields.length > inlineColumns.length || Boolean(node.itemLayout?.length);

  const errorRowIds = new Set(
    allIssues
      .filter((i) => i.severity === 'error' && i.path.startsWith(`${node.name}.`))
      .map((i) => i.path.split('.')[1])
  );

  const displayedRows = errorOnlyFilter
    ? rows.filter((r) => errorRowIds.has(String(r._rowId)))
    : rows;

  const handlePaste = (e: React.ClipboardEvent) => {
    if (node.allowExcelPaste === false) return;
    const text = e.clipboardData?.getData('text');
    if (!text || (!text.includes('\t') && !text.includes('\n'))) return;
    e.preventDefault();
    const parsedRows = parseClipboardGrid(text, inlineColumns);
    for (const r of parsedRows) {
      store.appendRepeaterRow(node.name, { ...(node.defaultItem ?? {}), ...r });
    }
  };

  return (
    <div className="space-y-2.5" onPaste={handlePaste}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-[var(--uie-text-primary)]">{node.label}</div>
          {node.description && (
            <div className="text-xs text-[var(--uie-text-secondary)]">{node.description}</div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {errorRowIds.size > 0 && (
            <Button
              size="xs"
              variant={errorOnlyFilter ? 'solid' : 'soft'}
              intent="danger"
              leftIcon={<Filter className="w-3 h-3" />}
              onClick={() => setErrorOnlyFilter((f) => !f)}
            >
              {errorOnlyFilter ? 'Show All Rows' : `Show ${errorRowIds.size} Error Row(s)`}
            </Button>
          )}
          {node.allowExcelPaste !== false && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[var(--uie-text-muted)]">
              <ClipboardPaste className="w-3.5 h-3.5" /> Paste from Excel (Ctrl+V)
            </span>
          )}
          <Button
            size="sm"
            variant="soft"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => {
              const newId = store.appendRepeaterRow(node.name, node.defaultItem ?? {});
              if (node.rowEditor?.openOnRowCreate === 'always') {
                setEditingRowId(newId);
              }
            }}
          >
            Add Line
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-[var(--uie-bg-subtle)] border-b border-[var(--uie-border-default)]">
              <th className="p-2 w-10 text-center text-[var(--uie-text-muted)]">#</th>
              {inlineColumns.map((col) => (
                <th key={col.name} className="p-2 text-left font-semibold text-[var(--uie-text-secondary)]">
                  {col.label}
                  {col.validation?.required && <span className="text-[var(--uie-danger)] ml-0.5">*</span>}
                </th>
              ))}
              <th className="p-2 text-right font-semibold text-[var(--uie-text-secondary)]">Row Actions</th>
            </tr>
          </thead>
          <tbody>
            {displayedRows.map((rowObj, idx) => {
              const rowId = String(rowObj._rowId ?? idx);
              const offGrid = getOffGridRowErrors(store.issueStore, node.name, rowId, inlineNames);

              return (
                <tr key={rowId} className="border-b border-[var(--uie-border-subtle)] align-top">
                  <td className="p-2 text-center font-mono text-[var(--uie-text-muted)]">{idx + 1}</td>
                  {inlineColumns.map((col) => (
                    <td key={col.name} className="p-2 min-w-[140px]">
                      <FieldRenderer
                        store={store}
                        field={{ ...col, uiOverride: { ...col.uiOverride, labelPlacement: 'hidden' } }}
                        path={`${node.name}.${rowId}.${col.name}`}
                        row={rowObj}
                      />
                    </td>
                  ))}
                  <td className="p-2 text-right whitespace-nowrap space-x-1">
                    {hasOverlayFields && (
                      <Button
                        size="xs"
                        variant={offGrid.count > 0 ? 'soft' : 'outline'}
                        intent={offGrid.count > 0 ? 'danger' : 'neutral'}
                        leftIcon={<Edit3 className="w-3 h-3" />}
                        title={
                          offGrid.count > 0
                            ? `Errors in hidden fields: ${offGrid.fieldLabels.join(', ')}`
                            : 'Edit all line details'
                        }
                        onClick={() => setEditingRowId(rowId)}
                      >
                        Edit {offGrid.count > 0 ? `· ${offGrid.count}` : ''}
                      </Button>
                    )}
                    <IconButton
                      ariaLabel="Remove line"
                      size="xs"
                      variant="ghost"
                      intent="danger"
                      icon={<Trash2 className="w-3.5 h-3.5" />}
                      onClick={() => store.removeRepeaterRow(node.name, rowId)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>

          {node.summaryColumns && node.summaryColumns.length > 0 && rows.length > 0 && (
            <tfoot>
              <tr className="bg-[var(--uie-bg-subtle)] border-t border-[var(--uie-border-default)] font-semibold">
                <td className="p-2 text-center text-[var(--uie-text-muted)]">Σ</td>
                {inlineColumns.map((col) => {
                  const sumCfg = node.summaryColumns!.find((s) => s.field === col.name);
                  if (!sumCfg) return <td key={col.name} className="p-2" />;
                  const nums = rows.map((r) => Number(r[col.name] ?? 0)).filter(Number.isFinite);
                  const val =
                    sumCfg.aggregate === 'sum'
                      ? nums.reduce((a, b) => a + b, 0)
                      : sumCfg.aggregate === 'avg'
                        ? nums.reduce((a, b) => a + b, 0) / Math.max(1, nums.length)
                        : nums.length;
                  return (
                    <td key={col.name} className="p-2 font-mono text-[var(--uie-text-primary)]">
                      {sumCfg.label ? `${sumCfg.label}: ` : ''}
                      {val.toFixed(2)}
                    </td>
                  );
                })}
                <td className="p-2" />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {node.crossRowAssertions?.map((assertion) => {
        const ok = assertion.validate(rows, store.getSnapshot().values);
        if (ok) return null;
        return (
          <div
            key={assertion.id}
            role="alert"
            className="flex items-center gap-2 px-3 py-2 text-xs rounded-[var(--uie-radius-sm)] border border-[var(--uie-danger)] bg-[var(--uie-danger-soft)] text-[var(--uie-danger)]"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{assertion.message}</span>
          </div>
        );
      })}

      {editingRowId && (
        <RowDetailOverlay
          store={store}
          repeater={node}
          rowId={editingRowId}
          onSelectRowId={setEditingRowId}
          onClose={() => setEditingRowId(null)}
        />
      )}
    </div>
  );
};

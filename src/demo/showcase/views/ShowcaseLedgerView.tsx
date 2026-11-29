import React, { useMemo, useState } from 'react';
import { FileSpreadsheet, Layers } from 'lucide-react';
import { DataTableBlock } from '../../../ui-engine/react/table/DataTableBlock';
import type { FieldNode } from '../../../ui-engine/core/schemas/form.schema';
import type { MaskingStrategy } from '../../../ui-engine/core/engines/rule-engine/masking-engine';
import { ImportWizardModal } from '../../../ui-engine/react/overlays/ImportWizardModal';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button, EngineButton } from '../../../ui-engine/react/primitives/Button';
import { EngineCheckbox } from '../../../ui-engine/react/primitives/EngineInput';
import { useToast } from '../../../ui-engine/react/overlays/ToastCenter';
import { SHOWCASE_LEDGER_TABLE_SCHEMA, SHOWCASE_TRANSACTIONS, type ShowcaseTransactionRow } from '../showcase.data';

const IMPORT_TARGET_FIELDS: FieldNode[] = [
  { kind: 'field', name: 'voucherNo', type: 'text', label: 'Voucher No', validation: { required: true } },
  { kind: 'field', name: 'vendorName', type: 'text', label: 'Counterparty', validation: { required: true } },
  { kind: 'field', name: 'debit', type: 'number', label: 'Debit' },
  { kind: 'field', name: 'credit', type: 'number', label: 'Credit' },
];

export const ShowcaseLedgerView: React.FC = () => {
  const { pushToast } = useToast();
  const [rows, setRows] = useState<ShowcaseTransactionRow[]>(SHOWCASE_TRANSACTIONS);
  const [paginationMode, setPaginationMode] = useState<'numbered' | 'cursor' | 'compact' | 'infinite'>('numbered');
  const [protocolCodec, setProtocolCodec] = useState<'fe' | 'drf' | 'graphql' | 'rfc7807'>('fe');
  const [maskStrategy, setMaskStrategy] = useState<MaskingStrategy>('last4');
  const [enableColumnBorders, setEnableColumnBorders] = useState(true);
  const [enableStripedRows, setEnableStripedRows] = useState(true);
  const [enableColumnResize, setEnableColumnResize] = useState(true);
  const [privacyMasked, setPrivacyMasked] = useState(true);
  const [importOpen, setImportOpen] = useState(false);

  const liveSchema = useMemo(
    () => ({
      ...SHOWCASE_LEDGER_TABLE_SCHEMA,
      data: rows,
      paginationMode,
      enableColumnBorders,
      enableStripedRows,
      enableColumnResize,
      privacyMasked,
      columns: SHOWCASE_LEDGER_TABLE_SCHEMA.columns.map((c) =>
        c.id === 'taxIdMasked' && c.masking
          ? { ...c, masking: { ...c.masking, strategy: maskStrategy } }
          : c
      ),
      rowDetail: (row: ShowcaseTransactionRow) => ({
        title: `Voucher Sub-Ledger · ${row.voucherNo}`,
        badge: row.status,
        items: [
          { label: 'Record ID', value: row.id },
          { label: 'Allocation', value: `${row.department} · ${row.category}` },
          { label: 'Match Score', value: `${row.progressPct}%`, tone: 'success' as const },
          { label: 'Velocity Trend', value: row.trend.join(' → ') },
        ],
      }),
    }),
    [rows, paginationMode, enableColumnBorders, enableStripedRows, enableColumnResize, privacyMasked, maskStrategy]
  );

  return (
    <div className="space-y-3">
      {/* Live Developer-Gated Controls + Protocol Codec Strip */}
      <div className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--uie-text-secondary)] mr-1">Pagination:</span>
            {(['numbered', 'cursor', 'compact', 'infinite'] as const).map((m) => (
              <EngineButton
                key={m}
                aria-pressed={paginationMode === m}
                onClick={() => setPaginationMode(m)}
                className={`px-2.5 py-1 rounded font-semibold ${
                  paginationMode === m
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-text-inverse)]'
                    : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
                }`}
              >
                {m}
              </EngineButton>
            ))}
          </div>

          <Button
            size="xs"
            intent="primary"
            variant="soft"
            leftIcon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            onClick={() => setImportOpen(true)}
          >
            Open Bulk CSV / Excel ImportWizardModal
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--uie-border-subtle)]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--uie-text-secondary)] inline-flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" /> Wire Codec:
            </span>
            {(['fe', 'drf', 'graphql', 'rfc7807'] as const).map((p) => (
              <EngineButton
                key={p}
                onClick={() => {
                  setProtocolCodec(p);
                  if (p === 'graphql') setPaginationMode('cursor');
                  pushToast({ tone: 'info', title: `Switched adapter codec → ${p.toUpperCase()}` });
                }}
                className={`px-2 py-0.5 rounded font-mono ${
                  protocolCodec === p
                    ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-bold'
                    : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                }`}
              >
                {p}
              </EngineButton>
            ))}
            <Badge tone="neutral">{rows.length} vouchers</Badge>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1">
              <span className="text-[var(--uie-text-muted)]">Tax Mask:</span>
              {(['last4', 'first-last', 'full'] as MaskingStrategy[]).map((s) => (
                <EngineButton
                  key={s}
                  onClick={() => setMaskStrategy(s)}
                  className={`px-1.5 py-0.5 rounded text-[11px] font-mono ${
                    maskStrategy === s
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                  }`}
                >
                  {s}
                </EngineButton>
              ))}
            </div>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <EngineCheckbox checked={enableColumnBorders} onChange={(c) => setEnableColumnBorders(c)} />
              Borders
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <EngineCheckbox checked={enableStripedRows} onChange={(c) => setEnableStripedRows(c)} />
              Zebra
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <EngineCheckbox checked={enableColumnResize} onChange={(c) => setEnableColumnResize(c)} />
              Resize
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <EngineCheckbox checked={privacyMasked} onChange={(c) => setPrivacyMasked(c)} />
              Mask PII
            </label>
          </div>
        </div>
      </div>

      <DataTableBlock
        schema={liveSchema}
        onBulkAction={(actionId, selectedRows) => {
          pushToast({
            tone: actionId === 'flag' ? 'warning' : 'success',
            title: `Bulk action "${actionId}" executed`,
            description: `Applied to ${selectedRows.length} selected voucher(s).`,
          });
        }}
      />

      <ImportWizardModal
        open={importOpen}
        targetFields={IMPORT_TARGET_FIELDS}
        onImportRows={(imported) => {
          const stamped: ShowcaseTransactionRow[] = imported.map((r, i) => {
            const d = Number(r.debit ?? 500) || 0;
            const c = Number(r.credit ?? 0) || 0;
            return {
              id: `imp_${Date.now()}_${i}`,
              voucherNo: String(r.voucherNo || `IMP-2026-${900 + i}`),
              vendorName: String(r.vendorName || 'Imported Counterparty'),
              department: 'Finance',
              category: 'OpEx',
              amount: Math.max(d, c),
              debit: d,
              credit: c,
              taxIdMasked: '27IMP9900K1Z4',
              progressPct: 100,
              trend: [40, 50, 55, 65, 70],
              status: 'Draft',
              postedAt: new Date().toISOString(),
            };
          });
          setRows((prev) => [...stamped, ...prev]);
          pushToast({
            tone: 'success',
            title: `Imported ${stamped.length} voucher row(s)`,
            description: 'Prepended cleanly into live DataTableStore.',
          });
        }}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { BookOpenCheck, CheckCircle2, FileSpreadsheet, Layers } from 'lucide-react';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button } from '../../../ui-engine/react/primitives/Button';
import { SegmentedControl } from '../../../ui-engine/react/primitives/NavigationPrimitives';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { SideDrawer } from '../../../ui-engine/react/overlays/SideDrawer';
import { DataTableBlock } from '../../../ui-engine/react/table/DataTableBlock';
import type { StateSyncMode } from '../../../ui-engine/core/engines/control-engine/types';
import type { TableBulkActionsPlacement } from '../../../ui-engine/core/schemas/table.schema';
import { INITIAL_LEDGER_ENTRIES } from '../data';
import { buildGeneralLedgerTableSchema } from '../tables';
import type { LedgerEntryRecord } from '../types';
import { SummaryCards, type SummaryCardItem } from '../components/SummaryCards';

type LedgerFilterScope = 'all' | 'debits' | 'credits' | 'audit';

export const GeneralLedgerView: React.FC<{
  initialPaginationMode?: 'numbered' | 'infinite';
  onToast?: (msg: string) => void;
}> = ({ initialPaginationMode = 'numbered', onToast }) => {
  const [entries, setEntries] = useState<LedgerEntryRecord[]>(INITIAL_LEDGER_ENTRIES);
  const [scopeFilter, setScopeFilter] = useState<LedgerFilterScope>('all');
  const [paginationMode, setPaginationMode] = useState<'numbered' | 'infinite'>(
    initialPaginationMode
  );
  const [stateSync, setStateSync] = useState<StateSyncMode>('state');
  const [columnBorders, setColumnBorders] = useState(true);
  const [stripedRows, setStripedRows] = useState(true);
  const [columnResize, setColumnResize] = useState(true);
  const [columnReorder, setColumnReorder] = useState(true);
  const [columnPinning, setColumnPinning] = useState(true);
  const [bulkPlacement, setBulkPlacement] = useState<TableBulkActionsPlacement>('floating-bottom');
  const [activeVoucher, setActiveVoucher] = useState<LedgerEntryRecord | null>(null);

  const totals = useMemo(() => {
    let debitSum = 0;
    let creditSum = 0;
    let auditCount = 0;
    for (const row of entries) {
      debitSum += row.debit;
      creditSum += row.credit;
      if (row.status === 'Pending Audit' || row.status === 'Flagged') auditCount += 1;
    }
    return { debitSum, creditSum, auditCount, netDiff: debitSum - creditSum };
  }, [entries]);

  const summaryItems: SummaryCardItem<LedgerFilterScope>[] = useMemo(
    () => [
      {
        id: 'all',
        label: 'Ledger Journal Entries',
        value: String(entries.length),
        meta: 'FY 2026–27 General Ledger',
      },
      {
        id: 'debits',
        label: 'Total Debits (Dr)',
        value: `$${totals.debitSum.toLocaleString()}`,
        meta: 'Click to view Debit entries',
      },
      {
        id: 'credits',
        label: 'Total Credits (Cr)',
        value: `$${totals.creditSum.toLocaleString()}`,
        meta: 'Click to view Credit entries',
      },
      {
        id: 'audit',
        label: 'Audit & Reconciliation Queue',
        value: String(totals.auditCount),
        meta:
          totals.netDiff === 0
            ? 'Trial Balance Matched'
            : `Net Movement $${Math.abs(totals.netDiff).toLocaleString()} ${
                totals.netDiff >= 0 ? 'Dr' : 'Cr'
              }`,
      },
    ],
    [entries.length, totals]
  );

  const visibleEntries = useMemo(() => {
    if (scopeFilter === 'debits') return entries.filter((e) => e.debit > 0);
    if (scopeFilter === 'credits') return entries.filter((e) => e.credit > 0);
    if (scopeFilter === 'audit') {
      return entries.filter((e) => e.status === 'Pending Audit' || e.status === 'Flagged');
    }
    return entries;
  }, [entries, scopeFilter]);

  const ledgerSchema = useMemo(
    () =>
      buildGeneralLedgerTableSchema(visibleEntries, {
        paginationMode,
        stateSync,
        enableColumnBorders: columnBorders,
        enableStripedRows: stripedRows,
        enableColumnResize: columnResize,
        enableColumnReorder: columnReorder,
        enableColumnPinning: columnPinning,
      }),
    [
      visibleEntries,
      paginationMode,
      stateSync,
      columnBorders,
      stripedRows,
      columnResize,
      columnReorder,
      columnPinning,
    ]
  );

  const toggleReconcile = (id: string) => {
    setEntries((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              status: row.status === 'Reconciled' ? 'Posted' : 'Reconciled',
            }
          : row
      )
    );
    setActiveVoucher((prev) =>
      prev && prev.id === id
        ? {
            ...prev,
            status: prev.status === 'Reconciled' ? 'Posted' : 'Reconciled',
          }
        : prev
    );
    onToast?.('Updated ledger voucher reconciliation status');
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-[var(--uie-radius-md)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] inline-flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--uie-text-primary)]">
                  General Ledger &amp; Account Statement
                </h2>
                <Badge tone="primary">
                  {paginationMode === 'infinite' ? 'Infinite Feed Mode' : 'Paginated Mode'}
                </Badge>
                <Badge tone="neutral">{visibleEntries.length} rows</Badge>
              </div>
              <p className="text-xs text-[var(--uie-text-muted)] mt-0.5">
                Developer-switchable Infinite Scroll vs Paginated navigation, sticky voucher &amp;
                account columns, live Debit/Credit totals footer, and double-entry drilldown.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--uie-text-secondary)]">
                <Layers className="w-3.5 h-3.5 text-[var(--uie-text-muted)]" />
                Scroll Mode
              </span>
              <SegmentedControl
                value={paginationMode}
                onChange={(val) => setPaginationMode(val === 'infinite' ? 'infinite' : 'numbered')}
                options={[
                  { label: 'Paginated', value: 'numbered' },
                  { label: 'Infinite', value: 'infinite' },
                ]}
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-[var(--uie-text-secondary)]">
                Sync
              </span>
              <SegmentedControl
                value={stateSync}
                onChange={(val) => setStateSync(val as StateSyncMode)}
                options={[
                  { label: 'State', value: 'state' },
                  { label: 'URL', value: 'url' },
                ]}
              />
            </div>
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-[var(--uie-border-subtle)] flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-[var(--uie-text-muted)] mr-1">
            Developer Table Features:
          </span>
          {(
            [
              { label: 'Column Borders', active: columnBorders, toggle: () => setColumnBorders((v) => !v) },
              { label: 'Zebra Rows', active: stripedRows, toggle: () => setStripedRows((v) => !v) },
              { label: 'Drag Resize', active: columnResize, toggle: () => setColumnResize((v) => !v) },
              { label: 'Reorder', active: columnReorder, toggle: () => setColumnReorder((v) => !v) },
              { label: 'Pinning', active: columnPinning, toggle: () => setColumnPinning((v) => !v) },
            ] as const
          ).map((feat) => (
            <Button
              key={feat.label}
              size="xs"
              variant={feat.active ? 'soft' : 'outline'}
              intent={feat.active ? 'primary' : 'neutral'}
              aria-pressed={feat.active}
              onClick={feat.toggle}
            >
              {feat.label}: {feat.active ? 'ON' : 'OFF'}
            </Button>
          ))}
          <span className="ml-2 text-[11px] font-medium text-[var(--uie-text-muted)]">
            Multi-Select UI:
          </span>
          <SegmentedControl
            value={bulkPlacement}
            onChange={(val) => setBulkPlacement(val as TableBulkActionsPlacement)}
            options={[
              { label: 'Bottom Overlay', value: 'floating-bottom' },
              { label: 'Top Bar', value: 'top' },
              { label: 'Both', value: 'both' },
            ]}
          />
        </div>
      </Card>

      <SummaryCards items={summaryItems} activeId={scopeFilter} onSelect={setScopeFilter} />

      <Card>
        <DataTableBlock
          schema={ledgerSchema}
          paginationMode={paginationMode}
          enableColumnBorders={columnBorders}
          enableStripedRows={stripedRows}
          enableColumnResize={columnResize}
          bulkActionsPlacement={bulkPlacement}
          stateSync={stateSync}
          onRowAction={(actionId, row) => {
            if (actionId === 'reconcile') {
              toggleReconcile(row.id);
              return;
            }
            setActiveVoucher(row);
          }}
          onBulkAction={(actionId, selectedIds) => {
            if (selectedIds.length === 0) return;
            const idSet = new Set(selectedIds);
            const nextStatus: LedgerEntryRecord['status'] =
              actionId === 'mark-reconciled' ? 'Reconciled' : 'Flagged';
            setEntries((prev) =>
              prev.map((row) => (idSet.has(row.id) ? { ...row, status: nextStatus } : row))
            );
            onToast?.(`Updated ${selectedIds.length} entries to ${nextStatus}`);
          }}
          onToolbarAction={(actionId) => {
            if (actionId === 'new-journal') {
              const latest = entries[0];
              const nextSeq = 9085 + entries.length - INITIAL_LEDGER_ENTRIES.length;
              const amount = 2400;
              const nextBal = (latest?.runningBalance ?? 150000) + amount;
              const newEntry: LedgerEntryRecord = {
                id: `gl-${nextSeq}`,
                voucherNo: `JV-2026-${nextSeq}`,
                voucherType: 'Journal',
                postingDate: '2026-11-28',
                accountCode: '1010-CASH',
                accountName: 'Operating Bank - HDFC #4012',
                contraAccount: 'Patient & TPA Receivables (1200-AR)',
                costCenter: 'CC-TPA-05 • Revenue Cycle',
                narration: 'Manual cashless settlement posting added via ledger toolbar',
                referenceNo: `REF-${5100 + nextSeq}`,
                debit: amount,
                credit: 0,
                runningBalance: nextBal,
                balanceType: 'Dr',
                balanceSideLabel: 'Dr Balance',
                status: 'Posted',
                postedBy: 'Dr. Elena Rostova',
              };
              setEntries((prev) => [newEntry, ...prev]);
              setActiveVoucher(newEntry);
              onToast?.(`Posted manual voucher ${newEntry.voucherNo}`);
            } else if (actionId === 'refresh-ledger') {
              onToast?.('General Ledger trial balances refreshed');
            }
          }}
        />
      </Card>

      <SideDrawer
        open={Boolean(activeVoucher)}
        onClose={() => setActiveVoucher(null)}
        size="md"
        title={activeVoucher ? `Voucher ${activeVoucher.voucherNo}` : 'Journal Voucher'}
        subtitle={
          activeVoucher
            ? `${activeVoucher.voucherType} • Posted ${activeVoucher.postingDate} by ${activeVoucher.postedBy}`
            : undefined
        }
        footer={
          activeVoucher && (
            <div className="flex items-center justify-between gap-2 w-full">
              <Button variant="ghost" intent="neutral" onClick={() => setActiveVoucher(null)}>
                Close
              </Button>
              <Button
                variant="solid"
                intent="primary"
                leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                onClick={() => toggleReconcile(activeVoucher.id)}
              >
                {activeVoucher.status === 'Reconciled' ? 'Mark as Posted' : 'Mark Reconciled'}
              </Button>
            </div>
          )
        }
      >
        {activeVoucher && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono font-semibold text-[var(--uie-text-primary)]">
                  {activeVoucher.referenceNo}
                </span>
                <Badge
                  tone={
                    activeVoucher.status === 'Reconciled'
                      ? 'success'
                      : activeVoucher.status === 'Flagged'
                        ? 'danger'
                        : activeVoucher.status === 'Pending Audit'
                          ? 'warning'
                          : 'primary'
                  }
                >
                  {activeVoucher.status}
                </Badge>
              </div>
              <p className="text-[var(--uie-text-secondary)] leading-relaxed">
                {activeVoucher.narration}
              </p>
            </div>

            <div className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] overflow-hidden">
              <div className="px-3 py-2 bg-[var(--uie-bg-subtle)] border-b border-[var(--uie-border-default)] font-semibold text-[var(--uie-text-secondary)] flex items-center gap-1.5">
                <BookOpenCheck className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />
                <span>Double-Entry Posting Legs</span>
              </div>
              <div className="divide-y divide-[var(--uie-border-subtle)]">
                <div className="p-3 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[var(--uie-text-primary)]">
                      {activeVoucher.accountName}
                    </div>
                    <div className="text-[11px] font-mono text-[var(--uie-text-muted)]">
                      {activeVoucher.accountCode} • {activeVoucher.costCenter}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-semibold text-[var(--uie-text-primary)]">
                      {activeVoucher.debit > 0
                        ? `Dr $${activeVoucher.debit.toLocaleString()}`
                        : `Cr $${activeVoucher.credit.toLocaleString()}`}
                    </div>
                    <div className="text-[10px] text-[var(--uie-text-muted)]">Primary Leg</div>
                  </div>
                </div>
                <div className="p-3 flex items-center justify-between gap-2 bg-[var(--uie-bg-subtle)]/35">
                  <div>
                    <div className="font-medium text-[var(--uie-text-primary)]">
                      {activeVoucher.contraAccount}
                    </div>
                    <div className="text-[11px] text-[var(--uie-text-muted)]">
                      Offsetting Counter-Account
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums text-[var(--uie-text-secondary)]">
                    {activeVoucher.debit > 0
                      ? `Cr $${activeVoucher.debit.toLocaleString()}`
                      : `Dr $${activeVoucher.credit.toLocaleString()}`}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">
                <div className="text-[10px] uppercase tracking-wider text-[var(--uie-text-muted)]">
                  Closing Running Balance
                </div>
                <div className="font-mono font-semibold text-sm text-[var(--uie-text-primary)] mt-0.5 tabular-nums">
                  ${activeVoucher.runningBalance.toLocaleString()} {activeVoucher.balanceType}
                </div>
              </div>
              <div className="p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">
                <div className="text-[10px] uppercase tracking-wider text-[var(--uie-text-muted)]">
                  Prepared / Posted By
                </div>
                <div className="font-medium text-sm text-[var(--uie-text-primary)] mt-0.5">
                  {activeVoucher.postedBy}
                </div>
              </div>
            </div>
          </div>
        )}
      </SideDrawer>
    </div>
  );
};

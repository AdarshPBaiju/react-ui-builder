import React from 'react';
import type { TableSchema } from '../../../ui-engine/core/schemas/table.schema';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { DataTableBlock } from '../../../ui-engine/react/table/DataTableBlock';
import { SummaryCards, type SummaryCardItem } from '../components/SummaryCards';
import type { InvoiceRecord } from '../types';

export type InvoiceFilter = InvoiceRecord['status'] | 'all';

const SUMMARY_ITEMS: SummaryCardItem<InvoiceFilter>[] = [
  { id: 'all', label: 'Total Receivables', value: '$127,300', meta: '+12.4% vs last month' },
  { id: 'paid', label: 'Customers', value: '148', meta: '34 Corporate & TPA Accounts' },
  { id: 'overdue', label: 'Outstanding Overdue', value: '$32,200', meta: '2 Invoices Overdue' },
  { id: 'pending', label: 'Collection Rate', value: '86.4%', meta: '2 Invoices Pending Settlement' },
];

export const AccountingModuleView: React.FC<{
  filter: InvoiceFilter;
  onFilterChange: (filter: InvoiceFilter) => void;
  tableSchema: TableSchema<InvoiceRecord>;
  onOpenInvoice: (id: string) => void;
  onOpenInvoiceDetail?: (id: string) => void;
}> = ({ filter, onFilterChange, tableSchema, onOpenInvoice, onOpenInvoiceDetail }) => (
  <>
    <SummaryCards items={SUMMARY_ITEMS} activeId={filter} onSelect={onFilterChange} />
    <Card>
      <DataTableBlock
        schema={tableSchema}
        onRowAction={(actionId, row) => {
          const id = String(row.id);
          if (actionId === 'detail' && onOpenInvoiceDetail) onOpenInvoiceDetail(id);
          else onOpenInvoice(id);
        }}
      />
    </Card>
  </>
);

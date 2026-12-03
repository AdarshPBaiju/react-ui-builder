import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { defineForm } from '../core/schemas/builders';
import { FormStore } from '../core/engines/form-engine/form-store';
import { RowDraftBuffer, getOffGridRowErrors } from '../core/engines/form-engine/row-draft-buffer';
import { parseClipboardGrid } from '../core/engines/form-engine/clipboard-grid';
import { TableStore } from '../core/engines/table-engine/table-store';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { DataTableBlock } from '../react/table/DataTableBlock';
import { EditableGridForm } from '../react/form/EditableGridForm';
import { ErrorStepperBar, WarningAcknowledgeBar } from '../react/form/errors/ErrorStepperBar';

describe('Phase 2: Enterprise DataTable, ColumnChooser, EditableGridForm & RowEditor', () => {
  it('exports the selected visible table rows as clipboard-ready TSV with normalized cell boundaries', () => {
    const store = new TableStore({
      id: 'tsv-copy', mode: 'fe', enableRowSelection: true,
      columns: [{ id: 'name', header: 'Name' }, { id: 'note', header: 'Note' }],
      data: [{ id: 'a', name: 'A\tB', note: 'line\none' }, { id: 'b', name: 'Second', note: 'kept' }],
    });
    store.toggleRowSelection('a');
    expect(store.exportTsv('selected')).toBe('Name\tNote\nA B\tline one');
  });

  it('controls table header visibility and computes sparse BE fields projection', () => {
    const store = new TableStore({
      id: 'inv-table',
      mode: 'be',
      columns: [
        { id: 'invoiceNo', header: 'Invoice #', lockedVisible: true, priority: 1, backendField: 'invoice_no' },
        { id: 'customer', header: 'Customer', priority: 1, backendField: 'customer_name' },
        { id: 'internalNote', header: 'Internal Note', defaultVisible: false, priority: 3, backendField: 'internal_note' },
      ],
      data: [{ id: '1', invoiceNo: 'INV-1', customer: 'Acme' }],
    });

    expect(store.getProjectedBackendFields()).toEqual(['id', 'invoice_no', 'customer_name']);
    store.toggleColumnVisibility('internalNote');
    expect(store.getProjectedBackendFields()).toEqual(['id', 'invoice_no', 'customer_name', 'internal_note']);
    // Locked column cannot be toggled off
    store.toggleColumnVisibility('invoiceNo');
    expect(store.getVisibleColumns().some((c) => c.id === 'invoiceNo')).toBe(true);

    render(
      <UIControlProvider config={uiControlConfig}>
        <DataTableBlock schema={store.schema} store={store} />
      </UIControlProvider>
    );
    expect(screen.getByText('INV-1')).toBeInTheDocument();
  });

  it('parses Excel TSV paste, manages staged-apply RowDraftBuffer, switches Drawer<->Modal, and surfaces off-grid errors', async () => {
    const pasted = parseClipboardGrid('SKU-1\t5\nSKU-2\t10', [
      { kind: 'field', name: 'sku', type: 'text', label: 'SKU' },
      { kind: 'field', name: 'qty', type: 'number', label: 'Qty' },
    ]);
    expect(pasted).toEqual([
      { sku: 'SKU-1', qty: 5 },
      { sku: 'SKU-2', qty: 10 },
    ]);

    const schema = defineForm({
      id: 'grid-form',
      initialValues: {
        items: [{ sku: 'ITEM-A', qty: 2, hsn: '' }],
      },
      layout: [
        {
          kind: 'repeater',
          name: 'items',
          label: 'Lines',
          mode: 'editable-grid',
          rowEditor: { defaultSurface: 'drawer-right', allowUserSurfaceSwitch: true, commitMode: 'live-sync' },
          fields: [
            { kind: 'field', name: 'sku', type: 'text', label: 'SKU', gridPlacement: 'inline-pinned' },
            { kind: 'field', name: 'qty', type: 'number', label: 'Qty', gridPlacement: 'inline-pinned' },
            { kind: 'field', name: 'hsn', type: 'text', label: 'HSN Code', gridPlacement: 'overlay-only', validation: { required: true } },
          ],
        },
      ],
    });

    const store = new FormStore(schema);
    store.validate();

    const rowId = (store.getFieldValue('items') as Array<{ _rowId: string }>)[0]._rowId;
    const offGrid = getOffGridRowErrors(store.issueStore, 'items', rowId, new Set(['sku', 'qty']));
    expect(offGrid.count).toBe(1);

    const draft = new RowDraftBuffer();
    draft.open('items', { _rowId: rowId, sku: 'ITEM-A', hsn: '' });
    draft.updateField('hsn', '998314');
    expect(draft.commit()?.hsn).toBe('998314');

    const repeaterNode = schema.layout[0];
    if (repeaterNode.kind !== 'repeater') throw new Error('Expected repeater');

    render(
      <UIControlProvider config={uiControlConfig}>
        <EditableGridForm store={store} node={repeaterNode} />
      </UIControlProvider>
    );

    const editBtn = screen.getByRole('button', { name: /Edit · 1/i });
    fireEvent.click(editBtn);

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByLabelText(/HSN Code/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Switch to Modal/i }));
    expect(screen.getByRole('button', { name: /Switch to Drawer/i })).toBeInTheDocument();
  });

  it('renders ErrorStepperBar and WarningAcknowledgeBar cleanly', () => {
    const issues = [
      { id: '1', path: 'a', source: 'fe-sync' as const, severity: 'error' as const, code: 'REQ', message: 'A required' },
      { id: '2', path: 'b', source: 'fe-cross' as const, severity: 'warning' as const, code: 'LOW', message: 'Low margin' },
    ];
    let acked = false;

    render(
      <UIControlProvider config={uiControlConfig}>
        <ErrorStepperBar issues={issues} onJumpToIssue={() => {}} />
        <WarningAcknowledgeBar issues={issues} acknowledged={acked} onAcknowledge={() => { acked = true; }} />
      </UIControlProvider>
    );

    expect(screen.getByText(/Error 1 of 1/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Acknowledge warnings/i }));
    expect(acked).toBe(true);
  });

  it('supports BOTH normal predefined quick filters and advanced FilterBuilder (all operators) in DataTableBlock', () => {
    const schema = {
      id: 'filter-test-tbl',
      title: 'Invoices',
      mode: 'fe' as const,
      filterMode: 'both' as const,
      predefinedFilters: [
        {
          id: 'qf-status',
          field: 'status',
          label: 'Status',
          type: 'chips' as const,
          options: [
            { label: 'Paid', value: 'Paid' },
            { label: 'Overdue', value: 'Overdue' },
          ],
        },
        {
          id: 'qf-big',
          field: 'amount',
          label: 'High Value',
          type: 'preset' as const,
          presetConditions: [{ id: 'p-1', field: 'amount', op: 'gte' as const, value: 10000 }],
        },
      ],
      columns: [
        { id: 'invoiceNo', header: 'Invoice #', lockedVisible: true },
        { id: 'status', header: 'Status', format: 'badge' as const, badgeToneMap: { Paid: 'success' as const, Overdue: 'danger' as const } },
        { id: 'amount', header: 'Amount', format: 'currency' as const, filterType: 'number' as const },
      ],
      data: [
        { id: '1', invoiceNo: 'INV-100', status: 'Paid', amount: 15000 },
        { id: '2', invoiceNo: 'INV-200', status: 'Overdue', amount: 4000 },
        { id: '3', invoiceNo: 'INV-300', status: 'Overdue', amount: 12000 },
      ],
    };

    render(
      <UIControlProvider config={uiControlConfig}>
        <DataTableBlock schema={schema} />
      </UIControlProvider>
    );

    // Click Status quick filter pill to open dropdown, then select Overdue
    fireEvent.click(screen.getByRole('button', { name: 'Status filter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Overdue' }));
    expect(screen.queryByText('INV-100')).not.toBeInTheDocument();
    expect(screen.getByText('INV-200')).toBeInTheDocument();
    expect(screen.getByText('INV-300')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'High Value' }));
    expect(screen.queryByText('INV-200')).not.toBeInTheDocument();
    expect(screen.getByText('INV-300')).toBeInTheDocument();

    // Advanced FilterBuilder opens as a dropdown and adds rules with custom StyledSelect UI
    fireEvent.click(screen.getByRole('button', { name: /Filter Builder/i }));
    fireEvent.click(screen.getByRole('button', { name: /Add Filter/i }));
    const opTrigger = screen.getByRole('combobox', { name: 'Filter operator' });
    expect(opTrigger).toBeInTheDocument();
    fireEvent.click(opTrigger);
    fireEvent.click(screen.getByRole('option', { name: 'Equals' }));
    expect(opTrigger).toHaveTextContent('Equals');
  });
});

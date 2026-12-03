import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { DataTableBlock } from '../react/table/DataTableBlock';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import type { TableSchema } from '../core/schemas/table.schema';

const schema: TableSchema = {
  id: 'directory-preset-regression', mode: 'fe', toolbarLayout: 'compact-list',
  toolbarItemOrder: ['page-size', 'criteria', 'refresh', 'columns', 'add'],
  paginationAppearance: 'minimal', pageSizeControlPosition: 'toolbar',
  pageSize: 1, enableColumnChooser: true, columnChooserLabel: 'Extra Fields',
  toolbarActions: [{ id: 'add', label: 'Add' }, { id: 'criteria', label: 'Criteria: All' }],
  columns: [{ id: 'name', header: 'Name', cellActionId: 'view', privacySensitive: true }, { id: 'dept', header: 'Department', defaultVisible: false }],
  data: [{ id: '1', name: 'First', dept: 'Lab' }, { id: '2', name: 'Second', dept: 'Ward' }],
};

describe('Reusable directory preset', () => {
  it('orders actual toolbar controls with missing optional items and opens the column chooser', () => {
    const onRowAction = vi.fn();
    const { container } = render(<UIControlProvider config={uiControlConfig}><DataTableBlock schema={schema} onRefresh={() => {}} onRowAction={onRowAction} /></UIControlProvider>);
    const toolbar = container.querySelector('.uie-directory-actions')!;
    expect(Array.from(toolbar.children).map(node => node.getAttribute('data-toolbar-item'))).toEqual(['page-size', 'criteria', 'refresh', 'columns', 'add']);
    fireEvent.click(screen.getByRole('button', { name: 'First' }));
    expect(onRowAction).toHaveBeenCalledWith('view', expect.objectContaining({ id: '1' }), 0);
    fireEvent.click(screen.getByRole('button', { name: 'Extra Fields' }));
    expect(screen.getByPlaceholderText('Search headers…')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Last page' })).not.toBeInTheDocument();
  });
  it('moves secondary actions into More at constrained widths and dismisses with Escape', async () => {
    render(<UIControlProvider config={uiControlConfig}><DataTableBlock schema={{ ...schema, id: 'overflow-directory', toolbarPrimaryItems: ['add'] }} /></UIControlProvider>);
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Criteria: All' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(await screen.findByRole('button', { name: 'Criteria: All' })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'More table actions' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus();
  });
  it('keeps privacy-sensitive cell actions masked and non-interactive', () => {
    render(<UIControlProvider config={uiControlConfig}><DataTableBlock schema={{ ...schema, id: 'masked-directory', privacyMasked: true }} /></UIControlProvider>);
    expect(screen.queryByRole('button', { name: 'First' })).not.toBeInTheDocument();
    expect(screen.getByText('First')).toHaveClass('blur-[5px]');
  });
});

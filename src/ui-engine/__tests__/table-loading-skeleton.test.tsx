import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { TableSchema } from '../core/schemas/table.schema';
import { DataTableBlock } from '../react/table/DataTableBlock';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';

const schema: TableSchema = {
  id: 'loading-skeleton-table',
  mode: 'fe',
  pageSize: 10,
  loading: { initial: true, rows: 3, announcement: 'Loading employee records' },
  enableRowSelection: true,
  columns: [
    { id: 'name', header: 'Name' },
    { id: 'department', header: 'Department' },
  ],
  rowActions: [{ id: 'view', label: 'View', actionType: 'custom' }],
  data: [{ id: '1', name: 'Ada', department: 'Engineering' }],
};

describe('DataTableBlock loading skeleton', () => {
  it('renders configurable semantic skeleton rows with a live announcement', () => {
    const { container } = render(
      <UIControlProvider config={uiControlConfig}>
        <DataTableBlock schema={schema} stateSync="state" />
      </UIControlProvider>
    );

    expect(screen.getByRole('status')).toHaveTextContent('Loading employee records');
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
    expect(container.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(container.querySelectorAll('tbody .uie-skeleton-block').length).toBeGreaterThanOrEqual(6);
    expect(screen.queryByText('Ada')).not.toBeInTheDocument();
  });

  it('lets the live loading prop resolve an initially loading table', () => {
    const { rerender } = render(
      <UIControlProvider config={uiControlConfig}>
        <DataTableBlock schema={schema} isLoading={false} stateSync="state" />
      </UIControlProvider>
    );

    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByText('Ada')).toBeInTheDocument();

    rerender(
      <UIControlProvider config={uiControlConfig}>
        <DataTableBlock schema={schema} isLoading stateSync="state" />
      </UIControlProvider>
    );
    expect(screen.getByRole('status')).toHaveTextContent('Loading employee records');
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  });
});

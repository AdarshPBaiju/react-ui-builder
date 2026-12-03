import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TableFormField } from '../react/table-form/TableFormField';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { exportSpreadsheetTemplate, parseSpreadsheetClipboard } from '../core/engines/table-form-engine/table-form-core';

afterEach(() => vi.unstubAllGlobals());

describe('TableForm spreadsheet handoff', () => {
  it('round-trips quoted tabs, newlines, and quotes without corrupting cell data', () => {
    const rows = [{ sku: 'A\tB', note: 'line one\nline two "quoted"' }];
    const text = exportSpreadsheetTemplate([{ name: 'sku' }, { name: 'note' }], rows);
    expect(parseSpreadsheetClipboard(text)).toEqual([
      ['sku', 'note'],
      ['A\tB', 'line one\nline two "quoted"'],
    ]);
  });

  it('imports its own header template, respects maxRows, and downloads a configured template', async () => {
    const onChange = vi.fn();
    const createObjectURL = vi.fn(() => 'blob:table-template');
    const revokeObjectURL = vi.fn();
    const BrowserURL = Object.assign(class {}, { createObjectURL, revokeObjectURL });
    vi.stubGlobal('URL', BrowserURL);
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(
      <UIControlProvider config={uiControlConfig}>
        <TableFormField
          field={{ name: 'items', label: 'Items' } as any}
          value={[{ sku: 'existing', qty: 1 }]}
          onChange={onChange}
          config={{
            maxRows: 2,
            templateFileName: 'inventory.tsv',
            templateExampleRows: [{ sku: 'SKU-001', qty: 4 }],
            columns: [
              { name: 'sku', type: 'text', label: 'SKU' },
              { name: 'qty', type: 'number', label: 'Quantity' },
              { name: 'total', type: 'number', label: 'Total', compute: 'qty * 2' },
            ],
          }}
        />
      </UIControlProvider>
    );

    fireEvent.paste(screen.getByRole('grid'), {
      clipboardData: { getData: () => 'sku\tqty\n"SKU\t002"\t3\nSKU-003\t5' },
    });
    expect(onChange).toHaveBeenCalledWith(
      [
        { sku: 'existing', qty: 1, total: 2 },
        { sku: 'SKU\t002', qty: 3, total: 6 },
      ],
      { discrete: true }
    );
    expect(screen.getByText(/1 row\(s\) skipped at the maximum row limit/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Download Template' }));
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalled();
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:table-template'));
  });
});

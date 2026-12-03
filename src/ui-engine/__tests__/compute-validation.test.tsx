import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { defineForm } from '../core/schemas/builders';
import { runComputeGraph } from '../core/engines/rule-engine/compute-graph';
import { FormStore } from '../core/engines/form-engine/form-store';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { FormRenderer } from '../react/form/FormRenderer';
import { validateSingleField } from '../core/engines/validation-engine/validation-runner';

describe('Topological Compute Graph & Unified FE+BE Validation Engine', () => {
  it('validates multi-select minimum and maximum counts on submit values, including indexed output', () => {
    const field = { kind: 'field' as const, name: 'reviewers', type: 'multi-select' as const, label: 'Reviewers', selectConfig: { minSelections: 2, maxSelections: 4, outputFormat: 'indexed' as const } };
    const meta = { field, fullPath: 'reviewers', visible: true, required: false };
    expect(validateSingleField(meta, { reviewers: [{ index: 0, value: 'ari' }] }).map((issue) => issue.code)).toEqual(['MIN_SELECTIONS']);
    expect(validateSingleField(meta, { reviewers: Array.from({ length: 5 }, (_, index) => ({ index, value: `r${index}` })) }).map((issue) => issue.code)).toEqual(['MAX_SELECTIONS']);
    expect(validateSingleField(meta, { reviewers: [{ index: 0, value: 'ari' }, { index: 1, value: 'bea' }] })).toEqual([]);
  });

  it('resolves multi-step chained compute dependencies in topological order and detects cycles', () => {
    const res = runComputeGraph(
      { qty: 3, price: 100, taxRate: 0.1 },
      [
        { targetPath: 'grandTotal', rule: { op: 'sum', args: ['subtotal', 'tax'] } },
        { targetPath: 'tax', rule: { op: 'multiply', args: ['subtotal', 'taxRate'] } },
        { targetPath: 'subtotal', rule: { op: 'multiply', args: ['qty', 'price'] } },
      ]
    );

    expect(res.cyclesDetected).toEqual([]);
    expect(res.executionOrder).toEqual(['subtotal', 'tax', 'grandTotal']);
    expect(res.values.subtotal).toBe(300);
    expect(res.values.tax).toBe(30);
    expect(res.values.grandTotal).toBe(330);

    const cyclic = runComputeGraph(
      { a: 1, b: 2 },
      [
        { targetPath: 'a', rule: { op: 'sum', args: ['b'] } },
        { targetPath: 'b', rule: { op: 'sum', args: ['a'] } },
      ]
    );
    expect(cyclic.cyclesDetected.length).toBe(1);
  });

  it('preserves BE field errors across FE validation, translates snake_case + _rowId, promotes orphans, and jumps into collapsed tabs', async () => {
    const schema = defineForm({
      id: 'err-routing',
      initialValues: {
        postalCode: '123',
        country: 'IN',
        items: [{ taxRate: 18 }, { taxRate: 28 }],
      },
      layout: [
        {
          kind: 'tabs',
          id: 'main-tabs',
          defaultTabId: 't1',
          tabs: [
            {
              id: 't1',
              label: 'General',
              children: [
                {
                  kind: 'field',
                  name: 'country',
                  type: 'text',
                  label: 'Country',
                },
                {
                  kind: 'field',
                  name: 'postalCode',
                  backendKey: 'postal_code',
                  type: 'text',
                  label: 'Postal Code',
                  clearBeErrorOnDeps: ['country'],
                  validation: { required: true },
                },
              ],
            },
            {
              id: 't2',
              label: 'Billing',
              children: [
                {
                  kind: 'field',
                  name: 'secretTaxId',
                  type: 'text',
                  label: 'Tax ID',
                  validation: { required: true },
                },
              ],
            },
          ],
        },
        {
          kind: 'repeater',
          name: 'items',
          label: 'Lines',
          fields: [{ kind: 'field', name: 'taxRate', backendKey: 'tax_rate', type: 'number', label: 'Tax %' }],
        },
      ],
    });

    const store = new FormStore(schema);
    const snapRows = store.captureRowIdSnapshot().items;
    const secondRowId = snapRows[1];

    // Reorder rows while request is in flight!
    store.moveRepeaterRow('items', 1, 0);

    store.hydrateBackendError(
      {
        kind: 'validation',
        code: 'VALIDATION_ERROR',
        message: 'Server rejected',
        fieldErrors: {
          postal_code: ['Invalid postal code for IN'],
          'items[1].tax_rate': ['Exceeds max slab'],
          hidden_backend_flag: ['Account frozen by compliance'],
        },
      },
      { items: snapRows }
    );

    // FE validation on another field must NOT clobber BE error on postalCode
    store.validate();
    expect(store.issueStore.getByPath('postalCode')[0]?.source).toBe('be-field');

    // Positional index [1] mapped cleanly to secondRowId even after reorder!
    expect(store.issueStore.getByPath(`items.${secondRowId}.taxRate`)[0]?.message).toBe('Exceeds max slab');

    // Orphan error promoted to _form banner
    expect(store.issueStore.getByPath('_form').some((i) => i.message.includes('Account frozen'))).toBe(true);

    // Editing dependency `country` clears BE error on `postalCode` via clearOnDepsChange
    store.setValue('country', 'US', { discrete: true });
    expect(store.issueStore.getByPath('postalCode').length).toBe(0);

    // Render and test jumpToIssue switching tab from General -> Billing on submit failure
    render(
      <UIControlProvider config={uiControlConfig}>
        <FormRenderer schema={schema} store={store} />
      </UIControlProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /submit/i }));
    const taxJumpBtn = await screen.findByRole('button', { name: /Tax ID is required/i });
    fireEvent.click(taxJumpBtn);
    await waitFor(() => {
      expect(screen.getByLabelText(/Tax ID/i)).toBeInTheDocument();
    });
  });
});

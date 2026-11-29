import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { defineForm } from '../core/schemas/builders';
import { FormStore } from '../core/engines/form-engine/form-store';
import { buildJsonPatchOps, getDirtyValues } from '../core/engines/form-engine/diff-patch';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { useFormFieldValue } from '../react/hooks/useFormEngine';
import { PageRenderer } from '../react/page/PageRenderer';
import { KeymapProvider } from '../react/keymap/KeymapProvider';
import { FormRenderer } from '../react/form/FormRenderer';
import { onboardingWizardPage } from '../../demo/platform/platform.pages';

describe('FormStore & Keystroke Render Isolation', () => {
  it('prevents sibling input re-renders when typing via useSyncExternalStore path selectors', () => {
    const schema = defineForm({
      id: 'isolation-form',
      initialValues: { firstName: 'Ada', lastName: 'Lovelace' },
      layout: [
        { kind: 'field', name: 'firstName', type: 'text', label: 'First Name' },
        { kind: 'field', name: 'lastName', type: 'text', label: 'Last Name' },
      ],
    });
    const store = new FormStore(schema);
    let lastNameRenders = 0;

    const FirstInput = () => {
      const val = useFormFieldValue<string>(store, 'firstName');
      return (
        <input
          aria-label="First"
          value={val ?? ''}
          onChange={(e) => store.setValue('firstName', e.target.value)}
        />
      );
    };

    const LastInput = () => {
      lastNameRenders++;
      const val = useFormFieldValue<string>(store, 'lastName');
      return (
        <input
          aria-label="Last"
          value={val ?? ''}
          onChange={(e) => store.setValue('lastName', e.target.value)}
        />
      );
    };

    render(
      <UIControlProvider config={uiControlConfig}>
        <FirstInput />
        <LastInput />
      </UIControlProvider>
    );

    expect(lastNameRenders).toBe(1);
    fireEvent.change(screen.getByLabelText('First'), { target: { value: 'Grace' } });
    fireEvent.change(screen.getByLabelText('First'), { target: { value: 'Grace H' } });
    expect(lastNameRenders).toBe(1);
  });

  it('maintains stable _rowId across reorder/delete and strips internal metadata on submit', async () => {
    const schema = defineForm({
      id: 'repeater-id-test',
      initialValues: {
        items: [
          { sku: 'A1', qty: 1 },
          { sku: 'B2', qty: 2 },
        ],
      },
      layout: [
        {
          kind: 'repeater',
          name: 'items',
          label: 'Items',
          fields: [
            { kind: 'field', name: 'sku', type: 'text', label: 'SKU' },
            { kind: 'field', name: 'qty', type: 'number', label: 'Qty' },
          ],
        },
      ],
    });

    const store = new FormStore(schema);
    const initialRows = store.getFieldValue('items') as Array<{ _rowId: string; sku: string }>;
    const rowBId = initialRows[1]._rowId;
    expect(rowBId).toMatch(/^r_/);

    store.moveRepeaterRow('items', 1, 0);
    const reordered = store.getFieldValue('items') as Array<{ _rowId: string; sku: string }>;
    expect(reordered[0]._rowId).toBe(rowBId);
    expect(reordered[0].sku).toBe('B2');

    const submitSpy = vi.fn();
    await store.submit((payload) => submitSpy(payload));
    const submitted = submitSpy.mock.calls[0][0] as { items: Array<Record<string, unknown>> };
    expect(submitted.items[0]._rowId).toBeUndefined();
    expect(submitted.items[0].sku).toBe('B2');
  });

  it('computes leaf dirty values, RFC 6902 PATCH ops, and discrete undo/redo', () => {
    const schema = defineForm({
      id: 'patch-form',
      initialValues: { profile: { name: 'Initial', role: 'viewer' } },
      layout: [],
    });
    const store = new FormStore(schema);
    store.setValue('profile.role', 'admin', { discrete: true });

    const dirty = getDirtyValues({ profile: { name: 'Initial', role: 'viewer' } }, store.getSnapshot().values);
    expect(dirty).toEqual({ profile: { role: 'admin' } });

    const patch = buildJsonPatchOps({ profile: { name: 'Initial', role: 'viewer' } }, store.getSnapshot().values);
    expect(patch).toEqual([{ op: 'replace', path: '/profile/role', value: 'admin' }]);

    store.undo();
    expect(store.getFieldValue('profile.role')).toBe('viewer');
    store.redo();
    expect(store.getFieldValue('profile.role')).toBe('admin');
  });

  it('renders bound onboardingWizardPage without infinite loop and overrides browser Ctrl+S inside inputs', async () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <PageRenderer schema={onboardingWizardPage} />
      </UIControlProvider>
    );
    expect(screen.getByDisplayValue('Acme Robotics Pvt Ltd')).toBeInTheDocument();

    const onSubmit = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <KeymapProvider scope="window">
          <FormRenderer
            schema={defineForm({
              id: 'ctrl-s-form',
              layout: [{ kind: 'field', name: 'title', type: 'text', label: 'Title' }],
            })}
            onSubmit={onSubmit}
          />
        </KeymapProvider>
      </UIControlProvider>
    );

    const input = screen.getByLabelText('Title');
    const ev = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true });
    input.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);
    await new Promise((r) => setTimeout(r, 20));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

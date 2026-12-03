import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RemoteOptionPager } from '../core/engines/select-engine/remote-pager';
import { evaluateCreatableGate } from '../core/engines/select-engine/creatable-gate';
import { hydrateMissingSelectedOptions } from '../core/engines/select-engine/value-hydrator';
import { parsePhoneInput } from '../core/engines/phone-engine/phone-engine';
import { TreeEngine } from '../core/engines/tree-engine/tree-store';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { AdvancedSelectField } from '../react/fields/AdvancedSelectField';
import { PhoneField } from '../react/fields/PhoneField';
import { filterAndNormalizeOptions } from '../core/engines/select-engine/option-index';
import React from 'react';

describe('Async Race, Select Engine, Phone Engine & Tree Engine', () => {
  it('aborts stale remote option requests on rapid query changes', async () => {
    const pager = new RemoteOptionPager();
    const abortedSignals: boolean[] = [];

    const slowLoader = vi.fn(({ query, signal }: { query: string; signal: AbortSignal }) => {
      return new Promise<any>((resolve) => {
        signal.addEventListener('abort', () => abortedSignals.push(true));
        setTimeout(() => resolve({ items: [{ label: query, value: query }], hasMore: false }), query === 'first' ? 80 : 10);
      });
    });

    const p1 = pager.fetchFirstPage(slowLoader, { query: 'first', pageSize: 20, deps: {} });
    const p2 = pager.fetchFirstPage(slowLoader, { query: 'second', pageSize: 20, deps: {} });

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toBeNull();
    expect(r2?.items[0].value).toBe('second');
    expect(abortedSignals.length).toBeGreaterThanOrEqual(1);
  });

  it('hydrates off-page selected IDs, preserves archived values, and enforces RBAC on creatable Add', async () => {
    const hydrated = await hydrateMissingSelectedOptions(
      ['CUST-99', 'OLD-1'],
      [{ label: 'Active Co', value: 'CUST-1' }],
      async () => [{ label: 'Page 35 Customer', value: 'CUST-99' }]
    );
    expect(hydrated.get('CUST-99')?.label).toBe('Page 35 Customer');
    expect(hydrated.get('OLD-1')?.archived).toBe(true);

    const adminEval = evaluateCreatableGate(
      { enabled: true, trigger: 'on-no-match', strategy: 'inline-quick', permissions: { roles: ['admin'] } },
      { values: {}, permissions: { roles: ['admin'], scopes: [] } },
      { query: 'Acme', visibleOptionCount: 0, totalOptionCount: 3 }
    );
    expect(adminEval.visible).toBe(true);
    expect(adminEval.label).toContain('Acme');

    const viewerEval = evaluateCreatableGate(
      { enabled: true, trigger: 'on-no-match', strategy: 'inline-quick', permissions: { roles: ['admin'] } },
      { values: {}, permissions: { roles: ['viewer'], scopes: [] } },
      { query: 'Acme', visibleOptionCount: 0, totalOptionCount: 3 }
    );
    expect(viewerEval.visible).toBe(false);
  });

  it('renders AdvancedSelectField infinite scroll + nullPolicy + quick create', async () => {
    const loader = vi.fn(async ({ page }: { page: number }) => ({
      items: [{ label: `Vendor Page ${page}`, value: `v_${page}` }],
      hasMore: page === 1,
    }));

    const onChange = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <AdvancedSelectField
          field={{
            kind: 'field',
            name: 'vendor',
            type: 'select',
            label: 'Vendor',
            selectSource: { driver: 'be', loader, debounceMs: 0 },
            nullPolicy: {
              allowClear: true,
              explicitNullOption: { label: 'None / Unassigned', value: null },
            },
          }}
          path="vendor"
          value={null}
          onChange={onChange}
          onBlur={() => {}}
          disabled={false}
          readOnly={false}
          hasError={false}
          variantClass="uie-input-base"
          inputId="vendor-id"
          ruleContext={{ values: {} }}
        />
      </UIControlProvider>
    );

    fireEvent.click(screen.getByRole('combobox'));
    await waitFor(() => {
      expect(screen.getByText('Vendor Page 1')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('None / Unassigned'));
    expect(onChange).toHaveBeenCalledWith(null, { discrete: true });
  });

  it('keeps a multi-select capped at the developer limit while selected chips remain removable', () => {
    const onChange = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <AdvancedSelectField
          field={{ kind: 'field', name: 'teams', type: 'multi-select', label: 'Teams', selectConfig: { maxSelections: 1 }, options: [{ label: 'Alpha', value: 'a' }, { label: 'Beta', value: 'b' }] }}
          path="teams" value={['a']} onChange={onChange} onBlur={() => {}} disabled={false} readOnly={false}
          hasError={false} variantClass="uie-input-base" inputId="teams-id" ruleContext={{ values: {} }}
        />
      </UIControlProvider>
    );
    fireEvent.click(screen.getByRole('combobox'));
    expect(screen.getByRole('option', { name: 'Beta' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Alpha' }));
    expect(onChange).toHaveBeenCalledWith([], { discrete: true });
  });

  it('submits indexed choices as one ordered array field', () => {
    const onChange = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <AdvancedSelectField
          field={{ kind: 'field', name: 'reviewers', type: 'multi-select', label: 'Reviewers', selectConfig: { maxSelections: 4, outputFormat: 'indexed' }, options: [{ label: 'Ari', value: 'ari' }, { label: 'Bea', value: 'bea' }] }}
          path="reviewers" value={[]} onChange={onChange} onBlur={() => {}} disabled={false} readOnly={false}
          hasError={false} variantClass="uie-input-base" inputId="reviewers-id" ruleContext={{ values: {} }}
        />
      </UIControlProvider>
    );
    fireEvent.click(screen.getByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: 'Ari' }));
    expect(onChange).toHaveBeenCalledWith([{ index: 0, value: 'ari' }], { discrete: true });
  });

  it('parses international phone pastes and evaluates TreeEngine tri-state cascade', () => {
    const phone = parsePhoneInput('+91 98765-43210', 'US');
    expect(phone.country).toBe('IN');
    expect(phone.e164).toBe('+919876543210');
    expect(phone.isValid).toBe(true);

    const tree = new TreeEngine(
      [
        {
          id: 'eng',
          label: 'Engineering',
          value: 'eng',
          children: [
            { id: 'fe', label: 'Frontend', value: 'fe' },
            { id: 'be', label: 'Backend', value: 'be' },
          ],
        },
      ],
      'cascade-both'
    );

    const s1 = tree.toggleSelection('fe', []);
    expect(s1).toEqual(['fe']);
    const s2 = tree.toggleSelection('be', s1);
    expect(new Set(s2)).toEqual(new Set(['fe', 'be', 'eng']));
  });

  it('persists PhoneField country selection even when empty or sharing dial codes (+1 US/CA)', () => {
    const Harness: React.FC = () => {
      const [phoneVal, setPhoneVal] = React.useState<unknown>('');
      return (
        <UIControlProvider config={uiControlConfig}>
          <PhoneField
            field={{
              kind: 'field',
              name: 'phone',
              type: 'phone',
              label: 'Phone',
              phoneConfig: { defaultCountry: 'IN' },
            }}
            path="phone"
            value={phoneVal}
            onChange={(v) => setPhoneVal(v)}
            onBlur={() => {}}
            disabled={false}
            readOnly={false}
            hasError={false}
            variantClass="uie-input-base uie-input-outlined"
            inputId="phone-test"
          />
          <div data-testid="phone-e164">{String(phoneVal ?? '')}</div>
        </UIControlProvider>
      );
    };

    render(<Harness />);

    const trigger = screen.getByRole('button', { name: 'Select country dial code' });
    expect(trigger).toHaveTextContent('+91');

    // Open dropdown, search Canada (+1 shares dialCode with US), pick Canada while empty
    fireEvent.click(trigger);
    fireEvent.change(screen.getByPlaceholderText('Search country, ISO or +code…'), {
      target: { value: 'Canada' },
    });
    fireEvent.click(screen.getByRole('option', { name: /Canada/i }));

    // Canada +1 sticks even with empty digits
    expect(trigger).toHaveTextContent('CA');
    expect(trigger).toHaveTextContent('+1');

    // Typing national digits formats with +1 while keeping CA
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '4165550199' } });
    expect(screen.getByTestId('phone-e164')).toHaveTextContent('+14165550199');
    expect(trigger).toHaveTextContent('CA');
  });

  it('supports WeakMap-indexed custom searchFields and FE keyboard navigation in AdvancedSelectField', () => {
    const opts = [
      { label: 'India Hub', value: 'in', code: 'BLR-01', sublabel: 'Bengaluru DC' },
      { label: 'Germany Hub', value: 'de', code: 'FRA-02', sublabel: 'Frankfurt DC' },
      { label: 'Singapore Hub', value: 'sg', code: 'SIN-03', sublabel: 'Jurong DC' },
    ];

    const customFiltered = filterAndNormalizeOptions(opts, 'fra-02', { values: {} }, { searchFields: ['code'] });
    expect(customFiltered.map((x) => x.option.value)).toEqual(['de']);

    const onChange = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <AdvancedSelectField
          field={{
            kind: 'field',
            name: 'hub',
            type: 'select',
            label: 'Hub',
            options: opts,
          }}
          path="hub"
          value={null}
          onChange={onChange}
          onBlur={() => {}}
          disabled={false}
          readOnly={false}
          hasError={false}
          variantClass="uie-input-base uie-input-outlined"
          inputId="hub-select"
          ruleContext={{ values: {} }}
        />
      </UIControlProvider>
    );

    fireEvent.click(screen.getByRole('combobox'));
    const searchInput = screen.getByLabelText('Filter options');
    fireEvent.keyDown(searchInput, { key: 'ArrowDown' });
    fireEvent.keyDown(searchInput, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('de', { discrete: true });
  });
});

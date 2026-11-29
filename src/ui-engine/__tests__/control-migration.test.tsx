import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { resolveUIControl } from '../core/engines/control-engine/resolver';
import { applyIdMask } from '../core/engines/rule-engine/masking-engine';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { UIControlProvider, useUIControl } from '../react/providers/UIControlProvider';
import { ThemeModeToggle } from '../react/theme/ThemeModeToggle';
import { UIControlDrawer } from '../studio/UIControlDrawer';
import { EngineProvider } from '../react/providers/EngineProvider';
import { FormStore } from '../core/engines/form-engine/form-store';
import { FormStoreProvider, useLegacyFieldBridge } from '../react/hooks/useLegacyFieldBridge';
import { FormRenderer } from '../react/form/FormRenderer';
import { defineForm } from '../core/schemas/builders';

describe('UIControl Cascade, Container Isolation & Legacy Field Bridge', () => {
  it('merges preset -> mode -> breakpoint -> pageOverrides deterministically', () => {
    const resolved = resolveUIControl(
      {
        ...uiControlConfig,
        activePreset: 'neo-brutalist',
        activeMode: 'readOnly-audit',
        pageOverrides: {
          'invoice-page': {
            forms: { labelPlacement: 'left-inline' },
          },
        },
      },
      { breakpoint: 'desktop', pageId: 'invoice-page' }
    );

    expect(resolved.components.cardSurface).toBe('brutal');
    expect(resolved.tokens.density).toBe('compact'); // from readOnly-audit
    expect(resolved.forms.labelPlacement).toBe('left-inline'); // from pageOverrides
  });

  it('isolates scoped CSS tokens and bridges legacy React inputs into FormStore', () => {
    const schema = defineForm({
      id: 'legacy-bridge-form',
      initialValues: { legacyRef: 'REF-10' },
      layout: [{ kind: 'field', name: 'legacyRef', type: 'text', label: 'Legacy Ref' }],
    });
    const store = new FormStore(schema);

    const LegacyWidget = () => {
      const { value, onChange, onBlur } = useLegacyFieldBridge<string>('legacyRef');
      const { breakpoint } = useUIControl();
      return (
        <div>
          <span data-testid="bp">{breakpoint}</span>
          <input
            aria-label="Legacy Input"
            value={value ?? ''}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
          />
        </div>
      );
    };

    const { container } = render(
      <UIControlProvider config={uiControlConfig} scope="container" forcedBreakpoint="mobile">
        <FormStoreProvider store={store}>
          <LegacyWidget />
        </FormStoreProvider>
      </UIControlProvider>
    );

    expect(container.querySelector('[data-uie-root="true"]')).toBeInTheDocument();
    expect(screen.getByTestId('bp')).toHaveTextContent('mobile');

    fireEvent.change(screen.getByLabelText('Legacy Input'), { target: { value: 'REF-99' } });
    expect(store.getFieldValue('legacyRef')).toBe('REF-99');
  });

  it('supports configurable FE and BE ID masking strategies and temporary audit Reveal', async () => {
    expect(applyIdMask('tok_live_99a2f81b', { mode: 'fe', strategy: 'token-prefix' }).masked).toBe('tok_••••••f81b');
    expect(applyIdMask('GSTIN-29AAA9812', { mode: 'fe', strategy: 'first-last', showFirst: 3, showLast: 3 }).masked).toBe('GST••••••••812');
    expect(applyIdMask('•••• 8492', { mode: 'be' }).isAlreadyMasked).toBe(true);

    const onReveal = vi.fn(async () => '9988-7766-8492');
    const telemetryEmit = vi.fn();

    render(
      <UIControlProvider config={uiControlConfig}>
        <EngineProvider
          adapters={{
            telemetry: { emit: telemetryEmit },
            permissions: { roles: ['viewer'], scopes: ['pii:reveal'] },
          }}
        >
          <FormRenderer
            schema={defineForm({
              id: 'masked-id-form',
              initialValues: { govId: '•••• 8492' },
              layout: [
                {
                  kind: 'field',
                  name: 'govId',
                  type: 'text',
                  label: 'Gov ID',
                  masking: {
                    enabled: true,
                    mode: 'be',
                    allowReveal: true,
                    revealScopes: ['pii:reveal'],
                    onReveal,
                  },
                },
              ],
            })}
          />
        </EngineProvider>
      </UIControlProvider>
    );

    expect(screen.getByText('•••• 8492')).toBeInTheDocument();
    expect(screen.getByText('be mask')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Reveal Gov ID' }));
    await waitFor(() => {
      expect(screen.getByText('9988-7766-8492')).toBeInTheDocument();
    });
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(telemetryEmit).toHaveBeenCalledWith('pii_reveal', expect.objectContaining({ mode: 'be', path: 'govId' }));
  });

  it('syncs selected theme mode live between Navbar ThemeModeToggle and UIControlDrawer', () => {
    const allModesConfig = {
      ...uiControlConfig,
      theme: {
        ...uiControlConfig.theme,
        picker: {
          ...uiControlConfig.theme.picker,
          modes: [
            'light',
            'dark',
            'dark-oled',
            'dim',
            'high-contrast-light',
            'high-contrast-dark',
            'system',
          ] as NonNullable<typeof uiControlConfig.theme.picker.modes>,
        },
      },
    };
    render(
      <UIControlProvider config={allModesConfig}>
        <ThemeModeToggle />
        <UIControlDrawer open={true} activePageId="test" onClose={() => {}} />
      </UIControlProvider>
    );

    const navGroup = screen.getByRole('radiogroup', { name: 'Theme mode' });
    const drawerGroup = screen.getByRole('radiogroup', { name: 'Theme Mode' });

    // Navbar segmented toggle displays active mode and updates when selecting Dark immediately
    fireEvent.click(within(navGroup).getByRole('radio', { name: 'Dark' }));
    expect(within(navGroup).getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
    expect(within(drawerGroup).getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');

    // Selecting Light from UIControlDrawer segmented toggle syncs back to Navbar toggle immediately
    fireEvent.click(within(drawerGroup).getByRole('radio', { name: 'Light' }));
    expect(within(navGroup).getByRole('radio', { name: 'Light' })).toHaveAttribute('aria-checked', 'true');
    expect(within(drawerGroup).getByRole('radio', { name: 'Light' })).toHaveAttribute('aria-checked', 'true');

    // User controls for non-focus border width, focus border width, focus gap & padding propagate live to CSS vars
    const rootEl = document.querySelector('[data-uie-root="true"]') as HTMLElement;
    expect(rootEl.style.getPropertyValue('--uie-input-border-width')).toBe('1px');
    expect(rootEl.style.getPropertyValue('--uie-focus-border-width')).toBe('1px');
    expect(rootEl.style.getPropertyValue('--uie-focus-gap')).toBe('2px');
    expect(rootEl.style.getPropertyValue('--uie-input-pad-x')).toBe('14px');

    fireEvent.click(screen.getByRole('combobox', { name: 'Non-focus border width' }));
    fireEvent.click(screen.getByRole('option', { name: '0.5px (Hairline)' }));
    fireEvent.click(screen.getByRole('combobox', { name: 'Focus border gap' }));
    fireEvent.click(screen.getByRole('option', { name: '3px (Wide Space)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Relaxed (18px)' }));

    expect(rootEl.style.getPropertyValue('--uie-input-border-width')).toBe('0.5px');
    expect(rootEl.style.getPropertyValue('--uie-focus-gap')).toBe('3px');
    expect(rootEl.style.getPropertyValue('--uie-input-pad-x')).toBe('18px');
  });
});

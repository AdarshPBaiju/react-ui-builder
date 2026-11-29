import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { validateFormSchemaJSON } from '../core/schemas/validators';
import { serializeSchemaWithDiagnostics } from '../core/engines/schema-engine/serializer';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { KeymapProvider } from '../react/keymap/KeymapProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { StudioPage } from '../studio/StudioPage';
import { UIControlDrawer } from '../studio/UIControlDrawer';

describe('Phase 3: Visual Studio, Schema Meta-Validation, Serializer & UIControlDrawer', () => {
  it('flags non-serializable TS callbacks and catches malformed schema JSON via Zod', () => {
    const { json, diagnostics } = serializeSchemaWithDiagnostics({
      id: 'cb-form',
      layout: [
        {
          kind: 'field',
          name: 'x',
          type: 'text',
          label: 'X',
          visibleWhen: () => true,
        },
      ],
    });

    expect(diagnostics.length).toBe(1);
    expect(json).toContain('[TS_CALLBACK:visibleWhen]');

    const bad = validateFormSchemaJSON({ id: '', layout: [{ kind: 'field', name: '', type: 'text', label: 'A' }] });
    expect(bad.valid).toBe(false);
    expect(bad.issues.length).toBeGreaterThan(0);
  });

  it('adds fields inside StudioPage and switches presets live via UIControlDrawer', () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <StudioPage />
        <UIControlDrawer open={true} activePageId="studio" onClose={() => {}} />
      </UIControlProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Currency Input/i }));
    expect(screen.getAllByText(/Currency Input 5/i)).toHaveLength(2);

    const presetTrigger = screen.getByRole('combobox', { name: 'Design Preset' });
    fireEvent.click(presetTrigger);
    fireEvent.click(screen.getByRole('option', { name: 'Neo Brutalist' }));
    expect(presetTrigger).toHaveTextContent('Neo Brutalist');
  });

  it('supports groups, questionnaire visibleWhen rules, and Ctrl+S override in StudioPage', () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <KeymapProvider scope="window">
          <StudioPage />
        </KeymapProvider>
      </UIControlProvider>
    );

    // Add a Section Group and verify nested field addition
    fireEvent.click(screen.getByRole('button', { name: /Section Group/i }));
    expect(screen.getAllByText(/Group Section 5/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Currency Input/i }));
    expect(screen.getByLabelText('Condition source field')).toBeInTheDocument();

    // Ctrl+S should be intercepted by StudioPage cleanly
    const ev = new KeyboardEvent('keydown', { key: 's', ctrlKey: true, bubbles: true, cancelable: true });
    window.dispatchEvent(ev);
    expect(ev.defaultPrevented).toBe(true);

    // Distinct Mobile / Tablet / Desktop forced breakpoint preview attributes
    fireEvent.click(screen.getByRole('button', { name: /Tablet/i }));
    expect(screen.getByText(/Tablet · 540px · 2-Column Grid/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Mobile/i }));
    expect(screen.getByText(/Mobile · 360px · 1-Column Stack/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Desktop/i }));
    expect(screen.getByText(/Desktop · Full Width · 12-Column Grid/i)).toBeInTheDocument();

    // Advanced Studio: ID Masking toggle + TypeScript code output
    fireEvent.click(screen.getByLabelText(/Mask Field ID \/ PII Value/i));
    expect(screen.getByLabelText('Field masking mode')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /TypeScript/i }));
    expect(screen.getByText(/defineForm\(/i)).toBeInTheDocument();
  }, 15000);

  it('supports Questionnaire Builder mode, Advanced OptionsListEditor, Developer Override JSON merge & StudioPage props', () => {
    const onSaveSchema = vi.fn();

    render(
      <UIControlProvider config={uiControlConfig}>
        <KeymapProvider scope="window">
          <StudioPage
            initialMode="questionnaire"
            uiOverrides={{ tokens: { radiusScale: 'lg' } }}
            onSaveSchema={onSaveSchema}
            renderInspectorExtras={(node) => <div data-testid="custom-dev-slot">Extra:{node.kind}</div>}
          />
        </KeymapProvider>
      </UIControlProvider>
    );

    expect(screen.getByText(/Questionnaire Flow Mode/i)).toBeInTheDocument();
    expect(screen.getByTestId('custom-dev-slot')).toBeInTheDocument();

    // Load starter questionnaire with conditional branching
    fireEvent.click(screen.getByRole('button', { name: /Load Questionnaire Starter/i }));
    expect(screen.getByText(/1 Conditional Rules/i)).toBeInTheDocument();

    // Add an Advanced Select field and exercise OptionsListEditor (+ Add and Bulk Import)
    fireEvent.click(screen.getByRole('button', { name: /Advanced Select/i }));
    expect(screen.getByText(/Advanced Options List \(3\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /^Add$/i }));
    expect(screen.getByText(/Advanced Options List \(4\)/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Bulk/i }));
    const bulkTextarea = screen.getByPlaceholderText(/Enterprise \| enterprise/i);
    fireEvent.change(bulkTextarea, {
      target: { value: 'Custom Tier | custom_tier | Dedicated VPC | New\nStarter | starter' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Import Lines/i }));
    expect(screen.getByText(/Advanced Options List \(6\)/i)).toBeInTheDocument();

    // Apply Developer Override JSON patch to the selected field
    fireEvent.click(screen.getByRole('button', { name: /Developer Override \(JSON Merge\)/i }));
    const patchTextarea = screen.getByLabelText('Developer override JSON patch');
    fireEvent.change(patchTextarea, {
      target: { value: '{"placeholder":"Patched via Dev Override"}' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply Developer Override Patch/i }));
    expect(screen.getByDisplayValue('Patched via Dev Override')).toBeInTheDocument();

    // Verify Desktop preview frame maintains uncrushed minimum desktop width & forced desktop breakpoint
    fireEvent.click(screen.getByRole('button', { name: /Tablet/i }));
    expect(document.querySelector('[data-uie-forced-bp="true"]')).toHaveAttribute('data-uie-breakpoint', 'tablet');
    fireEvent.click(screen.getByRole('button', { name: /Desktop/i }));
    const desktopRoot = document.querySelector('[data-uie-forced-bp="true"][data-uie-breakpoint="desktop"]');
    expect(desktopRoot).toBeInTheDocument();
    expect(desktopRoot?.parentElement?.className).toContain('min-w-[780px]');

    // Save Schema callback invokes cleanly
    fireEvent.click(screen.getByRole('button', { name: /Save Schema/i }));
    expect(onSaveSchema).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(onSaveSchema.mock.calls[0][0])).toContain('custom_tier');
  }, 30000);
});

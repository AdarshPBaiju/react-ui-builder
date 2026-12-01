import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { TemporalSegmentInput } from '../react/fields/temporal/TemporalSegmentInput';
import { FieldRenderer } from '../react/fields/FieldRenderer';
import { FormStore } from '../core/engines/form-engine/form-store';
import { StudioPage } from '../studio/StudioPage';
import {
  formatRichTextOutput,
  sanitizeRichHtml,
} from '../core/engines/richtext-engine/sanitizer';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import type { FieldNode, FormSchema } from '../core/schemas/form.schema';

function ControlledTemporalHarness({
  field,
  initialValue = '',
}: {
  field: FieldNode;
  initialValue?: unknown;
}) {
  const [val, setVal] = useState<unknown>(initialValue);
  return (
    <UIControlProvider config={uiControlConfig}>
      <div>
        <TemporalSegmentInput
          field={field}
          path={field.name}
          value={val}
          onChange={(next) => setVal(next)}
          onBlur={() => {}}
          disabled={false}
          readOnly={false}
          hasError={false}
          variantClass="uie-input-base uie-input-md uie-input-outlined"
          inputId={`test-${field.name}`}
        />
        <output data-testid="temporal-value">{JSON.stringify(val)}</output>
      </div>
    </UIControlProvider>
  );
}

describe('Temporal Custom Time, Auto-Jump, Validation, Date-Range Markings & RichText Studio', () => {
  afterEach(() => {
    cleanup();
  });

  it('supports arbitrary custom hour & minute selection plus manual auto-jump and validation in time picker', () => {
    render(
      <ControlledTemporalHarness
        field={{
          kind: 'field',
          name: 'slot',
          type: 'time',
          label: 'Appointment Time',
        }}
      />
    );

    // 1. Open popup picker and pick custom non-preset minute (14:37)
    fireEvent.click(screen.getByRole('button', { name: 'Open time picker' }));
    expect(screen.getByRole('dialog', { name: 'Time selector' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hour 14' }));
    fireEvent.click(screen.getByRole('button', { name: 'Minute 37' }));
    expect(screen.getByTestId('temporal-value').textContent).toBe('"14:37"');

    // 2. Clear and manually type invalid hour -> shows inline validation alert
    fireEvent.click(screen.getByRole('button', { name: 'Clear time' }));
    const hourSpin = screen.getByRole('spinbutton', { name: 'hour' });
    const minSpin = screen.getByRole('spinbutton', { name: 'minute' });

    hourSpin.focus();
    fireEvent.keyDown(hourSpin, { key: '2' });
    fireEvent.keyDown(hourSpin, { key: '9' });
    expect(screen.getByRole('alert')).toHaveTextContent(/00.*23|hour/i);

    // 3. Valid manual auto-jump across hour -> minute (08 -> 45)
    fireEvent.keyDown(hourSpin, { key: 'Backspace' });
    hourSpin.focus();
    fireEvent.keyDown(hourSpin, { key: '0' });
    fireEvent.keyDown(hourSpin, { key: '8' });
    expect(document.activeElement).toBe(minSpin);

    fireEvent.keyDown(minSpin, { key: '4' });
    fireEvent.keyDown(minSpin, { key: '5' });
    expect(screen.getByTestId('temporal-value').textContent).toBe('"08:45"');
  });

  it('supports full custom hour & minute picker and multi-segment auto-jump inside datetime', () => {
    render(
      <ControlledTemporalHarness
        field={{
          kind: 'field',
          name: 'scheduledAt',
          type: 'datetime',
          label: 'Scheduled At',
          temporalConfig: {
            timeFormat: '24h',
          },
        }}
      />
    );

    // 1. Segmented auto-jump across DD -> MM -> YYYY -> HH -> MM
    const daySpin = screen.getByRole('spinbutton', { name: 'day' });
    const monthSpin = screen.getByRole('spinbutton', { name: 'month' });
    const yearSpin = screen.getByRole('spinbutton', { name: 'year' });
    const hourSpin = screen.getByRole('spinbutton', { name: 'hour' });
    const minSpin = screen.getByRole('spinbutton', { name: 'minute' });

    daySpin.focus();
    fireEvent.keyDown(daySpin, { key: '1' });
    fireEvent.keyDown(daySpin, { key: '5' });
    expect(document.activeElement).toBe(monthSpin);

    fireEvent.keyDown(monthSpin, { key: '1' });
    fireEvent.keyDown(monthSpin, { key: '1' });
    expect(document.activeElement).toBe(yearSpin);

    fireEvent.keyDown(yearSpin, { key: '2' });
    fireEvent.keyDown(yearSpin, { key: '0' });
    fireEvent.keyDown(yearSpin, { key: '2' });
    fireEvent.keyDown(yearSpin, { key: '6' });
    expect(document.activeElement).toBe(hourSpin);

    fireEvent.keyDown(hourSpin, { key: '0' });
    fireEvent.keyDown(hourSpin, { key: '9' });
    expect(document.activeElement).toBe(minSpin);

    fireEvent.keyDown(minSpin, { key: '4' });
    fireEvent.keyDown(minSpin, { key: '2' });

    expect(screen.getByTestId('temporal-value').textContent).toContain('2026-11-15T09:42');

    // 2. Open datetime popover and verify full CustomTimeSelector (not just 4 presets)
    fireEvent.click(screen.getByRole('button', { name: 'Open calendar popover' }));
    const dialog = screen.getByRole('dialog', { name: 'Date picker calendar' });
    expect(dialog).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /^Time \(/ }));
    expect(screen.getByRole('listbox', { name: 'Select hour' })).toBeInTheDocument();
    expect(screen.getByRole('listbox', { name: 'Select minute' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hour 17' }));
    fireEvent.click(screen.getByRole('button', { name: 'Minute 53' }));
    expect(screen.getByTestId('temporal-value').textContent).toContain('2026-11-15T17:53');
  });

  it('marks date-range start, hover preview, connected in-range strip, end, and duration badge', () => {
    render(
      <ControlledTemporalHarness
        initialValue={{ start: '2026-11-10', end: '' }}
        field={{
          kind: 'field',
          name: 'stayPeriod',
          type: 'date-range',
          label: 'Stay Period',
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open date range calendar' }));
    const dialog = screen.getByRole('dialog', { name: 'Date range picker calendar' });
    expect(dialog).toBeInTheDocument();

    const day10 = dialog.querySelector('[data-date="2026-11-10"]') as HTMLElement;
    const day12 = dialog.querySelector('[data-date="2026-11-12"]') as HTMLElement;
    const day14 = dialog.querySelector('[data-date="2026-11-14"]') as HTMLElement;
    expect(day10).toBeTruthy();
    expect(day10).toHaveAttribute('data-range-role', 'start');

    // Hover Nov 14 -> Nov 12 gets preview mark
    fireEvent.mouseEnter(day14);
    expect(day12).toHaveAttribute('data-range-role', 'preview');
    expect(day14).toHaveAttribute('data-range-role', 'preview-end');

    // Click Nov 14 -> commits range, then reopen to inspect committed visual range markings + 5d badge
    fireEvent.click(day14);
    expect(screen.getByTestId('temporal-value').textContent).toBe(
      '{"start":"2026-11-10","end":"2026-11-14"}'
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open date range calendar' }));
    const reopenedDialog = screen.getByRole('dialog', { name: 'Date range picker calendar' });
    expect(reopenedDialog.querySelector('[data-date="2026-11-10"]')).toHaveAttribute('data-range-role', 'start');
    expect(reopenedDialog.querySelector('[data-date="2026-11-12"]')).toHaveAttribute('data-range-role', 'in-range');
    expect(reopenedDialog.querySelector('[data-date="2026-11-14"]')).toHaveAttribute('data-range-role', 'end');
    expect(screen.getByText(/5d/i)).toBeInTheDocument();
  });

  it('sanitizes XSS vectors in richtext-engine and converts to markdown / plain-text cleanly', () => {
    const dirty =
      '<p>Hello <strong>World</strong></p><script>alert(1)</script><img src="https://example.com/a.png" onerror="alert(2)"><a href="javascript:alert(3)">bad</a><a href="https://yafei.dev">good</a>';

    const safeNoImg = sanitizeRichHtml(dirty, { allowImages: false });
    expect(safeNoImg).not.toContain('<script');
    expect(safeNoImg).not.toContain('onerror');
    expect(safeNoImg).not.toContain('javascript:');
    expect(safeNoImg).not.toContain('<img');
    expect(safeNoImg).toContain('<strong>World</strong>');
    expect(safeNoImg).toContain('href="https://yafei.dev"');

    const safeWithImg = sanitizeRichHtml(dirty, { allowImages: true });
    expect(safeWithImg).toContain('<img src="https://example.com/a.png"');

    const md = formatRichTextOutput('<h2>Notes</h2><p><strong>Done</strong> item</p>', 'markdown');
    expect(md).toContain('## Notes');
    expect(md).toContain('**Done** item');

    const plain = formatRichTextOutput('<p>Line 1</p><p>Line 2</p>', 'plain-text');
    expect(plain).toBe('Line 1\nLine 2');
  });

  it('renders RichTextField inside FieldRenderer (edit + detail) and registers richtext in StudioPage', () => {
    const notesField: FieldNode = {
      kind: 'field',
      name: 'notes',
      type: 'richtext',
      label: 'Clinical Notes',
      placeholder: 'Write summary...',
      richTextConfig: {
        outputFormat: 'html',
        allowImages: false,
        maxLength: 100,
      },
    };
    const schema: FormSchema = {
      id: 'rich-doc-form',
      initialValues: { notes: '<p>Initial <strong>note</strong></p>' },
      layout: [notesField],
    };
    const store = new FormStore(schema);

    render(
      <UIControlProvider config={uiControlConfig}>
        <FieldRenderer field={notesField} path="notes" store={store} />
      </UIControlProvider>
    );

    expect(screen.getByRole('toolbar', { name: /Clinical Notes formatting toolbar/i })).toBeInTheDocument();
    expect(screen.getByText(/2 words • 12 chars/i)).toBeInTheDocument();

    // Switch to source mode and update content with unsafe tag to confirm live sanitization
    fireEvent.click(screen.getByRole('button', { name: /Inspect sanitized source/i }));
    const sourceArea = screen.getByRole('textbox', { name: /Clinical Notes source/i });
    fireEvent.change(sourceArea, {
      target: { value: '<p>Updated</p><script>evil()</script>' },
    });
    expect(store.getFieldValue('notes')).toBe('<p>Updated</p>');

    cleanup();

    // Detail mode strips scripts safely and renders clean read-only view
    const detailStore = new FormStore({
      ...schema,
      displayMode: 'detail',
      initialValues: { notes: '<p>Safe <em>summary</em></p><script>bad()</script>' },
    });
    render(
      <UIControlProvider config={uiControlConfig}>
        <FieldRenderer field={notesField} path="notes" store={detailStore} />
      </UIControlProvider>
    );
    const detailView = screen.getByTestId('richtext-detail-view');
    expect(detailView.innerHTML).toContain('<em>summary</em>');
    expect(detailView.innerHTML).not.toContain('script');

    cleanup();

    // Verify Rich Text Editor exists in StudioPage palette & inspector
    render(
      <UIControlProvider config={uiControlConfig}>
        <StudioPage />
      </UIControlProvider>
    );

    const richPaletteBtn = screen.getByRole('button', { name: /Rich Text Editor/i });
    expect(richPaletteBtn).toBeInTheDocument();
    fireEvent.click(richPaletteBtn);

    expect(screen.getByText(/Rich Text Configuration/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Rich text output format')).toBeInTheDocument();
  });
});

import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { TemporalSegmentInput } from '../react/fields/temporal/TemporalSegmentInput';
import { ColorTriggerInput } from '../react/fields/color/ColorTriggerInput';

describe('Date Calendar Popup & OKLCH Color Picker Popup', () => {
  it('opens calendar popup from Date field and commits clicked date, plus opens Color picker swatches', () => {
    const onDateChange = vi.fn();
    const onColorChange = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <TemporalSegmentInput
          field={{ kind: 'field', name: 'dt', type: 'date', label: 'Due Date' }}
          path="dt"
          value="2026-11-10"
          onChange={onDateChange}
          onBlur={() => {}}
          disabled={false}
          readOnly={false}
          hasError={false}
          variantClass="uie-input-base uie-input-outlined"
          inputId="dt-test"
        />
        <ColorTriggerInput
          field={{ kind: 'field', name: 'clr', type: 'color', label: 'Brand Color' }}
          path="clr"
          value="#4f46e5"
          onChange={onColorChange}
          onBlur={() => {}}
          disabled={false}
          readOnly={false}
          hasError={false}
          variantClass="uie-input-base uie-input-outlined"
          inputId="clr-test"
        />
      </UIControlProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open calendar popover' }));
    expect(screen.getByRole('dialog', { name: 'Date picker calendar' })).toBeInTheDocument();

    // Custom Year Group drill -> Year drill -> Month drill -> Day selection
    fireEvent.click(screen.getByRole('button', { name: 'Choose year' }));
    fireEvent.click(screen.getByRole('button', { name: 'Choose year group' }));
    fireEvent.click(screen.getByRole('button', { name: 'Year group 1990 to 1999' }));
    fireEvent.click(screen.getByRole('button', { name: 'Year 1995' }));
    fireEvent.click(screen.getByRole('button', { name: 'Month March' }));
    fireEvent.click(screen.getByRole('button', { name: '15' }));
    expect(onDateChange).toHaveBeenCalledWith('1995-03-15');

    fireEvent.click(screen.getByRole('button', { name: 'Toggle color picker' }));
    expect(screen.getByRole('dialog', { name: 'Color picker popover' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Select color #06b6d4' }));
    expect(onColorChange).toHaveBeenCalled();
  });
});

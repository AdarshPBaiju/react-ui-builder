import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { TemporalSegmentInput } from '../react/fields/temporal/TemporalSegmentInput';
import { TimePickerPanel } from '../react/fields/temporal/TimePickerPanel';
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

describe('Configurable time picker modes', () => {
  it('pins a single allowed mode and permits only configured alternatives after updates', () => {
    const onChange = vi.fn();
    const view = (allowedModes: Array<'column-drum' | 'slot-grid'>) => (
      <UIControlProvider config={uiControlConfig}>
        <TimePickerPanel value="13:11" onChange={onChange} timeFormat="12h"
          allowedModes={allowedModes} />
      </UIControlProvider>
    );
    const result = render(view(['column-drum']));
    expect(screen.queryByRole('tablist', { name: 'Time picker view mode' })).not.toBeInTheDocument();
    expect(screen.getByText('Choose time (1:11 PM)')).toBeInTheDocument();
    const minuteOptions = screen.getByRole('listbox', { name: 'Minute' });
    expect(within(minuteOptions).getByRole('option', { name: '00' })).toBeInTheDocument();
    expect(within(minuteOptions).getByRole('option', { name: '59' })).toBeInTheDocument();
    expect(within(minuteOptions).getAllByRole('option')).toHaveLength(60);
    fireEvent.click(within(minuteOptions).getByRole('option', { name: '12' }));
    expect(onChange).toHaveBeenCalledWith('13:12');
    result.rerender(view(['column-drum', 'slot-grid']));
    expect(screen.getByRole('tab', { name: 'Drum' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Slots' }));
    expect(screen.queryByRole('tab', { name: 'Grid' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Dial' })).not.toBeInTheDocument();
  });
});

it('completes a drum selection only after both parts are chosen, with an opt-out', () => {
  const done = vi.fn();
  const Harness = ({ autoClose = true }: { autoClose?: boolean }) => {
    const [value, setValue] = useState('13:11');
    return <UIControlProvider config={uiControlConfig}>
      <TimePickerPanel value={value} onChange={setValue} allowedModes={['column-drum']}
        autoCloseOnComplete={autoClose} onDone={done} />
    </UIControlProvider>;
  };
  const result = render(<Harness />);
  fireEvent.click(within(screen.getByRole('listbox', { name: 'Hour' })).getByRole('option', { name: '05' }));
  expect(done).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole('listbox', { name: 'Minute' })).getByRole('option', { name: '59' }));
  expect(screen.getByText('Choose time (05:59)')).toBeInTheDocument();
  expect(done).toHaveBeenCalledTimes(1);
  result.rerender(<Harness autoClose={false} />);
  fireEvent.click(within(screen.getByRole('listbox', { name: 'Hour' })).getByRole('option', { name: '06' }));
  fireEvent.click(within(screen.getByRole('listbox', { name: 'Minute' })).getByRole('option', { name: '00' }));
  expect(done).toHaveBeenCalledTimes(1);
});

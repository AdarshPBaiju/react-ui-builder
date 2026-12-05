import React from 'react';
import { SchemaFieldControl } from '../form/SchemaFieldControl';
import { EngineButton } from './Button';

export interface DateRangeValue { start: string; end: string }
export interface DateRangePickerProps {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  allowClear?: boolean;
  className?: string;
  startLabel?: string;
  endLabel?: string;
}

/** Date range adapter that uses the shared FormSchema temporal field and calendar UI. */
export const DateRangePicker: React.FC<DateRangePickerProps> = ({
  value, onChange, min, max, disabled = false, allowClear = true, className = '',
  startLabel = 'Start date', endLabel = 'End date',
}) => <fieldset disabled={disabled} className={`min-w-0 border-0 p-0 ${className}`}>
  <legend className="sr-only">{`${startLabel} – ${endLabel}`}</legend>
  <SchemaFieldControl
    field={{
      name: 'date-range',
      type: 'date-range',
      label: `${startLabel} – ${endLabel}`,
      temporalConfig: { minDate: min, maxDate: max },
    }}
    value={value}
    onChange={next => {
      if (next && typeof next === 'object' && 'start' in next && 'end' in next) {
        onChange(next as DateRangeValue);
      }
    }}
  />
  {allowClear && (value.start || value.end) && <EngineButton type="button" onClick={() => onChange({ start: '', end: '' })} className="mt-2 text-xs text-[var(--uie-accent-primary)] hover:underline">Clear dates</EngineButton>}
</fieldset>;

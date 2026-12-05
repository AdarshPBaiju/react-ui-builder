import React, { forwardRef, useEffect, useId, useRef } from 'react';
import { Check, Minus, X } from 'lucide-react';
import { EngineButton } from './Button';
import type { InputVariant } from '../../core/engines/control-engine/types';
import { useOptionalUIControl } from '../providers/UIControlProvider';

export type EngineInputSize = 'xs' | 'sm' | 'md' | 'lg';
export type EngineInputVariant = InputVariant;

const SIZE_CLASS: Record<EngineInputSize, string> = {
  xs: 'uie-input-xs',
  sm: 'uie-input-sm',
  md: 'uie-input-md',
  lg: 'uie-input-lg',
};

const VARIANT_CLASS: Record<EngineInputVariant, string> = {
  outlined: 'uie-input-outlined',
  filled: 'uie-input-filled',
  underlined: 'uie-input-underlined',
  glass: 'uie-input-glass',
  brutal: 'uie-input-brutal',
  dotted: 'uie-input-dotted',
};

export interface EngineInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  size?: EngineInputSize;
  variant?: EngineInputVariant;
  leadingIcon?: React.ReactNode;
  trailingAdornment?: React.ReactNode;
  clearable?: boolean;
  onClear?: () => void;
  error?: boolean;
  wrapperClassName?: string;
  surfaceClassName?: string;
  /** The surrounding field provides the surface and focus indicator. */
  embedded?: boolean;
}

/**
 * Optimized UI-Engine Text/Search Input primitive:
 * enforces unified token padding, single focus border, zero default halos,
 * optional leading icon, clear affordance, and trailing adornment.
 */
export const EngineInput = forwardRef<HTMLInputElement, EngineInputProps>(
  (
    {
      size: sizeProp,
      variant: variantProp,
      leadingIcon,
      trailingAdornment,
      clearable = false,
      onClear,
      error = false,
      wrapperClassName = '',
      surfaceClassName,
      embedded = false,
      className = '',
      value,
      disabled,
      readOnly,
      'aria-invalid': ariaInvalid,
      ...rest
    },
    ref
  ) => {
    const controls = useOptionalUIControl();
    // Standalone inputs inherit the same form defaults as schema-rendered fields.
    const size = sizeProp ?? controls?.resolved.forms.inputSize ?? 'md';
    if (embedded) {
      return <input
        {...rest}
        ref={ref}
        value={value}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={error || ariaInvalid}
        className={`uie-input-el ${className}`}
      />;
    }
    const variant = variantProp ?? controls?.resolved.forms.inputVariant ?? 'outlined';
    const strVal = value === undefined || value === null ? '' : String(value);
    const hasClear = clearable && strVal.length > 0 && !disabled && !readOnly;
    const isComposite = Boolean(leadingIcon || trailingAdornment || clearable);
    const sizeCls = SIZE_CLASS[size];
    const variantCls = VARIANT_CLASS[variant];

    if (!isComposite) {
      return (
        <input
          ref={ref}
          value={value}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={error || ariaInvalid}
          className={`${surfaceClassName ?? `uie-input-base ${sizeCls} ${variantCls}`} ${
            error ? 'uie-input-error' : ''
          } ${wrapperClassName} ${className}`}
          {...rest}
        />
      );
    }

    return (
      <div
        className={`${surfaceClassName ?? `uie-input-base ${sizeCls} ${variantCls}`} uie-input-group relative items-center !p-0 ${
          error ? 'uie-input-error' : ''
        } ${disabled ? 'cursor-not-allowed' : ''} ${wrapperClassName}`}
      >
        {leadingIcon && <span className="uie-input-affix shrink-0">{leadingIcon}</span>}
        <input
          ref={ref}
          value={value}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={error || ariaInvalid}
          className={`uie-input-el ${hasClear ? '!pe-8' : ''} ${className}`}
          {...rest}
        />
        {hasClear && (
          <EngineButton
            tabIndex={-1}
            aria-label="Clear input"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onClear?.()}
            className={`uie-input-clear !opacity-100 !pointer-events-auto ${
              trailingAdornment ? '!end-8' : ''
            }`}
          >
            <X className="w-3 h-3" />
          </EngineButton>
        )}
        {trailingAdornment && (
          <span className="uie-input-hint shrink-0">{trailingAdornment}</span>
        )}
      </div>
    );
  }
);
EngineInput.displayName = 'EngineInput';

export interface EngineNumberInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'type' | 'onChange' | 'value'> {
  value: number | string | '';
  onValueChange: (nextVal: string) => void;
  size?: EngineInputSize;
  variant?: EngineInputVariant;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  align?: 'left' | 'center' | 'right';
  error?: boolean;
  wrapperClassName?: string;
}

/**
 * Optimized UI-Engine Numeric Input primitive:
 * suppresses native spinners, supports ArrowUp/Down stepping (Shift = 10x),
 * optional clamping, unit suffix, and unified token border/padding.
 */
export const EngineNumberInput = forwardRef<HTMLInputElement, EngineNumberInputProps>(
  (
    {
      value,
      onValueChange,
      size: sizeProp,
      variant: variantProp,
      min,
      max,
      step = 1,
      unit,
      align = 'right',
      error = false,
      wrapperClassName = '',
      className = '',
      disabled,
      readOnly,
      onKeyDown,
      onBlur,
      ...rest
    },
    ref
  ) => {
    const controls = useOptionalUIControl();
    const size = sizeProp ?? controls?.resolved.forms.inputSize ?? 'md';
    const variant = variantProp ?? controls?.resolved.forms.inputVariant ?? 'outlined';
    const strVal = value === undefined || value === null ? '' : String(value);
    const sizeCls = SIZE_CLASS[size];
    const variantCls = VARIANT_CLASS[variant];
    const alignCls =
      align === 'center' ? 'text-center' : align === 'left' ? 'text-left' : 'uie-input-numeric';

    const clampNum = (n: number) => {
      let next = n;
      if (min !== undefined && next < min) next = min;
      if (max !== undefined && next > max) next = max;
      return next;
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!disabled && !readOnly && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const base = Number(strVal);
        const cur = Number.isFinite(base) ? base : min ?? 0;
        const delta = step * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
        const next = clampNum(Number((cur + delta).toFixed(6)));
        onValueChange(String(next));
      }
      onKeyDown?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      if (strVal !== '' && !disabled && !readOnly) {
        const num = Number(strVal);
        if (Number.isFinite(num)) {
          const clamped = clampNum(num);
          if (clamped !== num) onValueChange(String(clamped));
        }
      }
      onBlur?.(e);
    };

    return (
      <div
        className={`uie-input-base ${sizeCls} ${variantCls} uie-input-group items-center !p-0 ${
          error ? 'uie-input-error' : ''
        } ${wrapperClassName}`}
      >
        <input
          ref={ref}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={strVal}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={error || rest['aria-invalid']}
          onChange={(e) => onValueChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          className={`uie-input-el uie-no-spinner font-mono tabular-nums ${alignCls} ${className}`}
          {...rest}
        />
        {unit && <span className="uie-input-hint shrink-0">{unit}</span>}
      </div>
    );
  }
);
EngineNumberInput.displayName = 'EngineNumberInput';

export interface EngineTextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  size?: EngineInputSize;
  variant?: EngineInputVariant;
  error?: boolean;
  showCount?: boolean;
  surfaceClassName?: string;
}

/**
 * Optimized UI-Engine Textarea primitive with single focus border and optional character counter.
 */
export const EngineTextarea = forwardRef<HTMLTextAreaElement, EngineTextareaProps>(
  ({ size: sizeProp, variant: variantProp, error = false, showCount = false, surfaceClassName, className = '', value, 'aria-invalid': ariaInvalid, ...rest }, ref) => {
    const controls = useOptionalUIControl();
    const size = sizeProp ?? controls?.resolved.forms.inputSize ?? 'md';
    const variant = variantProp ?? controls?.resolved.forms.inputVariant ?? 'outlined';
    const strVal = typeof value === 'string' ? value : value === undefined || value === null ? '' : String(value);
    const control = (
      <textarea
        ref={ref}
        value={value}
        aria-invalid={error || ariaInvalid}
        className={`${surfaceClassName ?? `uie-input-base ${SIZE_CLASS[size]} ${VARIANT_CLASS[variant]}`} min-h-[76px] py-2 leading-relaxed ${
          error ? 'uie-input-error' : ''
        } ${className}`}
        {...rest}
      />
    );
    if (!showCount) return control;
    return (
      <div className="w-full space-y-1">
        {control}
        {strVal.length > 0 && (
          <div className="flex justify-end text-[10px] font-mono tabular-nums text-[var(--uie-text-muted)]">
            {strVal.length} chars
          </div>
        )}
      </div>
    );
  }
);
EngineTextarea.displayName = 'EngineTextarea';

export interface EngineCheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (nextChecked: boolean) => void;
  ariaLabel?: string;
  label?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  id?: string;
  /** Local appearance overrides; omitted values inherit the UI-engine form tokens. */
  appearance?: {
    checkedColor?: string;
    markColor?: string;
    surfaceColor?: string;
    borderColor?: string;
    sizePx?: number;
    radiusPx?: number;
  };
}

/**
 * Custom accessible UI-Engine Checkbox using a visually-hidden native checkbox
 * paired with token-styled tactile geometry.
 */
export const EngineCheckbox: React.FC<EngineCheckboxProps> = ({
  checked,
  indeterminate = false,
  onChange,
  ariaLabel,
  label,
  disabled = false,
  className = '',
  id,
  appearance,
}) => {
  const autoId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return (
    <label
      htmlFor={id ?? autoId}
      className={`inline-flex items-center gap-2 select-none ${
        disabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'
      } ${className}`}
    >
      <span className="relative inline-flex items-center justify-center shrink-0">
        <input
          ref={inputRef}
          id={id ?? autoId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-label={ariaLabel}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          style={{ width: appearance?.sizePx ?? 'var(--uie-checkbox-size,16px)', height: appearance?.sizePx ?? 'var(--uie-checkbox-size,16px)', borderRadius: appearance?.radiusPx ?? 'var(--uie-checkbox-radius,4px)', backgroundColor: checked || indeterminate ? appearance?.checkedColor ?? 'var(--uie-checkbox-checked,var(--uie-accent-primary))' : appearance?.surfaceColor ?? 'var(--uie-checkbox-surface,var(--uie-bg-surface))', borderColor: checked || indeterminate ? appearance?.checkedColor ?? 'var(--uie-checkbox-checked,var(--uie-accent-primary))' : appearance?.borderColor ?? 'var(--uie-checkbox-border,var(--uie-border-strong))', color: appearance?.markColor ?? 'var(--uie-checkbox-mark,var(--uie-on-accent))' }}
          className="uie-checkbox-indicator relative inline-flex shrink-0 items-center justify-center border transition-colors peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--uie-focus-border-color,var(--uie-accent-primary))]"
        >
          {indeterminate ? (
            <Minus className="uie-checkbox-mark w-[72%] h-[72%] stroke-[3]" />
          ) : checked ? (
            <Check className="uie-checkbox-mark w-[72%] h-[72%] stroke-[3]" />
          ) : null}
        </span>
      </span>
      {label && <span className="text-xs text-[var(--uie-text-primary)]">{label}</span>}
    </label>
  );
};

export interface EngineCheckboxControlProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  size?: number;
  type?: string;
}

/** A custom checkbox control for use inside an existing label or form row. */
export const EngineCheckboxControl = React.forwardRef<HTMLInputElement, EngineCheckboxControlProps>(
  ({ checked, defaultChecked, disabled, className = '', style, type = 'checkbox', ...rest }, ref) => (
    <span className={`relative inline-flex shrink-0 align-middle ${className}`} style={style}>
      <input
        ref={ref}
        type={type}
        checked={checked}
        defaultChecked={defaultChecked}
        disabled={disabled}
        className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        {...rest}
      />
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 items-center justify-center rounded-[var(--uie-checkbox-radius,4px)] border border-[var(--uie-checkbox-border,var(--uie-border-strong))] bg-[var(--uie-checkbox-surface,var(--uie-bg-surface))] text-[var(--uie-checkbox-mark,var(--uie-on-accent))] transition-colors after:content-['✓'] after:scale-75 after:opacity-0 peer-checked:border-[var(--uie-checkbox-checked,var(--uie-accent-primary))] peer-checked:bg-[var(--uie-checkbox-checked,var(--uie-accent-primary))] peer-checked:after:opacity-100 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--uie-focus-border-color,var(--uie-accent-primary))] peer-disabled:opacity-50"
      >
      </span>
    </span>
  )
);
EngineCheckboxControl.displayName = 'EngineCheckboxControl';

export interface EngineRadioControlProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  type?: string;
}

/** A custom radio control for use inside an existing label or form row. */
export const EngineRadioControl = React.forwardRef<HTMLInputElement, EngineRadioControlProps>(
  ({ className = '', type = 'radio', ...rest }, ref) => (
    <span className={`relative inline-flex h-4 w-4 shrink-0 align-middle ${className}`}>
      <input
        ref={ref}
        type={type}
        className="peer absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        {...rest}
      />
      <span
        aria-hidden="true"
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--uie-radio-border,var(--uie-border-strong))] bg-[var(--uie-radio-surface,var(--uie-bg-surface))] transition-colors after:h-2 after:w-2 after:rounded-full after:bg-[var(--uie-radio-mark,var(--uie-on-accent))] after:opacity-0 peer-checked:border-[var(--uie-radio-checked,var(--uie-accent-primary))] peer-checked:bg-[var(--uie-radio-checked,var(--uie-accent-primary))] peer-checked:after:opacity-100 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--uie-focus-border-color,var(--uie-accent-primary))] peer-disabled:opacity-50"
      />
    </span>
  )
);
EngineRadioControl.displayName = 'EngineRadioControl';

export interface EngineRadioProps {
  name: string;
  checked: boolean;
  onChange: () => void;
  label?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

/**
 * Custom accessible UI-Engine Radio button with token-styled focus and indicator states.
 */
export const EngineRadio: React.FC<EngineRadioProps> = ({
  name,
  checked,
  onChange,
  label,
  disabled = false,
  className = '',
}) => (
  <label
    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-[var(--uie-radius-sm)] border text-sm transition-colors ${
      checked
        ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]/55 text-[var(--uie-text-primary)] font-medium'
        : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] hover:border-[var(--uie-border-strong)]'
    } ${disabled ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer'} ${className}`}
  >
    <input
      type="radio"
      name={name}
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      className="peer sr-only"
    />
    <span
      aria-hidden="true"
      className={`w-4 h-4 rounded-full border inline-flex items-center justify-center shrink-0 transition-colors peer-focus-visible:outline peer-focus-visible:outline-[var(--uie-focus-width,2px)] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--uie-focus-border-color,var(--uie-accent-primary))] ${
        checked
          ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-primary)]'
          : 'border-[var(--uie-border-strong)] bg-transparent'
      }`}
    >
      {checked && <span className="w-1.5 h-1.5 rounded-full bg-[var(--uie-on-accent)]" />}
    </span>
    {label && <span>{label}</span>}
  </label>
);

export const TextInput = EngineInput;
export const NumberInput = EngineNumberInput;
export const Textarea = EngineTextarea;
export const Checkbox = EngineCheckbox;
export const Radio = EngineRadio;

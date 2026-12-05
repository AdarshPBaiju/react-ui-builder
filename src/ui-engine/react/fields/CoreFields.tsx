import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Eye, EyeOff, Star, X } from 'lucide-react';
import type { FieldComponentProps } from '../providers/RegistryProvider';
import { EngineButton } from '../primitives/Button';
import { EngineCheckbox, EngineInput, EngineRadio, EngineTextarea } from '../primitives/EngineInput';
import { useUIControl } from '../providers/UIControlProvider';
import { parseLocaleNumber } from '../../core/engines/intl-engine/intl';

const decimalPlaces = (step: number): number => {
  if (!Number.isFinite(step) || step <= 0) return 2;
  const str = String(step);
  const dot = str.indexOf('.');
  return dot === -1 ? 0 : Math.min(6, str.length - dot - 1);
};

const numberFormatCache = new Map<string, Intl.NumberFormat>();
const formatNumber = (value: number, locale: string, decimals: number): string => {
  const key = `${locale}:${decimals}`;
  let fmt = numberFormatCache.get(key);
  if (!fmt) {
    try {
      fmt = new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
    } catch {
      fmt = new Intl.NumberFormat('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });
    }
    numberFormatCache.set(key, fmt);
  }
  return fmt.format(value);
};

/**
 * Advanced money input: locale-aware editing, tabular right-aligned figures,
 * formatted idle display, ArrowUp/Down stepping (Shift = 10x), Enter/Escape
 * commit, min/max guardrails and one-click clear.
 */
export const CurrencyField: React.FC<FieldComponentProps & { variantClass: string; inputId: string }> =
  React.memo(({ field, value, onChange, onBlur, disabled, readOnly, hasError, describedById, variantClass, inputId }) => {
    const currencyCode = field.currencyCode ?? 'USD';
    const locale = field.locale ?? 'en-US';
    const step = field.step ?? 0.01;
    const decimals = decimalPlaces(step);
    const min = field.validation?.min;
    const max = field.validation?.max;
    const isComputed = Boolean(field.compute);

    const inputRef = useRef<HTMLInputElement>(null);
    const [focused, setFocused] = useState(false);
    const [draft, setDraft] = useState('');

    const rawNumber = value === '' || value === undefined || value === null ? null : Number(value);
    const numVal = rawNumber !== null && Number.isFinite(rawNumber) ? rawNumber : null;

    const formatted = useMemo(
      () => (numVal === null ? '' : formatNumber(numVal, locale, decimals)),
      [numVal, locale, decimals]
    );
    const display = focused ? draft : formatted;
    const hasValue = numVal !== null;

    useEffect(() => {
      if (focused) inputRef.current?.select();
    }, [focused]);

    const clamp = (next: number) => {
      if (min !== undefined && next < min) return min;
      if (max !== undefined && next > max) return max;
      return next;
    };

    const emit = (next: number | '') => {
      if (next === '') {
        onChange('');
        return;
      }
      const factor = 10 ** Math.min(6, decimals + 2);
      onChange(Math.round(next * factor) / factor);
    };

    const handleFocus = () => {
      setDraft(numVal === null ? '' : String(numVal));
      setFocused(true);
    };

    const handleBlur = () => {
      setFocused(false);
      if (numVal !== null && !isComputed) {
        const normalized = Number(clamp(numVal).toFixed(decimals));
        if (normalized !== numVal) emit(normalized);
      }
      onBlur();
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.currentTarget.blur();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setDraft(numVal === null ? '' : String(numVal));
        e.currentTarget.blur();
        return;
      }
      if (!isComputed && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const base = numVal ?? 0;
        const magnitude = step * (e.shiftKey ? 10 : 1) * (e.key === 'ArrowUp' ? 1 : -1);
        const next = clamp(Number((base + magnitude).toFixed(Math.min(6, decimals + 2))));
        emit(next);
        setDraft(String(next));
      }
    };

    const canClear = hasValue && !disabled && !readOnly && !isComputed;

    return (
      <div
        className={`${variantClass} uie-input-group relative items-stretch ${
          disabled || readOnly ? 'cursor-not-allowed' : ''
        }`}
        aria-readonly={readOnly || undefined}
      >
        <span className="uie-input-group-adornment font-mono" title={`Amount in ${currencyCode}`}>
          {currencyCode}
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={display}
          placeholder={field.placeholder || formatNumber(0, locale, decimals)}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={hasError || undefined}
          aria-describedby={describedById}
          onChange={(e) => {
            const raw = e.target.value;
            setDraft(raw);
            if (!raw.trim()) {
              emit('');
              return;
            }
            const parsed = parseLocaleNumber(raw, locale);
            if (parsed !== null) emit(parsed);
          }}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
          className={`uie-input-el uie-input-numeric uie-no-spinner font-mono ${
            canClear ? '!pe-9' : ''
          }`}
        />
        {canClear && (
          <EngineButton
            tabIndex={-1}
            aria-label={`Clear ${field.label}`}
            title="Clear amount"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              emit('');
              setDraft('');
            }}
            className="uie-input-clear"
          >
            <X className="w-3.5 h-3.5" />
          </EngineButton>
        )}
      </div>
    );
  });
CurrencyField.displayName = 'CurrencyField';

export const TextLikeField: React.FC<FieldComponentProps & { variantClass: string; inputId: string }> = React.memo(({
  field,
  value,
  onChange,
  onBlur,
  disabled,
  readOnly,
  hasError,
  describedById,
  variantClass,
  inputId,
}) => {
  const [showPwd, setShowPwd] = useState(false);
  const strVal = value === undefined || value === null ? '' : String(value);

  if (field.type === 'textarea') {
    return (
      <div className="w-full space-y-1">
        <EngineTextarea
          id={inputId}
          value={strVal}
          placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}…`}
          disabled={disabled}
          readOnly={readOnly}
          rows={3}
          aria-invalid={hasError || undefined}
          aria-describedby={describedById}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          surfaceClassName={variantClass}
          className="!min-h-[92px] py-2.5 resize-y"
        />
        {strVal.length > 0 && (
          <div className="flex justify-end text-[10px] font-mono text-[var(--uie-text-muted)]">
            {strVal.length} chars
          </div>
        )}
      </div>
    );
  }

  const inputType =
    field.type === 'password'
      ? showPwd
        ? 'text'
        : 'password'
      : field.type === 'email' || field.type === 'url' || field.type === 'tel'
        ? field.type
        : 'text';

  return (
    <div className="relative w-full">
      <EngineInput
        id={inputId}
        type={inputType}
        value={strVal}
        placeholder={field.placeholder}
        disabled={disabled}
        readOnly={readOnly}
        aria-invalid={hasError || undefined}
        aria-describedby={describedById}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        surfaceClassName={variantClass}
        className={field.type === 'password' ? 'pe-10' : undefined}
      />
      {field.type === 'password' && (
        <EngineButton
          aria-label={showPwd ? 'Hide password' : 'Show password'}
          onClick={() => setShowPwd((s) => !s)}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-[var(--uie-radius-sm)] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] transition-colors"
        >
          {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </EngineButton>
      )}
    </div>
  );
});

export const NumericLikeField: React.FC<FieldComponentProps & { variantClass: string; inputId: string }> = React.memo(({
  field,
  value,
  onChange,
  onBlur,
  disabled,
  readOnly,
  hasError,
  describedById,
  variantClass,
  inputId,
}) => {
  const numVal = value === undefined || value === null || value === '' ? '' : Number(value);

  if (field.type === 'slider') {
    const min = field.validation?.min ?? 0;
    const max = field.validation?.max ?? 100;
    const current = typeof numVal === 'number' ? numVal : min;
    return (
      <div className={`${variantClass} flex items-center gap-3`}>
        <input
          id={inputId}
          type="range"
          min={min}
          max={max}
          step={field.step ?? 1}
          value={current}
          disabled={disabled || readOnly}
          aria-invalid={hasError || undefined}
          aria-describedby={describedById}
          onChange={(e) => onChange(Number(e.target.value))}
          onBlur={onBlur}
          style={{ accentColor: 'var(--uie-accent-primary)' }}
          className="flex-1 h-2 rounded-full cursor-pointer"
        />
        <span className="px-2 py-0.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-mono text-xs font-bold min-w-[3rem] text-center tabular-nums">
          {current}
        </span>
      </div>
    );
  }

  if (field.type === 'rating') {
    const maxStars = field.validation?.max ?? 5;
    const current = typeof numVal === 'number' ? numVal : 0;
    return (
      <div
        id={inputId}
        role="radiogroup"
        aria-label={field.label}
        className={`${variantClass} inline-flex items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-1">
          {Array.from({ length: maxStars }, (_, i) => {
            const starVal = i + 1;
            const active = starVal <= current;
            return (
              <EngineButton
                key={starVal}
                role="radio"
                aria-checked={current === starVal}
                aria-label={`${starVal} star${starVal > 1 ? 's' : ''}`}
                disabled={disabled || readOnly}
                onClick={() => {
                  onChange(starVal, { discrete: true });
                  onBlur();
                }}
                className="p-0.5 transition-transform hover:scale-110"
              >
                <Star
                  className={`w-4 h-4 transition-colors ${
                    active
                      ? 'fill-[var(--uie-warning)] text-[var(--uie-warning)]'
                      : 'text-[var(--uie-border-strong)]'
                  }`}
                />
              </EngineButton>
            );
          })}
        </div>
        <span className="text-xs font-mono font-semibold text-[var(--uie-text-secondary)]">
          {current}/{maxStars}
        </span>
      </div>
    );
  }

  return (
    <EngineInput
      id={inputId}
      type="number"
      inputMode="decimal"
      step={field.step ?? 1}
      min={field.validation?.min}
      max={field.validation?.max}
      value={numVal}
      placeholder={field.placeholder}
      disabled={disabled}
      readOnly={readOnly}
      aria-invalid={hasError || undefined}
      aria-describedby={describedById}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const raw = e.target.value;
        onChange(raw === '' ? '' : Number(raw));
      }}
      onBlur={onBlur}
      surfaceClassName={variantClass}
      className="uie-input-numeric uie-no-spinner font-mono"
    />
  );
});

export const BooleanLikeField: React.FC<FieldComponentProps & { inputId: string }> = React.memo(({
  field,
  value,
  onChange,
  onBlur,
  disabled,
  readOnly,
  inputId,
}) => {
  const checked = Boolean(value);

  if (field.type === 'switch') {
    return (
      <div className="inline-flex items-center gap-2.5 py-1">
        <EngineButton
          id={inputId}
          role="switch"
          aria-checked={checked}
          disabled={disabled || readOnly}
          onClick={() => {
            onChange(!checked, { discrete: true });
            onBlur();
          }}
          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-150 ${
            checked
              ? 'bg-[var(--uie-accent-primary)]'
              : 'bg-[var(--uie-border-default)] hover:bg-[var(--uie-border-strong)]'
          } disabled:opacity-55`}
        >
          <span
            className={`pointer-events-none inline-flex items-center justify-center h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
              checked ? 'translate-x-5' : 'translate-x-0'
            }`}
          >
            {checked && <Check className="w-3 h-3 text-[var(--uie-accent-primary)]" />}
          </span>
        </EngineButton>
        {field.placeholder && (
          <span className="text-xs text-[var(--uie-text-secondary)]">{field.placeholder}</span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center px-3 py-2 rounded-[var(--uie-radius-sm)] border transition-colors text-sm ${
        checked
          ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]/55 text-[var(--uie-text-primary)] font-medium'
          : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] hover:border-[var(--uie-border-strong)]'
      }`}
    >
      <EngineCheckbox
        id={inputId}
        checked={checked}
        disabled={disabled || readOnly}
        onChange={(nextChecked) => {
          onChange(nextChecked, { discrete: true });
          onBlur();
        }}
        label={field.placeholder || field.label}
      />
    </div>
  );
});

export const RadioGroupField: React.FC<FieldComponentProps & { inputId: string }> = React.memo(({
  field,
  value,
  onChange,
  onBlur,
  disabled,
  readOnly,
  inputId,
}) => {
  const { resolved } = useUIControl();
  const options = field.options ?? [];
  const presentation =
    field.presentation ?? (field.type === 'segmented-control' ? 'segmented' : 'standard');

  if (presentation === 'segmented') {
    return (
      <div
        id={inputId}
        role="radiogroup"
        className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)]"
      >
        {options.map((opt) => {
          const selected = value === opt.value;
          return (
            <EngineButton
              key={String(opt.value)}
              role="radio"
              aria-checked={selected}
              disabled={disabled || readOnly}
              onClick={() => {
                onChange(opt.value, { discrete: true });
                onBlur();
              }}
              className={`px-3 py-1.5 rounded-[var(--uie-radius-sm)] text-xs font-semibold transition-colors ${
                selected
                  ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] border border-[var(--uie-border-subtle)]'
                  : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)] border border-transparent'
              }`}
            >
              {opt.label}
            </EngineButton>
          );
        })}
      </div>
    );
  }

  return (
    <div id={inputId} role="radiogroup" className="flex flex-wrap gap-2.5 w-full">
      {options.map((opt) => {
        const selected = value === opt.value;
        if (presentation === 'pill' || presentation === 'card') {
          return (
            <EngineButton
              key={String(opt.value)}
              role="radio"
              aria-checked={selected}
              disabled={disabled || readOnly}
              onClick={() => {
                onChange(opt.value, { discrete: true });
                onBlur();
              }}
              className={`text-left px-3.5 py-2.5 border transition-colors flex items-start justify-between gap-2.5 ${
                presentation === 'pill'
                  ? 'rounded-full'
                  : 'rounded-[var(--uie-radius-md)] flex-1 min-w-[160px]'
              } ${
                selected
                  ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]/70 text-[var(--uie-text-primary)]'
                  : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:border-[var(--uie-border-strong)] hover:bg-[var(--uie-bg-hover)]/50'
              } ${resolved.tokens.density === 'compact' ? 'py-1.5 text-xs' : 'text-sm'}`}
            >
              <div className="min-w-0">
                <div className="font-semibold text-[var(--uie-text-primary)]">{opt.label}</div>
                {opt.sublabel && (
                  <div className="text-[11px] text-[var(--uie-text-muted)] mt-0.5">{opt.sublabel}</div>
                )}
              </div>
              <span
                aria-hidden="true"
                className={`mt-0.5 w-4 h-4 rounded-full border inline-flex items-center justify-center shrink-0 transition-colors ${
                  selected
                    ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                    : 'border-[var(--uie-border-strong)] bg-transparent'
                }`}
              >
                {selected && <Check className="w-2.5 h-2.5" />}
              </span>
            </EngineButton>
          );
        }

        return (
          <EngineRadio
            key={String(opt.value)}
            name={inputId}
            checked={selected}
            disabled={disabled || readOnly}
            onChange={() => {
              onChange(opt.value, { discrete: true });
              onBlur();
            }}
            label={opt.label}
          />
        );
      })}
    </div>
  );
});

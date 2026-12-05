import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, CheckCircle2, ChevronDown, Search } from 'lucide-react';
import { COUNTRIES, COUNTRY_MAP } from '../../core/data/countries';
import { filterCountries, parsePhoneInput, type ParsedPhoneValue } from '../../core/engines/phone-engine/phone-engine';
import type { FieldComponentProps } from '../providers/RegistryProvider';
import { useUIControl } from '../providers/UIControlProvider';
import { AnchoredPopover, isInsideFloatingPanel } from '../primitives/AnchoredPopover';
import { EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';

export const PhoneField: React.FC<FieldComponentProps & { variantClass: string; inputId: string }> = React.memo(({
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
  const { resolved } = useUIControl();
  const cfg = field.phoneConfig ?? {};
  const displayMode = cfg.countryDisplayMode ?? resolved.forms.phoneDisplayMode ?? 'both';
  const showFlag = displayMode === 'both' || displayMode === 'icon';
  const showCode = displayMode === 'both' || displayMode === 'code';
  const defaultIso = cfg.defaultCountry ?? 'IN';
  const rootRef = useRef<HTMLDivElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  // Explicit user-chosen country ISO2 so picking a country sticks even before typing digits
  // or when two countries share the same dial code (e.g. CA +1 vs US +1).
  const [selectedIso, setSelectedIso] = useState<string>(() => {
    if (value && typeof value === 'object' && 'country' in (value as object)) {
      return String((value as ParsedPhoneValue).country || defaultIso);
    }
    if (typeof value === 'string' && value.trim()) {
      return parsePhoneInput(value, defaultIso).country;
    }
    return defaultIso;
  });

  // Sync selectedIso only when an external value explicitly specifies a different dial prefix or object country
  useEffect(() => {
    if (value && typeof value === 'object' && 'country' in (value as object)) {
      const objCountry = (value as ParsedPhoneValue).country;
      if (objCountry) setSelectedIso((prev) => (prev === objCountry ? prev : objCountry));
      return;
    }
    if (typeof value === 'string' && value.trim().startsWith('+')) {
      setSelectedIso((prev) => {
        const parsed = parsePhoneInput(value, prev);
        const currentMeta = COUNTRY_MAP.get(prev);
        if (!currentMeta || parsed.dialCode !== currentMeta.dialCode) {
          return parsed.country;
        }
        return prev;
      });
    }
  }, [value]);

  const parsedCurrent = useMemo<ParsedPhoneValue>(() => {
    if (value && typeof value === 'object' && 'country' in (value as object)) {
      return value as ParsedPhoneValue;
    }
    const raw = typeof value === 'string' ? value : '';
    return parsePhoneInput(raw, selectedIso);
  }, [value, selectedIso]);

  const activeCountry = COUNTRY_MAP.get(selectedIso) ?? COUNTRY_MAP.get(parsedCurrent.country) ?? COUNTRIES[0];

  const filteredCountries = useMemo(
    () =>
      filterCountries(countrySearch, {
        preferred: cfg.preferredCountries,
        allowed: cfg.allowedCountries,
        excluded: cfg.excludedCountries,
      }),
    [countrySearch, cfg.preferredCountries, cfg.allowedCountries, cfg.excludedCountries]
  );

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!dropdownOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) {
        setDropdownOpen(false);
        setCountrySearch('');
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDropdownOpen(false);
        setCountrySearch('');
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [dropdownOpen]);

  const emitPhone = (nextParsed: ParsedPhoneValue) => {
    if (cfg.outputFormat === 'object') {
      onChange(nextParsed);
    } else {
      onChange(nextParsed.e164);
    }
  };

  const selectCountry = (iso2: string) => {
    setSelectedIso(iso2);
    setDropdownOpen(false);
    setCountrySearch('');
    setActiveIdx(0);
    const next = parsePhoneInput(parsedCurrent.national, iso2, parsedCurrent.extension);
    if (parsedCurrent.national || cfg.outputFormat === 'object') {
      emitPhone(next);
    }
    phoneInputRef.current?.focus();
  };

  const hasDigits = parsedCurrent.national.length > 0;

  return (
    <div ref={rootRef} className="relative flex w-full min-w-0 items-stretch gap-2">
      <div
        className={`${variantClass} uie-input-group flex-1 min-w-0 items-center ${
          disabled || readOnly ? 'cursor-not-allowed' : ''
        }`}
        aria-readonly={readOnly || undefined}
      >
        <EngineButton
          disabled={disabled || readOnly}
          aria-label="Select country dial code"
          aria-expanded={dropdownOpen}
          aria-haspopup="listbox"
          data-phone-display={displayMode}
          onClick={() => {
            setActiveIdx(0);
            setDropdownOpen((o) => !o);
          }}
          className="h-full min-h-[var(--uie-input-h)] ps-3 pe-2.5 inline-flex items-center gap-1.5 bg-transparent hover:bg-[var(--uie-bg-hover)]/55 text-xs font-semibold text-[var(--uie-text-primary)] border-r border-[var(--uie-border-subtle)] transition-colors shrink-0"
        >
          {showFlag && (
            <svg
              width="18"
              height="13"
              viewBox="0 0 16 12"
              data-phone-flag="true"
              className="rounded-[2px] border border-black/15 shrink-0"
              aria-hidden="true"
            >
              <rect width="16" height="4" y="0" fill={activeCountry.flagColors[0]} />
              <rect width="16" height="4" y="4" fill={activeCountry.flagColors[1]} />
              <rect width="16" height="4" y="8" fill={activeCountry.flagColors[2]} />
            </svg>
          )}
          {showCode && (
            <span data-phone-code="true" className="inline-flex items-center gap-1">
              <span className="text-[11px] font-bold tracking-wide text-[var(--uie-text-muted)]">
                {activeCountry.iso2}
              </span>
              <span className="font-mono text-xs text-[var(--uie-text-primary)]">{activeCountry.dialCode}</span>
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-[var(--uie-text-muted)] transition-transform duration-150 ${
              dropdownOpen ? 'rotate-180 text-[var(--uie-accent-primary)]' : ''
            }`}
          />
        </EngineButton>

        <EngineInput
          embedded
          ref={phoneInputRef}
          id={inputId}
          type="tel"
          value={parsedCurrent.formatted}
          placeholder={field.placeholder || activeCountry.formatMask.replace(/#/g, '0')}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={hasError || undefined}
          aria-describedby={describedById}
          onChange={(e) => {
            const raw = e.target.value;
            const next = parsePhoneInput(raw, activeCountry.iso2, parsedCurrent.extension);
            if (raw.trim().startsWith('+') && next.country !== activeCountry.iso2) {
              setSelectedIso(next.country);
            }
            emitPhone(next);
          }}
          onBlur={onBlur}
          className="uie-phone-input font-mono tracking-tight"
        />

        {/* Compact non-overflowing inline validation cue */}
        {(hasError || hasDigits) && (
          <span
            title={
              hasError
                ? 'Please check phone number format'
                : parsedCurrent.isValid
                  ? `Valid ${activeCountry.name} number`
                  : `${parsedCurrent.national.length} / ${activeCountry.maxDigits} digits`
            }
            className="pe-3.5 inline-flex items-center shrink-0"
          >
            {hasError ? (
              <AlertCircle className="w-4 h-4 text-[var(--uie-danger)]" aria-hidden="true" />
            ) : parsedCurrent.isValid ? (
              <CheckCircle2 className="w-4 h-4 text-[var(--uie-success)]" aria-hidden="true" />
            ) : (
              <span className="text-[10px] font-mono font-semibold text-[var(--uie-text-muted)]">
                {parsedCurrent.national.length}/{activeCountry.maxDigits}
              </span>
            )}
          </span>
        )}
      </div>

      <AnchoredPopover
        open={dropdownOpen}
        anchorRef={rootRef}
        maxHeight={340}
        role="listbox"
        aria-label="Country dial codes"
        className={`uie-dropdown-panel w-72 p-2 ${field.uiOverride?.pickerClassName ?? ''}`}
      >
          <div className="mb-2">
            <EngineInput
              size="sm"
              type="text"
              autoFocus
              value={countrySearch}
              clearable
              onClear={() => setCountrySearch('')}
              leadingIcon={<Search className="w-3.5 h-3.5" />}
              onChange={(e) => {
                setCountrySearch(e.target.value);
                setActiveIdx(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActiveIdx((i) => Math.min(filteredCountries.length - 1, i + 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActiveIdx((i) => Math.max(0, i - 1));
                } else if (e.key === 'Enter' && filteredCountries[activeIdx]) {
                  e.preventDefault();
                  selectCountry(filteredCountries[activeIdx].iso2);
                }
              }}
              placeholder="Search country, ISO or +code…"
              className="text-xs"
            />
          </div>

          <div className="uie-scroll-thin max-h-56 overflow-y-auto space-y-0.5 pr-0.5">
            {filteredCountries.length === 0 ? (
              <div className="py-5 text-center text-xs text-[var(--uie-text-muted)]">
                No matching countries
              </div>
            ) : (
              filteredCountries.map((c, idx) => {
                const isSelected = c.iso2 === activeCountry.iso2;
                const isFocused = idx === activeIdx;
                return (
                  <EngineButton
                    key={c.iso2}
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => selectCountry(c.iso2)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs rounded-[var(--uie-radius-sm)] transition-colors ${
                      isSelected
                        ? 'bg-[var(--uie-accent-soft)] font-semibold text-[var(--uie-accent-primary)]'
                        : isFocused
                          ? 'bg-[var(--uie-bg-hover)] text-[var(--uie-text-primary)]'
                          : 'text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <svg
                        width="16"
                        height="12"
                        viewBox="0 0 16 12"
                        className="rounded-[2px] border border-black/10 shrink-0"
                        aria-hidden="true"
                      >
                        <rect width="16" height="4" y="0" fill={c.flagColors[0]} />
                        <rect width="16" height="4" y="4" fill={c.flagColors[1]} />
                        <rect width="16" height="4" y="8" fill={c.flagColors[2]} />
                      </svg>
                      <span className="truncate">{c.name}</span>
                      <span className="text-[10px] font-semibold px-1 rounded bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)]">
                        {c.iso2}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono text-[11px] text-[var(--uie-text-secondary)]">
                        {c.dialCode}
                      </span>
                      {isSelected && <Check className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />}
                    </span>
                  </EngineButton>
                );
              })
            )}
          </div>
      </AnchoredPopover>

      {cfg.allowExtension && (
        <EngineInput
          size="sm"
          type="text"
          value={parsedCurrent.extension ?? ''}
          placeholder="Ext"
          aria-label="Phone extension"
          disabled={disabled}
          readOnly={readOnly}
          onChange={(e) => {
            const next = { ...parsedCurrent, extension: e.target.value };
            emitPhone(next);
          }}
          wrapperClassName="!w-20 shrink-0"
          className="font-mono text-center"
        />
      )}
    </div>
  );
});
PhoneField.displayName = 'PhoneField';

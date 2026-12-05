import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { AnchoredPopover, isInsideFloatingPanel } from './AnchoredPopover';
import { EngineButton } from './Button';
import { EngineInput, type EngineInputSize } from './EngineInput';
import { useOptionalUIControl } from '../providers/UIControlProvider';

export interface StyledSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

export interface StyledSelectProps {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  options: StyledSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  searchable?: boolean;
  size?: EngineInputSize;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  leadingIcon?: React.ReactNode;
  style?: React.CSSProperties;
  ariaDescribedBy?: string;
  ariaInvalid?: boolean;
  ariaRequired?: boolean;
}

export const StyledSelect: React.FC<StyledSelectProps> = ({
  id,
  value,
  onChange,
  options,
  placeholder = 'Select…',
  ariaLabel,
  ariaLabelledBy,
  searchable,
  size: sizeProp,
  disabled = false,
  className = '',
  triggerClassName = '',
  menuClassName = '',
  leadingIcon,
  style,
  ariaDescribedBy,
  ariaInvalid,
  ariaRequired,
}) => {
  const { t } = useI18n();
  const controls = useOptionalUIControl();
  const size = sizeProp ?? controls?.resolved.forms.inputSize ?? 'md';
  const inputVariant = controls?.resolved.forms.inputVariant ?? 'outlined';
  const resolvedPlaceholder = placeholder ?? t('select.placeholder');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const selectedOption = options.find((o) => o.value === value);
  const showSearch = searchable ?? options.length > 8;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        Boolean(o.description?.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  useEffect(() => {
    if (open && showSearch) {
      const id = requestAnimationFrame(() => searchRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
    if (!open) setQuery('');
  }, [open, showSearch]);

  const heightCls =
    size === 'xs' ? 'min-h-7 py-1 px-2 text-xs' : `uie-input-${size} text-xs`;

  const commit = (opt: StyledSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) {
      e.preventDefault();
      setOpen(true);
      setActiveIdx(Math.max(0, filtered.findIndex((o) => o.value === value)));
      return;
    }
    if (!open) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActiveIdx((current) => {
        for (let index = current + step; index >= 0 && index < filtered.length; index += step) {
          if (!filtered[index].disabled) return index;
        }
        return current;
      });
    } else if (e.key === 'Enter' && filtered[activeIdx]) {
      e.preventDefault();
      commit(filtered[activeIdx]);
    }
  };

  return (
    <div ref={rootRef} style={style} className={`relative w-full min-w-0 ${className}`}>
      <EngineButton
        ref={triggerRef}
        role="combobox"
        id={id}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid || undefined}
        aria-required={ariaRequired || undefined}
        aria-expanded={open}
        aria-controls={listId}
        aria-haspopup="listbox"
        disabled={disabled}
        onKeyDown={handleKeyDown}
        onClick={() => {
          if (disabled) return;
          setOpen((o) => {
            const next = !o;
            if (next) {
              setActiveIdx(Math.max(0, options.findIndex((opt) => opt.value === value)));
            }
            return next;
          });
        }}
        className={`uie-input-base ${heightCls} uie-input-${inputVariant} w-full min-w-0 flex items-center justify-between gap-2 text-left ${
          open ? 'uie-focus-active' : ''
        } ${triggerClassName}`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0 flex-1">
          {leadingIcon && <span className="shrink-0 text-[var(--uie-text-muted)]">{leadingIcon}</span>}
          <span
            className={`truncate ${
              selectedOption ? 'text-[var(--uie-text-primary)] font-medium' : 'text-[var(--uie-text-muted)]'
            }`}
          >
            {selectedOption ? selectedOption.label : resolvedPlaceholder}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-[var(--uie-text-muted)] transition-transform duration-150 ${
            open ? 'rotate-180 text-[var(--uie-accent-primary)]' : ''
          }`}
        />
      </EngineButton>

      <AnchoredPopover
        open={open}
        anchorRef={rootRef}
        matchWidth="exact"
        minWidthPx={180}
        maxHeight={280}
        gap={4}
        scroll={false}
        id={listId}
        role="listbox"
        aria-label={ariaLabel}
        className={`uie-dropdown-panel flex flex-col p-2 space-y-1.5 ${menuClassName}`}
      >
          {showSearch && (
            <EngineInput
              ref={searchRef}
              size="sm"
              type="text"
              value={query}
              clearable
              onClear={() => {
                setQuery('');
                setActiveIdx(0);
              }}
              leadingIcon={<Search className="w-3.5 h-3.5" />}
              onKeyDown={handleKeyDown}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIdx(0);
              }}
              placeholder={t('filter.searchOptions')}
              className="text-xs"
            />
          )}

          <div className="uie-scroll-thin min-h-0 max-h-48 flex-1 overflow-y-auto space-y-0.5">
            {filtered.length === 0 ? (
              <div className="px-2.5 py-3 text-center text-[11px] text-[var(--uie-text-muted)]">
                {t('filter.noOptions')}
              </div>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === activeIdx;
                return (
                  <EngineButton
                    key={opt.value}
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => commit(opt)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--uie-radius-sm)] text-xs text-left transition-colors ${
                      opt.disabled
                        ? 'opacity-45'
                        : isSelected
                          ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                          : isHighlighted
                            ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-medium'
                            : 'text-[var(--uie-text-primary)] hover:bg-[var(--uie-accent-soft)] hover:text-[var(--uie-accent-primary)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.description && (
                        <div className="text-[10px] text-[var(--uie-text-muted)] truncate">{opt.description}</div>
                      )}
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-[var(--uie-accent-primary)]" />}
                  </EngineButton>
                );
              })
            )}
          </div>
      </AnchoredPopover>
    </div>
  );
};

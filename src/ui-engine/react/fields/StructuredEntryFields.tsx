import React, { useRef, useState } from 'react';
import { Code2, Repeat, X } from 'lucide-react';
import type { FieldComponentProps } from '../providers/RegistryProvider';
import { Badge } from '../primitives/BadgeAvatar';
import { Button, EngineButton } from '../primitives/Button';
import { EngineInput, EngineTextarea } from '../primitives/EngineInput';

/**
 * Multi-cell Verification / PIN OTP Input Field:
 * supports auto-advance on keystroke, Backspace navigation, Arrow keys,
 * and full clipboard paste distribution across cells.
 */
export const OtpInputField: React.FC<FieldComponentProps & { inputId: string }> = React.memo(
  ({ field, value, onChange, onBlur, disabled, readOnly, hasError, inputId }) => {
    const length = field.otpConfig?.length ?? 6;
    const rawStr = value === undefined || value === null ? '' : String(value);
    const digits = Array.from({ length }, (_, idx) => rawStr[idx] ?? '');
    const refs = useRef<Array<HTMLInputElement | null>>([]);

    const setDigitAt = (idx: number, char: string) => {
      const cleaned = field.otpConfig?.alphanumeric
        ? char.replace(/[^a-zA-Z0-9]/g, '')
        : char.replace(/\D/g, '');

      if (cleaned.length > 1) {
        const merged = (rawStr.slice(0, idx) + cleaned).slice(0, length);
        onChange(merged, { discrete: true });
        refs.current[Math.min(length - 1, idx + cleaned.length)]?.focus();
        return;
      }

      const nextArr = [...digits];
      nextArr[idx] = cleaned;
      onChange(nextArr.join(''), { discrete: true });
      if (cleaned && idx < length - 1) {
        refs.current[idx + 1]?.focus();
      }
    };

    return (
      <div id={inputId} className="inline-flex flex-wrap items-center gap-2" role="group" aria-label={field.label}>
        {digits.map((char, idx) => (
          <EngineInput
            key={idx}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            size="md"
            error={hasError}
            type={field.otpConfig?.mask ? 'password' : 'text'}
            inputMode={field.otpConfig?.alphanumeric ? 'text' : 'numeric'}
            maxLength={length}
            disabled={disabled}
            readOnly={readOnly}
            aria-label={`${field.label} digit ${idx + 1}`}
            value={char}
            onChange={(e) => setDigitAt(idx, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !char && idx > 0) {
                refs.current[idx - 1]?.focus();
              } else if (e.key === 'ArrowLeft' && idx > 0) {
                refs.current[idx - 1]?.focus();
              } else if (e.key === 'ArrowRight' && idx < length - 1) {
                refs.current[idx + 1]?.focus();
              }
            }}
            onBlur={onBlur}
            className="!w-10 !px-0 text-center font-mono font-bold text-base"
          />
        ))}
      </div>
    );
  }
);
OtpInputField.displayName = 'OtpInputField';

/**
 * Interactive Tag / Chip Entry Field:
 * supports Enter or comma splitting, duplicate guard, Backspace removal,
 * clickable autocomplete suggestions, and max-tag limits.
 */
export const TagInputField: React.FC<FieldComponentProps & { variantClass: string; inputId: string }> = React.memo(
  ({ field, value, onChange, onBlur, disabled, readOnly, variantClass, inputId }) => {
    const tags: string[] = Array.isArray(value)
      ? value.map(String)
      : typeof value === 'string' && value.trim()
        ? value.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
    const cfg = field.tagsConfig ?? {};
    const [draft, setDraft] = useState('');

    const addTag = (raw: string) => {
      const clean = raw.trim();
      if (!clean) return;
      if (cfg.maxTags && tags.length >= cfg.maxTags) return;
      if (!cfg.allowDuplicates && tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
        setDraft('');
        return;
      }
      onChange([...tags, clean], { discrete: true });
      setDraft('');
      onBlur();
    };

    const removeTag = (targetIdx: number) => {
      onChange(
        tags.filter((_, i) => i !== targetIdx),
        { discrete: true }
      );
      onBlur();
    };

    return (
      <div className="space-y-1.5 w-full">
        <div className={`${variantClass} flex flex-wrap items-center gap-1.5 py-1.5 min-h-[var(--uie-input-h)]`}>
          {tags.map((tag, idx) => (
            <span
              key={`${tag}-${idx}`}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] border border-[var(--uie-accent-primary)]/20"
            >
              <span>{tag}</span>
              {!disabled && !readOnly && (
                <EngineButton
                  aria-label={`Remove tag ${tag}`}
                  onClick={() => removeTag(idx)}
                  className="p-0.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                >
                  <X className="w-3 h-3" />
                </EngineButton>
              )}
            </span>
          ))}

          {!readOnly && (
            <input
              id={inputId}
              type="text"
              value={draft}
              disabled={disabled || Boolean(cfg.maxTags && tags.length >= cfg.maxTags)}
              placeholder={tags.length === 0 ? field.placeholder || 'Type tag and press Enter…' : 'Add tag…'}
              onChange={(e) => {
                const v = e.target.value;
                if (v.endsWith(',')) {
                  addTag(v.slice(0, -1));
                } else {
                  setDraft(v);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag(draft);
                } else if (e.key === 'Backspace' && !draft && tags.length > 0) {
                  removeTag(tags.length - 1);
                }
              }}
              onBlur={() => {
                if (draft.trim()) addTag(draft);
                else onBlur();
              }}
              className="flex-1 min-w-[110px] bg-transparent border-0 outline-none text-xs text-[var(--uie-text-primary)] placeholder:text-[var(--uie-text-muted)]"
            />
          )}
        </div>

        {cfg.suggestions && cfg.suggestions.length > 0 && !readOnly && (
          <div className="flex flex-wrap items-center gap-1">
            {cfg.suggestions
              .filter((s) => !tags.includes(s))
              .slice(0, 6)
              .map((sug) => (
                <EngineButton
                  key={sug}
                  disabled={disabled}
                  onClick={() => addTag(sug)}
                  className="px-2 py-0.5 rounded-full border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] text-[11px] text-[var(--uie-text-secondary)] hover:border-[var(--uie-accent-primary)] hover:text-[var(--uie-accent-primary)] transition-colors"
                >
                  + {sug}
                </EngineButton>
              ))}
          </div>
        )}
      </div>
    );
  }
);
TagInputField.displayName = 'TagInputField';

const RRULE_PRESETS = [
  { label: 'Daily', value: 'FREQ=DAILY;INTERVAL=1' },
  { label: 'Weekdays', value: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR' },
  { label: 'Weekly', value: 'FREQ=WEEKLY;INTERVAL=1' },
  { label: 'Monthly', value: 'FREQ=MONTHLY;INTERVAL=1' },
];

/**
 * Guttered Code, Formula & Recurrence Expression Field.
 */
export const RichCodeField: React.FC<FieldComponentProps & { inputId: string }> = React.memo(
  ({ field, value, onChange, onBlur, disabled, readOnly, hasError, inputId }) => {
    const strVal = value === undefined || value === null ? '' : String(value);

    return (
      <div className="space-y-1.5 w-full">
        {field.type === 'rrule' && <div className="flex items-center justify-between text-[11px]">
          <Badge tone="neutral">
            <span className="inline-flex items-center gap-1 font-mono uppercase">
              {field.type === 'rrule' ? <Repeat className="w-3 h-3" /> : <Code2 className="w-3 h-3" />}
              {field.type}
            </span>
          </Badge>
          {field.type === 'rrule' && !readOnly && (
            <div className="flex flex-wrap items-center gap-1">
              {RRULE_PRESETS.map((p) => (
                <Button
                  key={p.label}
                  size="xs"
                  variant={strVal === p.value ? 'solid' : 'outline'}
                  intent={strVal === p.value ? 'primary' : 'neutral'}
                  disabled={disabled}
                  onClick={() => {
                    onChange(p.value, { discrete: true });
                    onBlur();
                  }}
                >
                  {p.label}
                </Button>
              ))}
            </div>
          )}
        </div>}

        <EngineTextarea
          id={inputId}
          size="sm"
          rows={field.type === 'code' ? 4 : 2}
          error={hasError}
          disabled={disabled}
          readOnly={readOnly}
          value={strVal}
          placeholder={
            field.placeholder ??
            (field.type === 'formula'
              ? 'e.g. ROUND((quantity * unitPrice) * 1.05, 2)'
              : field.type === 'rrule'
                ? 'FREQ=WEEKLY;INTERVAL=1;BYDAY=MO,WE'
                : 'Enter structured code or JSON…')
          }
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          className="font-mono text-xs"
        />
      </div>
    );
  }
);
RichCodeField.displayName = 'RichCodeField';

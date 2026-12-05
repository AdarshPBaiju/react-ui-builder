import React, { useEffect, useId, useRef, useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, Unlock } from 'lucide-react';
import type { FieldNode } from '../../core/schemas/form.schema';
import type { FormIssue } from '../../core/engines/validation-engine/issue-store';
import type { FieldLockState } from '../../core/engines/form-engine/selection-binding-engine';
import { applyIdMask, type MaskingConfig } from '../../core/engines/rule-engine/masking-engine';
import { canRevealMaskedValue } from '../../core/engines/rule-engine/permissions';
import { useEngine } from '../providers/EngineProvider';
import { useUIControl } from '../providers/UIControlProvider';
import { Tooltip } from '../primitives/PopoverTooltip';
import { Badge } from '../primitives/BadgeAvatar';
import { EngineButton } from '../primitives/Button';
import { FieldErrorSlot } from '../form/errors/FieldErrorSlot';

export interface FieldWrapperProps {
  field: FieldNode;
  path: string;
  value: unknown;
  required: boolean;
  masked?: boolean;
  displayMode?: 'edit' | 'detail' | 'inline-edit';
  issues: FormIssue[];
  onQuickFix?: (issue: FormIssue) => void;
  lockState?: FieldLockState;
  onUnlockField?: () => void;
  children: (ctx: { inputId: string; describedById?: string; hasError: boolean; variantClass: string }) => React.ReactNode;
}

export const FieldWrapper: React.FC<FieldWrapperProps> = ({
  field,
  path,
  value,
  required,
  masked = false,
  displayMode = 'edit',
  issues,
  onQuickFix,
  lockState,
  onUnlockField,
  children,
}) => {
  const { adapters } = useEngine();
  const { resolved } = useUIControl();
  const inputId = useId();
  const errorId = `${inputId}-err`;

  const [revealedVal, setRevealedVal] = useState<string | null>(null);
  const [revealing, setRevealing] = useState(false);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
  }, []);

  const placement = field.uiOverride?.labelPlacement ?? resolved.forms.labelPlacement;
  const variant = field.uiOverride?.variant ?? resolved.forms.inputVariant;
  const size = field.uiOverride?.size ?? resolved.forms.inputSize ?? 'md';
  const hasError = issues.some((i) => i.severity === 'error');
  const showInlineErrors = resolved.forms.errors.displayMode !== 'summary-banner';
  const customCls = field.uiOverride?.className ?? '';
  const variantClass = `uie-input-base uie-input-${size} uie-input-${variant} ${hasError ? 'uie-input-error' : ''} ${customCls}`.trim();

  const globalMask = resolved.masking;
  const effectiveMaskCfg: MaskingConfig = {
    mode:
      field.masking?.mode && field.masking.mode !== 'inherit'
        ? field.masking.mode
        : globalMask?.defaultMode ?? 'fe',
    strategy: field.masking?.strategy ?? globalMask?.defaultStrategy ?? 'last4',
    maskChar: field.masking?.maskChar ?? globalMask?.maskChar ?? '•',
    showFirst: field.masking?.showFirst,
    showLast: field.masking?.showLast,
    preserveSeparators: field.masking?.preserveSeparators,
    customPattern: field.masking?.customPattern ?? field.permissions?.maskPattern,
    customReplacement: field.masking?.customReplacement,
    allowReveal: field.masking?.allowReveal ?? globalMask?.allowTemporaryReveal ?? false,
    revealScopes: field.masking?.revealScopes,
    autoHideAfterMs: field.masking?.autoHideAfterMs ?? globalMask?.autoHideAfterMs ?? 5000,
    revealEndpoint: field.masking?.revealEndpoint,
    onReveal: field.masking?.onReveal,
  };

  const isMaskedField = masked || Boolean(field.masking?.enabled);

  const reqIndicator = () => {
    if (!required || resolved.forms.requiredIndicator === 'none') return null;
    if (resolved.forms.requiredIndicator === 'asterisk') {
      return (
        <span className="text-[var(--uie-danger)] font-bold ml-0.5" aria-hidden="true">
          *
        </span>
      );
    }
    if (resolved.forms.requiredIndicator === 'badge') {
      return (
        <Badge tone="danger" className="ml-1.5 text-[10px] py-0">
          Required
        </Badge>
      );
    }
    return <span className="text-[11px] text-[var(--uie-text-muted)] ml-1">(required)</span>;
  };

  if (isMaskedField) {
    const maskResult = applyIdMask(value, effectiveMaskCfg);
    const revealAllowed = canRevealMaskedValue(field.permissions, effectiveMaskCfg, adapters.permissions);
    const isRevealed = revealedVal !== null;

    const handleToggleReveal = async () => {
      if (isRevealed) {
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        setRevealedVal(null);
        return;
      }

      if (globalMask?.auditRevealEvents !== false) {
        adapters.telemetry.emit('pii_reveal', {
          path,
          mode: maskResult.mode,
          strategy: maskResult.strategy,
          userId: adapters.permissions.userId,
        });
      }

      let nextVal = String(value ?? '');
      if (
        (maskResult.mode === 'be' || maskResult.mode === 'hybrid') &&
        effectiveMaskCfg.onReveal
      ) {
        setRevealing(true);
        try {
          nextVal = await effectiveMaskCfg.onReveal({
            path,
            maskedValue: maskResult.masked,
            rawValue: value,
          });
        } finally {
          setRevealing(false);
        }
      } else if (maskResult.mode === 'be' && effectiveMaskCfg.revealEndpoint && adapters.apiEngine) {
        setRevealing(true);
        try {
          const res = await adapters.apiEngine.request<{ value?: string; unmasked?: string }>({
            method: 'POST',
            url: effectiveMaskCfg.revealEndpoint,
            data: { path, maskedValue: maskResult.masked },
          });
          nextVal = res.value ?? res.unmasked ?? maskResult.masked;
        } catch {
          nextVal = maskResult.masked;
        } finally {
          setRevealing(false);
        }
      }

      setRevealedVal(nextVal);
      const ttl = effectiveMaskCfg.autoHideAfterMs ?? 5000;
      if (ttl > 0) {
        if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
        hideTimerRef.current = setTimeout(() => setRevealedVal(null), ttl);
      }
    };

    return (
      <div data-field-path={path} className="uie-field-shell uie-subgrid-field">
        <div className="uie-field-label-slot flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--uie-text-secondary)]">{field.label}</span>
          <span className="px-1.5 py-0.2 rounded text-[10px] font-mono uppercase bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)] border border-[var(--uie-border-subtle)]">
            {maskResult.mode} mask
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)]/80 text-xs font-mono text-[var(--uie-text-primary)] shadow-[var(--uie-input-shadow)]">
          <span className="inline-flex items-center gap-2 truncate">
            <Lock className="w-3.5 h-3.5 text-[var(--uie-text-muted)] shrink-0" />
            <span className="truncate">{isRevealed ? revealedVal : maskResult.masked}</span>
          </span>
          {revealAllowed && (
            <EngineButton
              type="button"
              aria-label={isRevealed ? `Hide ${field.label}` : `Reveal ${field.label}`}
              onClick={() => void handleToggleReveal()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] hover:text-[var(--uie-accent-primary)] text-[11px] font-sans font-semibold cursor-pointer shrink-0 transition-colors"
            >
              {revealing ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : isRevealed ? (
                <EyeOff className="w-3 h-3" />
              ) : (
                <Eye className="w-3 h-3" />
              )}
              <span>{isRevealed ? 'Hide' : 'Reveal'}</span>
            </EngineButton>
          )}
        </div>
      </div>
    );
  }

  if (
    displayMode === 'detail' &&
    field.type !== 'richtext' &&
    field.type !== 'table-form' &&
    field.type !== 'webcam-avatar' &&
    !(field.type === 'switch' && field.switchConfig)
  ) {
    return (
      <div data-field-path={path} className="space-y-1 py-1.5 border-b border-[var(--uie-border-subtle)]/70">
        <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--uie-text-muted)]">
          {field.label}
        </div>
        <div className="text-sm font-medium text-[var(--uie-text-primary)]">
          {value === undefined || value === null || value === ''
            ? '—'
            : Array.isArray(value)
              ? value.join(', ')
              : typeof value === 'boolean'
                ? value
                  ? 'Yes'
                  : 'No'
                : String(value)}
        </div>
      </div>
    );
  }

  const labelEl =
    placement !== 'hidden' ? (
      <div className="uie-field-label-slot flex items-center gap-1.5 flex-wrap">
        <label
          htmlFor={inputId}
          className="uie-field-label text-xs font-semibold tracking-[-0.01em] flex items-center gap-1.5 select-none"
        >
          <span>
            {field.label}
            {reqIndicator()}
          </span>
          {field.helpTooltip && (
            <Tooltip content={field.helpTooltip}>
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-bold bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] border border-[var(--uie-border-default)] hover:border-[var(--uie-accent-primary)] hover:text-[var(--uie-accent-primary)] transition-colors cursor-help">
                ?
              </span>
            </Tooltip>
          )}
        </label>
        {['code', 'formula'].includes(field.type) && (
          <Badge tone="neutral" className="text-[10px] uppercase font-mono">{field.type}</Badge>
        )}
        {lockState?.locked && (
          <span
            title={lockState.reason ?? 'Auto-filled & locked'}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--uie-bg-subtle)] text-[10px] font-medium text-[var(--uie-text-secondary)] border border-[var(--uie-border-subtle)]"
          >
            <Lock className="w-2.5 h-2.5" />
            <span>{lockState.reason ?? 'Synced'}</span>
            {lockState.canUnlock && onUnlockField && (
              <EngineButton
                aria-label={`Unlock ${field.label}`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onUnlockField();
                }}
                className="ml-0.5 text-[var(--uie-accent-primary)] hover:underline inline-flex items-center"
              >
                <Unlock className="w-2.5 h-2.5" />
              </EngineButton>
            )}
          </span>
        )}
      </div>
    ) : null;

  const hasAddons = Boolean(field.prefix || field.suffix);

  const controlBlock = (
    <div className="uie-field-control min-w-0">
      <div
        className={`relative flex min-w-0 items-stretch ${hasAddons ? 'uie-input-addon-group' : 'gap-1.5'}`}
        data-addon-start={field.prefix ? 'true' : undefined}
        data-addon-end={field.suffix ? 'true' : undefined}
      >
        {field.prefix && (
          <span className="uie-input-addon uie-input-addon--start">{field.prefix}</span>
        )}
        <div className="min-w-0 flex-1 flex items-stretch [&>*]:w-full">
          {children({
            inputId,
            describedById: showInlineErrors && issues.length > 0 ? errorId : undefined,
            hasError,
            variantClass,
          })}
        </div>
        {field.suffix && (
          <span className="uie-input-addon uie-input-addon--end">{field.suffix}</span>
        )}
      </div>
      {field.description && (
        <p className="text-[11px] leading-relaxed text-[var(--uie-text-muted)] mt-1">{field.description}</p>
      )}
      {showInlineErrors && (
        <FieldErrorSlot
          id={errorId}
          issues={issues}
          maxVisible={resolved.forms.errors.maxVisibleErrorsPerField}
          onQuickFix={onQuickFix}
        />
      )}
    </div>
  );

  if (placement === 'left-inline') {
    return (
      <div data-field-path={path} data-input-variant={variant} data-has-error={hasError ? 'true' : 'false'} className="uie-field-shell uie-field-inline">
        <div className="pt-2.5">{labelEl}</div>
        {controlBlock}
      </div>
    );
  }

  return (
    <div data-field-path={path} data-input-variant={variant} data-has-error={hasError ? 'true' : 'false'} className={`uie-field-shell uie-subgrid-field ${field.uiOverride?.stretch ? 'uie-field-stretch' : ''}`}>
      {labelEl}
      {controlBlock}
    </div>
  );
};

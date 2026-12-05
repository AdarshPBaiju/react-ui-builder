import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Lock, Minus, ShieldAlert } from 'lucide-react';
import type { FieldComponentProps } from '../../providers/RegistryProvider';
import { useUIControl } from '../../providers/UIControlProvider';
import type { FieldNode, FormLayoutNode } from '../../../core/schemas/form.schema';
import type { FormStore } from '../../../core/engines/form-engine/form-store';
import {
  computeNextSwitchValue,
  requiresSafetyGuard,
  resolveSwitchDrag,
  resolveSwitchVisualState,
  type SwitchIntent,
  type SwitchLifecycleStatus,
  type SwitchSize,
  type SwitchValueCodec,
  type SwitchVariant,
  type SwitchVisualState,
} from '../../../core/engines/selection-engine/switch-engine';
import { EngineButton } from '../../primitives/Button';
import { Badge } from '../../primitives/BadgeAvatar';
import { ConfirmDialog } from '../../overlays/ConfirmDialog';

export interface SwitchClassNames {
  root?: string;
  track?: string;
  thumb?: string;
  label?: string;
  description?: string;
}

export interface SwitchFieldProps<T = unknown> extends Partial<FieldComponentProps> {
  inputId?: string;
  displayMode?: 'edit' | 'detail' | 'inline-edit';
  store?: FormStore;
  renderRevealNode?: (node: FormLayoutNode, pathPrefix: string) => React.ReactNode;
  // Standalone JSX ergonomics
  checked?: T;
  label?: string;
  description?: string;
  variant?: SwitchVariant;
  size?: SwitchSize;
  intent?: SwitchIntent;
  onLabel?: string;
  offLabel?: string;
  indeterminateLabel?: string;
  showTrackLabels?: boolean;
  allowIndeterminate?: boolean;
  checkedValue?: T;
  uncheckedValue?: T;
  indeterminateValue?: T;
  enableDragScrub?: boolean;
  asyncMode?: 'pessimistic' | 'optimistic';
  onAsyncChange?: (nextValue: T) => Promise<void>;
  safetyGuard?: NonNullable<FieldNode['switchConfig']>['safetyGuard'];
  disabledReason?: string;
  detailDisplay?: 'badge' | 'text' | 'icon-text';
  icon?: React.ReactNode;
  classNames?: SwitchClassNames;
}

const SIZE_METRICS: Record<
  SwitchSize,
  { trackW: string; trackH: string; thumb: string; translatePx: number; text: string }
> = {
  xs: { trackW: 'w-8', trackH: 'h-4', thumb: 'w-3 h-3', translatePx: 14, text: 'text-[9px]' },
  sm: { trackW: 'w-9', trackH: 'h-5', thumb: 'w-4 h-4', translatePx: 16, text: 'text-[10px]' },
  md: { trackW: 'w-11', trackH: 'h-6', thumb: 'w-5 h-5', translatePx: 20, text: 'text-[10px]' },
  lg: { trackW: 'w-14', trackH: 'h-7', thumb: 'w-6 h-6', translatePx: 28, text: 'text-[11px]' },
};

const INTENT_BG: Record<SwitchIntent, string> = {
  primary: 'bg-[var(--uie-accent-primary)]',
  success: 'bg-[var(--uie-success)]',
  warning: 'bg-[var(--uie-warning)]',
  danger: 'bg-[var(--uie-danger)]',
};

const INTENT_TEXT: Record<SwitchIntent, string> = {
  primary: 'text-[var(--uie-accent-primary)]',
  success: 'text-[var(--uie-success)]',
  warning: 'text-[var(--uie-warning)]',
  danger: 'text-[var(--uie-danger)]',
};

function collectSubFieldNames(nodes: FormLayoutNode[]): string[] {
  const names: string[] = [];
  for (const n of nodes) {
    if (n.kind === 'field') names.push(n.name);
    else if (n.kind === 'section' || n.kind === 'grid' || n.kind === 'flex') {
      names.push(...collectSubFieldNames(n.children));
    }
  }
  return names;
}

export const SwitchField: React.FC<SwitchFieldProps<any>> = ({
  field,
  path,
  value,
  checked,
  onChange,
  onBlur,
  disabled = false,
  readOnly = false,
  hasError = false,
  describedById,
  inputId,
  displayMode = 'edit',
  store,
  renderRevealNode,
  label: propLabel,
  description: propDescription,
  variant: propVariant,
  size: propSize,
  intent: propIntent,
  onLabel: propOnLabel,
  offLabel: propOffLabel,
  indeterminateLabel: propIndLabel,
  showTrackLabels: propShowTrackLabels,
  allowIndeterminate: propAllowInd,
  checkedValue: propCheckedVal,
  uncheckedValue: propUncheckedVal,
  indeterminateValue: propIndVal,
  enableDragScrub: propEnableDrag,
  asyncMode: propAsyncMode,
  onAsyncChange: propOnAsyncChange,
  safetyGuard: propSafetyGuard,
  disabledReason: propDisabledReason,
  detailDisplay: propDetailDisplay,
  icon,
  classNames,
}) => {
  const { resolved } = useUIControl();
  const cfg = field?.switchConfig;

  const variant: SwitchVariant =
    propVariant ?? cfg?.variant ?? resolved.switch?.defaultVariant ?? 'pill';
  const size: SwitchSize = propSize ?? cfg?.size ?? resolved.switch?.defaultSize ?? 'md';
  const intent: SwitchIntent = propIntent ?? cfg?.intent ?? 'primary';
  const label = propLabel ?? field?.label ?? '';
  const description = propDescription ?? cfg?.description ?? field?.placeholder;
  const onLabel = propOnLabel ?? cfg?.onLabel ?? 'Enabled';
  const offLabel = propOffLabel ?? cfg?.offLabel ?? 'Disabled';
  const indeterminateLabel = propIndLabel ?? cfg?.indeterminateLabel ?? 'Inherited';
  const showTrackLabels = propShowTrackLabels ?? cfg?.showTrackLabels ?? (variant === 'labeled-track');
  const allowIndeterminate =
    propAllowInd ?? cfg?.allowIndeterminate ?? (variant === 'tri-state');
  const enableDragScrub =
    propEnableDrag ?? cfg?.enableDragScrub ?? resolved.switch?.enableDragScrub ?? true;
  const asyncMode = propAsyncMode ?? cfg?.asyncMode ?? 'pessimistic';
  const onAsyncChange = propOnAsyncChange ?? cfg?.onAsyncChange;
  const safetyGuard = propSafetyGuard ?? cfg?.safetyGuard;
  const disabledReason = propDisabledReason ?? cfg?.disabledReason;
  const detailDisplay = propDetailDisplay ?? cfg?.detailDisplay ?? 'badge';

  const codec = useMemo<SwitchValueCodec<unknown>>(
    () => ({
      checkedValue:
        propCheckedVal !== undefined
          ? propCheckedVal
          : cfg?.checkedValue !== undefined
            ? cfg.checkedValue
            : true,
      uncheckedValue:
        propUncheckedVal !== undefined
          ? propUncheckedVal
          : cfg?.uncheckedValue !== undefined
            ? cfg.uncheckedValue
            : false,
      indeterminateValue:
        propIndVal !== undefined
          ? propIndVal
          : cfg?.indeterminateValue !== undefined
            ? cfg.indeterminateValue
            : allowIndeterminate
              ? null
              : undefined,
    }),
    [propCheckedVal, cfg?.checkedValue, propUncheckedVal, cfg?.uncheckedValue, propIndVal, cfg?.indeterminateValue, allowIndeterminate]
  );

  const rawValue = checked !== undefined ? checked : value;
  const canonicalVisual = resolveSwitchVisualState(rawValue, codec, allowIndeterminate);

  const [optimisticState, setOptimisticState] = useState<SwitchVisualState | null>(null);
  const [lifecycle, setLifecycle] = useState<SwitchLifecycleStatus>('idle');
  const [asyncError, setAsyncError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingTarget, setPendingTarget] = useState<SwitchVisualState | null>(null);
  const [holdProgress, setHoldProgress] = useState(0);
  const [dragProgress, setDragProgress] = useState<number | null>(null);

  const holdIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const suppressHoldClickRef = useRef(false);
  const dragStartXRef = useRef<number | null>(null);
  const dragMovedRef = useRef(false);
  const trackBtnRef = useRef<HTMLButtonElement | null>(null);

  const effectiveVisual = optimisticState ?? canonicalVisual;
  const isLocked = disabled || readOnly || lifecycle === 'pending';

  useEffect(() => {
    return () => {
      if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
    };
  }, []);

  const clearHold = () => {
    if (holdIntervalRef.current) {
      clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = null;
    }
    setHoldProgress(0);
    setLifecycle((prev) => (prev === 'holding' ? 'idle' : prev));
  };

  const commitTransition = useCallback(
    async (explicitTarget?: SwitchVisualState) => {
      if (isLocked) return;
      const { nextState, nextValue } = computeNextSwitchValue(
        effectiveVisual,
        codec,
        allowIndeterminate,
        explicitTarget
      );

      setAsyncError(null);
      if (!onAsyncChange) {
        onChange?.(nextValue, { discrete: true });
        onBlur?.();
        if (nextState !== 'on' && cfg?.clearHiddenSubFields && cfg.revealFields?.length && store) {
          for (const subName of collectSubFieldNames(cfg.revealFields)) {
            const targetPath = path && path.includes('.') ? `${path.slice(0, path.lastIndexOf('.'))}.${subName}` : subName;
            store.setValue(targetPath, undefined, { discrete: true });
          }
        }
        return;
      }

      if (asyncMode === 'optimistic') {
        setOptimisticState(nextState);
        setLifecycle('pending');
        try {
          await onAsyncChange(nextValue);
          setOptimisticState(null);
          setLifecycle('idle');
          onChange?.(nextValue, { discrete: true });
          onBlur?.();
        } catch (err) {
          setOptimisticState(null);
          setLifecycle('error');
          setAsyncError(err instanceof Error ? err.message : 'Update failed — rolled back');
        }
      } else {
        setLifecycle('pending');
        try {
          await onAsyncChange(nextValue);
          setLifecycle('idle');
          onChange?.(nextValue, { discrete: true });
          onBlur?.();
        } catch (err) {
          setLifecycle('error');
          setAsyncError(err instanceof Error ? err.message : 'Update failed');
        }
      }
    },
    [isLocked, effectiveVisual, codec, allowIndeterminate, onAsyncChange, asyncMode, onChange, onBlur, cfg, store, path]
  );

  const initiateTransition = useCallback(
    (explicitTarget?: SwitchVisualState) => {
      if (isLocked) return;
      const { nextState } = computeNextSwitchValue(
        effectiveVisual,
        codec,
        allowIndeterminate,
        explicitTarget
      );
      if (requiresSafetyGuard(effectiveVisual, nextState, safetyGuard)) {
        if (safetyGuard?.mode === 'confirm') {
          setPendingTarget(nextState);
          setLifecycle('confirming');
          setConfirmOpen(true);
          return;
        }
      }
      void commitTransition(explicitTarget);
    },
    [isLocked, effectiveVisual, codec, allowIndeterminate, safetyGuard, commitTransition]
  );

  const startHoldOrDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    suppressHoldClickRef.current = false;
    if (isLocked) return;
    const { nextState } = computeNextSwitchValue(effectiveVisual, codec, allowIndeterminate);
    const guardNeeded = requiresSafetyGuard(effectiveVisual, nextState, safetyGuard);

    if (guardNeeded && safetyGuard?.mode === 'hold') {
      const holdMs = Math.max(250, safetyGuard.holdMs ?? 700);
      const startedAt = Date.now();
      setLifecycle('holding');
      setHoldProgress(0);
      if (holdIntervalRef.current) clearInterval(holdIntervalRef.current);
      holdIntervalRef.current = setInterval(() => {
        const pct = Math.min(1, (Date.now() - startedAt) / holdMs);
        setHoldProgress(pct);
        if (pct >= 1) {
          clearHold();
          // Pointer release emits a click after the hold has already committed.
          suppressHoldClickRef.current = true;
          void commitTransition(nextState);
        }
      }, 24);
      return;
    }

    if (enableDragScrub) {
      dragStartXRef.current = e.clientX;
      dragMovedRef.current = false;
    }
  };

  const moveDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (dragStartXRef.current === null || !enableDragScrub || isLocked) return;
    const deltaX = e.clientX - dragStartXRef.current;
    if (Math.abs(deltaX) > 4) {
      dragMovedRef.current = true;
    }
    if (!dragMovedRef.current) return;
    const isRtl =
      typeof document !== 'undefined' &&
      (document.documentElement.dir === 'rtl' ||
        Boolean(trackBtnRef.current?.closest('[dir="rtl"]')));
    const metrics = SIZE_METRICS[size];
    const res = resolveSwitchDrag({
      startState: effectiveVisual,
      deltaX,
      travelPx: metrics.translatePx,
      isRtl,
      allowIndeterminate,
    });
    setDragProgress(res.progress);
  };

  const endHoldOrDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (holdIntervalRef.current) {
      clearHold();
    }
    if (dragStartXRef.current !== null && dragMovedRef.current) {
      const deltaX = e.clientX - dragStartXRef.current;
      const isRtl =
        typeof document !== 'undefined' &&
        (document.documentElement.dir === 'rtl' ||
          Boolean(trackBtnRef.current?.closest('[dir="rtl"]')));
      const res = resolveSwitchDrag({
        startState: effectiveVisual,
        deltaX,
        travelPx: SIZE_METRICS[size].translatePx,
        isRtl,
        allowIndeterminate,
      });
      setDragProgress(null);
      dragStartXRef.current = null;
      if (res.snappedState !== effectiveVisual) {
        initiateTransition(res.snappedState);
      }
      return;
    }
    dragStartXRef.current = null;
    setDragProgress(null);
  };

  // Detail / print representation (never greyed disabled toggle tracks)
  if (displayMode === 'detail' || readOnly) {
    const labelText =
      effectiveVisual === 'on'
        ? onLabel
        : effectiveVisual === 'indeterminate'
          ? indeterminateLabel
          : offLabel;
    const tone =
      effectiveVisual === 'on'
        ? intent === 'danger'
          ? 'danger'
          : intent === 'warning'
            ? 'warning'
            : 'success'
        : effectiveVisual === 'indeterminate'
          ? 'warning'
          : 'neutral';

    if (detailDisplay === 'text') {
      return (
        <span data-testid="switch-detail-pill" className="text-sm font-medium text-[var(--uie-text-primary)]">
          {labelText}
        </span>
      );
    }

    return (
      <span data-testid="switch-detail-pill" className="inline-flex items-center">
        <Badge tone={tone} variant="dot">
          {labelText}
        </Badge>
      </span>
    );
  }

  // Binary toggle archetype (`Gross | Net`)
  if (variant === 'binary-toggle') {
    const isOn = effectiveVisual === 'on';
    return (
      <div
        role="group"
        aria-label={label || 'Binary switch'}
        className={`uie-specialty-input inline-flex items-center p-0.5 rounded-[var(--uie-radius-pill)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] ${classNames?.root ?? ''}`}
      >
        <EngineButton
          disabled={isLocked}
          aria-pressed={!isOn}
          onClick={() => isOn && initiateTransition('off')}
          className={`px-3 py-1 rounded-[var(--uie-radius-pill)] text-xs font-semibold transition-colors transition-shadow duration-150 ${
            !isOn
              ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] shadow-sm'
              : 'text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)]'
          }`}
        >
          {offLabel}
        </EngineButton>
        <EngineButton
          disabled={isLocked}
          aria-pressed={isOn}
          onClick={() => !isOn && initiateTransition('on')}
          className={`px-3 py-1 rounded-[var(--uie-radius-pill)] text-xs font-semibold transition-colors transition-shadow duration-150 ${
            isOn
              ? `${INTENT_BG[intent]} text-[var(--uie-on-accent)] shadow-sm`
              : 'text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)]'
          }`}
        >
          {onLabel}
        </EngineButton>
      </div>
    );
  }

  const m = SIZE_METRICS[size];
  const progressRatio =
    dragProgress !== null
      ? dragProgress
      : effectiveVisual === 'on'
        ? 1
        : effectiveVisual === 'indeterminate'
          ? 0.5
          : 0;
  const thumbOffsetPx = Math.round(progressRatio * m.translatePx);

  const trackShapeCls =
    variant === 'architectural'
      ? 'rounded-[3px] border-2'
      : variant === 'slim-track'
        ? 'rounded-full h-2.5 overflow-visible'
        : variant === 'tri-state'
          ? 'rounded-full border border-[var(--uie-border-strong)] w-14'
          : 'rounded-full border-2 border-transparent';

  const trackBgCls =
    effectiveVisual === 'on'
      ? `${INTENT_BG[intent]} border-transparent`
      : effectiveVisual === 'indeterminate'
        ? 'bg-[var(--uie-warning)]/65 border-transparent'
        : variant === 'architectural'
          ? 'bg-[var(--uie-bg-surface)] border-[var(--uie-border-strong)]'
          : 'bg-[var(--uie-border-default)] hover:bg-[var(--uie-border-strong)]';

  const labelTrackWidth = showTrackLabels ? 'min-w-[4.5rem] w-auto px-1.5' : variant === 'tri-state' ? 'w-14' : m.trackW;

  const ariaCheckedValue: boolean | 'mixed' =
    effectiveVisual === 'indeterminate' ? 'mixed' : effectiveVisual === 'on';

  const handleTrackClick = () => {
    if (suppressHoldClickRef.current) {
      suppressHoldClickRef.current = false;
      return;
    }
    if (dragMovedRef.current) {
      dragMovedRef.current = false;
      return;
    }
    const { nextState } = computeNextSwitchValue(effectiveVisual, codec, allowIndeterminate);
    if (requiresSafetyGuard(effectiveVisual, nextState, safetyGuard) && safetyGuard?.mode === 'hold') {
      // Hold guard requires holding — brief flash hint instead of instant toggle
      setAsyncError(`Hold for ${safetyGuard.holdMs ?? 700}ms to toggle`);
      return;
    }
    initiateTransition();
  };

  const handleKeyDown: React.KeyboardEventHandler<HTMLButtonElement> = (e) => {
    if (isLocked) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      if (effectiveVisual !== 'on') initiateTransition('on');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      if (effectiveVisual !== 'off') initiateTransition('off');
    }
  };

  const trackControl = (
    <div className="relative inline-flex items-center">
      <EngineButton
        ref={trackBtnRef}
        id={inputId}
        role="switch"
        aria-checked={ariaCheckedValue}
        aria-label={label || 'Toggle switch'}
        aria-invalid={hasError || Boolean(asyncError) || undefined}
        aria-describedby={describedById}
        disabled={isLocked}
        title={disabled && disabledReason ? disabledReason : undefined}
        data-state={effectiveVisual}
        data-lifecycle={lifecycle}
        onPointerDown={startHoldOrDrag}
        onPointerMove={moveDrag}
        onPointerUp={endHoldOrDrag}
        onPointerCancel={clearHold}
        onPointerLeave={() => {
          if (holdIntervalRef.current) clearHold();
        }}
        onKeyDown={handleKeyDown}
        onClick={handleTrackClick}
        className={`relative inline-flex items-center shrink-0 transition-colors duration-150 ${labelTrackWidth} ${m.trackH} ${trackShapeCls} ${trackBgCls} disabled:opacity-55 ${
          lifecycle === 'error' ? 'ring-2 ring-[var(--uie-danger)]' : ''
        } ${classNames?.track ?? ''}`}
      >
        {holdProgress > 0 && (
          <span
            aria-hidden="true"
            style={{ transform: `scaleX(${Math.round(holdProgress * 100) / 100})` }}
            className="absolute inset-y-0 left-0 w-full origin-left rounded-full bg-white/35 pointer-events-none transition-transform duration-75 rtl:origin-right"
          />
        )}

        {showTrackLabels && (
          <span
            className={`w-full flex items-center justify-between px-1 ${m.text} font-bold uppercase tracking-wider select-none ${
              effectiveVisual === 'on' ? 'text-[var(--uie-on-accent)]' : 'text-[var(--uie-text-primary)]'
            }`}
          >
            <span className={effectiveVisual === 'on' ? 'opacity-100' : 'opacity-0'}>{onLabel}</span>
            <span className={effectiveVisual === 'on' ? 'opacity-0' : 'opacity-80'}>{offLabel}</span>
          </span>
        )}

        <span
          style={
            !showTrackLabels
              ? { transform: `translate3d(${thumbOffsetPx}px, 0, 0)` }
              : effectiveVisual === 'on'
                ? { right: '2px' }
                : { left: '2px' }
          }
          className={`${showTrackLabels ? 'absolute' : 'relative'} inline-flex items-center justify-center ${m.thumb} ${
            variant === 'architectural' ? 'rounded-[2px]' : 'rounded-full'
          } bg-white shadow-sm transition-transform duration-150 pointer-events-none ${classNames?.thumb ?? ''}`}
        >
          {lifecycle === 'pending' ? (
            <Loader2 className={`w-3 h-3 animate-spin ${INTENT_TEXT[intent]}`} />
          ) : effectiveVisual === 'on' ? (
            <Check className={`w-3 h-3 ${INTENT_TEXT[intent]}`} />
          ) : effectiveVisual === 'indeterminate' ? (
            <Minus className="w-3 h-3 text-[var(--uie-warning)]" />
          ) : null}
        </span>
      </EngineButton>
    </div>
  );

  const isRowOrCard = variant === 'setting-row' || variant === 'card-tile';

  return (
    <div className={`space-y-2 min-w-0 ${classNames?.root ?? ''}`}>
      <div
        className={
          isRowOrCard
            ? `uie-specialty-input flex min-w-0 items-center justify-between gap-3 px-3.5 py-3 rounded-[var(--uie-radius-md)] border transition-colors ${
                variant === 'card-tile'
                  ? 'bg-[var(--uie-bg-surface)] shadow-sm'
                  : 'bg-[var(--uie-bg-subtle)]/40'
              } ${
                effectiveVisual === 'on'
                  ? 'border-[var(--uie-accent-primary)]/45'
                  : 'border-[var(--uie-border-default)]'
              }`
            : 'inline-flex max-w-full min-w-0 items-center gap-2.5 py-1'
        }
      >
        {(isRowOrCard || cfg?.labelPosition === 'left') && (
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            {icon && <span className="mt-0.5 text-[var(--uie-text-secondary)] shrink-0">{icon}</span>}
            <div className="min-w-0">
              {label && (
                <div className={`text-sm font-medium text-[var(--uie-text-primary)] flex items-center gap-1.5 ${classNames?.label ?? ''}`}>
                  <span className="truncate">{label}</span>
                  {disabled && disabledReason && (
                    <span title={disabledReason} className="inline-flex items-center text-[var(--uie-text-muted)]">
                      <Lock className="w-3 h-3" />
                    </span>
                  )}
                </div>
              )}
              {description && (
                <p className={`text-xs text-[var(--uie-text-secondary)] mt-0.5 ${classNames?.description ?? ''}`}>
                  {description}
                </p>
              )}
            </div>
          </div>
        )}

        {trackControl}

        {!isRowOrCard && cfg?.labelPosition !== 'left' && description && (
          <span className={`text-xs text-[var(--uie-text-secondary)] ${classNames?.description ?? ''}`}>
            {description}
          </span>
        )}
      </div>

      {safetyGuard?.mode === 'hold' && lifecycle === 'idle' && (
        <div className="text-[11px] text-[var(--uie-text-muted)] flex items-center gap-1">
          <ShieldAlert className="w-3 h-3 text-[var(--uie-warning)]" />
          <span>Hold switch for {safetyGuard.holdMs ?? 700}ms to change state</span>
        </div>
      )}

      {asyncError && (
        <div role="alert" className="text-[11px] font-medium text-[var(--uie-danger)]">
          {asyncError}
        </div>
      )}

      {/* Reveal dependent sub-fields when ON */}
      {effectiveVisual === 'on' && cfg?.revealFields && cfg.revealFields.length > 0 && renderRevealNode && (
        <div className="pl-3 ml-2 border-l-2 border-[var(--uie-accent-primary)]/40 space-y-2.5">
          {cfg.revealFields.map((childNode, idx) => (
            <React.Fragment key={childNode.kind === 'field' ? childNode.name : `rev-${idx}`}>
              {renderRevealNode(
                childNode,
                path && path.includes('.') ? path.slice(0, path.lastIndexOf('.')) : ''
              )}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Safety Confirm Dialog */}
      {safetyGuard?.mode === 'confirm' && (
        <ConfirmDialog
          open={confirmOpen}
          title={safetyGuard.confirmTitle ?? `Confirm changing ${label || 'setting'}?`}
          message={
            safetyGuard.confirmMessage ??
            'This protected setting affects system behavior. Do you want to apply this change?'
          }
          confirmLabel="Confirm"
          onCancel={() => {
            setConfirmOpen(false);
            setPendingTarget(null);
            setLifecycle('idle');
          }}
          onConfirm={() => {
            const target = pendingTarget ?? undefined;
            setConfirmOpen(false);
            setPendingTarget(null);
            setLifecycle('idle');
            void commitTransition(target);
          }}
        />
      )}
    </div>
  );
};

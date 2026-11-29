/**
 * Pure-TS Switch & Feature-Flag State Machine (zero React/DOM imports).
 */

export type SwitchVisualState = 'off' | 'on' | 'indeterminate';
export type SwitchLifecycleStatus = 'idle' | 'holding' | 'confirming' | 'pending' | 'error';

export type SwitchVariant =
  | 'pill'
  | 'slim-track'
  | 'architectural'
  | 'labeled-track'
  | 'binary-toggle'
  | 'tri-state'
  | 'setting-row'
  | 'card-tile';

export type SwitchSize = 'xs' | 'sm' | 'md' | 'lg';
export type SwitchIntent = 'primary' | 'success' | 'warning' | 'danger';

export interface SwitchValueCodec<T = boolean> {
  checkedValue: T;
  uncheckedValue: T;
  indeterminateValue?: T;
}

export interface SwitchGuardPolicy {
  mode: 'none' | 'hold' | 'confirm';
  direction: 'on' | 'off' | 'both';
  holdMs?: number;
}

export const BOOLEAN_SWITCH_CODEC: SwitchValueCodec<boolean> = {
  checkedValue: true,
  uncheckedValue: false,
};

/** Maps any backend scalar (true/'Y'/1/null) into canonical visual state */
export function resolveSwitchVisualState<T>(
  value: T,
  codec: SwitchValueCodec<T>,
  allowIndeterminate = false
): SwitchVisualState {
  if (Object.is(value, codec.checkedValue)) return 'on';
  if (Object.is(value, codec.uncheckedValue)) return 'off';
  if (allowIndeterminate) {
    if (codec.indeterminateValue !== undefined && Object.is(value, codec.indeterminateValue)) {
      return 'indeterminate';
    }
    if (value === null || value === undefined || value === 'indeterminate') {
      return 'indeterminate';
    }
  }
  return 'off';
}

/** Cycles to next visual state and emits mapped backend scalar */
export function computeNextSwitchValue<T>(
  currentState: SwitchVisualState,
  codec: SwitchValueCodec<T>,
  allowIndeterminate = false,
  explicitTarget?: SwitchVisualState
): { nextState: SwitchVisualState; nextValue: T } {
  const nextState: SwitchVisualState =
    explicitTarget ??
    (allowIndeterminate
      ? currentState === 'off'
        ? 'indeterminate'
        : currentState === 'indeterminate'
          ? 'on'
          : 'off'
      : currentState === 'on'
        ? 'off'
        : 'on');

  const nextValue =
    nextState === 'on'
      ? codec.checkedValue
      : nextState === 'indeterminate' && codec.indeterminateValue !== undefined
        ? codec.indeterminateValue
        : codec.uncheckedValue;

  return { nextState, nextValue };
}

/** Determines whether a proposed transition must pass through hold or confirm guard */
export function requiresSafetyGuard(
  from: SwitchVisualState,
  to: SwitchVisualState,
  policy?: SwitchGuardPolicy
): boolean {
  if (!policy || policy.mode === 'none' || from === to) return false;
  if (policy.direction === 'both') return true;
  if (policy.direction === 'on' && to === 'on') return true;
  if (policy.direction === 'off' && to === 'off') return true;
  return false;
}

/** Pure drag-scrub solver: maps pointer deltaX into clamped [0..1] thumb progress & snap target */
export function resolveSwitchDrag(params: {
  startState: SwitchVisualState;
  deltaX: number;
  travelPx: number;
  isRtl: boolean;
  allowIndeterminate?: boolean;
}): { progress: number; snappedState: SwitchVisualState } {
  const { startState, deltaX, travelPx, isRtl, allowIndeterminate } = params;
  const safeTravel = Math.max(1, travelPx);
  const signedDelta = isRtl ? -deltaX : deltaX;
  const baseProgress = startState === 'on' ? 1 : startState === 'indeterminate' ? 0.5 : 0;
  const progress = Math.max(0, Math.min(1, baseProgress + signedDelta / safeTravel));

  if (allowIndeterminate) {
    if (progress < 0.33) return { progress, snappedState: 'off' };
    if (progress > 0.67) return { progress, snappedState: 'on' };
    return { progress, snappedState: 'indeterminate' };
  }

  return { progress, snappedState: progress >= 0.5 ? 'on' : 'off' };
}

/** Computes master/child summary and disabled state for SwitchGroup */
export function resolveSwitchGroupSummary(
  masterEnabled: boolean,
  childValues: Record<string, boolean>,
  behavior: 'soft-suspend' | 'cascade-off' = 'soft-suspend'
): {
  activeCount: number;
  totalCount: number;
  effectiveChildren: Record<string, { checked: boolean; suspended: boolean }>;
} {
  const keys = Object.keys(childValues);
  let activeCount = 0;
  const effectiveChildren: Record<string, { checked: boolean; suspended: boolean }> = {};

  for (const key of keys) {
    const rawChecked = Boolean(childValues[key]);
    const checked = masterEnabled ? rawChecked : behavior === 'cascade-off' ? false : rawChecked;
    const suspended = !masterEnabled && behavior === 'soft-suspend';
    if (masterEnabled && rawChecked) activeCount++;
    effectiveChildren[key] = { checked, suspended };
  }

  return { activeCount, totalCount: keys.length, effectiveChildren };
}

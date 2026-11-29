import type { PermissionRule } from '../../schemas/expression.types';

export type DependentLockPolicy =
  | 'always'
  | 'when-populated'
  | 'never'
  | 'unlockable-by-role';

export interface DependentFieldMapping {
  targetField: string;
  sourcePath?: string;
  staticValue?: unknown;
  transform?: (val: unknown, record: Record<string, unknown>) => unknown;
  lockPolicy: DependentLockPolicy;
  unlockPermissions?: PermissionRule;
  lockReason?: string;
  onClear?: 'clear-and-unlock' | 'keep-and-unlock';
}

export interface SelectionBindingSchema {
  whenValue?: unknown | unknown[];
  fetchRecord?: (selectedValue: unknown, signal: AbortSignal) => Promise<Record<string, unknown> | null>;
  hydrateOnInitialLoad?: 'lock-only' | 'fill-and-lock' | 'none';
  mappings: DependentFieldMapping[];
}

export interface FieldLockState {
  locked: boolean;
  reason?: string;
  canUnlock?: boolean;
}

export interface ResolvedBindingPatch {
  valuesToSet: Record<string, unknown>;
  readOnlyMap: Record<string, FieldLockState>;
}

function getNestedRecordPath(obj: Record<string, unknown> | null | undefined, path?: string): unknown {
  if (!obj || !path) return undefined;
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

/**
 * Pure-TS solver turning option choices or Foreign-Key record selections into a
 * batched value patch + conditional readOnly map while protecting Edit-Mode snapshots.
 */
export function resolveSelectionBindings(params: {
  selectedValue: unknown;
  selectedRecord: Record<string, unknown> | null;
  bindings: readonly SelectionBindingSchema[];
  isInitialLoad: boolean;
  canUnlockCheck?: (perm?: PermissionRule) => boolean;
}): ResolvedBindingPatch {
  const { selectedValue, selectedRecord, bindings, isInitialLoad, canUnlockCheck } = params;
  const valuesToSet: Record<string, unknown> = {};
  const readOnlyMap: Record<string, FieldLockState> = {};
  const isCleared = selectedValue === null || selectedValue === undefined || selectedValue === '';

  for (const binding of bindings) {
    const matchesCase =
      binding.whenValue === undefined
        ? !isCleared
        : Array.isArray(binding.whenValue)
          ? binding.whenValue.includes(selectedValue)
          : Object.is(binding.whenValue, selectedValue);

    for (const m of binding.mappings) {
      if (!matchesCase) {
        readOnlyMap[m.targetField] = { locked: false };
        if (!isInitialLoad && (m.onClear ?? 'clear-and-unlock') === 'clear-and-unlock') {
          valuesToSet[m.targetField] = '';
        }
        continue;
      }

      const rawVal = m.sourcePath ? getNestedRecordPath(selectedRecord, m.sourcePath) : m.staticValue;
      const finalVal = m.transform ? m.transform(rawVal, selectedRecord ?? {}) : rawVal;
      const hasValue = finalVal !== undefined && finalVal !== null && finalVal !== '';

      const hydrateMode = binding.hydrateOnInitialLoad ?? 'lock-only';
      if (!isInitialLoad || hydrateMode === 'fill-and-lock') {
        if (finalVal !== undefined) valuesToSet[m.targetField] = finalVal;
      }

      if (!isInitialLoad || hydrateMode !== 'none') {
        const locked =
          m.lockPolicy === 'always' ||
          m.lockPolicy === 'unlockable-by-role' ||
          (m.lockPolicy === 'when-populated' && hasValue);

        readOnlyMap[m.targetField] = {
          locked,
          reason: locked ? m.lockReason : undefined,
          canUnlock:
            locked &&
            m.lockPolicy === 'unlockable-by-role' &&
            (canUnlockCheck?.(m.unlockPermissions) ?? true),
        };
      }
    }
  }

  return { valuesToSet, readOnlyMap };
}

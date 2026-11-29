import { useCallback, useEffect, useRef, useState } from 'react';
import {
  readUrlQueryParam,
  updateUrlQueryParams,
} from '../../core/engines/table-engine/url-params';
import type { StateSyncMode } from '../../core/engines/control-engine/types';
import { useUIControl } from '../providers/UIControlProvider';

export interface UseSyncedStateOptions<T> {
  /** URL query parameter key used when sync mode is 'url' or 'hybrid'. */
  paramKey: string;
  /** Default state value when neither URL param nor state override is present. */
  defaultValue: T;
  /** Developer-chosen persistence/sync mode; defaults to UIControl navigation.stateSyncMode or 'hybrid'. */
  mode?: StateSyncMode;
  /** Controlled state override when a parent owns the value directly. */
  controlledValue?: T;
  /** Controlled setter invoked alongside internal state updates. */
  onControlledChange?: (next: T) => void;
  /** History mutation strategy when writing URL params (default from UIControl or 'replace'). */
  historyMode?: 'replace' | 'push';
  /** Custom serializer from value -> query string (returning null removes the query param). */
  serialize?: (value: T) => string | null;
  /** Custom deserializer from query string -> typed value (returning null keeps defaultValue). */
  deserialize?: (raw: string | null) => T | null;
}

/**
 * Dual-mode state synchronization hook for UI-Engine components & host apps:
 * lets developers pick pure React state ('state'), URL query param sync ('url'),
 * or hybrid URL hydration + React state ('hybrid') via prop or UIControlConfig.
 */
export function useSyncedState<T>(options: UseSyncedStateOptions<T>): [T, (next: T | ((prev: T) => T)) => void, StateSyncMode] {
  const {
    paramKey,
    defaultValue,
    mode: explicitMode,
    controlledValue,
    onControlledChange,
    historyMode: explicitHistoryMode,
    serialize,
    deserialize,
  } = options;

  let resolvedNavMode: StateSyncMode = 'hybrid';
  let resolvedHistoryMode: 'replace' | 'push' = 'replace';
  try {
    // Allow hook usage even outside UIControlProvider in standalone widgets/tests
    const ctx = useUIControl();
    resolvedNavMode = ctx.resolved.navigation?.stateSyncMode ?? 'hybrid';
    resolvedHistoryMode = ctx.resolved.navigation?.historyMode ?? 'replace';
  } catch {
    // Outside UIControlProvider
  }

  const effectiveMode: StateSyncMode = explicitMode ?? resolvedNavMode;
  const effectiveHistoryMode = explicitHistoryMode ?? resolvedHistoryMode;
  const syncUrl = effectiveMode !== 'state';

  const readFromUrl = useCallback((): T => {
    if (!syncUrl) return defaultValue;
    const raw = readUrlQueryParam(paramKey);
    if (deserialize) {
      const parsed = deserialize(raw);
      return parsed !== null ? parsed : defaultValue;
    }
    if (raw === null || raw === '') return defaultValue;
    return raw as unknown as T;
  }, [syncUrl, paramKey, defaultValue, deserialize]);

  const [internalValue, setInternalValue] = useState<T>(() => readFromUrl());
  const currentValue = controlledValue !== undefined ? controlledValue : internalValue;
  const latestValueRef = useRef<T>(currentValue);
  latestValueRef.current = currentValue;

  const writeUrl = useCallback(
    (val: T) => {
      if (!syncUrl) return;
      const serialized = serialize
        ? serialize(val)
        : val === defaultValue || val === null || val === undefined || val === ''
          ? null
          : String(val);
      updateUrlQueryParams({ [paramKey]: serialized }, { historyMode: effectiveHistoryMode });
    },
    [syncUrl, serialize, defaultValue, paramKey, effectiveHistoryMode]
  );

  // Sync external popstate back into state when URL mode is active
  useEffect(() => {
    if (!syncUrl || typeof window === 'undefined') return;
    const handlePop = () => {
      const next = readFromUrl();
      if (onControlledChange) onControlledChange(next);
      else setInternalValue(next);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, [syncUrl, readFromUrl, onControlledChange]);

  const setValue = useCallback(
    (updater: T | ((prev: T) => T)) => {
      const resolveNext = (prev: T) =>
        typeof updater === 'function' ? (updater as (p: T) => T)(prev) : updater;

      if (controlledValue !== undefined) {
        const next = resolveNext(controlledValue);
        latestValueRef.current = next;
        onControlledChange?.(next);
        writeUrl(next);
        return;
      }

      const next = resolveNext(latestValueRef.current);
      latestValueRef.current = next;
      setInternalValue(next);
      onControlledChange?.(next);
      writeUrl(next);
    },
    [controlledValue, onControlledChange, writeUrl]
  );

  return [currentValue, setValue, effectiveMode];
}

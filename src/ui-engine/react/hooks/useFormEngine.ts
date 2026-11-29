import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { FormStore, FormStoreSnapshot } from '../../core/engines/form-engine/form-store';
import type { FormIssue } from '../../core/engines/validation-engine/issue-store';

const EMPTY_ISSUES: FormIssue[] = [];

export function useFormSnapshot(store: FormStore): FormStoreSnapshot {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

/**
 * Granular path-only subscription via useSyncExternalStore.
 * Typing into Field A never triggers re-renders in Field B.
 */
export function useFormFieldValue<T = unknown>(store: FormStore, path: string): T {
  const subscribe = useCallback(
    (cb: () => void) => store.subscribePath(path, cb),
    [store, path]
  );
  const getSnapshot = useCallback(() => store.getFieldValue(path) as T, [store, path]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useFormFieldLock(store: FormStore, path: string) {
  const subscribe = useCallback(
    (cb: () => void) => store.subscribePath(path, cb),
    [store, path]
  );
  const getSnapshot = useCallback(() => store.getFieldLock(path), [store, path]);
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useFieldIssues(store: FormStore, path: string): FormIssue[] {
  const subscribe = useCallback(
    (cb: () => void) => store.issueStore.subscribePath(path, cb),
    [store, path]
  );
  const getSnapshot = useCallback(
    () => store.issueStore.getByPath(path) ?? EMPTY_ISSUES,
    [store, path]
  );
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useSubtreeErrorCount(store: FormStore, paths: string | string[]): number {
  const key = Array.isArray(paths) ? paths.join(',') : paths;
  const getSnapshot = useCallback(
    () => store.issueStore.getSubtreeErrorCount(paths),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, key]
  );
  return useSyncExternalStore(store.issueStore.subscribe, getSnapshot, getSnapshot);
}

export function useAllFormIssues(store: FormStore): FormIssue[] {
  return useSyncExternalStore(
    store.issueStore.subscribe,
    store.issueStore.getAll,
    store.issueStore.getAll
  );
}

export function useContainerWidth(ref: React.RefObject<HTMLElement | null>, initialWidth = 1024): number {
  const [width, setWidth] = useState(initialWidth);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const next = entries[0]?.contentRect.width;
      if (next && Math.abs(next - width) > 4) {
        setWidth(next);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, width]);

  return width;
}

export function useFormStoreRef(factory: () => FormStore): FormStore {
  const ref = useRef<FormStore | null>(null);
  if (!ref.current) ref.current = factory();
  return ref.current;
}

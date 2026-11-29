import React, { createContext, useContext } from 'react';
import type { FormStore } from '../../core/engines/form-engine/form-store';
import { useFieldIssues, useFormFieldValue } from './useFormEngine';

export const ActiveFormStoreContext = createContext<FormStore | null>(null);

export const FormStoreProvider: React.FC<{ store: FormStore; children: React.ReactNode }> = ({
  store,
  children,
}) => React.createElement(ActiveFormStoreContext.Provider, { value: store }, children);

/**
 * Allows any existing legacy or third-party React input component to bind cleanly
 * into FormStore (validation, dirty tracking, undo/redo, BE error hydration) in 6 lines.
 */
export function useLegacyFieldBridge<T = unknown>(path: string, explicitStore?: FormStore) {
  const ctxStore = useContext(ActiveFormStoreContext);
  const store = explicitStore ?? ctxStore;
  if (!store) {
    throw new Error('useLegacyFieldBridge must be used inside a FormRenderer or FormStoreProvider.');
  }

  const value = useFormFieldValue<T>(store, path);
  const issues = useFieldIssues(store, path);
  const firstError = issues.find((i) => i.severity === 'error')?.message;

  return {
    value,
    onChange: (nextVal: T) => store.setValue(path, nextVal, { discrete: true }),
    onBlur: () => store.setTouched(path, true),
    error: firstError,
    issues,
    disabled: false,
    readOnly: store.schema.displayMode === 'detail',
  };
}

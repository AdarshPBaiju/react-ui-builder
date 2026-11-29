import React, { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
import { KeymapStore } from '../../core/engines/keymap-engine/keymap-store';
import type { KeymapScope } from '../../core/engines/keymap-engine/scope-stack';
import { useUIControl } from '../providers/UIControlProvider';

const KeymapContext = createContext<KeymapStore | null>(null);

export const KeymapProvider: React.FC<{
  scope?: 'window' | 'container';
  children: React.ReactNode;
}> = ({ scope = 'window', children }) => {
  const { resolved } = useUIControl();

  const store = useMemo(
    () =>
      new KeymapStore({
        enabled: resolved.keymap.enabled,
        chordTimeoutMs: resolved.keymap.chordTimeoutMs,
        disableSingleKeyShortcuts: resolved.keymap.disableSingleKeyShortcuts,
        bypassSelectors: resolved.keymap.bypassSelectors,
      }),
    [
      resolved.keymap.enabled,
      resolved.keymap.chordTimeoutMs,
      resolved.keymap.disableSingleKeyShortcuts,
      resolved.keymap.bypassSelectors,
    ]
  );

  useEffect(() => {
    if (scope !== 'window' || typeof window === 'undefined') return;
    window.addEventListener('keydown', store.handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', store.handleKeyDown, { capture: true });
  }, [scope, store]);

  return (
    <KeymapContext.Provider value={store}>
      <div onKeyDown={scope === 'container' ? (e) => store.handleKeyDown(e.nativeEvent) : undefined}>
        {children}
      </div>
    </KeymapContext.Provider>
  );
};

export function useKeymapStore(): KeymapStore | null {
  return useContext(KeymapContext);
}

export function useKeybinding(
  id: string,
  sequence: string,
  handler: (ev: KeyboardEvent) => void,
  options: { scope?: KeymapScope; allowInInputs?: boolean; description?: string; enabled?: boolean } = {}
) {
  const store = useKeymapStore();
  const { scope = 'page', allowInInputs = false, description, enabled = true } = options;

  useEffect(() => {
    if (!store || !enabled) return;
    store.scopeStack.push(scope);
    const unreg = store.register({
      id,
      scope,
      sequence,
      allowInInputs,
      description,
      handler,
    });
    return () => {
      unreg();
      store.scopeStack.pop(scope);
    };
  }, [store, id, sequence, handler, scope, allowInInputs, description, enabled]);
}

export const Kbd: React.FC<{ binding: string; className?: string }> = ({ binding, className = '' }) => {
  if (!binding) return null;
  const formatted = binding
    .replace(/\$mod/gi, typeof navigator !== 'undefined' && /mac/i.test(navigator.platform) ? '⌘' : 'Ctrl')
    .replace(/Shift/gi, '⇧')
    .replace(/Alt/gi, 'Alt')
    .replace(/\+/g, '');

  return (
    <kbd
      className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] ${className}`}
    >
      {formatted}
    </kbd>
  );
};

export const ChordIndicator: React.FC = () => {
  const store = useKeymapStore();
  const buffer = useSyncExternalStore(
    store ? store.subscribe : () => () => {},
    () => store?.getChordBuffer() ?? [],
    () => []
  );

  if (buffer.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 px-3 py-1.5 text-xs font-mono rounded-[var(--uie-radius-md)] bg-[var(--uie-bg-elevated)] border border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)] text-[var(--uie-text-primary)]"
    >
      Chord: {buffer.join(' ')} …
    </div>
  );
};

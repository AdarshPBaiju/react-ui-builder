import React, { createContext, useContext, useMemo } from 'react';
import { createDefaultAdapters } from '../../adapters/defaults';
import type { HostAdapters } from '../../adapters/types';
import { OverlayStore } from '../../core/engines/overlay-engine/overlay-store';

export interface EngineContextValue {
  adapters: HostAdapters;
  overlayStore: OverlayStore;
}

const EngineContext = createContext<EngineContextValue | null>(null);

export const EngineProvider: React.FC<{
  adapters?: Partial<HostAdapters>;
  children: React.ReactNode;
}> = ({ adapters: overrideAdapters, children }) => {
  const value = useMemo<EngineContextValue>(() => {
    const base = createDefaultAdapters();
    return {
      adapters: { ...base, ...overrideAdapters },
      overlayStore: new OverlayStore(),
    };
  }, [overrideAdapters]);

  return <EngineContext.Provider value={value}>{children}</EngineContext.Provider>;
};

const FALLBACK_ENGINE_CONTEXT: EngineContextValue = {
  adapters: createDefaultAdapters(),
  overlayStore: new OverlayStore(),
};

export function useEngine(): EngineContextValue {
  const ctx = useContext(EngineContext);
  return ctx ?? FALLBACK_ENGINE_CONTEXT;
}

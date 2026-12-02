import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type {
  BreakpointName,
  DeepPartial,
  ThemeMode,
  UIControlConfig,
  UIControlSlice,
} from '../../core/engines/control-engine/types';
import { UI_PRESETS } from '../../core/engines/control-engine/presets';
import {
  compileResolvedCssVars,
  deepMerge,
  detectBreakpoint,
  resolveUIControl,
} from '../../core/engines/control-engine/resolver';
import { applyThemeWithTransition, ThemeStore } from '../../core/engines/color-engine/theme-store';
import type { ResolvedThemeMode } from '../../core/engines/color-engine/scale-generator';
import { useI18n } from '../hooks/useI18n';

export interface UIControlContextValue {
  config: UIControlConfig;
  resolved: UIControlSlice;
  themeMode: ThemeMode;
  resolvedThemeMode: ResolvedThemeMode;
  breakpoint: BreakpointName;
  updateRuntimeConfig: (patch: DeepPartial<UIControlConfig>) => void;
  resetRuntimeConfig: () => void;
  setThemeMode: (mode: ThemeMode) => void;
  exportConfigTs: () => string;
  resolvePageUI: (pageId?: string) => UIControlSlice;
  resolveComponentUI: (componentKey: string, pageId?: string) => UIControlSlice;
}

const UIControlContext = createContext<UIControlContextValue | null>(null);

export interface UIControlProviderProps {
  config: UIControlConfig;
  scope?: 'container' | 'root';
  forcedBreakpoint?: BreakpointName;
  children: React.ReactNode;
}

export const UIControlProvider: React.FC<UIControlProviderProps> = ({
  config: baseConfig,
  scope = 'container',
  forcedBreakpoint,
  children,
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const { dir, intlLocale } = useI18n();
  const appliedVarsRef = useRef<Record<string, string>>({});
  const [runtimeOverrides, setRuntimeOverrides] = useState<DeepPartial<UIControlConfig>>({});
  const [measuredBp, setMeasuredBp] = useState<BreakpointName>('desktop');

  const isRoot = scope === 'root';
  const themeStore = useMemo(
    () => new ThemeStore(baseConfig.theme.mode, baseConfig.theme.syncCrossTab, isRoot),
    [baseConfig.theme.mode, baseConfig.theme.syncCrossTab, isRoot]
  );

  const themeSnap = useSyncExternalStore(
    themeStore.subscribe,
    themeStore.getSnapshot,
    themeStore.getSnapshot
  );

  const effectiveThemeMode: ResolvedThemeMode = useMemo(() => {
    const req = runtimeOverrides.theme?.mode ?? themeSnap.requestedMode;
    if (req === 'system') return themeSnap.resolvedMode;
    return req;
  }, [runtimeOverrides.theme?.mode, themeSnap.requestedMode, themeSnap.resolvedMode]);

  const requestedThemeMode: ThemeMode = runtimeOverrides.theme?.mode ?? themeSnap.requestedMode;

  useEffect(() => {
    if (forcedBreakpoint) return;
    if (scope === 'container' && rootRef.current && typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        const w = entries[0]?.contentRect.width ?? 1200;
        const nextBp = detectBreakpoint(w);
        setMeasuredBp((prev) => (prev === nextBp ? prev : nextBp));
      });
      ro.observe(rootRef.current);
      return () => ro.disconnect();
    }
    if (typeof window !== 'undefined') {
      const onResize = () => {
        const nextBp = detectBreakpoint(window.innerWidth);
        setMeasuredBp((prev) => (prev === nextBp ? prev : nextBp));
      };
      onResize();
      window.addEventListener('resize', onResize, { passive: true });
      return () => window.removeEventListener('resize', onResize);
    }
  }, [forcedBreakpoint, scope]);

  const breakpoint = forcedBreakpoint ?? measuredBp;
  const mergedConfig = useMemo<UIControlConfig>(() => {
    const baseMerged = deepMerge(baseConfig, runtimeOverrides);
    return {
      ...baseMerged,
      theme: {
        ...baseMerged.theme,
        mode: requestedThemeMode,
      },
    };
  }, [baseConfig, runtimeOverrides, requestedThemeMode]);

  const resolved = useMemo(() => {
    const slice = resolveUIControl(baseConfig, { breakpoint, runtimeOverrides, resolvedThemeMode: effectiveThemeMode });
    if (intlLocale === 'en-US') return slice;
    return {
      ...slice,
      temporal: {
        ...slice.temporal,
        locale: intlLocale,
      },
    };
  }, [baseConfig, breakpoint, runtimeOverrides, effectiveThemeMode, intlLocale]);

  const cssVars = useMemo(
    () => compileResolvedCssVars(resolved, effectiveThemeMode),
    [resolved, effectiveThemeMode]
  );

  // Synchronous layout-phase CSS custom property updates + root body styling propagation
  const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;
  useIsoLayoutEffect(() => {
    const target = isRoot && typeof document !== 'undefined' ? document.documentElement : rootRef.current;
    if (!target) return;
    const isLight = effectiveThemeMode === 'light' || effectiveThemeMode === 'high-contrast-light';
    target.setAttribute('data-uie-mode', effectiveThemeMode);
    target.setAttribute('data-uie-density', resolved.tokens.density);
    target.style.colorScheme = isLight ? 'light' : 'dark';

    const prev = appliedVarsRef.current;
    for (const [k, v] of Object.entries(cssVars)) {
      if (prev[k] !== v || target.style.getPropertyValue(k) !== v) {
        target.style.setProperty(k, v);
      }
    }
    appliedVarsRef.current = cssVars;

    if (isRoot && typeof document !== 'undefined') {
      // Paint the canvas edge-to-edge (overscroll, scrollbar gutter) so no
      // light strip survives around the app in dark mode.
      target.style.backgroundColor = cssVars['--uie-bg-canvas'] ?? '';
      if (document.body) {
        document.body.style.backgroundColor = cssVars['--uie-bg-canvas'] ?? '';
        document.body.style.color = cssVars['--uie-text-primary'] ?? '';
      }
      if (resolved.theme.syncHostTheme === 'tailwind-class') {
        document.documentElement.classList.toggle('dark', !isLight);
      } else if (resolved.theme.syncHostTheme === 'data-theme') {
        document.documentElement.setAttribute('data-theme', isLight ? 'light' : 'dark');
      }
    }
  }, [cssVars, effectiveThemeMode, resolved.tokens.density, resolved.theme.syncHostTheme, isRoot]);

  const updateRuntimeConfig = useCallback(
    (patch: DeepPartial<UIControlConfig>) => {
      if (patch.theme?.mode) {
        themeStore.setMode(patch.theme.mode);
      } else if (patch.activePreset && patch.activePreset !== 'custom') {
        const presetMode = UI_PRESETS[patch.activePreset]?.theme?.mode;
        if (presetMode) themeStore.setMode(presetMode);
      }
      setRuntimeOverrides((prev) => deepMerge(prev, patch));
    },
    [themeStore]
  );

  const resetRuntimeConfig = useCallback(() => {
    setRuntimeOverrides({});
    themeStore.setMode(baseConfig.theme.mode);
  }, [baseConfig.theme.mode, themeStore]);

  const setThemeMode = useCallback(
    (mode: ThemeMode) => {
      const targetEl = isRoot && typeof document !== 'undefined' ? document.documentElement : rootRef.current;
      // Apply the store/state update synchronously. Deferring React updates into
      // a View Transition callback can leave the UI (and the selected menu item)
      // stale until a reload, so the paint uses the CSS colour transition instead.
      applyThemeWithTransition(
        () => {
          themeStore.setMode(mode);
          setRuntimeOverrides((prev) => {
            if (!prev.theme?.mode) return prev;
            const nextTheme = { ...prev.theme };
            delete nextTheme.mode;
            return { ...prev, theme: nextTheme };
          });
        },
        'instant-clean',
        targetEl
      );
    },
    [isRoot, themeStore, resolved.theme.transition]
  );

  const exportConfigTs = useCallback(
    () =>
      `import type { UIControlConfig } from '../ui-engine/core/engines/control-engine/types';\n\nexport const uiControlConfig: UIControlConfig = ${JSON.stringify(mergedConfig, null, 2)};\n`,
    [mergedConfig]
  );

  const resolvePageUI = useCallback(
    (pageId?: string) =>
      resolveUIControl(baseConfig, {
        breakpoint,
        pageId,
        runtimeOverrides,
        resolvedThemeMode: effectiveThemeMode,
      }),
    [baseConfig, breakpoint, runtimeOverrides, effectiveThemeMode]
  );

  const resolveComponentUI = useCallback(
    (componentKey: string, pageId?: string) =>
      resolveUIControl(baseConfig, {
        breakpoint,
        pageId,
        componentKey,
        runtimeOverrides,
        resolvedThemeMode: effectiveThemeMode,
      }),
    [baseConfig, breakpoint, runtimeOverrides, effectiveThemeMode]
  );

  const value = useMemo<UIControlContextValue>(
    () => ({
      config: mergedConfig,
      resolved,
      themeMode: requestedThemeMode,
      resolvedThemeMode: effectiveThemeMode,
      breakpoint,
      updateRuntimeConfig,
      resetRuntimeConfig,
      setThemeMode,
      exportConfigTs,
      resolvePageUI,
      resolveComponentUI,
    }),
    [
      mergedConfig,
      resolved,
      requestedThemeMode,
      effectiveThemeMode,
      breakpoint,
      updateRuntimeConfig,
      resetRuntimeConfig,
      setThemeMode,
      exportConfigTs,
      resolvePageUI,
      resolveComponentUI,
    ]
  );

  return (
    <UIControlContext.Provider value={value}>
      <div
        ref={rootRef}
        dir={dir}
        data-uie-root="true"
        data-uie-mode={effectiveThemeMode}
        data-uie-density={resolved.tokens.density}
        data-uie-breakpoint={breakpoint}
        data-uie-forced-bp={forcedBreakpoint ? 'true' : undefined}
        className="uie-container-scope min-h-full"
        // Always set the resolved vars on the root element too: tokens.css declares
        // the static light palette on [data-uie-root], which would otherwise shadow
        // the dark values inherited from <html> and leave the page chrome light.
        style={cssVars as React.CSSProperties}
      >
        {children}
      </div>
    </UIControlContext.Provider>
  );
};

export function useUIControl(): UIControlContextValue {
  const ctx = useContext(UIControlContext);
  if (!ctx) {
    throw new Error('useUIControl must be used inside <UIControlProvider>.');
  }
  return ctx;
}

/** Read UI control state when available without requiring a provider for standalone primitives. */
export function useOptionalUIControl(): UIControlContextValue | null {
  return useContext(UIControlContext);
}

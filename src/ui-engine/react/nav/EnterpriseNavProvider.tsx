import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  EnterpriseNavConfig,
  EnterpriseNavSelection,
  NavAccessContext,
  NavDirection,
  NavPluginModule,
  ResolvedEnterpriseNav,
  SidebarDisplayMode,
} from '../../core/engines/nav-engine/types';
import {
  EnterpriseNavController,
  matchRouteSelection,
  resolveEnterpriseNav,
  safePersistSidebarPref,
  safeReadSidebarPref,
} from '../../core/engines/nav-engine/nav-registry';

export interface EnterpriseNavContextValue {
  config: EnterpriseNavConfig;
  resolved: ResolvedEnterpriseNav;
  sidebarMode: SidebarDisplayMode;
  setSidebarMode: (mode: SidebarDisplayMode) => void;
  cycleSidebarMode: () => void;
  direction: NavDirection;
  setDirection: (dir: NavDirection) => void;
  selectDomain: (domainId: string) => void;
  selectPrimary: (primaryId: string, secondaryId?: string, tabId?: string) => void;
  selectSecondary: (secondaryId: string, tabId?: string) => void;
  selectTab: (tabId: string) => void;
  navigateTo: (target: Partial<EnterpriseNavSelection>) => void;
  registerPlugin: (plugin: NavPluginModule) => void;
  unregisterPlugin: (pluginId: string) => void;
  mobileDrawerOpen: boolean;
  setMobileDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const EnterpriseNavContext = createContext<EnterpriseNavContextValue | null>(null);

export interface EnterpriseNavProviderProps {
  config: EnterpriseNavConfig;
  access?: NavAccessContext;
  plugins?: NavPluginModule[];
  initialSelection?: Partial<EnterpriseNavSelection>;
  /** Prefix hash route when hosted under a hash route like 'yafei' -> '#/yafei/domain/primary/...' */
  hostHashPrefix?: string;
  onRouteChange?: (resolved: ResolvedEnterpriseNav) => void;
  children: React.ReactNode;
}

export const EnterpriseNavProvider: React.FC<EnterpriseNavProviderProps> = ({
  config,
  access,
  plugins: initialPlugins,
  initialSelection,
  hostHashPrefix,
  onRouteChange,
  children,
}) => {
  const controllerRef = useRef<EnterpriseNavController | null>(null);
  if (!controllerRef.current) {
    controllerRef.current = new EnterpriseNavController(config);
  }
  const [pluginVersion, setPluginVersion] = useState(0);

  useEffect(() => {
    const ctrl = controllerRef.current!;
    if (!initialPlugins?.length) return;
    initialPlugins.forEach((p) => ctrl.registerPlugin(p));
    setPluginVersion((v) => v + 1);
  }, [initialPlugins]);

  const accessKey = JSON.stringify({
    roles: access?.roles,
    permissions: access?.permissions,
    features: access?.features,
  });

  const domains = useMemo(
    () => controllerRef.current!.resolveDomains(access),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [config, accessKey, pluginVersion]
  );

  const [sidebarMode, setSidebarModeState] = useState<SidebarDisplayMode>(() =>
    safeReadSidebarPref(config.storageKey, config.defaultSidebarMode ?? 'compact')
  );
  const [direction, setDirection] = useState<NavDirection>(config.defaultDirection ?? 'ltr');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  // Per-domain & per-module memory to preserve active navigation state when switching
  const [lastPrimaryByDomain, setLastPrimaryByDomain] = useState<Record<string, string>>({});
  const [lastSecondaryByModule, setLastSecondaryByModule] = useState<Record<string, string>>({});
  const [lastTabBySecondary, setLastTabBySecondary] = useState<Record<string, string>>({});

  const [selection, setSelection] = useState<Partial<EnterpriseNavSelection>>(() => {
    if (typeof window !== 'undefined' && config.syncUrl !== false && window.location.hash) {
      const matched = matchRouteSelection(domains, window.location.hash);
      if (matched) return matched;
    }
    return {
      domainId: initialSelection?.domainId ?? config.defaultDomainId ?? domains[0]?.id,
      primaryId: initialSelection?.primaryId,
      secondaryId: initialSelection?.secondaryId,
      tabId: initialSelection?.tabId,
    };
  });

  const resolved = useMemo(
    () => resolveEnterpriseNav(domains, selection, direction),
    [domains, selection, direction]
  );

  const setSidebarMode = useCallback(
    (mode: SidebarDisplayMode) => {
      setSidebarModeState(mode);
      safePersistSidebarPref(config.storageKey, mode);
    },
    [config.storageKey]
  );

  const cycleSidebarMode = useCallback(() => {
    setSidebarModeState((prev) => {
      const next: SidebarDisplayMode =
        prev === 'pinned' ? 'compact' : prev === 'compact' ? 'collapsed' : 'pinned';
      safePersistSidebarPref(config.storageKey, next);
      return next;
    });
  }, [config.storageKey]);

  const syncHashUrl = useCallback(
    (nextResolved: ResolvedEnterpriseNav, mode: 'push' | 'replace' = 'push') => {
      if (typeof window === 'undefined' || config.syncUrl === false) return;
      const prefix = hostHashPrefix ? `#/${hostHashPrefix.replace(/^#?\/+|\/+$/g, '')}` : '#';
      const targetHash = `${prefix}${nextResolved.routePath}`.replace(/\/+/g, '/');
      if (window.location.hash === targetHash) return;
      try {
        if (mode === 'push') {
          window.history.pushState(nextResolved.selection, '', targetHash);
        } else {
          window.history.replaceState(nextResolved.selection, '', targetHash);
        }
      } catch {
        window.location.hash = targetHash;
      }
    },
    [config.syncUrl, hostHashPrefix]
  );

  // Handle Browser Back/Forward (popstate / hashchange)
  useEffect(() => {
    if (typeof window === 'undefined' || config.syncUrl === false) return;
    const syncFromUrl = () => {
      const matched = matchRouteSelection(domains, window.location.hash || window.location.pathname);
      if (matched) {
        setSelection(matched);
      }
    };
    window.addEventListener('popstate', syncFromUrl);
    window.addEventListener('hashchange', syncFromUrl);
    return () => {
      window.removeEventListener('popstate', syncFromUrl);
      window.removeEventListener('hashchange', syncFromUrl);
    };
  }, [config.syncUrl, domains]);

  const commitSelection = useCallback(
    (nextSel: Partial<EnterpriseNavSelection>, pushHistory = true) => {
      const nextResolved = resolveEnterpriseNav(domains, nextSel, direction);
      setSelection(nextResolved.selection);

      if (nextResolved.selection.domainId && nextResolved.selection.primaryId) {
        setLastPrimaryByDomain((p) => ({
          ...p,
          [nextResolved.selection.domainId]: nextResolved.selection.primaryId!,
        }));
      }
      if (nextResolved.selection.primaryId && nextResolved.selection.secondaryId) {
        const modKey = `${nextResolved.selection.domainId}:${nextResolved.selection.primaryId}`;
        setLastSecondaryByModule((p) => ({
          ...p,
          [modKey]: nextResolved.selection.secondaryId!,
        }));
      }
      if (nextResolved.selection.secondaryId && nextResolved.selection.tabId) {
        const secKey = `${nextResolved.selection.domainId}:${nextResolved.selection.primaryId}:${nextResolved.selection.secondaryId}`;
        setLastTabBySecondary((p) => ({
          ...p,
          [secKey]: nextResolved.selection.tabId!,
        }));
      }

      if (pushHistory && !nextResolved.activeTab?.stateOnly) {
        syncHashUrl(nextResolved, 'push');
      }
      onRouteChange?.(nextResolved);
      setMobileDrawerOpen(false);
    },
    [domains, direction, syncHashUrl, onRouteChange]
  );

  const selectDomain = useCallback(
    (domainId: string) => {
      const rememberedPrimary = lastPrimaryByDomain[domainId];
      const modKey = rememberedPrimary ? `${domainId}:${rememberedPrimary}` : '';
      const rememberedSecondary = modKey ? lastSecondaryByModule[modKey] : undefined;
      const secKey = rememberedSecondary ? `${modKey}:${rememberedSecondary}` : '';
      const rememberedTab = secKey ? lastTabBySecondary[secKey] : undefined;

      commitSelection({
        domainId,
        primaryId: rememberedPrimary,
        secondaryId: rememberedSecondary,
        tabId: rememberedTab,
      });
    },
    [commitSelection, lastPrimaryByDomain, lastSecondaryByModule, lastTabBySecondary]
  );

  const selectPrimary = useCallback(
    (primaryId: string, secondaryId?: string, tabId?: string) => {
      const domainId = resolved.selection.domainId;
      const modKey = `${domainId}:${primaryId}`;
      const nextSecondary = secondaryId ?? lastSecondaryByModule[modKey];
      const secKey = nextSecondary ? `${modKey}:${nextSecondary}` : '';
      const nextTab = tabId ?? (secKey ? lastTabBySecondary[secKey] : undefined);

      commitSelection({
        domainId,
        primaryId,
        secondaryId: nextSecondary,
        tabId: nextTab,
      });
    },
    [commitSelection, resolved.selection.domainId, lastSecondaryByModule, lastTabBySecondary]
  );

  const selectSecondary = useCallback(
    (secondaryId: string, tabId?: string) => {
      const { domainId, primaryId } = resolved.selection;
      const secKey = `${domainId}:${primaryId}:${secondaryId}`;
      const nextTab = tabId ?? lastTabBySecondary[secKey];

      commitSelection({
        domainId,
        primaryId,
        secondaryId,
        tabId: nextTab,
      });
    },
    [commitSelection, resolved.selection, lastTabBySecondary]
  );

  const selectTab = useCallback(
    (tabId: string) => {
      const targetTab = resolved.contextualTabs.find((t) => t.id === tabId);
      commitSelection(
        {
          ...resolved.selection,
          tabId,
        },
        !targetTab?.stateOnly
      );
    },
    [commitSelection, resolved.contextualTabs, resolved.selection]
  );

  const navigateTo = useCallback(
    (target: Partial<EnterpriseNavSelection>) => {
      commitSelection(target);
    },
    [commitSelection]
  );

  const registerPlugin = useCallback((plugin: NavPluginModule) => {
    controllerRef.current!.registerPlugin(plugin);
    setPluginVersion((v) => v + 1);
  }, []);

  const unregisterPlugin = useCallback((pluginId: string) => {
    controllerRef.current!.unregisterPlugin(pluginId);
    setPluginVersion((v) => v + 1);
  }, []);

  const value = useMemo<EnterpriseNavContextValue>(
    () => ({
      config,
      resolved,
      sidebarMode,
      setSidebarMode,
      cycleSidebarMode,
      direction,
      setDirection,
      selectDomain,
      selectPrimary,
      selectSecondary,
      selectTab,
      navigateTo,
      registerPlugin,
      unregisterPlugin,
      mobileDrawerOpen,
      setMobileDrawerOpen,
    }),
    [
      config,
      resolved,
      sidebarMode,
      setSidebarMode,
      cycleSidebarMode,
      direction,
      selectDomain,
      selectPrimary,
      selectSecondary,
      selectTab,
      navigateTo,
      registerPlugin,
      unregisterPlugin,
      mobileDrawerOpen,
    ]
  );

  return <EnterpriseNavContext.Provider value={value}>{children}</EnterpriseNavContext.Provider>;
};

export function useEnterpriseNav(): EnterpriseNavContextValue {
  const ctx = useContext(EnterpriseNavContext);
  if (!ctx) {
    throw new Error('useEnterpriseNav must be used inside <EnterpriseNavProvider>.');
  }
  return ctx;
}

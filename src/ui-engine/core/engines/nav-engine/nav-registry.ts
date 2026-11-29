import type {
  BaseEnterpriseNavNode,
  ContextualTabItem,
  EnterpriseNavConfig,
  EnterpriseNavSelection,
  GlobalSidebarDomain,
  NavAccessContext,
  NavBreadcrumbItem,
  NavDirection,
  NavPluginModule,
  PrimaryNavModule,
  ResolvedEnterpriseNav,
  SecondaryNavItem,
  SidebarDisplayMode,
} from './types';

export function getLocalizedNavLabel(
  node: Pick<BaseEnterpriseNavNode, 'label' | 'rtlLabel'>,
  dir: NavDirection
): string {
  return dir === 'rtl' && node.rtlLabel ? node.rtlLabel : node.label;
}

export function isNavNodeAccessible(
  node: BaseEnterpriseNavNode,
  access?: NavAccessContext
): boolean {
  if (!access) return true;
  if (node.featureFlag && access.features && access.features[node.featureFlag] === false) {
    return false;
  }
  if (node.roles?.length && access.roles) {
    const hasRole = node.roles.some((r) => access.roles!.includes(r));
    if (!hasRole) return false;
  }
  if (node.permissions?.length && access.permissions) {
    const hasPerm = node.permissions.some((p) => access.permissions!.includes(p));
    if (!hasPerm) return false;
  }
  if (access.customCheck && !access.customCheck(node, access)) {
    return false;
  }
  return true;
}

export function mergeNavPlugins(
  baseDomains: GlobalSidebarDomain[],
  plugins: NavPluginModule[]
): GlobalSidebarDomain[] {
  if (plugins.length === 0) return baseDomains;
  // Deep clone tree structure shallowly enough to keep ReactNode icons intact
  const cloneTab = (t: ContextualTabItem): ContextualTabItem => ({ ...t });
  const cloneSec = (s: SecondaryNavItem): SecondaryNavItem => ({
    ...s,
    tabs: s.tabs ? s.tabs.map(cloneTab) : undefined,
  });
  const clonePrim = (p: PrimaryNavModule): PrimaryNavModule => ({
    ...p,
    dropdownItems: p.dropdownItems ? p.dropdownItems.map((d) => ({ ...d })) : undefined,
    secondary: p.secondary ? p.secondary.map(cloneSec) : undefined,
  });
  const domains: GlobalSidebarDomain[] = baseDomains.map((d) => ({
    ...d,
    modules: d.modules.map(clonePrim),
  }));

  for (const plugin of plugins) {
    if (plugin.addDomains) {
      for (const dom of plugin.addDomains) {
        if (!domains.some((d) => d.id === dom.id)) {
          domains.push({ ...dom, modules: dom.modules.map(clonePrim) });
        }
      }
    }
    if (plugin.extendDomains) {
      for (const ext of plugin.extendDomains) {
        const target = domains.find((d) => d.id === ext.domainId);
        if (!target || !ext.addPrimaryModules) continue;
        for (const mod of ext.addPrimaryModules) {
          if (!target.modules.some((m) => m.id === mod.id)) {
            target.modules.push(clonePrim(mod));
          }
        }
      }
    }
    if (plugin.extendModules) {
      for (const ext of plugin.extendModules) {
        const dom = domains.find((d) => d.id === ext.domainId);
        const mod = dom?.modules.find((m) => m.id === ext.primaryId);
        if (!mod || !ext.addSecondaryItems) continue;
        mod.secondary = mod.secondary ?? [];
        for (const sec of ext.addSecondaryItems) {
          if (!mod.secondary.some((s) => s.id === sec.id)) {
            mod.secondary.push(cloneSec(sec));
          }
        }
      }
    }
    if (plugin.extendSecondary) {
      for (const ext of plugin.extendSecondary) {
        const dom = domains.find((d) => d.id === ext.domainId);
        const mod = dom?.modules.find((m) => m.id === ext.primaryId);
        const sec = mod?.secondary?.find((s) => s.id === ext.secondaryId);
        if (!sec || !ext.addTabs) continue;
        sec.tabs = sec.tabs ?? [];
        for (const tab of ext.addTabs) {
          if (!sec.tabs.some((t) => t.id === tab.id)) {
            sec.tabs.push(cloneTab(tab));
          }
        }
      }
    }
  }

  return domains;
}

export function filterAccessibleDomains(
  domains: GlobalSidebarDomain[],
  access?: NavAccessContext
): GlobalSidebarDomain[] {
  const out: GlobalSidebarDomain[] = [];
  for (const dom of domains) {
    if (!isNavNodeAccessible(dom, access)) continue;
    const modules: PrimaryNavModule[] = [];
    for (const mod of dom.modules) {
      if (!isNavNodeAccessible(mod, access)) continue;
      const secondary: SecondaryNavItem[] = [];
      for (const sec of mod.secondary ?? []) {
        if (!isNavNodeAccessible(sec, access)) continue;
        const tabs = (sec.tabs ?? []).filter((t) => isNavNodeAccessible(t, access));
        secondary.push({ ...sec, tabs });
      }
      const dropdownItems = (mod.dropdownItems ?? []).filter((item) => {
        if (item.featureFlag && access?.features && access.features[item.featureFlag] === false) {
          return false;
        }
        if (item.roles?.length && access?.roles && !item.roles.some((r) => access.roles!.includes(r))) {
          return false;
        }
        if (
          item.permissions?.length &&
          access?.permissions &&
          !item.permissions.some((p) => access.permissions!.includes(p))
        ) {
          return false;
        }
        return true;
      });
      modules.push({ ...mod, secondary, dropdownItems });
    }
    out.push({ ...dom, modules });
  }
  return out;
}

/**
 * Priority-based overflow partitioning: keeps the highest-priority primary items
 * directly visible while moving lower-priority items into the overflow "More" menu.
 * Always keeps the active primary module visible in the main strip.
 */
export function partitionByPriority<T extends BaseEnterpriseNavNode>(
  items: T[],
  maxVisible: number,
  activeId?: string
): { visible: T[]; overflow: T[] } {
  if (maxVisible <= 0 || items.length <= maxVisible) {
    return { visible: items, overflow: [] };
  }

  const ranked = items.map((item, idx) => ({
    item,
    idx,
    score: (item.id === activeId ? 100_000 : 0) + (item.priority ?? 50),
  }));

  const chosenIndices = new Set(
    [...ranked]
      .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.idx - b.idx))
      .slice(0, maxVisible)
      .map((r) => r.idx)
  );

  const visible: T[] = [];
  const overflow: T[] = [];
  items.forEach((item, idx) => {
    if (chosenIndices.has(idx)) visible.push(item);
    else overflow.push(item);
  });

  return { visible, overflow };
}

export function resolveEnterpriseNav(
  domains: GlobalSidebarDomain[],
  selection: Partial<EnterpriseNavSelection>,
  dir: NavDirection = 'ltr'
): ResolvedEnterpriseNav {
  const activeDomain =
    domains.find((d) => d.id === selection.domainId) ?? domains[0];

  const primaryModules = activeDomain?.modules ?? [];
  const activePrimary =
    primaryModules.find((m) => m.id === selection.primaryId) ??
    primaryModules.find((m) => m.id === activeDomain?.defaultPrimaryId) ??
    primaryModules[0];

  const secondaryItems = activePrimary?.secondary ?? [];
  const activeSecondary =
    secondaryItems.find((s) => s.id === selection.secondaryId) ??
    secondaryItems.find((s) => s.id === activePrimary?.defaultSecondaryId) ??
    secondaryItems[0];

  const contextualTabs = activeSecondary?.tabs ?? [];
  const activeTab =
    contextualTabs.find((t) => t.id === selection.tabId) ??
    contextualTabs.find((t) => t.id === activeSecondary?.defaultTabId) ??
    contextualTabs[0];

  const breadcrumbs: NavBreadcrumbItem[] = [];
  if (activeDomain) {
    breadcrumbs.push({
      id: activeDomain.id,
      level: 1,
      label: getLocalizedNavLabel(activeDomain, dir),
      route: activeDomain.route,
    });
  }
  if (activePrimary) {
    breadcrumbs.push({
      id: activePrimary.id,
      level: 2,
      label: getLocalizedNavLabel(activePrimary, dir),
      route: activePrimary.route,
    });
  }
  if (activeSecondary) {
    breadcrumbs.push({
      id: activeSecondary.id,
      level: 3,
      label: getLocalizedNavLabel(activeSecondary, dir),
      route: activeSecondary.route,
    });
  }
  if (activeTab) {
    breadcrumbs.push({
      id: activeTab.id,
      level: 4,
      label: getLocalizedNavLabel(activeTab, dir),
      route: activeTab.route,
    });
  }

  const resolvedSelection: EnterpriseNavSelection = {
    domainId: activeDomain?.id ?? '',
    primaryId: activePrimary?.id,
    secondaryId: activeSecondary?.id,
    tabId: activeTab?.id,
  };

  const segments = [
    resolvedSelection.domainId,
    resolvedSelection.primaryId,
    resolvedSelection.secondaryId,
    activeTab && !activeTab.stateOnly ? resolvedSelection.tabId : undefined,
  ].filter(Boolean);

  return {
    domains,
    activeDomain,
    primaryModules,
    activePrimary,
    secondaryItems,
    activeSecondary,
    contextualTabs,
    activeTab,
    breadcrumbs,
    selection: resolvedSelection,
    routePath: `/${segments.join('/')}`,
  };
}

export function matchRouteSelection(
  domains: GlobalSidebarDomain[],
  routeOrPath: string
): Partial<EnterpriseNavSelection> | null {
  const clean = routeOrPath.replace(/^#\/?/, '').replace(/^\/+/, '').trim();
  if (!clean) return null;
  const parts = clean.split('/').filter(Boolean);
  // Strip host route prefix if present (e.g. yafei/organization/employees/probation/in-probation)
  const domIdx = parts.findIndex((seg) => domains.some((d) => d.id === seg));
  if (domIdx === -1) return null;

  const domainId = parts[domIdx];
  const domain = domains.find((d) => d.id === domainId);
  if (!domain) return null;

  const primaryId = parts[domIdx + 1];
  const primary = primaryId ? domain.modules.find((m) => m.id === primaryId) : undefined;
  const secondaryId = parts[domIdx + 2];
  const secondary = secondaryId ? primary?.secondary?.find((s) => s.id === secondaryId) : undefined;
  const tabId = parts[domIdx + 3];
  const tab = tabId ? secondary?.tabs?.find((t) => t.id === tabId) : undefined;

  return {
    domainId,
    primaryId: primary?.id,
    secondaryId: secondary?.id,
    tabId: tab?.id,
  };
}

export function safeReadSidebarPref(
  storageKey: string | undefined,
  fallback: SidebarDisplayMode
): SidebarDisplayMode {
  if (!storageKey || typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage?.getItem?.(storageKey);
    if (raw === 'pinned' || raw === 'compact' || raw === 'collapsed') return raw;
  } catch {
    // Ignore storage access errors in SSR or restricted sandboxes
  }
  return fallback;
}

export function safePersistSidebarPref(
  storageKey: string | undefined,
  mode: SidebarDisplayMode
): void {
  if (!storageKey || typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem?.(storageKey, mode);
  } catch {
    // Ignore storage quota/access errors
  }
}

export class EnterpriseNavController {
  private plugins: NavPluginModule[] = [];
  private config: EnterpriseNavConfig;

  constructor(config: EnterpriseNavConfig) {
    this.config = config;
  }

  registerPlugin(plugin: NavPluginModule): void {
    this.plugins = [...this.plugins.filter((p) => p.pluginId !== plugin.pluginId), plugin];
  }

  unregisterPlugin(pluginId: string): void {
    this.plugins = this.plugins.filter((p) => p.pluginId !== pluginId);
  }

  getPlugins(): NavPluginModule[] {
    return this.plugins;
  }

  resolveDomains(access?: NavAccessContext): GlobalSidebarDomain[] {
    const merged = mergeNavPlugins(this.config.domains, this.plugins);
    return filterAccessibleDomains(merged, access);
  }
}

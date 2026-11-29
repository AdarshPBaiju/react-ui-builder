export type NavDirection = 'ltr' | 'rtl';
export type SidebarDisplayMode = 'pinned' | 'compact' | 'collapsed';

export interface NavAccessContext {
  roles?: string[];
  permissions?: string[];
  features?: Record<string, boolean>;
  customCheck?: (node: BaseEnterpriseNavNode, ctx: NavAccessContext) => boolean;
}

export interface NavBadgeSpec {
  label: string | number;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info';
}

export interface NavMetadata {
  title?: string;
  subtitle?: string;
  description?: string;
  keywords?: string[];
  groupLabel?: string;
  ownerPlugin?: string;
  order?: number;
}

export interface BaseEnterpriseNavNode {
  id: string;
  label: string;
  /** Arabic / RTL localized label when direction is 'rtl' */
  rtlLabel?: string;
  /** Optional React icon node or serializable icon identifier */
  icon?: unknown;
  route?: string;
  badge?: NavBadgeSpec;
  /** Higher value keeps item visible when horizontal width overflows */
  priority?: number;
  roles?: string[];
  permissions?: string[];
  featureFlag?: string;
  disabled?: boolean;
  metadata?: NavMetadata;
}

/** Level 4 — Contextual Tabs (e.g. In Probation, Probation Policy, Probation Feedback Questions) */
export interface ContextualTabItem extends BaseEnterpriseNavNode {
  /** Supports state-only tabs that do not rewrite URL segments unless configured */
  stateOnly?: boolean;
}

/** Level 3 — Secondary Module Navigation (e.g. Directory, Organization Tree, Probation...) */
export interface SecondaryNavItem extends BaseEnterpriseNavNode {
  defaultTabId?: string;
  tabs?: ContextualTabItem[];
}

/** Level 2 — Primary Horizontal Navbar (e.g. Dashboard, Employees, Organization Structure...) */
export interface PrimaryNavModule extends BaseEnterpriseNavNode {
  defaultSecondaryId?: string;
  /** Optional quick dropdown preview items for modules with nested destinations */
  dropdownItems?: Array<{
    id: string;
    label: string;
    rtlLabel?: string;
    description?: string;
    targetSecondaryId?: string;
    targetTabId?: string;
    badge?: NavBadgeSpec;
    roles?: string[];
    permissions?: string[];
    featureFlag?: string;
  }>;
  secondary?: SecondaryNavItem[];
}

/** Level 1 — Global Vertical Sidebar (e.g. Home, Self Service, Inbox, Organization...) */
export interface GlobalSidebarDomain extends BaseEnterpriseNavNode {
  pinned?: boolean;
  defaultPrimaryId?: string;
  modules: PrimaryNavModule[];
}

export interface EnterpriseNavConfig {
  id: string;
  basePath?: string;
  defaultDomainId?: string;
  defaultSidebarMode?: SidebarDisplayMode;
  defaultDirection?: NavDirection;
  storageKey?: string;
  syncUrl?: boolean;
  domains: GlobalSidebarDomain[];
}

/** Plugin contribution contract to dynamically inject navigation across any level */
export interface NavPluginModule {
  pluginId: string;
  addDomains?: GlobalSidebarDomain[];
  extendDomains?: Array<{
    domainId: string;
    addPrimaryModules?: PrimaryNavModule[];
  }>;
  extendModules?: Array<{
    domainId: string;
    primaryId: string;
    addSecondaryItems?: SecondaryNavItem[];
  }>;
  extendSecondary?: Array<{
    domainId: string;
    primaryId: string;
    secondaryId: string;
    addTabs?: ContextualTabItem[];
  }>;
}

export interface NavBreadcrumbItem {
  id: string;
  level: 1 | 2 | 3 | 4;
  label: string;
  route?: string;
}

export interface EnterpriseNavSelection {
  domainId: string;
  primaryId?: string;
  secondaryId?: string;
  tabId?: string;
}

export interface ResolvedEnterpriseNav {
  domains: GlobalSidebarDomain[];
  activeDomain?: GlobalSidebarDomain;
  primaryModules: PrimaryNavModule[];
  activePrimary?: PrimaryNavModule;
  secondaryItems: SecondaryNavItem[];
  activeSecondary?: SecondaryNavItem;
  contextualTabs: ContextualTabItem[];
  activeTab?: ContextualTabItem;
  breadcrumbs: NavBreadcrumbItem[];
  selection: EnterpriseNavSelection;
  routePath: string;
}

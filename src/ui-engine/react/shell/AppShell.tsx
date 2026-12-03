import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Server,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useUIControl } from '../providers/UIControlProvider';
import { useKeybinding } from '../keymap/KeymapProvider';
import { ThemeModeToggle } from '../theme/ThemeModeToggle';
import { LanguageSwitcher } from '../theme/LanguageSwitcher';
import { useI18n } from '../hooks/useI18n';
import { Avatar, Badge, type BadgeTone } from '../primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { StyledSelect } from '../primitives/StyledSelect';
import { isInsideFloatingPanel } from '../primitives/AnchoredPopover';
import { Tooltip } from '../primitives/PopoverTooltip';

export interface NavItem {
  id: string;
  label: string;
  badge?: string;
  icon?: React.ReactNode;
  dotColor?: string;
  defaultExpanded?: boolean;
  children?: NavItem[];
}

export interface WorkspaceSwitcherConfig {
  label: string;
  sublabel?: string;
}

export interface SidebarQuotaWidget {
  label: string;
  percent: number;
  usedText: string;
  capText: string;
}

export interface ContextSegmentOption {
  id: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
}

export interface ContextSegment {
  id: string;
  label: string;
  valueLabel: string;
  selectedId: string;
  options: ContextSegmentOption[];
  onSelect: (optionId: string) => void;
  icon?: React.ReactNode;
}

export interface SidebarAppearance {
  /** Opt-in navigation treatment; hosts choose their own sidebar design. */
  navigationStyle?: 'default' | 'flat';
  fixedControls?: boolean;
  hideScrollbar?: boolean;
  /** Custom sidebar gradient background (e.g. Healthcare #045B4D, Accounting #00768C) */
  backgroundGradient?: string;
  textColor?: string;
  glowColor?: string;
}

/** Controls and state supplied to custom shell render functions. */
export interface AppShellRenderContext {
  brandTitle: string;
  brandSubtitle?: string;
  brandLogo?: React.ReactNode;
  navItems: NavItem[];
  activeNavId: string;
  onSelectNav: (id: string) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  mobileSidebarOpen: boolean;
  setMobileSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  onOpenControlDrawer?: () => void;
  onOpenSearch?: () => void;
  onOpenNotifications?: () => void;
  searchPlaceholder?: string;
  statusPill?: { label: string; tone?: BadgeTone };
  notificationCount?: number;
  userProfile?: { name: string; role?: string; avatarSrc?: string };
  userMenuContent?: React.ReactNode;
  workspaceSwitcher?: WorkspaceSwitcherConfig;
  contextSegments?: ContextSegment[];
  headerExtras?: React.ReactNode;
  sidebarFooterExtras?: React.ReactNode;
}

export interface AppShellProps {
  brandTitle: string;
  brandSubtitle?: string;
  brandLogo?: React.ReactNode;
  navItems: NavItem[];
  activeNavId: string;
  onSelectNav: (id: string) => void;
  onOpenControlDrawer?: () => void;
  onOpenSearch?: () => void;
  searchPlaceholder?: string;
  statusPill?: { label: string; tone?: BadgeTone };
  notificationCount?: number;
  onOpenNotifications?: () => void;
  userProfile?: { name: string; role?: string; avatarSrc?: string };
  userMenuContent?: React.ReactNode;
  workspaceSwitcher?: WorkspaceSwitcherConfig;
  contextSegments?: ContextSegment[];
  sidebarSearchable?: boolean;
  resizableSidebar?: boolean;
  sidebarAppearance?: SidebarAppearance;
  quotaWidget?: SidebarQuotaWidget;
  telemetryStatus?: { label: string; version?: string; active?: boolean };
  sidebarFooterExtras?: React.ReactNode;
  headerExtras?: React.ReactNode;
  /** Override the built-in responsive header while keeping the shell's focus and outside-click handling. */
  renderHeader?: (context: AppShellRenderContext) => React.ReactNode;
  /** Override the built-in sidebar tree while keeping the shell's mobile drawer and resize frame. */
  renderSidebar?: (context: AppShellRenderContext) => React.ReactNode;
  /** Override the built-in responsive context selectors. */
  renderContextBar?: (context: AppShellRenderContext) => React.ReactNode;
  /** Override the built-in mobile, primary, secondary, and tab navigation rows. */
  renderNavigation?: (context: AppShellRenderContext) => React.ReactNode;
  /** Style outer shell regions directly; useful alongside custom render functions. */
  headerStyle?: React.CSSProperties;
  sidebarStyle?: React.CSSProperties;
  contextBarStyle?: React.CSSProperties;
  mainStyle?: React.CSSProperties;
  maxWidthOverride?: 'full' | '7xl' | '5xl' | '3xl';
  /** Enables synchronized horizontal multi-level top navigation derived from sidebar tree */
  hierarchicalTopNav?: boolean;
  children: React.ReactNode;
}

export function findNavChain(items: NavItem[], targetId: string, chain: NavItem[] = []): NavItem[] | null {
  for (const item of items) {
    const next = [...chain, item];
    if (item.id === targetId) return next;
    if (item.children?.length) {
      const found = findNavChain(item.children, targetId, next);
      if (found) return found;
    }
  }
  return null;
}

export function findFirstLeafNavItem(item: NavItem): NavItem {
  let cur = item;
  while (cur.children && cur.children.length > 0) {
    cur = cur.children[0];
  }
  return cur;
}

export interface DerivedTopNavLevels {
  mainParent?: NavItem;
  primaryItems: NavItem[];
  activePrimaryId?: string;
  secondaryItems: NavItem[];
  activeSecondaryId?: string;
  contextualTabs: NavItem[];
  activeTabId?: string;
}

export function deriveTopNavLevels(navItems: NavItem[], activeNavId: string): DerivedTopNavLevels {
  const chain = findNavChain(navItems, activeNavId) ?? (navItems[0] ? [navItems[0]] : []);
  const root = chain[0];
  if (!root) {
    return { primaryItems: [], secondaryItems: [], contextualTabs: [] };
  }

  // If the selected branch sits inside a top-level Main Parent that has children:
  // Top Row 1 starts with [Main Parent] followed by its direct children!
  if (root.children && root.children.length > 0) {
    const activePrimary = chain[1] ?? root.children[0];
    const secondaryItems = activePrimary?.children ?? [];
    const activeSecondary = chain[2] ?? secondaryItems[0];
    const contextualTabs = activeSecondary?.children ?? [];
    const activeTab = chain[3] ?? contextualTabs[0];

    return {
      mainParent: root,
      primaryItems: root.children,
      activePrimaryId: activePrimary?.id,
      secondaryItems,
      activeSecondaryId: activeSecondary?.id,
      contextualTabs,
      activeTabId: activeTab?.id,
    };
  }

  // Top-level leaf item (e.g. Dashboard / Home): show root siblings so clicking any group enters it smoothly
  return {
    mainParent: undefined,
    primaryItems: navItems,
    activePrimaryId: root.id,
    secondaryItems: [],
    contextualTabs: [],
  };
}

function collectParentIds(items: NavItem[], out: string[] = []): string[] {
  for (const item of items) {
    if (item.children && item.children.length > 0) {
      out.push(item.id);
      collectParentIds(item.children, out);
    }
  }
  return out;
}

function hasActiveDescendant(item: NavItem, activeId: string): boolean {
  if (!item.children) return false;
  return item.children.some((c) => c.id === activeId || hasActiveDescendant(c, activeId));
}

function filterNavTree(items: NavItem[], query: string): Array<NavItem & { _forceOpen?: boolean }> {
  if (!query) return items;
  const q = query.toLowerCase();
  const out: Array<NavItem & { _forceOpen?: boolean }> = [];
  for (const item of items) {
    const selfMatch = item.label.toLowerCase().includes(q);
    const filteredKids = item.children ? filterNavTree(item.children, query) : [];
    if (selfMatch) {
      out.push({ ...item, _forceOpen: Boolean(item.children?.length) });
    } else if (filteredKids.length > 0) {
      out.push({ ...item, children: filteredKids, _forceOpen: true });
    }
  }
  return out;
}

export const AppShell: React.FC<AppShellProps> = ({
  brandTitle,
  brandSubtitle,
  brandLogo,
  navItems,
  activeNavId,
  onSelectNav,
  onOpenControlDrawer,
  onOpenSearch,
  searchPlaceholder = 'Search metrics, schemas, records, audit events...',
  statusPill,
  notificationCount,
  onOpenNotifications,
  userProfile,
  userMenuContent,
  workspaceSwitcher,
  contextSegments,
  sidebarSearchable = false,
  resizableSidebar = false,
  sidebarAppearance,
  quotaWidget,
  telemetryStatus,
  sidebarFooterExtras,
  headerExtras,
  renderHeader,
  renderSidebar,
  renderContextBar,
  renderNavigation,
  headerStyle,
  sidebarStyle,
  contextBarStyle,
  mainStyle,
  maxWidthOverride,
  hierarchicalTopNav = false,
  children,
}) => {
  const { resolved } = useUIControl();
  const { t } = useI18n();
  const layout = resolved.shell.layout;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [activeNavId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileSidebarOpen(false);
        setOpenSegmentId(null);
        setProfileMenuOpen(false);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement;
      if (!sidebarRef.current?.contains(target) && !target.closest('[aria-controls="app-shell-sidebar"]')) {
        setMobileSidebarOpen(false);
      }
      if (!headerRef.current?.contains(target) && !isInsideFloatingPanel(target)) {
        setOpenSegmentId(null);
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  useEffect(() => {
    if (!mobileSidebarOpen || !sidebarRef.current) return;
    const sidebar = sidebarRef.current;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusFirst = () => sidebar.querySelector<HTMLElement>(focusableSelector)?.focus();
    const focusFrame = window.requestAnimationFrame(focusFirst);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setMobileSidebarOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(sidebar.querySelectorAll<HTMLElement>(focusableSelector));
      if (!focusable.length) {
        event.preventDefault();
        sidebar.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !sidebar.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !sidebar.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    const media = window.matchMedia('(min-width: 640px)');
    const onViewportChange = (event: MediaQueryListEvent) => { if (event.matches) setMobileSidebarOpen(false); };
    media.addEventListener?.('change', onViewportChange);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      media.removeEventListener?.('change', onViewportChange);
      document.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus();
    };
  }, [mobileSidebarOpen]);
  const [sidebarWidth, setSidebarWidth] = useState(260);
  const [sidebarQuery, setSidebarQuery] = useState('');
  const [allExpanded, setAllExpanded] = useState(false);
  const [openSegmentId, setOpenSegmentId] = useState<string | null>(null);
  const [mobileContextOpen, setMobileContextOpen] = useState(false);
  const [segSearch, setSegSearch] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [flyoutItemId, setFlyoutItemId] = useState<string | null>(null);
  const flyoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sidebarSearchRef = useRef<HTMLInputElement>(null);

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    const walk = (list: NavItem[]) => {
      for (const item of list) {
        if (item.defaultExpanded || hasActiveDescendant(item, activeNavId)) {
          init[item.id] = true;
        }
        if (item.children) walk(item.children);
      }
    };
    walk(navItems);
    return init;
  });

  // Expand newly mounted defaultExpanded groups when navItems switches between modules
  useEffect(() => {
    setExpandedGroups((prev) => {
      let changed = false;
      const next = { ...prev };
      const walk = (list: NavItem[]) => {
        for (const item of list) {
          if (item.defaultExpanded && next[item.id] === undefined) {
            next[item.id] = true;
            changed = true;
          }
          if (item.children) walk(item.children);
        }
      };
      walk(navItems);
      return changed ? next : prev;
    });
  }, [navItems]);

  // Synchronize sidebar expanded groups when top navigation selects a descendant page
  useEffect(() => {
    const chain = findNavChain(navItems, activeNavId);
    if (!chain || chain.length <= 1) return;
    setExpandedGroups((prev) => {
      let changed = false;
      const next = { ...prev };
      for (let i = 0; i < chain.length - 1; i++) {
        if (!next[chain[i].id]) {
          next[chain[i].id] = true;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [navItems, activeNavId]);

  const topNavLevels = useMemo(
    () => (hierarchicalTopNav ? deriveTopNavLevels(navItems, activeNavId) : null),
    [hierarchicalTopNav, navItems, activeNavId]
  );

  const mobileNavigation = useMemo(() => {
    const root = findNavChain(navItems, activeNavId)?.[0] ?? navItems[0];
    const pages: Array<{ value: string; label: string; description?: string }> = [];
    const collect = (items: NavItem[], parents: string[] = []) => {
      for (const item of items) {
        if (item.children?.length) collect(item.children, [...parents, item.label]);
        else pages.push({ value: item.id, label: item.label, description: parents.join(' / ') || undefined });
      }
    };
    if (root?.children?.length) collect(root.children);
    return { root, pages };
  }, [navItems, activeNavId]);

  useKeybinding(
    'app-shell:toggle-sidebar',
    '$mod+b',
    () => setSidebarCollapsed((c) => !c),
    { scope: 'global', allowInInputs: false, description: 'Toggle Sidebar' }
  );

  useKeybinding(
    'app-shell:sidebar-search',
    '$mod+/',
    () => {
      setSidebarCollapsed(false);
      setTimeout(() => sidebarSearchRef.current?.focus(), 30);
    },
    { scope: 'global', allowInInputs: true, description: 'Focus Sidebar Menu Search' }
  );

  const effectiveMaxWidth = maxWidthOverride ?? resolved.shell.maxWidth;
  const maxWidthClass =
    effectiveMaxWidth === 'full'
      ? 'max-w-none'
      : effectiveMaxWidth === '3xl'
        ? 'max-w-3xl'
        : effectiveMaxWidth === '5xl'
          ? 'max-w-5xl'
          : 'max-w-7xl';

  if (layout === 'canvas-only') {
    return (
      <div className="min-h-screen p-4">
        <div className={`mx-auto ${maxWidthClass}`}>{children}</div>
      </div>
    );
  }

  const showSidebar =
    hierarchicalTopNav ||
    layout === 'sidebar-left' ||
    layout === 'sidebar-collapsible' ||
    layout === 'dual-contextual-nav';
  const showTopNavPills =
    (layout === 'topbar' || layout === 'dual-contextual-nav') && !contextSegments?.length;

  const toggleGroup = (id: string) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleAllBranches = () => {
    const next = !allExpanded;
    setAllExpanded(next);
    const parentIds = collectParentIds(navItems);
    setExpandedGroups(
      parentIds.reduce<Record<string, boolean>>((acc, id) => {
        acc[id] = next;
        return acc;
      }, {})
    );
  };

  const startResize = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!resizableSidebar || sidebarCollapsed) return;
    e.preventDefault();
    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startWidth = sidebarWidth;
    e.currentTarget.setPointerCapture(pointerId);
    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      setSidebarWidth(Math.max(228, Math.min(360, startWidth + ev.clientX - startX)));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const deferredSidebarQuery = useDeferredValue(sidebarQuery);
  const visibleTree = useMemo(
    () => filterNavTree(navItems, deferredSidebarQuery.trim()),
    [navItems, deferredSidebarQuery]
  );

  const customTheme = Boolean(sidebarAppearance?.backgroundGradient);

  const renderTreeNode = (
    item: NavItem & { _forceOpen?: boolean },
    depth = 1
  ): React.ReactNode => {
    const hasKids = Boolean(item.children && item.children.length > 0);
    const isExpanded = Boolean(item._forceOpen || expandedGroups[item.id]);
    const active = item.id === activeNavId;
    const ancestorActive = hasActiveDescendant(item, activeNavId);

    const baseIdle = customTheme
      ? 'text-white/80 hover:bg-white/12 hover:text-white'
      : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] hover:text-[var(--uie-text-primary)]';
    const activeCls = customTheme
      ? 'bg-black/25 text-white font-semibold'
      : 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold shadow-[inset_0_0_0_1px_var(--uie-accent-primary)]/20';
    const ancestorCls = customTheme
      ? 'bg-black/15 text-white font-semibold'
      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)] font-semibold';

    return (
      <div key={item.id} className="space-y-0.5" data-sidebar-style={sidebarAppearance?.navigationStyle} data-nav-depth={depth}>
        <Tooltip
          side="right"
          delayMs={140}
          onlyWhenTruncated
          content={item.label}
          badge={item.badge}
          description={hasKids ? `${item.children!.length} modules` : undefined}
          className="w-full"
        >
          <EngineButton
            data-sidebar-row="true"
            data-ancestor-active={ancestorActive || undefined}
            aria-expanded={hasKids ? isExpanded : undefined}
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              if (hasKids && hierarchicalTopNav) {
                if (!isExpanded || (!active && !ancestorActive)) {
                  setExpandedGroups((prev) => ({ ...prev, [item.id]: true }));
                  onSelectNav(findFirstLeafNavItem(item).id);
                  if (mobileSidebarOpen) setMobileSidebarOpen(false);
                } else {
                  toggleGroup(item.id);
                }
              } else {
                onSelectNav(item.id);
                if (!hasKids) setMobileSidebarOpen(false);
                if (hasKids) toggleGroup(item.id);
              }
            }}
            className={`group/nav relative w-full flex items-center justify-between gap-2 px-2.5 ${
              mobileSidebarOpen ? 'min-h-11 py-2.5 text-sm' : depth === 1 ? 'py-2 text-xs' : depth === 2 ? 'py-1.5 text-[11.5px]' : 'py-1 text-[11px]'
            } rounded-[var(--uie-radius-md)] text-left transition-colors duration-150 ${
              active ? activeCls : ancestorActive ? ancestorCls : baseIdle
            }`}
          >
            {active && (
              <span
                aria-hidden="true"
                data-sidebar-active-indicator="true"
                className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full ${
                  customTheme ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.65)]' : 'bg-[var(--uie-accent-primary)]'
                }`}
              />
            )}
            <span className="inline-flex items-center gap-2.5 min-w-0 flex-1">
              {item.icon ? (
                <span
                  className={`shrink-0 transition-transform duration-150 ${
                    active ? 'opacity-100 scale-105' : 'opacity-80 group-hover/nav:opacity-100'
                  }`}
                >
                  {item.icon}
                </span>
              ) : item.dotColor ? (
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0 ring-2 ring-white/20"
                  style={{ backgroundColor: item.dotColor }}
                />
              ) : depth === 1 ? (
                <Menu className="w-3.5 h-3.5 shrink-0 opacity-75" />
              ) : (
                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full shrink-0 transition-[background-color,transform] ${
                    active
                      ? customTheme
                        ? 'bg-white scale-125'
                        : 'bg-[var(--uie-accent-primary)] scale-125'
                      : ancestorActive
                        ? customTheme
                          ? 'bg-white/75'
                          : 'bg-[var(--uie-accent-primary)]/70'
                        : customTheme
                          ? 'bg-white/35 group-hover/nav:bg-white/75'
                          : 'bg-[var(--uie-text-muted)]/45 group-hover/nav:bg-[var(--uie-text-secondary)]'
                  }`}
                />
              )}
              <span data-truncate-target="true" className="truncate tracking-[0.005em]">
                {item.label}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 shrink-0">
              {item.badge && (
                <span
                  className={`text-[9.5px] font-mono font-semibold px-1.5 py-0.5 rounded-full leading-none ${
                    customTheme
                      ? active
                        ? 'bg-white text-[var(--uie-accent-primary)]'
                        : 'bg-white/18 text-white'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] border border-[var(--uie-border-subtle)]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
              {hasKids &&
                (isExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 opacity-70 transition-transform" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 opacity-70 transition-transform" />
                ))}
            </span>
          </EngineButton>
        </Tooltip>

        {hasKids && isExpanded && (
          <div
            data-sidebar-children="true"
            className={`ml-3.5 pl-2.5 border-l space-y-0.5 py-0.5 ${
              customTheme ? 'border-white/20' : 'border-[var(--uie-border-subtle)]'
            }`}
          >
            {item.children!.map((child) => renderTreeNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const flyoutItem = flyoutItemId ? navItems.find((n) => n.id === flyoutItemId) : undefined;

  const headerActions = (
    <>
          {headerExtras}
          <LanguageSwitcher compact />
          <ThemeModeToggle variant="icon" />
          {typeof notificationCount === 'number' && (
            <Tooltip content={t('shell.notifications')} side="bottom">
              <EngineButton
                aria-label={t('shell.notifications')}
                onClick={onOpenNotifications}
                className="relative p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
              >
                <Bell className="w-4 h-4" />
                {notificationCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[var(--uie-danger)] text-white font-mono text-[9px] font-bold flex items-center justify-center">
                    {notificationCount}
                  </span>
                )}
              </EngineButton>
            </Tooltip>
          )}
          {onOpenControlDrawer && (
            <Button
              size="sm"
              variant="outline"
              intent="neutral"
              leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
              onClick={onOpenControlDrawer}
              aria-label={t('shell.uiControl')}
              title={t('shell.uiControl')}
            >
              <span className="hidden lg:inline">{t('shell.uiControl')}</span>
            </Button>
          )}
    </>
  );

  const renderContext: AppShellRenderContext = {
    brandTitle,
    brandSubtitle,
    brandLogo,
    navItems,
    activeNavId,
    onSelectNav,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    onOpenControlDrawer,
    onOpenSearch,
    onOpenNotifications,
    searchPlaceholder,
    statusPill,
    notificationCount,
    userProfile,
    userMenuContent,
    workspaceSwitcher,
    contextSegments,
    headerExtras,
    sidebarFooterExtras,
  };

  const lockViewportShell = resolved.shell.stickyHeader;
  const mobileContextSummary = [
    workspaceSwitcher?.label,
    ...(contextSegments ?? []).map((seg) => seg.valueLabel),
  ].filter(Boolean).join(' · ');

  return (
    <div
      className={`${
        lockViewportShell
          ? 'min-h-screen sm:h-dvh sm:overflow-hidden print:h-auto print:overflow-visible'
          : 'min-h-screen'
      } flex flex-col bg-[var(--uie-bg-canvas)] text-[var(--uie-text-primary)]`}
    >
      <header
        ref={headerRef}
        className={`uie-no-print border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-2.5 sm:px-4 h-14 shrink-0 flex flex-nowrap items-center justify-between gap-x-2 gap-y-0 ${
          lockViewportShell ? 'sticky top-0 sm:relative z-30' : 'relative z-20'
        }`}
        style={headerStyle}
      >
        {renderHeader ? renderHeader(renderContext) : <>
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            {brandLogo}
            <div className="leading-tight min-w-0">
              <div className="font-bold text-sm tracking-tight truncate">{brandTitle}</div>
              {brandSubtitle && (
                <div className="hidden min-[1600px]:block text-[9px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)] truncate">
                  {brandSubtitle}
                </div>
              )}
            </div>
          </div>

          {showSidebar && (
            <div className="hidden sm:block shrink-0">
              <IconButton
                ariaLabel="Toggle sidebar"
                aria-expanded={!sidebarCollapsed}
                aria-controls="app-shell-sidebar"
                variant="ghost"
                intent="neutral"
                icon={
                  sidebarCollapsed ? (
                    <PanelLeftOpen className="w-4 h-4" />
                  ) : (
                    <PanelLeftClose className="w-4 h-4" />
                  )
                }
                onClick={() => setSidebarCollapsed((c) => !c)}
              />
            </div>
          )}

          {showSidebar && (
            <IconButton
              ariaLabel={mobileSidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="sm:hidden shrink-0"
              variant="ghost"
              intent="neutral"
              aria-expanded={mobileSidebarOpen}
              aria-controls="app-shell-sidebar"
              icon={mobileSidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              onClick={() => {
                setSidebarCollapsed(false);
                setProfileMenuOpen(false);
                setMobileSidebarOpen((open) => !open);
              }}
            />
          )}

          {/* 3-Segment Workspace Context Strip (Module / Business Unit / Branch) */}
          {contextSegments && contextSegments.length > 0 && (
            <div className="hidden xl:flex items-center shrink-0 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-0.5 gap-0.5">
              {contextSegments.map((seg, si) => {
                const open = openSegmentId === seg.id;
                const filteredOpts = seg.options.filter(
                  (o) =>
                    !segSearch.trim() ||
                    `${o.label} ${o.description ?? ''}`.toLowerCase().includes(segSearch.trim().toLowerCase())
                );
                return (
                  <React.Fragment key={seg.id}>
                    {si > 0 && <div className="h-5 w-px bg-[var(--uie-border-subtle)] shrink-0" />}
                    <div className="relative shrink-0">
                      <EngineButton
                        aria-label={`${seg.label} ${seg.valueLabel}`}
                        title={`${seg.label}: ${seg.valueLabel}`}
                        aria-expanded={open}
                        aria-controls={`context-options-${seg.id}`}
                        onClick={() => {
                          setSegSearch('');
                          setOpenSegmentId((cur) => (cur === seg.id ? null : seg.id));
                        }}
                        className="flex items-center gap-1 xl:gap-1.5 px-1.5 xl:px-2 py-1 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-surface)] text-left transition-colors overflow-hidden"
                      >
                        {seg.icon && (
                          <span className="hidden min-[1750px]:inline-flex w-6 h-6 rounded bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] items-center justify-center shrink-0">
                            {seg.icon}
                          </span>
                        )}
                        <div className="leading-tight w-[68px] lg:w-[80px] xl:w-[116px] overflow-hidden">
                          <div className="text-[8.5px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)] truncate">
                            {seg.label}
                          </div>
                          <div className="text-[11px] font-bold truncate text-[var(--uie-text-primary)]">
                            {seg.valueLabel}
                          </div>
                        </div>
                        <ChevronDown className="w-3 h-3 text-[var(--uie-text-muted)] shrink-0" />
                      </EngineButton>

                      {open && (
                        <div id={`context-options-${seg.id}`} className="absolute left-0 top-11 z-50 w-64 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] p-2 space-y-1.5">
                          <EngineInput
                            size="sm"
                            type="search"
                            value={segSearch}
                            clearable
                            onClear={() => setSegSearch('')}
                            leadingIcon={<Search className="w-3.5 h-3.5" />}
                            onChange={(e) => setSegSearch(e.target.value)}
                            placeholder={`Search ${seg.label.toLowerCase()}…`}
                            className="text-xs"
                          />
                          <div className="max-h-48 overflow-y-auto space-y-1">
                            {filteredOpts.map((opt) => (
                              <EngineButton
                                key={opt.id}
                                onClick={() => {
                                  seg.onSelect(opt.id);
                                  setOpenSegmentId(null);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded text-left text-xs ${
                                  opt.id === seg.selectedId
                                    ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                                    : 'hover:bg-[var(--uie-bg-hover)]'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="truncate">{opt.label}</div>
                                  {opt.description && (
                                    <div className="text-[10px] text-[var(--uie-text-muted)] truncate">
                                      {opt.description}
                                    </div>
                                  )}
                                </div>
                                {opt.id === seg.selectedId && <Check className="w-3.5 h-3.5 shrink-0" />}
                              </EngineButton>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>
          )}

          {onOpenSearch && (
            <EngineButton
              aria-label={searchPlaceholder}
              title={searchPlaceholder}
              onClick={onOpenSearch}
              className="flex items-center justify-center lg:justify-between gap-1.5 w-8 lg:w-36 2xl:w-48 shrink-0 h-8 px-0 lg:px-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] hover:border-[var(--uie-border-strong)] text-xs text-[var(--uie-text-muted)] transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline truncate">{searchPlaceholder}</span>
              </span>
              <kbd className="hidden xl:inline-flex px-1.5 py-0.5 text-[10px] font-mono rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] shrink-0">
                Ctrl+K
              </kbd>
            </EngineButton>
          )}

          {showTopNavPills && (
            <nav aria-label="Top navigation" className="hidden lg:flex items-center gap-1 ml-1 min-w-0 overflow-x-auto">
              {navItems.map((item) => {
                const active = item.id === activeNavId || hasActiveDescendant(item, activeNavId);
                return (
                  <EngineButton
                    key={item.id}
                    onClick={() => onSelectNav(item.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-[var(--uie-radius-sm)] transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                        : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                    }`}
                  >
                    {item.label}
                  </EngineButton>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center justify-end gap-1 sm:gap-1.5 shrink-0 min-w-0 ml-auto">
          {statusPill && (
            <div className="hidden min-[1750px]:flex shrink-0">
              <Badge tone={statusPill.tone ?? 'success'} variant="dot" className="whitespace-nowrap">
                {statusPill.label}
              </Badge>
            </div>
          )}
          <div className={userProfile ? 'hidden sm:flex items-center gap-1.5' : 'flex items-center gap-1.5'}>{headerActions}</div>
          {userProfile && (
            <div className="relative pl-1.5 lg:pl-2 border-l border-[var(--uie-border-subtle)]">
              <EngineButton
                aria-label="Profile menu"
                aria-expanded={profileMenuOpen}
                aria-controls="app-shell-profile-menu"
                onClick={() => {
                  setMobileSidebarOpen(false);
                  setProfileMenuOpen((o) => !o);
                }}
                title={`${userProfile.name}${userProfile.role ? ` — ${userProfile.role}` : ''}`}
                className="flex items-center gap-1.5 lg:gap-2 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] px-1 lg:px-1.5 py-1 text-left min-w-0"
              >
                <Avatar name={userProfile.name} src={userProfile.avatarSrc} sizePx={28} />
                <div className="hidden lg:flex flex-col leading-tight min-w-0 max-w-[104px] xl:max-w-[132px] 2xl:max-w-[168px]">
                  <span className="text-xs font-semibold text-[var(--uie-text-primary)] truncate">{userProfile.name}</span>
                  {userProfile.role && (
                    <span className="hidden xl:inline text-[10px] font-mono text-[var(--uie-text-muted)] truncate">{userProfile.role}</span>
                  )}
                </div>
                {userMenuContent && <ChevronDown className="w-3.5 h-3.5 text-[var(--uie-text-muted)] hidden md:inline" />}
              </EngineButton>

              {profileMenuOpen && (
                <div id="app-shell-profile-menu" className="absolute right-0 top-11 z-50 w-72 max-w-[calc(100vw-24px)] max-h-[calc(100dvh-72px)] overflow-y-auto rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] p-3">
                  <div className="sm:hidden space-y-3 mb-3 pb-3 border-b border-[var(--uie-border-subtle)]">
                    <div className="text-sm font-semibold">{userProfile.name}</div>
                    <div className="flex flex-wrap items-center gap-2" aria-label="Quick actions">{headerActions}</div>
                  </div>
                  {userMenuContent}
                </div>
              )}
            </div>
          )}
        </div>
        </>}
      </header>

      {(contextSegments?.length || workspaceSwitcher) && (
        <nav
          aria-label="Workspace context"
          className={`uie-no-print xl:hidden px-3 ${mobileContextOpen ? 'py-2' : 'py-1'} border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] ${
            lockViewportShell ? 'sticky top-14 z-20 sm:static' : ''
          }`}
          style={contextBarStyle}
        >
          {renderContextBar ? renderContextBar(renderContext) : <>
          <EngineButton
            type="button"
            aria-label={`Workspace context: ${mobileContextSummary}`}
            aria-expanded={mobileContextOpen}
            aria-controls="app-shell-mobile-context-controls"
            onClick={() => setMobileContextOpen((open) => !open)}
            className="flex min-h-9 w-full min-w-0 items-center gap-2 rounded-[var(--uie-radius-sm)] px-1 text-left"
          >
            <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[var(--uie-text-muted)]">
              {workspaceSwitcher && !contextSegments?.length ? 'Workspace' : 'Context'}
            </span>
            <span className="min-w-0 flex-1 truncate text-xs font-medium text-[var(--uie-text-primary)]">
              {mobileContextSummary}
            </span>
            <ChevronDown className={`h-3.5 w-3.5 shrink-0 text-[var(--uie-text-muted)] transition-transform ${mobileContextOpen ? 'rotate-180' : ''}`} />
          </EngineButton>
          {mobileContextOpen && (
            <div id="app-shell-mobile-context-controls" className="mt-2 space-y-2">
              {workspaceSwitcher && (
                <div className="rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] px-2.5 py-2">
                  <div className="text-[11px] font-semibold text-[var(--uie-text-primary)]">{workspaceSwitcher.label}</div>
                  {workspaceSwitcher.sublabel && (
                    <div className="mt-0.5 text-[10px] text-[var(--uie-text-muted)]">{workspaceSwitcher.sublabel}</div>
                  )}
                </div>
              )}
              {contextSegments && contextSegments.length > 0 && (
                <div className="grid grid-cols-2 gap-2">
                  {contextSegments.map((seg) => (
                    <div key={seg.id} className="min-w-0">
                      <div className="mb-1 truncate text-[11px] font-medium text-[var(--uie-text-muted)]">{seg.label}</div>
                      <StyledSelect
                        ariaLabel={`${seg.label} selection`}
                        value={seg.selectedId}
                        options={seg.options.map((option) => ({
                          value: option.id,
                          label: option.label,
                          description: option.description,
                        }))}
                        onChange={seg.onSelect}
                        searchable={seg.options.length > 6}
                        leadingIcon={seg.icon}
                        className="w-full min-w-0"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          </>}
        </nav>
      )}

      <div className="flex-1 flex min-h-0 relative">
        {showSidebar && mobileSidebarOpen && (
          <EngineButton
            aria-label="Close navigation backdrop"
            tabIndex={-1}
            className="sm:hidden fixed inset-0 top-14 z-30 bg-black/40"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}
        {showSidebar && (
          <aside
            id="app-shell-sidebar"
            ref={sidebarRef}
            aria-label="Workspace sidebar"
            role={mobileSidebarOpen ? 'dialog' : undefined}
            aria-modal={mobileSidebarOpen ? true : undefined}
            style={{
              width: sidebarCollapsed ? 68 : sidebarWidth,
              background: sidebarAppearance?.backgroundGradient,
              color: sidebarAppearance?.textColor,
              ...sidebarStyle,
            }}
            className={`uie-no-print ${mobileSidebarOpen ? 'fixed top-14 bottom-0 left-0 z-40 flex max-w-[85vw]' : 'hidden'} sm:relative sm:top-auto sm:bottom-auto sm:left-auto sm:z-auto sm:flex overflow-hidden ${
              lockViewportShell
                ? 'sm:h-full'
                : 'sm:sticky sm:top-0 sm:h-dvh sm:self-start'
          } shrink-0 border-r transition-[width] duration-150 ${
              customTheme
                ? 'border-white/10 shadow-[4px_0_24px_-12px_rgba(0,0,0,0.35)]'
                : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]'
          } flex-col justify-between ${
              sidebarCollapsed ? 'p-2' : 'p-3'
            }`}
          >
            {renderSidebar ? renderSidebar(renderContext) : <>
            {customTheme && sidebarAppearance?.navigationStyle !== 'flat' && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(255,255,255,0.12),transparent_55%),radial-gradient(circle_at_bottom_right,rgba(0,0,0,0.22),transparent_60%)]"
              />
            )}
            {/* Optional Drag-to-Resize Handle */}
            {resizableSidebar && !sidebarCollapsed && (
              <EngineButton
                type="button"
                role="separator"
                aria-label="Resize navigation sidebar"
                aria-orientation="vertical"
                aria-valuemin={228}
                aria-valuemax={360}
                aria-valuenow={sidebarWidth}
                aria-valuetext={`${sidebarWidth} pixels`}
                onPointerDown={startResize}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                    event.preventDefault();
                    setSidebarWidth((width) => Math.max(228, Math.min(360, width + (event.key === 'ArrowRight' ? 12 : -12))));
                  } else if (event.key === 'Home') {
                    event.preventDefault();
                    setSidebarWidth(228);
                  } else if (event.key === 'End') {
                    event.preventDefault();
                    setSidebarWidth(360);
                  }
                }}
                onDoubleClick={() => setSidebarWidth(260)}
                title="Drag or use arrow keys to resize; double-click to reset"
                className="absolute top-0 -right-1.5 bottom-0 z-20 w-3 touch-none cursor-col-resize border-0 bg-transparent p-0 hover:bg-[var(--uie-accent-primary)]/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"
              />
            )}

            <div className={`relative z-10 flex-1 min-h-0 space-y-3 pr-0.5 ${sidebarAppearance?.fixedControls ? 'flex flex-col overflow-hidden [&>*]:shrink-0' : 'overflow-y-auto overscroll-contain uie-scroll-thin'} ${sidebarAppearance?.hideScrollbar ? 'uie-sidebar-scroll-hidden' : ''}`}>

              {!sidebarCollapsed && workspaceSwitcher && (
                <div
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--uie-radius-md)] border ${
                    customTheme
                      ? 'border-white/18 bg-white/10 text-white backdrop-blur-xs'
                      : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
                  }`}
                >
                  <div className="w-6 h-6 rounded bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] flex items-center justify-center shrink-0">
                    <Server className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{workspaceSwitcher.label}</div>
                    {workspaceSwitcher.sublabel && (
                      <div className="text-[10px] font-mono uppercase tracking-wider opacity-75 truncate">
                        {workspaceSwitcher.sublabel}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {!sidebarCollapsed && sidebarSearchable && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-1 text-[10px] font-bold uppercase tracking-[0.14em] opacity-75">
                    <span>MENU</span>
                    <div className="inline-flex items-center gap-1">
                      <kbd
                        className={`hidden md:inline-flex px-1 py-0.2 rounded text-[9px] font-mono ${
                          customTheme
                            ? 'bg-white/12 text-white/80'
                            : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)]'
                        }`}
                      >
                        ⌘/
                      </kbd>
                      <Tooltip content={allExpanded ? t('shell.collapseAll') : t('shell.expandAll')} side="right">
                        <EngineButton
                          aria-label={allExpanded ? t('shell.collapseAll') : t('shell.expandAll')}
                          onClick={toggleAllBranches}
                          className={`p-1 rounded-[var(--uie-radius-sm)] transition-colors ${
                            customTheme ? 'hover:bg-white/15 text-white' : 'hover:bg-[var(--uie-bg-hover)]'
                          }`}
                        >
                          {allExpanded ? (
                            <ChevronsDownUp className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronsUpDown className="w-3.5 h-3.5" />
                          )}
                        </EngineButton>
                      </Tooltip>
                    </div>
                  </div>
                  <EngineInput
                    ref={sidebarSearchRef}
                    size="sm"
                    type="text"
                    value={sidebarQuery}
                    clearable
                    onClear={() => setSidebarQuery('')}
                    leadingIcon={<Search className="w-3.5 h-3.5" />}
                    onChange={(e) => setSidebarQuery(e.target.value)}
                    placeholder={t('shell.searchMenu')}
                    wrapperClassName={
                      customTheme
                        ? '!bg-white/12 !border-white/20 focus-within:!bg-white/18 focus-within:!border-white/45 backdrop-blur-xs [&_input]:!text-white [&_input]:placeholder:!text-white/65 [&_.uie-input-affix]:!text-white/75 [&_.uie-input-clear]:!text-white'
                        : ''
                    }
                    className="text-xs"
                  />
                </div>
              )}

              {!sidebarCollapsed && !sidebarSearchable && (
                <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] opacity-70">
                  Workspace Modules
                </div>
              )}

              <nav aria-label="Sidebar navigation" tabIndex={0} className={`space-y-1 min-w-0 ${sidebarAppearance?.fixedControls ? 'flex-1 min-h-0 !shrink overflow-y-auto overflow-x-hidden overscroll-contain' : ''} ${sidebarAppearance?.hideScrollbar ? 'uie-sidebar-scroll-hidden' : 'uie-scroll-thin'}`}>
                {sidebarCollapsed
                  ? navItems.map((item) => {
                      const active = item.id === activeNavId;
                      const ancestorActive = hasActiveDescendant(item, activeNavId);
                      const hasKids = Boolean(item.children?.length);
                      return (
                        <Tooltip
                          key={item.id}
                          side="right"
                          delayMs={40}
                          content={item.label}
                          badge={item.badge}
                          description={hasKids ? `${item.children!.length} modules` : undefined}
                          className="w-full"
                        >
                          <EngineButton
                            aria-label={item.label}
                            onMouseEnter={() => {
                              if (flyoutTimerRef.current) clearTimeout(flyoutTimerRef.current);
                              setFlyoutItemId(hasKids ? item.id : null);
                            }}
                            onMouseLeave={() => {
                              if (flyoutTimerRef.current) clearTimeout(flyoutTimerRef.current);
                              flyoutTimerRef.current = setTimeout(() => setFlyoutItemId(null), 160);
                            }}
                            onClick={() => {
                              if (hasKids) {
                                setFlyoutItemId((cur) => (cur === item.id ? null : item.id));
                              } else {
                                setFlyoutItemId(null);
                                onSelectNav(item.id);
                              }
                            }}
                            className={`w-full h-10 rounded-[var(--uie-radius-md)] flex items-center justify-center relative transition-colors duration-150 ${
                              active
                                ? customTheme
                                  ? 'bg-white text-[var(--uie-accent-primary)] shadow-md'
                                  : 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] shadow-xs'
                                : ancestorActive
                                  ? customTheme
                                    ? 'bg-white/20 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]'
                                    : 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                                  : customTheme
                                    ? 'text-white/80 hover:bg-white/14 hover:text-white'
                                    : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                            }`}
                          >
                            {item.icon ?? <Menu className="w-4 h-4" />}
                            {item.badge && (
                              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[var(--uie-success)]" />
                            )}
                          </EngineButton>
                        </Tooltip>
                      );
                    })
                  : visibleTree.length === 0 && deferredSidebarQuery.trim() ? (
                    <div
                      className={`px-3 py-4 rounded-[var(--uie-radius-md)] text-center text-[11px] space-y-1.5 ${
                        customTheme ? 'bg-white/8 text-white/75' : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)]'
                      }`}
                    >
                      <div>No menu items match &ldquo;{deferredSidebarQuery.trim()}&rdquo;</div>
                      <EngineButton
                        onClick={() => setSidebarQuery('')}
                        className={`text-[10.5px] font-semibold underline underline-offset-2 ${
                          customTheme ? 'text-white' : 'text-[var(--uie-accent-primary)]'
                        }`}
                      >
                        Clear search
                      </EngineButton>
                    </div>
                  ) : (
                    visibleTree.map((item) => renderTreeNode(item, 1))
                  )}
              </nav>
            </div>

            {!sidebarCollapsed && (quotaWidget || telemetryStatus || sidebarFooterExtras) && (
              <div
                className={`relative z-10 p-2.5 mt-3 rounded-[var(--uie-radius-md)] border space-y-2.5 shrink-0 ${
                  customTheme
                    ? 'border-white/15 bg-black/15 backdrop-blur-xs'
                    : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/70'
                }`}
              >
                {quotaWidget && (
                  <div className="p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)] space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="uppercase tracking-wider text-[var(--uie-text-muted)]">{quotaWidget.label}</span>
                      <span className="font-semibold text-[var(--uie-success)]">{quotaWidget.percent}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--uie-bg-surface)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--uie-success)] rounded-full"
                        style={{ width: `${Math.min(100, Math.max(0, quotaWidget.percent))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-[var(--uie-text-muted)]">
                      <span>{quotaWidget.usedText}</span>
                      <span>{quotaWidget.capText}</span>
                    </div>
                  </div>
                )}
                {telemetryStatus && (
                  <div className="flex items-center justify-between text-[10px] font-mono px-1 opacity-85">
                    <span className="inline-flex items-center gap-1.5 uppercase tracking-wider">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          telemetryStatus.active !== false ? 'bg-emerald-400 animate-pulse' : 'opacity-40'
                        }`}
                      />
                      {telemetryStatus.label}
                    </span>
                    {telemetryStatus.version && <span>{telemetryStatus.version}</span>}
                  </div>
                )}
                {sidebarFooterExtras}
              </div>
            )}

            {/* Floating 3-Level Flyout Menu for Collapsed 68px Icon Rail */}
            {sidebarCollapsed && flyoutItem && (
              <div
                role="menu"
                onMouseEnter={() => {
                  if (flyoutTimerRef.current) clearTimeout(flyoutTimerRef.current);
                }}
                onMouseLeave={() => {
                  flyoutTimerRef.current = setTimeout(() => setFlyoutItemId(null), 160);
                }}
                style={{
                  background: sidebarAppearance?.backgroundGradient ?? 'var(--uie-bg-elevated)',
                  color: sidebarAppearance?.textColor ?? 'var(--uie-text-primary)',
                }}
                className="fixed left-[74px] top-20 z-50 w-64 max-h-[70vh] overflow-y-auto rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)] p-2.5 space-y-1.5"
              >
                <div className="text-[11px] font-bold uppercase tracking-wider px-2 pb-1.5 border-b border-white/15">
                  {flyoutItem.label}
                </div>
                {flyoutItem.children?.map((child) => renderTreeNode(child, 2))}
              </div>
            )}
            </>}
          </aside>
        )}

        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {renderNavigation ? renderNavigation(renderContext) : <>
          {topNavLevels && mobileNavigation.root && (
            <nav aria-label="Mobile page navigation" className="uie-no-print sm:hidden grid grid-cols-2 gap-2 p-3 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] shrink-0">
              <div className={mobileNavigation.pages.length ? 'min-w-0' : 'min-w-0 col-span-full'}>
                <div className="text-xs font-medium text-[var(--uie-text-muted)] mb-1">Section</div>
                <StyledSelect
                  ariaLabel="Navigation section"
                  value={mobileNavigation.root.id}
                  options={navItems.map((item) => ({ value: item.id, label: item.label }))}
                  onChange={(id) => {
                    const item = navItems.find((node) => node.id === id);
                    if (item) onSelectNav(findFirstLeafNavItem(item).id);
                  }}
                  className="w-full min-h-11"
                />
              </div>
              {mobileNavigation.pages.length > 0 && (
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[var(--uie-text-muted)] mb-1">Page</div>
                  <StyledSelect
                    ariaLabel="Navigation page"
                    value={activeNavId}
                    options={mobileNavigation.pages}
                    onChange={onSelectNav}
                    searchable={mobileNavigation.pages.length > 6}
                    className="w-full min-h-11"
                  />
                </div>
              )}
            </nav>
          )}
          {topNavLevels && topNavLevels.primaryItems.length > 0 && (
            <div className="uie-no-print hidden sm:block shrink-0 bg-[var(--uie-bg-surface)]">
              {topNavLevels.mainParent && (
                <nav aria-label="Top level navigation" className="flex items-center gap-1 px-4 border-b border-[var(--uie-border-subtle)] overflow-x-auto uie-scroll-thin">
                  {navItems.map((item) => (
                    <EngineButton
                      key={item.id}
                      aria-current={item.id === topNavLevels.mainParent?.id ? 'true' : undefined}
                      onClick={() => onSelectNav(findFirstLeafNavItem(item).id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 h-10 text-xs whitespace-nowrap shrink-0 border-b-2 ${item.id === topNavLevels.mainParent?.id ? 'border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)] font-semibold' : 'border-transparent text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'}`}
                    >
                      {item.icon}{item.label}
                    </EngineButton>
                  ))}
                </nav>
              )}
              {/* Row 1: Main Parent anchor + its direct child group */}
              <nav
                aria-label="Top module navigation"
                className="flex items-center gap-1 px-4 border-b border-[var(--uie-border-subtle)] overflow-x-auto uie-scroll-thin"
              >
                {topNavLevels.mainParent && (
                  <>
                    <EngineButton
                      onClick={() => onSelectNav(findFirstLeafNavItem(topNavLevels.mainParent!).id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 my-1.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] text-xs font-bold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
                    >
                      {topNavLevels.mainParent.icon && (
                        <span className="shrink-0">{topNavLevels.mainParent.icon}</span>
                      )}
                      <span>{topNavLevels.mainParent.label}</span>
                    </EngineButton>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--uie-text-muted)] shrink-0 mx-0.5" />
                  </>
                )}

                {topNavLevels.primaryItems.map((item) => {
                  const active = item.id === topNavLevels.activePrimaryId;
                  return (
                    <EngineButton
                      key={item.id}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => onSelectNav(findFirstLeafNavItem(item).id)}
                      className={`relative inline-flex items-center gap-1.5 px-2.5 h-10 text-xs whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'text-[var(--uie-accent-primary)] font-semibold'
                          : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)] font-medium'
                      }`}
                    >
                      {item.icon && <span className="shrink-0 opacity-80">{item.icon}</span>}
                      <span>{item.label}</span>
                      {item.badge && (
                        <span className="text-[10px] font-mono px-1.5 rounded-full bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] border border-[var(--uie-border-subtle)]">
                          {item.badge}
                        </span>
                      )}
                      {active && (
                        <span
                          aria-hidden="true"
                          className="absolute left-1.5 right-1.5 bottom-0 h-[2px] bg-[var(--uie-accent-primary)] rounded-t-full"
                        />
                      )}
                    </EngineButton>
                  );
                })}
              </nav>

              {/* Row 2: Active Primary child's nested child list */}
              {topNavLevels.secondaryItems.length > 0 && (
                <nav
                  aria-label="Top secondary navigation"
                  className="flex items-center gap-1 px-4 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/45 overflow-x-auto uie-scroll-thin"
                >
                  {topNavLevels.secondaryItems.map((sec) => {
                    const active = sec.id === topNavLevels.activeSecondaryId;
                    return (
                      <EngineButton
                        key={sec.id}
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onSelectNav(findFirstLeafNavItem(sec).id)}
                        className={`relative inline-flex items-center gap-1.5 px-2.5 h-9 text-[12px] whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'text-[var(--uie-accent-primary)] font-semibold'
                            : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)] font-medium'
                        }`}
                      >
                        <span>{sec.label}</span>
                        {sec.badge && (
                          <span className="text-[10px] font-mono px-1.5 rounded-full bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] border border-[var(--uie-border-subtle)]">
                            {sec.badge}
                          </span>
                        )}
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute left-1.5 right-1.5 bottom-0 h-[2px] bg-[var(--uie-accent-primary)] rounded-t-full"
                          />
                        )}
                      </EngineButton>
                    );
                  })}
                </nav>
              )}

              {/* Row 3: Level 4 contextual child tabs */}
              {topNavLevels.contextualTabs.length > 0 && (
                <div
                  role="tablist"
                  aria-label="Top contextual tabs"
                  className="flex items-center gap-1.5 px-4 py-1.5 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/70 overflow-x-auto uie-scroll-thin"
                >
                  {topNavLevels.contextualTabs.map((tab) => {
                    const active = tab.id === topNavLevels.activeTabId;
                    return (
                      <EngineButton
                        key={tab.id}
                        role="tab"
                        aria-selected={active}
                        onClick={() => onSelectNav(findFirstLeafNavItem(tab).id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--uie-radius-sm)] text-[11.5px] whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] font-semibold border border-[var(--uie-border-subtle)] shadow-[var(--uie-shadow-sm)]'
                            : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)] font-medium border border-transparent'
                        }`}
                      >
                        <span>{tab.label}</span>
                        {tab.badge && (
                          <span className="text-[10px] font-mono px-1.5 rounded-full bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] border border-[var(--uie-border-subtle)]">
                            {tab.badge}
                          </span>
                        )}
                      </EngineButton>
                    );
                  })}
                </div>
              )}
            </div>
          )}
          </>}

          <main
            className={`flex-1 min-w-0 p-4 md:p-6 ${
              lockViewportShell ? 'sm:overflow-y-auto uie-scroll-thin overscroll-y-contain print:overflow-visible' : ''
            }`}
            style={mainStyle}
          >
            <div className={`mx-auto ${maxWidthClass}`}>{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
};

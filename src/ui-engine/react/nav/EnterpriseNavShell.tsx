import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  ChevronDown,
  ChevronRight,
  Globe,
  Menu,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Pin,
  Search,
  X,
} from 'lucide-react';
import {
  getLocalizedNavLabel,
  partitionByPriority,
} from '../../core/engines/nav-engine/nav-registry';
import type { NavBadgeSpec, PrimaryNavModule } from '../../core/engines/nav-engine/types';
import { ThemeModeToggle } from '../theme/ThemeModeToggle';
import { Avatar } from '../primitives/BadgeAvatar';
import { EngineButton, IconButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { Tooltip } from '../primitives/PopoverTooltip';
import type { ContextSegment } from '../shell/AppShell';
import { useEnterpriseNav } from './EnterpriseNavProvider';

export interface EnterpriseNavShellProps {
  brandTitle: string;
  brandSubtitle?: string;
  brandLogo?: React.ReactNode;
  contextSegments?: ContextSegment[];
  onOpenSearch?: () => void;
  searchPlaceholder?: string;
  notificationCount?: number;
  onOpenNotifications?: () => void;
  userProfile?: { name: string; role?: string; avatarSrc?: string };
  userMenuContent?: React.ReactNode;
  headerExtras?: React.ReactNode;
  sidebarFooter?: React.ReactNode;
  showBreadcrumbs?: boolean;
  maxPrimaryVisibleDesktop?: number;
  maxPrimaryVisibleTablet?: number;
  children: React.ReactNode;
}

const BADGE_CLASSES: Record<NonNullable<NavBadgeSpec['tone']>, string> = {
  neutral: 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] border-[var(--uie-border-subtle)]',
  primary: 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] border-[var(--uie-border-subtle)]',
  success: 'bg-[var(--uie-success-soft)] text-[var(--uie-success)] border-[var(--uie-border-subtle)]',
  warning: 'bg-[var(--uie-warning-soft)] text-[var(--uie-warning)] border-[var(--uie-border-subtle)]',
  danger: 'bg-[var(--uie-danger-soft)] text-[var(--uie-danger)] border-[var(--uie-border-subtle)]',
  info: 'bg-[var(--uie-info-soft)] text-[var(--uie-info)] border-[var(--uie-border-subtle)]',
};

function handleHorizontalArrowNav(
  e: React.KeyboardEvent<HTMLElement>,
  container: HTMLElement | null,
  dir: 'ltr' | 'rtl'
) {
  if (!container) return;
  const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('[data-nav-focusable="true"]:not([disabled])'));
  if (buttons.length === 0) return;
  const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
  const forwardKey = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const backwardKey = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';

  if (e.key === forwardKey) {
    e.preventDefault();
    buttons[(idx + 1 + buttons.length) % buttons.length]?.focus();
  } else if (e.key === backwardKey) {
    e.preventDefault();
    buttons[(idx - 1 + buttons.length) % buttons.length]?.focus();
  } else if (e.key === 'Home') {
    e.preventDefault();
    buttons[0]?.focus();
  } else if (e.key === 'End') {
    e.preventDefault();
    buttons[buttons.length - 1]?.focus();
  }
}

export const EnterpriseNavShell: React.FC<EnterpriseNavShellProps> = ({
  brandTitle,
  brandSubtitle,
  brandLogo,
  contextSegments,
  onOpenSearch,
  searchPlaceholder = 'Search modules, people, workflows…',
  notificationCount,
  onOpenNotifications,
  userProfile,
  userMenuContent,
  headerExtras,
  sidebarFooter,
  showBreadcrumbs = true,
  maxPrimaryVisibleDesktop = 11,
  maxPrimaryVisibleTablet = 6,
  children,
}) => {
  const {
    resolved,
    sidebarMode,
    cycleSidebarMode,
    direction,
    setDirection,
    selectDomain,
    selectPrimary,
    selectSecondary,
    selectTab,
    navigateTo,
    mobileDrawerOpen,
    setMobileDrawerOpen,
  } = useEnterpriseNav();

  const [openSegmentId, setOpenSegmentId] = useState<string | null>(null);
  const [segSearch, setSegSearch] = useState('');
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [openDropdownPrimaryId, setOpenDropdownPrimaryId] = useState<string | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [primarySlotCap, setPrimarySlotCap] = useState(maxPrimaryVisibleDesktop);

  const primaryBarRef = useRef<HTMLDivElement>(null);
  const secondaryBarRef = useRef<HTMLDivElement>(null);
  const tabsBarRef = useRef<HTMLDivElement>(null);
  const sidebarListRef = useRef<HTMLElement>(null);
  const rootWrapRef = useRef<HTMLDivElement>(null);

  // Measure primary bar width to apply priority-based overflow dynamically
  useEffect(() => {
    const updateCapacity = () => {
      if (typeof window === 'undefined') return;
      const w = primaryBarRef.current?.clientWidth || window.innerWidth;
      if (w < 640) setPrimarySlotCap(Math.min(4, maxPrimaryVisibleTablet));
      else if (w < 960) setPrimarySlotCap(maxPrimaryVisibleTablet);
      else if (w < 1180) setPrimarySlotCap(Math.min(8, maxPrimaryVisibleDesktop));
      else setPrimarySlotCap(maxPrimaryVisibleDesktop);
    };
    updateCapacity();
    if (typeof ResizeObserver !== 'undefined' && primaryBarRef.current) {
      const ro = new ResizeObserver(updateCapacity);
      ro.observe(primaryBarRef.current);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', updateCapacity);
    return () => window.removeEventListener('resize', updateCapacity);
  }, [maxPrimaryVisibleDesktop, maxPrimaryVisibleTablet]);

  // Close open header/nav dropdowns on outside click or Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenSegmentId(null);
        setProfileMenuOpen(false);
        setOpenDropdownPrimaryId(null);
        setMoreMenuOpen(false);
        setMobileDrawerOpen(false);
      }
    };
    const onDown = (e: MouseEvent) => {
      if (!rootWrapRef.current?.contains(e.target as Node)) return;
      const target = e.target as HTMLElement;
      if (!target.closest('[data-nav-popover-anchor="true"]')) {
        setOpenSegmentId(null);
        setProfileMenuOpen(false);
        setOpenDropdownPrimaryId(null);
        setMoreMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [setMobileDrawerOpen]);

  const { visible: visiblePrimary, overflow: overflowPrimary } = useMemo(
    () =>
      partitionByPriority<PrimaryNavModule>(
        resolved.primaryModules,
        primarySlotCap,
        resolved.selection.primaryId
      ),
    [resolved.primaryModules, primarySlotCap, resolved.selection.primaryId]
  );

  const isRtl = direction === 'rtl';
  const sidebarWidthClass =
    sidebarMode === 'pinned'
      ? 'lg:w-[204px]'
      : sidebarMode === 'compact'
        ? 'lg:w-[78px]'
        : 'lg:w-[56px]';

  return (
    <div
      ref={rootWrapRef}
      dir={direction}
      className="min-h-screen sm:h-dvh sm:overflow-hidden print:h-auto print:overflow-visible flex flex-col bg-[var(--uie-bg-canvas)] text-[var(--uie-text-primary)]"
    >
      {/* GLOBAL HEADER */}
      <header className="uie-no-print h-12 shrink-0 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-3 flex items-center justify-between gap-3 sticky top-0 sm:relative z-30">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <IconButton
            ariaLabel="Open mobile navigation menu"
            size="sm"
            variant="ghost"
            intent="neutral"
            className="sm:hidden"
            icon={<Menu className="w-4 h-4" />}
            onClick={() => setMobileDrawerOpen((o) => !o)}
          />

          <IconButton
            ariaLabel={
              sidebarMode === 'pinned'
                ? 'Switch sidebar to compact rail'
                : sidebarMode === 'compact'
                  ? 'Collapse sidebar to icons'
                  : 'Pin expanded sidebar'
            }
            size="sm"
            variant="ghost"
            intent="neutral"
            className="hidden lg:inline-flex"
            icon={
              sidebarMode === 'collapsed' ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )
            }
            onClick={cycleSidebarMode}
          />

          <div className="flex items-center gap-2 shrink-0 min-w-0">
            {brandLogo}
            <div className="leading-tight min-w-0">
              <div className="text-[13px] font-bold tracking-tight text-[var(--uie-text-primary)] truncate">
                {brandTitle}
              </div>
              {brandSubtitle && (
                <div className="text-[9px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)] truncate">
                  {brandSubtitle}
                </div>
              )}
            </div>
          </div>

          {contextSegments && contextSegments.length > 0 && (
            <div className="hidden xl:flex items-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-0.5 gap-0.5 ml-1">
              {contextSegments.map((seg, si) => {
                const open = openSegmentId === seg.id;
                const filteredOpts = seg.options.filter(
                  (o) =>
                    !segSearch.trim() ||
                    `${o.label} ${o.description ?? ''}`.toLowerCase().includes(segSearch.trim().toLowerCase())
                );
                return (
                  <React.Fragment key={seg.id}>
                    {si > 0 && <div className="h-4 w-px bg-[var(--uie-border-subtle)]" />}
                    <div className="relative" data-nav-popover-anchor="true">
                      <EngineButton
                        onClick={() => {
                          setSegSearch('');
                          setOpenSegmentId((cur) => (cur === seg.id ? null : seg.id));
                        }}
                        className="flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] hover:bg-[var(--uie-bg-surface)] text-left transition-colors"
                      >
                        {seg.icon && (
                          <span className="w-5 h-5 rounded bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] inline-flex items-center justify-center shrink-0">
                            {seg.icon}
                          </span>
                        )}
                        <div className="leading-none max-w-[125px]">
                          <div className="text-[8.5px] font-semibold uppercase tracking-wider text-[var(--uie-text-muted)]">
                            {seg.label}
                          </div>
                          <div className="text-[11px] font-semibold truncate text-[var(--uie-text-primary)] mt-0.5">
                            {seg.valueLabel}
                          </div>
                        </div>
                        <ChevronDown className="w-3 h-3 text-[var(--uie-text-muted)]" />
                      </EngineButton>

                      {open && (
                        <div className="uie-dropdown-panel absolute left-0 top-9 z-50 w-64 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] p-2 space-y-1.5">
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
              onClick={onOpenSearch}
              className="hidden md:flex items-center justify-between gap-2 w-full max-w-[230px] h-7 px-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] hover:border-[var(--uie-border-strong)] text-[11px] text-[var(--uie-text-muted)] transition-colors"
            >
              <span className="inline-flex items-center gap-1.5 truncate">
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{searchPlaceholder}</span>
              </span>
              <kbd className="px-1 py-0.5 text-[9.5px] font-mono rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] shrink-0">
                Ctrl+K
              </kbd>
            </EngineButton>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {headerExtras}

          <EngineButton
            title={isRtl ? 'Switch to LTR (English)' : 'Switch to RTL (Arabic / العربية)'}
            aria-label={`Direction: ${direction.toUpperCase()}`}
            onClick={() => setDirection(isRtl ? 'ltr' : 'rtl')}
            className="inline-flex items-center gap-1 h-7 px-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] hover:bg-[var(--uie-bg-hover)] text-[11px] font-semibold text-[var(--uie-text-secondary)] transition-colors"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{isRtl ? 'RTL · ع' : 'LTR'}</span>
          </EngineButton>

          <ThemeModeToggle compact />

          {typeof notificationCount === 'number' && (
            <Tooltip content="Notifications" side="bottom">
              <EngineButton
                aria-label="Notifications"
                onClick={onOpenNotifications}
                className="relative p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
              >
                <Bell className="w-4 h-4" />
                {notificationCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-blue-600 text-white font-mono text-[9px] font-bold flex items-center justify-center">
                    {notificationCount}
                  </span>
                )}
              </EngineButton>
            </Tooltip>
          )}

          {userProfile && (
            <div className="relative pl-1.5 border-l border-[var(--uie-border-subtle)]" data-nav-popover-anchor="true">
              <EngineButton
                onClick={() => setProfileMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] px-1.5 py-0.5 text-left"
              >
                <Avatar name={userProfile.name} src={userProfile.avatarSrc} sizePx={26} />
                <div className="hidden md:flex flex-col leading-tight">
                  <span className="text-[11.5px] font-semibold text-[var(--uie-text-primary)]">{userProfile.name}</span>
                  {userProfile.role && (
                    <span className="text-[9.5px] font-mono text-[var(--uie-text-muted)]">{userProfile.role}</span>
                  )}
                </div>
                {userMenuContent && <ChevronDown className="w-3 h-3 text-[var(--uie-text-muted)] hidden md:inline" />}
              </EngineButton>

              {profileMenuOpen && userMenuContent && (
                <div
                  className={`uie-dropdown-panel absolute ${
                    isRtl ? 'left-0' : 'right-0'
                  } top-10 z-50 w-72 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] p-3`}
                >
                  {userMenuContent}
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* BODY: LEVEL 1 VERTICAL SIDEBAR + CONTENT STACK */}
      <div className="flex-1 flex min-h-0 relative">
        {/* LEVEL 1 — GLOBAL VERTICAL DARK NAVY SIDEBAR (Desktop full/compact/collapsed, Tablet compact) */}
        <aside
          aria-label="Global Sidebar"
          className={`uie-no-print hidden sm:flex sm:h-full shrink-0 flex-col justify-between bg-[#0f1f38] text-slate-200 border-[#1b3154] ${
            isRtl ? 'border-l' : 'border-r'
          } w-[76px] ${sidebarWidthClass} transition-[width] duration-150 select-none`}
        >
          <nav
            ref={sidebarListRef}
            aria-label="Global domain navigation"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
                const btns = Array.from(
                  sidebarListRef.current?.querySelectorAll<HTMLButtonElement>('[data-l1-btn="true"]') ?? []
                );
                if (!btns.length) return;
                const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
                e.preventDefault();
                if (e.key === 'ArrowDown') btns[(idx + 1) % btns.length]?.focus();
                else if (e.key === 'ArrowUp') btns[(idx - 1 + btns.length) % btns.length]?.focus();
                else if (e.key === 'Home') btns[0]?.focus();
                else if (e.key === 'End') btns[btns.length - 1]?.focus();
              }
            }}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain uie-scroll-thin py-2 px-1.5 space-y-1"
          >
            {resolved.domains.map((dom) => {
              const active = dom.id === resolved.selection.domainId;
              const label = getLocalizedNavLabel(dom, direction);
              const isCompactLayout = sidebarMode !== 'pinned';
              return (
                <div key={dom.id} className="relative">
                  <Tooltip
                    side={isRtl ? 'left' : 'right'}
                    delayMs={sidebarMode === 'collapsed' ? 40 : 140}
                    onlyWhenTruncated={sidebarMode !== 'collapsed'}
                    content={label}
                    badge={dom.badge?.label}
                    className="w-full"
                  >
                    <EngineButton
                      data-l1-btn="true"
                      aria-label={label}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => selectDomain(dom.id)}
                      className={`w-full relative rounded-[6px] transition-colors ${
                        sidebarMode === 'pinned'
                          ? 'lg:flex lg:flex-row lg:items-center lg:justify-between lg:px-2.5 lg:py-2 flex flex-col items-center py-2 px-1 gap-1'
                          : sidebarMode === 'compact'
                            ? 'flex flex-col items-center justify-center py-2 px-1 gap-1'
                            : 'flex flex-col lg:h-10 items-center justify-center py-2 lg:py-0 px-1 gap-1'
                      } ${
                        active
                          ? 'bg-[#1b3661] text-white font-semibold'
                          : 'text-slate-300 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      {/* Thin blue active rail indicator */}
                      {active && (
                        <span
                          aria-hidden="true"
                          className={`absolute top-1.5 bottom-1.5 w-[3px] rounded-full bg-blue-400 ${
                            isRtl ? 'right-0.5' : 'left-0.5'
                          }`}
                        />
                      )}

                      <span className="inline-flex items-center gap-2.5 min-w-0">
                        <span className={`shrink-0 ${active ? 'text-blue-300' : 'text-slate-300'}`}>
                          {dom.icon as React.ReactNode}
                        </span>
                        {sidebarMode === 'pinned' && (
                          <span data-truncate-target="true" className="hidden lg:inline text-[12px] truncate">
                            {label}
                          </span>
                        )}
                      </span>

                      {/* Compact stacked label (always visible on Tablet + Compact Desktop) */}
                      {isCompactLayout ? (
                        <span
                          data-truncate-target="true"
                          className={`text-[10px] leading-tight text-center line-clamp-2 max-w-full ${
                            sidebarMode === 'collapsed' ? 'lg:hidden' : ''
                          }`}
                        >
                          {label}
                        </span>
                      ) : (
                        <span className="lg:hidden text-[10px] leading-tight text-center line-clamp-2">
                          {label}
                        </span>
                      )}

                      {dom.badge && (
                        <span
                          className={`text-[9.5px] font-mono px-1.5 py-0.5 rounded-full bg-blue-500/25 text-blue-200 ${
                            sidebarMode !== 'pinned' ? 'hidden lg:hidden' : 'hidden lg:inline-flex'
                          }`}
                        >
                          {dom.badge.label}
                        </span>
                      )}
                    </EngineButton>
                  </Tooltip>
                </div>
              );
            })}
          </nav>

          {/* Compact/Pin Footer Control */}
          <div className="p-1.5 border-t border-[#1b3154] space-y-1.5 shrink-0">
            {sidebarFooter && sidebarMode === 'pinned' && (
              <div className="hidden lg:block px-1">{sidebarFooter}</div>
            )}
            <Tooltip
              side={isRtl ? 'left' : 'right'}
              content="Toggle Sidebar Density"
              description="Cycle between Pinned, Compact, and Collapsed modes"
              className="w-full"
            >
              <EngineButton
                onClick={cycleSidebarMode}
                aria-label="Toggle Sidebar Density"
                className="hidden lg:flex w-full items-center justify-center gap-1.5 py-1.5 rounded-[6px] text-[11px] font-medium text-slate-300 hover:bg-white/8 hover:text-white transition-colors"
              >
                <Pin className="w-3.5 h-3.5 shrink-0" />
                {sidebarMode === 'pinned' && <span>Pinned · Full</span>}
                {sidebarMode === 'compact' && <span className="text-[10px]">Compact</span>}
              </EngineButton>
            </Tooltip>
          </div>
        </aside>

        {/* MOBILE DRAWER OVERLAY FOR LEVEL 1 SIDEBAR */}
        {mobileDrawerOpen && (
          <div className="sm:hidden fixed inset-0 z-50 flex">
            <div
              className="fixed inset-0 bg-black/45"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative z-10 w-64 max-w-[82vw] h-full bg-[#0f1f38] text-slate-100 flex flex-col p-3 shadow-xl">
              <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-[#1b3154]">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  {brandTitle}
                </span>
                <EngineButton
                  aria-label="Close mobile menu"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="p-1 rounded hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </EngineButton>
              </div>
              <div className="flex-1 overflow-y-auto space-y-1">
                {resolved.domains.map((dom) => {
                  const active = dom.id === resolved.selection.domainId;
                  return (
                    <EngineButton
                      key={dom.id}
                      onClick={() => selectDomain(dom.id)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-[6px] text-xs ${
                        active ? 'bg-[#1b3661] text-white font-semibold' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        {dom.icon as React.ReactNode}
                        <span>{getLocalizedNavLabel(dom, direction)}</span>
                      </span>
                      {dom.badge && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-blue-500/25 text-blue-200">
                          {dom.badge.label}
                        </span>
                      )}
                    </EngineButton>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* RIGHT STACK: LEVEL 2 PRIMARY + LEVEL 3 SECONDARY + LEVEL 4 CONTEXTUAL TABS + MAIN */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* LEVEL 2 — PRIMARY HORIZONTAL NAVBAR */}
          {resolved.primaryModules.length > 0 && (
            <nav
              ref={primaryBarRef}
              aria-label="Primary module navigation"
              onKeyDown={(e) => handleHorizontalArrowNav(e, primaryBarRef.current, direction)}
              className="uie-no-print bg-[var(--uie-bg-surface)] border-b border-[var(--uie-border-subtle)] px-3 md:px-4 flex items-center justify-between gap-2 shrink-0"
            >
              <div className="flex items-center gap-0.5 overflow-x-auto sm:overflow-visible uie-scroll-thin">
                {visiblePrimary.map((mod) => {
                  const active = mod.id === resolved.selection.primaryId;
                  const label = getLocalizedNavLabel(mod, direction);
                  const hasDropdown = Boolean(mod.dropdownItems?.length);
                  const dropdownOpen = openDropdownPrimaryId === mod.id;

                  return (
                    <div key={mod.id} className="relative flex items-center shrink-0" data-nav-popover-anchor="true">
                      <EngineButton
                        data-nav-focusable="true"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => {
                          selectPrimary(mod.id);
                          setOpenDropdownPrimaryId(null);
                        }}
                        className={`relative inline-flex items-center gap-1.5 px-2.5 h-10 text-[12.5px] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--uie-accent-primary)]/40 rounded-t-[4px] ${
                          active
                            ? 'text-[var(--uie-accent-primary)] font-semibold'
                            : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]/50 font-medium'
                        }`}
                      >
                        {Boolean(mod.icon) && <span className="shrink-0 opacity-85">{mod.icon as React.ReactNode}</span>}
                        <span>{label}</span>
                        {mod.badge && (
                          <span
                            className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full border ${
                              BADGE_CLASSES[mod.badge.tone ?? 'neutral']
                            }`}
                          >
                            {mod.badge.label}
                          </span>
                        )}
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute left-1.5 right-1.5 bottom-0 h-[2px] bg-[var(--uie-accent-primary)] rounded-t-full"
                          />
                        )}
                      </EngineButton>

                      {hasDropdown && (
                        <EngineButton
                          aria-label={`${label} quick menu`}
                          aria-expanded={dropdownOpen}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenDropdownPrimaryId((cur) => (cur === mod.id ? null : mod.id));
                          }}
                          className={`h-7 px-1 -ml-1 mr-1 rounded hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-muted)] ${
                            active ? 'text-[var(--uie-accent-primary)]' : ''
                          }`}
                        >
                          <ChevronDown className="w-3 h-3" />
                        </EngineButton>
                      )}

                      {hasDropdown && dropdownOpen && (
                        <div
                          className={`uie-dropdown-panel absolute ${
                            isRtl ? 'right-0' : 'left-0'
                          } top-10 z-40 w-60 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] p-1.5 space-y-0.5`}
                        >
                          {mod.dropdownItems!.map((drop) => (
                            <EngineButton
                              key={drop.id}
                              onClick={() => {
                                selectPrimary(mod.id, drop.targetSecondaryId, drop.targetTabId);
                                setOpenDropdownPrimaryId(null);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-[5px] hover:bg-[var(--uie-bg-hover)]"
                            >
                              <div className="flex items-center justify-between gap-2 text-xs font-medium text-[var(--uie-text-primary)]">
                                <span>{isRtl && drop.rtlLabel ? drop.rtlLabel : drop.label}</span>
                                {drop.badge && (
                                  <span
                                    className={`text-[9.5px] font-mono px-1.5 rounded-full border ${
                                      BADGE_CLASSES[drop.badge.tone ?? 'neutral']
                                    }`}
                                  >
                                    {drop.badge.label}
                                  </span>
                                )}
                              </div>
                              {drop.description && (
                                <div className="text-[10.5px] text-[var(--uie-text-muted)] truncate mt-0.5">
                                  {drop.description}
                                </div>
                              )}
                            </EngineButton>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Priority Overflow "More" Dropdown */}
              {overflowPrimary.length > 0 && (
                <div className="relative shrink-0" data-nav-popover-anchor="true">
                  <EngineButton
                    aria-expanded={moreMenuOpen}
                    onClick={() => setMoreMenuOpen((o) => !o)}
                    className="inline-flex items-center gap-1 px-2.5 h-8 rounded-[var(--uie-radius-sm)] text-xs font-medium text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] hover:text-[var(--uie-text-primary)]"
                  >
                    <MoreHorizontal className="w-3.5 h-3.5" />
                    <span>More ({overflowPrimary.length})</span>
                  </EngineButton>

                  {moreMenuOpen && (
                    <div
                      className={`uie-dropdown-panel absolute ${
                        isRtl ? 'left-0' : 'right-0'
                      } top-9 z-40 w-56 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] p-1.5 space-y-0.5`}
                    >
                      {overflowPrimary.map((mod) => (
                        <EngineButton
                          key={mod.id}
                          onClick={() => {
                            selectPrimary(mod.id);
                            setMoreMenuOpen(false);
                          }}
                          className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[5px] text-xs font-medium text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] hover:text-[var(--uie-text-primary)]"
                        >
                          <span className="inline-flex items-center gap-2 truncate">
                            {mod.icon as React.ReactNode}
                            <span className="truncate">{getLocalizedNavLabel(mod, direction)}</span>
                          </span>
                          {mod.badge && (
                            <span
                              className={`text-[10px] font-mono px-1.5 rounded-full border ${
                                BADGE_CLASSES[mod.badge.tone ?? 'neutral']
                              }`}
                            >
                              {mod.badge.label}
                            </span>
                          )}
                        </EngineButton>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </nav>
          )}

          {/* LEVEL 3 — SECONDARY MODULE NAVIGATION */}
          {resolved.secondaryItems.length > 0 && (
            <nav
              ref={secondaryBarRef}
              aria-label="Secondary module navigation"
              onKeyDown={(e) => handleHorizontalArrowNav(e, secondaryBarRef.current, direction)}
              className="uie-no-print bg-[var(--uie-bg-surface)] border-b border-[var(--uie-border-subtle)] px-3 md:px-4 flex items-center gap-1 overflow-x-auto uie-scroll-thin shrink-0"
            >
              {resolved.secondaryItems.map((sec) => {
                const active = sec.id === resolved.selection.secondaryId;
                const label = getLocalizedNavLabel(sec, direction);
                return (
                  <EngineButton
                    key={sec.id}
                    data-nav-focusable="true"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => selectSecondary(sec.id)}
                    className={`relative inline-flex items-center gap-1.5 px-2.5 h-9 text-[12px] whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--uie-accent-primary)]/40 ${
                      active
                        ? 'text-[var(--uie-accent-primary)] font-semibold'
                        : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)] font-medium'
                    }`}
                  >
                    <span>{label}</span>
                    {sec.badge && (
                      <span
                        className={`text-[10px] font-mono px-1.5 rounded-full border ${
                          BADGE_CLASSES[sec.badge.tone ?? 'neutral']
                        }`}
                      >
                        {sec.badge.label}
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

          {/* LEVEL 4 — CONTEXTUAL TABS */}
          {resolved.contextualTabs.length > 0 && (
            <div
              ref={tabsBarRef}
              role="tablist"
              aria-label="Contextual section tabs"
              onKeyDown={(e) => handleHorizontalArrowNav(e, tabsBarRef.current, direction)}
              className="uie-no-print bg-[var(--uie-bg-subtle)]/70 border-b border-[var(--uie-border-subtle)] px-3 md:px-4 py-1.5 flex items-center gap-1.5 overflow-x-auto uie-scroll-thin shrink-0"
            >
              {resolved.contextualTabs.map((tab) => {
                const active = tab.id === resolved.selection.tabId;
                const label = getLocalizedNavLabel(tab, direction);
                return (
                  <EngineButton
                    key={tab.id}
                    role="tab"
                    data-nav-focusable="true"
                    aria-selected={active}
                    onClick={() => selectTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[var(--uie-radius-sm)] text-[12px] whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--uie-accent-primary)]/40 ${
                      active
                        ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] font-semibold border border-[var(--uie-border-subtle)] shadow-[var(--uie-shadow-sm)]'
                        : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-surface)]/60 font-medium border border-transparent'
                    }`}
                  >
                    {Boolean(tab.icon) && <span className="shrink-0">{tab.icon as React.ReactNode}</span>}
                    <span>{label}</span>
                    {tab.badge && (
                      <span
                        className={`text-[10px] font-mono px-1.5 rounded-full border ${
                          BADGE_CLASSES[tab.badge.tone ?? 'neutral']
                        }`}
                      >
                        {tab.badge.label}
                      </span>
                    )}
                  </EngineButton>
                );
              })}
            </div>
          )}

          {/* MAIN WORKSPACE CONTENT */}
          <main className="flex-1 min-w-0 sm:overflow-y-auto uie-scroll-thin overscroll-y-contain print:overflow-visible p-4 md:p-5 pb-16 sm:pb-5">
            {showBreadcrumbs && resolved.breadcrumbs.length > 0 && (
              <nav
                aria-label="Navigation Breadcrumb"
                className="uie-no-print flex flex-wrap items-center gap-1 text-[11px] text-[var(--uie-text-muted)] mb-3"
              >
                {resolved.breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={`${crumb.level}-${crumb.id}`}>
                    {idx > 0 && (
                      <ChevronRight
                        className={`w-3 h-3 shrink-0 opacity-60 ${isRtl ? 'rotate-180' : ''}`}
                      />
                    )}
                    <EngineButton
                      onClick={() => {
                        if (crumb.level === 1) navigateTo({ domainId: crumb.id });
                        else if (crumb.level === 2) selectPrimary(crumb.id);
                        else if (crumb.level === 3) selectSecondary(crumb.id);
                        else selectTab(crumb.id);
                      }}
                      className={`hover:text-[var(--uie-text-primary)] transition-colors ${
                        idx === resolved.breadcrumbs.length - 1
                          ? 'font-semibold text-[var(--uie-text-primary)]'
                          : ''
                      }`}
                    >
                      {crumb.label}
                    </EngineButton>
                  </React.Fragment>
                ))}
              </nav>
            )}

            <div className="w-full">{children}</div>
          </main>

          {/* MOBILE BOTTOM NAVIGATION BAR */}
          <nav
            aria-label="Mobile bottom navigation"
            className="uie-no-print sm:hidden fixed bottom-0 left-0 right-0 z-30 h-13 bg-[var(--uie-bg-surface)] border-t border-[var(--uie-border-subtle)] px-1 flex items-center justify-around"
          >
            {resolved.domains.slice(0, 5).map((dom) => {
              const active = dom.id === resolved.selection.domainId;
              return (
                <EngineButton
                  key={dom.id}
                  onClick={() => selectDomain(dom.id)}
                  className={`flex flex-col items-center justify-center px-2 py-1 rounded text-[10px] ${
                    active ? 'text-[var(--uie-accent-primary)] font-semibold' : 'text-[var(--uie-text-muted)]'
                  }`}
                >
                  {dom.icon as React.ReactNode}
                  <span className="truncate max-w-[60px] mt-0.5">{getLocalizedNavLabel(dom, direction)}</span>
                </EngineButton>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
};

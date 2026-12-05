import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * True when the event target lives inside any anchored popover panel.
 * Popovers render in a portal, so `anchorRef.contains(target)` is false even
 * though the click came from the panel's own UI.
 */
export const isInsideFloatingPanel = (target: EventTarget | null): boolean =>
  typeof Element !== 'undefined' &&
  target instanceof Element &&
  Boolean(target.closest('[data-uie-popover="true"]'));

export interface AnchoredPopoverProps extends React.HTMLAttributes<HTMLDivElement> {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  /** Horizontal alignment against the anchor. */
  align?: 'start' | 'end';
  /** Pixels between the anchor and the panel. */
  gap?: number;
  /** Hard ceiling for the panel height; it scrolls internally beyond this. */
  maxHeight?: number;
  /** Reserve a stable panel height, clamped to available viewport space. */
  height?: number;
  /** 'exact' pins the panel to the anchor width, 'min' only sets a minimum. */
  matchWidth?: 'exact' | 'min';
  /** Whether the panel itself scrolls when it is taller than the available space. */
  scroll?: boolean;
  /** Minimum width (e.g. keep a select menu readable). */
  minWidthPx?: number;
  children: React.ReactNode;
}

type Placement = 'top' | 'bottom';

interface PanelGeometry {
  top: number;
  left: number;
  width?: number;
  minWidth?: number;
  maxHeight: number;
  placement: Placement;
}

const VIEWPORT_MARGIN = 8;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

/**
 * Viewport-aware floating panel: renders in a portal (so table/card overflow
 * can't clip it), flips above the anchor when there is no room below, clamps
 * horizontally, and caps its height with internal scrolling instead of pushing
 * the page around. Scroll chaining back into the page is blocked.
 */
export const AnchoredPopover: React.FC<AnchoredPopoverProps> = ({
  open,
  anchorRef,
  align = 'start',
  gap = 6,
  maxHeight = 420,
  height,
  matchWidth,
  scroll = true,
  minWidthPx,
  className = '',
  children,
  style,
  ...rest
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const [geom, setGeom] = useState<PanelGeometry | null>(null);
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);
  const [themeVars, setThemeVars] = useState<React.CSSProperties>({});

  const measure = useCallback(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    if (!anchor || !panel || typeof window === 'undefined') return;

    const rect = anchor.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;
    const maxViewportW = Math.max(120, viewportW - VIEWPORT_MARGIN * 2);

    const resolvedWidth =
      matchWidth === 'exact'
        ? Math.min(rect.width, maxViewportW)
        : matchWidth === 'min'
          ? Math.min(Math.max(panel.offsetWidth || 0, rect.width), maxViewportW)
          : Math.min(panel.offsetWidth || 0, maxViewportW);

    const spaceBelow = viewportH - rect.bottom - gap - VIEWPORT_MARGIN;
    const spaceAbove = rect.top - gap - VIEWPORT_MARGIN;
    const naturalHeight = Math.min(height ?? (panel.scrollHeight || 0), maxHeight);
    // Flip only when the panel clearly fits better above.
    const placement: Placement =
      spaceBelow < naturalHeight && spaceAbove > spaceBelow ? 'top' : 'bottom';

    const available = Math.max(120, placement === 'top' ? spaceAbove : spaceBelow);
    const availableHeight = Math.min(maxHeight, available);
    const renderedHeight = Math.min(naturalHeight || availableHeight, availableHeight);

    const rawLeft = align === 'end' ? rect.right - resolvedWidth : rect.left;
    const left = clamp(rawLeft, VIEWPORT_MARGIN, viewportW - resolvedWidth - VIEWPORT_MARGIN);
    const top =
      placement === 'top'
        ? Math.max(VIEWPORT_MARGIN, rect.top - gap - renderedHeight)
        : Math.min(rect.bottom + gap, viewportH - VIEWPORT_MARGIN - renderedHeight);

    const next: PanelGeometry = {
      top,
      left,
      width: matchWidth === 'exact' ? resolvedWidth : undefined,
      minWidth:
        matchWidth === 'min' ? Math.min(Math.max(rect.width, minWidthPx ?? 0), maxViewportW) : minWidthPx,
      maxHeight: availableHeight,
      placement,
    };

    setGeom((prev) =>
      prev &&
      Math.abs(prev.top - next.top) < 0.5 &&
      Math.abs(prev.left - next.left) < 0.5 &&
      prev.width === next.width &&
      prev.minWidth === next.minWidth &&
      prev.maxHeight === next.maxHeight &&
      prev.placement === next.placement
        ? prev
        : next
    );
  }, [align, anchorRef, gap, height, matchWidth, maxHeight, minWidthPx]);

  // Portal to <body>: UI roots establish layout containment (container-type),
  // which would otherwise become the containing block for position: fixed and
  // break viewport math. Theme vars live on <html> for root-scope providers.
  useLayoutEffect(() => {
    if (!open) {
      setGeom(null);
      setPortalHost(null);
      setThemeVars({});
      return;
    }
    const uiRoot = anchorRef.current?.closest<HTMLElement>('[data-uie-root="true"]');
    if (uiRoot) {
      const computed = getComputedStyle(uiRoot);
      const inherited: Record<string, string> = {};
      for (let index = 0; index < computed.length; index += 1) {
        const property = computed.item(index);
        if (property.startsWith('--uie-')) inherited[property] = computed.getPropertyValue(property).trim();
      }
      setThemeVars(inherited as React.CSSProperties);
    } else {
      setThemeVars({});
    }
    // Native fullscreen only paints descendants of the active fullscreen
    // element. Keep anchored menus inside that top-layer subtree when their
    // trigger belongs to it; otherwise retain body portals to escape clipping.
    const fullscreenHost = document.fullscreenElement;
    setPortalHost(fullscreenHost && anchorRef.current && fullscreenHost.contains(anchorRef.current) ? fullscreenHost as HTMLElement : document.body);
  }, [open, anchorRef]);

  useEffect(() => {
    if (!open) return;
    const syncFullscreenHost = () => {
      const fullscreenHost = document.fullscreenElement;
      setPortalHost(fullscreenHost && anchorRef.current && fullscreenHost.contains(anchorRef.current) ? fullscreenHost as HTMLElement : document.body);
    };
    document.addEventListener('fullscreenchange', syncFullscreenHost);
    return () => document.removeEventListener('fullscreenchange', syncFullscreenHost);
  }, [open, anchorRef]);

  useLayoutEffect(() => {
    if (!open || !portalHost) return;
    measure();
    const panel = panelRef.current;
    if (!panel || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(panel);
    if (anchorRef.current) ro.observe(anchorRef.current);
    return () => ro.disconnect();
  }, [open, portalHost, measure, anchorRef]);

  useEffect(() => {
    if (!open) return;
    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
    };
  }, [open, measure]);

  // Block page scrolling under a popover; internal scrollers still work.
  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    const targetIsScrollable = (target: EventTarget | null): boolean => {
      let el = target instanceof HTMLElement ? target : null;
      while (el && el !== panel.parentElement) {
        if (el.scrollHeight > el.clientHeight + 1) {
          const overflowY = getComputedStyle(el).overflowY;
          if (overflowY === 'auto' || overflowY === 'scroll') return true;
        }
        if (el === panel) break;
        el = el.parentElement;
      }
      return false;
    };
    const block = (event: WheelEvent | TouchEvent) => {
      if (!targetIsScrollable(event.target)) event.preventDefault();
    };
    panel.addEventListener('wheel', block, { passive: false });
    panel.addEventListener('touchmove', block, { passive: false });
    return () => {
      panel.removeEventListener('wheel', block);
      panel.removeEventListener('touchmove', block);
    };
  }, [open, geom]);

  if (!open || !portalHost || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={panelRef}
      data-uie-popover="true"
      data-placement={geom?.placement ?? 'bottom'}
      {...rest}
      className={className}
      style={{
        ...themeVars,
        position: 'fixed',
        top: geom?.top ?? -9999,
        left: geom?.left ?? -9999,
        width: geom?.width,
        minWidth: geom?.minWidth,
        maxWidth: 'calc(100vw - 16px)',
        maxHeight: geom?.maxHeight,
        height: height !== undefined && geom ? Math.min(height, geom.maxHeight) : undefined,
        overflowY: scroll ? 'auto' : 'hidden',
        overflowX: 'hidden',
        overscrollBehavior: 'contain',
        visibility: geom ? 'visible' : 'hidden',
        zIndex: 240,
        ...style,
      }}
    >
      {children}
    </div>,
    portalHost
  );
};

import { EngineSelect } from '../primitives/EngineSelect';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { IconButton } from '../primitives/Button';
import { useAnimatedOverlay } from './useAnimatedOverlay';

export type DrawerSide = 'left' | 'right' | 'top' | 'bottom';
export type DrawerSize = 'sm' | 'md' | 'lg' | 'xl' | 'full';

const SIDE_WIDTH: Record<DrawerSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-[96vw]',
};

export interface SideDrawerProps {
  open: boolean;
  onClose: () => void;
  side?: DrawerSide;
  /** Lets a user move this drawer among the developer-approved placements. */
  allowPlacementChange?: boolean;
  availableSides?: DrawerSide[];
  onSideChange?: (side: DrawerSide) => void;
  size?: DrawerSize;
  widthPx?: number;
  heightPx?: number;
  /** Enabled by default for shared side drawers; set false to lock the width. */
  resizable?: boolean;
  minWidthPx?: number;
  maxWidthPx?: number;
  minHeightPx?: number;
  maxHeightPx?: number;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  ariaLabel?: string;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  closeOnBackdrop?: boolean;
  closeOnEsc?: boolean;
  exitDurationMs?: number;
  bodyClassName?: string;
  className?: string;
  zIndex?: number;
  children: React.ReactNode;
}

/**
 * Production SideDrawer:
 * GPU-translated slide enter/exit animations from any viewport edge,
 * sticky header/footer slots, custom width support, and dark/light token styling.
 */
export const SideDrawer: React.FC<SideDrawerProps> = ({
  open,
  onClose,
  side = 'right',
  allowPlacementChange = false,
  availableSides = ['left', 'right', 'bottom'],
  onSideChange,
  size = 'md',
  widthPx,
  heightPx,
  resizable = true,
  minWidthPx = 320,
  maxWidthPx,
  minHeightPx = 240,
  maxHeightPx,
  title,
  subtitle,
  ariaLabel,
  headerActions,
  footer,
  closeOnBackdrop = true,
  closeOnEsc = true,
  exitDurationMs,
  bodyClassName = '',
  className = '',
  zIndex = 92,
  children,
}) => {
  const sizeWidth = size === 'sm' ? 384 : size === 'md' ? 512 : size === 'lg' ? 672 : size === 'xl' ? 896 : 1200;
  const [activeSide, setActiveSide] = useState(side);
  const [resizedWidth, setResizedWidth] = useState(widthPx ?? sizeWidth);
  const [resizedHeight, setResizedHeight] = useState(heightPx ?? 420);
  const resizing = useRef(false);
  const startX = useRef(0);
  const startY = useRef(0);
  const startWidth = useRef(resizedWidth);
  const startHeight = useRef(resizedHeight);
  const isHorizontal = activeSide === 'left' || activeSide === 'right';
  const pendingSize = useRef<{ width?: number; height?: number } | null>(null);
  const resizeFrame = useRef<number | null>(null);
  const previousUserSelect = useRef('');
  const drawerRef = useRef<HTMLElement>(null);

  useEffect(() => setActiveSide(side), [side]);

  useEffect(() => {
    setResizedWidth(widthPx ?? sizeWidth);
  }, [widthPx, sizeWidth]);

  useEffect(() => {
    if (heightPx !== undefined) setResizedHeight(heightPx);
  }, [heightPx]);

  useEffect(() => {
    if (!resizable) return;
    const flushSize = () => {
      resizeFrame.current = null;
      const next = pendingSize.current;
      pendingSize.current = null;
      if (next?.width !== undefined) setResizedWidth(next.width);
      if (next?.height !== undefined) setResizedHeight(next.height);
    };
    const onMove = (event: PointerEvent) => {
      if (!resizing.current) return;
      if (isHorizontal) {
        const delta = activeSide === 'right' ? startX.current - event.clientX : event.clientX - startX.current;
        const max = Math.max(240, Math.min(maxWidthPx ?? window.innerWidth - 24, window.innerWidth - 24));
        pendingSize.current = { width: Math.max(Math.min(minWidthPx, max), Math.min(max, startWidth.current + delta)) };
      } else {
        const delta = activeSide === 'top' ? event.clientY - startY.current : startY.current - event.clientY;
        const max = Math.max(180, Math.min(maxHeightPx ?? window.innerHeight - 24, window.innerHeight - 24));
        pendingSize.current = { height: Math.max(Math.min(minHeightPx, max), Math.min(max, startHeight.current + delta)) };
      }
      if (resizeFrame.current === null) resizeFrame.current = window.requestAnimationFrame(flushSize);
    };
    const onUp = () => {
      if (resizeFrame.current !== null) window.cancelAnimationFrame(resizeFrame.current);
      resizeFrame.current = null;
      flushSize();
      resizing.current = false;
      document.body.style.userSelect = previousUserSelect.current;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (resizeFrame.current !== null) window.cancelAnimationFrame(resizeFrame.current);
      document.body.style.userSelect = previousUserSelect.current;
    };
  }, [activeSide, isHorizontal, maxHeightPx, maxWidthPx, minHeightPx, minWidthPx, resizable]);

  const { mounted, dataState, portalHost } = useAnimatedOverlay({
    open,
    onClose,
    closeOnEsc,
    exitDurationMs,
  });

  useEffect(() => {
    if (!open || !mounted) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const drawer = drawerRef.current;
    const focusable = () => Array.from(drawer?.querySelectorAll<HTMLElement>(
      'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
    ) ?? []).filter((node) => node.getAttribute('aria-hidden') !== 'true' && node.offsetParent !== null);
    (focusable()[0] ?? drawer)?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) { event.preventDefault(); drawer?.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !drawer?.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !drawer?.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    };
    drawer?.addEventListener('keydown', onKeyDown);
    return () => {
      drawer?.removeEventListener('keydown', onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open, mounted]);

  if (!mounted) return null;

  const containerAlign =
    activeSide === 'left'
      ? 'justify-start items-stretch'
      : activeSide === 'right'
        ? 'justify-end items-stretch'
        : activeSide === 'top'
          ? 'justify-center items-start'
          : 'justify-center items-end';

  const panelCls = isHorizontal
      ? `h-full w-full ${widthPx !== undefined || resizable ? '' : SIDE_WIDTH[size]} ${
        activeSide === 'left' ? 'border-r' : 'border-l'
      }`
    : `w-full ${activeSide === 'top' ? 'border-b rounded-b-[var(--uie-radius-lg)]' : 'border-t rounded-t-[var(--uie-radius-lg)]'}`;

  const customStyle: React.CSSProperties = isHorizontal
    ? widthPx !== undefined || resizable ? { width: `min(calc(100vw - 24px), ${resizedWidth}px)` } : {}
    : { height: `min(calc(100dvh - 24px), ${resizedHeight}px)`, maxHeight: 'calc(100dvh - 24px)' };

  const placementOptions = allowPlacementChange
    ? availableSides.filter((available, index) => availableSides.indexOf(available) === index)
    : [];

  const content = (
    <div style={{ zIndex }} className={`fixed inset-0 flex ${containerAlign}`}>
      <div
        data-state={dataState}
        onClick={closeOnBackdrop ? onClose : undefined}
        aria-hidden="true"
        className="uie-overlay-backdrop fixed inset-0 bg-black/45 backdrop-blur-[2px]"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel ?? (typeof title === 'string' ? title : 'Side drawer')}
        ref={drawerRef}
        tabIndex={-1}
        data-side={activeSide}
        data-state={dataState}
        style={customStyle}
        onClick={(e) => e.stopPropagation()}
        className={`uie-drawer-panel relative flex flex-col bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)] overflow-hidden ${panelCls} ${className}`}
      >
        {resizable && (
          <div
            role="separator"
            tabIndex={0}
            aria-label="Resize drawer"
            aria-orientation={isHorizontal ? 'vertical' : 'horizontal'}
            aria-valuemin={isHorizontal ? Math.min(minWidthPx, Math.max(240, window.innerWidth - 24)) : Math.min(minHeightPx, Math.max(180, window.innerHeight - 24))}
            aria-valuemax={isHorizontal ? Math.max(240, Math.min(maxWidthPx ?? window.innerWidth - 24, window.innerWidth - 24)) : Math.max(180, Math.min(maxHeightPx ?? window.innerHeight - 24, window.innerHeight - 24))}
            aria-valuenow={Math.round(isHorizontal ? resizedWidth : resizedHeight)}
            onPointerDown={(event) => {
              event.preventDefault();
              resizing.current = true;
              startX.current = event.clientX;
              startY.current = event.clientY;
              startWidth.current = resizedWidth;
              startHeight.current = resizedHeight;
              previousUserSelect.current = document.body.style.userSelect;
              document.body.style.userSelect = 'none';
            }}
            onKeyDown={(event) => {
              const validKeys = isHorizontal ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
              if (!validKeys.includes(event.key)) return;
              event.preventDefault();
              const step = event.shiftKey ? 80 : 24;
              if (isHorizontal) {
                const max = Math.max(240, Math.min(maxWidthPx ?? window.innerWidth - 24, window.innerWidth - 24));
                const grows = activeSide === 'right' ? event.key === 'ArrowLeft' : event.key === 'ArrowRight';
                setResizedWidth((width) => Math.max(Math.min(minWidthPx, max), Math.min(max, width + (grows ? step : -step))));
              } else {
                const max = Math.max(180, Math.min(maxHeightPx ?? window.innerHeight - 24, window.innerHeight - 24));
                const grows = activeSide === 'bottom' ? event.key === 'ArrowUp' : event.key === 'ArrowDown';
                setResizedHeight((height) => Math.max(Math.min(minHeightPx, max), Math.min(max, height + (grows ? step : -step))));
              }
            }}
            title="Drag to resize drawer; use arrow keys to adjust"
            style={{ cursor: isHorizontal ? 'ew-resize' : 'ns-resize' }}
            className={`absolute z-10 touch-none bg-[var(--uie-accent-primary)]/35 hover:bg-[var(--uie-accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] ${isHorizontal ? `inset-y-0 w-2 ${activeSide === 'right' ? 'left-0' : 'right-0'}` : `left-1/2 h-2 w-16 -translate-x-1/2 ${activeSide === 'bottom' ? 'top-0' : 'bottom-0'}`}`}
          />
        )}
        {(title || subtitle || headerActions || placementOptions.length > 1) && (
          <header className="px-4 py-3 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)] flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              {title && (
                <h2 className="text-sm font-bold text-[var(--uie-text-primary)] truncate">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-xs text-[var(--uie-text-secondary)] truncate">{subtitle}</p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {placementOptions.length > 1 && (
                <label className="sr-only" htmlFor="uie-drawer-placement">Drawer placement</label>
              )}
              {placementOptions.length > 1 && (
                <EngineSelect
                  id="uie-drawer-placement"
                  aria-label="Drawer placement"
                  value={activeSide}
                  onChange={(event) => {
                    const nextSide = event.target.value as DrawerSide;
                    setActiveSide(nextSide);
                    onSideChange?.(nextSide);
                  }}
                  className="h-7 rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-2 text-xs"
                >
                  {placementOptions.map((placement) => <option key={placement} value={placement}>{placement}</option>)}
                </EngineSelect>
              )}
              {headerActions}
              <IconButton
                ariaLabel="Close drawer"
                size="xs"
                variant="ghost"
                intent="neutral"
                icon={<X className="w-4 h-4" />}
                onClick={onClose}
              />
            </div>
          </header>
        )}

        <div
          data-uie-scroll-viewport="true"
          data-uie-scrollbar="thin"
          data-uie-scroll-gutter="stable"
          data-uie-edge-shadows="y"
          className={`flex-1 min-h-0 overflow-y-auto uie-scroll-thin p-4 ${bodyClassName}`}
        >
          {children}
        </div>

        {footer && (
          <footer className="px-4 py-3 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)] flex items-center justify-end gap-2 shrink-0">
            {footer}
          </footer>
        )}
      </aside>
    </div>
  );

  return portalHost ? createPortal(content, portalHost) : content;
};

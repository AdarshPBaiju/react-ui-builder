import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type TooltipSide = 'top' | 'bottom' | 'left' | 'right';

export interface TooltipProps {
  content: React.ReactNode;
  description?: React.ReactNode;
  badge?: React.ReactNode;
  shortcut?: string;
  side?: TooltipSide;
  delayMs?: number;
  disabled?: boolean;
  /** When true, only opens on hover/focus if the anchor text element is visually truncated/clamped. */
  onlyWhenTruncated?: boolean;
  className?: string;
  children: React.ReactNode;
}

interface TooltipCoords {
  top: number;
  left: number;
  side: TooltipSide;
}

const VIEWPORT_PAD = 8;
const OFFSET_PX = 8;

/**
 * Custom portaled UI-Engine Tooltip:
 * renders above overflow-clipped sidebars/rails into the nearest UI-Engine root or body,
 * clamps to viewport bounds, flips cleanly, and supports rich description/badge/shortcut rows.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  description,
  badge,
  shortcut,
  side = 'top',
  delayMs = 80,
  disabled = false,
  onlyWhenTruncated = false,
  className = '',
  children,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<TooltipCoords | null>(null);
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tipId = useId();

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => () => clearTimer(), []);

  useLayoutEffect(() => {
    if (!open || typeof document === 'undefined') {
      setPortalHost(null);
      return;
    }
    const scopedRoot = anchorRef.current?.closest('[data-uie-root="true"]') as HTMLElement | null;
    setPortalHost(scopedRoot ?? document.body);
  }, [open]);

  const reposition = useCallback(() => {
    const anchor = anchorRef.current;
    const tip = tipRef.current;
    if (!anchor || !tip || typeof window === 'undefined') return;

    const r = anchor.getBoundingClientRect();
    const tw = tip.offsetWidth || 120;
    const th = tip.offsetHeight || 32;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let effSide = side;
    if (effSide === 'right' && r.right + OFFSET_PX + tw > vw - VIEWPORT_PAD && r.left - OFFSET_PX - tw > VIEWPORT_PAD) {
      effSide = 'left';
    } else if (effSide === 'left' && r.left - OFFSET_PX - tw < VIEWPORT_PAD && r.right + OFFSET_PX + tw < vw - VIEWPORT_PAD) {
      effSide = 'right';
    } else if (effSide === 'top' && r.top - OFFSET_PX - th < VIEWPORT_PAD && r.bottom + OFFSET_PX + th < vh - VIEWPORT_PAD) {
      effSide = 'bottom';
    } else if (effSide === 'bottom' && r.bottom + OFFSET_PX + th > vh - VIEWPORT_PAD && r.top - OFFSET_PX - th > VIEWPORT_PAD) {
      effSide = 'top';
    }

    let top = 0;
    let left = 0;
    if (effSide === 'right') {
      top = r.top + r.height / 2 - th / 2;
      left = r.right + OFFSET_PX;
    } else if (effSide === 'left') {
      top = r.top + r.height / 2 - th / 2;
      left = r.left - OFFSET_PX - tw;
    } else if (effSide === 'bottom') {
      top = r.bottom + OFFSET_PX;
      left = r.left + r.width / 2 - tw / 2;
    } else {
      top = r.top - OFFSET_PX - th;
      left = r.left + r.width / 2 - tw / 2;
    }

    const clampedTop = Math.max(VIEWPORT_PAD, Math.min(top, vh - th - VIEWPORT_PAD));
    const clampedLeft = Math.max(VIEWPORT_PAD, Math.min(left, vw - tw - VIEWPORT_PAD));
    setCoords({ top: clampedTop, left: clampedLeft, side: effSide });
  }, [side]);

  useLayoutEffect(() => {
    if (!open || !portalHost) return;
    reposition();
    window.addEventListener('resize', reposition);
    window.addEventListener('scroll', reposition, true);
    return () => {
      window.removeEventListener('resize', reposition);
      window.removeEventListener('scroll', reposition, true);
    };
  }, [open, portalHost, reposition, content, description]);

  const show = () => {
    if (disabled || !content) return;
    if (onlyWhenTruncated && anchorRef.current) {
      const candidates = Array.from(
        anchorRef.current.querySelectorAll<HTMLElement>(
          '[data-truncate-target="true"], .truncate, .line-clamp-2'
        )
      );
      const targets = candidates.length > 0 ? candidates : [anchorRef.current];
      const truncated = targets.some(
        (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
      );
      if (!truncated) return;
    }
    clearTimer();
    if (delayMs <= 0) {
      setOpen(true);
    } else {
      timerRef.current = setTimeout(() => setOpen(true), delayMs);
    }
  };

  const hide = () => {
    clearTimer();
    setOpen(false);
    setCoords(null);
  };

  const arrowCls =
    coords?.side === 'right'
      ? '-left-1 top-1/2 -translate-y-1/2 border-l border-b'
      : coords?.side === 'left'
        ? '-right-1 top-1/2 -translate-y-1/2 border-r border-t'
        : coords?.side === 'bottom'
          ? '-top-1 left-1/2 -translate-x-1/2 border-l border-t'
          : '-bottom-1 left-1/2 -translate-x-1/2 border-r border-b';

  return (
    <span
      ref={anchorRef}
      aria-describedby={open ? tipId : undefined}
      className={`relative inline-flex ${className}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
    >
      {children}
      {open &&
        content &&
        portalHost &&
        createPortal(
          <div
            ref={tipRef}
            id={tipId}
            role="tooltip"
            data-uie-popover="true"
            style={{
              position: 'fixed',
              top: coords ? `${coords.top}px` : '-9999px',
              left: coords ? `${coords.left}px` : '-9999px',
              visibility: coords ? 'visible' : 'hidden',
              zIndex: 200,
              backgroundColor: 'var(--uie-text-primary)',
              color: 'var(--uie-bg-surface)',
              borderColor: 'color-mix(in srgb, var(--uie-border-strong) 45%, transparent)',
            }}
            className="pointer-events-none max-w-[240px] px-3 py-1.5 rounded-[var(--uie-radius-sm)] border shadow-[var(--uie-shadow-lg)] text-xs animate-[uie-pop-in_110ms_ease-out]"
          >
            <span
              aria-hidden="true"
              style={{
                backgroundColor: 'var(--uie-text-primary)',
                borderColor: 'color-mix(in srgb, var(--uie-border-strong) 45%, transparent)',
              }}
              className={`absolute w-2 h-2 rotate-45 ${arrowCls}`}
            />
            <div className="relative flex items-center justify-between gap-2 whitespace-nowrap">
              <span className="font-semibold tracking-tight">{content}</span>
              {badge && (
                <span
                  style={{ backgroundColor: 'color-mix(in srgb, var(--uie-bg-surface) 18%, transparent)' }}
                  className="px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold"
                >
                  {badge}
                </span>
              )}
              {shortcut && (
                <kbd
                  style={{ backgroundColor: 'color-mix(in srgb, var(--uie-bg-surface) 18%, transparent)' }}
                  className="px-1.5 py-0.2 rounded font-mono text-[10px]"
                >
                  {shortcut}
                </kbd>
              )}
            </div>
            {description && (
              <div className="relative text-[10.5px] opacity-80 mt-0.5 leading-snug whitespace-normal">
                {description}
              </div>
            )}
          </div>,
          portalHost
        )}
    </span>
  );
};

export const Popover: React.FC<{
  open: boolean;
  onOpenChange: (next: boolean) => void;
  trigger: React.ReactNode;
  content: React.ReactNode;
  align?: 'left' | 'right';
}> = ({ open, onOpenChange, trigger, content, align = 'left' }) => (
  <div className="relative inline-block">
    <div onClick={() => onOpenChange(!open)}>{trigger}</div>
    {open && (
      <div
        className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-1.5 z-50 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] p-2`}
      >
        {content}
      </div>
    )}
  </div>
);

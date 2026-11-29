import { useEffect, useState } from 'react';
import { useUIControl } from '../providers/UIControlProvider';

export interface AnimatedOverlayState {
  mounted: boolean;
  dataState: 'open' | 'closed';
  portalHost: HTMLElement | null;
}

/**
 * Coordinates smooth GPU exit animations prior to DOM unmount, body scroll lock,
 * Escape-key dismissal, and portal resolution for Modals & Side Drawers.
 */
export function useAnimatedOverlay(options: {
  open: boolean;
  onClose?: () => void;
  closeOnEsc?: boolean;
  exitDurationMs?: number;
}): AnimatedOverlayState {
  const { open, onClose, closeOnEsc = true, exitDurationMs } = options;

  let motionSetting: string = 'snappy';
  try {
    motionSetting = useUIControl().resolved.tokens.motion;
  } catch {
    // Allow standalone usage outside UIControlProvider
  }

  const isJsdom = typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
  const effectiveDuration =
    exitDurationMs !== undefined
      ? exitDurationMs
      : motionSetting === 'none' || isJsdom
        ? 0
        : 180;

  const [mounted, setMounted] = useState(open);
  const [dataState, setDataState] = useState<'open' | 'closed'>(open ? 'open' : 'closed');
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
      setDataState('open');
      return;
    }
    if (!mounted) return;
    if (effectiveDuration <= 0) {
      setDataState('closed');
      setMounted(false);
      return;
    }
    setDataState('closed');
    const timer = window.setTimeout(() => setMounted(false), effectiveDuration);
    return () => window.clearTimeout(timer);
  }, [open, mounted, effectiveDuration]);

  useEffect(() => {
    if (!mounted || typeof document === 'undefined') {
      setPortalHost(null);
      return;
    }
    const scopedRoot = document.querySelector('[data-uie-root="true"]') as HTMLElement | null;
    setPortalHost(scopedRoot ?? document.body);
  }, [mounted]);

  useEffect(() => {
    if (!open || !closeOnEsc || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, closeOnEsc, onClose]);

  useEffect(() => {
    if (!mounted || typeof document === 'undefined') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mounted]);

  return { mounted, dataState, portalHost };
}

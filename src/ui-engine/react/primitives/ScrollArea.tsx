import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { useUIControl } from '../providers/UIControlProvider';
import type { ScrollbarPreset } from '../../core/engines/control-engine/types';
import { globalScrollRestorationStore } from '../../core/engines/scroll-engine/scroll-restoration';
import { StickToBottomController } from '../../core/engines/scroll-engine/stick-to-bottom';
import { EngineButton } from './Button';

export interface ScrollAreaProps extends React.HTMLAttributes<HTMLDivElement> {
  preset?: ScrollbarPreset;
  tone?: 'auto' | 'inverse';
  axis?: 'vertical' | 'horizontal' | 'both';
  stableGutter?: boolean;
  edgeShadows?: boolean;
  shiftWheelHorizontal?: boolean;
  hoverShield?: boolean;
  smoothScroll?: boolean;
  stickToBottom?: boolean;
  restoreKey?: string;
  children: React.ReactNode;
}

export const ScrollArea = forwardRef<HTMLDivElement, ScrollAreaProps>(
  (
    {
      preset,
      tone = 'auto',
      axis = 'vertical',
      stableGutter,
      edgeShadows,
      shiftWheelHorizontal = false,
      hoverShield = false,
      smoothScroll,
      stickToBottom = false,
      restoreKey,
      className = '',
      children,
      onScroll,
      ...rest
    },
    forwardedRef
  ) => {
    const { resolved } = useUIControl();
    const scrollCfg = resolved.scroll;
    const viewportRef = useRef<HTMLDivElement | null>(null);
    const stickCtrlRef = useRef<StickToBottomController | null>(null);
    const shieldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [showJumpLatest, setShowJumpLatest] = useState(false);

    useImperativeHandle(forwardedRef, () => viewportRef.current as HTMLDivElement);

    if (stickToBottom && !stickCtrlRef.current) {
      stickCtrlRef.current = new StickToBottomController(scrollCfg?.stickToBottomThresholdPx ?? 24);
    }

    const effectivePreset = preset ?? scrollCfg?.defaultPreset ?? 'thin';
    const effectiveStableGutter = stableGutter ?? (scrollCfg?.stableGutterOnOverlays ?? false);
    const effectiveEdgeShadows = edgeShadows ?? (scrollCfg?.enableScrollDrivenShadows ?? false);
    const effectiveSmooth = smoothScroll ?? (scrollCfg?.smoothScrollRespectsReducedMotion ?? true);

    // Restore scroll coordinates on mount / restoreKey change
    useEffect(() => {
      const el = viewportRef.current;
      if (!el || !restoreKey || scrollCfg?.restoreScrollOnTabSwitch === false) return;
      const saved = globalScrollRestorationStore.get(restoreKey);
      if (saved) {
        el.scrollTop = saved.top;
        el.scrollLeft = saved.left;
      }
      return () => {
        globalScrollRestorationStore.save(restoreKey, el.scrollTop, el.scrollLeft);
      };
    }, [restoreKey, scrollCfg?.restoreScrollOnTabSwitch]);

    // Auto-stick on content changes if pinned
    useEffect(() => {
      const el = viewportRef.current;
      if (!el || !stickToBottom || !stickCtrlRef.current) return;
      const { shouldAutoScroll, hasUnreadBelow } = stickCtrlRef.current.onContentAppended();
      if (shouldAutoScroll) {
        el.scrollTop = el.scrollHeight;
        setShowJumpLatest(false);
      } else {
        setShowJumpLatest(hasUnreadBelow);
      }
    }, [children, stickToBottom]);

    // Cleanup timer
    useEffect(
      () => () => {
        if (shieldTimerRef.current) clearTimeout(shieldTimerRef.current);
      },
      []
    );

    const overflowCls =
      axis === 'horizontal'
        ? 'overflow-x-auto overflow-y-hidden'
        : axis === 'both'
          ? 'overflow-auto'
          : 'overflow-y-auto overflow-x-hidden';

    const handleScroll: React.UIEventHandler<HTMLDivElement> = (e) => {
      const el = e.currentTarget;
      if (hoverShield && (scrollCfg?.enableHoverShieldOnDenseTables ?? true)) {
        el.setAttribute('data-uie-scrolling', 'true');
        if (shieldTimerRef.current) clearTimeout(shieldTimerRef.current);
        shieldTimerRef.current = setTimeout(() => {
          el.removeAttribute('data-uie-scrolling');
        }, 120);
      }
      if (stickToBottom && stickCtrlRef.current) {
        const state = stickCtrlRef.current.onScroll({
          scrollTop: el.scrollTop,
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
        });
        setShowJumpLatest(state.hasUnreadBelow);
      }
      if (restoreKey) {
        globalScrollRestorationStore.save(restoreKey, el.scrollTop, el.scrollLeft);
      }
      onScroll?.(e);
    };

    const handleWheel: React.WheelEventHandler<HTMLDivElement> = (e) => {
      if (
        shiftWheelHorizontal &&
        (scrollCfg?.enableShiftWheelHorizontal ?? true) &&
        e.shiftKey &&
        e.deltaY !== 0 &&
        viewportRef.current
      ) {
        e.preventDefault();
        viewportRef.current.scrollLeft += e.deltaY;
      }
    };

    return (
      <div className="relative flex flex-col min-h-0 min-w-0">
        <div
          ref={viewportRef}
          data-uie-scroll-viewport="true"
          data-uie-scrollbar={effectivePreset}
          data-uie-scroll-tone={tone === 'inverse' ? 'inverse' : undefined}
          data-uie-scroll-gutter={effectiveStableGutter ? 'stable' : undefined}
          data-uie-edge-shadows={effectiveEdgeShadows && axis !== 'horizontal' ? 'y' : undefined}
          data-uie-smooth-scroll={effectiveSmooth ? 'true' : undefined}
          onScroll={handleScroll}
          onWheel={handleWheel}
          className={`${overflowCls} ${className}`.trim()}
          {...rest}
        >
          {children}
        </div>

        {stickToBottom && showJumpLatest && (
          <div className="pointer-events-none absolute bottom-3 inset-x-0 flex justify-center z-20">
            <EngineButton
              aria-label="Jump to latest"
              onClick={() => {
                const el = viewportRef.current;
                if (!el) return;
                stickCtrlRef.current?.jumpToBottom();
                setShowJumpLatest(false);
                if (typeof el.scrollTo === 'function') {
                  el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
                } else {
                  el.scrollTop = el.scrollHeight;
                }
              }}
              className="pointer-events-auto inline-flex items-center gap-1.5 px-3 py-1 rounded-[var(--uie-radius-pill)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] text-xs font-semibold shadow-md"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Jump to latest</span>
            </EngineButton>
          </div>
        )}
      </div>
    );
  }
);

ScrollArea.displayName = 'ScrollArea';

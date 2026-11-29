import React from 'react';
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
  size?: DrawerSize;
  widthPx?: number;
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
  size = 'md',
  widthPx,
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
  const { mounted, dataState, portalHost } = useAnimatedOverlay({
    open,
    onClose,
    closeOnEsc,
    exitDurationMs,
  });

  if (!mounted) return null;

  const isHorizontal = side === 'left' || side === 'right';
  const containerAlign =
    side === 'left'
      ? 'justify-start items-stretch'
      : side === 'right'
        ? 'justify-end items-stretch'
        : side === 'top'
          ? 'justify-center items-start'
          : 'justify-center items-end';

  const panelCls = isHorizontal
    ? `h-full w-full ${widthPx ? '' : SIDE_WIDTH[size]} ${
        side === 'left' ? 'border-r' : 'border-l'
      }`
    : `w-full max-h-[84vh] ${side === 'top' ? 'border-b rounded-b-[var(--uie-radius-lg)]' : 'border-t rounded-t-[var(--uie-radius-lg)]'}`;

  const customStyle: React.CSSProperties | undefined =
    isHorizontal && widthPx ? { width: `min(94vw, ${widthPx}px)` } : undefined;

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
        data-side={side}
        data-state={dataState}
        style={customStyle}
        onClick={(e) => e.stopPropagation()}
        className={`uie-drawer-panel relative flex flex-col bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)] overflow-hidden ${panelCls} ${className}`}
      >
        {(title || subtitle || headerActions) && (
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

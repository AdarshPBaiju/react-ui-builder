import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { IconButton } from '../primitives/Button';
import { useAnimatedOverlay } from './useAnimatedOverlay';

export type ModalDialogSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'full';

const SIZE_CLASSES: Record<ModalDialogSize, string> = {
  xs: 'max-w-sm',
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-3xl',
  xl: 'max-w-5xl',
  full: 'max-w-[96vw] h-[92vh]',
};

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  size?: ModalDialogSize;
  role?: 'dialog' | 'alertdialog';
  ariaLabel?: string;
  allowFullscreen?: boolean;
  closeOnBackdrop?: boolean;
  closeOnEsc?: boolean;
  exitDurationMs?: number;
  headerActions?: React.ReactNode;
  footer?: React.ReactNode;
  bodyClassName?: string;
  className?: string;
  zIndex?: number;
  children: React.ReactNode;
}

/**
 * Production ModalDialog:
 * portaled, GPU-accelerated enter/exit animation, sticky header/footer slots,
 * fullscreen expansion option, Escape/backdrop dismissal, and dark/light token awareness.
 */
export const ModalDialog: React.FC<ModalDialogProps> = ({
  open,
  onClose,
  title,
  subtitle,
  icon,
  size = 'md',
  role = 'dialog',
  ariaLabel,
  allowFullscreen = false,
  closeOnBackdrop = true,
  closeOnEsc = true,
  exitDurationMs,
  headerActions,
  footer,
  bodyClassName = '',
  className = '',
  zIndex = 95,
  children,
}) => {
  const { mounted, dataState, portalHost } = useAnimatedOverlay({
    open,
    onClose,
    closeOnEsc,
    exitDurationMs,
  });
  const [fullscreen, setFullscreen] = useState(false);

  if (!mounted) return null;

  const panelSizeCls = fullscreen ? 'max-w-[98vw] h-[94vh]' : SIZE_CLASSES[size];

  const content = (
    <div
      style={{ zIndex }}
      className="fixed inset-0 flex items-center justify-center p-3 sm:p-5"
    >
      <div
        data-state={dataState}
        onClick={closeOnBackdrop ? onClose : undefined}
        aria-hidden="true"
        className="uie-overlay-backdrop fixed inset-0 bg-black/50 backdrop-blur-[2px]"
      />
      <div
        role={role}
        aria-modal="true"
        aria-label={ariaLabel ?? (typeof title === 'string' ? title : 'Dialog')}
        data-state={dataState}
        onClick={(e) => e.stopPropagation()}
        className={`uie-modal-panel relative w-full ${panelSizeCls} max-h-[90vh] flex flex-col rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] shadow-[var(--uie-shadow-lg)] overflow-hidden ${className}`}
      >
        {(title || subtitle || headerActions || allowFullscreen) && (
          <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)] shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              {icon && <span className="shrink-0 text-[var(--uie-accent-primary)]">{icon}</span>}
              <div className="min-w-0">
                {title && (
                  <h3 className="text-sm font-bold text-[var(--uie-text-primary)] truncate">
                    {title}
                  </h3>
                )}
                {subtitle && (
                  <p className="text-xs text-[var(--uie-text-secondary)] truncate">{subtitle}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {headerActions}
              {allowFullscreen && (
                <IconButton
                  ariaLabel={fullscreen ? 'Exit fullscreen' : 'Expand dialog'}
                  size="xs"
                  variant="ghost"
                  intent="neutral"
                  icon={fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  onClick={() => setFullscreen((f) => !f)}
                />
              )}
              <IconButton
                ariaLabel="Close dialog"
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
      </div>
    </div>
  );

  return portalHost ? createPortal(content, portalHost) : content;
};

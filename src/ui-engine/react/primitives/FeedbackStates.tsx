import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
  ShieldAlert,
  TriangleAlert,
  X,
} from 'lucide-react';
import { Button, EngineButton } from './Button';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger' | 'neutral';
export type AlertVariant = 'soft' | 'solid' | 'outline' | 'left-accent' | 'banner';

export interface AlertActionItem {
  id: string;
  label: string;
  intent?: 'primary' | 'neutral' | 'success' | 'warning' | 'danger';
  onClick: () => void;
}

export interface AlertProps {
  tone?: AlertTone;
  variant?: AlertVariant;
  title?: string;
  message: React.ReactNode;
  details?: React.ReactNode;
  action?: React.ReactNode;
  actions?: AlertActionItem[];
  dismissible?: boolean;
  persistDismissKey?: string;
  autoDismissMs?: number;
  onDismiss?: () => void;
  className?: string;
}

const sessionDismissedAlertKeys = new Set<string>();

const TONE_MAP: Record<
  AlertTone,
  { bg: string; border: string; fg: string; solidBg: string; solidFg: string }
> = {
  info: {
    bg: 'var(--uie-info-soft)',
    border: 'var(--uie-info)',
    fg: 'var(--uie-info)',
    solidBg: 'var(--uie-info)',
    solidFg: 'var(--uie-on-info)',
  },
  success: {
    bg: 'var(--uie-success-soft)',
    border: 'var(--uie-success)',
    fg: 'var(--uie-success)',
    solidBg: 'var(--uie-success)',
    solidFg: 'var(--uie-on-success)',
  },
  warning: {
    bg: 'var(--uie-warning-soft)',
    border: 'var(--uie-warning)',
    fg: 'var(--uie-warning)',
    solidBg: 'var(--uie-warning)',
    solidFg: 'var(--uie-on-warning)',
  },
  danger: {
    bg: 'var(--uie-danger-soft)',
    border: 'var(--uie-danger)',
    fg: 'var(--uie-danger)',
    solidBg: 'var(--uie-danger)',
    solidFg: 'var(--uie-on-danger)',
  },
  neutral: {
    bg: 'var(--uie-bg-subtle)',
    border: 'var(--uie-border-strong)',
    fg: 'var(--uie-text-secondary)',
    solidBg: 'var(--uie-text-primary)',
    solidFg: 'var(--uie-bg-surface)',
  },
};

export const Alert: React.FC<AlertProps> = ({
  tone = 'info',
  variant = 'soft',
  title,
  message,
  details,
  action,
  actions,
  dismissible = false,
  persistDismissKey,
  autoDismissMs,
  onDismiss,
  className = '',
}) => {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    if (!persistDismissKey) return false;
    if (sessionDismissedAlertKeys.has(persistDismissKey)) return true;
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage?.getItem?.(`uie_alert_dismissed_${persistDismissKey}`) === '1';
    } catch {
      return false;
    }
  });
  const [detailsOpen, setDetailsOpen] = useState(false);

  const handleDismiss = () => {
    setDismissed(true);
    if (persistDismissKey) {
      sessionDismissedAlertKeys.add(persistDismissKey);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage?.setItem?.(`uie_alert_dismissed_${persistDismissKey}`, '1');
        } catch {
          // Ignore storage errors
        }
      }
    }
    onDismiss?.();
  };

  useEffect(() => {
    if (!autoDismissMs || autoDismissMs <= 0 || dismissed) return;
    const t = setTimeout(handleDismiss, autoDismissMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDismissMs, dismissed]);

  if (dismissed) return null;

  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? TriangleAlert
        : tone === 'danger'
          ? AlertCircle
          : Info;

  const palette = TONE_MAP[tone];
  const isSolid = variant === 'solid';
  const style: React.CSSProperties =
    variant === 'outline'
      ? { backgroundColor: 'var(--uie-bg-surface)', borderColor: palette.border }
      : variant === 'left-accent'
        ? {
            backgroundColor: palette.bg,
            borderColor: 'var(--uie-border-subtle)',
            borderLeftWidth: '4px',
            borderLeftColor: palette.border,
          }
        : isSolid
          ? { backgroundColor: palette.solidBg, borderColor: palette.solidBg, color: palette.solidFg }
          : { backgroundColor: palette.bg, borderColor: palette.border };

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      data-alert-variant={variant}
      style={style}
      className={`flex flex-col gap-2 p-3 ${
        variant === 'banner' ? 'rounded-none border-x-0' : 'rounded-[var(--uie-radius-md)]'
      } border text-sm ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <Icon
            className="w-4 h-4 mt-0.5 shrink-0"
            style={{ color: isSolid ? palette.solidFg : palette.fg }}
          />
          <div className="min-w-0 flex-1">
            {title && (
              <div
                className={`font-semibold ${
                  isSolid ? 'text-current' : 'text-[var(--uie-text-primary)]'
                }`}
              >
                {title}
              </div>
            )}
            <div className={isSolid ? 'text-current opacity-95' : 'text-[var(--uie-text-secondary)]'}>
              {message}
            </div>

            {details && (
              <div className="mt-1.5">
                <EngineButton
                  aria-expanded={detailsOpen}
                  onClick={() => setDetailsOpen((p) => !p)}
                  className="inline-flex items-center gap-1 text-xs font-semibold underline opacity-90"
                >
                  {detailsOpen ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  <span>{detailsOpen ? 'Hide details' : 'View details'}</span>
                </EngineButton>
                {detailsOpen && (
                  <div className="mt-1.5 p-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-surface)]/80 text-xs text-[var(--uie-text-primary)] border border-[var(--uie-border-subtle)]">
                    {details}
                  </div>
                )}
              </div>
            )}

            {actions && actions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {actions.map((act) => (
                  <Button
                    key={act.id}
                    size="xs"
                    variant={isSolid ? 'outline' : 'soft'}
                    intent={act.intent ?? 'primary'}
                    onClick={act.onClick}
                  >
                    {act.label}
                  </Button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {action}
          {dismissible && (
            <EngineButton
              aria-label="Dismiss alert"
              onClick={handleDismiss}
              className="p-0.5 rounded hover:bg-black/10 opacity-75 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </EngineButton>
          )}
        </div>
      </div>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center text-center py-10 px-4 rounded-[var(--uie-radius-md)] border border-dashed border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)]">
    <Info className="w-7 h-7 text-[var(--uie-text-muted)] mb-2" />
    <div className="text-sm font-semibold text-[var(--uie-text-primary)]">{title}</div>
    {description && (
      <p className="text-xs text-[var(--uie-text-secondary)] mt-1 max-w-md">{description}</p>
    )}
    {actionLabel && onAction && (
      <Button size="sm" className="mt-3" onClick={onAction}>
        {actionLabel}
      </Button>
    )}
  </div>
);

export const PermissionDeniedState: React.FC<{ message?: string }> = ({
  message = 'You do not have permission to view or edit this resource.',
}) => (
  <div className="flex items-center gap-3 p-4 rounded-[var(--uie-radius-md)] border border-[var(--uie-warning)] bg-[var(--uie-warning-soft)] text-sm">
    <ShieldAlert className="w-5 h-5 text-[var(--uie-warning)] shrink-0" />
    <span className="text-[var(--uie-text-primary)]">{message}</span>
  </div>
);

export const ProgressBar: React.FC<{ value: number; label?: string }> = ({ value, label }) => {
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div className="w-full space-y-1">
      {label && (
        <div className="flex justify-between text-xs text-[var(--uie-text-secondary)]">
          <span>{label}</span>
          <span className="font-mono">{pct}%</span>
        </div>
      )}
      <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
        <div
          className="h-full transition-all duration-150 bg-[var(--uie-accent-primary)]"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};

import React from 'react';
import { AlertCircle, CheckCircle2, Info, ShieldAlert, TriangleAlert } from 'lucide-react';
import { Button } from './Button';

export const Alert: React.FC<{
  tone?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  message: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ tone = 'info', title, message, action, className = '' }) => {
  const Icon =
    tone === 'success'
      ? CheckCircle2
      : tone === 'warning'
        ? TriangleAlert
        : tone === 'danger'
          ? AlertCircle
          : Info;

  const palette = {
    info: { bg: 'var(--uie-info-soft)', border: 'var(--uie-info)', fg: 'var(--uie-info)' },
    success: { bg: 'var(--uie-success-soft)', border: 'var(--uie-success)', fg: 'var(--uie-success)' },
    warning: { bg: 'var(--uie-warning-soft)', border: 'var(--uie-warning)', fg: 'var(--uie-warning)' },
    danger: { bg: 'var(--uie-danger-soft)', border: 'var(--uie-danger)', fg: 'var(--uie-danger)' },
  }[tone];

  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      style={{ backgroundColor: palette.bg, borderColor: palette.border }}
      className={`flex items-start justify-between gap-3 p-3 rounded-[var(--uie-radius-md)] border text-sm ${className}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className="w-4 h-4 mt-0.5 shrink-0" style={{ color: palette.fg }} />
        <div>
          {title && <div className="font-semibold text-[var(--uie-text-primary)]">{title}</div>}
          <div className="text-[var(--uie-text-secondary)]">{message}</div>
        </div>
      </div>
      {action}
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
    {description && <p className="text-xs text-[var(--uie-text-secondary)] mt-1 max-w-md">{description}</p>}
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

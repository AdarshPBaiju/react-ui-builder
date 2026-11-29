import React, { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useUIControl } from '../providers/UIControlProvider';
import { EngineButton } from './Button';

export const Card: React.FC<{
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, subtitle, headerActions, children, className = '' }) => {
  const { resolved } = useUIControl();
  const surfaceClass = `uie-surface-${resolved.components.cardSurface}`;

  return (
    <section className={`${surfaceClass} p-[var(--uie-space-md)] ${className}`}>
      {(title || subtitle || headerActions) && (
        <header className="flex items-start justify-between gap-3 mb-3 pb-2.5 border-b border-[var(--uie-border-subtle)]">
          <div>
            {title && <h3 className="text-sm font-semibold text-[var(--uie-text-primary)]">{title}</h3>}
            {subtitle && <p className="text-xs text-[var(--uie-text-secondary)] mt-0.5">{subtitle}</p>}
          </div>
          {headerActions && <div className="flex items-center gap-2">{headerActions}</div>}
        </header>
      )}
      {children}
    </section>
  );
};

export const Collapsible: React.FC<{
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, subtitle, badge, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-[var(--uie-border-subtle)] rounded-[var(--uie-radius-md)] bg-[var(--uie-bg-surface)]">
      <EngineButton
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[var(--uie-bg-subtle)] transition-colors"
      >
        <div className="flex items-center gap-2">
          {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          <div>
            <div className="text-sm font-semibold text-[var(--uie-text-primary)]">{title}</div>
            {subtitle && <div className="text-xs text-[var(--uie-text-secondary)]">{subtitle}</div>}
          </div>
        </div>
        {badge}
      </EngineButton>
      {open && <div className="p-4 pt-2 border-t border-[var(--uie-border-subtle)]">{children}</div>}
    </div>
  );
};

export const Divider: React.FC<{ label?: string }> = ({ label }) => (
  <div className="flex items-center gap-3 my-2">
    <div className="h-px flex-1 bg-[var(--uie-border-subtle)]" />
    {label && <span className="text-xs font-medium text-[var(--uie-text-muted)] uppercase tracking-wider">{label}</span>}
    <div className="h-px flex-1 bg-[var(--uie-border-subtle)]" />
  </div>
);

import React, { useId, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useUIControl } from '../providers/UIControlProvider';
import { EngineButton } from './Button';
import type { AccordionAppearance } from '../../core/schemas/form.schema';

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

export interface CollapsibleProps {
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  collapsible?: boolean;
  appearance?: AccordionAppearance;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

export const Collapsible: React.FC<CollapsibleProps> = ({
  title, subtitle, badge, defaultOpen = true, open: controlledOpen,
  onOpenChange, collapsible = true, appearance = {}, className = '', style, children,
}) => {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const open = !collapsible || (controlledOpen ?? internalOpen);
  const id = useId();
  const headerId = `${id}-header`;
  const contentId = `${id}-content`;
  const variables = {
    '--uie-accordion-radius': appearance.radius,
    '--uie-accordion-header-padding': appearance.headerPadding,
    '--uie-accordion-content-padding': appearance.contentPadding,
    '--uie-accordion-background': appearance.background,
    '--uie-accordion-hover': appearance.hoverBackground,
    '--uie-accordion-border': appearance.borderColor,
    ...style,
  } as React.CSSProperties;
  return (
    <section className={`uie-collapsible ${appearance.className ?? ''} ${className}`} style={variables} data-open={open}>
      <EngineButton
        id={headerId}
        aria-expanded={open}
        aria-controls={contentId}
        aria-disabled={!collapsible || undefined}
        onClick={() => {
          if (!collapsible) return;
          setInternalOpen(!open);
          onOpenChange?.(!open);
        }}
        className={`uie-collapsible-trigger w-full flex items-center gap-3 text-left transition-colors ${appearance.headerClassName ?? ''}`}
      >
        {collapsible && appearance.indicatorPosition !== 'end' && (
          open ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-[var(--uie-text-primary)] break-words">{title}</span>
          {subtitle && <span className="block text-xs text-[var(--uie-text-secondary)]">{subtitle}</span>}
        </span>
        {badge && <span className="shrink-0">{badge}</span>}
        {collapsible && appearance.indicatorPosition === 'end' && (
          open ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />
        )}
      </EngineButton>
      {open && <div id={contentId} aria-labelledby={headerId} className={`uie-collapsible-content ${appearance.contentClassName ?? ''}`}>{children}</div>}
    </section>
  );
};

export const Divider: React.FC<{ label?: string }> = ({ label }) => (
  <div className="flex items-center gap-3 my-2">
    <div className="h-px flex-1 bg-[var(--uie-border-subtle)]" />
    {label && <span className="text-xs font-medium text-[var(--uie-text-muted)] uppercase tracking-wider">{label}</span>}
    <div className="h-px flex-1 bg-[var(--uie-border-subtle)]" />
  </div>
);

import React, { useEffect, useRef, useState } from 'react';
import { Bolt, ChevronDown, ChevronRight, FileCheck2, Receipt, UserPlus } from 'lucide-react';
import { AnchoredPopover, isInsideFloatingPanel } from '../../../ui-engine/react/primitives/AnchoredPopover';

export type NexusQuickActionId = 'batch-invoices' | 'invite-partner' | 'run-diagnostics';

export interface NexusQuickAction {
  id: NexusQuickActionId;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  tone: 'primary' | 'success' | 'warning';
}

export const NEXUS_QUICK_ACTIONS: NexusQuickAction[] = [
  {
    id: 'batch-invoices',
    label: 'Generate Batch Invoices',
    subtitle: 'Cycle closing in 3 business days',
    icon: <Receipt className="w-4 h-4" />,
    tone: 'primary',
  },
  {
    id: 'invite-partner',
    label: 'Invite Partner Admin',
    subtitle: 'SSO and hardware token enforced',
    icon: <UserPlus className="w-4 h-4" />,
    tone: 'success',
  },
  {
    id: 'run-diagnostics',
    label: 'Run System Diagnostics',
    subtitle: 'Full database consistency validation',
    icon: <FileCheck2 className="w-4 h-4" />,
    tone: 'warning',
  },
];

const TONE_STYLE: Record<NexusQuickAction['tone'], { background: string; color: string }> = {
  primary: { background: 'var(--uie-accent-soft)', color: 'var(--uie-accent-primary)' },
  success: { background: 'var(--uie-success-soft)', color: 'var(--uie-success)' },
  warning: { background: 'var(--uie-warning-soft)', color: 'var(--uie-warning)' },
};

/**
 * Apex header quick-actions launcher: one click from any workspace page to the
 * three operational flows (batch invoicing, partner provisioning, diagnostics).
 * Rendered in the navbar but laid out via AnchoredPopover, so it flips above
 * the button and never widens the header.
 */
export const QuickActionsMenu: React.FC<{
  onRun: (actionId: NexusQuickActionId) => void;
  className?: string;
}> = ({ onRun, className = '' }) => {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target;
      if (anchorRef.current?.contains(target as Node)) return;
      if (isInsideFloatingPanel(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className={`relative ${className}`}>
      <button
        ref={anchorRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((next) => !next)}
        className="uie-focusable inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[11px] font-semibold text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] transition-colors cursor-pointer"
      >
        <Bolt className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />
        <span className="hidden sm:inline">Quick actions</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[var(--uie-text-muted)] transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnchoredPopover
        open={open}
        anchorRef={anchorRef}
        align="end"
        gap={6}
        minWidthPx={300}
        maxHeight={360}
        className="uie-dropdown-panel p-1.5"
        role="menu"
        aria-label="Quick actions"
      >
        <div className="px-2 pt-1 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)]">
          Executive controls
        </div>
        {NEXUS_QUICK_ACTIONS.map((action) => (
          <button
            key={action.id}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onRun(action.id);
            }}
            className="uie-focusable w-full flex items-center justify-between gap-2 p-2 rounded-[var(--uie-radius-sm)] text-left cursor-pointer hover:bg-[var(--uie-bg-hover)] transition-colors group"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-7 h-7 rounded-[var(--uie-radius-sm)] flex items-center justify-center shrink-0"
                style={TONE_STYLE[action.tone]}
              >
                {action.icon}
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-[var(--uie-text-primary)] truncate">
                  {action.label}
                </span>
                <span className="block text-[10px] text-[var(--uie-text-muted)] truncate">{action.subtitle}</span>
              </span>
            </span>
            <ChevronRight className="w-4 h-4 shrink-0 text-[var(--uie-text-muted)] group-hover:text-[var(--uie-text-primary)]" />
          </button>
        ))}
      </AnchoredPopover>
    </div>
  );
};

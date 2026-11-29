import React, { useRef, useState } from 'react';
import { MoreHorizontal } from 'lucide-react';
import { partitionOverflowActions } from '../../core/engines/layout-engine/layout-solver';
import { useContainerWidth } from '../hooks/useFormEngine';
import { Button, EngineButton, type ButtonIntent, type ButtonVariant } from './Button';

export interface ToolbarActionItem {
  id: string;
  label: string;
  priority?: 1 | 2 | 3;
  intent?: ButtonIntent;
  variant?: ButtonVariant;
  icon?: React.ReactNode;
  shortcut?: string;
  disabled?: boolean;
  onClick: () => void;
}

export const ActionToolbar: React.FC<{
  actions: ToolbarActionItem[];
  className?: string;
}> = ({ actions, className = '' }) => {
  const ref = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(ref, 800);
  const [moreOpen, setMoreOpen] = useState(false);
  const { visible, overflow } = partitionOverflowActions(actions, width, 125);

  return (
    <div ref={ref} className={`relative flex items-center gap-2 ${className}`}>
      {visible.map((act) => (
        <Button
          key={act.id}
          intent={act.intent ?? 'neutral'}
          variant={act.variant ?? 'outline'}
          size="sm"
          leftIcon={act.icon}
          shortcut={act.shortcut}
          disabled={act.disabled}
          onClick={act.onClick}
        >
          {act.label}
        </Button>
      ))}

      {overflow.length > 0 && (
        <div className="relative">
          <Button
            variant="outline"
            intent="neutral"
            size="sm"
            aria-label="More actions"
            onClick={() => setMoreOpen((o) => !o)}
            leftIcon={<MoreHorizontal className="w-4 h-4" />}
          >
            More
          </Button>
          {moreOpen && (
            <div
              role="menu"
              className="absolute right-0 top-full mt-1 z-50 min-w-[180px] py-1 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)]"
            >
              {overflow.map((act) => (
                <EngineButton
                  key={act.id}
                  role="menuitem"
                  disabled={act.disabled}
                  onClick={() => {
                    setMoreOpen(false);
                    act.onClick();
                  }}
                  className="w-full text-left px-3 py-1.5 text-sm text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] disabled:opacity-50 flex items-center gap-2"
                >
                  {act.icon}
                  <span>{act.label}</span>
                </EngineButton>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

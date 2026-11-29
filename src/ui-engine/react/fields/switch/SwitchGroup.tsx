import React from 'react';
import { resolveSwitchGroupSummary } from '../../../core/engines/selection-engine/switch-engine';
import { Badge } from '../../primitives/BadgeAvatar';
import { SwitchField, type SwitchFieldProps } from './SwitchField';

export interface SwitchGroupItem {
  key: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  intent?: SwitchFieldProps['intent'];
}

export interface SwitchGroupProps {
  title: string;
  description?: string;
  masterEnabled: boolean;
  onMasterChange: (nextEnabled: boolean) => void;
  values: Record<string, boolean>;
  onChildChange: (key: string, nextChecked: boolean, nextAll: Record<string, boolean>) => void;
  items: SwitchGroupItem[];
  behavior?: 'soft-suspend' | 'cascade-off';
  className?: string;
}

export const SwitchGroup: React.FC<SwitchGroupProps> = ({
  title,
  description,
  masterEnabled,
  onMasterChange,
  values,
  onChildChange,
  items,
  behavior = 'soft-suspend',
  className = '',
}) => {
  const summary = resolveSwitchGroupSummary(masterEnabled, values, behavior);

  return (
    <div
      className={`rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[var(--uie-bg-subtle)]/70 border-b border-[var(--uie-border-subtle)]">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-bold text-[var(--uie-text-primary)] truncate">{title}</h4>
            <Badge tone={summary.activeCount > 0 ? 'primary' : 'neutral'}>
              {summary.activeCount} / {summary.totalCount} enabled
            </Badge>
          </div>
          {description && (
            <p className="text-xs text-[var(--uie-text-secondary)] mt-0.5">{description}</p>
          )}
        </div>

        <SwitchField
          label={title}
          checked={masterEnabled}
          onChange={(next) => {
            const flag = Boolean(next);
            onMasterChange(flag);
            if (!flag && behavior === 'cascade-off') {
              const cleared: Record<string, boolean> = {};
              for (const k of Object.keys(values)) cleared[k] = false;
              items.forEach((it) => onChildChange(it.key, false, cleared));
            }
          }}
        />
      </div>

      <div className="divide-y divide-[var(--uie-border-subtle)] p-2 space-y-1.5">
        {items.map((item) => {
          const eff = summary.effectiveChildren[item.key] ?? { checked: false, suspended: false };
          return (
            <div
              key={item.key}
              className={`transition-opacity ${eff.suspended ? 'opacity-55' : 'opacity-100'}`}
            >
              <SwitchField
                variant="setting-row"
                size="sm"
                intent={item.intent ?? 'primary'}
                icon={item.icon}
                label={item.label}
                description={item.description}
                checked={eff.checked}
                disabled={eff.suspended || (!masterEnabled && behavior === 'cascade-off')}
                disabledReason={
                  !masterEnabled ? `Enable ${title} master switch to modify` : undefined
                }
                onChange={(next) => {
                  const flag = Boolean(next);
                  onChildChange(item.key, flag, { ...values, [item.key]: flag });
                }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

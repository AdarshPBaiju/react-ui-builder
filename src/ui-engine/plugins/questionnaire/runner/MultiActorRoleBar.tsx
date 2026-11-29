import React from 'react';
import { Eye, Users } from 'lucide-react';
import { Badge } from '../../../react/primitives/BadgeAvatar';
import { EngineButton } from '../../../react/primitives/Button';

export interface MultiActorRoleBarProps {
  roles: string[];
  activeRole: string;
  onSelectRole: (role: string) => void;
  anonymityMode?: 'identified' | 'confidential' | 'anonymous';
}

export const MultiActorRoleBar: React.FC<MultiActorRoleBarProps> = ({
  roles,
  activeRole,
  onSelectRole,
  anonymityMode,
}) => {
  if (roles.length === 0 && !anonymityMode) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/60 text-xs">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="inline-flex items-center gap-1 font-semibold text-[var(--uie-text-secondary)] mr-1">
          <Users className="w-3.5 h-3.5" /> Actor View:
        </span>
        <EngineButton
          aria-pressed={activeRole === 'all'}
          onClick={() => onSelectRole('all')}
          className={`px-2 py-0.5 rounded-[var(--uie-radius-pill)] text-[11px] font-semibold ${
            activeRole === 'all'
              ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
              : 'bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] border border-[var(--uie-border-subtle)]'
          }`}
        >
          All Actors
        </EngineButton>
        {roles.map((r) => (
          <EngineButton
            key={r}
            aria-pressed={activeRole === r}
            onClick={() => onSelectRole(r)}
            className={`px-2 py-0.5 rounded-[var(--uie-radius-pill)] text-[11px] font-semibold capitalize ${
              activeRole === r
                ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                : 'bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] border border-[var(--uie-border-subtle)]'
            }`}
          >
            {r}
          </EngineButton>
        ))}
      </div>

      {anonymityMode && anonymityMode !== 'identified' && (
        <Badge tone="info" variant="soft">
          <span className="inline-flex items-center gap-1">
            <Eye className="w-3 h-3" />
            {anonymityMode === 'anonymous' ? 'Anonymous + k-Guard' : 'Manager-Blind'}
          </span>
        </Badge>
      )}
    </div>
  );
};

import React from 'react';
import { Lock, Unlock } from 'lucide-react';
import {
  computeTimeDuration,
  fromMinutesOfDay,
  parseFlexibleTime,
  toMinutesOfDay,
} from '../../../core/engines/temporal-engine/time-ux';
import { Badge } from '../../primitives/BadgeAvatar';
import { EngineButton } from '../../primitives/Button';

export interface TimeRangeDurationBarProps {
  startTime: string;
  endTime: string;
  allowOvernight?: boolean;
  durationLocked?: boolean;
  onToggleDurationLock?: () => void;
  durationPresetsMinutes?: number[];
  onApplyDuration: (nextEndTime24: string) => void;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export const TimeRangeDurationBar: React.FC<TimeRangeDurationBarProps> = ({
  startTime,
  endTime,
  allowOvernight = true,
  durationLocked = false,
  onToggleDurationLock,
  durationPresetsMinutes = [15, 30, 45, 60, 120, 480],
  onApplyDuration,
}) => {
  const startParts = parseFlexibleTime(startTime);
  const endParts = parseFlexibleTime(endTime);
  const duration =
    startParts && endParts ? computeTimeDuration(startParts, endParts, allowOvernight) : null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1.5 text-[11px]">
      <div className="flex flex-wrap items-center gap-1">
        {durationPresetsMinutes.map((mins) => {
          const label = mins >= 60 ? `${mins / 60}h` : `${mins}m`;
          const active = duration?.totalMinutes === mins;
          return (
            <EngineButton
              key={mins}
              disabled={!startParts}
              onClick={() => {
                if (!startParts) return;
                const nextEnd = fromMinutesOfDay(toMinutesOfDay(startParts) + mins);
                onApplyDuration(`${pad2(nextEnd.hours)}:${pad2(nextEnd.minutes)}`);
              }}
              className={`px-1.5 py-0.5 rounded-[var(--uie-radius-sm)] font-mono font-semibold transition-colors ${
                active
                  ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                  : 'bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-accent-soft)] text-[var(--uie-text-secondary)]'
              } disabled:opacity-45`}
            >
              {label}
            </EngineButton>
          );
        })}
      </div>

      <div className="flex items-center gap-1.5">
        {duration && (
          <Badge tone={duration.isOvernight ? 'warning' : 'info'}>
            {duration.label}
          </Badge>
        )}
        {onToggleDurationLock && (
          <EngineButton
            aria-label="Lock duration when start moves"
            aria-pressed={durationLocked}
            onClick={onToggleDurationLock}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--uie-radius-sm)] border text-[10px] font-semibold ${
              durationLocked
                ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-muted)]'
            }`}
          >
            {durationLocked ? <Lock className="w-2.5 h-2.5" /> : <Unlock className="w-2.5 h-2.5" />}
            <span>Lock</span>
          </EngineButton>
        )}
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Lock, LogOut } from 'lucide-react';
import { Button } from '../../../ui-engine/react/primitives/Button';
import { EngineCheckbox } from '../../../ui-engine/react/primitives/EngineInput';
import { StyledSelect } from '../../../ui-engine/react/primitives/StyledSelect';
import { ROLES } from '../modules';

export type ShiftStatus = 'none' | 'active' | 'break';

export const UserMenuPanel: React.FC<{
  shiftStatus: ShiftStatus;
  shiftTimerLabel?: string;
  onShiftStatusChange: (status: ShiftStatus) => void;
  roleId: string;
  onRoleChange: (roleId: string) => void;
  privacyMask: boolean;
  onPrivacyMaskChange: (masked: boolean) => void;
  onLock: () => void;
  onSignOut?: () => void;
}> = ({
  shiftStatus,
  shiftTimerLabel,
  onShiftStatusChange,
  roleId,
  onRoleChange,
  privacyMask,
  onPrivacyMaskChange,
  onLock,
  onSignOut,
}) => {
  const [shiftSecs, setShiftSecs] = useState(0);

  useEffect(() => {
    if (shiftStatus === 'none') {
      setShiftSecs(0);
      return;
    }
    if (shiftStatus !== 'active') return;
    const t = setInterval(() => setShiftSecs((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [shiftStatus]);

  const formattedShiftTimer =
    shiftTimerLabel ??
    `${String(Math.floor(shiftSecs / 3600)).padStart(2, '0')}:${String(
      Math.floor((shiftSecs % 3600) / 60)
    ).padStart(2, '0')}:${String(shiftSecs % 60).padStart(2, '0')}`;

  return (
  <div className="space-y-3 text-xs">
    <div>
      <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[var(--uie-text-muted)] mb-1">
        <span>Shift Status</span>
        <span className="font-mono tabular-nums">{formattedShiftTimer}</span>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {(['none', 'active', 'break'] as const).map((st) => (
          <Button
            key={st}
            size="xs"
            variant={shiftStatus === st ? 'solid' : 'outline'}
            intent={shiftStatus === st ? 'primary' : 'neutral'}
            onClick={() => onShiftStatusChange(st)}
          >
            {st === 'none' ? 'No Shift' : st === 'active' ? 'On Shift' : 'Break'}
          </Button>
        ))}
      </div>
    </div>
    <div>
      <div className="text-[10px] font-bold uppercase text-[var(--uie-text-muted)] mb-1">Role Perspective</div>
      <StyledSelect
        ariaLabel="Role perspective"
        size="sm"
        value={roleId}
        onChange={onRoleChange}
        options={ROLES.map((r) => ({ value: r.id, label: r.title }))}
      />
    </div>
    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--uie-border-subtle)]">
      <EngineCheckbox
        checked={privacyMask}
        onChange={onPrivacyMaskChange}
        label={<span className="font-semibold">Mask PHI Privacy</span>}
        className="w-full"
      />
    </div>
    <div className="grid grid-cols-2 gap-1.5">
      <Button
        size="xs"
        variant="soft"
        intent="danger"
        leftIcon={<Lock className="w-3 h-3" />}
        className="w-full"
        onClick={onLock}
      >
        Lock Screen
      </Button>
      {onSignOut && (
        <Button
          size="xs"
          variant="outline"
          intent="neutral"
          leftIcon={<LogOut className="w-3 h-3" />}
          className="w-full"
          onClick={onSignOut}
        >
          Sign Out
        </Button>
      )}
    </div>
  </div>
  );
};

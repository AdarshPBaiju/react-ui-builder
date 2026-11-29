import React, { useState } from 'react';
import { LockOpen } from 'lucide-react';
import { Button } from '../../../ui-engine/react/primitives/Button';
import { EngineInput } from '../../../ui-engine/react/primitives/EngineInput';

export const LockScreen: React.FC<{ open: boolean; userName: string; onUnlock: () => void }> = ({
  open,
  userName,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState(false);

  if (!open) return null;

  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[120] bg-[#051614]/95 backdrop-blur-xl flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-2xl bg-[#082420] border border-white/15 p-6 text-center text-white space-y-4">
        <div className="text-xs font-bold uppercase tracking-widest text-teal-300">Yafei Session Locked</div>
        <div className="text-lg font-bold">{userName}</div>
        <p className="text-xs text-white/70">Enter 4-digit PIN (1234) or unlock below</p>
        <EngineInput
          size="lg"
          type="password"
          maxLength={4}
          value={pin}
          onChange={(e) => {
            const v = e.target.value;
            setPin(v);
            setPinError(false);
            if (v === '1234') {
              setPin('');
              onUnlock();
            } else if (v.length === 4) {
              setPinError(true);
            }
          }}
          placeholder="• • • •"
          wrapperClassName="!bg-black/30 !border-white/25"
          className="h-11 text-center font-mono text-lg tracking-[0.5em] text-white"
        />
        {pinError && <div className="text-xs text-rose-400">Incorrect PIN. Try 1234.</div>}
        <Button
          className="w-full"
          leftIcon={<LockOpen className="w-4 h-4" />}
          onClick={() => {
            setPin('');
            setPinError(false);
            onUnlock();
          }}
        >
          1-Click Unlock
        </Button>
      </div>
    </div>
  );
};

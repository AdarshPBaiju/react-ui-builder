import React, { useState } from 'react';
import { Activity, X } from 'lucide-react';
import { useUIControl } from '../react/providers/UIControlProvider';
import { Badge } from '../react/primitives/BadgeAvatar';
import { Button, IconButton } from '../react/primitives/Button';

export const EngineDevTools: React.FC<{
  waterfall?: Array<{ id: string; method: string; url: string; durationMs: number; cacheState: string }>;
  onSimulateSlowNetwork?: (slow: boolean) => void;
}> = ({ waterfall = [], onSimulateSlowNetwork }) => {
  const { config, resolvedThemeMode, breakpoint } = useUIControl();
  const [open, setOpen] = useState(false);
  const [slow3g, setSlow3g] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="uie-no-print fixed bottom-4 left-4 z-50 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono font-semibold bg-[var(--uie-text-primary)] text-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-lg)] cursor-pointer"
      >
        <Activity className="w-3.5 h-3.5" />
        DevTools
      </button>
    );
  }

  return (
    <div className="uie-no-print fixed bottom-4 left-4 z-[95] w-96 max-w-[92vw] rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] p-3 text-xs space-y-2.5">
      <div className="flex items-center justify-between border-b border-[var(--uie-border-subtle)] pb-2">
        <span className="font-bold flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />
          Engine DevTools
        </span>
        <IconButton ariaLabel="Close DevTools" size="xs" variant="ghost" intent="neutral" icon={<X className="w-3.5 h-3.5" />} onClick={() => setOpen(false)} />
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge tone="primary">Preset: {config.activePreset}</Badge>
        <Badge tone="neutral">Mode: {resolvedThemeMode}</Badge>
        <Badge tone="info">BP: {breakpoint}</Badge>
      </div>

      {onSimulateSlowNetwork && (
        <Button
          size="xs"
          variant={slow3g ? 'solid' : 'outline'}
          intent={slow3g ? 'warning' : 'neutral'}
          onClick={() => {
            const next = !slow3g;
            setSlow3g(next);
            onSimulateSlowNetwork(next);
          }}
        >
          {slow3g ? 'Slow 3G / Force Skeleton: ON' : 'Simulate Slow 3G / Force Skeleton'}
        </Button>
      )}

      <div className="space-y-1 max-h-36 overflow-y-auto">
        <div className="font-semibold text-[var(--uie-text-secondary)]">API Waterfall ({waterfall.length})</div>
        {waterfall.length === 0 ? (
          <div className="text-[var(--uie-text-muted)]">No live BE calls recorded yet (FE mode active).</div>
        ) : (
          waterfall.map((w) => (
            <div key={w.id} className="flex justify-between font-mono text-[11px]">
              <span>
                {w.method} {w.url}
              </span>
              <span>
                {w.cacheState} · {w.durationMs}ms
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

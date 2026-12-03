import React from 'react';
import { Contrast, Monitor, Moon, Sparkles, Sun } from 'lucide-react';
import type { ThemeMode } from '../../core/engines/control-engine/types';
import { EngineButton } from '../primitives/Button';
import { Tooltip } from '../primitives/PopoverTooltip';
import { useUIControl } from '../providers/UIControlProvider';
import {
  getAllowedThemeModes,
  themeChangerVisibleIn,
  themeModeLabel,
} from './theme-modes';

const MODE_ICON_ORDER: ThemeMode[] = ['system', 'light', 'dark', 'dark-oled', 'dim', 'high-contrast-light', 'high-contrast-dark'];

function getModeIcon(mode: ThemeMode) {
  if (mode === 'system') return Monitor;
  if (mode === 'light') return Sun;
  if (mode === 'dark') return Moon;
  if (mode === 'high-contrast-light' || mode === 'high-contrast-dark') return Contrast;
  return Sparkles;
}

/**
 * Instant 1-click theme switcher:
 * - 'segmented' (default): inline System | Light | Dark pill bar
 * - 'icon': compact 32x32 toggle button that cycles allowed modes (prevents navbar overflow below 1100px)
 */
export const ThemeModeToggle: React.FC<{
  compact?: boolean;
  variant?: 'segmented' | 'icon';
}> = ({ compact = false, variant = 'segmented' }) => {
  const { themeMode, resolved, resolvedThemeMode, setThemeMode } = useUIControl();

  const picker = resolved.theme.picker;
  const visible = themeChangerVisibleIn(picker.surface, 'navbar');
  if (!visible) return null;

  const allowedModes = getAllowedThemeModes(picker.modes).sort(
    (a, b) => MODE_ICON_ORDER.indexOf(a.id) - MODE_ICON_ORDER.indexOf(b.id)
  );

  if (variant === 'icon') {
    const curIdx = allowedModes.findIndex((m) => m.id === themeMode);
    const current = allowedModes[curIdx === -1 ? 0 : curIdx] ?? allowedModes[0];
    const next = allowedModes[(curIdx + 1) % allowedModes.length] ?? allowedModes[0];
    const Icon = getModeIcon(resolvedThemeMode === 'dark' ? 'dark' : resolvedThemeMode === 'light' ? 'light' : current.id);
    const tooltipLabel = `Theme: ${current.short}${
      themeMode === 'system' ? ` (${themeModeLabel(resolvedThemeMode)})` : ''
    }`;

    return (
      <Tooltip
        side="bottom"
        content={tooltipLabel}
        description={`Click to switch to ${next.short}`}
      >
        <EngineButton
          aria-label={`Switch theme mode (${current.short})`}
          onClick={() => setThemeMode(next.id)}
          className="inline-flex items-center justify-center w-8 h-8 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] transition-colors shrink-0"
        >
          <Icon className="w-4 h-4 text-[var(--uie-accent-primary)]" />
        </EngineButton>
      </Tooltip>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Theme mode"
      className="inline-flex items-center p-0.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] gap-0.5"
    >
      {allowedModes.map((m) => {
        const active = themeMode === m.id;
        const Icon = getModeIcon(m.id);
        const titleText =
          m.id === 'system'
            ? `Match System (currently ${themeModeLabel(resolvedThemeMode)})`
            : m.label;

        return (
          <EngineButton
            key={m.id}
            role="radio"
            aria-checked={active}
            aria-label={m.short}
            title={titleText}
            onClick={() => setThemeMode(m.id)}
            className={`inline-flex items-center justify-center gap-1 h-7 px-2 rounded-[calc(var(--uie-radius-sm)-2px)] text-[11px] leading-none transition-colors transition-shadow duration-150 ${
              active
                ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] font-semibold shadow-[var(--uie-shadow-sm)] border border-[var(--uie-border-subtle)]'
                : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]/60 font-medium border border-transparent'
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className={compact ? 'hidden sm:inline' : 'inline'}>{m.short}</span>
          </EngineButton>
        );
      })}
    </div>
  );
};

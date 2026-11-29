import type { ThemeChangerSurface, ThemeMode } from '../../core/engines/control-engine/types';

export interface ThemeModeMeta {
  id: ThemeMode;
  label: string;
  short: string;
}

export const THEME_MODES: ThemeModeMeta[] = [
  { id: 'light', label: 'Light Daylight', short: 'Light' },
  { id: 'dark', label: 'Dark Obsidian', short: 'Dark' },
  { id: 'dark-oled', label: 'OLED Pure Black', short: 'OLED' },
  { id: 'dim', label: 'Twilight Dim', short: 'Dim' },
  { id: 'high-contrast-light', label: 'High Contrast Light', short: 'HC Light' },
  { id: 'high-contrast-dark', label: 'High Contrast Dark', short: 'HC Dark' },
  { id: 'system', label: 'Match System', short: 'System' },
];

/** Modes offered to the user, restricted to the developer-chosen allowlist when one is set. */
export function getAllowedThemeModes(allowed?: ThemeMode[]): ThemeModeMeta[] {
  if (!allowed || allowed.length === 0) return THEME_MODES;
  const enabled = new Set(allowed);
  return THEME_MODES.filter((m) => enabled.has(m.id));
}

export function themeModeLabel(mode: ThemeMode): string {
  return THEME_MODES.find((m) => m.id === mode)?.short ?? mode;
}

export function isLightThemeMode(mode: ThemeMode): boolean {
  return mode === 'light' || mode === 'high-contrast-light';
}

/** Where the theme changer should be rendered; falls back to 'both' for configs without the new keys. */
export function resolveThemeChangerSurface(surface?: ThemeChangerSurface): ThemeChangerSurface {
  return surface ?? 'both';
}

export function themeChangerVisibleIn(surface: ThemeChangerSurface | undefined, area: 'navbar' | 'drawer'): boolean {
  const resolved = resolveThemeChangerSurface(surface);
  return resolved === 'both' || resolved === area;
}

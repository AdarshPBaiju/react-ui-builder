import { compileColorTokens, type ResolvedThemeMode } from '../color-engine/scale-generator';
import { UI_PRESETS } from './presets';
import type { BreakpointName, DeepPartial, UIControlConfig, UIControlSlice } from './types';

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function deepMerge<T extends Record<string, any>>(base: T, ...overrides: Array<DeepPartial<T> | undefined>): T {
  const result: Record<string, any> = { ...base };
  for (const override of overrides) {
    if (!override) continue;
    for (const [key, value] of Object.entries(override)) {
      if (value === undefined) continue;
      if (isPlainObject(value) && isPlainObject(result[key])) {
        result[key] = deepMerge(result[key], value as Record<string, any>);
      } else {
        result[key] = value;
      }
    }
  }
  return result as T;
}

export interface ResolveUIOptions {
  breakpoint?: BreakpointName;
  pageId?: string;
  componentKey?: string;
  runtimeOverrides?: DeepPartial<UIControlConfig>;
  resolvedThemeMode?: ResolvedThemeMode;
}

/**
 * Deterministic UIControl cascade resolver:
 * base -> preset -> modeOverrides -> breakpointOverrides -> pageOverrides -> componentOverrides -> runtimeOverrides
 */
export function resolveUIControl(
  config: UIControlConfig,
  options: ResolveUIOptions = {}
): UIControlSlice {
  const mergedTop = deepMerge(config, options.runtimeOverrides);
  const presetLayer =
    mergedTop.activePreset !== 'custom' ? UI_PRESETS[mergedTop.activePreset] : undefined;
  const modeLayer = mergedTop.modeOverrides?.[mergedTop.activeMode];
  const bpLayer = options.breakpoint ? mergedTop.breakpointOverrides?.[options.breakpoint] : undefined;
  const pageLayer = options.pageId ? mergedTop.pageOverrides?.[options.pageId] : undefined;
  const compLayer = options.componentKey ? mergedTop.componentOverrides?.[options.componentKey] : undefined;

  return deepMerge<UIControlSlice>(
    mergedTop,
    presetLayer,
    modeLayer,
    bpLayer,
    pageLayer,
    compLayer,
    options.runtimeOverrides
  );
}

const RADIUS_MAP = {
  none: { sm: '0px', md: '0px', lg: '0px' },
  sm: { sm: '4px', md: '6px', lg: '8px' },
  md: { sm: '6px', md: '10px', lg: '14px' },
  lg: { sm: '10px', md: '14px', lg: '20px' },
  pill: { sm: '9999px', md: '20px', lg: '28px' },
};

const MOTION_MS = {
  none: '0ms',
  snappy: '120ms',
  smooth: '200ms',
  spring: '240ms',
};

export function compileResolvedCssVars(
  slice: UIControlSlice,
  resolvedMode: ResolvedThemeMode
): Record<string, string> {
  const colorSheet = compileColorTokens(slice.theme, resolvedMode);
  const radii = RADIUS_MAP[slice.tokens.radiusScale];
  const inputBorderPx = slice.forms.inputBorderWidthPx ?? slice.tokens.borderWidthPx ?? 1;
  const focusBorderPx = slice.forms.focusBorderWidthPx ?? 1;
  const focusGapPx = slice.forms.focusRingOffsetPx ?? 2;
  const inputPadXPx = slice.forms.inputPaddingX ?? 14;
  const borderTone = slice.forms.inputBorderTone ?? 'default';
  const inputBorderColor =
    borderTone === 'subtle'
      ? 'var(--uie-border-subtle)'
      : borderTone === 'strong'
        ? 'var(--uie-border-strong)'
        : 'var(--uie-border-default)';
  const focusTone = slice.forms.focusBorderTone ?? 'accent';
  const focusBorderColor =
    focusTone === 'strong'
      ? 'var(--uie-border-strong)'
      : focusTone === 'neutral'
        ? 'var(--uie-text-primary)'
        : 'var(--uie-accent-primary)';
  const inputShadow = slice.forms.inputShadowEnabled
    ? '0 1px 2px 0 rgba(15, 23, 42, 0.05), inset 0 1px 0 0 var(--uie-border-highlight)'
    : 'none';
  const inputShadowHover = slice.forms.inputShadowEnabled
    ? '0 2px 6px -1px rgba(15, 23, 42, 0.08), inset 0 1px 0 0 var(--uie-border-highlight)'
    : 'none';
  const focusRing = slice.forms.focusShadowEnabled
    ? `0 0 0 calc(${focusGapPx}px + ${focusBorderPx}px + 2px) color-mix(in srgb, ${focusBorderColor} 14%, transparent)`
    : 'none';
  const isOffsetFocus = slice.forms.focusStyle === 'outer-offset';
  const focusOutline = isOffsetFocus ? `${focusBorderPx}px solid ${focusBorderColor}` : 'none';
  const focusOutlineOffset = isOffsetFocus ? `${focusGapPx}px` : '0px';
  const focusInnerBorderColor = isOffsetFocus ? inputBorderColor : focusBorderColor;

  return {
    ...colorSheet.cssVars,
    '--uie-font-sans': slice.tokens.fontSans,
    '--uie-font-mono': slice.tokens.fontMono,
    '--uie-font-display': slice.tokens.fontDisplay,
    '--uie-font-size-base': `${slice.tokens.baseSizePx}px`,
    '--uie-radius-sm': radii.sm,
    '--uie-radius-md': radii.md,
    '--uie-radius-lg': radii.lg,
    '--uie-border-width': `${slice.tokens.borderWidthPx}px`,
    '--uie-input-border-width': `${inputBorderPx}px`,
    '--uie-input-border-color': inputBorderColor,
    '--uie-focus-border-width': `${focusBorderPx}px`,
    '--uie-focus-border-color': focusBorderColor,
    '--uie-focus-inner-border-color': focusInnerBorderColor,
    '--uie-focus-outline': focusOutline,
    '--uie-focus-outline-offset': focusOutlineOffset,
    '--uie-focus-gap': `${focusGapPx}px`,
    '--uie-input-pad-x': `${inputPadXPx}px`,
    '--uie-checkbox-checked': slice.forms.checkboxCheckedColor ?? 'var(--uie-accent-primary)',
    '--uie-checkbox-mark': slice.forms.checkboxMarkColor ?? 'var(--uie-on-accent)',
    '--uie-checkbox-surface': slice.forms.checkboxSurfaceColor ?? 'var(--uie-bg-surface)',
    '--uie-checkbox-border': slice.forms.checkboxBorderColor ?? 'var(--uie-border-strong)',
    '--uie-checkbox-size': `${slice.forms.checkboxSizePx ?? 16}px`,
    '--uie-checkbox-radius': `${slice.forms.checkboxRadiusPx ?? 4}px`,
    '--uie-input-shadow': inputShadow,
    '--uie-input-shadow-hover': inputShadowHover,
    '--uie-focus-ring': focusRing,
    '--uie-backdrop-blur': `${slice.tokens.backdropBlurPx}px`,
    '--uie-label-col-width': slice.forms.labelWidth,
    '--uie-grid-gap': slice.forms.defaultGap,
    '--uie-transition-duration': MOTION_MS[slice.tokens.motion],
    '--uie-skel-speed': `${slice.loading.shimmerSpeedMs}ms`,
    '--uie-skel-crossfade': `${slice.loading.crossfadeMs}ms`,
    '--uie-scroll-size': `${slice.scroll?.thinWidthPx ?? 3}px`,
    '--uie-scroll-size-micro': `${slice.scroll?.microWidthPx ?? 2}px`,
    '--uie-scroll-size-comfortable': `${slice.scroll?.comfortableWidthPx ?? 5}px`,
    '--uie-scroll-radius': `${slice.scroll?.thumbRadiusPx ?? 9999}px`,
  };
}

export function detectBreakpoint(widthPx: number): BreakpointName {
  if (widthPx < 640) return 'mobile';
  if (widthPx < 960) return 'tablet';
  if (widthPx < 1360) return 'desktop';
  return 'wide';
}

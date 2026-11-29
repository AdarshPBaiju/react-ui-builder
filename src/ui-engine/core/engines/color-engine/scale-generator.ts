import { oklchToHex, parseColorString, rgbToOklch } from './color-spaces';
import { solveReadableForeground } from './contrast';
import type { ColorThemeControlConfig } from '../control-engine/types';

export type ResolvedThemeMode =
  | 'light'
  | 'dark'
  | 'dark-oled'
  | 'dim'
  | 'high-contrast-light'
  | 'high-contrast-dark';

export interface GeneratedTokenSheet {
  mode: ResolvedThemeMode;
  colorScheme: 'light' | 'dark';
  brandScale: string[];
  neutralScale: string[];
  cssVars: Record<string, string>;
}

const LIGHT_LUMINANCE = [0.99, 0.965, 0.935, 0.90, 0.86, 0.80, 0.72, 0.62, 0.54, 0.48, 0.40, 0.20];
const DARK_LUMINANCE = [0.14, 0.175, 0.215, 0.25, 0.29, 0.34, 0.41, 0.50, 0.60, 0.66, 0.77, 0.94];
const OLED_LUMINANCE = [0.0, 0.08, 0.13, 0.17, 0.21, 0.27, 0.35, 0.45, 0.62, 0.68, 0.80, 0.97];
const DIM_LUMINANCE = [0.20, 0.235, 0.27, 0.305, 0.34, 0.39, 0.46, 0.54, 0.62, 0.68, 0.80, 0.94];

const CHROMA_FACTORS = [0.08, 0.14, 0.25, 0.38, 0.52, 0.62, 0.72, 0.84, 1.0, 1.0, 0.88, 0.65];

/**
 * Generates a 12-step perceptual OKLCH ramp from a single seed color.
 */
export function generate12StepScale(
  seedHex: string,
  mode: ResolvedThemeMode,
  chromaMultiplier = 1
): string[] {
  const parsed = parseColorString(seedHex) ?? { r: 79, g: 70, b: 229, a: 1 };
  const ok = rgbToOklch(parsed);
  const lumCurve =
    mode === 'light' || mode === 'high-contrast-light'
      ? LIGHT_LUMINANCE
      : mode === 'dark-oled'
        ? OLED_LUMINANCE
        : mode === 'dim'
          ? DIM_LUMINANCE
          : DARK_LUMINANCE;

  const isDark = mode !== 'light' && mode !== 'high-contrast-light';
  const baseChroma = Math.max(0.02, ok.c) * (isDark ? 0.92 : 1) * chromaMultiplier;

  return lumCurve.map((L, idx) => {
    const c = Number((baseChroma * CHROMA_FACTORS[idx]).toFixed(4));
    // Step 9 uses exact brand lightness in light mode if close, otherwise perceptual ramp
    const effectiveL = idx === 8 && mode === 'light' ? Math.min(0.62, Math.max(0.42, ok.l)) : L;
    return oklchToHex({ l: effectiveL, c, h: ok.h, a: 1 });
  });
}

/**
 * Synthesizes a complete token sheet (--uie-*) from a single seed + mode in <1ms.
 */
export function compileColorTokens(
  config: ColorThemeControlConfig,
  resolvedMode: ResolvedThemeMode
): GeneratedTokenSheet {
  const isLight = resolvedMode === 'light' || resolvedMode === 'high-contrast-light';
  const isHC = resolvedMode === 'high-contrast-light' || resolvedMode === 'high-contrast-dark';
  const isOled = resolvedMode === 'dark-oled';

  const brandScale = generate12StepScale(config.seeds.brand, resolvedMode, 1);
  const tintStrength = Math.min(1, Math.max(0, config.seeds.neutralTintStrength));
  const neutralScale = generate12StepScale(config.seeds.brand, resolvedMode, tintStrength * 0.12);

  const successSeed = config.seeds.semantic?.success ?? '#16a34a';
  const warningSeed = config.seeds.semantic?.warning ?? '#d97706';
  const dangerSeed = config.seeds.semantic?.danger ?? '#dc2626';
  const infoSeed = config.seeds.semantic?.info ?? '#0284c7';

  const successScale = generate12StepScale(successSeed, resolvedMode, 0.95);
  const warningScale = generate12StepScale(warningSeed, resolvedMode, 0.95);
  const dangerScale = generate12StepScale(dangerSeed, resolvedMode, 0.95);
  const infoScale = generate12StepScale(infoSeed, resolvedMode, 0.95);

  const stepElevated = config.darkSurfaceElevation === 'luminance-step';
  const bgCanvas = isOled ? '#000000' : neutralScale[0];
  const bgSurface = isLight ? '#ffffff' : isOled ? '#0a0a0c' : neutralScale[1];
  const bgElevated = isLight
    ? '#ffffff'
    : stepElevated
      ? neutralScale[2]
      : bgSurface;

  const textPrimary = isHC ? (isLight ? '#000000' : '#ffffff') : neutralScale[11];
  const textSecondary = isHC ? (isLight ? '#111827' : '#f1f5f9') : neutralScale[10];
  const borderDefault = isHC ? (isLight ? '#000000' : '#ffffff') : neutralScale[6];

  const accentSolid = brandScale[8];
  const onAccent = solveReadableForeground(accentSolid, config.contrastEnforcement);
  const onSuccess = solveReadableForeground(successScale[8], config.contrastEnforcement);
  const onWarning = solveReadableForeground(warningScale[8], config.contrastEnforcement);
  const onDanger = solveReadableForeground(dangerScale[8], config.contrastEnforcement);
  const onInfo = solveReadableForeground(infoScale[8], config.contrastEnforcement);

  const cssVars: Record<string, string> = {
    '--uie-bg-canvas': bgCanvas,
    '--uie-bg-surface': bgSurface,
    '--uie-bg-elevated': bgElevated,
    '--uie-bg-subtle': neutralScale[2],
    '--uie-bg-hover': neutralScale[3],
    '--uie-bg-active': neutralScale[4],
    '--uie-text-primary': textPrimary,
    '--uie-text-secondary': textSecondary,
    '--uie-text-muted': isLight ? '#64748b' : neutralScale[9],
    '--uie-border-subtle': neutralScale[5],
    '--uie-border-default': borderDefault,
    '--uie-border-strong': neutralScale[7],
    '--uie-border-highlight': isLight ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.08)',
    '--uie-accent-primary': accentSolid,
    '--uie-accent-hover': brandScale[9],
    '--uie-accent-soft': brandScale[2],
    '--uie-on-accent': onAccent,
    '--uie-success': successScale[8],
    '--uie-success-soft': successScale[2],
    '--uie-on-success': onSuccess,
    '--uie-warning': warningScale[8],
    '--uie-warning-soft': warningScale[2],
    '--uie-on-warning': onWarning,
    '--uie-danger': dangerScale[8],
    '--uie-danger-soft': dangerScale[2],
    '--uie-on-danger': onDanger,
    '--uie-info': infoScale[8],
    '--uie-info-soft': infoScale[2],
    '--uie-on-info': onInfo,
  };

  return {
    mode: resolvedMode,
    colorScheme: isLight ? 'light' : 'dark',
    brandScale,
    neutralScale,
    cssVars,
  };
}

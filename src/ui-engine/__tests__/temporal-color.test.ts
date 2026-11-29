import { describe, expect, it } from 'vitest';
import { applyDateSegmentDigit, parseSmartDateInput, stepDateSegment } from '../core/engines/temporal-engine/segment-parser';
import { resolveTemporalDisplay } from '../core/engines/temporal-engine/calendar-math';
import { DEFAULT_RANGE_PRESETS } from '../core/engines/temporal-engine/range-presets';
import { validateTimeRangeValue } from '../core/engines/temporal-engine/temporal-validator';
import { formatColor, oklchToRgb, parseColorString, rgbToOklch } from '../core/engines/color-engine/color-spaces';
import { autoFixColorContrast, evaluateContrast, solveReadableForeground } from '../core/engines/color-engine/contrast';
import { compileColorTokens } from '../core/engines/color-engine/scale-generator';
import { getSSRThemeStyleTag } from '../core/engines/color-engine/ssr-theme';
import { uiControlConfig } from '../../ui-host/ui-control.config';

describe('Temporal Engine & Perceptual OKLCH Color Engine', () => {
  it('handles segment clamping, smart shorthand, fiscal presets, and overnight shifts', () => {
    const febClamped = applyDateSegmentDigit({ year: 2026, month: 2, day: 1 }, 'day', '30');
    expect(febClamped.date.day).toBe(28);
    expect(febClamped.advance).toBe(true);

    const stepped = stepDateSegment({ year: 2026, month: 1, day: 31 }, 'month', 1);
    expect(stepped).toEqual({ year: 2026, month: 2, day: 28 });

    const ref = { year: 2026, month: 11, day: 10 };
    expect(parseSmartDateInput('+7d', ref)).toEqual({ year: 2026, month: 11, day: 17 });
    expect(parseSmartDateInput('eom', ref)).toEqual({ year: 2026, month: 11, day: 30 });

    const fy = DEFAULT_RANGE_PRESETS.find((p) => p.id === 'fiscal-year')!.getRange(ref, 4);
    expect(fy).toEqual({ start: '2026-04-01', end: '2027-03-31' });

    const overnight = validateTimeRangeValue({ start: '22:00', end: '06:00' }, true);
    expect(overnight.valid).toBe(true);
    expect(overnight.crossesMidnight).toBe(true);
    expect(overnight.minutes).toBe(480);
  });

  it('converts lossless OKLCH/HEX, solves APCA/WCAG contrast, and generates zero-FOUC SSR tokens', () => {
    const rgb = parseColorString('#4f46e5')!;
    const ok = rgbToOklch(rgb);
    const back = oklchToRgb(ok);
    expect(Math.abs(back.r - rgb.r)).toBeLessThanOrEqual(2);
    expect(formatColor(rgb, 'oklch')).toContain('oklch(');

    // Extreme hues: yellow gets dark ink, deep indigo gets white ink
    expect(solveReadableForeground('#facc15', 'apca')).toBe('#0a0e18');
    expect(solveReadableForeground('#312e81', 'apca')).toBe('#ffffff');

    const fixed = autoFixColorContrast('#94a3b8', '#ffffff', 'AA');
    expect(evaluateContrast(fixed, '#ffffff')!.passesAA).toBe(true);

    const lightSheet = compileColorTokens(uiControlConfig.theme, 'light');
    const darkSheet = compileColorTokens(uiControlConfig.theme, 'dark');
    expect(lightSheet.brandScale).toHaveLength(12);
    expect(darkSheet.cssVars['--uie-bg-surface']).not.toBe(darkSheet.cssVars['--uie-bg-elevated']);

    const ssrTag = getSSRThemeStyleTag(uiControlConfig.theme, 'dark');
    expect(ssrTag).toContain('color-scheme: dark');
    expect(ssrTag).toContain('--uie-accent-primary');
  });

  it('preserves exact BE UTC strings by default and converts only when developer explicitly chooses conversion', () => {
    const rawUtc = '2026-11-28T14:30:00Z';
    const preserved = resolveTemporalDisplay(rawUtc, { mode: 'preserve-be' });
    expect(preserved.wasConverted).toBe(false);
    expect(preserved.wallTime).toBe('14:30');
    expect(preserved.formatted).toBe('2026-11-28 14:30');

    const targetConverted = resolveTemporalDisplay(rawUtc, { mode: 'target-zone', targetZone: 'Asia/Kolkata' });
    expect(targetConverted.wasConverted).toBe(true);
    expect(targetConverted.wallDate).toBe('2026-11-28');
    expect(targetConverted.wallTime).toBe('20:00');
  });
});

import { oklchToHex, parseColorString, rgbToHex, type RgbaColor } from './color-spaces';

export type CvdMode = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';

/**
 * Generates N perceptually equidistant data-vis colors in OKLCH space,
 * avoiding CVD confusion zones when cvdMode !== 'none'.
 */
export function generateDataVisPalette(count: number, cvdMode: CvdMode = 'none', lightness = 0.62): string[] {
  if (count <= 0) return [];
  // Okabe-Ito inspired CVD-safe anchor hues when CVD-safe mode is requested
  const cvdSafeHues = [250, 45, 195, 35, 325, 220, 85, 160];
  if (cvdMode !== 'none') {
    return Array.from({ length: count }, (_, idx) => {
      const h = cvdSafeHues[idx % cvdSafeHues.length];
      const lOffset = Math.floor(idx / cvdSafeHues.length) * 0.1;
      return oklchToHex({ l: Math.min(0.82, Math.max(0.42, lightness + lOffset)), c: 0.14, h, a: 1 });
    });
  }

  return Array.from({ length: count }, (_, idx) => {
    const h = (idx * (360 / count) + 25) % 360;
    return oklchToHex({ l: lightness, c: 0.16, h, a: 1 });
  });
}

const CVD_MATRICES: Record<Exclude<CvdMode, 'none'>, number[][]> = {
  protanopia: [
    [0.567, 0.433, 0],
    [0.558, 0.442, 0],
    [0, 0.242, 0.758],
  ],
  deuteranopia: [
    [0.625, 0.375, 0],
    [0.7, 0.3, 0],
    [0, 0.3, 0.7],
  ],
  tritanopia: [
    [0.95, 0.05, 0],
    [0, 0.433, 0.567],
    [0, 0.475, 0.525],
  ],
};

export function simulateCvdHex(hex: string, cvdMode: CvdMode): string {
  if (cvdMode === 'none') return hex;
  const rgb = parseColorString(hex);
  if (!rgb) return hex;
  const m = CVD_MATRICES[cvdMode];
  const next: RgbaColor = {
    r: Math.round(rgb.r * m[0][0] + rgb.g * m[0][1] + rgb.b * m[0][2]),
    g: Math.round(rgb.r * m[1][0] + rgb.g * m[1][1] + rgb.b * m[1][2]),
    b: Math.round(rgb.r * m[2][0] + rgb.g * m[2][1] + rgb.b * m[2][2]),
    a: rgb.a,
  };
  return rgbToHex(next, rgb.a < 0.999);
}

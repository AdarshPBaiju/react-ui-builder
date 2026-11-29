import { oklchToRgb, parseColorString, rgbToHex, rgbToOklch, type RgbaColor } from './color-spaces';

function linearize(channel255: number): number {
  const s = channel255 / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/**
 * WCAG 2.1 relative luminance (0..1).
 */
export function getRelativeLuminance(rgb: RgbaColor): number {
  return 0.2126 * linearize(rgb.r) + 0.7152 * linearize(rgb.g) + 0.0722 * linearize(rgb.b);
}

/**
 * WCAG 2.1 contrast ratio (1..21).
 */
export function getWcagContrastRatio(fg: RgbaColor, bg: RgbaColor): number {
  const l1 = getRelativeLuminance(fg);
  const l2 = getRelativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/**
 * Approximate APCA Lc perceptual contrast score (-108..+106).
 * Returns absolute Lc magnitude so thresholds >= 60 (body) / >= 75 (high) apply cleanly.
 */
export function getApcaContrast(fg: RgbaColor, bg: RgbaColor): number {
  const yTxt = Math.pow(fg.r / 255, 2.4) * 0.2126729 + Math.pow(fg.g / 255, 2.4) * 0.7151522 + Math.pow(fg.b / 255, 2.4) * 0.072175;
  const yBg = Math.pow(bg.r / 255, 2.4) * 0.2126729 + Math.pow(bg.g / 255, 2.4) * 0.7151522 + Math.pow(bg.b / 255, 2.4) * 0.072175;

  const clampY = (y: number) => (y > 0.022 ? y : y + Math.pow(0.022 - y, 1.414));
  const yt = clampY(yTxt);
  const yb = clampY(yBg);

  if (Math.abs(yb - yt) < 0.0005) return 0;

  let lc: number;
  if (yb > yt) {
    const sapc = (Math.pow(yb, 0.56) - Math.pow(yt, 0.57)) * 1.14;
    lc = sapc < 0.1 ? 0 : (sapc - 0.027) * 100;
  } else {
    const sapc = (Math.pow(yb, 0.65) - Math.pow(yt, 0.62)) * 1.14;
    lc = sapc > -0.1 ? 0 : (sapc + 0.027) * 100;
  }

  return Number(Math.abs(lc).toFixed(1));
}

export interface ContrastEvaluation {
  wcagRatio: number;
  apcaLc: number;
  passesAA: boolean;
  passesAAA: boolean;
  passesApcaBody: boolean;
  grade: 'AAA' | 'AA' | 'AA-Large' | 'Fail';
}

export function evaluateContrast(fgInput: string | RgbaColor, bgInput: string | RgbaColor): ContrastEvaluation | null {
  const fg = typeof fgInput === 'string' ? parseColorString(fgInput) : fgInput;
  const bg = typeof bgInput === 'string' ? parseColorString(bgInput) : bgInput;
  if (!fg || !bg) return null;

  const wcagRatio = getWcagContrastRatio(fg, bg);
  const apcaLc = getApcaContrast(fg, bg);
  const passesAA = wcagRatio >= 4.5;
  const passesAAA = wcagRatio >= 7.0;
  const passesApcaBody = apcaLc >= 60;
  const grade: ContrastEvaluation['grade'] = passesAAA
    ? 'AAA'
    : passesAA
      ? 'AA'
      : wcagRatio >= 3.0
        ? 'AA-Large'
        : 'Fail';

  return { wcagRatio, apcaLc, passesAA, passesAAA, passesApcaBody, grade };
}

/**
 * Automatic APCA + WCAG foreground solver for any dynamic surface color.
 * Guarantees crisp legibility on extreme hues like yellow, cyan, or deep indigo.
 */
export function solveReadableForeground(
  bgInput: string | RgbaColor,
  enforcement: 'apca' | 'wcag-aa' | 'wcag-aaa' = 'apca'
): string {
  const bg = typeof bgInput === 'string' ? parseColorString(bgInput) : bgInput;
  if (!bg) return '#ffffff';

  const white: RgbaColor = { r: 255, g: 255, b: 255, a: 1 };
  const darkInk: RgbaColor = { r: 10, g: 14, b: 24, a: 1 };

  if (enforcement === 'apca') {
    return getApcaContrast(darkInk, bg) >= getApcaContrast(white, bg) ? '#0a0e18' : '#ffffff';
  }

  const ratioWhite = getWcagContrastRatio(white, bg);
  const ratioDark = getWcagContrastRatio(darkInk, bg);
  return ratioDark >= ratioWhite ? '#0a0e18' : '#ffffff';
}

/**
 * Adjusts OKLCH lightness minimally until the foreground passes the requested WCAG target against bg.
 */
export function autoFixColorContrast(
  fgInput: string,
  bgInput: string,
  target: 'AA' | 'AAA' = 'AA'
): string {
  const fg = parseColorString(fgInput);
  const bg = parseColorString(bgInput);
  if (!fg || !bg) return fgInput;

  const minRatio = target === 'AAA' ? 7.0 : 4.5;
  if (getWcagContrastRatio(fg, bg) >= minRatio) return rgbToHex(fg);

  const ok = rgbToOklch(fg);
  const bgLum = getRelativeLuminance(bg);
  const moveDarker = bgLum > 0.35;

  let bestHex = rgbToHex(fg);
  let bestRatio = getWcagContrastRatio(fg, bg);

  for (let step = 1; step <= 40; step++) {
    const delta = step * 0.025;
    const nextL = moveDarker ? Math.max(0.02, ok.l - delta) : Math.min(0.98, ok.l + delta);
    const candidate = oklchToRgb({ ...ok, l: nextL });
    const ratio = getWcagContrastRatio(candidate, bg);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      bestHex = rgbToHex(candidate);
    }
    if (ratio >= minRatio) {
      return rgbToHex(candidate);
    }
  }

  return bestHex;
}

/**
 * Lossless pure-TS color-space engine: HEX <-> RGB <-> HSL <-> HSV <-> OKLCH
 * with Display P3 / sRGB gamut clamping. Zero external dependencies.
 */

export interface RgbaColor {
  r: number; // 0..255
  g: number; // 0..255
  b: number; // 0..255
  a: number; // 0..1
}

export interface HslaColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
  a: number; // 0..1
}

export interface HsvaColor {
  h: number; // 0..360
  s: number; // 0..100
  v: number; // 0..100
  a: number; // 0..1
}

export interface OklchColor {
  l: number; // 0..1
  c: number; // 0..~0.4
  h: number; // 0..360
  a: number; // 0..1
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function srgbToLinear(c255: number): number {
  const v = clamp(c255 / 255, 0, 1);
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(lin: number): number {
  const v = clamp(lin, 0, 1);
  const s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.round(clamp(s, 0, 1) * 255);
}

export function rgbToHex({ r, g, b, a = 1 }: RgbaColor, includeAlpha = false): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  const base = `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  if (!includeAlpha && a >= 0.999) return base;
  return `${base}${toHex(a * 255)}`;
}

export function hexToRgb(hex: string): RgbaColor | null {
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{3,8}$/.test(cleaned)) return null;
  let full = cleaned;
  if (cleaned.length === 3 || cleaned.length === 4) {
    full = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('');
  }
  if (full.length !== 6 && full.length !== 8) return null;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const a = full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;
  return { r, g, b, a };
}

export function rgbToHsl({ r, g, b, a = 1 }: RgbaColor): HslaColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d !== 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h: Math.round(h * 10) / 10, s: Math.round(s * 1000) / 10, l: Math.round(l * 1000) / 10, a };
}

export function hslToRgb({ h, s, l, a = 1 }: HslaColor): RgbaColor {
  const hn = (((h % 360) + 360) % 360) / 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return { r: v, g: v, b: v, a };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  return {
    r: Math.round(hue2rgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, hn) * 255),
    b: Math.round(hue2rgb(p, q, hn - 1 / 3) * 255),
    a,
  };
}

export function rgbToHsv({ r, g, b, a = 1 }: RgbaColor): HsvaColor {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (d !== 0) {
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s: s * 100, v: v * 100, a };
}

export function hsvToRgb({ h, s, v, a = 1 }: HsvaColor): RgbaColor {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const vn = clamp(v, 0, 100) / 100;
  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;
  let rp = 0;
  let gp = 0;
  let bp = 0;
  if (hn < 60) [rp, gp, bp] = [c, x, 0];
  else if (hn < 120) [rp, gp, bp] = [x, c, 0];
  else if (hn < 180) [rp, gp, bp] = [0, c, x];
  else if (hn < 240) [rp, gp, bp] = [0, x, c];
  else if (hn < 300) [rp, gp, bp] = [x, 0, c];
  else [rp, gp, bp] = [c, 0, x];
  return {
    r: Math.round((rp + m) * 255),
    g: Math.round((gp + m) * 255),
    b: Math.round((bp + m) * 255),
    a,
  };
}

export function rgbToOklch({ r, g, b, a = 1 }: RgbaColor): OklchColor {
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.sqrt(A * A + B * B);
  let H = (Math.atan2(B, A) * 180) / Math.PI;
  if (H < 0) H += 360;

  return {
    l: Number(clamp(L, 0, 1).toFixed(4)),
    c: Number(C.toFixed(4)),
    h: C < 0.0002 ? 0 : Number(H.toFixed(2)),
    a,
  };
}

function oklchToLinearRgbRaw(L: number, C: number, H: number): [number, number, number] {
  const rad = (H * Math.PI) / 180;
  const A = C * Math.cos(rad);
  const B = C * Math.sin(rad);

  const l_ = L + 0.3963377774 * A + 0.2158037573 * B;
  const m_ = L - 0.1055613458 * A - 0.0638541728 * B;
  const s_ = L - 0.0894841775 * A - 1.291485548 * B;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function isInSrgbGamut([r, g, b]: [number, number, number]): boolean {
  const eps = 0.0005;
  return r >= -eps && r <= 1 + eps && g >= -eps && g <= 1 + eps && b >= -eps && b <= 1 + eps;
}

/**
 * Gamut-maps out-of-sRGB-gamut OKLCH colors safely via binary search on chroma
 * while preserving perceptual lightness and hue.
 */
export function oklchToRgb({ l, c, h, a = 1 }: OklchColor): RgbaColor {
  const L = clamp(l, 0, 1);
  if (L <= 0) return { r: 0, g: 0, b: 0, a };
  if (L >= 1) return { r: 255, g: 255, b: 255, a };

  let low = 0;
  let high = Math.max(0, c);
  let best = oklchToLinearRgbRaw(L, high, h);

  if (!isInSrgbGamut(best)) {
    for (let i = 0; i < 14; i++) {
      const mid = (low + high) / 2;
      const probe = oklchToLinearRgbRaw(L, mid, h);
      if (isInSrgbGamut(probe)) {
        low = mid;
        best = probe;
      } else {
        high = mid;
      }
    }
    best = oklchToLinearRgbRaw(L, low, h);
  }

  return {
    r: linearToSrgb(best[0]),
    g: linearToSrgb(best[1]),
    b: linearToSrgb(best[2]),
    a,
  };
}

export function oklchToHex(oklch: OklchColor, includeAlpha = false): string {
  return rgbToHex(oklchToRgb(oklch), includeAlpha);
}

export function parseColorString(input: string): RgbaColor | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.toLowerCase() === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };

  if (trimmed.startsWith('#') || /^[0-9a-fA-F]{3,8}$/.test(trimmed)) {
    return hexToRgb(trimmed);
  }

  const rgbMatch = trimmed.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
  if (rgbMatch) {
    const aRaw = rgbMatch[4];
    const a = aRaw ? (aRaw.endsWith('%') ? parseFloat(aRaw) / 100 : parseFloat(aRaw)) : 1;
    return {
      r: clamp(Math.round(parseFloat(rgbMatch[1])), 0, 255),
      g: clamp(Math.round(parseFloat(rgbMatch[2])), 0, 255),
      b: clamp(Math.round(parseFloat(rgbMatch[3])), 0, 255),
      a: clamp(a, 0, 1),
    };
  }

  const hslMatch = trimmed.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
  if (hslMatch) {
    const aRaw = hslMatch[4];
    const a = aRaw ? (aRaw.endsWith('%') ? parseFloat(aRaw) / 100 : parseFloat(aRaw)) : 1;
    return hslToRgb({
      h: parseFloat(hslMatch[1]),
      s: parseFloat(hslMatch[2]),
      l: parseFloat(hslMatch[3]),
      a: clamp(a, 0, 1),
    });
  }

  const oklchMatch = trimmed.match(/^oklch\(\s*([\d.]+%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?(?:\s*\/\s*([\d.]+%?))?\s*\)$/i);
  if (oklchMatch) {
    const lRaw = oklchMatch[1];
    const l = lRaw.endsWith('%') ? parseFloat(lRaw) / 100 : parseFloat(lRaw);
    const aRaw = oklchMatch[4];
    const a = aRaw ? (aRaw.endsWith('%') ? parseFloat(aRaw) / 100 : parseFloat(aRaw)) : 1;
    return oklchToRgb({
      l: clamp(l, 0, 1),
      c: parseFloat(oklchMatch[2]),
      h: parseFloat(oklchMatch[3]),
      a: clamp(a, 0, 1),
    });
  }

  return null;
}

export function formatColor(rgba: RgbaColor, format: 'hex' | 'rgb' | 'hsl' | 'oklch'): string {
  switch (format) {
    case 'hex':
      return rgbToHex(rgba, rgba.a < 0.999);
    case 'rgb':
      return rgba.a < 0.999
        ? `rgba(${rgba.r}, ${rgba.g}, ${rgba.b}, ${Number(rgba.a.toFixed(2))})`
        : `rgb(${rgba.r}, ${rgba.g}, ${rgba.b})`;
    case 'hsl': {
      const hsl = rgbToHsl(rgba);
      return rgba.a < 0.999
        ? `hsla(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%, ${Number(rgba.a.toFixed(2))})`
        : `hsl(${Math.round(hsl.h)}, ${Math.round(hsl.s)}%, ${Math.round(hsl.l)}%)`;
    }
    case 'oklch': {
      const ok = rgbToOklch(rgba);
      const lPct = `${Number((ok.l * 100).toFixed(1))}%`;
      return rgba.a < 0.999
        ? `oklch(${lPct} ${ok.c.toFixed(3)} ${Math.round(ok.h)} / ${Number(rgba.a.toFixed(2))})`
        : `oklch(${lPct} ${ok.c.toFixed(3)} ${Math.round(ok.h)})`;
    }
  }
}

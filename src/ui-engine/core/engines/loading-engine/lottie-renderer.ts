export interface LottieAnimationMeta {
  version: string;
  name: string;
  width: number;
  height: number;
  frameRate: number;
  inPoint: number;
  outPoint: number;
  durationSec: number;
  layerCount: number;
  isValidLottie: boolean;
}

export interface LottieVisualShape {
  id: string;
  kind: 'ellipse' | 'rect';
  cx: number;
  cy: number;
  r?: number;
  w?: number;
  h?: number;
  color: string;
  opacity: number;
  delayMs: number;
}

export function extractLottieMeta(json: Record<string, unknown> | null | undefined): LottieAnimationMeta {
  if (!json || typeof json !== 'object') {
    return {
      version: '0',
      name: 'LottieAnimation',
      width: 120,
      height: 120,
      frameRate: 60,
      inPoint: 0,
      outPoint: 60,
      durationSec: 1,
      layerCount: 0,
      isValidLottie: false,
    };
  }

  const fr = typeof json.fr === 'number' && json.fr > 0 ? json.fr : 60;
  const ip = typeof json.ip === 'number' ? json.ip : 0;
  const op = typeof json.op === 'number' ? json.op : ip + fr;
  const w = typeof json.w === 'number' && json.w > 0 ? json.w : 120;
  const h = typeof json.h === 'number' && json.h > 0 ? json.h : 120;
  const layers = Array.isArray(json.layers) ? json.layers : [];
  const totalFrames = Math.max(1, op - ip);

  return {
    version: typeof json.v === 'string' ? json.v : '5.x',
    name: typeof json.nm === 'string' ? json.nm : 'LottieAnimation',
    width: w,
    height: h,
    frameRate: fr,
    inPoint: ip,
    outPoint: op,
    durationSec: Number((totalFrames / fr).toFixed(2)),
    layerCount: layers.length,
    isValidLottie: typeof json.fr === 'number' && Array.isArray(json.layers),
  };
}

function lottieRgbaToCss(c: unknown): string | null {
  if (!Array.isArray(c) || c.length < 3) return null;
  const r = Math.round(Number(c[0]) <= 1 ? Number(c[0]) * 255 : Number(c[0]));
  const g = Math.round(Number(c[1]) <= 1 ? Number(c[1]) * 255 : Number(c[1]));
  const b = Math.round(Number(c[2]) <= 1 ? Number(c[2]) * 255 : Number(c[2]));
  if ([r, g, b].some((v) => Number.isNaN(v))) return null;
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Extracts renderable SVG primitives from top-level Bodymovin / Lottie JSON layers
 * so inline `.json` LottieFiles assets animate crisply without external player lock-in.
 */
export function extractLottiePreviewShapes(
  json: Record<string, unknown> | null | undefined,
  meta: LottieAnimationMeta
): LottieVisualShape[] {
  const layers = json && Array.isArray(json.layers) ? (json.layers as Array<Record<string, unknown>>) : [];
  const out: LottieVisualShape[] = [];

  layers.forEach((layer, idx) => {
    const shapes = Array.isArray(layer.shapes) ? (layer.shapes as Array<Record<string, unknown>>) : [];
    let foundColor: string | null = null;
    let isRect = false;

    const inspectShape = (items: Array<Record<string, unknown>>) => {
      for (const s of items) {
        if (s.ty === 'rc') isRect = true;
        if ((s.ty === 'fl' || s.ty === 'st') && s.c && typeof s.c === 'object') {
          const k = (s.c as Record<string, unknown>).k;
          const css = lottieRgbaToCss(k);
          if (css) foundColor = css;
        }
        if (Array.isArray(s.it)) inspectShape(s.it as Array<Record<string, unknown>>);
      }
    };
    inspectShape(shapes);

    const ks = (layer.ks ?? {}) as Record<string, unknown>;
    const pos = ks.p && typeof ks.p === 'object' ? (ks.p as Record<string, unknown>).k : undefined;
    const cx = Array.isArray(pos) && typeof pos[0] === 'number' ? (pos[0] / meta.width) * 100 : 50;
    const cy = Array.isArray(pos) && typeof pos[1] === 'number' ? (pos[1] / meta.height) * 100 : 50;

    out.push({
      id: `l-${idx}`,
      kind: isRect ? 'rect' : 'ellipse',
      cx: Math.max(15, Math.min(85, cx)),
      cy: Math.max(15, Math.min(85, cy)),
      r: isRect ? undefined : Math.max(8, 28 - idx * 5),
      w: isRect ? Math.max(18, 42 - idx * 6) : undefined,
      h: isRect ? Math.max(18, 42 - idx * 6) : undefined,
      color: foundColor ?? (idx % 2 === 0 ? 'var(--uie-accent-primary)' : 'var(--uie-info)'),
      opacity: Math.max(0.35, 0.92 - idx * 0.14),
      delayMs: idx * 140,
    });
  });

  if (out.length === 0) {
    // Graceful theme-synced Lottie vector fallback while streaming remote assets
    return [
      { id: 'f0', kind: 'ellipse', cx: 50, cy: 50, r: 34, color: 'var(--uie-accent-primary)', opacity: 0.28, delayMs: 0 },
      { id: 'f1', kind: 'ellipse', cx: 50, cy: 50, r: 22, color: 'var(--uie-accent-primary)', opacity: 0.65, delayMs: 140 },
      { id: 'f2', kind: 'ellipse', cx: 50, cy: 50, r: 10, color: 'var(--uie-info)', opacity: 0.95, delayMs: 280 },
    ];
  }

  return out.slice(0, 6);
}

export const SAMPLE_LOTTIE_PULSE_JSON: Record<string, unknown> = {
  v: '5.12.2',
  fr: 60,
  ip: 0,
  op: 90,
  w: 120,
  h: 120,
  nm: 'Enterprise Sync Pulse',
  layers: [
    {
      nm: 'Outer Ring',
      ks: { p: { k: [60, 60, 0] } },
      shapes: [{ ty: 'el' }, { ty: 'fl', c: { k: [0.31, 0.27, 0.9, 1] } }],
    },
    {
      nm: 'Inner Orbital',
      ks: { p: { k: [60, 60, 0] } },
      shapes: [{ ty: 'rc' }, { ty: 'fl', c: { k: [0.02, 0.52, 0.78, 1] } }],
    },
    {
      nm: 'Core Pulse',
      ks: { p: { k: [60, 60, 0] } },
      shapes: [{ ty: 'el' }, { ty: 'fl', c: { k: [0.09, 0.64, 0.29, 1] } }],
    },
  ],
};

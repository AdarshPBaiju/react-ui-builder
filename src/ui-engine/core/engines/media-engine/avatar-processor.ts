/**
 * Pure-TS Avatar Crop Geometry & Target-File-Size Auto-Compression Helpers.
 * Zero React imports.
 */

export type AvatarShape = 'circle' | 'square' | 'rounded-square';

export interface AvatarCropTransform {
  zoom: number;
  offsetX: number;
  offsetY: number;
  rotationDeg: number;
}

export interface AvatarCaptureValue {
  dataUrl: string;
  shape: AvatarShape;
  mimeType: string;
  sizeBytes: number;
  originalBytes?: number;
  qualityUsed: number;
  width: number;
  height: number;
  crop: AvatarCropTransform;
  capturedAt: string;
}

export interface DrawGeometryResult {
  drawW: number;
  drawH: number;
  translateX: number;
  translateY: number;
  rotationRad: number;
}

/**
 * Pure geometry solver computing pan/zoom/cover scale inside target canvas box.
 */
export function computeAvatarDrawGeometry(params: {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  crop: AvatarCropTransform;
}): DrawGeometryResult {
  const { sourceWidth, sourceHeight, targetWidth, targetHeight, crop } = params;
  const safeSrcW = Math.max(1, sourceWidth);
  const safeSrcH = Math.max(1, sourceHeight);
  const zoom = Math.min(4, Math.max(1, crop.zoom || 1));

  // Cover scale fills entire target box cleanly before applying zoom
  const coverScale = Math.max(targetWidth / safeSrcW, targetHeight / safeSrcH) * zoom;
  const drawW = safeSrcW * coverScale;
  const drawH = safeSrcH * coverScale;

  // Clamp offset so user can pan within zoomed overhang
  const maxPanX = Math.max(0, (drawW - targetWidth) / 2);
  const maxPanY = Math.max(0, (drawH - targetHeight) / 2);
  const clampedX = Math.max(-maxPanX, Math.min(maxPanX, crop.offsetX * maxPanX));
  const clampedY = Math.max(-maxPanY, Math.min(maxPanY, crop.offsetY * maxPanY));

  return {
    drawW,
    drawH,
    translateX: targetWidth / 2 + clampedX,
    translateY: targetHeight / 2 + clampedY,
    rotationRad: ((crop.rotationDeg || 0) * Math.PI) / 180,
  };
}

/** Estimates exact byte size of a base64 DataURL in zero-DOM contexts. */
export function estimateDataUrlBytes(dataUrl: string): number {
  if (!dataUrl || typeof dataUrl !== 'string') return 0;
  const idx = dataUrl.indexOf(',');
  if (idx < 0) return dataUrl.length;
  const b64 = dataUrl.slice(idx + 1);
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

/**
 * Iteratively adjusts encoding quality (and downscales dimensions if needed) until
 * the output fits cleanly under `targetMaxBytes`.
 */
export function compressCanvasToTargetSize(params: {
  encodeFn: (width: number, height: number, quality: number) => string;
  baseWidth: number;
  baseHeight: number;
  targetMaxBytes: number;
  minQuality?: number;
}): { dataUrl: string; sizeBytes: number; qualityUsed: number; width: number; height: number } {
  const { encodeFn, baseWidth, baseHeight, targetMaxBytes, minQuality = 0.25 } = params;
  let width = Math.max(64, Math.round(baseWidth));
  let height = Math.max(64, Math.round(baseHeight));

  // First try high quality
  let bestUrl = encodeFn(width, height, 0.92);
  let bestBytes = estimateDataUrlBytes(bestUrl);
  let bestQuality = 0.92;

  if (targetMaxBytes <= 0 || bestBytes <= targetMaxBytes) {
    return { dataUrl: bestUrl, sizeBytes: bestBytes, qualityUsed: bestQuality, width, height };
  }

  // Binary search quality across [minQuality .. 0.92]
  let low = minQuality;
  let high = 0.92;
  for (let step = 0; step < 6; step++) {
    const mid = Number(((low + high) / 2).toFixed(2));
    const url = encodeFn(width, height, mid);
    const bytes = estimateDataUrlBytes(url);
    if (bytes <= targetMaxBytes) {
      bestUrl = url;
      bestBytes = bytes;
      bestQuality = mid;
      low = mid;
    } else {
      high = mid;
      if (bytes < bestBytes) {
        bestUrl = url;
        bestBytes = bytes;
        bestQuality = mid;
      }
    }
  }

  // If quality floor still exceeds budget, progressively shrink dimensions by 0.78x
  let shrinkStep = 0;
  while (bestBytes > targetMaxBytes && width > 96 && shrinkStep < 4) {
    shrinkStep += 1;
    width = Math.max(96, Math.round(width * 0.78));
    height = Math.max(96, Math.round(height * 0.78));
    const url = encodeFn(width, height, minQuality);
    const bytes = estimateDataUrlBytes(url);
    bestUrl = url;
    bestBytes = bytes;
    bestQuality = minQuality;
  }

  return { dataUrl: bestUrl, sizeBytes: bestBytes, qualityUsed: bestQuality, width, height };
}

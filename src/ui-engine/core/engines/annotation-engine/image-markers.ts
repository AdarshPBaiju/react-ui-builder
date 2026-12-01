export type ImageMarkerShape = 'pin' | 'circle' | 'box' | 'arrow' | 'freehand';
export type MarkerSeverity = 'critical' | 'warning' | 'info' | 'resolved' | (string & {});
export type AnnotationStatus = 'active' | 'monitoring' | 'resolved' | (string & {});

export interface MarkerDrawPoint {
  x: number;
  y: number;
}

export interface ImageAnnotationMarker {
  id: string;
  x: number;
  y: number;
  widthPct?: number;
  heightPct?: number;
  endX?: number;
  endY?: number;
  /** Normalized 0..100 contour points when shape === 'freehand' */
  points?: MarkerDrawPoint[];
  shape: ImageMarkerShape;
  label: string;
  category?: string;
  metadata?: Record<string, unknown>;
  notes?: string;
  severity: MarkerSeverity;
  status: AnnotationStatus;
  author?: string;
  updatedAt: string;
}

export interface ImageMarkerValue {
  imageUrl: string;
  imageLabel?: string;
  markers: ImageAnnotationMarker[];
}

export interface ReferenceImageTemplate {
  id: string;
  label: string;
  category?: string;
  imageUrl: string;
}

export const MARKER_SEVERITY_META: Record<
  MarkerSeverity,
  { label: string; badgeTone: 'danger' | 'warning' | 'info' | 'success'; hex: string }
> = {
  critical: { label: 'Critical', badgeTone: 'danger', hex: '#dc2626' },
  warning: { label: 'Warning', badgeTone: 'warning', hex: '#d97706' },
  info: { label: 'Info', badgeTone: 'info', hex: '#0284c7' },
  resolved: { label: 'Resolved', badgeTone: 'success', hex: '#16a34a' },
};

export const DEFAULT_IMAGE_TEMPLATES: ReferenceImageTemplate[] = [{
  id: 'reference', label: 'Reference image', category: 'Diagram',
  imageUrl: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420"><rect width="640" height="420" fill="#e2e8f0"/><text x="320" y="210" text-anchor="middle" font-family="sans-serif" fill="#475569">Reference image</text></svg>')}`,
}];

export function clampPct(val: number): number {
  if (!Number.isFinite(val)) return 50;
  return Math.max(2, Math.min(98, Math.round(val * 10) / 10));
}

export function normalizeImageMarkerValue(raw: unknown, fallbackUrl?: string): ImageMarkerValue {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Partial<ImageMarkerValue>;
    return {
      imageUrl: obj.imageUrl || fallbackUrl || DEFAULT_IMAGE_TEMPLATES[0].imageUrl,
      imageLabel: obj.imageLabel,
      markers: Array.isArray(obj.markers) ? obj.markers : [],
    };
  }
  return {
    imageUrl: fallbackUrl || DEFAULT_IMAGE_TEMPLATES[0].imageUrl,
    imageLabel: DEFAULT_IMAGE_TEMPLATES[0].label,
    markers: [],
  };
}

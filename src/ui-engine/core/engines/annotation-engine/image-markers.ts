export type ImageMarkerShape = 'pin' | 'circle' | 'box' | 'arrow' | 'freehand';
export type MarkerSeverity = 'critical' | 'warning' | 'info' | 'resolved';
export type ObservationStatus = 'active' | 'monitoring' | 'resolved';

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
  anatomicalSite?: string;
  notes?: string;
  severity: MarkerSeverity;
  status: ObservationStatus;
  author?: string;
  updatedAt: string;
}

export interface ImageMarkerValue {
  imageUrl: string;
  imageLabel?: string;
  markers: ImageAnnotationMarker[];
}

export interface ClinicalImageTemplate {
  id: string;
  label: string;
  modality: string;
  bodyRegion: string;
  imageUrl: string;
}

export const MARKER_SEVERITY_META: Record<
  MarkerSeverity,
  { label: string; badgeTone: 'danger' | 'warning' | 'info' | 'success'; hex: string }
> = {
  critical: { label: 'Critical', badgeTone: 'danger', hex: '#dc2626' },
  warning: { label: 'Follow-Up', badgeTone: 'warning', hex: '#d97706' },
  info: { label: 'Observation', badgeTone: 'info', hex: '#0284c7' },
  resolved: { label: 'Resolved', badgeTone: 'success', hex: '#16a34a' },
};

function toSvgDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const CLINICAL_IMAGE_TEMPLATES: ClinicalImageTemplate[] = [
  {
    id: 'chest-xray',
    label: 'Chest PA Radiograph Plate',
    modality: 'DR / X-Ray',
    bodyRegion: 'Thorax & Cardiopulmonary',
    imageUrl: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420">
        <defs>
          <radialGradient id="cxrBg" cx="50%" cy="46%" r="58%">
            <stop offset="0%" stop-color="#1e293b"/>
            <stop offset="100%" stop-color="#090d16"/>
          </radialGradient>
        </defs>
        <rect width="640" height="420" fill="url(#cxrBg)"/>
        <g stroke="#94a3b8" stroke-opacity="0.32" fill="none" stroke-width="1.5">
          <line x1="320" y1="24" x2="320" y2="396" stroke-dasharray="5 5"/>
          <path d="M210 72 C155 110 135 205 148 310 C155 340 220 350 285 335 L298 115 Z" fill="#0f172a" fill-opacity="0.65" stroke="#cbd5e1" stroke-opacity="0.5"/>
          <path d="M430 72 C485 110 505 205 492 310 C485 340 420 350 355 335 L342 115 Z" fill="#0f172a" fill-opacity="0.65" stroke="#cbd5e1" stroke-opacity="0.5"/>
          <path d="M165 130 Q235 112 292 128 M154 172 Q230 152 294 170 M149 216 Q228 195 292 214 M152 260 Q228 242 290 258"/>
          <path d="M475 130 Q405 112 348 128 M486 172 Q410 152 346 170 M491 216 Q412 195 348 214 M488 260 Q412 242 350 258"/>
          <path d="M294 185 C295 255 280 315 332 326 C375 332 378 265 352 200 C338 170 302 165 294 185 Z" fill="#475569" fill-opacity="0.45" stroke="#e2e8f0" stroke-opacity="0.55"/>
        </g>
        <text x="20" y="28" fill="#94a3b8" font-family="monospace" font-size="12">PA VIEW · L/R THORACIC CALIBRATION GRID</text>
        <text x="28" y="210" fill="#cbd5e1" font-family="monospace" font-size="14" font-weight="bold">R</text>
        <text x="598" y="210" fill="#cbd5e1" font-family="monospace" font-size="14" font-weight="bold">L</text>
      </svg>
    `),
  },
  {
    id: 'body-map',
    label: 'Clinical Body Map (Anterior)',
    modality: 'Physical Exam',
    bodyRegion: 'Full Body / Dermatology / Pain',
    imageUrl: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420">
        <rect width="640" height="420" fill="#0f172a"/>
        <g stroke="#334155" stroke-width="1">
          <line x1="0" y1="105" x2="640" y2="105" stroke-dasharray="4 4"/>
          <line x1="0" y1="210" x2="640" y2="210" stroke-dasharray="4 4"/>
          <line x1="0" y1="315" x2="640" y2="315" stroke-dasharray="4 4"/>
          <line x1="320" y1="0" x2="320" y2="420" stroke-dasharray="4 4"/>
        </g>
        <g fill="#1e293b" stroke="#38bdf8" stroke-width="2">
          <circle cx="320" cy="54" r="24"/>
          <path d="M276 92 L364 92 L396 196 L372 202 L352 128 L350 222 L290 222 L288 128 L268 202 L244 196 Z"/>
          <path d="M292 224 L318 224 L312 378 L284 378 Z"/>
          <path d="M322 224 L348 224 L356 378 L328 378 Z"/>
        </g>
        <text x="20" y="28" fill="#7dd3fc" font-family="monospace" font-size="12">ANATOMICAL ANTERIOR BODY DIAGRAM</text>
      </svg>
    `),
  },
  {
    id: 'dental-arch',
    label: 'Dental Arch Odontogram',
    modality: 'Dental Chart',
    bodyRegion: 'Maxillary & Mandibular Arch',
    imageUrl: toSvgDataUri(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 420">
        <rect width="640" height="420" fill="#111827"/>
        <text x="20" y="28" fill="#93c5fd" font-family="monospace" font-size="12">ODONTOGRAM · UPPER &amp; LOWER QUADRANT CHART</text>
        <g stroke="#60a5fa" stroke-width="1.5" fill="#1f2937">
          <path d="M135 165 C155 70 485 70 505 165" fill="none" stroke-dasharray="4 4" stroke-opacity="0.5"/>
          <path d="M135 255 C155 350 485 350 505 255" fill="none" stroke-dasharray="4 4" stroke-opacity="0.5"/>
          <rect x="135" y="138" width="28" height="36" rx="6"/>
          <rect x="172" y="116" width="28" height="36" rx="6"/>
          <rect x="212" y="98" width="26" height="36" rx="6"/>
          <rect x="252" y="88" width="26" height="36" rx="6"/>
          <rect x="292" y="84" width="24" height="36" rx="6"/>
          <rect x="324" y="84" width="24" height="36" rx="6"/>
          <rect x="362" y="88" width="26" height="36" rx="6"/>
          <rect x="402" y="98" width="26" height="36" rx="6"/>
          <rect x="440" y="116" width="28" height="36" rx="6"/>
          <rect x="477" y="138" width="28" height="36" rx="6"/>
          <rect x="135" y="246" width="28" height="36" rx="6"/>
          <rect x="172" y="268" width="28" height="36" rx="6"/>
          <rect x="212" y="286" width="26" height="36" rx="6"/>
          <rect x="252" y="296" width="26" height="36" rx="6"/>
          <rect x="292" y="300" width="24" height="36" rx="6"/>
          <rect x="324" y="300" width="24" height="36" rx="6"/>
          <rect x="362" y="296" width="26" height="36" rx="6"/>
          <rect x="402" y="286" width="26" height="36" rx="6"/>
          <rect x="440" y="268" width="28" height="36" rx="6"/>
          <rect x="477" y="246" width="28" height="36" rx="6"/>
        </g>
      </svg>
    `),
  },
];

export function clampPct(val: number): number {
  if (!Number.isFinite(val)) return 50;
  return Math.max(2, Math.min(98, Math.round(val * 10) / 10));
}

export function normalizeImageMarkerValue(raw: unknown, fallbackUrl?: string): ImageMarkerValue {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const obj = raw as Partial<ImageMarkerValue>;
    return {
      imageUrl: obj.imageUrl || fallbackUrl || CLINICAL_IMAGE_TEMPLATES[0].imageUrl,
      imageLabel: obj.imageLabel,
      markers: Array.isArray(obj.markers) ? obj.markers : [],
    };
  }
  return {
    imageUrl: fallbackUrl || CLINICAL_IMAGE_TEMPLATES[0].imageUrl,
    imageLabel: CLINICAL_IMAGE_TEMPLATES[0].label,
    markers: [],
  };
}

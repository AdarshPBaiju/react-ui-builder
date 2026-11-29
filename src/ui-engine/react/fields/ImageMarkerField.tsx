import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Circle,
  Edit3,
  Eye,
  EyeOff,
  MapPin,
  Pencil,
  Square,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CLINICAL_IMAGE_TEMPLATES,
  MARKER_SEVERITY_META,
  clampPct,
  normalizeImageMarkerValue,
  type ImageAnnotationMarker,
  type ImageMarkerShape,
  type ImageMarkerValue,
  type MarkerDrawPoint,
  type MarkerSeverity,
  type ObservationStatus,
} from '../../core/engines/annotation-engine/image-markers';
import type { FieldComponentProps } from '../providers/RegistryProvider';
import { Badge } from '../primitives/BadgeAvatar';
import { EngineButton, IconButton } from '../primitives/Button';
import { EngineInput, EngineTextarea } from '../primitives/EngineInput';
import { StyledSelect } from '../primitives/StyledSelect';

const SHAPE_OPTIONS: Array<{ id: ImageMarkerShape; label: string; icon: React.ReactNode }> = [
  { id: 'pin', label: 'Pin', icon: <MapPin className="w-3.5 h-3.5" /> },
  { id: 'circle', label: 'Circle', icon: <Circle className="w-3.5 h-3.5" /> },
  { id: 'box', label: 'Box Highlight', icon: <Square className="w-3.5 h-3.5" /> },
  { id: 'arrow', label: 'Pointer', icon: <ArrowUpRight className="w-3.5 h-3.5" /> },
  { id: 'freehand', label: 'Custom Draw', icon: <Pencil className="w-3.5 h-3.5" /> },
];

function buildSmoothSvgPath(pts: MarkerDrawPoint[]): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y} L ${pts[0].x + 0.1} ${pts[0].y + 0.1}`;
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 1; i < pts.length; i++) {
    const midX = (pts[i - 1].x + pts[i].x) / 2;
    const midY = (pts[i - 1].y + pts[i].y) / 2;
    d += ` Q ${pts[i - 1].x.toFixed(2)} ${pts[i - 1].y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
  return d;
}

/**
 * Interactive Spatial Image Annotation Field:
 * allows uploading or selecting a clinical/reference image, placing pins/regions,
 * and adding or editing clinical observation metadata cleanly synced with form values.
 */
export const ImageMarkerField: React.FC<FieldComponentProps & { inputId: string }> = React.memo(
  ({ field, value, onChange, onBlur, disabled, readOnly, inputId }) => {
    const cfg = field.imageMarkerConfig ?? {};
    const templates = cfg.presetImages ?? CLINICAL_IMAGE_TEMPLATES;
    const data: ImageMarkerValue = useMemo(
      () => normalizeImageMarkerValue(value, cfg.defaultImageUrl ?? templates[0]?.imageUrl),
      [value, cfg.defaultImageUrl, templates]
    );

    const [activeTool, setActiveTool] = useState<ImageMarkerShape>(cfg.allowedShapes?.[0] ?? 'pin');
    const [activeSeverity, setActiveSeverity] = useState<MarkerSeverity>('warning');
    const [selectedId, setSelectedId] = useState<string | null>(data.markers[0]?.id ?? null);
    const [showMarkers, setShowMarkers] = useState(true);
    const [zoomPct, setZoomPct] = useState(100);
    const [drawingPts, setDrawingPts] = useState<MarkerDrawPoint[] | null>(null);
    const surfaceRef = useRef<HTMLDivElement>(null);

    const selectedMarker = data.markers.find((m) => m.id === selectedId) ?? null;

    const commitData = (next: ImageMarkerValue) => {
      onChange(next, { discrete: true });
      onBlur();
    };

    const getNormalizedPoint = (clientX: number, clientY: number): MarkerDrawPoint => {
      if (!surfaceRef.current) return { x: 50, y: 50 };
      const rect = surfaceRef.current.getBoundingClientRect();
      return {
        x: rect.width > 0 ? clampPct(((clientX - rect.left) / rect.width) * 100) : 50,
        y: rect.height > 0 ? clampPct(((clientY - rect.top) / rect.height) * 100) : 50,
      };
    };

    const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || readOnly || activeTool !== 'freehand') return;
      if ((e.target as HTMLElement)?.closest('button')) return;
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore in test runtimes
      }
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      setDrawingPts([pt]);
    };

    const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!drawingPts || activeTool !== 'freehand' || disabled || readOnly) return;
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      setDrawingPts((prev) => (prev ? [...prev, pt] : [pt]));
    };

    const finishFreehandStroke = () => {
      if (!drawingPts || drawingPts.length === 0) {
        setDrawingPts(null);
        return;
      }
      const pts =
        drawingPts.length === 1
          ? [drawingPts[0], { x: clampPct(drawingPts[0].x + 4), y: clampPct(drawingPts[0].y + 2) }]
          : drawingPts;
      const centroidX = Math.round((pts.reduce((sum, p) => sum + p.x, 0) / pts.length) * 10) / 10;
      const centroidY = Math.round((pts.reduce((sum, p) => sum + p.y, 0) / pts.length) * 10) / 10;
      const idx = data.markers.length + 1;
      const nextMarker: ImageAnnotationMarker = {
        id: `m_${Date.now()}_${idx}`,
        x: centroidX,
        y: centroidY,
        points: pts,
        shape: 'freehand',
        label: `Custom Draw #${idx}`,
        anatomicalSite: '',
        notes: '',
        severity: activeSeverity,
        status: 'active',
        updatedAt: new Date().toISOString(),
      };
      setDrawingPts(null);
      commitData({ ...data, markers: [...data.markers, nextMarker] });
      setSelectedId(nextMarker.id);
    };

    const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
      if (disabled || readOnly || !surfaceRef.current || activeTool === 'freehand') return;
      const { x, y } = getNormalizedPoint(e.clientX, e.clientY);

      const idx = data.markers.length + 1;
      const nextMarker: ImageAnnotationMarker = {
        id: `m_${Date.now()}_${idx}`,
        x,
        y,
        widthPct: activeTool === 'circle' ? 10 : activeTool === 'box' ? 14 : undefined,
        heightPct: activeTool === 'box' ? 12 : undefined,
        shape: activeTool,
        label: `Observation #${idx}`,
        anatomicalSite: '',
        notes: '',
        severity: activeSeverity,
        status: 'active',
        updatedAt: new Date().toISOString(),
      };
      commitData({ ...data, markers: [...data.markers, nextMarker] });
      setSelectedId(nextMarker.id);
    };

    const updateMarker = (id: string, patch: Partial<ImageAnnotationMarker>) => {
      commitData({
        ...data,
        markers: data.markers.map((m) =>
          m.id === id ? { ...m, ...patch, updatedAt: new Date().toISOString() } : m
        ),
      });
    };

    const deleteMarker = (id: string) => {
      const remaining = data.markers.filter((m) => m.id !== id);
      commitData({ ...data, markers: remaining });
      if (selectedId === id) setSelectedId(remaining[0]?.id ?? null);
    };

    return (
      <div
        id={inputId}
        className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] overflow-hidden"
      >
        {/* Annotation Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/70">
          <div className="flex flex-wrap items-center gap-1.5">
            {!readOnly &&
              SHAPE_OPTIONS.filter((s) => !cfg.allowedShapes || cfg.allowedShapes.includes(s.id)).map((tool) => {
                const active = activeTool === tool.id;
                return (
                  <EngineButton
                    key={tool.id}
                    disabled={disabled}
                    aria-pressed={active}
                    onClick={() => setActiveTool(tool.id)}
                    className={`h-7 px-2 rounded-[var(--uie-radius-sm)] inline-flex items-center gap-1 text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                        : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                    }`}
                  >
                    {tool.icon}
                    <span>{tool.label}</span>
                  </EngineButton>
                );
              })}

            {!readOnly && (
              <StyledSelect
                ariaLabel="Marker severity"
                size="xs"
                value={activeSeverity}
                onChange={(val) => setActiveSeverity(val as MarkerSeverity)}
                className="w-28"
                options={Object.entries(MARKER_SEVERITY_META).map(([k, meta]) => ({
                  value: k,
                  label: meta.label,
                }))}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {templates.length > 1 && !readOnly && (
              <StyledSelect
                ariaLabel="Reference image plate"
                size="xs"
                value={data.imageUrl}
                onChange={(url) => {
                  const found = templates.find((t) => t.imageUrl === url);
                  commitData({ ...data, imageUrl: url, imageLabel: found?.label });
                }}
                className="w-44"
                options={templates.map((t) => ({ value: t.imageUrl, label: t.label }))}
              />
            )}

            {cfg.allowImageUpload !== false && !readOnly && (
              <label className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:bg-[var(--uie-bg-hover)] text-[11px] font-medium text-[var(--uie-text-primary)] cursor-pointer">
                <Upload className="w-3 h-3" />
                <span>Image</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={disabled}
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        commitData({ ...data, imageUrl: reader.result, imageLabel: f.name });
                      }
                    };
                    reader.readAsDataURL(f);
                  }}
                />
              </label>
            )}

            <IconButton
              ariaLabel={showMarkers ? 'Hide markers' : 'Show markers'}
              size="xs"
              variant="outline"
              intent="neutral"
              icon={showMarkers ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              onClick={() => setShowMarkers((s) => !s)}
            />
            <IconButton
              ariaLabel="Zoom out image"
              size="xs"
              variant="ghost"
              intent="neutral"
              icon={<ZoomOut className="w-3.5 h-3.5" />}
              onClick={() => setZoomPct((z) => Math.max(75, z - 25))}
            />
            <span className="text-[11px] font-mono text-[var(--uie-text-muted)] w-10 text-center">
              {zoomPct}%
            </span>
            <IconButton
              ariaLabel="Zoom in image"
              size="xs"
              variant="ghost"
              intent="neutral"
              icon={<ZoomIn className="w-3.5 h-3.5" />}
              onClick={() => setZoomPct((z) => Math.min(175, z + 25))}
            />
          </div>
        </div>

        {/* Canvas + Observation Inspector Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Interactive Spatial Canvas */}
          <div className="lg:col-span-7 p-3 bg-[var(--uie-bg-canvas)]/50 overflow-auto flex items-center justify-center border-b lg:border-b-0 lg:border-r border-[var(--uie-border-subtle)]">
            <div
              ref={surfaceRef}
              role="region"
              aria-label="Interactive image marking canvas"
              onClick={handleCanvasClick}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={finishFreehandStroke}
              onPointerCancel={() => setDrawingPts(null)}
              style={{ width: `${zoomPct}%`, maxWidth: '100%' }}
              className={`relative select-none touch-none rounded-[var(--uie-radius-sm)] overflow-hidden border border-[var(--uie-border-default)] ${
                readOnly || disabled ? 'cursor-default' : 'cursor-crosshair'
              }`}
            >
              <img
                src={data.imageUrl}
                alt={data.imageLabel ?? field.label}
                className="w-full h-auto block pointer-events-none"
              />

              {/* Custom Freehand Strokes Overlay Layer */}
              {showMarkers && (
                <svg
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full z-10"
                >
                  {data.markers
                    .filter((m) => m.shape === 'freehand' && m.points && m.points.length > 0)
                    .map((m) => {
                      const meta = MARKER_SEVERITY_META[m.severity];
                      const active = m.id === selectedId;
                      return (
                        <path
                          key={`path-${m.id}`}
                          data-freehand-marker={m.id}
                          d={buildSmoothSvgPath(m.points!)}
                          fill="none"
                          stroke={meta.hex}
                          strokeWidth={active ? 3.5 : 2.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      );
                    })}
                  {drawingPts && drawingPts.length > 0 && (
                    <path
                      d={buildSmoothSvgPath(drawingPts)}
                      fill="none"
                      stroke={MARKER_SEVERITY_META[activeSeverity].hex}
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </svg>
              )}

              {showMarkers &&
                data.markers.map((marker, idx) => {
                  const meta = MARKER_SEVERITY_META[marker.severity];
                  const isSelected = marker.id === selectedId;
                  const isCircle = marker.shape === 'circle';
                  const isBox = marker.shape === 'box';
                  return (
                    <EngineButton
                      key={marker.id}
                      data-marker-shape={marker.shape}
                      aria-label={`Select marker ${idx + 1}: ${marker.label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedId(marker.id);
                      }}
                      style={{
                        left: `${marker.x}%`,
                        top: `${marker.y}%`,
                        borderColor: meta.hex,
                        backgroundColor:
                          isCircle || isBox ? `${meta.hex}26` : meta.hex,
                        width: isCircle
                          ? `${marker.widthPct ?? 10}%`
                          : isBox
                            ? `${marker.widthPct ?? 14}%`
                            : undefined,
                        // Enforce true 1:1 geometric circle instead of percentage-height oval stretching
                        aspectRatio: isCircle ? '1 / 1' : undefined,
                        height: isBox ? `${marker.heightPct ?? 12}%` : undefined,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 inline-flex items-center justify-center font-mono text-[10px] font-bold transition-transform ${
                        isCircle
                          ? 'aspect-square rounded-full border-2 text-white'
                          : isBox
                            ? 'rounded-[4px] border-2 text-white'
                            : 'w-6 h-6 rounded-full border-2 border-white text-white shadow-md'
                      } ${isSelected ? 'scale-125 ring-2 ring-white z-20' : 'z-10 hover:scale-110'}`}
                    >
                      {idx + 1}
                    </EngineButton>
                  );
                })}
            </div>
          </div>

          {/* Right Observation List + Inline Editor */}
          <div className="lg:col-span-5 p-3 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--uie-text-primary)]">
                Markings ({data.markers.length})
              </span>
              <span className="text-[11px] text-[var(--uie-text-muted)]">
                {readOnly
                  ? 'View mode'
                  : activeTool === 'freehand'
                    ? 'Drag on image to draw marking'
                    : 'Click image to place marking'}
              </span>
            </div>

            {data.markers.length === 0 ? (
              <div className="p-4 rounded-[var(--uie-radius-sm)] border border-dashed border-[var(--uie-border-subtle)] text-center text-xs text-[var(--uie-text-muted)]">
                Click anywhere on the image to record your first spatial marking and observation.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto uie-scroll-thin pr-1">
                {data.markers.map((m, idx) => {
                  const meta = MARKER_SEVERITY_META[m.severity];
                  const active = m.id === selectedId;
                  return (
                    <EngineButton
                      key={m.id}
                      onClick={() => setSelectedId(m.id)}
                      className={`w-full text-left p-2 rounded-[var(--uie-radius-sm)] border text-xs flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]/55'
                          : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] hover:bg-[var(--uie-bg-hover)]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          style={{ backgroundColor: meta.hex }}
                          className="w-5 h-5 rounded-full text-white text-[10px] font-mono font-bold inline-flex items-center justify-center shrink-0"
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-semibold text-[var(--uie-text-primary)] truncate">{m.label}</div>
                          <div className="text-[10px] font-mono text-[var(--uie-text-muted)]">
                            {m.x.toFixed(0)}%, {m.y.toFixed(0)}% · {m.shape}
                          </div>
                        </div>
                      </div>
                      <Badge tone={meta.badgeTone}>{meta.label}</Badge>
                    </EngineButton>
                  );
                })}
              </div>
            )}

            {selectedMarker && (cfg.allowEditMarkers ?? true) && !readOnly && (
              <div className="pt-2.5 border-t border-[var(--uie-border-subtle)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[var(--uie-accent-primary)]">
                    <Edit3 className="w-3 h-3" /> Edit Selected Observation
                  </span>
                  <IconButton
                    ariaLabel={`Delete ${selectedMarker.label}`}
                    size="xs"
                    variant="ghost"
                    intent="danger"
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() => deleteMarker(selectedMarker.id)}
                  />
                </div>

                <EngineInput
                  size="xs"
                  type="text"
                  aria-label="Observation title"
                  placeholder="Observation title (e.g. Left lower lobe opacity)"
                  value={selectedMarker.label}
                  onChange={(e) => updateMarker(selectedMarker.id, { label: e.target.value })}
                />

                <div className="grid grid-cols-2 gap-1.5">
                  <StyledSelect
                    ariaLabel="Selected severity"
                    size="xs"
                    value={selectedMarker.severity}
                    onChange={(sev) => updateMarker(selectedMarker.id, { severity: sev as MarkerSeverity })}
                    options={Object.entries(MARKER_SEVERITY_META).map(([k, meta]) => ({
                      value: k,
                      label: meta.label,
                    }))}
                  />
                  <StyledSelect
                    ariaLabel="Observation status"
                    size="xs"
                    value={selectedMarker.status}
                    onChange={(st) => updateMarker(selectedMarker.id, { status: st as ObservationStatus })}
                    options={[
                      { value: 'active', label: 'Active Finding' },
                      { value: 'monitoring', label: 'Monitoring' },
                      { value: 'resolved', label: 'Resolved' },
                    ]}
                  />
                </div>

                <EngineTextarea
                  size="xs"
                  rows={2}
                  aria-label="Clinical observation notes"
                  placeholder="Clinical observation notes, measurements, or differential…"
                  value={selectedMarker.notes ?? ''}
                  onChange={(e) => updateMarker(selectedMarker.id, { notes: e.target.value })}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);
ImageMarkerField.displayName = 'ImageMarkerField';

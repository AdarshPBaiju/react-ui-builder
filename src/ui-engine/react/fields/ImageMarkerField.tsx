import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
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
  DEFAULT_IMAGE_TEMPLATES,
  MARKER_SEVERITY_META,
  clampPct,
  normalizeImageMarkerValue,
  type ImageAnnotationMarker,
  type ImageMarkerShape,
  type ImageMarkerValue,
  type MarkerDrawPoint,
  type MarkerSeverity,
  type AnnotationStatus,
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
 * allows uploading or selecting a reference image, placing pins/regions,
 * and adding or editing annotation metadata cleanly synced with form values.
 */
export const ImageMarkerField: React.FC<FieldComponentProps & { inputId: string }> = React.memo(
  ({ field, value, onChange, onBlur, disabled, readOnly, inputId }) => {
    const cfg = field.imageMarkerConfig ?? {};
    const [remoteImages, setRemoteImages] = useState<Array<{ id: string; label: string; imageUrl: string }> | null>(null);
    const [busy, setBusy] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saved, setSaved] = useState(false);
    const [loadAttempt, setLoadAttempt] = useState(0);
    const requestRef = useRef<AbortController | null>(null);
    const templates = remoteImages ?? cfg.presetImages ?? DEFAULT_IMAGE_TEMPLATES;
    const severityOptions = cfg.severityOptions ?? Object.entries(MARKER_SEVERITY_META).map(([value, meta]) => ({ value: value as MarkerSeverity, label: meta.label }));
    const statusOptions = cfg.statusOptions ?? [{ value: 'active', label: 'Active' }, { value: 'monitoring', label: 'Monitoring' }, { value: 'resolved', label: 'Resolved' }];
    const severityMeta = (value: MarkerSeverity) => {
      const option = cfg.severityOptions?.find((item) => item.value === value);
      const base = MARKER_SEVERITY_META[value] ?? MARKER_SEVERITY_META.info;
      return { ...base, label: option?.label ?? base.label, hex: option?.color ?? base.hex };
    };
    useEffect(() => {
      const load = cfg.dataSource?.loadImages;
      if (!load) { setRemoteImages(null); setLoading(false); return; }
      const controller = new AbortController();
      setLoading(true); setError(null);
      load(controller.signal).then((images) => { if (!controller.signal.aborted) setRemoteImages(images); })
        .catch((err) => { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Unable to load images.'); })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
      return () => controller.abort();
    }, [cfg.dataSource?.loadImages, loadAttempt]);
    useEffect(() => () => requestRef.current?.abort(), []);
    const locked = disabled || busy || loading;
    const data: ImageMarkerValue = useMemo(
      () => normalizeImageMarkerValue(value, cfg.defaultImageUrl ?? templates[0]?.imageUrl),
      [value, cfg.defaultImageUrl, templates]
    );

    const [toolChoice, setActiveTool] = useState<ImageMarkerShape>(cfg.allowedShapes?.[0] ?? 'pin');
    const activeTool = cfg.allowedShapes && !cfg.allowedShapes.includes(toolChoice) ? cfg.allowedShapes[0] : toolChoice;
    const [severityChoice, setActiveSeverity] = useState<MarkerSeverity>('warning');
    const activeSeverity = severityOptions.some((option) => option.value === severityChoice) ? severityChoice : severityOptions[0]?.value ?? 'warning';
    const [selectedId, setSelectedId] = useState<string | null>(data.markers[0]?.id ?? null);
    const [showMarkers, setShowMarkers] = useState(true);
    const [zoomPct, setZoomPct] = useState(100);
    const [drawingPts, setDrawingPts] = useState<MarkerDrawPoint[] | null>(null);
    const surfaceRef = useRef<HTMLDivElement>(null);
    const arrowHeadId = useId().replace(/:/g, '');
    const [inspectorTab, setInspectorTab] = useState<'list' | 'details'>('list');
    const [mobilePane, setMobilePane] = useState<'canvas' | 'inspector'>('canvas');
    const [preview, setPreview] = useState<ImageAnnotationMarker | null>(null);
    const previewRef = useRef<ImageAnnotationMarker | null>(null);
    const gesture = useRef<{ kind: 'create' | 'move' | 'resize' | 'endpoint'; start: MarkerDrawPoint; marker: ImageAnnotationMarker } | null>(null);
    const suppressCanvasClick = useRef(false);
    const displayMarkers = preview ? data.markers.some((marker) => marker.id === preview.id) ? data.markers.map((marker) => marker.id === preview.id ? preview : marker) : [...data.markers, preview] : data.markers;
    const selectMarker = (id: string) => { setSelectedId(id); setInspectorTab('details'); setMobilePane('inspector'); };
    const createMarker = (point: MarkerDrawPoint): ImageAnnotationMarker => ({
      id: globalThis.crypto?.randomUUID?.() ?? `m_${Date.now()}_${data.markers.length}`,
      ...point, shape: activeTool ?? 'pin', label: `Annotation #${data.markers.length + 1}`,
      severity: activeSeverity, category: cfg.categories?.[0], status: (statusOptions[0]?.value ?? 'active') as AnnotationStatus,
      updatedAt: new Date().toISOString(),
    });
    const startGesture = (e: React.PointerEvent, kind: 'move' | 'resize' | 'endpoint', marker: ImageAnnotationMarker) => {
      e.stopPropagation(); setSelectedId(marker.id); setInspectorTab('details');
      if (locked || readOnly || cfg.allowEditMarkers === false || (kind === 'move' ? cfg.allowMoveMarkers === false : cfg.allowResizeMarkers === false)) return;
      suppressCanvasClick.current = false;
      gesture.current = { kind, start: getNormalizedPoint(e.clientX, e.clientY), marker };
      surfaceRef.current?.setPointerCapture?.(e.pointerId);
    };
    const finishGesture = () => {
      if (gesture.current) {
        const next = previewRef.current;
        if (next) {
          commitData({ ...data, markers: gesture.current.kind === 'create' ? [...data.markers, next] : data.markers.map((marker) => marker.id === next.id ? next : marker) });
          selectMarker(next.id); suppressCanvasClick.current = true;
        }
        gesture.current = null; previewRef.current = null; setPreview(null);
        return;
      }
      finishFreehandStroke();
    };

    const selectedMarker = data.markers.find((m) => m.id === selectedId) ?? null;

    const commitData = (next: ImageMarkerValue) => {
      if (locked || readOnly) return;
      setSaved(false);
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
      if (locked || readOnly || !activeTool) return;
      if ((e.target as HTMLElement)?.closest('button')) return;
      suppressCanvasClick.current = false;
      if (activeTool !== 'freehand' && activeTool !== 'pin') {
        if (data.markers.length >= (cfg.maxMarkers ?? Infinity)) { setError('Maximum annotations reached.'); return; }
        gesture.current = { kind: 'create', start: getNormalizedPoint(e.clientX, e.clientY), marker: createMarker(getNormalizedPoint(e.clientX, e.clientY)) };
        e.currentTarget.setPointerCapture?.(e.pointerId);
        return;
      }
      if (activeTool !== 'freehand') return;
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore in test runtimes
      }
      const pt = getNormalizedPoint(e.clientX, e.clientY);
      setDrawingPts([pt]);
    };

    const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = gesture.current;
      if (drag && !locked && !readOnly) {
        const point = getNormalizedPoint(e.clientX, e.clientY);
        const dx = point.x - drag.start.x, dy = point.y - drag.start.y;
        if (Math.abs(dx) + Math.abs(dy) < 0.5 && !previewRef.current) return;
        let next = { ...drag.marker, updatedAt: new Date().toISOString() };
        if (drag.kind === 'move') {
          const points = drag.marker.points ?? [];
          const xs = [drag.marker.x, drag.marker.endX ?? drag.marker.x, ...points.map((p) => p.x)];
          const ys = [drag.marker.y, drag.marker.endY ?? drag.marker.y, ...points.map((p) => p.y)];
          const moveX = Math.max(2 - Math.min(...xs), Math.min(98 - Math.max(...xs), dx));
          const moveY = Math.max(2 - Math.min(...ys), Math.min(98 - Math.max(...ys), dy));
          next = { ...next, x: drag.marker.x + moveX, y: drag.marker.y + moveY,
            endX: drag.marker.endX === undefined ? undefined : drag.marker.endX + moveX,
            endY: drag.marker.endY === undefined ? undefined : drag.marker.endY + moveY,
            points: drag.marker.points?.map((p) => ({ x: p.x + moveX, y: p.y + moveY })) };
        } else if (drag.kind === 'endpoint' || (drag.kind === 'create' && next.shape === 'arrow')) {
          next.endX = point.x; next.endY = point.y;
        } else if (drag.kind === 'resize') {
          next.widthPct = Math.max(2, Math.min(96, Math.abs(point.x - next.x) * 2));
          next.heightPct = Math.max(2, Math.min(96, Math.abs(point.y - next.y) * 2));
        } else {
          next.x = (drag.start.x + point.x) / 2; next.y = (drag.start.y + point.y) / 2;
          next.widthPct = Math.max(2, Math.abs(dx)); next.heightPct = Math.max(2, Math.abs(dy));
        }
        previewRef.current = next; setPreview(next); return;
      }
      if (!drawingPts || activeTool !== 'freehand' || locked || readOnly) return;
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
      if (data.markers.length >= (cfg.maxMarkers ?? Infinity)) { setDrawingPts(null); setError('Maximum annotations reached.'); return; }
      const idx = data.markers.length + 1;
      const nextMarker: ImageAnnotationMarker = {
        id: globalThis.crypto?.randomUUID?.() ?? `m_${Date.now()}_${idx}`,
        x: centroidX,
        y: centroidY,
        points: pts,
        shape: 'freehand',
        label: `Custom Draw #${idx}`,
        category: cfg.categories?.[0],
        notes: '',
        severity: activeSeverity,
        status: (statusOptions[0]?.value ?? 'active') as AnnotationStatus,
        updatedAt: new Date().toISOString(),
      };
      setDrawingPts(null);
      commitData({ ...data, markers: [...data.markers, nextMarker] });
      selectMarker(nextMarker.id);
    };

    const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
      if (suppressCanvasClick.current) { suppressCanvasClick.current = false; return; }
      if (locked || readOnly || !activeTool || !surfaceRef.current || activeTool === 'freehand') return;
      if ((e.target as HTMLElement).closest('button')) return;
      const { x, y } = getNormalizedPoint(e.clientX, e.clientY);

      if (data.markers.length >= (cfg.maxMarkers ?? Infinity)) { setDrawingPts(null); setError('Maximum annotations reached.'); return; }
      const idx = data.markers.length + 1;
      const nextMarker: ImageAnnotationMarker = {
        id: globalThis.crypto?.randomUUID?.() ?? `m_${Date.now()}_${idx}`,
        x,
        y,
        widthPct: activeTool === 'circle' ? 10 : activeTool === 'box' ? 14 : undefined,
        heightPct: activeTool === 'box' ? 12 : undefined,
        endX: activeTool === 'arrow' ? clampPct(x + 15) : undefined,
        endY: activeTool === 'arrow' ? clampPct(y - 15) : undefined,
        shape: activeTool,
        label: `Annotation #${idx}`,
        category: cfg.categories?.[0],
        notes: '',
        severity: activeSeverity,
        status: (statusOptions[0]?.value ?? 'active') as AnnotationStatus,
        updatedAt: new Date().toISOString(),
      };
      commitData({ ...data, markers: [...data.markers, nextMarker] });
      selectMarker(nextMarker.id);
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
        style={{ '--uie-annotation-height': `${Math.max(360, cfg.workspaceHeight ?? 480)}px` } as React.CSSProperties}
        className="uie-specialty-input uie-annotation-field rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] overflow-hidden"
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
                    disabled={locked}
                    aria-pressed={active}
                    onClick={() => setActiveTool(tool.id)}
                    className={`h-7 px-2 rounded-[var(--uie-radius-sm)] inline-flex items-center gap-1 text-[11px] font-semibold border transition-colors ${
                      active
                        ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                        : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                    }`}
                  >
                    {tool.icon}
                    <span>{cfg.toolLabels?.[tool.id] ?? tool.label}</span>
                  </EngineButton>
                );
              })}

            {!readOnly && (
              <div style={{ width: 160, maxWidth: '100%' }}><StyledSelect
                ariaLabel="Marker severity"
                disabled={locked}
                size="xs"
                value={activeSeverity}
                onChange={(val) => setActiveSeverity(val as MarkerSeverity)}
                className="w-28"
                options={severityOptions}
              /></div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {templates.length > 1 && !readOnly && (
              <StyledSelect
                ariaLabel="Reference image"
                disabled={locked}
                size="xs"
                value={data.imageUrl}
                onChange={(url) => {
                  const found = templates.find((t) => t.imageUrl === url);
                  commitData({ ...data, imageUrl: url, imageLabel: found?.label, markers: cfg.imageChangePolicy === 'preserve' ? data.markers : [] });
                  setSelectedId(null);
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
                  aria-label="Upload annotation image"
                  accept="image/*"
                  disabled={locked}
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]; e.target.value = '';
                    if (!file || locked || readOnly) return;
                    if (!file.type.startsWith('image/')) { setError('Choose an image file.'); return; }
                    if (file.size > (cfg.maxUploadBytes ?? 10 * 1024 * 1024)) { setError('Image exceeds the upload size limit.'); return; }
                    const controller = new AbortController(); requestRef.current?.abort(); requestRef.current = controller;
                    setBusy(true); setError(null);
                    try {
                      const image = cfg.dataSource?.uploadImage
                        ? await cfg.dataSource.uploadImage(file, controller.signal)
                        : await new Promise<{ imageUrl: string; label: string }>((resolve, reject) => {
                          const reader = new FileReader(); reader.onerror = () => reject(new Error('Unable to read image.'));
                          reader.onload = () => resolve({ imageUrl: String(reader.result), label: file.name }); reader.readAsDataURL(file);
                        });
                      if (!controller.signal.aborted) {
                        commitData({ ...data, imageUrl: image.imageUrl, imageLabel: image.label ?? file.name, markers: cfg.imageChangePolicy === 'preserve' ? data.markers : [] });
                        setSelectedId(null);
                      }
                    } catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Image upload failed.'); }
                    finally { if (!controller.signal.aborted) setBusy(false); }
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

        {(loading || busy || error || saved || cfg.dataSource?.save) && <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--uie-border-subtle)] text-xs">
          <span role={error ? 'alert' : 'status'}>{error ?? (loading ? 'Loading reference images...' : busy ? 'Processing...' : saved ? 'Annotations saved.' : 'Changes are included in the form value.')}</span>
          {error && cfg.dataSource?.loadImages && <EngineButton disabled={locked} onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Reload images</EngineButton>}
          {cfg.dataSource?.save && !readOnly && <EngineButton disabled={locked} className="px-3 py-1.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]"
            onClick={async () => {
              const controller = new AbortController(); requestRef.current?.abort(); requestRef.current = controller;
              setBusy(true); setError(null); setSaved(false);
              try { await cfg.dataSource!.save!(structuredClone(data), controller.signal); if (!controller.signal.aborted) setSaved(true); }
              catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Unable to save annotations.'); }
              finally { if (!controller.signal.aborted) setBusy(false); }
            }}>Save annotations</EngineButton>}
        </div>}

        <div className="uie-annotation-view-tabs gap-2 p-2 border-b border-[var(--uie-border-subtle)]">
          <EngineButton aria-pressed={mobilePane === 'canvas'} onClick={() => setMobilePane('canvas')} className="flex-1 py-2 text-xs font-semibold bg-[var(--uie-bg-subtle)] rounded">Canvas</EngineButton>
          <EngineButton aria-pressed={mobilePane === 'inspector'} onClick={() => setMobilePane('inspector')} className="flex-1 py-2 text-xs font-semibold bg-[var(--uie-bg-subtle)] rounded">Inspector ({data.markers.length})</EngineButton>
        </div>
        {/* Canvas + Annotation Inspector Grid */}
        <div className="uie-annotation-workspace" data-mobile-pane={mobilePane}>
          {/* Interactive Spatial Canvas */}
          <div className={`uie-annotation-canvas min-h-0 p-3 bg-[var(--uie-bg-subtle)]/50 overflow-auto flex items-center ${zoomPct > 100 ? 'justify-start' : 'justify-center'} border-b border-[var(--uie-border-subtle)]`}>
            <div
              ref={surfaceRef}
              role="region"
              aria-label="Interactive image marking canvas"
              onClick={handleCanvasClick}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={finishGesture}
              onPointerCancel={() => { gesture.current = null; previewRef.current = null; setPreview(null); setDrawingPts(null); }}
              style={{ width: `${zoomPct}%`, maxWidth: 'none', flexShrink: 0 }}
              className={`uie-specialty-input relative select-none touch-none rounded-[var(--uie-radius-sm)] overflow-hidden border border-[var(--uie-border-default)] ${
                readOnly || locked ? 'cursor-default' : 'cursor-crosshair'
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
                  <defs>{displayMarkers.filter((marker) => marker.shape === 'arrow').map((marker) => <marker key={marker.id} id={`${arrowHeadId}-${marker.id}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill={severityMeta(marker.severity).hex} /></marker>)}</defs>
                  {displayMarkers.filter((marker) => marker.shape === 'arrow').map((marker) => (
                    <line key={`arrow-${marker.id}`} data-direction-marker={marker.id}
                      x1={marker.x} y1={marker.y} x2={marker.endX ?? clampPct(marker.x + 15)} y2={marker.endY ?? clampPct(marker.y - 15)}
                      stroke={severityMeta(marker.severity).hex} strokeWidth="2.5" vectorEffect="non-scaling-stroke" markerEnd={`url(#${arrowHeadId}-${marker.id})`} />
                  ))}
                  {displayMarkers
                    .filter((m) => m.shape === 'freehand' && m.points && m.points.length > 0)
                    .map((m) => {
                      const meta = severityMeta(m.severity);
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
                      stroke={severityMeta(activeSeverity).hex}
                      strokeWidth={3}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </svg>
              )}

              {showMarkers &&
                displayMarkers.map((marker, idx) => {
                  const meta = severityMeta(marker.severity);
                  const isSelected = marker.id === selectedId;
                  const isCircle = marker.shape === 'circle';
                  const isBox = marker.shape === 'box';
                  return (
                    <EngineButton
                      key={marker.id}
                      data-marker-shape={marker.shape}
                      aria-label={`Select marker ${idx + 1}: ${marker.label}`}
                      onPointerDown={(e) => startGesture(e, 'move', marker)}
                      onKeyDown={(e) => {
                        if (readOnly || locked || cfg.allowEditMarkers === false) return;
                        if (e.key === 'Delete' && cfg.allowDeleteMarkers !== false) { e.preventDefault(); deleteMarker(marker.id); }
                        if (cfg.allowMoveMarkers !== false && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
                          e.preventDefault(); const step = e.shiftKey ? 5 : 1;
                          const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
                          const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
                          updateMarker(marker.id, { x: clampPct(marker.x + dx), y: clampPct(marker.y + dy),
                            endX: marker.endX === undefined ? undefined : clampPct(marker.endX + dx),
                            endY: marker.endY === undefined ? undefined : clampPct(marker.endY + dy),
                            points: marker.points?.map((point) => ({ x: clampPct(point.x + dx), y: clampPct(point.y + dy) })) });
                        }
                      }}
                      onClick={(e) => { e.stopPropagation(); setSelectedId(marker.id); setInspectorTab('details'); }}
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
                      } ${isSelected ? 'ring-2 ring-white z-20' : 'z-10 hover:ring-2 hover:ring-white'}`}
                    >
                      {idx + 1}
                    </EngineButton>
                  );
                })}
              {showMarkers && selectedMarker && !readOnly && !locked && cfg.allowEditMarkers !== false && cfg.allowResizeMarkers !== false && ['box', 'circle', 'arrow'].includes(selectedMarker.shape) && (() => {
                const marker = preview?.id === selectedMarker.id ? preview : selectedMarker;
                const point = marker.shape === 'arrow' ? { x: marker.endX ?? clampPct(marker.x + 15), y: marker.endY ?? clampPct(marker.y - 15) }
                  : { x: marker.x + (marker.widthPct ?? 14) / 2, y: marker.y + (marker.shape === 'circle' ? ((marker.widthPct ?? 10) * (surfaceRef.current?.clientWidth ?? 1) / (surfaceRef.current?.clientHeight || 1)) : (marker.heightPct ?? 12)) / 2 };
                return <EngineButton aria-label={marker.shape === 'arrow' ? 'Drag arrow endpoint' : 'Resize selected shape'}
                  onPointerDown={(e) => startGesture(e, marker.shape === 'arrow' ? 'endpoint' : 'resize', marker)}
                  onClick={(e) => e.stopPropagation()} style={{ left: `${point.x}%`, top: `${point.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 bg-white border-2 border-[var(--uie-accent-primary)] z-30 cursor-nwse-resize rounded-sm" />;
              })()}
            </div>
          </div>

          {/* Right Annotation List + Inline Editor */}
          <div className="uie-annotation-inspector min-w-0 min-h-0 p-3 flex flex-col gap-3">
            <div className="flex gap-1 border-b border-[var(--uie-border-subtle)] pb-2" aria-label="Annotation inspector tabs">
              <EngineButton aria-pressed={inspectorTab === 'list'} onClick={() => setInspectorTab('list')} className="px-2 py-1.5 rounded bg-[var(--uie-bg-subtle)] text-xs font-semibold">Annotations ({data.markers.length})</EngineButton>
              <EngineButton aria-pressed={inspectorTab === 'details'} disabled={!selectedMarker} onClick={() => setInspectorTab('details')} className="px-2 py-1.5 rounded bg-[var(--uie-bg-subtle)] text-xs font-semibold">Selected details</EngineButton>
            </div>
            <div className="text-[11px] text-[var(--uie-text-muted)]">{readOnly ? 'View annotations' : 'Drag shapes to draw. Drag a marker to move; use its handle to resize.'}</div>
            <div className="uie-annotation-inspector-body flex-1 min-h-0 overflow-y-auto uie-scroll-thin">
            {inspectorTab === 'list' && <>

            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--uie-text-primary)]">
                Markings ({data.markers.length})
              </span>
              <span className="text-[11px] text-[var(--uie-text-muted)]">
                {readOnly
                  ? 'View mode'
                  : activeTool === 'freehand'
                    ? 'Freehand drawing'
                    : 'Select a marker to edit'}
              </span>
            </div>

            {data.markers.length === 0 ? (
              <div className="p-4 rounded-[var(--uie-radius-sm)] border border-dashed border-[var(--uie-border-subtle)] text-center text-xs text-[var(--uie-text-muted)]">
                Click anywhere on the image to record your first spatial annotation.
              </div>
            ) : (
              <div className="space-y-1.5 pr-1">
                {data.markers.map((m, idx) => {
                  const meta = severityMeta(m.severity);
                  const active = m.id === selectedId;
                  return (
                    <EngineButton
                      key={m.id}
                      onClick={() => selectMarker(m.id)}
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

            </>}
            {inspectorTab === 'details' && selectedMarker && (cfg.allowEditMarkers ?? true) && !readOnly && !locked && (
              <div className="pt-2.5 border-t border-[var(--uie-border-subtle)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[var(--uie-accent-primary)]">
                    <Edit3 className="w-3 h-3" /> Edit Selected Annotation
                  </span>
                  {cfg.allowDeleteMarkers !== false && <IconButton
                    ariaLabel={`Delete ${selectedMarker.label}`}
                    size="xs"
                    variant="ghost"
                    intent="danger"
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                    onClick={() => deleteMarker(selectedMarker.id)}
                  />}
                </div>

                <EngineInput
                  size="xs"
                  type="text"
                  aria-label="Annotation title"
                  placeholder="Annotation title"
                  value={selectedMarker.label}
                  onChange={(e) => updateMarker(selectedMarker.id, { label: e.target.value })}
                />

                <div className="grid grid-cols-2 gap-1.5">
                  <StyledSelect
                    ariaLabel="Selected severity"
                    size="xs"
                    value={selectedMarker.severity}
                    onChange={(sev) => updateMarker(selectedMarker.id, { severity: sev as MarkerSeverity })}
                    options={severityOptions}
                  />
                  <StyledSelect
                    ariaLabel="Annotation status"
                    size="xs"
                    value={selectedMarker.status}
                    onChange={(st) => updateMarker(selectedMarker.id, { status: st as AnnotationStatus })}
                    options={statusOptions}
                  />
                </div>

                <details className="rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] p-2">
                  <summary className="text-xs font-semibold cursor-pointer">Position &amp; dimensions</summary>
                  <div className="grid grid-cols-2 gap-2 mt-2">
                  {([
                    ...(cfg.allowMoveMarkers !== false ? [['x', 'X (%)'], ['y', 'Y (%)']] : []),
                    ...(cfg.allowResizeMarkers !== false && ['box', 'circle'].includes(selectedMarker.shape) ? [['widthPct', 'Width (%)'], ...(selectedMarker.shape === 'box' ? [['heightPct', 'Height (%)']] : [])] : []),
                    ...(cfg.allowResizeMarkers !== false && selectedMarker.shape === 'arrow' ? [['endX', 'End X (%)'], ['endY', 'End Y (%)']] : []),
                  ] as Array<[keyof ImageAnnotationMarker, string]>).map(([key, label]) => <label key={key} className="space-y-1 text-[11px] text-[var(--uie-text-secondary)]">
                    <span>{label}</span><EngineInput type="number" size="xs" aria-label={label} min={2} max={98} step={1}
                      value={Number(selectedMarker[key] ?? (key === 'endX' ? clampPct(selectedMarker.x + 15) : key === 'endY' ? clampPct(selectedMarker.y - 15) : 10))}
                      onChange={(e) => { if (e.target.value !== '' && Number.isFinite(Number(e.target.value))) updateMarker(selectedMarker.id, { [key]: clampPct(Number(e.target.value)) }); }} />
                  </label>)}
                  </div>
                </details>
                {cfg.categories && <StyledSelect ariaLabel="Annotation category" size="xs" value={selectedMarker.category ?? ''}
                  options={cfg.categories.map((category) => ({ value: category, label: category }))}
                  onChange={(category) => updateMarker(selectedMarker.id, { category })} />}
                <EngineTextarea
                  size="xs"
                  rows={2}
                  aria-label="Annotation notes"
                  placeholder="Notes, measurements, or findings"
                  value={selectedMarker.notes ?? ''}
                  onChange={(e) => updateMarker(selectedMarker.id, { notes: e.target.value })}
                />
              </div>
            )}
            {inspectorTab === 'details' && selectedMarker && (readOnly || cfg.allowEditMarkers === false) && <div className="space-y-2 text-xs"><strong>{selectedMarker.label}</strong><p>{selectedMarker.notes || 'No notes.'}</p></div>}
            </div>
          </div>
        </div>
      </div>
    );
  }
);
ImageMarkerField.displayName = 'ImageMarkerField';

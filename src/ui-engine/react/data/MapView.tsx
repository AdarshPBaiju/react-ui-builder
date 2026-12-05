import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { LocateFixed, MapPin, Minus, Plus, Search } from 'lucide-react';
import { EngineInput } from '../primitives/EngineInput';
import { StyledSelect, type StyledSelectOption } from '../primitives/StyledSelect';

export interface MapLocation { id: string; label: string; latitude: number; longitude: number; description?: string; group?: string; href?: string; color?: string }
export interface MapBounds { north: number; south: number; east: number; west: number }
export interface MapBaseLayer { id: string; label: string; tileUrlTemplate: string; attribution: string }
export interface MapViewport { latitude: number; longitude: number; zoom: number }
export interface MapViewProps {
  locations: MapLocation[];
  bounds?: MapBounds;
  baseLayers?: MapBaseLayer[];
  initialCenter?: { latitude: number; longitude: number };
  initialZoom?: number;
  minZoom?: number;
  maxZoom?: number;
  tileSize?: number;
  clusterDistance?: number;
  onSelect?: (location: MapLocation) => void;
  onViewportChange?: (viewport: MapViewport) => void;
  title?: string;
  className?: string;
}

export const OPEN_STREET_MAP_LAYER: MapBaseLayer = {
  id: 'openstreetmap',
  label: 'OpenStreetMap',
  tileUrlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© OpenStreetMap contributors',
};

const MAX_LATITUDE = 85.0511287798;
const DEFAULT_MIN_ZOOM = 2;
const DEFAULT_MAX_ZOOM = 18;
const DEFAULT_TILE_SIZE = 256;
const DEFAULT_CLUSTER_DISTANCE = 48;
type WorldPoint = { x: number; y: number };
type PixelSize = { width: number; height: number };

function toWorld(latitude: number, longitude: number, zoom: number, tileSize: number): WorldPoint {
  const scale = tileSize * 2 ** zoom;
  const lat = Math.max(-MAX_LATITUDE, Math.min(MAX_LATITUDE, latitude)) * Math.PI / 180;
  return { x: (longitude + 180) / 360 * scale, y: (1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2 * scale };
}

function fromWorld(point: WorldPoint, zoom: number, tileSize: number): { latitude: number; longitude: number } {
  const scale = tileSize * 2 ** zoom;
  const longitude = point.x / scale * 360 - 180;
  const n = Math.PI - 2 * Math.PI * point.y / scale;
  const latitude = 180 / Math.PI * Math.atan(Math.sinh(n));
  return { latitude, longitude };
}

function formatTileUrl(template: string, zoom: number, x: number, y: number, count: number) {
  const wrappedX = ((x % count) + count) % count;
  return template.replaceAll('{z}', String(zoom)).replaceAll('{x}', String(wrappedX)).replaceAll('{y}', String(y)).replaceAll('{-y}', String(count - y - 1));
}

function getFittedViewport(locations: MapLocation[], size: PixelSize, tileSize: number, minZoom: number, maxZoom: number): { center: WorldPoint; zoom: number } {
  if (!locations.length) return { center: toWorld(20, 0, minZoom, tileSize), zoom: minZoom };
  const points = locations.map((location) => toWorld(location.latitude, location.longitude, 0, tileSize));
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const centerAtZero = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const spanX = Math.max(1, Math.max(...xs) - Math.min(...xs));
  const spanY = Math.max(1, Math.max(...ys) - Math.min(...ys));
  const usableWidth = Math.max(160, size.width * 0.72);
  const usableHeight = Math.max(140, size.height * 0.72);
  const zoom = Math.max(minZoom, Math.min(maxZoom, Math.floor(Math.log2(Math.min(usableWidth / spanX, usableHeight / spanY)))));
  return { center: { x: centerAtZero.x * 2 ** zoom, y: centerAtZero.y * 2 ** zoom }, zoom };
}

/** Free, no-key slippy map with OSM tiles, marker clustering, search, and host-selectable layers. */
export function MapView({
  locations,
  bounds,
  baseLayers = [OPEN_STREET_MAP_LAYER],
  initialCenter,
  initialZoom,
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM,
  tileSize = DEFAULT_TILE_SIZE,
  clusterDistance = DEFAULT_CLUSTER_DISTANCE,
  onSelect,
  onViewportChange,
  title = 'Map view',
  className = '',
}: MapViewProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const [size, setSize] = useState<PixelSize>({ width: 800, height: 380 });
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [layerId, setLayerId] = useState(baseLayers[0]?.id ?? '');
  const [view, setView] = useState(() => {
    const zoom = Math.max(minZoom, Math.min(maxZoom, initialZoom ?? minZoom));
    if (initialCenter || initialZoom != null) {
      const center = initialCenter ?? (locations.length ? { latitude: locations[0].latitude, longitude: locations[0].longitude } : { latitude: 20, longitude: 0 });
      return { center: toWorld(center.latitude, center.longitude, zoom, tileSize), zoom };
    }
    return getFittedViewport(locations, { width: 800, height: 380 }, tileSize, minZoom, maxZoom);
  });
  const layer = baseLayers.find((item) => item.id === layerId) ?? baseLayers[0];
  const groups = useMemo(() => [...new Set(locations.map((location) => location.group).filter(Boolean))] as string[], [locations]);
  const visible = useMemo(() => locations.filter((location) => (group === 'all' || location.group === group) && `${location.label} ${location.description ?? ''} ${location.group ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [locations, group, query]);
  const selected = locations.find((location) => location.id === selectedId);
  const groupOptions: StyledSelectOption[] = [{ value: 'all', label: 'All groups' }, ...groups.map((value) => ({ value, label: value }))];
  const layerOptions: StyledSelectOption[] = baseLayers.map((item) => ({ value: item.id, label: item.label }));
  const zoomScale = tileSize * 2 ** view.zoom;

  useEffect(() => {
    const element = mapRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect?.width && rect.height) setSize({ width: rect.width, height: rect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!onViewportChange) return;
    const center = fromWorld(view.center, view.zoom, tileSize);
    onViewportChange({ ...center, zoom: view.zoom });
  }, [onViewportChange, tileSize, view]);

  useEffect(() => {
    if (!baseLayers.some((item) => item.id === layerId)) setLayerId(baseLayers[0]?.id ?? '');
  }, [baseLayers, layerId]);

  const tileSet = useMemo(() => {
    if (!layer || size.width <= 0 || size.height <= 0) return [];
    const count = 2 ** view.zoom;
    const firstX = Math.floor((view.center.x - size.width / 2) / tileSize);
    const lastX = Math.floor((view.center.x + size.width / 2) / tileSize);
    const firstY = Math.max(0, Math.floor((view.center.y - size.height / 2) / tileSize));
    const lastY = Math.min(count - 1, Math.floor((view.center.y + size.height / 2) / tileSize));
    const tiles: Array<{ id: string; src: string; left: number; top: number }> = [];
    for (let x = firstX - 1; x <= lastX + 1; x += 1) {
      for (let y = firstY - 1; y <= lastY + 1; y += 1) {
        if (y < 0 || y >= count) continue;
        tiles.push({
          id: `${view.zoom}/${x}/${y}`,
          src: formatTileUrl(layer.tileUrlTemplate, view.zoom, x, y, count),
          left: x * tileSize - view.center.x + size.width / 2,
          top: y * tileSize - view.center.y + size.height / 2,
        });
      }
    }
    return tiles;
  }, [layer, size, tileSize, view]);

  const markers = useMemo(() => {
    const projected = visible.map((location) => {
      const point = toWorld(location.latitude, location.longitude, view.zoom, tileSize);
      const wrap = zoomScale;
      let dx = point.x - view.center.x;
      if (dx > wrap / 2) dx -= wrap;
      if (dx < -wrap / 2) dx += wrap;
      return { location, left: dx + size.width / 2, top: point.y - view.center.y + size.height / 2 };
    }).filter((marker) => marker.left >= -clusterDistance && marker.left <= size.width + clusterDistance && marker.top >= -clusterDistance && marker.top <= size.height + clusterDistance);
    const bins = new Map<string, typeof projected>();
    for (const marker of projected) {
      const key = `${Math.floor(marker.left / clusterDistance)}:${Math.floor(marker.top / clusterDistance)}`;
      bins.set(key, [...(bins.get(key) ?? []), marker]);
    }
    return [...bins.values()].map((items) => ({
      items,
      left: items.reduce((total, item) => total + item.left, 0) / items.length,
      top: items.reduce((total, item) => total + item.top, 0) / items.length,
    }));
  }, [visible, view, tileSize, size, clusterDistance, zoomScale]);

  const fitToLocations = useCallback(() => {
    if (bounds) {
      const points = [toWorld(bounds.north, bounds.west, 0, tileSize), toWorld(bounds.south, bounds.east, 0, tileSize)];
      const centerAtZero = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
      const spanX = Math.max(1, Math.abs(points[1].x - points[0].x));
      const spanY = Math.max(1, Math.abs(points[1].y - points[0].y));
      const zoom = Math.max(minZoom, Math.min(maxZoom, Math.floor(Math.log2(Math.min(Math.max(160, size.width * .72) / spanX, Math.max(140, size.height * .72) / spanY)))));
      setView({ zoom, center: { x: centerAtZero.x * 2 ** zoom, y: centerAtZero.y * 2 ** zoom } });
      return;
    }
    setView(getFittedViewport(visible.length ? visible : locations, size, tileSize, minZoom, maxZoom));
  }, [bounds, visible, locations, size, tileSize, minZoom, maxZoom]);

  const zoomTo = useCallback((nextZoom: number, anchor?: { x: number; y: number }) => {
    const zoom = Math.max(minZoom, Math.min(maxZoom, nextZoom));
    if (zoom === view.zoom) return;
    const factor = 2 ** (zoom - view.zoom);
    const offsetX = anchor ? anchor.x - size.width / 2 : 0;
    const offsetY = anchor ? anchor.y - size.height / 2 : 0;
    setView((current) => ({
      zoom,
      center: {
        x: (current.center.x + offsetX) * factor - offsetX,
        y: (current.center.y + offsetY) * factor - offsetY,
      },
    }));
  }, [maxZoom, minZoom, size, view.zoom]);

  const selectLocation = (location: MapLocation) => { setSelectedId(location.id); onSelect?.(location); };
  const panBy = (dx: number, dy: number) => setView((current) => ({ ...current, center: { x: current.center.x + dx, y: Math.max(0, Math.min(tileSize * 2 ** current.zoom, current.center.y + dy)) } }));
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    dragRef.current = { ...drag, x: event.clientX, y: event.clientY };
    panBy(-dx, -dy);
  };
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const delta = Math.max(32, tileSize / 2);
    if (event.key === 'ArrowLeft') { event.preventDefault(); panBy(-delta, 0); }
    if (event.key === 'ArrowRight') { event.preventDefault(); panBy(delta, 0); }
    if (event.key === 'ArrowUp') { event.preventDefault(); panBy(0, -delta); }
    if (event.key === 'ArrowDown') { event.preventDefault(); panBy(0, delta); }
    if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomTo(view.zoom + 1); }
    if (event.key === '-') { event.preventDefault(); zoomTo(view.zoom - 1); }
  };
  const handleWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (event.deltaY === 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    zoomTo(view.zoom + (event.deltaY < 0 ? 1 : -1), { x: event.clientX - rect.left, y: event.clientY - rect.top });
  };

  return <section data-uie-universal-actions className={`min-w-0 space-y-4 ${className}`} aria-labelledby="map-view-title">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="map-view-title" className="inline-flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]"><MapPin className="h-5 w-5 text-[var(--uie-accent-primary)]" />{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Pan the map, zoom into clusters, or select a location to inspect its details.</p></div><span className="text-sm tabular-nums text-[var(--uie-text-secondary)]">{visible.length} {visible.length === 1 ? 'location' : 'locations'}</span></header>
    <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(260px,.5fr)]">
      <div ref={mapRef} role="group" aria-label="Interactive location map" tabIndex={0} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={() => { dragRef.current = null; }} onPointerCancel={() => { dragRef.current = null; }} onKeyDown={handleKeyDown} onWheel={handleWheel} className="relative min-h-[380px] touch-none select-none overflow-hidden rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[#e8eef0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]" style={{ cursor: dragRef.current ? 'grabbing' : 'grab' }}>
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-[#e8eef0]">
          {tileSet.map((tile) => <img key={tile.id} src={tile.src} alt="" draggable={false} loading="lazy" decoding="async" className="pointer-events-none absolute max-w-none" style={{ width: tileSize, height: tileSize, left: tile.left, top: tile.top }} />)}
        </div>
        <div className="absolute inset-0 overflow-hidden" aria-label="Map locations">
          {markers.map((cluster) => cluster.items.length > 1 ? <button key={cluster.items.map((item) => item.location.id).join(':')} type="button" onClick={() => { const zoom = Math.min(maxZoom, view.zoom + 1); const location = cluster.items[0].location; setView({ center: toWorld(location.latitude, location.longitude, zoom, tileSize), zoom }); }} style={{ left: cluster.left, top: cluster.top }} aria-label={`Zoom to ${cluster.items.length} locations`} className="absolute z-[1] grid h-10 min-w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[var(--uie-accent-primary)] px-2 text-xs font-bold text-[var(--uie-on-accent)] shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)]">{cluster.items.length}</button> : <button key={cluster.items[0].location.id} type="button" onClick={() => selectLocation(cluster.items[0].location)} style={{ left: cluster.left, top: cluster.top, '--marker-color': cluster.items[0].location.color ?? 'var(--uie-accent-primary)' } as React.CSSProperties} aria-label={`Select ${cluster.items[0].location.label}`} aria-pressed={selectedId === cluster.items[0].location.id} className={`absolute z-[1] flex max-w-48 -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium shadow-md focus-visible:z-20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)] ${selectedId === cluster.items[0].location.id ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]' : 'border-white bg-white/95 text-slate-800 hover:border-[var(--uie-accent-primary)]'}`}><span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--marker-color)] ring-2 ring-white" />{cluster.items[0].location.label}</button>)}
        </div>
        <div className="absolute right-3 top-3 z-10 flex flex-col overflow-hidden rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-sm)]"><button type="button" aria-label="Zoom in" disabled={view.zoom >= maxZoom} onClick={() => zoomTo(view.zoom + 1)} className="grid min-h-10 min-w-10 place-items-center text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] disabled:opacity-40"><Plus className="h-4 w-4" /></button><button type="button" aria-label="Zoom out" disabled={view.zoom <= minZoom} onClick={() => zoomTo(view.zoom - 1)} className="grid min-h-10 min-w-10 place-items-center border-t border-[var(--uie-border-subtle)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] disabled:opacity-40"><Minus className="h-4 w-4" /></button><button type="button" aria-label="Fit all visible locations" onClick={fitToLocations} className="grid min-h-10 min-w-10 place-items-center border-t border-[var(--uie-border-subtle)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><LocateFixed className="h-4 w-4" /></button></div>
        <div className="absolute bottom-2 left-2 z-10 rounded bg-white/90 px-2 py-1 font-mono text-[10px] tabular-nums text-slate-700 shadow-sm">Zoom {view.zoom}</div>
        {layer?.attribution && <div className="absolute bottom-1 right-1 z-10 rounded-tl bg-white/90 px-1.5 py-1 text-[10px] text-slate-700 shadow-sm">{layer.attribution}</div>}
      </div>
      <aside className="min-w-0 space-y-3">
        <div className="grid grid-cols-2 gap-2"><EngineInput type="search" value={query} onChange={(event) => setQuery(event.target.value)} leadingIcon={<Search className="h-4 w-4" />} placeholder="Search locations" aria-label="Search locations" /><StyledSelect ariaLabel="Filter locations by group" value={group} onChange={setGroup} options={groupOptions} placeholder="All groups" searchable={groups.length > 8} /></div>
        {baseLayers.length > 1 && <label className="grid gap-1 text-xs text-[var(--uie-text-secondary)]">Map layer<StyledSelect ariaLabel="Map layer" value={layerId} onChange={setLayerId} options={layerOptions} /></label>}
        <ul className="max-h-[300px] divide-y divide-[var(--uie-border-subtle)] overflow-y-auto rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">{visible.map((location) => <li key={location.id}><button type="button" onClick={() => selectLocation(location)} className={`min-h-12 w-full px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] ${selectedId === location.id ? 'bg-[var(--uie-accent-soft)]' : 'hover:bg-[var(--uie-bg-canvas)]'}`}><span className="block truncate text-sm font-medium text-[var(--uie-text-primary)]">{location.label}</span><span className="mt-0.5 block truncate text-xs text-[var(--uie-text-secondary)]">{location.description ?? location.group ?? `${location.latitude.toFixed(3)}, ${location.longitude.toFixed(3)}`}</span></button></li>)}</ul>
        {visible.length === 0 && <p role="status" className="rounded border border-dashed border-[var(--uie-border-default)] p-4 text-center text-sm text-[var(--uie-text-secondary)]">No locations match these filters.</p>}
        {selected && <div className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-3"><h3 className="text-sm font-medium text-[var(--uie-text-primary)]">{selected.label}</h3><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">{selected.description ?? selected.group ?? 'Selected location'}</p><p className="mt-2 font-mono text-xs tabular-nums text-[var(--uie-text-muted)]">{selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}</p></div>}
      </aside>
    </div>
    {layer?.id === 'openstreetmap' && <p className="text-[10px] leading-4 text-[var(--uie-text-muted)]">Map tiles are provided by OpenStreetMap under their community tile policy. For high-volume production use, configure a tile host that matches your usage requirements.</p>}
  </section>;
}

export const AdvancedMapView = MapView;
export const FreeMapPlugin = MapView;

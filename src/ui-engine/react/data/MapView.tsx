import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type React from 'react';
import { Crosshair, Expand, MapPin, Minus, Plus, Radio, Search, Maximize2, Minimize2, PanelRightClose, PanelRightOpen, Navigation, Route, X } from 'lucide-react';
import { EngineCheckbox, EngineInput } from '../primitives/EngineInput';
import { EngineButton } from '../primitives/Button';
import { StyledSelect, type StyledSelectOption } from '../primitives/StyledSelect';
import { Tooltip } from '../primitives/PopoverTooltip';
import { AddressAutocomplete, type AddressSearchProvider, type AddressSuggestion } from '../form/AddressAutocomplete';

export interface MapLocation { id: string; label: string; latitude: number; longitude: number; description?: string; group?: string; href?: string; color?: string }
export interface MapCoordinate { latitude: number; longitude: number }
export interface MapTrack { id: string; label: string; points: MapCoordinate[]; group?: string; color?: string; width?: number; dashed?: boolean }
export interface MapBounds { north: number; south: number; east: number; west: number }
export interface MapBaseLayer { id: string; label: string; tileUrlTemplate: string; attribution: string; subdomains?: string[]; minZoom?: number; maxZoom?: number }
export interface MapViewport { latitude: number; longitude: number; zoom: number }
export interface MapRouteOption { points: MapCoordinate[]; distanceMeters?: number; durationSeconds?: number; instructions?: string[] }
export interface MapRouteResult extends MapRouteOption { alternatives?: MapRouteOption[] }
export interface MapRoutingPlugin { id: string; label: string; supportsAlternatives?: boolean; route: (points: MapCoordinate[], options?: { signal?: AbortSignal; profile?: string; alternatives?: boolean }) => Promise<MapRouteResult> }
export interface MapContextAction { id: string; label: string; description?: string; disabled?: boolean | ((coordinate: MapCoordinate) => boolean); onSelect: (coordinate: MapCoordinate) => void }
export interface MapRouteBehaviorConfig {
  focusAfterPlan?: 'start' | 'route' | 'keep';
  distanceUnit?: 'km' | 'mi';
  requestAlternatives?: boolean;
  showAlternativeControl?: boolean;
  showDirections?: boolean;
  showDirectionsControl?: boolean;
  showFocusControl?: boolean;
  showDistanceUnitControl?: boolean;
  navigationEnabled?: boolean;
  profile?: string;
  profiles?: StyledSelectOption[];
}
export interface MapPlugins { layers?: MapBaseLayer[]; routing?: MapRoutingPlugin }
export interface MapLiveEntity { id: string; label: string; latitude: number; longitude: number; heading?: number; updatedAt?: number; status?: string; metadata?: Record<string, string | number | boolean> }
export interface MapLiveEntitySource { subscribe: (listener: (entity: MapLiveEntity) => void) => () => void }
export interface MapStop extends MapLocation { sequence?: number; status?: string; eta?: string; details?: string }
export type MapViewPurpose = 'explore' | 'tracking' | 'property' | 'route' | 'custom';

/** WebSocket adapter for JSON MapLiveEntity messages; unsubscribe closes the socket. */
export function createWebSocketLiveEntitySource(url: string, protocols?: string | string[]): MapLiveEntitySource {
  return {
    subscribe(listener) {
      const socket = new WebSocket(url, protocols);
      socket.addEventListener('message', (event) => {
        try {
          const entity = JSON.parse(String(event.data)) as Partial<MapLiveEntity>;
          if (typeof entity.id === 'string' && typeof entity.label === 'string' && Number.isFinite(entity.latitude) && Number.isFinite(entity.longitude)) listener(entity as MapLiveEntity);
        } catch { /* Ignore malformed messages and retain the last known entity position. */ }
      });
      return () => socket.close();
    },
  };
}
export interface MapViewProps {
  locations: MapLocation[];
  tracks?: MapTrack[];
  bounds?: MapBounds;
  baseLayers?: MapBaseLayer[];
  plugins?: MapPlugins;
  stops?: MapStop[];
  liveEntities?: MapLiveEntity[];
  liveEntitySource?: MapLiveEntitySource;
  interpolationMs?: number;
  onRoutePlanned?: (route: MapRouteResult) => void;
  addressSearchProvider?: AddressSearchProvider;
  onAddressSelect?: (suggestion: AddressSuggestion) => void;
  /** Width of the location drawer on fullscreen desktop layouts. */
  asideWidth?: number;
  /** Controlled drawer visibility. */
  asideCollapsed?: boolean;
  /** Initial drawer visibility when uncontrolled. */
  defaultAsideCollapsed?: boolean;
  onAsideCollapsedChange?: (collapsed: boolean) => void;
  /** Set a fixed fullscreen map height in pixels, or use 'fill' for the available area. */
  fullScreenMapHeight?: number | 'fill';
  /** Shows only controls relevant to this map task. */
  purpose?: MapViewPurpose;
  initialCenter?: { latitude: number; longitude: number };
  initialZoom?: number;
  minZoom?: number;
  maxZoom?: number;
  tileSize?: number;
  clusterDistance?: number;
  onSelect?: (location: MapLocation) => void;
  onViewportChange?: (viewport: MapViewport) => void;
  enableLocationTracking?: boolean;
  maxRecordedTrackPoints?: number;
  onTrackingChange?: (tracking: boolean) => void;
  onLocationUpdate?: (position: MapCoordinate, accuracyMeters: number) => void;
  /** Extra right-click actions for this map. Defaults can be retained or replaced. */
  contextMenuActions?: MapContextAction[];
  contextMenuActionsMode?: 'append' | 'replace';
  routeBehavior?: MapRouteBehaviorConfig;
  title?: string;
  className?: string;
}

/** Adapter for any OSRM-compatible server; pass your own endpoint for production use. */
export function createOsrmRoutingPlugin(endpoint: string, profile = 'driving'): MapRoutingPlugin {
  return {
    id: 'osrm-compatible', label: 'OSRM-compatible routing', supportsAlternatives: true,
    async route(points, options) {
      if (points.length < 2) throw new Error('Choose at least two stops to plan a route.');
      const coordinates = points.map((point) => `${point.longitude},${point.latitude}`).join(';');
      const url = `${endpoint.replace(/\/$/, '')}/route/v1/${encodeURIComponent(options?.profile ?? profile)}/${coordinates}?overview=full&geometries=geojson&steps=true${options?.alternatives ? '&alternatives=true' : ''}`;
      const response = await fetch(url, { signal: options?.signal });
      if (!response.ok) throw new Error(`Route provider returned ${response.status}.`);
      const data = await response.json() as { routes?: Array<{ geometry?: { coordinates?: [number, number][] }; distance?: number; duration?: number; legs?: Array<{ steps?: Array<{ name?: string; maneuver?: { type?: string; modifier?: string } }> }> }> };
      const toOption = (route: NonNullable<typeof data.routes>[number]): MapRouteOption => ({ points: (route.geometry?.coordinates ?? []).map(([longitude, latitude]) => ({ latitude, longitude })), distanceMeters: route.distance, durationSeconds: route.duration, instructions: route.legs?.flatMap((leg) => leg.steps ?? []).map((step) => [step.maneuver?.type, step.maneuver?.modifier, step.name].filter(Boolean).join(' ')) });
      const routes = data.routes?.map(toOption).filter((route) => route.points.length) ?? [];
      const route = routes[0];
      if (!route) throw new Error('The route provider returned no road route.');
      return { ...route, alternatives: routes.slice(1) };
    },
  };
}

function decodePolyline(encoded: string): MapCoordinate[] {
  const points: MapCoordinate[] = [];
  let index = 0; let latitude = 0; let longitude = 0;
  while (index < encoded.length) {
    const read = () => { let result = 0; let shift = 0; let value = 0; do { value = encoded.charCodeAt(index++) - 63; result |= (value & 0x1f) << shift; shift += 5; } while (value >= 0x20 && index < encoded.length); return (result & 1) ? ~(result >> 1) : result >> 1; };
    latitude += read(); longitude += read();
    points.push({ latitude: latitude / 1e5, longitude: longitude / 1e5 });
  }
  return points;
}

/** Ola Maps directions adapter; keep the API key on a trusted backend in production. */
export function createOlaMapsRoutingPlugin(apiKey: string, mode: 'driving' | 'walking' | 'bike' | 'auto' = 'bike'): MapRoutingPlugin {
  return {
    id: 'ola-maps-directions', label: 'Ola Maps Directions',
    async route(points, options) {
      if (points.length < 2) throw new Error('Choose at least two stops to plan a route.');
      const url = new URL('https://api.olamaps.io/routing/v1/directions');
      url.searchParams.set('origin', `${points[0].latitude},${points[0].longitude}`);
      url.searchParams.set('destination', `${points.at(-1)!.latitude},${points.at(-1)!.longitude}`);
      if (points.length > 2) url.searchParams.set('waypoints', points.slice(1, -1).map((point) => `${point.latitude},${point.longitude}`).join('|'));
      url.searchParams.set('mode', options?.profile ?? mode); url.searchParams.set('overview', 'full'); url.searchParams.set('steps', 'true'); url.searchParams.set('api_key', apiKey);
      const response = await fetch(url, { method: 'POST', signal: options?.signal });
      if (!response.ok) throw new Error(`Ola Maps returned ${response.status}.`);
      const data = await response.json() as { routes?: Array<{ overview_polyline?: string | { points?: string }; polyline?: string; distance?: number | { value?: number }; duration?: number | { value?: number }; legs?: Array<{ distance?: number | { value?: number }; duration?: number | { value?: number }; steps?: Array<{ html_instructions?: string; instruction?: string }> }> }> };
      const route = data.routes?.[0];
      const encoded = typeof route?.overview_polyline === 'string' ? route.overview_polyline : route?.overview_polyline?.points ?? route?.polyline;
      if (!encoded) throw new Error('Ola Maps returned no route geometry.');
      const amount = (value?: number | { value?: number }) => typeof value === 'number' ? value : value?.value;
      return { points: decodePolyline(encoded), distanceMeters: amount(route?.distance) ?? route?.legs?.reduce((sum, leg) => sum + (amount(leg.distance) ?? 0), 0), durationSeconds: amount(route?.duration) ?? route?.legs?.reduce((sum, leg) => sum + (amount(leg.duration) ?? 0), 0), instructions: route?.legs?.flatMap((leg) => leg.steps ?? []).map((step) => step.instruction ?? step.html_instructions?.replace(/<[^>]*>/g, '') ?? '') };
    },
  };
}

/** Mapbox Directions adapter; requires a Mapbox access token from a secure host configuration. */
export function createMapboxRoutingPlugin(accessToken: string, profile: 'mapbox/driving' | 'mapbox/driving-traffic' | 'mapbox/walking' | 'mapbox/cycling' = 'mapbox/driving'): MapRoutingPlugin {
  return {
    id: 'mapbox-directions', label: 'Mapbox Directions', supportsAlternatives: true,
    async route(points, options) {
      if (points.length < 2) throw new Error('Choose at least two stops to plan a route.');
      const coordinates = points.map((point) => `${point.longitude},${point.latitude}`).join(';');
      const url = new URL(`https://api.mapbox.com/directions/v5/${options?.profile ?? profile}/${coordinates}`);
      url.searchParams.set('geometries', 'geojson'); url.searchParams.set('overview', 'full'); url.searchParams.set('steps', 'true'); url.searchParams.set('alternatives', String(Boolean(options?.alternatives))); url.searchParams.set('access_token', accessToken);
      const response = await fetch(url, { signal: options?.signal });
      if (!response.ok) throw new Error(`Mapbox Directions returned ${response.status}.`);
      const data = await response.json() as { routes?: Array<{ geometry?: { coordinates?: [number, number][] }; distance?: number; duration?: number; legs?: Array<{ steps?: Array<{ maneuver?: { instruction?: string } }> }> }> };
      const toOption = (route: NonNullable<typeof data.routes>[number]): MapRouteOption => ({ points: (route.geometry?.coordinates ?? []).map(([longitude, latitude]) => ({ latitude, longitude })), distanceMeters: route.distance, durationSeconds: route.duration, instructions: route.legs?.flatMap((leg) => leg.steps ?? []).map((step) => step.maneuver?.instruction ?? '') });
      const routes = data.routes?.map(toOption).filter((route) => route.points.length) ?? [];
      const route = routes[0];
      if (!route) throw new Error('Mapbox returned no route geometry.');
      return { ...route, alternatives: routes.slice(1) };
    },
  };
}

/** XYZ layer helper for plug-in tile providers. Attribution and provider terms remain host-configured. */
export function createXyzMapLayer(layer: MapBaseLayer): MapBaseLayer { return layer; }

/** Three CARTO raster styles; requires a CARTO-issued key and visible OSM/CARTO attribution. */
export function createCartoFreeMapLayers(apiKey: string): MapBaseLayer[] {
  const key = encodeURIComponent(apiKey);
  return [
    { id: 'carto-voyager', label: 'CARTO Voyager', tileUrlTemplate: `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?api_key=${key}`, attribution: '© OpenStreetMap contributors · © CARTO' },
    { id: 'carto-positron', label: 'CARTO Positron', tileUrlTemplate: `https://basemaps.cartocdn.com/rastertiles/positron/{z}/{x}/{y}.png?api_key=${key}`, attribution: '© OpenStreetMap contributors · © CARTO' },
    { id: 'carto-dark-matter', label: 'CARTO Dark Matter', tileUrlTemplate: `https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png?api_key=${key}`, attribution: '© OpenStreetMap contributors · © CARTO' },
  ];
}

export const OPEN_STREET_MAP_LAYER: MapBaseLayer = {
  id: 'openstreetmap',
  label: 'OpenStreetMap',
  tileUrlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© OpenStreetMap contributors',
};

const MAX_LATITUDE = 85.0511287798;
const DEFAULT_MIN_ZOOM = 0;
const DEFAULT_MAX_ZOOM = 18;
const DEFAULT_TILE_SIZE = 256;
const DEFAULT_CLUSTER_DISTANCE = 48;
const EMPTY_MAP_STOPS: MapStop[] = [];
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

function formatTileUrl(template: string, zoom: number, x: number, y: number, count: number, subdomains?: string[]) {
  const wrappedX = ((x % count) + count) % count;
  const subdomain = subdomains?.length ? subdomains[(wrappedX + y) % subdomains.length] : '';
  return template.replaceAll('{s}', subdomain).replaceAll('{z}', String(zoom)).replaceAll('{x}', String(wrappedX)).replaceAll('{y}', String(y)).replaceAll('{-y}', String(count - y - 1));
}

function getFittedViewport(locations: Array<Pick<MapLocation, 'latitude' | 'longitude'>>, size: PixelSize, tileSize: number, minZoom: number, maxZoom: number): { center: WorldPoint; zoom: number } {
  if (!locations.length) return { center: toWorld(20, 0, minZoom, tileSize), zoom: minZoom };
  const points = locations.map((location) => toWorld(location.latitude, location.longitude, 0, tileSize));
  const xs = points.map((point) => point.x).sort((a, b) => a - b);
  const ys = points.map((point) => point.y);
  let largestGap = -1;
  let gapIndex = 0;
  for (let index = 0; index < xs.length; index += 1) {
    const next = index === xs.length - 1 ? xs[0] + tileSize : xs[index + 1];
    const gap = next - xs[index];
    if (gap > largestGap) { largestGap = gap; gapIndex = index; }
  }
  const intervalStart = xs[(gapIndex + 1) % xs.length];
  const intervalEnd = xs[gapIndex] < intervalStart ? xs[gapIndex] + tileSize : xs[gapIndex];
  const centerAtZero = { x: (intervalStart + intervalEnd) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
  const spanX = Math.max(1, intervalEnd - intervalStart);
  const spanY = Math.max(1, Math.max(...ys) - Math.min(...ys));
  const usableWidth = Math.max(160, size.width * 0.72);
  const usableHeight = Math.max(140, size.height * 0.72);
  const zoom = Math.max(minZoom, Math.min(maxZoom, Math.floor(Math.log2(Math.min(usableWidth / spanX, usableHeight / spanY)))));
  return { center: { x: centerAtZero.x * 2 ** zoom, y: centerAtZero.y * 2 ** zoom }, zoom };
}

function getFittedBounds(bounds: MapBounds, size: PixelSize, tileSize: number, minZoom: number, maxZoom: number) {
  const start = toWorld(bounds.north, bounds.west, 0, tileSize);
  const end = toWorld(bounds.south, bounds.east, 0, tileSize);
  if (end.x < start.x || bounds.east < bounds.west) end.x += tileSize;
  const points = [start, end];
  const centerAtZero = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 };
  const spanX = Math.max(1, Math.abs(points[1].x - points[0].x));
  const spanY = Math.max(1, Math.abs(points[1].y - points[0].y));
  const zoom = Math.max(minZoom, Math.min(maxZoom, Math.floor(Math.log2(Math.min(Math.max(160, size.width * 0.72) / spanX, Math.max(140, size.height * 0.72) / spanY)))));
  return { zoom, center: { x: centerAtZero.x * 2 ** zoom, y: centerAtZero.y * 2 ** zoom } };
}

function coordinatesAsLocations(tracks: MapTrack[]): MapLocation[] {
  return tracks.flatMap((track) => track.points.map((point, index) => ({
    id: `${track.id}:${index}`,
    label: track.label,
    latitude: point.latitude,
    longitude: point.longitude,
    group: track.group,
  })));
}

function projectTrack(track: MapTrack, center: WorldPoint, zoom: number, size: PixelSize, tileSize: number) {
  const scale = tileSize * 2 ** zoom;
  const worldPoints: WorldPoint[] = [];
  for (const coordinate of track.points) {
    const point = toWorld(coordinate.latitude, coordinate.longitude, zoom, tileSize);
    const previous = worldPoints[worldPoints.length - 1];
    if (previous) {
      while (point.x - previous.x > scale / 2) point.x -= scale;
      while (previous.x - point.x > scale / 2) point.x += scale;
    }
    worldPoints.push(point);
  }
  if (!worldPoints.length) return '';
  const meanX = worldPoints.reduce((sum, point) => sum + point.x, 0) / worldPoints.length;
  const offset = Math.round((center.x - meanX) / scale) * scale;
  return worldPoints.map((point, index) => `${index === 0 ? 'M' : 'L'} ${(point.x + offset - center.x + size.width / 2).toFixed(1)} ${(point.y - center.y + size.height / 2).toFixed(1)}`).join(' ');
}

function metersBetween(a: MapCoordinate, b: MapCoordinate) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const haversine = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

/** Free, no-key slippy map with OSM tiles, marker clustering, search, and host-selectable layers. */
export function MapView({
  locations,
  tracks: providedTracks = [],
  bounds,
  baseLayers: baseLayersProp,
  plugins,
  stops = EMPTY_MAP_STOPS,
  liveEntities = [],
  liveEntitySource,
  interpolationMs = 2200,
  onRoutePlanned,
  addressSearchProvider,
  onAddressSelect,
  asideWidth = 340,
  asideCollapsed: controlledAsideCollapsed,
  defaultAsideCollapsed = false,
  onAsideCollapsedChange,
  fullScreenMapHeight = 'fill',
  purpose = 'custom',
  initialCenter,
  initialZoom,
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM,
  tileSize = DEFAULT_TILE_SIZE,
  clusterDistance = DEFAULT_CLUSTER_DISTANCE,
  onSelect,
  onViewportChange,
  enableLocationTracking = true,
  maxRecordedTrackPoints = 2000,
  onTrackingChange,
  onLocationUpdate,
  contextMenuActions = [],
  contextMenuActionsMode = 'append',
  routeBehavior = {},
  title = 'Map view',
  className = '',
}: MapViewProps) {
  const baseLayers = baseLayersProp ?? (plugins?.layers?.length ? [OPEN_STREET_MAP_LAYER, ...plugins.layers] : [OPEN_STREET_MAP_LAYER]);
  const allTracks = useMemo(() => providedTracks, [providedTracks]);
  const trackLocations = useMemo(() => coordinatesAsLocations(allTracks), [allTracks]);
  const allLocations = useMemo(() => [...locations, ...trackLocations], [locations, trackLocations]);
  const mapRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const dragRef = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const shouldFitMeasuredViewport = useRef(!initialCenter && initialZoom == null);
  const [isDragging, setIsDragging] = useState(false);
  const [size, setSize] = useState<PixelSize>({ width: 800, height: 380 });
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mapClickLocation, setMapClickLocation] = useState<MapLocation | null>(null);
  const [currentPosition, setCurrentPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [currentAccuracy, setCurrentAccuracy] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');
  const [tracking, setTracking] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [localAsideCollapsed, setLocalAsideCollapsed] = useState(defaultAsideCollapsed);
  const asideCollapsed = controlledAsideCollapsed ?? localAsideCollapsed;
  const [routing, setRouting] = useState(false);
  const [routeMessage, setRouteMessage] = useState('');
  const [routeOptions, setRouteOptions] = useState<MapRouteOption[]>([]);
  const [activeRouteIndex, setActiveRouteIndex] = useState(0);
  const [routeDistanceUnit, setRouteDistanceUnit] = useState<'km' | 'mi'>(routeBehavior.distanceUnit ?? 'km');
  const [routeFocusMode, setRouteFocusMode] = useState<'start' | 'route' | 'keep'>(routeBehavior.focusAfterPlan ?? 'start');
  const [findAlternativeRoutes, setFindAlternativeRoutes] = useState(routeBehavior.requestAlternatives ?? true);
  const [showTurnByTurn, setShowTurnByTurn] = useState(routeBehavior.showDirections ?? true);
  const [routeProfile, setRouteProfile] = useState(routeBehavior.profile ?? '');
  const [addressQuery, setAddressQuery] = useState('');
  const [routeOriginId, setRouteOriginId] = useState(() => [...stops].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))[0]?.id ?? '');
  const [routeDestinationId, setRouteDestinationId] = useState(() => [...stops].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0)).at(-1)?.id ?? '');
  const [manualOrigin, setManualOrigin] = useState<MapLocation | null>(null);
  const [manualDestination, setManualDestination] = useState<MapLocation | null>(null);
  const [routePickMode, setRoutePickMode] = useState<'origin' | 'destination' | null>(null);
  const [addressTarget, setAddressTarget] = useState<'origin' | 'destination'>('origin');
  const [mapContextMenu, setMapContextMenu] = useState<{ x: number; y: number; coordinate: MapCoordinate } | null>(null);
  const didPanRef = useRef(false);
  const [entityPositions, setEntityPositions] = useState<Map<string, MapLiveEntity>>(() => new Map(liveEntities.map((entity) => [entity.id, entity])));
  const [animatedEntities, setAnimatedEntities] = useState<Map<string, MapLiveEntity>>(() => new Map(liveEntities.map((entity) => [entity.id, entity])));
  const animatedEntitiesRef = useRef(animatedEntities);
  const [liveTrack, setLiveTrack] = useState<MapCoordinate[]>([]);
  const [layerId, setLayerId] = useState(baseLayers[0]?.id ?? '');
  const [view, setView] = useState(() => {
    const zoom = Math.max(minZoom, Math.min(maxZoom, initialZoom ?? (initialCenter ? Math.min(12, maxZoom) : minZoom)));
    if (initialCenter || initialZoom != null) {
      const center = initialCenter ?? (locations.length ? { latitude: locations[0].latitude, longitude: locations[0].longitude } : { latitude: 20, longitude: 0 });
      return { center: toWorld(center.latitude, center.longitude, zoom, tileSize), zoom };
    }
    return getFittedViewport(allLocations, { width: 800, height: 380 }, tileSize, minZoom, maxZoom);
  });
  const plannedRoute = routeOptions[activeRouteIndex] ?? null;
  const clearPlannedRoute = () => { setRouteOptions([]); setActiveRouteIndex(0); };
  const layer = baseLayers.find((item) => item.id === layerId) ?? baseLayers[0];
  const groups = useMemo(() => [...new Set([...locations, ...allTracks].map((location) => location.group).filter(Boolean))] as string[], [locations, allTracks]);
  const visible = useMemo(() => locations.filter((location) => (group === 'all' || location.group === group) && `${location.label} ${location.description ?? ''} ${location.group ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [locations, group, query]);
  const visibleTracks = useMemo(() => allTracks.filter((track) => (group === 'all' || track.group === group) && `${track.label} ${track.group ?? ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())), [allTracks, group, query]);
  const tracksToRender = useMemo<MapTrack[]>(() => [
    ...visibleTracks,
    ...(plannedRoute ? [{ id: 'planned-road-route', label: 'Planned road route', points: plannedRoute.points, color: 'var(--uie-accent-primary)', width: 5 }] : []),
    ...(liveTrack.length > 1 ? [{ id: 'live-location-track', label: 'Live location', points: liveTrack, color: 'var(--uie-info, #2563eb)', width: 4 }] : []),
  ], [visibleTracks, liveTrack, plannedRoute]);
  const projectedTracks = useMemo(() => tracksToRender.map((track) => ({
    track,
    path: projectTrack(track, view.center, view.zoom, size, tileSize),
  })).filter((item) => item.path), [tracksToRender, view, size, tileSize]);
  const fitLocations = useMemo(() => [
    ...visible,
    ...stops,
    ...(manualOrigin ? [manualOrigin] : []),
    ...(manualDestination ? [manualDestination] : []),
    ...coordinatesAsLocations(visibleTracks),
    ...coordinatesAsLocations(liveTrack.length > 1 ? [{ id: 'live-location-track', label: 'Live location', points: liveTrack }] : []),
  ], [visible, visibleTracks, liveTrack, stops, manualOrigin, manualDestination]);
  const selected = locations.find((location) => location.id === selectedId)
    ?? stops.find((stop) => stop.id === selectedId)
    ?? (selectedId === 'map-click' ? mapClickLocation : null)
    ?? (selectedId === 'manual-origin' ? manualOrigin : selectedId === 'manual-destination' ? manualDestination : null);
  const mapPins = useMemo(() => [
    ...visible,
    ...(mapClickLocation ? [{ ...mapClickLocation, id: 'map-click' }] : []),
    ...(manualOrigin ? [{ ...manualOrigin, id: 'manual-origin' }] : []),
    ...(manualDestination ? [{ ...manualDestination, id: 'manual-destination' }] : []),
  ], [visible, mapClickLocation, manualOrigin, manualDestination]);
  const groupOptions: StyledSelectOption[] = [{ value: 'all', label: 'All groups' }, ...groups.map((value) => ({ value, label: value }))];
  const layerOptions: StyledSelectOption[] = baseLayers.map((item) => ({ value: item.id, label: item.label }));
  const orderedStops = useMemo(() => [...stops].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0)), [stops]);
  const stopOptions: StyledSelectOption[] = orderedStops.map((stop) => ({ value: stop.id, label: stop.label, description: stop.status }));
  const routeEndpointOptions: StyledSelectOption[] = [
    ...stopOptions,
    { value: 'current-location', label: 'Use current location', description: currentPosition ? 'Device location ready' : 'Request device location' },
    ...(manualOrigin ? [{ value: 'manual-origin', label: manualOrigin.label, description: 'Picked on map' }] : []),
    ...(manualDestination ? [{ value: 'manual-destination', label: manualDestination.label, description: 'Picked on map' }] : []),
  ];
  const destinationOptions = routeEndpointOptions.filter((option) => option.value !== 'current-location');
  const zoomScale = tileSize * 2 ** view.zoom;

  useEffect(() => {
    setSelectedId(null);
    setMapClickLocation(null);
    setLocationMessage('');
    setRouteMessage('');
    setRoutePickMode(null);
    setMapContextMenu(null);
  }, [purpose]);

  useEffect(() => {
    if (routeBehavior.focusAfterPlan) setRouteFocusMode(routeBehavior.focusAfterPlan);
    if (routeBehavior.distanceUnit) setRouteDistanceUnit(routeBehavior.distanceUnit);
    if (routeBehavior.requestAlternatives != null) setFindAlternativeRoutes(routeBehavior.requestAlternatives);
    if (routeBehavior.showDirections != null) setShowTurnByTurn(routeBehavior.showDirections);
    if (routeBehavior.profile != null) setRouteProfile(routeBehavior.profile);
  }, [routeBehavior.focusAfterPlan, routeBehavior.distanceUnit, routeBehavior.requestAlternatives, routeBehavior.showDirections, routeBehavior.profile]);

  useEffect(() => {
    if (!mapContextMenu) return;
    const dismissOutside = (event: MouseEvent) => {
      if (!mapRef.current?.contains(event.target as Node)) setMapContextMenu(null);
    };
    document.addEventListener('mousedown', dismissOutside);
    return () => document.removeEventListener('mousedown', dismissOutside);
  }, [mapContextMenu]);

  useEffect(() => {
    const element = mapRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect?.width || !rect.height) return;
      const measured = { width: rect.width, height: rect.height };
      setSize(measured);
      if (shouldFitMeasuredViewport.current) {
        shouldFitMeasuredViewport.current = false;
        setView(bounds
          ? getFittedBounds(bounds, measured, tileSize, minZoom, maxZoom)
          : getFittedViewport(allLocations, measured, tileSize, minZoom, maxZoom));
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = mapRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.deltaY) return;
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      setView((current) => {
        const zoom = Math.max(minZoom, Math.min(maxZoom, current.zoom + (event.deltaY < 0 ? 1 : -1)));
        if (zoom === current.zoom) return current;
        const factor = 2 ** (zoom - current.zoom);
        const offsetX = anchor.x - size.width / 2;
        const offsetY = anchor.y - size.height / 2;
        return { zoom, center: { x: (current.center.x + offsetX) * factor - offsetX, y: (current.center.y + offsetY) * factor - offsetY } };
      });
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, [maxZoom, minZoom, size]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const sync = () => setFullScreen(document.fullscreenElement === section);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  useEffect(() => {
    setEntityPositions((current) => {
      const next = new Map(current);
      let changed = false;
      for (const entity of liveEntities) {
        const previous = next.get(entity.id);
        if (previous?.latitude !== entity.latitude || previous?.longitude !== entity.longitude || previous?.heading !== entity.heading || previous?.status !== entity.status || previous?.label !== entity.label) {
          next.set(entity.id, entity);
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [liveEntities]);

  useEffect(() => {
    if (!liveEntitySource) return;
    return liveEntitySource.subscribe((entity) => setEntityPositions((current) => new Map(current).set(entity.id, entity)));
  }, [liveEntitySource]);

  useEffect(() => {
    let frame = 0;
    let start = 0;
    const from = animatedEntitiesRef.current;
    const to = entityPositions;
    const duration = Math.max(100, interpolationMs);
    const tick = (now: number) => {
      if (!start) start = now;
      const progress = Math.min(1, (now - start) / duration);
      const eased = progress * progress * (3 - 2 * progress);
      const next = new Map(to);
      for (const [id, target] of to) {
        const previous = from.get(id);
        if (previous) next.set(id, { ...target, latitude: previous.latitude + (target.latitude - previous.latitude) * eased, longitude: previous.longitude + (target.longitude - previous.longitude) * eased });
      }
      animatedEntitiesRef.current = next;
      setAnimatedEntities(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [entityPositions, interpolationMs]);

  useEffect(() => () => {
    if (watchIdRef.current !== null) navigator.geolocation?.clearWatch(watchIdRef.current);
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
          src: formatTileUrl(layer.tileUrlTemplate, view.zoom, x, y, count, layer.subdomains),
          left: x * tileSize - view.center.x + size.width / 2,
          top: y * tileSize - view.center.y + size.height / 2,
        });
      }
    }
    return tiles;
  }, [layer, size, tileSize, view]);

  const markers = useMemo(() => {
    const projected = mapPins.map((location) => {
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
      const bin = bins.get(key);
      if (bin) bin.push(marker);
      else bins.set(key, [marker]);
    }
    return [...bins.values()].map((items) => ({
      items,
      left: items.reduce((total, item) => total + item.left, 0) / items.length,
      top: items.reduce((total, item) => total + item.top, 0) / items.length,
    }));
  }, [mapPins, view, tileSize, size, clusterDistance, zoomScale]);

  const currentMarker = useMemo(() => {
    if (!currentPosition) return null;
    const point = toWorld(currentPosition.latitude, currentPosition.longitude, view.zoom, tileSize);
    const wrap = zoomScale;
    let dx = point.x - view.center.x;
    if (dx > wrap / 2) dx -= wrap;
    if (dx < -wrap / 2) dx += wrap;
    const latitudeScale = Math.max(0.01, Math.cos(currentPosition.latitude * Math.PI / 180));
    const accuracyRadius = currentAccuracy == null ? 0 : Math.min(160, Math.max(4, currentAccuracy * zoomScale / (40_075_016.686 * latitudeScale)));
    return { left: dx + size.width / 2, top: point.y - view.center.y + size.height / 2, accuracyRadius };
  }, [currentPosition, currentAccuracy, view, tileSize, zoomScale, size]);

  const selectedMarker = useMemo(() => {
    if (!selected) return null;
    const point = toWorld(selected.latitude, selected.longitude, view.zoom, tileSize);
    let dx = point.x - view.center.x;
    if (dx > zoomScale / 2) dx -= zoomScale;
    if (dx < -zoomScale / 2) dx += zoomScale;
    return { left: dx + size.width / 2, top: point.y - view.center.y + size.height / 2 };
  }, [selected, view, tileSize, zoomScale, size]);

  const fitToLocations = useCallback(() => {
    if (bounds) {
      setView(getFittedBounds(bounds, size, tileSize, minZoom, maxZoom));
      return;
    }
    setView(getFittedViewport(fitLocations, size, tileSize, minZoom, maxZoom));
  }, [bounds, fitLocations, size, tileSize, minZoom, maxZoom]);

  useEffect(() => {
    setRouteOriginId((current) => current === 'current-location' || (current === 'manual-origin' && manualOrigin) || orderedStops.some((stop) => stop.id === current) ? current : orderedStops[0]?.id ?? '');
    setRouteDestinationId((current) => (current === 'manual-destination' && manualDestination) || orderedStops.some((stop) => stop.id === current) ? current : orderedStops.at(-1)?.id ?? '');
  }, [orderedStops, manualOrigin, manualDestination]);

  const toggleAside = () => {
    const next = !asideCollapsed;
    if (controlledAsideCollapsed === undefined) setLocalAsideCollapsed(next);
    onAsideCollapsedChange?.(next);
  };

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

  const selectLocation = (location: MapLocation) => {
    setMapClickLocation(null);
    if (routePickMode) {
      if (routePickMode === 'origin') { setManualOrigin(location); setRouteOriginId('manual-origin'); }
      else { setManualDestination(location); setRouteDestinationId('manual-destination'); }
      setSelectedId(routePickMode === 'origin' ? 'manual-origin' : 'manual-destination');
      setRoutePickMode(null);
      clearPlannedRoute();
      setRouteMessage(`${location.label} selected as route ${routePickMode === 'origin' ? 'start' : 'destination'}.`);
      return;
    }
    setSelectedId(location.id);
    onSelect?.(location);
    setView((current) => {
      const zoom = Math.max(current.zoom, Math.min(maxZoom, 15));
      return { center: toWorld(location.latitude, location.longitude, zoom, tileSize), zoom };
    });
  };
  const handleAddressSelect = (suggestion: AddressSuggestion) => {
    setMapClickLocation(null);
    setView((current) => { const zoom = Math.max(current.zoom, Math.min(maxZoom, 15)); return { center: toWorld(suggestion.latitude, suggestion.longitude, zoom, tileSize), zoom }; });
    onAddressSelect?.(suggestion);
    if (purpose === 'route') {
      const endpoint: MapLocation = { id: `address-${suggestion.id}`, label: suggestion.label, description: suggestion.description, latitude: suggestion.latitude, longitude: suggestion.longitude, group: 'Address search' };
      if (addressTarget === 'origin') { setManualOrigin(endpoint); setRouteOriginId('manual-origin'); setSelectedId('manual-origin'); }
      else { setManualDestination(endpoint); setRouteDestinationId('manual-destination'); setSelectedId('manual-destination'); }
      clearPlannedRoute();
      setRouteMessage(`Address selected as route ${addressTarget === 'origin' ? 'start' : 'destination'}.`);
    } else setSelectedId(suggestion.id);
  };
  const locateCurrentPosition = () => {
    if (!navigator.geolocation) {
      setLocationMessage('This browser does not provide location access.');
      return;
    }
    setLocating(true);
    setLocationMessage('Finding your current location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const position = { latitude: coords.latitude, longitude: coords.longitude };
        setCurrentPosition(position);
        setCurrentAccuracy(coords.accuracy);
        onLocationUpdate?.(position, coords.accuracy);
        setView((current) => {
          const zoom = Math.max(current.zoom, Math.min(maxZoom, 15));
          return { center: toWorld(position.latitude, position.longitude, zoom, tileSize), zoom };
        });
        setLocating(false);
        setLocationMessage('Map centered on your current location.');
      },
      (error) => {
        setLocating(false);
        setLocationMessage(error.code === error.PERMISSION_DENIED
          ? 'Location access was denied. Allow it in your browser settings to use this control.'
          : error.code === error.POSITION_UNAVAILABLE
            ? 'Your current location is unavailable. Try again when your device has a location signal.'
            : 'Location lookup timed out. Try again.');
      },
      { enableHighAccuracy: false, maximumAge: 60_000, timeout: 12_000 }
    );
  };

  const stopLiveTracking = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation?.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setTracking(false);
    onTrackingChange?.(false);
    setLocationMessage('Live tracking stopped.');
  };

  const startLiveTracking = () => {
    const geolocation = navigator.geolocation;
    if (!geolocation?.watchPosition) {
      setLocationMessage('Live location tracking is not supported by this browser.');
      return;
    }
    if (watchIdRef.current !== null) return;
    setLiveTrack([]);
    setLocationMessage('Waiting for a location update…');
    try {
      watchIdRef.current = geolocation.watchPosition(({ coords }) => {
        const position = { latitude: coords.latitude, longitude: coords.longitude };
        setCurrentPosition(position);
        setCurrentAccuracy(coords.accuracy);
        onLocationUpdate?.(position, coords.accuracy);
        setLiveTrack((points) => {
          const last = points[points.length - 1];
          if (last && metersBetween(last, position) < 5) return points;
          return [...points, position].slice(-Math.max(1, Math.floor(maxRecordedTrackPoints)));
        });
        setView((current) => {
          const zoom = Math.max(current.zoom, Math.min(maxZoom, 15));
          return { center: toWorld(position.latitude, position.longitude, zoom, tileSize), zoom };
        });
        setLocationMessage('Live tracking is active.');
      }, (error) => {
        if (watchIdRef.current !== null) geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
        setTracking(false);
        onTrackingChange?.(false);
        setLocationMessage(error.code === error.PERMISSION_DENIED
          ? 'Location access was denied. Allow it in your browser settings to use live tracking.'
          : error.code === error.POSITION_UNAVAILABLE
            ? 'Your current location is unavailable. Live tracking stopped.'
            : 'Live location tracking timed out. Try again.');
      }, { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 });
      setTracking(true);
      onTrackingChange?.(true);
    } catch {
      watchIdRef.current = null;
      setTracking(false);
      setLocationMessage('Live location tracking could not be started. Try again.');
    }
  };
  const panBy = (dx: number, dy: number) => setView((current) => ({ ...current, center: { x: current.center.x + dx, y: Math.max(0, Math.min(tileSize * 2 ** current.zoom, current.center.y + dy)) } }));
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest('button, input, textarea, select, [data-map-control], [data-uie-popover="true"]')) return;
    dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    didPanRef.current = false;
    setIsDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) didPanRef.current = true;
    dragRef.current = { ...drag, x: event.clientX, y: event.clientY };
    panBy(-dx, -dy);
  };
  const handleMapClick = (event: React.MouseEvent<HTMLDivElement>) => {
    setMapContextMenu(null);
    if ((event.target as HTMLElement).closest('button, input, [data-map-control]')) return;
    if (didPanRef.current) { didPanRef.current = false; return; }
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = tileSize * 2 ** view.zoom;
    const x = ((view.center.x + event.clientX - rect.left - size.width / 2) % scale + scale) % scale;
    const y = Math.max(0, Math.min(scale, view.center.y + event.clientY - rect.top - size.height / 2));
    const coordinate = fromWorld({ x, y }, view.zoom, tileSize);
    const endpoint: MapLocation = {
      id: routePickMode === 'origin' ? 'manual-origin' : 'manual-destination',
      label: `Map point ${coordinate.latitude.toFixed(4)}, ${coordinate.longitude.toFixed(4)}`,
      ...coordinate,
    };
    if (routePickMode) {
      setMapClickLocation(null);
      if (routePickMode === 'origin') { setManualOrigin(endpoint); setRouteOriginId('manual-origin'); }
      else { setManualDestination(endpoint); setRouteDestinationId('manual-destination'); }
      setSelectedId(endpoint.id);
      setRoutePickMode(null);
      clearPlannedRoute();
      setRouteMessage(`${endpoint.label} selected on map.`);
      return;
    }
    const place: MapLocation = { id: 'map-click', label: 'Selected map point', description: 'Tap a place marker for its details.', ...coordinate };
    setMapClickLocation(place);
    setSelectedId('map-click');
    setRouteMessage('Map point selected.');
  };
  const handleMapDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button, input, [data-map-control]')) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = tileSize * 2 ** view.zoom;
    const x = ((view.center.x + event.clientX - rect.left - size.width / 2) % scale + scale) % scale;
    const y = Math.max(0, Math.min(scale, view.center.y + event.clientY - rect.top - size.height / 2));
    const coordinate = fromWorld({ x, y }, view.zoom, tileSize);
    setView((current) => ({ center: toWorld(coordinate.latitude, coordinate.longitude, Math.min(maxZoom, current.zoom + 1), tileSize), zoom: Math.min(maxZoom, current.zoom + 1) }));
  };
  const defaultContextActions: MapContextAction[] = [
    { id: 'pin-here', label: 'Pin here', description: 'Drop a temporary pin', onSelect: (coordinate) => { const pin = { id: 'map-click', label: 'Pinned location', description: 'Pinned from map actions.', ...coordinate }; setMapClickLocation(pin); setSelectedId(pin.id); } },
    ...(purpose === 'route' && plugins?.routing ? [
      { id: 'set-start', label: 'Set as start point', onSelect: (coordinate: MapCoordinate) => { const point: MapLocation = { id: 'manual-origin', label: `Map point ${coordinate.latitude.toFixed(4)}, ${coordinate.longitude.toFixed(4)}`, ...coordinate }; setManualOrigin(point); setRouteOriginId(point.id); clearPlannedRoute(); setRouteMessage('Start point selected from the map.'); } },
      { id: 'set-destination', label: 'Set as destination', onSelect: (coordinate: MapCoordinate) => { const point: MapLocation = { id: 'manual-destination', label: `Map point ${coordinate.latitude.toFixed(4)}, ${coordinate.longitude.toFixed(4)}`, ...coordinate }; setManualDestination(point); setRouteDestinationId(point.id); clearPlannedRoute(); setRouteMessage('Destination selected from the map.'); } },
    ] : []),
    { id: 'center-here', label: 'Center map here', onSelect: (coordinate) => setView((current) => ({ ...current, center: toWorld(coordinate.latitude, coordinate.longitude, current.zoom, tileSize) })) },
  ];
  const visibleContextActions = contextMenuActionsMode === 'replace' ? contextMenuActions : [...defaultContextActions, ...contextMenuActions];
  const handleMapContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    const target = event.target as HTMLElement;
    if (target.closest('input, textarea, select, [data-map-control], [data-uie-popover="true"]')) return;
    if (target.closest('button') && !target.closest('[data-map-context-target]')) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const scale = tileSize * 2 ** view.zoom;
    const x = ((view.center.x + event.clientX - rect.left - size.width / 2) % scale + scale) % scale;
    const y = Math.max(0, Math.min(scale, view.center.y + event.clientY - rect.top - size.height / 2));
    setMapContextMenu({ x: event.clientX - rect.left, y: event.clientY - rect.top, coordinate: fromWorld({ x, y }, view.zoom, tileSize) });
  };
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && mapContextMenu) { setMapContextMenu(null); return; }
    const delta = Math.max(32, tileSize / 2);
    if (event.key === 'ArrowLeft') { event.preventDefault(); panBy(-delta, 0); }
    if (event.key === 'ArrowRight') { event.preventDefault(); panBy(delta, 0); }
    if (event.key === 'ArrowUp') { event.preventDefault(); panBy(0, -delta); }
    if (event.key === 'ArrowDown') { event.preventDefault(); panBy(0, delta); }
    if (event.key === '+' || event.key === '=') { event.preventDefault(); zoomTo(view.zoom + 1); }
    if (event.key === '-') { event.preventDefault(); zoomTo(view.zoom - 1); }
  };
  const toggleFullScreen = async () => {
    const section = sectionRef.current;
    if (!section) return;
    if (document.fullscreenElement === section) await document.exitFullscreen?.();
    else if (fullScreen) { setFullScreen(false); }
    else if (section.requestFullscreen) {
      try { await section.requestFullscreen(); }
      catch { setFullScreen(true); }
    } else { setFullScreen(true); }
  };

  const planRoute = async () => {
    if (!plugins?.routing) return;
    if (routeOriginId === 'current-location' && !currentPosition) {
      setRouteMessage('Allow device location, then plan the route.');
      locateCurrentPosition();
      return;
    }
    const resolveEndpoint = (id: string) => id === 'current-location'
      ? currentPosition
      : id === 'manual-origin'
        ? manualOrigin
        : id === 'manual-destination'
          ? manualDestination
          : orderedStops.find((stop) => stop.id === id);
    const origin = resolveEndpoint(routeOriginId);
    const destination = resolveEndpoint(routeDestinationId);
    if (!origin || !destination || routeOriginId === routeDestinationId) { setRouteMessage('Choose different start and destination points.'); return; }
    const originIndex = orderedStops.findIndex((stop) => stop.id === routeOriginId);
    const destinationIndex = orderedStops.findIndex((stop) => stop.id === routeDestinationId);
    const routePoints = originIndex >= 0 && destinationIndex >= 0
      ? (originIndex < destinationIndex ? orderedStops.slice(originIndex, destinationIndex + 1) : orderedStops.slice(destinationIndex, originIndex + 1).reverse())
      : [origin, destination];
    setRouting(true); setRouteMessage('Finding a road route…');
    try {
      const route = await plugins.routing.route(routePoints, { profile: routeProfile || undefined, alternatives: findAlternativeRoutes && plugins.routing.supportsAlternatives });
      const options: MapRouteOption[] = [route, ...(route.alternatives ?? [])];
      setRouteOptions(options);
      setActiveRouteIndex(0);
      onRoutePlanned?.(route);
      if (routeFocusMode === 'route' && route.points.length > 0) setView(getFittedViewport(route.points, size, tileSize, minZoom, maxZoom));
      else if (routeFocusMode === 'start') {
        setView((current) => ({ ...current, center: toWorld(origin.latitude, origin.longitude, current.zoom, tileSize) }));
        setSelectedId(routeOriginId);
      }
      const distance = route.distanceMeters == null ? '' : routeDistanceUnit === 'mi' ? `${(route.distanceMeters / 1609.344).toFixed(1)} mi` : `${(route.distanceMeters / 1000).toFixed(1)} km`;
      setRouteMessage(`${distance}${route.durationSeconds == null ? '' : ` · ${Math.max(1, Math.round(route.durationSeconds / 60))} min ETA`}` || 'Road route ready.');
    } catch (error) { setRouteMessage(error instanceof Error ? error.message : 'Route planning failed.'); }
    finally { setRouting(false); }
  };

  const finishDrag = () => { dragRef.current = null; setIsDragging(false); };

  return <section ref={sectionRef} data-uie-universal-actions className={`${fullScreen ? 'fixed inset-0 z-[100] flex h-[100dvh] flex-col overflow-hidden bg-[var(--uie-bg-canvas)] p-3 sm:p-5' : 'min-w-0 space-y-4'} ${className}`} aria-labelledby="map-view-title">
    <header className="flex shrink-0 flex-wrap items-end justify-between gap-3"><div><h2 id="map-view-title" className="inline-flex items-center gap-2 text-xl font-semibold tracking-tight text-[var(--uie-text-primary)]"><MapPin className="h-5 w-5 text-[var(--uie-accent-primary)]" />{title}</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">{purpose === 'route' ? 'Choose an origin and destination to test road routing.' : purpose === 'property' ? 'Search a real street address and inspect its location.' : purpose === 'tracking' ? 'Follow live field staff, riders, vehicles, or delivery stops.' : 'Explore saved places and route overlays.'}</p></div><div className="flex items-center gap-2">{purpose !== 'route' && <span className="hidden text-sm tabular-nums text-[var(--uie-text-secondary)] sm:inline">{visible.length} {visible.length === 1 ? 'location' : 'locations'} · {visibleTracks.length + (plannedRoute ? 1 : 0)} routes · {animatedEntities.size} live</span>}{fullScreen && <Tooltip content={asideCollapsed ? 'Show map details' : 'Hide map details'} side="bottom"><EngineButton type="button" onClick={toggleAside} aria-label={asideCollapsed ? 'Open map details panel' : 'Collapse map details panel'} aria-expanded={!asideCollapsed} className="inline-flex min-h-10 items-center gap-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]">{asideCollapsed ? <PanelRightOpen className="h-4 w-4" /> : <PanelRightClose className="h-4 w-4" />}<span className="hidden sm:inline">{asideCollapsed ? 'Show details' : 'Hide details'}</span></EngineButton></Tooltip>}<Tooltip content={fullScreen ? 'Exit full screen map' : 'Enter full screen map'} side="bottom"><EngineButton type="button" onClick={toggleFullScreen} aria-label={fullScreen ? 'Exit full screen map' : 'Enter full screen map'} aria-pressed={fullScreen} className="inline-flex min-h-10 items-center gap-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-3 text-sm text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]"><span>{fullScreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</span><span className="hidden sm:inline">{fullScreen ? 'Exit full screen' : 'Full screen'}</span></EngineButton></Tooltip></div></header>
    <div style={fullScreen ? { '--map-aside-width': `${Math.max(260, asideWidth)}px` } as React.CSSProperties : undefined} className={`grid min-w-0 gap-4 ${fullScreen ? `flex-1 min-h-0 overflow-y-auto xl:overflow-hidden ${asideCollapsed ? 'xl:grid-cols-[minmax(0,1fr)_0]' : 'xl:grid-cols-[minmax(0,1fr)_var(--map-aside-width)]'} xl:grid-rows-1` : 'xl:grid-cols-[minmax(0,1.5fr)_minmax(260px,.5fr)]'}`}>
      <div ref={mapRef} role="group" aria-label="Interactive location map" tabIndex={0} onClick={handleMapClick} onContextMenu={handleMapContextMenu} onDoubleClick={handleMapDoubleClick} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag} onKeyDown={handleKeyDown} style={fullScreen && typeof fullScreenMapHeight === 'number' ? { height: `${Math.max(280, fullScreenMapHeight)}px` } : undefined} className={`relative ${fullScreen ? 'min-h-0' : 'min-h-[380px]'} touch-none select-none overflow-hidden rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[#e8eef0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] ${fullScreen ? (fullScreenMapHeight === 'fill' ? 'h-[62dvh] xl:h-full' : 'xl:h-full') : ''} ${routePickMode ? 'cursor-crosshair' : isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}>
        <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-[#e8eef0]">
          {tileSet.map((tile) => <img key={tile.id} src={tile.src} alt="" draggable={false} loading="lazy" decoding="async" className="pointer-events-none absolute max-w-none" style={{ width: tileSize, height: tileSize, left: tile.left, top: tile.top }} />)}
        </div>
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full overflow-hidden">
          {projectedTracks.map(({ track, path }) => <path key={track.id} data-map-track-id={track.id} d={path} fill="none" stroke={track.color ?? 'var(--uie-accent-primary)'} strokeWidth={track.width ?? 3} strokeDasharray={track.dashed ? '8 6' : undefined} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
        </svg>
        <div className="absolute inset-0 overflow-hidden" aria-label="Map locations">
          {markers.map((cluster) => cluster.items.length > 1 ? <EngineButton key={cluster.items.map((item) => item.location.id).join(':')} data-map-context-target="true" type="button" onClick={() => { const zoom = Math.min(maxZoom, view.zoom + 1); const location = cluster.items[0].location; setView({ center: toWorld(location.latitude, location.longitude, zoom, tileSize), zoom }); }} style={{ left: cluster.left, top: cluster.top }} aria-label={`Zoom to ${cluster.items.length} locations`} className="absolute z-[1] grid h-10 min-w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[var(--uie-accent-primary)] px-2 text-xs font-bold text-[var(--uie-on-accent)] shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)]"><Tooltip content={`Zoom to ${cluster.items.length} locations`}><span>{cluster.items.length}</span></Tooltip></EngineButton> : <EngineButton key={cluster.items[0].location.id} data-map-context-target="true" type="button" onClick={() => selectLocation(cluster.items[0].location)} style={{ left: cluster.left, top: cluster.top, '--marker-color': cluster.items[0].location.color ?? 'var(--uie-accent-primary)' } as React.CSSProperties} aria-label={`Show details for ${cluster.items[0].location.label}`} aria-pressed={selectedId === cluster.items[0].location.id} className={`absolute z-[1] grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[var(--marker-color)] shadow-md focus-visible:z-20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)] ${selectedId === cluster.items[0].location.id ? 'scale-125 ring-2 ring-[var(--uie-accent-primary)] ring-offset-2' : 'hover:scale-110'}`}><Tooltip content={cluster.items[0].location.label} description={cluster.items[0].location.description} side="top"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border-2 border-white" /></Tooltip></EngineButton>)}
          {stops.map((stop) => { const point = toWorld(stop.latitude, stop.longitude, view.zoom, tileSize); let dx = point.x - view.center.x; if (dx > zoomScale / 2) dx -= zoomScale; if (dx < -zoomScale / 2) dx += zoomScale; const isOrigin = stop.id === routeOriginId; return <EngineButton key={`stop-${stop.id}`} data-map-context-target="true" type="button" aria-label={`Route stop ${stop.sequence ?? ''} ${stop.label}${isOrigin ? ', start point' : ''}`} aria-current={isOrigin ? 'step' : undefined} onClick={() => selectLocation(stop)} style={{ left: dx + size.width / 2, top: point.y - view.center.y + size.height / 2 }} className={`absolute z-[2] grid h-7 min-w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[var(--uie-accent-primary)] px-1 text-xs font-bold text-[var(--uie-on-accent)] shadow-md ${isOrigin ? 'scale-125 ring-2 ring-[var(--uie-accent-primary)] ring-offset-2' : ''}`}><Tooltip content={`${isOrigin ? 'Start · ' : `Stop ${stop.sequence ?? ''}: `}${stop.label}`} description={stop.details ?? stop.status} side="top"><span>{stop.sequence ?? '•'}</span></Tooltip></EngineButton>; })}
          {[...animatedEntities.values()].map((entity) => { const point = toWorld(entity.latitude, entity.longitude, view.zoom, tileSize); let dx = point.x - view.center.x; if (dx > zoomScale / 2) dx -= zoomScale; if (dx < -zoomScale / 2) dx += zoomScale; return <span key={`live-${entity.id}`} role="img" aria-label={`${entity.label}${entity.status ? `, ${entity.status}` : ''}`} className="pointer-events-none absolute z-[3] grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-amber-500 text-white shadow-lg" style={{ left: dx + size.width / 2, top: point.y - view.center.y + size.height / 2, transform: `translate(-50%, -50%) rotate(${entity.heading ?? 0}deg)` }}><Navigation className="h-4 w-4" /></span>; })}
          {currentMarker && <span role="img" aria-label={`Your current location${currentAccuracy == null ? '' : `, accuracy ${Math.round(currentAccuracy)} meters`}`} className="pointer-events-none absolute z-[2] grid -translate-x-1/2 -translate-y-1/2 place-items-center" style={{ left: currentMarker.left, top: currentMarker.top }}><span aria-hidden="true" className="absolute rounded-full border border-sky-600/35 bg-sky-600/10" style={{ width: currentMarker.accuracyRadius * 2, height: currentMarker.accuracyRadius * 2 }} /><span aria-hidden="true" className="relative h-8 w-8 rounded-full border-2 border-white bg-sky-600/20 shadow-md"><span className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-sky-600 shadow" /></span></span>}        </div>
        {addressSearchProvider && (purpose === 'property' || purpose === 'custom' || purpose === 'route') && <div data-map-control className="absolute left-3 top-3 z-10 w-[min(360px,calc(100%-4.5rem))] rounded-xl border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-1.5 shadow-lg">
          <AddressAutocomplete ariaLabel={purpose === 'route' ? `Search a route ${addressTarget}` : 'Search streets and addresses'} placeholder={purpose === 'route' ? `Search ${addressTarget === 'origin' ? 'start' : 'destination'} address` : 'Search places and addresses'} value={addressQuery} onChange={setAddressQuery} provider={addressSearchProvider} onSelect={handleAddressSelect} />
        </div>}
        {purpose !== 'route' && selected && selectedMarker && <div data-map-control role="region" aria-label="Selected place details" className="absolute bottom-12 left-3 z-10 w-[min(340px,calc(100%-5.5rem))] rounded-xl border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-4 shadow-lg">
          <div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]"><MapPin className="h-4 w-4" /></span><div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold text-[var(--uie-text-primary)]">{selected.label}</h3><p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--uie-text-secondary)]">{selected.description ?? selected.group ?? 'Selected map location'}</p></div><EngineButton type="button" onClick={() => { setSelectedId(null); setMapClickLocation(null); }} aria-label="Close place details" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]"><X className="h-4 w-4" /></EngineButton></div>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[var(--uie-border-subtle)] pt-2 text-xs text-[var(--uie-text-secondary)]">{selected.group && <span>{selected.group}</span>}{'status' in selected && typeof selected.status === 'string' && <span>{selected.status}</span>}{'eta' in selected && typeof selected.eta === 'string' && <span>{selected.eta}</span>}<span className="font-mono tabular-nums text-[var(--uie-text-muted)]">{selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}</span></div>
        </div>}
        {mapContextMenu && <div data-map-control role="menu" aria-label="Map actions" className="absolute z-30 w-56 overflow-hidden rounded-lg border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] p-1.5 text-[var(--uie-text-primary)] shadow-[var(--uie-shadow-lg)]" style={{ left: Math.max(8, Math.min(mapContextMenu.x, size.width - 232)), top: Math.max(8, Math.min(mapContextMenu.y, size.height - Math.min(260, 52 + visibleContextActions.length * 42))) }}>
          <div className="border-b border-[var(--uie-border-subtle)] px-2.5 py-2"><p className="text-xs font-semibold">Map actions</p><p className="mt-0.5 font-mono text-[10px] tabular-nums text-[var(--uie-text-muted)]">{mapContextMenu.coordinate.latitude.toFixed(5)}, {mapContextMenu.coordinate.longitude.toFixed(5)}</p></div>
          <div className="mt-1 space-y-0.5">{visibleContextActions.map((action) => { const disabled = typeof action.disabled === 'function' ? action.disabled(mapContextMenu.coordinate) : Boolean(action.disabled); return <EngineButton key={action.id} type="button" role="menuitem" disabled={disabled} onClick={() => { action.onSelect(mapContextMenu.coordinate); setMapContextMenu(null); }} className="flex min-h-9 w-full flex-col items-start justify-center rounded-md px-2.5 py-1.5 text-left text-xs text-[var(--uie-text-primary)] hover:bg-[var(--uie-accent-soft)] hover:text-[var(--uie-accent-primary)] disabled:opacity-45"><span className="font-medium">{action.label}</span>{action.description && <span className="text-[10px] text-[var(--uie-text-muted)]">{action.description}</span>}</EngineButton>; })}</div>
        </div>}
        <div className="absolute right-3 top-3 z-10 flex flex-col overflow-hidden rounded-xl border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] shadow-lg">
          <Tooltip content="Zoom in" side="left"><EngineButton type="button" aria-label="Zoom in" disabled={view.zoom >= maxZoom} onClick={() => zoomTo(view.zoom + 1)} className="grid min-h-10 min-w-10 place-items-center text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] disabled:opacity-40"><Plus className="h-4 w-4" /></EngineButton></Tooltip>
          <Tooltip content="Zoom out" side="left"><EngineButton type="button" aria-label="Zoom out" disabled={view.zoom <= minZoom} onClick={() => zoomTo(view.zoom - 1)} className="grid min-h-10 min-w-10 place-items-center border-t border-[var(--uie-border-subtle)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] disabled:opacity-40"><Minus className="h-4 w-4" /></EngineButton></Tooltip>
          <Tooltip content="Fit all pins and routes" side="left"><EngineButton type="button" aria-label="Fit all pins and routes" onClick={fitToLocations} className="grid min-h-10 min-w-10 place-items-center border-t border-[var(--uie-border-subtle)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]"><Expand className="h-4 w-4" /></EngineButton></Tooltip>
          <Tooltip content={locating ? 'Finding your location…' : 'Go to my current location'} side="left"><EngineButton type="button" aria-label="Go to my current location" disabled={locating} onClick={locateCurrentPosition} className="grid min-h-10 min-w-10 place-items-center border-t border-[var(--uie-border-subtle)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] disabled:opacity-50"><Crosshair className={`h-4 w-4 ${locating ? 'animate-pulse' : ''}`} /></EngineButton></Tooltip>
          {enableLocationTracking && purpose !== 'route' && purpose !== 'property' && <Tooltip content={tracking ? 'Stop live tracking' : 'Start live tracking'} side="left"><EngineButton type="button" aria-label={tracking ? 'Stop live tracking' : 'Start live tracking'} aria-pressed={tracking} onClick={tracking ? stopLiveTracking : startLiveTracking} className={`grid min-h-10 min-w-10 place-items-center border-t border-[var(--uie-border-subtle)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] ${tracking ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]' : ''}`}><Radio className={`h-4 w-4 ${tracking ? 'animate-pulse' : ''}`} /></EngineButton></Tooltip>}
        </div>
        {locationMessage && <p role="status" className={`absolute z-10 max-w-[calc(100%-5rem)] rounded-lg border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-3 py-2 text-xs text-[var(--uie-text-secondary)] shadow-md ${selected ? 'bottom-3 left-3' : 'bottom-10 left-3'}`}>{locationMessage}</p>}
        <div className="absolute bottom-2 left-2 z-10 rounded bg-white/90 px-2 py-1 font-mono text-[10px] tabular-nums text-slate-700 shadow-sm">Zoom {view.zoom}</div>
        {layer?.attribution && <div className="absolute bottom-1 right-1 z-10 rounded-tl bg-white/90 px-1.5 py-1 text-[10px] text-slate-700 shadow-sm">{layer.attribution}</div>}
      </div>
      {!asideCollapsed && <aside className={`min-w-0 space-y-3 ${fullScreen ? 'max-h-[34dvh] overflow-y-auto pr-1 xl:max-h-full' : ''}`}>
        {plugins?.routing && purpose !== 'tracking' && <div className="space-y-4 rounded-xl border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-4">
          <div className="flex items-start justify-between gap-3"><div><h3 className="flex min-h-10 items-center text-base font-semibold text-[var(--uie-text-primary)]">Route setup</h3><p className="mt-1 text-xs leading-5 text-[var(--uie-text-secondary)]">Choose two points, then preview the road route.</p></div><EngineButton type="button" disabled={routing || !routeOriginId || !routeDestinationId || routeOriginId === routeDestinationId} onClick={planRoute} className="min-h-10 shrink-0 rounded-lg bg-[var(--uie-accent-primary)] px-4 text-sm font-semibold text-[var(--uie-on-accent)] shadow-sm hover:brightness-95 disabled:opacity-50">{routing ? 'Planning…' : 'Plan route'}</EngineButton></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2"><label className="grid gap-1.5 text-xs font-medium text-[var(--uie-text-secondary)]">Start point<StyledSelect ariaLabel="Route start point" value={routeOriginId} onChange={(id) => { setRouteOriginId(id); clearPlannedRoute(); if (id === 'current-location' && !currentPosition) locateCurrentPosition(); }} options={routeEndpointOptions} placeholder="Choose start point" /></label><label className="grid gap-1.5 text-xs font-medium text-[var(--uie-text-secondary)]">Destination<StyledSelect ariaLabel="Route destination" value={routeDestinationId} onChange={(id) => { setRouteDestinationId(id); clearPlannedRoute(); }} options={destinationOptions} placeholder="Choose destination" /></label></div>
          <details className="border-t border-[var(--uie-border-subtle)] pt-3"><summary className="cursor-pointer py-1 text-xs font-semibold text-[var(--uie-text-primary)]">Advanced options</summary><div className="mt-3 grid gap-3 sm:grid-cols-2">{routeBehavior.showDistanceUnitControl !== false && <label className="grid gap-1.5 text-xs font-medium text-[var(--uie-text-secondary)]">Distance units<StyledSelect ariaLabel="Route distance units" value={routeDistanceUnit} onChange={(value) => setRouteDistanceUnit(value as 'km' | 'mi')} options={[{ value: 'km', label: 'Kilometers (km)' }, { value: 'mi', label: 'Miles (mi)' }]} /></label>}<div className="grid gap-3 rounded-lg bg-[var(--uie-bg-subtle)] p-3">{routeBehavior.showFocusControl !== false && <label className="grid gap-1 text-xs font-medium text-[var(--uie-text-secondary)]">After planning<StyledSelect ariaLabel="Map view after route planning" value={routeFocusMode} onChange={(value) => setRouteFocusMode(value as 'start' | 'route' | 'keep')} options={[{ value: 'start', label: 'Focus on start point' }, { value: 'route', label: 'Fit entire route' }, { value: 'keep', label: 'Keep current map view' }]} /></label>}{routeBehavior.profiles?.length ? <label className="grid gap-1 text-xs font-medium text-[var(--uie-text-secondary)]">Travel mode<StyledSelect ariaLabel="Route travel mode" value={routeProfile} onChange={setRouteProfile} options={routeBehavior.profiles} /></label> : null}{routeBehavior.showDirectionsControl !== false && <EngineCheckbox checked={showTurnByTurn} onChange={setShowTurnByTurn} label="Show turn-by-turn directions" />}{plugins.routing.supportsAlternatives && routeBehavior.showAlternativeControl !== false && <EngineCheckbox checked={findAlternativeRoutes} onChange={setFindAlternativeRoutes} label="Find possible route alternatives" />}</div></div><p className="mt-2 text-xs text-[var(--uie-text-muted)]">Route options and alternatives depend on the configured routing provider.</p></details>
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--uie-border-subtle)] pt-3"><span className="text-xs text-[var(--uie-text-secondary)]">Set {addressTarget === 'origin' ? 'start' : 'destination'} by</span><div className="inline-flex rounded-lg bg-[var(--uie-bg-subtle)] p-0.5"><EngineButton type="button" aria-pressed={addressTarget === 'origin'} onClick={() => { setAddressTarget('origin'); setRoutePickMode(null); }} className={`min-h-8 rounded-md px-2.5 text-xs ${addressTarget === 'origin' ? 'bg-[var(--uie-bg-surface)] font-semibold text-[var(--uie-accent-primary)] shadow-sm' : 'text-[var(--uie-text-secondary)]'}`}>Start</EngineButton><EngineButton type="button" aria-pressed={addressTarget === 'destination'} onClick={() => { setAddressTarget('destination'); setRoutePickMode(null); }} className={`min-h-8 rounded-md px-2.5 text-xs ${addressTarget === 'destination' ? 'bg-[var(--uie-bg-surface)] font-semibold text-[var(--uie-accent-primary)] shadow-sm' : 'text-[var(--uie-text-secondary)]'}`}>Destination</EngineButton></div><EngineButton type="button" aria-pressed={routePickMode === addressTarget} onClick={() => setRoutePickMode((mode) => mode === addressTarget ? null : addressTarget)} className={`min-h-9 rounded-lg border px-3 text-xs font-medium ${routePickMode === addressTarget ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]' : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'}`}>{routePickMode === addressTarget ? 'Click map to place' : 'Pick on map'}</EngineButton></div>
          {routePickMode && <p role="status" className="rounded-lg bg-[var(--uie-accent-soft)] px-3 py-2 text-xs text-[var(--uie-accent-primary)]">Click the map or a stop to set the {routePickMode} point.</p>}
          {routeMessage && <p role="status" className="text-xs text-[var(--uie-text-secondary)]">{routeMessage}</p>}
          {stops.length > 0 && <details className="border-t border-[var(--uie-border-subtle)] pt-3"><summary className="cursor-pointer py-1 text-xs font-semibold text-[var(--uie-text-primary)]">Saved route stops · {stops.length}</summary><ol className="mt-2 space-y-1.5">{[...stops].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0)).map((stop) => <li key={stop.id} className="flex items-center gap-2 text-xs text-[var(--uie-text-secondary)]"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--uie-accent-soft)] font-medium text-[var(--uie-accent-primary)]">{stop.sequence ?? '•'}</span><span className="min-w-0 flex-1 truncate">{stop.label}</span><span className="shrink-0 tabular-nums">{stop.eta ?? stop.status ?? ''}</span></li>)}</ol></details>}
          {plannedRoute && <div className="border-t border-[var(--uie-border-subtle)] pt-3"><div className="flex flex-wrap items-center justify-between gap-2"><p className="flex items-center gap-2 text-sm font-medium text-[var(--uie-text-primary)]"><Route className="h-4 w-4 text-[var(--uie-accent-primary)]" />{plannedRoute.distanceMeters != null ? routeDistanceUnit === 'mi' ? `${(plannedRoute.distanceMeters / 1609.344).toFixed(1)} mi` : `${(plannedRoute.distanceMeters / 1000).toFixed(1)} km` : 'Route ready'}{plannedRoute.durationSeconds != null ? ` · ${Math.max(1, Math.round(plannedRoute.durationSeconds / 60))} min ETA` : ''}</p>{enableLocationTracking && routeBehavior.navigationEnabled !== false && <EngineButton type="button" aria-pressed={tracking} onClick={tracking ? stopLiveTracking : startLiveTracking} className="min-h-9 rounded-lg bg-[var(--uie-accent-primary)] px-3 text-xs font-semibold text-[var(--uie-on-accent)] hover:brightness-95">{tracking ? 'Stop navigation' : 'Start navigation'}</EngineButton>}</div>{plannedRoute.instructions?.[0] && <p className="mt-2 rounded-lg bg-[var(--uie-accent-soft)] px-3 py-2 text-xs text-[var(--uie-accent-primary)]"><span className="font-semibold">First direction:</span> {plannedRoute.instructions[0]}</p>}</div>}
          {routeOptions.length > 1 && <div className="space-y-1.5"><p className="text-xs font-semibold text-[var(--uie-text-primary)]">Possible routes · {routeOptions.length}</p><div className="grid gap-1.5">{routeOptions.map((option, index) => <EngineButton key={`${index}-${option.points.length}`} type="button" aria-pressed={activeRouteIndex === index} onClick={() => { setActiveRouteIndex(index); onRoutePlanned?.({ ...option, alternatives: routeOptions.filter((_, routeIndex) => routeIndex !== index) }); }} className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left ${activeRouteIndex === index ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]' : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'}`}><span className="text-xs font-semibold">{index === 0 ? 'Recommended' : `Alternative ${index}`}</span><span className="text-right text-xs tabular-nums">{option.distanceMeters != null ? routeDistanceUnit === 'mi' ? `${(option.distanceMeters / 1609.344).toFixed(1)} mi` : `${(option.distanceMeters / 1000).toFixed(1)} km` : 'Distance unavailable'}{option.durationSeconds != null && <span className="block text-[var(--uie-text-secondary)]">{Math.max(1, Math.round(option.durationSeconds / 60))} min</span>}</span></EngineButton>)}</div></div>}
          {showTurnByTurn && plannedRoute?.instructions?.length ? <details className="text-xs text-[var(--uie-text-secondary)]"><summary className="cursor-pointer py-1 font-medium text-[var(--uie-text-primary)]">Turn-by-turn directions</summary><ol className="max-h-40 list-inside list-decimal space-y-1 overflow-y-auto pt-2">{plannedRoute.instructions.filter(Boolean).map((instruction, index) => <li key={`${index}-${instruction}`}>{instruction}</li>)}</ol></details> : null}
        </div>}
        {purpose !== 'route' && purpose !== 'property' && <div className="grid grid-cols-2 gap-2"><EngineInput type="search" value={query} onChange={(event) => setQuery(event.target.value)} leadingIcon={<Search className="h-4 w-4" />} placeholder="Search locations" aria-label="Search locations" /><StyledSelect ariaLabel="Filter locations by group" value={group} onChange={setGroup} options={groupOptions} placeholder="All groups" searchable={groups.length > 8} /></div>}
        {purpose !== 'route' && baseLayers.length > 1 && <label className="grid gap-1 text-xs text-[var(--uie-text-secondary)]">Map layer<StyledSelect ariaLabel="Map layer" value={layerId} onChange={setLayerId} options={layerOptions} /></label>}
        {purpose !== 'route' && purpose !== 'property' && <ul className="max-h-[300px] divide-y divide-[var(--uie-border-subtle)] overflow-y-auto rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">{visible.map((location) => <li key={location.id}><EngineButton type="button" onClick={() => selectLocation(location)} className={`min-h-12 w-full px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] ${selectedId === location.id ? 'bg-[var(--uie-accent-soft)]' : 'hover:bg-[var(--uie-bg-canvas)]'}`}><span className="block truncate text-sm font-medium text-[var(--uie-text-primary)]">{location.label}</span><span className="mt-0.5 block truncate text-xs text-[var(--uie-text-secondary)]">{location.description ?? location.group ?? `${location.latitude.toFixed(3)}, ${location.longitude.toFixed(3)}`}</span></EngineButton></li>)}</ul>}
        {purpose !== 'route' && tracksToRender.length > 0 && <ul aria-label="Map routes and tracks" className="space-y-1 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-2">{tracksToRender.map((track) => <li key={track.id} className="flex min-w-0 items-center gap-2 text-xs text-[var(--uie-text-secondary)]"><span aria-hidden="true" className="h-0.5 w-5 shrink-0" style={{ backgroundColor: track.color ?? 'var(--uie-accent-primary)' }} /><span className="min-w-0 flex-1 truncate">{track.label}</span><span className="tabular-nums">{track.points.length} points</span></li>)}</ul>}
        {purpose !== 'route' && visible.length === 0 && visibleTracks.length === 0 && <p role="status" className="rounded-xl border border-dashed border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-5 text-center text-sm text-[var(--uie-text-secondary)]">No locations or routes match these filters.</p>}
        {purpose !== 'route' && selected && <div className="rounded-xl border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-4"><div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]"><MapPin className="h-4 w-4" /></span><div className="min-w-0"><h3 className="text-sm font-semibold text-[var(--uie-text-primary)]">{selected.label}</h3><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">{selected.description ?? selected.group ?? 'Selected location'}</p></div></div>{selected.group && <p className="mt-3 text-xs text-[var(--uie-text-secondary)]">Group: {selected.group}</p>}{'status' in selected && typeof selected.status === 'string' && <p className="mt-1 text-xs text-[var(--uie-text-secondary)]">Status: {selected.status}</p>}{'eta' in selected && typeof selected.eta === 'string' && <p className="mt-1 text-xs text-[var(--uie-text-secondary)]">ETA: {selected.eta}</p>}{'details' in selected && typeof selected.details === 'string' && <p className="mt-1 text-xs text-[var(--uie-text-secondary)]">{selected.details}</p>}<p className="mt-3 border-t border-[var(--uie-border-subtle)] pt-2 font-mono text-xs tabular-nums text-[var(--uie-text-muted)]">{selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}</p></div>}
      </aside>}
    </div>
    {layer?.id === 'openstreetmap' && <p className="text-[10px] leading-4 text-[var(--uie-text-muted)]">Map tiles are provided by OpenStreetMap under their community tile policy. For high-volume production use, configure a tile host that matches your usage requirements.</p>}
  </section>;
}

export const AdvancedMapView = MapView;
export const FreeMapPlugin = MapView;

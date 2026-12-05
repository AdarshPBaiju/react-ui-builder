# MapView

`MapView` is a provider-neutral map surface for real estate listings, delivery and fleet tracking, field operations, and location directories. It renders OSM-compatible XYZ tiles, clustered places, route polylines, ordered stops, and live entities. All map controls use the UI engine primitives.

## Providers

- Pass `baseLayers` or `plugins.layers` to supply any raster XYZ tile provider. The map supports `{z}`, `{x}`, `{y}`, `{-y}`, and `{s}` templates and retains each provider's attribution.
- `createCartoFreeMapLayers(apiKey)` supplies Voyager, Positron, and Dark Matter styles. CARTO requires a provider-issued key, attribution, and fair-use compliance. Keep production secrets behind a server proxy where required.
- `createXyzMapLayer(layer)` is a small typed helper for provider configuration.
- `plugins.routing` accepts any host adapter implementing `MapRoutingPlugin`. Included adapters are `createOsrmRoutingPlugin`, `createOlaMapsRoutingPlugin`, and `createMapboxRoutingPlugin`. Ola supports the `bike` mode. Keep provider keys out of source control and browser code in production; call an authenticated backend adapter instead.

## Routes and live entities

Pass ordered `stops` with optional `sequence`, `status`, and `eta`, and a routing adapter to enable the custom-button route planner. It draws returned road geometry and shows distance, duration, and optional turn instructions. Routing is requested only when the user activates the planner.

The route panel includes UI-engine selectors for start point and destination so hosts can test a subset or direction of a multi-stop route without editing raw coordinates. `asideWidth`, `asideCollapsed`/`defaultAsideCollapsed`, and `onAsideCollapsedChange` control the fullscreen details drawer; `fullScreenMapHeight` selects a filled viewport or fixed pixel height.

Pass `liveEntities` for initial snapshots and `liveEntitySource` for ongoing updates. `createWebSocketLiveEntitySource(url)` accepts JSON entity updates with `id`, `label`, `latitude`, `longitude`, and optional `heading` or `status`. Updates are eased between incoming positions using `interpolationMs` (default 2200 ms). Hosts should send updates at an appropriate cadence, authenticate the WebSocket, and apply off-route/snap-to-road policies on the server or through their selected routing provider.

`AddressAutocomplete` is also exported from the UI engine. Give it a controlled string `value`, `onChange`, and an `AddressSearchProvider`; its `onSelect` callback returns coordinates and structured address parts (street, locality, region, postal code, and country) for autofilling host form fields. `MapView` accepts the same provider through `addressSearchProvider` and calls `onAddressSelect` when a suggestion is picked. `createPhotonAddressSearchProvider` provides real OSM-backed search-as-you-type; pass `endpoint` to use your own Photon service. Photon’s public demo is for reasonable use and can throttle heavier traffic, so use a managed provider or private Photon instance for production volume. Search queries are sent to the configured provider. The public OSM Nominatim endpoint explicitly disallows client-side autocomplete, so no Nominatim autocomplete adapter is included.

The public OSRM endpoint in the Vanguard example is a demonstration service. Production deployments should use an endpoint and service plan they control. Provider-specific service limits, traffic coverage, transport profiles, and API terms vary; this component does not bundle paid keys or make routing calls until requested.

### Per-map behavior configuration

Map behavior is opt-in/configurable per `MapView` instance, so the same component can serve a compact property lookup, a route-planning screen, or a delivery console:

- `purpose` selects the focused workflow. `initialCenter`, `initialZoom`, `minZoom`, `maxZoom`, `tileSize`, `clusterDistance`, `bounds`, and `className` tune the map area and navigation.
- `plugins.layers` / `baseLayers` let the host choose map tile providers. `plugins.routing` injects its own route provider. `addressSearchProvider` injects address search; `onAddressSelect` lets the host autofill its own form fields.
- `routeBehavior` configures the default focus after planning (`start`, `route`, `keep`), distance units, provider-supported alternatives, directions, navigation, and custom travel profiles. Its `show*Control` flags let a host lock down the controls while keeping the configured behavior. User changes apply only to the current map instance.
- Right-click actions are supplied as `contextMenuActions`. The default pin, route endpoint, and center actions remain available in `append` mode; use `contextMenuActionsMode="replace"` to provide an entirely host-owned menu. Each action receives the clicked latitude/longitude and can be disabled for a particular coordinate.
- `enableLocationTracking`, `onTrackingChange`, `onLocationUpdate`, `maxRecordedTrackPoints`, `liveEntities`, `liveEntitySource`, and `interpolationMs` control GPS access, emitted positions, retained track size, feed source, and animation cadence. GPS starts only after the user chooses the tracking/navigation control.
- Fullscreen layout is configurable with `asideWidth`, `asideCollapsed` / `defaultAsideCollapsed`, `onAsideCollapsedChange`, and `fullScreenMapHeight`.

The host owns the final policy: use only controls and actions that suit the product, and provide its own backend/provider when it needs different routing, autocomplete, or live-update behavior. Provider capabilities vary, so unsupported route alternatives or directions are not fabricated by the component.

## Viewport and interaction

The map resizes to its container with `ResizeObserver`, can enter native browser fullscreen, and refits to the available map area when fullscreen changes. Wheel zoom is handled with a non-passive map-local listener so page zoom does not activate while the pointer is over the map. Wide layouts retain the location panel; fullscreen and narrow layouts remain scrollable around the map.

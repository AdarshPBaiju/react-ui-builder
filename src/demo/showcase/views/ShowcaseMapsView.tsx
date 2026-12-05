import { useState } from 'react';
import { Building2, Map, MapPinned, Route, Truck } from 'lucide-react';
import { EngineButton } from '../../../ui-engine/react/primitives/Button';
import { EngineInput } from '../../../ui-engine/react/primitives/EngineInput';
import { createPhotonAddressSearchProvider, type AddressSuggestion } from '../../../ui-engine/react/form/AddressAutocomplete';
import { MapView, createOsrmRoutingPlugin, type MapLiveEntity, type MapLocation, type MapStop, type MapTrack } from '../../../ui-engine/react/data/MapView';

type MapsTab = 'explore' | 'route' | 'tracking' | 'property';

const WORLD_LOCATIONS: MapLocation[] = [
  { id: 'location-a', label: 'North workspace', latitude: 36.2, longitude: -101.4, group: 'Workspace' },
  { id: 'location-b', label: 'Central workspace', latitude: 9.8, longitude: 11.5, group: 'Workspace' },
  { id: 'location-c', label: 'South workspace', latitude: -32.4, longitude: 128.2, group: 'Workspace' },
];

const WORLD_TRACKS: MapTrack[] = [{
  id: 'regional-route', label: 'Regional transfer route', group: 'Routes', color: '#087f8c', width: 4,
  points: [{ latitude: 9.8, longitude: 11.5 }, { latitude: 1.35, longitude: 36.8 }, { latitude: -12.4, longitude: 78.2 }, { latitude: -32.4, longitude: 128.2 }],
}];

const CHENNAI_STOPS: MapStop[] = [
  { id: 'tracking-hub', label: 'Operations hub', latitude: 13.0827, longitude: 80.2707, group: 'Delivery', sequence: 1, status: 'Picked up' },
  { id: 'tracking-stop-1', label: 'Customer stop', latitude: 13.0674, longitude: 80.2376, group: 'Delivery', sequence: 2, status: 'Next stop', eta: '12 min' },
  { id: 'tracking-stop-2', label: 'Property visit', latitude: 13.0569, longitude: 80.2518, group: 'Field team', sequence: 3, status: 'Scheduled', eta: '2:30 PM' },
];

const INITIAL_AGENT: MapLiveEntity[] = [{ id: 'agent-1', label: 'Field agent 14', latitude: 13.075, longitude: 80.255, heading: 38, status: 'En route' }];
const DEMO_AGENT_FEED = {
  subscribe(listener: (entity: MapLiveEntity) => void) {
    const points = [{ latitude: 13.075, longitude: 80.255 }, { latitude: 13.072, longitude: 80.25 }, { latitude: 13.069, longitude: 80.246 }];
    let index = 0;
    const timer = window.setInterval(() => {
      index = (index + 1) % points.length;
      listener({ id: 'agent-1', label: 'Field agent 14', ...points[index], heading: 38 + index * 24, status: 'En route' });
    }, 3200);
    return () => window.clearInterval(timer);
  },
};

const PHOTON_SEARCH = createPhotonAddressSearchProvider({
  language: 'en', limit: 6, bias: { latitude: 13.0827, longitude: 80.2707, scale: 0.2 },
});
const ROUTER = createOsrmRoutingPlugin('https://router.project-osrm.org', 'driving');

const TABS: Array<{ id: MapsTab; label: string; description: string; icon: typeof Map }> = [
  { id: 'explore', label: 'Explore locations', description: 'Browse saved places and regional routes.', icon: MapPinned },
  { id: 'route', label: 'Test a route', description: 'Choose or pick start and end points, then preview a road route.', icon: Route },
  { id: 'tracking', label: 'Delivery & field', description: 'Follow riders, teams, and ordered stops.', icon: Truck },
  { id: 'property', label: 'Property search', description: 'Find real addresses and autofill structured details.', icon: Building2 },
];

export function ShowcaseMapsView() {
  const [activeTab, setActiveTab] = useState<MapsTab>('explore');
  const [selectedAddress, setSelectedAddress] = useState<AddressSuggestion | null>(null);
  const activeView = TABS.find((tab) => tab.id === activeTab)!;
  const propertyLocation: MapLocation[] = selectedAddress ? [{
    id: selectedAddress.id,
    label: selectedAddress.label,
    description: selectedAddress.description,
    latitude: selectedAddress.latitude,
    longitude: selectedAddress.longitude,
    group: 'Property search',
  }] : [];

  return <section className="space-y-5" aria-labelledby="maps-page-title">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--uie-border-subtle)] pb-4">
      <div className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]"><Map className="h-5 w-5" /></span>
        <div>
          <h1 id="maps-page-title" className="text-2xl font-semibold tracking-tight text-[var(--uie-text-primary)]">Maps & location</h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--uie-text-secondary)]">Choose a focused workspace for places, routes, field teams, or property addresses.</p>
        </div>
      </div>
      <span className="inline-flex items-center gap-2 rounded-full border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--uie-text-secondary)]"><MapPinned className="h-3.5 w-3.5 text-[var(--uie-accent-primary)]" />4 map workflows</span>
    </header>

    <nav role="tablist" aria-label="Map purpose" className="flex min-w-0 gap-1 overflow-x-auto rounded-xl border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-1">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const selected = activeTab === tab.id;
        return <EngineButton key={tab.id} id={`maps-tab-${tab.id}`} role="tab" aria-selected={selected} aria-controls={`maps-panel-${tab.id}`} tabIndex={selected ? 0 : -1} onClick={() => setActiveTab(tab.id)} className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--uie-accent-primary)] ${selected ? 'bg-[var(--uie-bg-surface)] font-semibold text-[var(--uie-accent-primary)] shadow-sm' : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'}`}><Icon className="h-4 w-4" />{tab.label}</EngineButton>;
      })}
    </nav>

    <section id={`maps-panel-${activeView.id}`} role="tabpanel" aria-labelledby={`maps-tab-${activeView.id}`} className="space-y-3">
      <p className="text-sm text-[var(--uie-text-secondary)]">{activeView.description}</p>
      {activeTab === 'explore' && <MapView purpose="explore" locations={WORLD_LOCATIONS} tracks={WORLD_TRACKS} title="Location explorer" />}
      {activeTab === 'route' && <>
        <MapView purpose="route" locations={[]} stops={CHENNAI_STOPS} addressSearchProvider={PHOTON_SEARCH} plugins={{ routing: ROUTER }} initialCenter={{ latitude: 13.072, longitude: 80.252 }} initialZoom={13} title="Route planner" />
        <p className="text-xs text-[var(--uie-text-muted)]">Route preview uses the public OSRM demo service. Configure your own routing endpoint for production.</p>
      </>}
      {activeTab === 'tracking' && <>
        <MapView purpose="tracking" locations={CHENNAI_STOPS} stops={CHENNAI_STOPS} liveEntities={INITIAL_AGENT} liveEntitySource={DEMO_AGENT_FEED} initialCenter={{ latitude: 13.072, longitude: 80.252 }} initialZoom={13} title="Delivery and field tracking" />
        <p className="text-xs text-[var(--uie-text-muted)]">The moving agent is sample data. Connect an authenticated live location feed to track your teams.</p>
      </>}
      {activeTab === 'property' && <>
        <MapView purpose="property" locations={propertyLocation} addressSearchProvider={PHOTON_SEARCH} onAddressSelect={setSelectedAddress} initialCenter={{ latitude: 13.0827, longitude: 80.2707 }} initialZoom={12} title="Property address search" />
        <p className="text-xs text-[var(--uie-text-muted)]">Search powered by Photon · © OpenStreetMap contributors. Queries go to Photon’s public demo service.</p>
        {selectedAddress && <div className="grid gap-3 rounded-xl border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-4 sm:grid-cols-3" aria-live="polite"><label className="grid gap-1.5 text-xs font-medium text-[var(--uie-text-secondary)]">Address<EngineInput value={selectedAddress.label} readOnly /></label><label className="grid gap-1.5 text-xs font-medium text-[var(--uie-text-secondary)]">Locality<EngineInput value={selectedAddress.address?.locality ?? ''} readOnly /></label><label className="grid gap-1.5 text-xs font-medium text-[var(--uie-text-secondary)]">Postal code<EngineInput value={selectedAddress.address?.postalCode ?? ''} readOnly /></label></div>}
      </>}
    </section>
  </section>;
}

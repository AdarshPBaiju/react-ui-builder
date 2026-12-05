import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MapView, type MapLocation, type MapTrack } from '../react/data/MapView';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { SHOWCASE_CONTROL_CONFIG } from '../../demo/showcase/showcase.config';

const locations: MapLocation[] = [
  { id: 'north', label: 'North location', latitude: 36.2, longitude: -101.4 },
  { id: 'central', label: 'Central location', latitude: 9.8, longitude: 11.5 },
  { id: 'south', label: 'South location', latitude: -32.4, longitude: 128.2 },
];

function stubMapSize(width = 300, height = 380) {
  class TestResizeObserver {
    callback: ResizeObserverCallback;
    constructor(callback: ResizeObserverCallback) { this.callback = callback; }
    observe(target: Element) {
      this.callback([{ target, contentRect: { width, height } } as ResizeObserverEntry], this as unknown as ResizeObserver);
    }
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', TestResizeObserver);
}

afterEach(() => vi.unstubAllGlobals());

describe('MapView', () => {
  it('fits global locations into a narrow viewport by default', () => {
    stubMapSize();

    render(<UIControlProvider config={SHOWCASE_CONTROL_CONFIG} scope="root"><MapView locations={locations} /></UIControlProvider>);

    expect(screen.getByRole('button', { name: 'Show details for North location' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show details for Central location' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show details for South location' })).toBeInTheDocument();
    expect(screen.getByText('Zoom 0')).toBeInTheDocument();
  });

  it('zooms, fits all locations, recenters a selected pin, and locates the current position', () => {
    stubMapSize();
    const getCurrentPosition = vi.fn((success: PositionCallback) => success({
      coords: { latitude: 40.7128, longitude: -74.006, accuracy: 20 } as GeolocationCoordinates,
      timestamp: Date.now(),
      toJSON: () => ({}),
    }));
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { getCurrentPosition } });

    render(<UIControlProvider config={SHOWCASE_CONTROL_CONFIG} scope="root"><MapView locations={locations} /></UIControlProvider>);
    const map = screen.getByRole('group', { name: 'Interactive location map' });
    Object.defineProperty(map, 'setPointerCapture', { configurable: true, value: vi.fn() });
    const pointerDown = new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 100, clientY: 100 });
    Object.defineProperty(pointerDown, 'pointerId', { value: 1 });
    fireEvent(map, pointerDown);
    expect(map).toHaveClass('cursor-grabbing');
    const pointerUp = new MouseEvent('pointerup', { bubbles: true, button: 0 });
    Object.defineProperty(pointerUp, 'pointerId', { value: 1 });
    fireEvent(map, pointerUp);
    expect(map).toHaveClass('cursor-grab');
    fireEvent.wheel(map, { deltaY: -100, clientX: 150, clientY: 190 });
    expect(screen.getByText('Zoom 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByText('Zoom 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fit all pins and routes' }));
    expect(screen.getByText('Zoom 0')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show details for North location' }));
    expect(screen.getByText('Zoom 15')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Go to my current location' }));
    expect(getCurrentPosition).toHaveBeenCalledOnce();
    expect(screen.getByText('Zoom 15')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Your current location/ })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Map centered on your current location.');
  });

  it('renders host routes and records a bounded live location trail', () => {
    stubMapSize();
    let reportPosition: PositionCallback | undefined;
    const clearWatch = vi.fn();
    const watchPosition = vi.fn((success: PositionCallback) => { reportPosition = success; return 42; });
    Object.defineProperty(navigator, 'geolocation', { configurable: true, value: { watchPosition, clearWatch } });
    const onTrackingChange = vi.fn();
    const onLocationUpdate = vi.fn();
    const tracks: MapTrack[] = [{
      id: 'delivery-route', label: 'Delivery route', group: 'Routes', color: '#197278', width: 5,
      points: [{ latitude: 13.08, longitude: 80.27 }, { latitude: 12.97, longitude: 80.22 }],
    }];

    const { container } = render(<UIControlProvider config={SHOWCASE_CONTROL_CONFIG} scope="root"><MapView locations={locations} tracks={tracks} maxRecordedTrackPoints={2} onTrackingChange={onTrackingChange} onLocationUpdate={onLocationUpdate} /></UIControlProvider>);
    const route = container.querySelector('[data-map-track-id="delivery-route"]');
    expect(route).toHaveAttribute('stroke', '#197278');
    expect(route?.getAttribute('d')).toContain('L');

    fireEvent.click(screen.getByRole('button', { name: 'Start live tracking' }));
    expect(watchPosition).toHaveBeenCalledOnce();
    expect(onTrackingChange).toHaveBeenLastCalledWith(true);
    act(() => {
      reportPosition?.({ coords: { latitude: 13.08, longitude: 80.27, accuracy: 12 } as GeolocationCoordinates, timestamp: Date.now(), toJSON: () => ({}) });
      reportPosition?.({ coords: { latitude: 13.081, longitude: 80.271, accuracy: 9 } as GeolocationCoordinates, timestamp: Date.now(), toJSON: () => ({}) });
      reportPosition?.({ coords: { latitude: 13.082, longitude: 80.272, accuracy: 7 } as GeolocationCoordinates, timestamp: Date.now(), toJSON: () => ({}) });
    });
    expect(onLocationUpdate).toHaveBeenCalledTimes(3);
    expect(container.querySelector('[data-map-track-id="live-location-track"]')).toBeInTheDocument();
    expect(screen.getAllByText('2 points')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Stop live tracking' }));
    expect(clearWatch).toHaveBeenCalledWith(42);
    expect(onTrackingChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole('button', { name: 'Start live tracking' })).toBeInTheDocument();
  });
});



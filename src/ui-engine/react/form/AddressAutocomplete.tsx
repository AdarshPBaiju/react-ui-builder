import { useEffect, useId, useRef, useState } from 'react';
import type React from 'react';
import { MapPin } from 'lucide-react';
import { EngineInput } from '../primitives/EngineInput';
import { EngineButton } from '../primitives/Button';
import { AnchoredPopover, isInsideFloatingPanel } from '../primitives/AnchoredPopover';

export interface AddressParts {
  houseNumber?: string;
  street?: string;
  neighborhood?: string;
  locality?: string;
  region?: string;
  postalCode?: string;
  country?: string;
  countryCode?: string;
}

export interface AddressSuggestion {
  id: string;
  label: string;
  description?: string;
  latitude: number;
  longitude: number;
  address?: AddressParts;
}

export interface AddressSearchProvider {
  search: (query: string, options?: { signal?: AbortSignal }) => Promise<AddressSuggestion[]>;
}

export interface PhotonAddressSearchOptions {
  endpoint?: string;
  language?: string;
  limit?: number;
  bias?: { latitude: number; longitude: number; scale?: number };
}

/** Real OSM-backed Photon autocomplete adapter. The public demo is for reasonable use; hosts can set an endpoint to their own Photon instance. */
export function createPhotonAddressSearchProvider(options: PhotonAddressSearchOptions = {}): AddressSearchProvider {
  return {
    async search(query, { signal } = {}) {
      const url = new URL('/api/', options.endpoint ?? 'https://photon.komoot.io');
      url.searchParams.set('q', query);
      url.searchParams.set('limit', String(Math.min(10, Math.max(1, options.limit ?? 6))));
      if (options.language) url.searchParams.set('lang', options.language);
      if (options.bias) {
        url.searchParams.set('lat', String(options.bias.latitude));
        url.searchParams.set('lon', String(options.bias.longitude));
        if (options.bias.scale != null) url.searchParams.set('location_bias_scale', String(options.bias.scale));
      }
      const response = await fetch(url, { signal, headers: { Accept: 'application/geo+json, application/json' } });
      if (!response.ok) throw new Error(`Address search returned ${response.status}.`);
      const data = await response.json() as { features?: Array<{ geometry?: { coordinates?: [number, number] }; properties?: { osm_id?: number | string; name?: string; housenumber?: string; street?: string; district?: string; locality?: string; city?: string; county?: string; state?: string; postcode?: string; country?: string; countrycode?: string } }> };
      return (data.features ?? []).flatMap((feature) => {
        const coordinates = feature.geometry?.coordinates;
        const parts = feature.properties;
        if (!coordinates || !parts || !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1])) return [];
        const street = [parts.housenumber, parts.street].filter(Boolean).join(' ');
        const label = parts.name ?? (street || parts.city || parts.locality || 'Unnamed location');
        const address: AddressParts = {
          houseNumber: parts.housenumber, street: parts.street, neighborhood: parts.district,
          locality: parts.locality ?? parts.city ?? parts.county, region: parts.state,
          postalCode: parts.postcode, country: parts.country, countryCode: parts.countrycode,
        };
        const description = [parts.district, parts.city ?? parts.locality, parts.state, parts.postcode, parts.country].filter(Boolean).join(', ');
        return [{ id: `photon-${parts.osm_id ?? coordinates.join('-')}`, label, description: description || undefined, longitude: coordinates[0], latitude: coordinates[1], address }];
      });
    },
  };
}

export interface AddressAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  provider?: AddressSearchProvider;
  onSelect?: (suggestion: AddressSuggestion) => void;
  label?: string;
  placeholder?: string;
  ariaLabel?: string;
  minQueryLength?: number;
  debounceMs?: number;
  maxResults?: number;
  className?: string;
  disabled?: boolean;
}

/** UI-engine address input with configurable geocoding and structured autofill output. */
export function AddressAutocomplete({
  value,
  onChange,
  provider,
  onSelect,
  label,
  placeholder = 'Search street, place, or postal code',
  ariaLabel = label ?? 'Search address',
  minQueryLength = 3,
  debounceMs = 350,
  maxResults = 6,
  className = '',
  disabled = false,
}: AddressAutocompleteProps) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const suppressNextSearchRef = useRef(false);
  const listId = useId();
  const [results, setResults] = useState<AddressSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (suppressNextSearchRef.current) {
      suppressNextSearchRef.current = false;
      setResults([]);
      setOpen(false);
      setLoading(false);
      return;
    }
    if (!provider || value.trim().length < minQueryLength || disabled) {
      setResults([]);
      setOpen(false);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const suggestions = await provider.search(value.trim(), { signal: controller.signal });
        if (!controller.signal.aborted) {
          setResults(suggestions.slice(0, Math.max(1, maxResults)));
          setActiveIndex(0);
          setOpen(suggestions.length > 0);
        }
      } catch (reason) {
        if (!controller.signal.aborted) {
          setResults([]);
          setOpen(false);
          setError(reason instanceof Error ? reason.message : 'Address search failed.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, Math.max(0, debounceMs));
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [value, provider, minQueryLength, debounceMs, maxResults, disabled]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: MouseEvent) => {
      if (!anchorRef.current?.contains(event.target as Node) && !isInsideFloatingPanel(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const choose = (suggestion: AddressSuggestion) => {
    suppressNextSearchRef.current = true;
    onChange(suggestion.label);
    onSelect?.(suggestion);
    setOpen(false);
    setResults([]);
  };
  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showPopover) {
      if (event.key === 'ArrowDown' && results.length) setOpen(true);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index + (event.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length);
    } else if (event.key === 'Enter' && results[activeIndex]) {
      event.preventDefault();
      choose(results[activeIndex]);
    } else if (event.key === 'Escape') setOpen(false);
  };

  const showPopover = open && results.length > 0 && Boolean(anchorRef.current);
  return <div className={`min-w-0 ${className}`}>
    {label && <label className="mb-1 block text-xs font-medium text-[var(--uie-text-secondary)]">{label}</label>}
    <div ref={anchorRef}>
      <EngineInput
        type="search"
        value={value}
        disabled={disabled}
        onChange={(event) => { suppressNextSearchRef.current = false; onChange(event.target.value); setError(''); }}
        leadingIcon={<MapPin className="h-4 w-4" />}
        placeholder={placeholder}
        aria-label={ariaLabel}
        role={provider ? 'combobox' : undefined}
        aria-autocomplete={provider ? 'list' : undefined}
        aria-expanded={provider ? showPopover : undefined}
        aria-controls={provider ? listId : undefined}
        aria-activedescendant={provider && showPopover ? `${listId}-option-${activeIndex}` : undefined}
        onKeyDown={handleKeyDown}
      />
    </div>
    {showPopover && <AnchoredPopover open anchorRef={anchorRef} id={listId} role="listbox" aria-label="Address suggestions" matchWidth="exact" maxHeight={300} className="uie-dropdown-panel space-y-1 p-2">
      {results.map((suggestion, index) => <EngineButton key={suggestion.id} id={`${listId}-option-${index}`} type="button" role="option" aria-selected={index === activeIndex} onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(suggestion)} className={`flex min-h-11 w-full flex-col items-start justify-center px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] ${index === activeIndex ? 'bg-[var(--uie-bg-hover)]' : ''}`}>
        <span className="text-sm font-medium text-[var(--uie-text-primary)]">{suggestion.label}</span>
        {suggestion.description && <span className="text-xs text-[var(--uie-text-secondary)]">{suggestion.description}</span>}
      </EngineButton>)}
    </AnchoredPopover>}
    {(loading || error) && <div className="mt-1 px-2 text-xs text-[var(--uie-text-muted)]" aria-live="polite">{loading ? 'Searching addresses…' : error}</div>}
  </div>;
}

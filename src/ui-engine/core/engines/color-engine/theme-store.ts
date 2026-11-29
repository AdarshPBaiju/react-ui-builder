import type { ThemeMode } from '../control-engine/types';
import type { ResolvedThemeMode } from './scale-generator';

export interface ThemeStoreSnapshot {
  requestedMode: ThemeMode;
  resolvedMode: ResolvedThemeMode;
  systemPrefersDark: boolean;
  systemPrefersHighContrast: boolean;
}

const STORAGE_KEY = 'uie-theme-mode';
const CHANNEL_NAME = 'uie-theme-sync';
const DOM_SYNC_EVENT = 'uie:theme-mode-sync';

export class ThemeStore {
  private snapshot: ThemeStoreSnapshot;
  private listeners = new Set<() => void>();
  private channel: BroadcastChannel | null = null;
  private mediaDark: MediaQueryList | null = null;
  private mediaContrast: MediaQueryList | null = null;
  private onMediaChange: (() => void) | null = null;
  private onDomSync: ((ev: Event) => void) | null = null;
  private syncCrossTab: boolean;
  private persistToStorage: boolean;

  constructor(initialMode: ThemeMode = 'system', syncCrossTab = true, persistToStorage = true) {
    this.syncCrossTab = syncCrossTab;
    this.persistToStorage = persistToStorage;
    const stored = (persistToStorage ? this.readInitialStoredMode() : null) ?? initialMode;
    const prefersDark =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)').matches
        : false;
    const prefersContrast =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-contrast: more)').matches
        : false;

    this.snapshot = {
      requestedMode: stored,
      resolvedMode: this.resolve(stored, prefersDark, prefersContrast),
      systemPrefersDark: prefersDark,
      systemPrefersHighContrast: prefersContrast,
    };
  }

  private readInitialStoredMode(): ThemeMode | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) return raw as ThemeMode;
    } catch {
      // Ignore storage failures in restricted contexts
    }
    return null;
  }

  private resolve(mode: ThemeMode, sysDark: boolean, sysContrast: boolean): ResolvedThemeMode {
    if (mode !== 'system') return mode;
    if (sysContrast) return sysDark ? 'high-contrast-dark' : 'high-contrast-light';
    return sysDark ? 'dark' : 'light';
  }

  private attachListeners() {
    if (typeof window === 'undefined') return;
    if (typeof window.matchMedia === 'function' && !this.onMediaChange) {
      this.mediaDark = window.matchMedia('(prefers-color-scheme: dark)');
      this.mediaContrast = window.matchMedia('(prefers-contrast: more)');

      this.onMediaChange = () => {
        const sysDark = this.mediaDark?.matches ?? false;
        const sysContrast = this.mediaContrast?.matches ?? false;
        this.snapshot = {
          ...this.snapshot,
          systemPrefersDark: sysDark,
          systemPrefersHighContrast: sysContrast,
          resolvedMode: this.resolve(this.snapshot.requestedMode, sysDark, sysContrast),
        };
        this.emit();
      };

      this.mediaDark.addEventListener?.('change', this.onMediaChange);
      this.mediaContrast.addEventListener?.('change', this.onMediaChange);
    }

    if (this.syncCrossTab && this.persistToStorage && typeof BroadcastChannel !== 'undefined' && !this.channel) {
      try {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (ev) => {
          if (ev.data?.mode) {
            this.setMode(ev.data.mode as ThemeMode, false);
          }
        };
      } catch {
        this.channel = null;
      }
    }

    if (this.persistToStorage && !this.onDomSync) {
      this.onDomSync = (ev: Event) => {
        const nextMode = (ev as CustomEvent<{ mode?: ThemeMode; source?: ThemeStore }>).detail;
        if (nextMode?.mode && nextMode.source !== this) {
          this.setMode(nextMode.mode, false);
        }
      };
      window.addEventListener(DOM_SYNC_EVENT, this.onDomSync);
    }
  }

  private detachListeners() {
    if (this.onMediaChange) {
      this.mediaDark?.removeEventListener?.('change', this.onMediaChange);
      this.mediaContrast?.removeEventListener?.('change', this.onMediaChange);
      this.onMediaChange = null;
    }
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }
    if (this.onDomSync && typeof window !== 'undefined') {
      window.removeEventListener(DOM_SYNC_EVENT, this.onDomSync);
      this.onDomSync = null;
    }
  }

  getSnapshot = (): ThemeStoreSnapshot => this.snapshot;

  /**
   * Listener lifecycle is tied strictly to active subscribers instead of an effect
   * destructor so React StrictMode double-invocations never wipe subscribers or
   * detach media/broadcast listeners.
   */
  subscribe = (listener: () => void): (() => void) => {
    if (this.listeners.size === 0) {
      this.attachListeners();
    }
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        this.detachListeners();
      }
    };
  };

  setMode(mode: ThemeMode, broadcast = true) {
    if (mode === this.snapshot.requestedMode) return;
    this.snapshot = {
      ...this.snapshot,
      requestedMode: mode,
      resolvedMode: this.resolve(mode, this.snapshot.systemPrefersDark, this.snapshot.systemPrefersHighContrast),
    };

    if (typeof window !== 'undefined' && this.persistToStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, mode);
        document.cookie = `uie-theme=${encodeURIComponent(mode)}; path=/; max-age=31536000; SameSite=Lax`;
      } catch {
        // Ignore cookie/storage restrictions
      }
      if (broadcast) {
        if (this.channel) this.channel.postMessage({ mode });
        window.dispatchEvent(new CustomEvent(DOM_SYNC_EVENT, { detail: { mode, source: this } }));
      }
    }
    this.emit();
  }

  private emit() {
    for (const listener of this.listeners) {
      listener();
    }
  }

  destroy() {
    this.detachListeners();
    this.listeners.clear();
  }
}

export function applyThemeWithTransition(
  runDomUpdate: () => void,
  transition: 'instant-clean' | 'view-transition' = 'instant-clean',
  targetEl?: HTMLElement | null
) {
  if (typeof document === 'undefined') {
    runDomUpdate();
    return;
  }

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const docAny = document as Document & { startViewTransition?: (cb: () => void) => void };
  if (transition === 'view-transition' && !reduced && typeof docAny.startViewTransition === 'function') {
    docAny.startViewTransition(runDomUpdate);
    return;
  }

  const root = targetEl ?? document.documentElement;
  if (!reduced) {
    root.setAttribute('data-uie-theme-smooth', 'true');
  }
  runDomUpdate();
  if (!reduced) {
    setTimeout(() => {
      root.removeAttribute('data-uie-theme-smooth');
    }, 240);
  }
}

import type { HostAdapters } from './types';

export function createDefaultAdapters(): HostAdapters {
  const memoryFallback = new Map<string, string>();

  return {
    router: {
      getPathname: () => (typeof window !== 'undefined' ? window.location.pathname : '/'),
      navigate: (to) => {
        if (typeof window !== 'undefined' && window.history?.pushState) {
          window.history.pushState({}, '', to);
        }
      },
    },
    i18n: {
      locale: 'en-US',
      translate: (_key, params, fallback) => {
        const text = fallback ?? _key;
        if (!params) return text;
        return text.replace(/\{\{(\w+)\}\}/g, (_, k: string) =>
          params[k] !== undefined ? String(params[k]) : ''
        );
      },
    },
    storage: {
      getItem: (key) => {
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            return window.localStorage.getItem(key);
          }
        } catch {
          // ignore
        }
        return memoryFallback.get(key) ?? null;
      },
      setItem: (key, val) => {
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.setItem(key, val);
            return;
          }
        } catch {
          // ignore
        }
        memoryFallback.set(key, val);
      },
      removeItem: (key) => {
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            window.localStorage.removeItem(key);
          }
        } catch {
          // ignore
        }
        memoryFallback.delete(key);
      },
    },
    permissions: {
      roles: ['admin'],
      scopes: ['*'],
      userEmail: 'architect@enterprise.dev',
    },
    telemetry: {
      emit: () => {},
    },
  };
}

import type { PermissionContext } from '../core/schemas/expression.types';
import type { ApiEngine } from '../core/engines/api-engine/api-engine';
import type { TablePreferencesState } from '../core/schemas/table.schema';

export interface RouterAdapter {
  getPathname: () => string;
  navigate: (to: string) => void;
}

export interface I18nAdapter {
  locale: string;
  translate: (key: string, params?: Record<string, string | number>, fallback?: string) => string;
}

export interface StorageAdapter {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface TelemetryAdapter {
  emit: (eventName: string, payload: Record<string, unknown>) => void;
}

export interface TablePreferencesAdapter {
  load: (
    tableId: string
  ) => Promise<Partial<TablePreferencesState> | null> | Partial<TablePreferencesState> | null;
  save: (tableId: string, prefs: TablePreferencesState) => Promise<void> | void;
}

export interface HostAdapters {
  router: RouterAdapter;
  i18n: I18nAdapter;
  storage: StorageAdapter;
  permissions: PermissionContext;
  telemetry: TelemetryAdapter;
  apiEngine?: ApiEngine;
  tablePreferences?: TablePreferencesAdapter;
}

import type { AxiosRequestConfig, AxiosResponse } from 'axios';
import type { ApiControlConfig } from '../control-engine/types';

export type ApiClientName = 'default' | 'auth' | 'erp' | 'storage' | 'public';

export interface ApiError {
  kind:
    | 'network'
    | 'timeout'
    | 'aborted'
    | 'auth'
    | 'forbidden'
    | 'validation'
    | 'conflict'
    | 'rate-limit'
    | 'server'
    | 'unknown';
  status?: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
  nonFieldErrors?: string[];
  conflict?: { serverVersion: string; serverRecord: Record<string, unknown> };
  retryAfterMs?: number;
  traceId?: string;
  raw?: unknown;
}

export interface ApiRequestOptions<TData = unknown> {
  client?: ApiClientName;
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  params?: Record<string, unknown>;
  data?: TData;
  headers?: Record<string, string>;
  cancelKey?: string;
  dedupe?: boolean;
  idempotent?: boolean;
  tags?: string[];
  invalidates?: string[];
  staleTimeMs?: number;
  skipAuth?: boolean;
  signal?: AbortSignal;
  responseType?: AxiosRequestConfig['responseType'];
  onUploadProgress?: (loaded: number, total: number) => void;
  onDownloadProgress?: (loaded: number, total: number) => void;
}

export interface ApiContextProvider {
  getAccessToken?: () => string | null | Promise<string | null>;
  refreshToken?: () => Promise<string | null>;
  onSessionExpired?: () => Promise<boolean>;
  getTenantId?: () => string | null;
  getTimeZone?: () => string | null;
  getLocale?: () => string | null;
}

export interface BackendProtocolCodec {
  name: string;
  encodeQuery?: (query: Record<string, unknown>) => Record<string, unknown>;
  decodeListResponse?: <T>(raw: unknown) => { items: T[]; total?: number; nextCursor?: string | null; hasMore?: boolean };
  decodeError: (status: number | undefined, data: unknown) => Partial<ApiError>;
}

export interface ApiWaterfallEntry {
  id: string;
  method: string;
  url: string;
  status?: number;
  durationMs: number;
  cacheState: 'HIT' | 'STALE' | 'MISS' | 'BYPASS';
  retries: number;
  fieldsProjected?: string[];
  timestamp: number;
}

export type { ApiControlConfig, AxiosResponse };

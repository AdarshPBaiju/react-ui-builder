import type { AxiosRequestConfig } from 'axios';
import type { ApiControlConfig } from '../control-engine/types';
import { AxiosClientRegistry } from './axios-client';
import { AuthRefreshQueue } from './auth-queue';
import { CancelDedupeController } from './cancel-dedupe';
import { RetryBreaker, createIdempotencyKey } from './retry-breaker';
import { SwrCache } from './swr-cache';
import { normalizeAxiosError } from './error-normalizer';
import type {
  ApiContextProvider,
  ApiRequestOptions,
  ApiWaterfallEntry,
  BackendProtocolCodec,
} from './types';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ApiEngine {
  readonly clients: AxiosClientRegistry;
  readonly authQueue: AuthRefreshQueue;
  readonly cancelDedupe: CancelDedupeController;
  readonly retryBreaker: RetryBreaker;
  readonly cache: SwrCache;

  private waterfall: ApiWaterfallEntry[] = [];
  private listeners = new Set<() => void>();

  constructor(
    private config: ApiControlConfig,
    context: ApiContextProvider = {},
    private codec?: BackendProtocolCodec
  ) {
    this.clients = new AxiosClientRegistry(config, context);
    this.authQueue = new AuthRefreshQueue(context);
    this.cancelDedupe = new CancelDedupeController();
    this.retryBreaker = new RetryBreaker(config);
    this.cache = new SwrCache(config.cache.maxEntries);
  }

  getWaterfall = (): ApiWaterfallEntry[] => this.waterfall;

  subscribeWaterfall = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private pushWaterfall(entry: ApiWaterfallEntry) {
    this.waterfall = [entry, ...this.waterfall].slice(0, 60);
    for (const l of this.listeners) l();
  }

  async request<TResponse = unknown, TData = unknown>(options: ApiRequestOptions<TData>): Promise<TResponse> {
    const method = (options.method ?? 'GET').toUpperCase() as NonNullable<ApiRequestOptions['method']>;
    const client = this.clients.getClient(options.client ?? 'default');
    // A response belongs to a client and representation, not only a URL. Include
    // request identity so auth/tenant headers and binary response types cannot
    // leak through either the cache or concurrent GET deduplication.
    const stable = (value: unknown): string => {
      if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
      if (value && typeof value === 'object') {
        return `{${Object.keys(value as Record<string, unknown>).sort().map((key) => `${JSON.stringify(key)}:${stable((value as Record<string, unknown>)[key])}`).join(',')}}`;
      }
      return JSON.stringify(value) ?? 'undefined';
    };
    const identity = {
      client: options.client ?? 'default',
      method,
      url: options.url,
      params: options.params ?? {},
      headers: options.headers ?? {},
      responseType: options.responseType ?? 'json',
      skipAuth: Boolean(options.skipAuth),
      tags: [...(options.tags ?? [])].sort(),
    };
    const cacheKey = stable(identity);
    const fieldsProjected = Array.isArray(options.params?.fields)
      ? (options.params.fields as string[])
      : undefined;

    if (this.retryBreaker.isCircuitOpen(options.url)) {
      throw {
        kind: 'server',
        code: 'CIRCUIT_OPEN',
        message: 'Service temporarily unavailable (circuit open). Please retry shortly.',
      };
    }

    if (method === 'GET' && this.config.cache.enabled && options.staleTimeMs !== 0) {
      const cached = this.cache.get<TResponse>(cacheKey);
      if (cached.hit && !cached.stale) {
        this.pushWaterfall({
          id: `${Date.now()}`,
          method,
          url: options.url,
          status: 200,
          durationMs: 0,
          cacheState: 'HIT',
          retries: 0,
          fieldsProjected,
          timestamp: Date.now(),
        });
        return cached.entry!.data;
      }
    }

    const execute = async (): Promise<TResponse> => {
      const requestTags = options.tags ?? [];
      const tagVersions = this.cache.getTagVersions(requestTags);
      const signal = this.cancelDedupe.acquireSignal(options.cancelKey, options.signal);
      const idempotencyKey =
        options.idempotent || (method !== 'GET' && method !== 'DELETE')
          ? createIdempotencyKey()
          : undefined;

      let attempt = 0;
      let authRetried = false;
      const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

      while (true) {
        try {
          const cachedMeta =
            method === 'GET' && this.config.cache.useETag ? this.cache.get<TResponse>(cacheKey) : undefined;
          const headers: Record<string, string> = { ...(options.headers ?? {}) };
          if (idempotencyKey) headers[this.config.idempotencyHeader] = idempotencyKey;
          if (cachedMeta?.entry?.etag) headers['If-None-Match'] = cachedMeta.entry.etag;

          const reqConfig: AxiosRequestConfig = {
            method,
            url: options.url,
            params: this.codec?.encodeQuery && options.params ? this.codec.encodeQuery(options.params) : options.params,
            data: options.data,
            headers,
            signal,
            responseType: options.responseType,
            validateStatus: (s) => (s >= 200 && s < 300) || s === 304,
            onUploadProgress: options.onUploadProgress
              ? (ev) => options.onUploadProgress!(ev.loaded, ev.total ?? ev.loaded)
              : undefined,
            onDownloadProgress: options.onDownloadProgress
              ? (ev) => options.onDownloadProgress!(ev.loaded, ev.total ?? ev.loaded)
              : undefined,
          };

          const res = await client.request<TResponse>(reqConfig);
          this.retryBreaker.recordSuccess(options.url);
          this.cancelDedupe.releaseCancelKey(options.cancelKey, signal);

          let finalData = res.data;
          let cacheState: ApiWaterfallEntry['cacheState'] = 'MISS';

          if (res.status === 304 && cachedMeta?.entry) {
            finalData = cachedMeta.entry.data;
            this.cache.touch(cacheKey);
            cacheState = 'STALE';
          } else if (method === 'GET' && this.config.cache.enabled && this.cache.areTagVersionsCurrent(tagVersions)) {
            const etag = res.headers?.etag as string | undefined;
            this.cache.set(
              cacheKey,
              finalData,
              options.staleTimeMs ?? this.config.cache.defaultStaleTimeMs,
              requestTags,
              etag
            );
          }

          if (method !== 'GET' && options.invalidates?.length) {
            this.cache.invalidateTags(options.invalidates);
          }

          const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
          this.pushWaterfall({
            id: `${Date.now()}_${attempt}`,
            method,
            url: options.url,
            status: res.status,
            durationMs: Number((t1 - t0).toFixed(1)),
            cacheState: method === 'GET' ? cacheState : 'BYPASS',
            retries: attempt,
            fieldsProjected,
            timestamp: Date.now(),
          });

          return finalData;
        } catch (rawErr) {
          const normalized = normalizeAxiosError(rawErr, this.codec);
          if (normalized.kind === 'aborted') {
            throw normalized;
          }

          if (normalized.kind === 'auth' && !options.skipAuth && !authRetried) {
            authRetried = true;
            const { recovered } = await this.authQueue.handleUnauthorized();
            if (recovered) {
              continue;
            }
          }

          this.retryBreaker.recordFailure(options.url, normalized.status);

          if (this.retryBreaker.canRetry(method, normalized.status, attempt, Boolean(idempotencyKey))) {
            const delay = this.retryBreaker.computeDelayMs(attempt, normalized.retryAfterMs);
            attempt++;
            await sleep(delay);
            continue;
          }

          this.cancelDedupe.releaseCancelKey(options.cancelKey, signal);
          throw normalized;
        }
      }
    };

    if (method === 'GET' && options.dedupe !== false && !options.signal && !options.cancelKey) {
      return this.cancelDedupe.dedupeGet(cacheKey, execute);
    }
    return execute();
  }
}

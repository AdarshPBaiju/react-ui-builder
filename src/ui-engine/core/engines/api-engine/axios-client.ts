import axios, { type AxiosInstance } from 'axios';
import type { ApiClientName, ApiContextProvider, ApiControlConfig } from './types';

function readCookie(name?: string): string | null {
  if (!name || typeof document === 'undefined') return null;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = document.cookie.match(new RegExp(`(?:^|; )${escaped}=([^;]+)`));
  return match ? decodeURIComponent(match[1]) : null;
}

function createCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export class AxiosClientRegistry {
  private clients = new Map<ApiClientName, AxiosInstance>();

  constructor(
    private config: ApiControlConfig,
    private context: ApiContextProvider = {}
  ) {
    this.buildDefaults();
  }

  private buildDefaults() {
    const baseCfg = {
      baseURL: this.config.baseURL,
      timeout: this.config.timeoutMs,
      withCredentials: this.config.withCredentials,
    };

    const standardNames: ApiClientName[] = ['default', 'auth', 'erp', 'public'];
    for (const name of standardNames) {
      const instance = axios.create(baseCfg);
      if (name !== 'public') {
        this.attachContextInterceptor(instance);
      }
      this.clients.set(name, instance);
    }

    // Headerless presigned S3 / MinIO / GCS upload instance — zero auth/tenant header leak
    const storageInstance = axios.create({
      timeout: Math.max(60000, this.config.timeoutMs),
      withCredentials: false,
    });
    this.clients.set('storage', storageInstance);
  }

  private attachContextInterceptor(instance: AxiosInstance) {
    instance.interceptors.request.use(async (reqConfig) => {
      const headers = reqConfig.headers ?? {};
      if (!headers['X-Request-ID']) {
        headers['X-Request-ID'] = createCorrelationId();
      }
      const token = await this.context.getAccessToken?.();
      if (token && !headers.Authorization) {
        headers.Authorization = `Bearer ${token}`;
      }
      const tenant = this.context.getTenantId?.();
      if (tenant) headers['X-Tenant-ID'] = tenant;

      const tz = this.context.getTimeZone?.();
      if (tz) headers['X-Timezone'] = tz;

      const locale = this.context.getLocale?.();
      if (locale) headers['Accept-Language'] = locale;

      if (this.config.csrfCookieName && this.config.csrfHeaderName) {
        const csrf = readCookie(this.config.csrfCookieName);
        if (csrf) headers[this.config.csrfHeaderName] = csrf;
      }

      reqConfig.headers = headers;
      return reqConfig;
    });
  }

  getClient(name: ApiClientName = 'default'): AxiosInstance {
    return this.clients.get(name) ?? this.clients.get('default')!;
  }

  registerClient(name: ApiClientName, instance: AxiosInstance) {
    this.clients.set(name, instance);
  }
}

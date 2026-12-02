import type { SelectOption, SelectPageLoader, SelectPageResult } from '../../schemas/form.schema';

export interface RemotePageState {
  items: SelectOption[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  nextCursor: string | null;
  page: number;
  total?: number;
}

/**
 * Infinite-scroll cursor/offset pager with AbortController race safety and LRU dependency cache.
 */
export class RemoteOptionPager {
  private abortController: AbortController | null = null;
  private seq = 0;
  private cache = new Map<string, SelectPageResult>();

  private stable(value: unknown): string {
    if (Array.isArray(value)) return `[${value.map((item) => this.stable(item)).join(',')}]`;
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${this.stable(record[key])}`).join(',')}}`;
    }
    return JSON.stringify(value) ?? 'undefined';
  }

  async fetchFirstPage(
    loader: SelectPageLoader,
    params: { query: string; pageSize: number; deps: Record<string, unknown> }
  ): Promise<SelectPageResult | null> {
    this.abort();
    const cacheKey = this.stable({ query: params.query, deps: params.deps, pageSize: params.pageSize });
    const cached = this.cache.get(cacheKey);
    if (cached) return cached;
    const ctrl = new AbortController();
    this.abortController = ctrl;
    const mySeq = ++this.seq;

    try {
      const res = await loader({
        query: params.query,
        cursor: null,
        page: 1,
        pageSize: params.pageSize,
        deps: params.deps,
        signal: ctrl.signal,
      });

      if (ctrl.signal.aborted || this.seq !== mySeq) return null;

      if (this.cache.size > 100) {
        const oldest = this.cache.keys().next().value;
        if (oldest) this.cache.delete(oldest);
      }
      this.cache.set(cacheKey, res);
      return res;
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError' || ctrl.signal.aborted) {
        return null;
      }
      throw err;
    }
  }

  async fetchNextPage(
    loader: SelectPageLoader,
    params: { query: string; cursor: string | null; page: number; pageSize: number; deps: Record<string, unknown> }
  ): Promise<SelectPageResult | null> {
    this.abort();
    const ctrl = new AbortController();
    this.abortController = ctrl;
    const mySeq = ++this.seq;

    try {
      const res = await loader({
        ...params,
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted || this.seq !== mySeq) return null;
      return res;
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError' || ctrl.signal.aborted) {
        return null;
      }
      throw err;
    }
  }

  clearCache() {
    this.cache.clear();
    this.abort();
    this.seq++;
  }

  destroy() {
    this.abort();
    this.seq++;
    this.cache.clear();
  }

  abort() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }
}

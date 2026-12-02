import type { SelectOption, SelectPageLoader, SelectPageResult } from '../../schemas/form.schema';

export interface AsyncOptionsState {
  loading: boolean;
  items: SelectOption[];
  error: string | null;
  hasMore: boolean;
  nextCursor?: string | null;
}

/**
 * Guards cascading async loaders with AbortController + monotonic sequence tokens
 * + LRU dependency cache so out-of-order responses never overwrite newer selections.
 */
export class AsyncOptionsController {
  private controllers = new Map<string, AbortController>();
  private seqMap = new Map<string, number>();
  private cache = new Map<string, SelectPageResult>();

  private stable(value: unknown): string {
    if (Array.isArray(value)) return `[${value.map((item) => this.stable(item)).join(',')}]`;
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${this.stable(record[key])}`).join(',')}}`;
    }
    return JSON.stringify(value) ?? 'undefined';
  }

  async load(
    fieldKey: string,
    loader: SelectPageLoader,
    params: {
      query: string;
      cursor?: string | null;
      page: number;
      pageSize: number;
      deps: Record<string, unknown>;
      parentId?: string | null;
    }
  ): Promise<SelectPageResult | null> {
    const previous = this.controllers.get(fieldKey);
    previous?.abort();
    this.controllers.delete(fieldKey);
    const seq = (this.seqMap.get(fieldKey) ?? 0) + 1;
    this.seqMap.set(fieldKey, seq);
    const cacheKey = `${fieldKey}:${this.stable(params)}`;
    const cached = this.cache.get(cacheKey);
    if (cached && !params.cursor) {
      this.cache.delete(cacheKey);
      this.cache.set(cacheKey, cached);
      return cached;
    }

    const controller = new AbortController();
    this.controllers.set(fieldKey, controller);

    try {
      const result = await loader({
        ...params,
        signal: controller.signal,
      });

      if (controller.signal.aborted || this.seqMap.get(fieldKey) !== seq) {
        return null;
      }

      if (!params.cursor) {
        if (this.cache.size > 150) {
          const oldest = this.cache.keys().next().value;
          if (oldest) this.cache.delete(oldest);
        }
        this.cache.set(cacheKey, result);
      }
      return result;
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError' || controller.signal.aborted) {
        return null;
      }
      throw err;
    }
  }

  invalidate(fieldKey?: string) {
    if (!fieldKey) {
      this.abortAll();
      for (const key of this.seqMap.keys()) this.seqMap.set(key, this.seqMap.get(key)! + 1);
      this.cache.clear();
      return;
    }
    this.controllers.get(fieldKey)?.abort();
    this.controllers.delete(fieldKey);
    this.seqMap.set(fieldKey, (this.seqMap.get(fieldKey) ?? 0) + 1);
    for (const k of this.cache.keys()) {
      if (k.startsWith(`${fieldKey}:`)) {
        this.cache.delete(k);
      }
    }
  }

  abortAll() {
    for (const c of this.controllers.values()) c.abort();
    this.controllers.clear();
  }
}

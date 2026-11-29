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
    const cacheKey = `${fieldKey}:${JSON.stringify(params)}`;
    const cached = this.cache.get(cacheKey);
    if (cached && !params.cursor) {
      return cached;
    }

    const prevController = this.controllers.get(fieldKey);
    if (prevController) prevController.abort();

    const controller = new AbortController();
    this.controllers.set(fieldKey, controller);
    const seq = (this.seqMap.get(fieldKey) ?? 0) + 1;
    this.seqMap.set(fieldKey, seq);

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
      this.cache.clear();
      return;
    }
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

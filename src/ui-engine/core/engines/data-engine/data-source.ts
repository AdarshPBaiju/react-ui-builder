import type { ApiEngine } from '../api-engine/api-engine';

export interface DataSourceQuery {
  page: number;
  pageSize: number;
  search?: string;
  sort?: Array<{ id: string; desc: boolean }>;
  filters?: Record<string, unknown>;
  fields?: string[];
  cursor?: string | null;
}

export interface DataSourceResult<T> {
  items: T[];
  total: number;
  nextCursor?: string | null;
  hasMore: boolean;
}

export class UnifiedDataSource<T extends Record<string, unknown>> {
  constructor(
    private mode: 'fe' | 'be' | 'hybrid',
    private options: {
      localData?: T[];
      endpoint?: string;
      apiEngine?: ApiEngine;
      cancelKey?: string;
      tags?: string[];
    }
  ) {}

  async fetch(query: DataSourceQuery): Promise<DataSourceResult<T>> {
    if (this.mode === 'fe' || !this.options.endpoint || !this.options.apiEngine) {
      const base = this.options.localData ?? [];
      const searchLower = (query.search ?? '').trim().toLowerCase();
      let filtered = searchLower
        ? base.filter((row) => JSON.stringify(row).toLowerCase().includes(searchLower))
        : [...base];

      if (query.sort && query.sort.length > 0) {
        const { id, desc } = query.sort[0];
        filtered.sort((a, b) => {
          const av = String(a[id] ?? '');
          const bv = String(b[id] ?? '');
          return desc ? bv.localeCompare(av) : av.localeCompare(bv);
        });
      }

      const start = (query.page - 1) * query.pageSize;
      const items = filtered.slice(start, start + query.pageSize);
      return {
        items,
        total: filtered.length,
        hasMore: start + items.length < filtered.length,
      };
    }

    const res = await this.options.apiEngine.request<{
      items?: T[];
      results?: T[];
      total?: number;
      count?: number;
      nextCursor?: string | null;
      hasMore?: boolean;
    }>({
      method: 'GET',
      url: this.options.endpoint,
      params: {
        page: query.page,
        pageSize: query.pageSize,
        search: query.search || undefined,
        sort: query.sort,
        fields: query.fields,
        cursor: query.cursor ?? undefined,
      },
      cancelKey: this.options.cancelKey,
      tags: this.options.tags,
    });

    const items = res.items ?? res.results ?? [];
    const total = res.total ?? res.count ?? items.length;
    return {
      items,
      total,
      nextCursor: res.nextCursor ?? null,
      hasMore: res.hasMore ?? Boolean(res.nextCursor),
    };
  }
}

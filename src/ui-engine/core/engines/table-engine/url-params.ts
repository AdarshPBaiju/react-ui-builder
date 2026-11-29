import type { FilterGroup, SortSpec, TableSchema } from '../../schemas/table.schema';
import type { HeaderFilterSpec } from './table-store';

export interface ParsedTableUrlState {
  hasAnyParam: boolean;
  search?: string;
  searchFieldId?: string | null;
  quickFilters?: Record<string, unknown>;
  headerFilters?: Record<string, HeaderFilterSpec>;
  filters?: FilterGroup;
  sort?: SortSpec[];
  page?: number;
  pageSize?: number;
}

const VALID_HEADER_OPS = new Set([
  'eq',
  'neq',
  'contains',
  'notContains',
  'startsWith',
  'endsWith',
  'gt',
  'gte',
  'lt',
  'lte',
  'in',
  'notIn',
  'between',
  'before',
  'after',
  'isEmpty',
  'isNotEmpty',
]);

export function readUrlQueryParam(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search).get(key);
  } catch {
    return null;
  }
}

/**
 * Updates URL search parameters in place without touching unrelated query keys.
 * Short-circuits when the resulting query string matches the current URL to avoid
 * redundant History API mutations.
 */
export function updateUrlQueryParams(
  updates: Record<string, string | string[] | null | undefined>,
  options?: { historyMode?: 'replace' | 'push'; hash?: string }
): void {
  if (typeof window === 'undefined' || !window.history) return;
  try {
    const params = new URLSearchParams(window.location.search);
    for (const [key, val] of Object.entries(updates)) {
      params.delete(key);
      if (Array.isArray(val)) {
        for (const item of val) {
          const clean = String(item ?? '');
          if (clean) params.append(key, clean);
        }
      } else if (val !== undefined && val !== null && val !== '') {
        params.set(key, val);
      }
    }

    const nextQuery = params.toString();
    const curQuery = window.location.search.replace(/^\?/, '');
    const nextHash = options?.hash !== undefined ? options.hash : window.location.hash;
    if (nextQuery === curQuery && nextHash === window.location.hash) return;

    const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${nextHash}`;
    if (options?.historyMode === 'push') {
      window.history.pushState(window.history.state, '', nextUrl);
    } else {
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  } catch {
    // Ignore restricted sandboxed History API calls
  }
}

let pendingUrlUpdates: Record<string, string | string[] | null | undefined> = {};
let pendingHistoryMode: 'replace' | 'push' = 'replace';
let urlFlushScheduled = false;

/**
 * Queues URL query param mutations and flushes all synchronous updates from the same
 * event tick as one atomic `history.replaceState`/`pushState` call so rapid multi-param
 * updates (`mod` + `route` + `detail`) never clobber one another.
 */
export function scheduleBatchedUrlQueryUpdates(
  updates: Record<string, string | string[] | null | undefined>,
  options?: { historyMode?: 'replace' | 'push' }
): void {
  Object.assign(pendingUrlUpdates, updates);
  if (options?.historyMode === 'push') pendingHistoryMode = 'push';
  if (urlFlushScheduled) return;
  urlFlushScheduled = true;
  const flush = () => {
    urlFlushScheduled = false;
    const batch = pendingUrlUpdates;
    const mode = pendingHistoryMode;
    pendingUrlUpdates = {};
    pendingHistoryMode = 'replace';
    updateUrlQueryParams(batch, { historyMode: mode });
  };
  if (typeof queueMicrotask === 'function') queueMicrotask(flush);
  else flush();
}

function readListParam(params: URLSearchParams, key: string): string[] {
  const all = params.getAll(key).filter(Boolean);
  if (all.length > 1) return all;
  if (all.length === 1) {
    const single = all[0];
    if (single.includes('|')) {
      return single.split('|').map((s) => s.trim()).filter(Boolean);
    }
    if (single.includes(',')) {
      return single.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [single];
  }
  return [];
}

/**
 * Parses URL search params into strongly typed table filter/sort/page state scoped to this TableSchema.
 */
export function parseTableUrlParams<TRow extends Record<string, unknown>>(
  searchStr: string,
  schema: TableSchema<TRow>
): ParsedTableUrlState {
  const params = new URLSearchParams(searchStr.startsWith('?') ? searchStr : `?${searchStr}`);
  const p = schema.urlParamPrefix ? `${schema.urlParamPrefix}_` : '';
  const result: ParsedTableUrlState = { hasAnyParam: false };

  const qVal = params.get(`${p}q`);
  if (qVal !== null) {
    result.search = qVal;
    result.hasAnyParam = true;
  }

  const sfVal = params.get(`${p}sf`);
  if (sfVal !== null) {
    result.searchFieldId = sfVal || null;
    result.hasAnyParam = true;
  }

  const quickFilters: Record<string, unknown> = {};
  let hasQuick = false;
  for (const def of schema.predefinedFilters ?? []) {
    const key = `${p}qf_${def.id}`;
    if (!params.has(key)) continue;
    result.hasAnyParam = true;
    hasQuick = true;

    if (def.type === 'chips' || def.type === 'multi-select') {
      const arr = readListParam(params, key);
      if (arr.length > 0) quickFilters[def.id] = arr;
    } else if (def.type === 'number-range') {
      const raw = params.get(key) ?? '';
      const [min = '', max = ''] = raw.split('..');
      if (min || max) quickFilters[def.id] = { min, max };
    } else if (def.type === 'date-range') {
      const raw = params.get(key) ?? '';
      const [start = '', end = ''] = raw.split('..');
      if (start || end) quickFilters[def.id] = { start, end };
    } else if (def.type === 'boolean') {
      const raw = params.get(key);
      if (raw === '1' || raw === 'true') quickFilters[def.id] = true;
      else if (raw === '0' || raw === 'false') quickFilters[def.id] = false;
    } else if (def.type === 'preset') {
      const raw = params.get(key);
      if (raw === '1' || raw === 'true') quickFilters[def.id] = true;
    } else {
      const raw = params.get(key);
      if (raw) quickFilters[def.id] = raw;
    }
  }
  if (hasQuick) result.quickFilters = quickFilters;

  const headerFilters: Record<string, HeaderFilterSpec> = {};
  let hasHeader = false;
  for (const col of schema.columns) {
    const key = `${p}hf_${col.id}`;
    if (!params.has(key)) continue;
    result.hasAnyParam = true;
    hasHeader = true;

    const all = params.getAll(key);
    const raw = all[0] ?? '';
    const colonIdx = raw.indexOf(':');
    if (colonIdx === -1) continue;
    const op = raw.slice(0, colonIdx);
    if (!VALID_HEADER_OPS.has(op)) continue;
    const rest = raw.slice(colonIdx + 1);

    if (op === 'isEmpty' || op === 'isNotEmpty') {
      headerFilters[col.id] = { op: op as HeaderFilterSpec['op'], value: '' };
    } else if (op === 'in' || op === 'notIn') {
      const firstList = rest ? (rest.includes('|') ? rest.split('|') : [rest]) : [];
      const combined = [...firstList, ...all.slice(1)].map((v) => v.trim()).filter(Boolean);
      if (combined.length > 0) {
        headerFilters[col.id] = { op: op as HeaderFilterSpec['op'], value: combined };
      }
    } else if (op === 'between') {
      const [v1 = '', v2 = ''] = rest.split('..');
      if (v1 || v2) headerFilters[col.id] = { op: 'between', value: v1, valueTo: v2 };
    } else if (rest) {
      headerFilters[col.id] = { op: op as HeaderFilterSpec['op'], value: rest };
    }
  }
  if (hasHeader) result.headerFilters = headerFilters;

  const fbRaw = params.get(`${p}fb`);
  if (fbRaw) {
    try {
      const parsedFb = JSON.parse(fbRaw) as FilterGroup;
      if (
        parsedFb &&
        (parsedFb.combinator === 'and' || parsedFb.combinator === 'or') &&
        Array.isArray(parsedFb.conditions)
      ) {
        result.filters = parsedFb;
        result.hasAnyParam = true;
      }
    } catch {
      // Ignore malformed filter builder URL JSON
    }
  }

  const sortRaw = params.get(`${p}sort`);
  if (sortRaw) {
    const [colId, dir] = sortRaw.split(':');
    if (colId) {
      result.sort = [{ id: colId, desc: dir === 'desc' }];
      result.hasAnyParam = true;
    }
  }

  const pageRaw = params.get(`${p}page`);
  if (pageRaw) {
    const num = Number(pageRaw);
    if (Number.isInteger(num) && num >= 1) {
      result.page = num;
      result.hasAnyParam = true;
    }
  }

  const sizeRaw = params.get(`${p}size`);
  if (sizeRaw) {
    const num = Number(sizeRaw);
    if (Number.isInteger(num) && num >= 1) {
      result.pageSize = num;
      result.hasAnyParam = true;
    }
  }

  return result;
}

/**
 * Serializes current table filters, search, sort & page into clean URL query updates.
 * Empty / default values map to `null` so updateUrlQueryParams prunes stale keys cleanly.
 */
export function buildTableUrlQueryUpdates<TRow extends Record<string, unknown>>(
  state: {
    search: string;
    searchFieldId: string | null;
    quickFilters: Record<string, unknown>;
    headerFilters: Record<string, HeaderFilterSpec>;
    filters?: FilterGroup;
    sort: SortSpec[];
    page: number;
    pageSize: number;
  },
  schema: TableSchema<TRow>
): Record<string, string | string[] | null> {
  const p = schema.urlParamPrefix ? `${schema.urlParamPrefix}_` : '';
  const updates: Record<string, string | string[] | null> = {};

  updates[`${p}q`] = state.search.trim() ? state.search : null;
  updates[`${p}sf`] = state.searchFieldId || null;

  for (const def of schema.predefinedFilters ?? []) {
    const key = `${p}qf_${def.id}`;
    const val = state.quickFilters[def.id];
    if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) {
      updates[key] = null;
      continue;
    }
    if (def.type === 'chips' || def.type === 'multi-select') {
      const list = Array.isArray(val) ? val.map(String).filter(Boolean) : [String(val)];
      updates[key] = list.length > 0 ? (list.some((x) => x.includes(',')) ? list : list.join(',')) : null;
    } else if (def.type === 'number-range' || def.type === 'date-range') {
      const r = val as { min?: string; max?: string; start?: string; end?: string };
      const lo = def.type === 'number-range' ? r.min ?? '' : r.start ?? '';
      const hi = def.type === 'number-range' ? r.max ?? '' : r.end ?? '';
      updates[key] = lo || hi ? `${lo}..${hi}` : null;
    } else if (def.type === 'boolean') {
      updates[key] = val === true ? '1' : val === false ? '0' : null;
    } else if (def.type === 'preset') {
      updates[key] = val === true ? '1' : null;
    } else {
      updates[key] = String(val);
    }
  }

  for (const col of schema.columns) {
    const key = `${p}hf_${col.id}`;
    const spec = state.headerFilters[col.id];
    if (!spec) {
      updates[key] = null;
      continue;
    }
    if (spec.op === 'isEmpty' || spec.op === 'isNotEmpty') {
      updates[key] = `${spec.op}:`;
    } else if (spec.op === 'in' || spec.op === 'notIn') {
      const arr = Array.isArray(spec.value) ? spec.value.map(String).filter(Boolean) : [String(spec.value ?? '')].filter(Boolean);
      updates[key] = arr.length > 0 ? [`${spec.op}:${arr[0]}`, ...arr.slice(1)] : null;
    } else if (spec.op === 'between') {
      const lo = String(spec.value ?? '');
      const hi = String(spec.valueTo ?? '');
      updates[key] = lo || hi ? `between:${lo}..${hi}` : null;
    } else {
      const v = String(spec.value ?? '');
      updates[key] = v ? `${spec.op}:${v}` : null;
    }
  }

  const hasFb = Boolean(state.filters && (state.filters.conditions.length > 0 || state.filters.groups?.length));
  updates[`${p}fb`] = hasFb ? JSON.stringify(state.filters) : null;

  updates[`${p}sort`] = state.sort.length > 0 ? `${state.sort[0].id}:${state.sort[0].desc ? 'desc' : 'asc'}` : null;
  updates[`${p}page`] = state.page > 1 ? String(state.page) : null;
  const defaultSize = schema.pageSize ?? 10;
  updates[`${p}size`] = state.pageSize !== defaultSize ? String(state.pageSize) : null;

  return updates;
}

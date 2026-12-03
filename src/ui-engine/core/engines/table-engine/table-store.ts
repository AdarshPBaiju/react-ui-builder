import type {
  ColumnSchema,
  FilterCondition,
  FilterGroup,
  FilterOperator,
  PredefinedFilterConfig,
  SavedTableView,
  SortSpec,
  TablePreferencesState,
  TableSchema,
} from '../../schemas/table.schema';
import type { PermissionContext } from '../../schemas/expression.types';
import { evaluatePermission } from '../rule-engine/permissions';

export interface HeaderFilterSpec {
  op: FilterOperator;
  value: unknown;
  valueTo?: unknown;
}

export interface TableStoreSnapshot<TRow = Record<string, unknown>> {
  rows: TRow[];
  totalRows: number;
  page: number;
  pageSize: number;
  search: string;
  /** When set, free-text search only inspects this column/field */
  searchFieldId: string | null;
  sort: SortSpec[];
  filters: FilterGroup;
  quickFilters: Record<string, unknown>;
  headerFilters: Record<string, HeaderFilterSpec>;
  visibleColumnIds: string[];
  columnOrder: string[];
  pinnedLeftIds: string[];
  pinnedRightIds: string[];
  actionsPinnedRight: boolean;
  columnWidths: Record<string, number>;
  selectedRowIds: string[];
  groupBy: string | null;
  savedViews: SavedTableView[];
  activeViewId: string | null;
  loading: boolean;
}

function toComparableTimestamp(v: unknown): number {
  if (typeof v === 'number') return v;
  if (v instanceof Date) return v.getTime();
  const s = String(v ?? '').trim();
  if (!s) return Number.NaN;
  const ms = Date.parse(s);
  return Number.isNaN(ms) ? Number(s) : ms;
}

function toListArray(target: unknown): string[] {
  if (Array.isArray(target)) return target.map((t) => String(t).trim()).filter(Boolean);
  if (typeof target === 'string') {
    return target
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (target === null || target === undefined || target === '') return [];
  return [String(target)];
}

function toListSet(target: unknown): Set<string> | null {
  const arr = toListArray(target);
  return arr.length > 0 ? new Set(arr) : null;
}

const ROW_SEARCH_CACHE = new WeakMap<object, string>();

function getRowSearchBlob(row: Record<string, unknown>): string {
  const cached = ROW_SEARCH_CACHE.get(row);
  if (cached !== undefined) return cached;
  let blob = '';
  for (const val of Object.values(row)) {
    if (val === null || val === undefined) continue;
    if (typeof val === 'object') blob += ' ' + JSON.stringify(val);
    else blob += ' ' + String(val);
  }
  const lower = blob.toLowerCase();
  ROW_SEARCH_CACHE.set(row, lower);
  return lower;
}

export function matchFilterCondition(
  row: Record<string, unknown>,
  cond: FilterCondition,
  precomputedSets?: WeakMap<FilterCondition, Set<string> | null>
): boolean {
  const val = row[cond.field];
  const target = cond.value;

  switch (cond.op) {
    case 'eq':
      return String(val ?? '').toLowerCase() === String(target ?? '').toLowerCase();
    case 'neq':
      return String(val ?? '').toLowerCase() !== String(target ?? '').toLowerCase();
    case 'contains':
      return String(val ?? '').toLowerCase().includes(String(target ?? '').toLowerCase());
    case 'notContains':
      return !String(val ?? '').toLowerCase().includes(String(target ?? '').toLowerCase());
    case 'startsWith':
      return String(val ?? '').toLowerCase().startsWith(String(target ?? '').toLowerCase());
    case 'endsWith':
      return String(val ?? '').toLowerCase().endsWith(String(target ?? '').toLowerCase());
    case 'gt':
      return Number(val) > Number(target);
    case 'gte':
      return Number(val) >= Number(target);
    case 'lt':
      return Number(val) < Number(target);
    case 'lte':
      return Number(val) <= Number(target);
    case 'before': {
      const a = toComparableTimestamp(val);
      const b = toComparableTimestamp(target);
      return !Number.isNaN(a) && !Number.isNaN(b) && a < b;
    }
    case 'after': {
      const a = toComparableTimestamp(val);
      const b = toComparableTimestamp(target);
      return !Number.isNaN(a) && !Number.isNaN(b) && a > b;
    }
    case 'between': {
      const rangeArr = Array.isArray(target) ? target : [target, cond.valueTo];
      const lo = rangeArr[0];
      const hi = rangeArr[1] ?? cond.valueTo;
      if ((lo === '' || lo === undefined || lo === null) && (hi === '' || hi === undefined || hi === null)) {
        return true;
      }
      // Support both numeric bounds and ISO date/timestamp bounds cleanly
      const valStr = String(val ?? '');
      const looksLikeDate = /^\d{4}-\d{2}-\d{2}/.test(valStr) || /^\d{4}-\d{2}-\d{2}/.test(String(lo ?? hi ?? ''));
      if (looksLikeDate) {
        const tsVal = toComparableTimestamp(val);
        const tsLo = lo ? toComparableTimestamp(lo) : Number.NEGATIVE_INFINITY;
        const tsHi = hi ? toComparableTimestamp(String(hi).length === 10 ? `${hi}T23:59:59.999Z` : hi) : Number.POSITIVE_INFINITY;
        return !Number.isNaN(tsVal) && tsVal >= tsLo && tsVal <= tsHi;
      }
      const numVal = Number(val);
      const numLo = lo !== '' && lo !== undefined && lo !== null ? Number(lo) : Number.NEGATIVE_INFINITY;
      const numHi = hi !== '' && hi !== undefined && hi !== null ? Number(hi) : Number.POSITIVE_INFINITY;
      return !Number.isNaN(numVal) && numVal >= numLo && numVal <= numHi;
    }
    case 'in': {
      let set = precomputedSets?.get(cond);
      if (set === undefined) {
        set = toListSet(target);
        precomputedSets?.set(cond, set);
      }
      if (!set) return true;
      return set.has(String(val ?? ''));
    }
    case 'notIn': {
      let set = precomputedSets?.get(cond);
      if (set === undefined) {
        set = toListSet(target);
        precomputedSets?.set(cond, set);
      }
      if (!set) return true;
      return !set.has(String(val ?? ''));
    }
    case 'isEmpty':
      return val === undefined || val === null || val === '';
    case 'isNotEmpty':
      return val !== undefined && val !== null && val !== '';
    default:
      return true;
  }
}

export function evaluateFilterGroup<TRow extends Record<string, unknown>>(
  rows: TRow[],
  group: FilterGroup
): TRow[] {
  const hasConds = group.conditions.length > 0;
  const hasGroups = Boolean(group.groups && group.groups.length > 0);
  if (!hasConds && !hasGroups) return rows;

  const setCache = new WeakMap<FilterCondition, Set<string> | null>();

  const evalRowAgainstGroup = (row: TRow, g: FilterGroup): boolean => {
    if (g.combinator === 'and') {
      for (const c of g.conditions) {
        if (!matchFilterCondition(row, c, setCache)) return false;
      }
      for (const sg of g.groups ?? []) {
        if (!evalRowAgainstGroup(row, sg)) return false;
      }
      return true;
    }
    if (g.conditions.length === 0 && (!g.groups || g.groups.length === 0)) return true;
    for (const c of g.conditions) {
      if (matchFilterCondition(row, c, setCache)) return true;
    }
    for (const sg of g.groups ?? []) {
      if (evalRowAgainstGroup(row, sg)) return true;
    }
    return false;
  };

  return rows.filter((row) => evalRowAgainstGroup(row, group));
}

export function compileQuickFiltersToGroup(
  defs: PredefinedFilterConfig[] | undefined,
  quickValues: Record<string, unknown>
): FilterGroup {
  if (!defs || defs.length === 0) return { combinator: 'and', conditions: [] };
  const conditions: FilterCondition[] = [];

  for (const def of defs) {
    const val = quickValues[def.id];
    if (val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0)) {
      continue;
    }
    if (def.type === 'preset') {
      if (val === true && def.presetConditions) {
        conditions.push(...def.presetConditions);
      }
      continue;
    }
    if (def.type === 'multi-select' || def.type === 'chips') {
      const list = Array.isArray(val) ? val : [val];
      if (list.length > 0) {
        conditions.push({ id: `qf_${def.id}`, field: def.field, op: def.op ?? 'in', value: list });
      }
      continue;
    }
    if (def.type === 'number-range' || def.type === 'date-range') {
      const r = val as { min?: unknown; max?: unknown; start?: unknown; end?: unknown };
      const lo = def.type === 'number-range' ? r.min : r.start;
      const hi = def.type === 'number-range' ? r.max : r.end;
      if ((lo !== undefined && lo !== null && lo !== '') || (hi !== undefined && hi !== null && hi !== '')) {
        conditions.push({
          id: `qf_${def.id}`,
          field: def.field,
          op: 'between',
          value: lo ?? '',
          valueTo: hi ?? '',
        });
      }
      continue;
    }
    if (def.type === 'boolean') {
      if (val === 'all') continue;
      conditions.push({ id: `qf_${def.id}`, field: def.field, op: 'eq', value: val });
      continue;
    }
    if (def.type === 'date') {
      conditions.push({ id: `qf_${def.id}`, field: def.field, op: def.op ?? 'startsWith', value: val });
      continue;
    }
    conditions.push({
      id: `qf_${def.id}`,
      field: def.field,
      op: def.op ?? (def.type === 'text' ? 'contains' : 'eq'),
      value: val,
    });
  }

  return { combinator: 'and', conditions };
}

export class TableStore<TRow extends Record<string, unknown> = Record<string, unknown>> {
  schema: TableSchema<TRow>;
  private snapshot: TableStoreSnapshot<TRow>;
  private listeners = new Set<() => void>();
  private permissions?: PermissionContext;
  private permittedColsCache: ColumnSchema<TRow>[] | null = null;
  private visibleColsCache: {
    v: string[];
    o: string[];
    pl: string[];
    pr: string[];
    result: ColumnSchema<TRow>[];
  } | null = null;
  private filteredSortedCache: {
    rows: TRow[];
    search: string;
    searchFieldId: string | null;
    quickFilters: Record<string, unknown>;
    filters: FilterGroup;
    headerFilters: Record<string, HeaderFilterSpec>;
    sort: SortSpec[];
    result: TRow[];
  } | null = null;
  private paginationModeOverride?: TableSchema<TRow>['paginationMode'];
  private processedCache: {
    rows: TRow[];
    totalRows: number;
    search: string;
    searchFieldId: string | null;
    quickFilters: Record<string, unknown>;
    filters: FilterGroup;
    headerFilters: Record<string, HeaderFilterSpec>;
    sort: SortSpec[];
    page: number;
    pageSize: number;
    paginationMode: TableSchema<TRow>['paginationMode'];
    result: { pageRows: TRow[]; filteredTotal: number; filteredRows: TRow[] };
  } | null = null;

  constructor(schema: TableSchema<TRow>, permissions?: PermissionContext) {
    this.schema = schema;
    this.permissions = permissions;

    const permittedCols = this.getPermittedColumns();
    const defaultVisible = permittedCols
      .filter((c) => c.lockedVisible || c.defaultVisible !== false)
      .map((c) => c.id);

    const initialQuickFilters: Record<string, unknown> = {};
    for (const qf of schema.predefinedFilters ?? []) {
      if (qf.defaultValue !== undefined) {
        initialQuickFilters[qf.id] = qf.defaultValue;
      }
    }

    const initialPinnedLeft = this.computeDefaultPinnedLeft(permittedCols);
    const leftSet = new Set(initialPinnedLeft);
    const initialPinnedRight = permittedCols
      .filter((c) => c.pin === 'right' && !leftSet.has(c.id))
      .map((c) => c.id);

    this.snapshot = {
      rows: schema.data ?? [],
      totalRows: (schema.data ?? []).length,
      page: 1,
      pageSize: schema.pageSize ?? 10,
      search: '',
      searchFieldId: null,
      sort: [],
      filters: { combinator: 'and', conditions: [] },
      quickFilters: initialQuickFilters,
      headerFilters: {},
      visibleColumnIds: defaultVisible,
      columnOrder: permittedCols.map((c) => c.id),
      pinnedLeftIds: initialPinnedLeft,
      pinnedRightIds: initialPinnedRight,
      actionsPinnedRight: Boolean(schema.pinActionsColumn),
      columnWidths: {},
      selectedRowIds: [],
      groupBy: schema.groupBy ?? null,
      savedViews: [],
      activeViewId: null,
      loading: false,
    };
  }

  private computeDefaultPinnedLeft(permittedCols: ColumnSchema<TRow>[]): string[] {
    const firstN = Math.max(0, this.schema.pinFirstColumns ?? 0);
    const out: string[] = [];
    for (let i = 0; i < Math.min(firstN, permittedCols.length); i++) {
      if (permittedCols[i].pin !== 'right') out.push(permittedCols[i].id);
    }
    for (const c of permittedCols) {
      if (c.pin === 'left' && !out.includes(c.id)) out.push(c.id);
    }
    return out;
  }

  getPermittedColumns(): ColumnSchema<TRow>[] {
    if (this.permittedColsCache) return this.permittedColsCache;
    this.permittedColsCache = this.schema.columns.filter(
      (col) => !col.permissions || evaluatePermission(col.permissions, this.permissions) !== 'hidden'
    );
    return this.permittedColsCache;
  }

  /**
   * Reconciles live schema prop updates (data, feature flags, default pins) without
   * wiping user state (columnWidths, filters, sort, selectedRowIds, savedViews, page).
   */
  syncSchema(nextSchema: TableSchema<TRow>, options?: { emit?: boolean }) {
    if (this.schema === nextSchema) return;
    const prevSchema = this.schema;
    this.schema = nextSchema;
    this.permittedColsCache = null;
    this.visibleColsCache = null;

    let nextSnap = this.snapshot;
    let changed = false;

    if (nextSchema.mode === 'fe' && nextSchema.data !== prevSchema.data) {
      const nextRows = nextSchema.data ?? [];
      const maxPage = Math.max(1, Math.ceil(nextRows.length / Math.max(1, nextSnap.pageSize)));
      nextSnap = {
        ...nextSnap,
        rows: nextRows,
        totalRows: nextRows.length,
        page: Math.min(nextSnap.page, maxPage),
      };
      this.filteredSortedCache = null;
      this.processedCache = null;
      changed = true;
    }

    if (nextSchema.columns !== prevSchema.columns) {
      const permittedCols = this.getPermittedColumns();
      const permittedSet = new Set(permittedCols.map((c) => c.id));
      const cleanOrder = nextSnap.columnOrder.filter((id) => permittedSet.has(id));
      for (const c of permittedCols) {
        if (!cleanOrder.includes(c.id)) cleanOrder.push(c.id);
      }
      const nextVisible = nextSnap.visibleColumnIds.filter((id) => permittedSet.has(id));
      for (const c of permittedCols) {
        if (c.lockedVisible && !nextVisible.includes(c.id)) nextVisible.push(c.id);
      }
      nextSnap = {
        ...nextSnap,
        columnOrder: cleanOrder,
        visibleColumnIds: nextVisible,
        pinnedLeftIds: nextSnap.pinnedLeftIds.filter((id) => permittedSet.has(id)),
        pinnedRightIds: nextSnap.pinnedRightIds.filter((id) => permittedSet.has(id)),
      };
      changed = true;
    }

    if (nextSchema.pinActionsColumn !== prevSchema.pinActionsColumn) {
      nextSnap = {
        ...nextSnap,
        actionsPinnedRight: Boolean(nextSchema.pinActionsColumn),
      };
      changed = true;
    }

    if (nextSchema.pinFirstColumns !== prevSchema.pinFirstColumns) {
      const permittedCols = this.getPermittedColumns();
      const left = this.computeDefaultPinnedLeft(permittedCols);
      const leftSet = new Set(left);
      nextSnap = {
        ...nextSnap,
        pinnedLeftIds: left,
        pinnedRightIds: nextSnap.pinnedRightIds.filter((id) => !leftSet.has(id)),
      };
      changed = true;
    }

    if (changed) {
      this.snapshot = nextSnap;
      if (options?.emit !== false) this.emit();
    }
  }

  getSnapshot = (): TableStoreSnapshot<TRow> => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVisibleColumns(): ColumnSchema<TRow>[] {
    const { visibleColumnIds, columnOrder, pinnedLeftIds, pinnedRightIds } = this.snapshot;
    if (
      this.visibleColsCache &&
      this.visibleColsCache.v === visibleColumnIds &&
      this.visibleColsCache.o === columnOrder &&
      this.visibleColsCache.pl === pinnedLeftIds &&
      this.visibleColsCache.pr === pinnedRightIds
    ) {
      return this.visibleColsCache.result;
    }
    const visibleSet = new Set(visibleColumnIds);
    const leftSet = new Set(pinnedLeftIds);
    const rightSet = new Set(pinnedRightIds);
    const colMap = new Map(this.getPermittedColumns().map((c) => [c.id, c]));
    const ordered = columnOrder
      .filter((id) => visibleSet.has(id) && colMap.has(id))
      .map((id) => colMap.get(id)!);
    const result = [
      ...ordered.filter((c) => leftSet.has(c.id)),
      ...ordered.filter((c) => !leftSet.has(c.id) && !rightSet.has(c.id)),
      ...ordered.filter((c) => rightSet.has(c.id)),
    ];
    this.visibleColsCache = {
      v: visibleColumnIds,
      o: columnOrder,
      pl: pinnedLeftIds,
      pr: pinnedRightIds,
      result,
    };
    return result;
  }

  /**
   * Computes exact backend sparse field projection list based on user-visible columns + rowKey.
   */
  getProjectedBackendFields(): string[] {
    const rowKey = this.schema.rowKey ?? 'id';
    const fields = new Set<string>([rowKey]);
    for (const col of this.getVisibleColumns()) {
      fields.add(col.backendField ?? col.accessorKey ?? col.id);
    }
    return [...fields];
  }

  getEffectivePaginationMode(
    override?: TableSchema<TRow>['paginationMode']
  ): NonNullable<TableSchema<TRow>['paginationMode']> {
    return override ?? this.paginationModeOverride ?? this.schema.paginationMode ?? 'numbered';
  }

  setPaginationMode(mode: TableSchema<TRow>['paginationMode'] | undefined) {
    if (this.paginationModeOverride === mode) return;
    this.paginationModeOverride = mode;
    this.processedCache = null;
    if (this.snapshot.page !== 1) {
      this.snapshot = { ...this.snapshot, page: 1 };
    }
    this.emit();
  }

  getProcessedRows(paginationModeOverride?: TableSchema<TRow>['paginationMode']): {
    pageRows: TRow[];
    filteredTotal: number;
    filteredRows: TRow[];
  } {
    const s = this.snapshot;
    const effectivePaginationMode = this.getEffectivePaginationMode(paginationModeOverride);
    if (
      this.processedCache &&
      this.processedCache.rows === s.rows &&
      this.processedCache.totalRows === s.totalRows &&
      this.processedCache.search === s.search &&
      this.processedCache.searchFieldId === s.searchFieldId &&
      this.processedCache.quickFilters === s.quickFilters &&
      this.processedCache.filters === s.filters &&
      this.processedCache.headerFilters === s.headerFilters &&
      this.processedCache.sort === s.sort &&
      this.processedCache.page === s.page &&
      this.processedCache.pageSize === s.pageSize &&
      this.processedCache.paginationMode === effectivePaginationMode
    ) {
      return this.processedCache.result;
    }

    let working: TRow[];
    if (
      this.filteredSortedCache &&
      this.filteredSortedCache.rows === s.rows &&
      this.filteredSortedCache.search === s.search &&
      this.filteredSortedCache.searchFieldId === s.searchFieldId &&
      this.filteredSortedCache.quickFilters === s.quickFilters &&
      this.filteredSortedCache.filters === s.filters &&
      this.filteredSortedCache.headerFilters === s.headerFilters &&
      this.filteredSortedCache.sort === s.sort
    ) {
      working = this.filteredSortedCache.result;
    } else {
      working = [...s.rows];

      if (this.schema.mode === 'fe' || this.schema.mode === 'hybrid') {
        const q = s.search.trim().toLowerCase();
        if (q) {
          const scopeId = s.searchFieldId;
          const scopedCol = scopeId
            ? this.schema.columns.find((c) => c.id === scopeId || c.accessorKey === scopeId)
            : undefined;
          working = working.filter((r) => {
            if (!scopedCol) return getRowSearchBlob(r).includes(q);
            const raw = scopedCol.accessorFn
              ? scopedCol.accessorFn(r)
              : r[scopedCol.accessorKey ?? scopedCol.id];
            return String(raw ?? '').toLowerCase().includes(q);
          });
        }
        const quickGroup = compileQuickFiltersToGroup(
          this.schema.predefinedFilters,
          s.quickFilters
        );
        working = evaluateFilterGroup(working, quickGroup);
        working = evaluateFilterGroup(working, s.filters);

        const headerConds: FilterCondition[] = [];
        for (const [colId, spec] of Object.entries(s.headerFilters)) {
          if (!spec) continue;
          const col = this.schema.columns.find((c) => c.id === colId);
          const fieldKey = col?.accessorKey ?? colId;
          if (
            spec.op !== 'isEmpty' &&
            spec.op !== 'isNotEmpty' &&
            (spec.value === undefined || spec.value === null || spec.value === '' || (Array.isArray(spec.value) && spec.value.length === 0)) &&
            (spec.valueTo === undefined || spec.valueTo === null || spec.valueTo === '')
          ) {
            continue;
          }
          headerConds.push({
            id: `hf_${colId}`,
            field: fieldKey,
            op: spec.op,
            value: spec.value,
            valueTo: spec.valueTo,
          });
        }
        if (headerConds.length > 0) {
          working = evaluateFilterGroup(working, { combinator: 'and', conditions: headerConds });
        }

        if (s.sort.length > 0) {
          const { id, desc } = s.sort[0];
          working.sort((a, b) => {
            const av = a[id];
            const bv = b[id];
            if (typeof av === 'number' && typeof bv === 'number') return desc ? bv - av : av - bv;
            return desc
              ? String(bv ?? '').localeCompare(String(av ?? ''))
              : String(av ?? '').localeCompare(String(bv ?? ''));
          });
        }
      }

      this.filteredSortedCache = {
        rows: s.rows,
        search: s.search,
        searchFieldId: s.searchFieldId,
        quickFilters: s.quickFilters,
        filters: s.filters,
        headerFilters: s.headerFilters,
        sort: s.sort,
        result: working,
      };
    }

    const filteredTotal = this.schema.mode === 'be' ? s.totalRows : working.length;
    const sliceStart = effectivePaginationMode === 'infinite' ? 0 : (s.page - 1) * s.pageSize;
    const sliceEnd = s.page * s.pageSize;
    const result =
      this.schema.mode === 'be'
        ? { pageRows: working, filteredTotal, filteredRows: working }
        : {
            pageRows: working.slice(sliceStart, sliceEnd),
            filteredTotal,
            filteredRows: working,
          };

    this.processedCache = {
      rows: s.rows,
      totalRows: s.totalRows,
      search: s.search,
      searchFieldId: s.searchFieldId,
      quickFilters: s.quickFilters,
      filters: s.filters,
      headerFilters: s.headerFilters,
      sort: s.sort,
      page: s.page,
      pageSize: s.pageSize,
      paginationMode: effectivePaginationMode,
      result,
    };
    return result;
  }

  getColumnAggregates(
    rowsOverride?: TRow[]
  ): Record<string, { op: NonNullable<ColumnSchema['aggregate']>; value: number; count: number }> {
    const rows = rowsOverride ?? this.getProcessedRows().filteredRows;
    const out: Record<
      string,
      { op: NonNullable<ColumnSchema['aggregate']>; value: number; count: number }
    > = {};
    for (const col of this.getVisibleColumns()) {
      if (!col.aggregate) continue;
      let sum = 0;
      let count = 0;
      let min = Number.POSITIVE_INFINITY;
      let max = Number.NEGATIVE_INFINITY;
      for (const row of rows) {
        const raw = col.accessorFn ? col.accessorFn(row) : row[col.accessorKey ?? col.id];
        if (raw === null || raw === undefined || raw === '') continue;
        if (col.aggregate === 'count') {
          count += 1;
          continue;
        }
        const n = Number(raw);
        if (!Number.isFinite(n)) continue;
        sum += n;
        count += 1;
        if (n < min) min = n;
        if (n > max) max = n;
      }
      const value =
        col.aggregate === 'sum'
          ? sum
          : col.aggregate === 'avg'
            ? count > 0
              ? sum / count
              : 0
            : col.aggregate === 'min'
              ? count > 0
                ? min
                : 0
              : col.aggregate === 'max'
                ? count > 0
                  ? max
                  : 0
                : count;
      out[col.id] = { op: col.aggregate, value, count };
    }
    return out;
  }

  toggleColumnVisibility(colId: string) {
    const col = this.schema.columns.find((c) => c.id === colId);
    if (col?.lockedVisible || col?.hideable === false) return;
    const exists = this.snapshot.visibleColumnIds.includes(colId);
    const next = exists
      ? this.snapshot.visibleColumnIds.filter((id) => id !== colId)
      : [...this.snapshot.visibleColumnIds, colId];
    this.snapshot = { ...this.snapshot, visibleColumnIds: next };
    this.emit();
  }

  setColumnGroupVisibility(groupName: string, visible: boolean) {
    const groupCols = this.getPermittedColumns().filter((c) => c.group === groupName);
    const set = new Set(this.snapshot.visibleColumnIds);
    for (const c of groupCols) {
      if (visible) set.add(c.id);
      else if (!c.lockedVisible && c.hideable !== false) set.delete(c.id);
    }
    this.snapshot = { ...this.snapshot, visibleColumnIds: [...set] };
    this.emit();
  }

  applyColumnPreset(preset: 'essential' | 'all' | 'default') {
    const cols = this.getPermittedColumns();
    const next =
      preset === 'all'
        ? cols.map((c) => c.id)
        : preset === 'essential'
          ? cols.filter((c) => c.lockedVisible || c.priority === 1).map((c) => c.id)
          : cols.filter((c) => c.lockedVisible || c.defaultVisible !== false).map((c) => c.id);
    this.snapshot = { ...this.snapshot, visibleColumnIds: next };
    this.emit();
  }

  togglePin(colId: string, side: 'left' | 'right' | null) {
    const left = this.snapshot.pinnedLeftIds.filter((id) => id !== colId);
    const right = this.snapshot.pinnedRightIds.filter((id) => id !== colId);
    if (side === 'left') left.push(colId);
    if (side === 'right') right.push(colId);
    this.snapshot = { ...this.snapshot, pinnedLeftIds: left, pinnedRightIds: right };
    this.emit();
  }

  toggleActionsPin(pinned?: boolean) {
    const next = pinned !== undefined ? pinned : !this.snapshot.actionsPinnedRight;
    this.snapshot = { ...this.snapshot, actionsPinnedRight: next };
    this.emit();
  }

  pinFirstNColumns(count: number) {
    const ordered = this.getVisibleColumns();
    const n = Math.max(0, Math.min(count, ordered.length));
    const nextLeft = ordered.slice(0, n).map((c) => c.id);
    const leftSet = new Set(nextLeft);
    const nextRight = this.snapshot.pinnedRightIds.filter((id) => !leftSet.has(id));
    this.snapshot = { ...this.snapshot, pinnedLeftIds: nextLeft, pinnedRightIds: nextRight };
    this.emit();
  }

  unpinAll() {
    this.snapshot = {
      ...this.snapshot,
      pinnedLeftIds: [],
      pinnedRightIds: [],
      actionsPinnedRight: false,
    };
    this.emit();
  }

  setColumnWidth(colId: string, widthPx: number) {
    const col = this.schema.columns.find((c) => c.id === colId);
    const minW = Math.max(72, col?.minWidth ?? 72);
    const clamped = Math.max(minW, Math.min(820, Math.round(widthPx)));
    if (this.snapshot.columnWidths[colId] === clamped) return;
    this.snapshot = {
      ...this.snapshot,
      columnWidths: { ...this.snapshot.columnWidths, [colId]: clamped },
    };
    this.emit();
  }

  resetColumnWidth(colId: string) {
    if (!(colId in this.snapshot.columnWidths)) return;
    const next = { ...this.snapshot.columnWidths };
    delete next[colId];
    this.snapshot = { ...this.snapshot, columnWidths: next };
    this.emit();
  }

  moveColumn(fromId: string, toId: string) {
    if (fromId === toId) return;
    const order = [...this.snapshot.columnOrder];
    const fromIdx = order.indexOf(fromId);
    const toIdx = order.indexOf(toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = order.splice(fromIdx, 1);
    order.splice(toIdx, 0, moved);
    this.snapshot = { ...this.snapshot, columnOrder: order };
    this.emit();
  }

  moveColumnByOffset(colId: string, delta: -1 | 1) {
    const order = [...this.snapshot.columnOrder];
    const idx = order.indexOf(colId);
    if (idx === -1) return;
    const nextIdx = Math.max(0, Math.min(order.length - 1, idx + delta));
    if (nextIdx === idx) return;
    const [moved] = order.splice(idx, 1);
    order.splice(nextIdx, 0, moved);
    this.snapshot = { ...this.snapshot, columnOrder: order };
    this.emit();
  }

  resetLayout() {
    const permittedCols = this.getPermittedColumns();
    const initialPinnedLeft = this.computeDefaultPinnedLeft(permittedCols);
    const leftSet = new Set(initialPinnedLeft);
    this.snapshot = {
      ...this.snapshot,
      visibleColumnIds: permittedCols
        .filter((c) => c.lockedVisible || c.defaultVisible !== false)
        .map((c) => c.id),
      columnOrder: permittedCols.map((c) => c.id),
      pinnedLeftIds: initialPinnedLeft,
      pinnedRightIds: permittedCols
        .filter((c) => c.pin === 'right' && !leftSet.has(c.id))
        .map((c) => c.id),
      actionsPinnedRight: Boolean(this.schema.pinActionsColumn),
      sort: [],
    };
    this.emit();
  }

  setHeaderFilter(colId: string, spec: HeaderFilterSpec | null) {
    const next = { ...this.snapshot.headerFilters };
    if (!spec) {
      delete next[colId];
    } else {
      next[colId] = spec;
    }
    this.snapshot = { ...this.snapshot, headerFilters: next, page: 1 };
    this.emit();
  }

  clearHeaderFilters() {
    this.snapshot = { ...this.snapshot, headerFilters: {}, page: 1 };
    this.emit();
  }

  getPreferencesSnapshot(): TablePreferencesState {
    return {
      visibleColumnIds: this.snapshot.visibleColumnIds,
      columnOrder: this.snapshot.columnOrder,
      pinnedLeftIds: this.snapshot.pinnedLeftIds,
      pinnedRightIds: this.snapshot.pinnedRightIds,
      actionsPinnedRight: this.snapshot.actionsPinnedRight,
      columnWidths: this.snapshot.columnWidths,
      pageSize: this.snapshot.pageSize,
      sort: this.snapshot.sort,
      savedViews: this.snapshot.savedViews,
    };
  }

  hydratePreferences(prefs: Partial<TablePreferencesState>) {
    const permittedIds = new Set(this.getPermittedColumns().map((c) => c.id));
    const mergeOrder = (incoming?: string[]) => {
      if (!incoming?.length) return this.snapshot.columnOrder;
      const clean = incoming.filter((id) => permittedIds.has(id));
      const missing = this.snapshot.columnOrder.filter((id) => !clean.includes(id));
      return [...clean, ...missing];
    };
    const nextVisible = prefs.visibleColumnIds?.filter((id) => permittedIds.has(id));
    const cleanWidths: Record<string, number> = { ...this.snapshot.columnWidths };
    if (prefs.columnWidths && typeof prefs.columnWidths === 'object') {
      for (const [cid, w] of Object.entries(prefs.columnWidths)) {
        if (permittedIds.has(cid) && typeof w === 'number' && Number.isFinite(w) && w >= 72) {
          cleanWidths[cid] = Math.round(w);
        }
      }
    }
    this.snapshot = {
      ...this.snapshot,
      columnOrder: mergeOrder(prefs.columnOrder),
      visibleColumnIds: nextVisible && nextVisible.length > 0 ? nextVisible : this.snapshot.visibleColumnIds,
      pinnedLeftIds: prefs.pinnedLeftIds?.filter((id) => permittedIds.has(id)) ?? this.snapshot.pinnedLeftIds,
      pinnedRightIds: prefs.pinnedRightIds?.filter((id) => permittedIds.has(id)) ?? this.snapshot.pinnedRightIds,
      actionsPinnedRight:
        typeof prefs.actionsPinnedRight === 'boolean'
          ? prefs.actionsPinnedRight
          : this.snapshot.actionsPinnedRight,
      columnWidths: cleanWidths,
      pageSize: typeof prefs.pageSize === 'number' && prefs.pageSize > 0 ? prefs.pageSize : this.snapshot.pageSize,
      sort: Array.isArray(prefs.sort) ? prefs.sort : this.snapshot.sort,
      savedViews: Array.isArray(prefs.savedViews) ? prefs.savedViews : this.snapshot.savedViews,
    };
    this.emit();
  }

  hydrateUrlState(
    parsed: {
      search?: string;
      searchFieldId?: string | null;
      quickFilters?: Record<string, unknown>;
      headerFilters?: Record<string, HeaderFilterSpec>;
      filters?: FilterGroup;
      sort?: SortSpec[];
      page?: number;
      pageSize?: number;
    },
    options?: { resetMissing?: boolean }
  ) {
    const reset = Boolean(options?.resetMissing);
    const nextSearch = parsed.search !== undefined ? parsed.search : reset ? '' : this.snapshot.search;
    const nextSearchField =
      parsed.searchFieldId !== undefined ? parsed.searchFieldId : reset ? null : this.snapshot.searchFieldId;
    const nextQuick =
      parsed.quickFilters !== undefined
        ? reset
          ? parsed.quickFilters
          : { ...this.snapshot.quickFilters, ...parsed.quickFilters }
        : reset
          ? {}
          : this.snapshot.quickFilters;
    const nextHeader =
      parsed.headerFilters !== undefined ? parsed.headerFilters : reset ? {} : this.snapshot.headerFilters;
    const nextFilters =
      parsed.filters !== undefined
        ? parsed.filters
        : reset
          ? { combinator: 'and' as const, conditions: [] }
          : this.snapshot.filters;
    const nextSort = parsed.sort !== undefined ? parsed.sort : reset ? [] : this.snapshot.sort;
    const nextPage = parsed.page !== undefined ? parsed.page : reset ? 1 : this.snapshot.page;
    const nextSize =
      parsed.pageSize !== undefined
        ? parsed.pageSize
        : reset
          ? (this.schema.pageSize ?? 10)
          : this.snapshot.pageSize;

    const changed =
      nextSearch !== this.snapshot.search ||
      nextSearchField !== this.snapshot.searchFieldId ||
      nextPage !== this.snapshot.page ||
      nextSize !== this.snapshot.pageSize ||
      JSON.stringify(nextQuick) !== JSON.stringify(this.snapshot.quickFilters) ||
      JSON.stringify(nextHeader) !== JSON.stringify(this.snapshot.headerFilters) ||
      JSON.stringify(nextFilters) !== JSON.stringify(this.snapshot.filters) ||
      JSON.stringify(nextSort) !== JSON.stringify(this.snapshot.sort);

    if (!changed) return;
    this.snapshot = {
      ...this.snapshot,
      search: nextSearch,
      searchFieldId: nextSearchField,
      quickFilters: nextQuick,
      headerFilters: nextHeader,
      filters: nextFilters,
      sort: nextSort,
      page: nextPage,
      pageSize: nextSize,
    };
    this.emit();
  }

  deleteView(viewId: string) {
    this.snapshot = {
      ...this.snapshot,
      savedViews: this.snapshot.savedViews.filter((sv) => sv.id !== viewId),
      activeViewId: this.snapshot.activeViewId === viewId ? null : this.snapshot.activeViewId,
    };
    this.emit();
  }

  clearSavedViews() {
    this.snapshot = {
      ...this.snapshot,
      savedViews: [],
      activeViewId: null,
    };
    this.emit();
  }

  setSearch(search: string) {
    this.snapshot = { ...this.snapshot, search, page: 1 };
    this.emit();
  }

  setSearchField(fieldId: string | null) {
    this.snapshot = { ...this.snapshot, searchFieldId: fieldId, page: 1 };
    this.emit();
  }

  toggleSort(colId: string) {
    const cur = this.snapshot.sort[0];
    const next: SortSpec[] =
      !cur || cur.id !== colId
        ? [{ id: colId, desc: false }]
        : !cur.desc
          ? [{ id: colId, desc: true }]
          : [];
    this.snapshot = { ...this.snapshot, sort: next };
    this.emit();
  }

  setFilters(filters: FilterGroup) {
    this.snapshot = { ...this.snapshot, filters, page: 1 };
    this.emit();
  }

  setQuickFilter(filterId: string, value: unknown) {
    const next = { ...this.snapshot.quickFilters };
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) {
      delete next[filterId];
    } else {
      next[filterId] = value;
    }
    this.snapshot = { ...this.snapshot, quickFilters: next, page: 1 };
    this.emit();
  }

  setQuickFiltersBatch(values: Record<string, unknown>) {
    const next: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(values)) {
      if (v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0)) continue;
      next[k] = v;
    }
    this.snapshot = { ...this.snapshot, quickFilters: next, page: 1 };
    this.emit();
  }

  resetAllFilters() {
    this.snapshot = {
      ...this.snapshot,
      search: '',
      quickFilters: {},
      headerFilters: {},
      filters: { combinator: 'and', conditions: [] },
      activeViewId: null,
      page: 1,
    };
    this.emit();
  }

  setPage(page: number) {
    this.snapshot = { ...this.snapshot, page };
    this.emit();
  }

  setPageSize(pageSize: number) {
    this.snapshot = { ...this.snapshot, pageSize, page: 1 };
    this.emit();
  }

  toggleRowSelection(rowId: string) {
    const exists = this.snapshot.selectedRowIds.includes(rowId);
    const next = exists
      ? this.snapshot.selectedRowIds.filter((id) => id !== rowId)
      : [...this.snapshot.selectedRowIds, rowId];
    this.snapshot = { ...this.snapshot, selectedRowIds: next };
    this.emit();
  }

  togglePageSelection(rowIds: string[], selected: boolean) {
    const next = new Set(this.snapshot.selectedRowIds);
    for (const id of rowIds) {
      if (selected) next.add(id);
      else next.delete(id);
    }
    this.snapshot = { ...this.snapshot, selectedRowIds: [...next] };
    this.emit();
  }

  clearSelection() {
    this.snapshot = { ...this.snapshot, selectedRowIds: [] };
    this.emit();
  }

  saveView(name?: string) {
    const cleanName = (name ?? '').trim() || `View ${this.snapshot.savedViews.length + 1}`;
    const view: SavedTableView = {
      id: `view_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName,
      visibleColumnIds: this.snapshot.visibleColumnIds,
      columnOrder: this.snapshot.columnOrder,
      pinnedLeftIds: this.snapshot.pinnedLeftIds,
      pinnedRightIds: this.snapshot.pinnedRightIds,
      actionsPinnedRight: this.snapshot.actionsPinnedRight,
      columnWidths: this.snapshot.columnWidths,
      filters: this.snapshot.filters,
      quickFilters: this.snapshot.quickFilters,
      sort: this.snapshot.sort,
      groupBy: this.snapshot.groupBy,
    };
    this.snapshot = {
      ...this.snapshot,
      savedViews: [...this.snapshot.savedViews, view],
      activeViewId: view.id,
    };
    this.emit();
  }

  applyView(viewId: string) {
    const v = this.snapshot.savedViews.find((sv) => sv.id === viewId);
    if (!v) return;
    this.snapshot = {
      ...this.snapshot,
      visibleColumnIds: v.visibleColumnIds,
      columnOrder: v.columnOrder,
      pinnedLeftIds: v.pinnedLeftIds,
      pinnedRightIds: v.pinnedRightIds,
      actionsPinnedRight:
        typeof v.actionsPinnedRight === 'boolean'
          ? v.actionsPinnedRight
          : this.snapshot.actionsPinnedRight,
      columnWidths: v.columnWidths ? { ...v.columnWidths } : this.snapshot.columnWidths,
      filters: v.filters,
      quickFilters: v.quickFilters ?? {},
      sort: v.sort,
      groupBy: v.groupBy ?? null,
      activeViewId: v.id,
      page: 1,
    };
    this.emit();
  }

  exportCsv(scope: 'page' | 'selected' = 'page', rowKey = 'id'): string {
    const cols = this.getVisibleColumns();
    const { pageRows, filteredRows } = this.getProcessedRows();
    const selectedSet = scope === 'selected' ? new Set(this.snapshot.selectedRowIds) : null;
    const sourceRows =
      selectedSet !== null
        ? filteredRows.filter((row, idx) => selectedSet.has(String(row[rowKey] ?? idx)))
        : pageRows;
    const header = cols.map((c) => `"${c.header.replace(/"/g, '""')}"`).join(',');
    const lines = sourceRows.map((row) =>
      cols
        .map((c) => {
          const val = c.accessorFn ? c.accessorFn(row) : row[c.accessorKey ?? c.id];
          return `"${String(val ?? '').replace(/"/g, '""')}"`;
        })
        .join(',')
    );
    return [header, ...lines].join('\n');
  }

  exportTsv(scope: 'page' | 'selected' = 'page', rowKey = 'id'): string {
    const cols = this.getVisibleColumns();
    const { pageRows, filteredRows } = this.getProcessedRows();
    const selectedSet = scope === 'selected' ? new Set(this.snapshot.selectedRowIds) : null;
    const rows = selectedSet
      ? filteredRows.filter((row, index) => selectedSet.has(String(row[rowKey] ?? index)))
      : pageRows;
    const cell = (value: unknown) => String(value ?? '').replace(/[\t\r\n]+/g, ' ');
    return [cols.map((col) => cell(col.header)).join('\t'), ...rows.map((row) => cols.map((col) => cell(col.accessorFn ? col.accessorFn(row) : row[col.accessorKey ?? col.id])).join('\t'))].join('\n');
  }

  setRemoteResult(rows: TRow[], totalRows: number) {
    this.snapshot = { ...this.snapshot, rows, totalRows, loading: false };
    this.emit();
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}

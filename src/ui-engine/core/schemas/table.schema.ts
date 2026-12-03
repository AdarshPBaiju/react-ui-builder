import type { ConditionRule, PermissionRule } from './expression.types';
import type { MaskingConfig } from '../engines/rule-engine/masking-engine';

export type CellFormatType =
  | 'text'
  | 'badge'
  | 'avatar-text'
  | 'currency'
  | 'percentage'
  | 'progress-bar'
  | 'sparkline'
  | 'phone'
  | 'masked-id'
  | 'copyable-code'
  | 'date'
  | 'datetime'
  | 'time'
  | 'relative-date'
  | 'boolean-icon'
  | 'status-dot'
  | 'action-menu';

export interface ColumnFilterOption {
  label: string;
  value: string | number | boolean;
}

export interface ColumnSchema<TRow = Record<string, unknown>> {
  id: string;
  header: string;
  /** Render the value as a keyboard-accessible action using the table row-action handler. */
  cellActionId?: string;
  accessorKey?: string;
  accessorFn?: (row: TRow) => unknown;
  group?: string;
  defaultVisible?: boolean;
  lockedVisible?: boolean;
  hideable?: boolean;
  sortable?: boolean;
  filterable?: boolean;
  filterType?: 'text' | 'number' | 'select' | 'date' | 'boolean';
  filterOptions?: ColumnFilterOption[];
  minWidth?: number;
  width?: number;
  resizable?: boolean;
  align?: 'left' | 'right' | 'center';
  /** Custom display when numeric currency/percentage value is 0 (e.g. '—' in ledger debit/credit columns) */
  zeroDisplay?: string;
  priority?: 1 | 2 | 3;
  pin?: 'left' | 'right' | null;
  format?: CellFormatType;
  badgeToneMap?: Record<string, 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info'>;
  currencyCode?: string;
  /** Temporal column timezone behavior: defaults to global control config ('preserve-be' unless developer opted into 'auto-local') */
  utcDisplayMode?: 'inherit' | 'preserve-be' | 'auto-local' | 'target-zone';
  timeZone?: string;
  masking?: MaskingConfig;
  /** Marks column as containing PHI/PII so toggling TableSchema.privacyMasked blurs/masks values dynamically */
  privacySensitive?: boolean;
  permissions?: PermissionRule;
  backendField?: string;
  aggregate?: 'sum' | 'avg' | 'min' | 'max' | 'count';
  aggregateLabel?: string;
  /** Optional secondary line rendered cleanly below primary cell text (timestamp, masked org ID, etc.) */
  subtextKey?: string;
  subtextFn?: (row: TRow) => string | undefined;
  /** Optional avatar badge text/URL key for 'avatar-text' cells */
  avatarKey?: string;
  /** Map cell values (or another field) to semantic text color tones */
  valueToneMap?: Record<string, 'default' | 'primary' | 'success' | 'warning' | 'danger'>;
}

export type FilterOperator =
  | 'eq'
  | 'neq'
  | 'contains'
  | 'notContains'
  | 'startsWith'
  | 'endsWith'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'in'
  | 'notIn'
  | 'between'
  | 'before'
  | 'after'
  | 'isEmpty'
  | 'isNotEmpty';

export interface FilterCondition {
  id: string;
  field: string;
  op: FilterOperator;
  value: unknown;
  /** Optional secondary bound used for 'between' ranges */
  valueTo?: unknown;
}

export interface FilterGroup {
  combinator: 'and' | 'or';
  conditions: FilterCondition[];
  groups?: FilterGroup[];
}

export type PredefinedFilterType =
  | 'select'
  | 'multi-select'
  | 'chips'
  | 'date'
  | 'date-range'
  | 'number-range'
  | 'boolean'
  | 'text'
  | 'preset';

export interface PredefinedFilterConfig {
  id: string;
  field: string;
  label: string;
  type: PredefinedFilterType;
  placeholder?: string;
  options?: ColumnFilterOption[];
  /** Automatically extract distinct options from current dataset when options is omitted */
  autoOptionsFromData?: boolean;
  op?: FilterOperator;
  defaultValue?: unknown;
  /** Custom rules applied when type === 'preset' and toggled active */
  presetConditions?: FilterCondition[];
  /** Render quick filter as a compact clickable dropdown pill (default) or inline strip */
  presentation?: 'dropdown' | 'inline';
  colSpan?: number;
  /** Conditionally show this filter only when predicate returns true against active/draft filter values */
  visibleWhen?: (activeValues: Record<string, unknown>) => boolean;
  /** Parent filter id(s) whose active values scope this filter's selectable options from rows */
  dependsOn?: string | string[];
  /** Clear stored filter value automatically if hidden by visibleWhen (default true) */
  clearOnHide?: boolean;
}

export interface SortSpec {
  id: string;
  desc: boolean;
}

export type TableDensity = 'compact' | 'normal' | 'relaxed';

export interface TableLoadingConfig {
  /** Initial loading state for tables whose data is fetched outside the component. */
  initial?: boolean;
  /** Number of placeholder rows to keep visible while loading (default: current page size). */
  rows?: number;
  /** Screen-reader announcement while results are being fetched. */
  announcement?: string;
}

export type TableBulkActionsPlacement = 'top' | 'floating-bottom' | 'both' | 'none';

export interface TableBulkAction {
  id: string;
  label: string;
  intent?: 'neutral' | 'primary' | 'danger';
}

export interface TableRowDetailItem {
  label: string;
  value: string;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
}

export interface TableRowDetail {
  title?: string;
  subtitle?: string;
  items: TableRowDetailItem[];
}

export interface SavedTableView {
  id: string;
  name: string;
  pinned?: boolean;
  shared?: boolean;
  visibleColumnIds: string[];
  columnOrder: string[];
  pinnedLeftIds: string[];
  pinnedRightIds: string[];
  actionsPinnedRight?: boolean;
  columnWidths?: Record<string, number>;
  filters: FilterGroup;
  quickFilters?: Record<string, unknown>;
  sort: SortSpec[];
  groupBy?: string | null;
}

export interface TablePreferencesState {
  visibleColumnIds: string[];
  columnOrder: string[];
  pinnedLeftIds: string[];
  pinnedRightIds: string[];
  actionsPinnedRight?: boolean;
  columnWidths?: Record<string, number>;
  pageSize: number;
  sort: SortSpec[];
  density?: TableDensity;
  savedViews?: SavedTableView[];
}

export interface TableSchema<TRow = Record<string, unknown>> {
  id: string;
  schemaVersion?: string;
  title?: string;
  subtitle?: string;
  mode: 'fe' | 'be' | 'hybrid';
  rowKey?: string;
  columns: ColumnSchema<TRow>[];
  data?: TRow[];
  endpoint?: string;
  /** Skeleton presentation and initial state for asynchronous table data. */
  loading?: TableLoadingConfig;
  paginationMode?: 'numbered' | 'cursor' | 'infinite' | 'compact';
  pageSize?: number;
  /** Places the row-count selector in the toolbar, pagination footer, both, or hides it. */
  pageSizeControlPosition?: 'toolbar' | 'pagination' | 'both' | 'hidden';
  /** Optional search placeholder tailored to the list's searchable fields. */
  searchPlaceholder?: string;
  /** Compact full-width list toolbar used by dense directory pages. */
  toolbarLayout?: 'standard' | 'compact-list';
  /** Checkbox appearance scoped to this table, including row and select-all controls. */
  checkboxAppearance?: { checkedColor?: string; markColor?: string; surfaceColor?: string; borderColor?: string; sizePx?: number; radiusPx?: number };
  /** Built-ins: page-size, filters, refresh, export, columns; custom action IDs share this order. */
  toolbarItemOrder?: string[];
  /** Keep these controls visible below 1080px; secondary controls move into More. Opt-in. */
  toolbarPrimaryItems?: string[];
  /** A small numbered pager without jump, first or last controls. */
  paginationAppearance?: 'standard' | 'minimal';
  /** Optional scroll viewport height for sticky header/footer ledger and infinite-scroll tables */
  maxBodyHeight?: number | string;
  /** When paginationMode is 'infinite', automatically load next batch as the bottom sentinel enters view (default true) */
  enableInfiniteAutoLoad?: boolean;
  /** Render a summary tfoot row when any visible column defines aggregate (default true) */
  enableTotalsFooter?: boolean;
  enableColumnChooser?: boolean;
  columnChooserLabel?: string;
  enableColumnReorder?: boolean;
  /** Developer-allowed drag-to-resize on column header edges (default false) */
  enableColumnResize?: boolean;
  /** Render crisp vertical cell borders splitting every column (default false) */
  enableColumnBorders?: boolean;
  /** Alternate row background tinting ("zebra" / zig-zag rows) across data rows (default false) */
  enableStripedRows?: boolean;
  /** Allow users to pin/unpin columns left or right interactively from headers & Column Chooser (default true) */
  enableColumnPinning?: boolean;
  /** Developer shortcut to automatically pin the first N permitted columns to the left edge */
  pinFirstColumns?: number;
  /** Developer option to fix the Actions column permanently on the right edge */
  pinActionsColumn?: boolean;
  enableHeaderFilters?: boolean;
  defaultShowHeaderFilterRow?: boolean;
  enableFilterBuilder?: boolean;
  /** Lets developers choose normal predefined filters, advanced filter builder, header filters, both, all, or none */
  filterMode?: 'predefined' | 'builder' | 'header' | 'both' | 'all' | 'none';
  /** Render predefined filters as individual dropdown pills (default), a single unified Filter modal button (like ERP toolbars), or both */
  filterBarLayout?: 'pills' | 'modal' | 'both';
  /** Custom label for the unified filter modal button (default 'Filter') */
  unifiedFilterLabel?: string;
  predefinedFilters?: PredefinedFilterConfig[];
  enableSavedViews?: boolean;
  /** Sync search, predefined filters, header filters, sort & page to URL query params (default true) */
  syncUrlParams?: boolean;
  /** Developer-chosen persistence mode for filters, sort, search & page ('url' | 'state' | 'hybrid') */
  stateSync?: 'url' | 'state' | 'hybrid';
  /** Optional prefix when multiple independent tables share the same view URL */
  urlParamPrefix?: string;
  /** Persistence mode for column order, visibility, pinning, density & saved views (default 'fe') */
  persistence?: 'fe' | 'be' | 'hybrid' | 'none';
  onSavePreferences?: (tableId: string, prefs: TablePreferencesState) => Promise<void> | void;
  onLoadPreferences?: (
    tableId: string
  ) => Promise<Partial<TablePreferencesState> | null> | Partial<TablePreferencesState> | null;
  enableExport?: boolean;
  enableRowSelection?: boolean;
  /** Multi-select bulk actions UI placement: floating bottom-middle dock (default), top bar, both, or hidden */
  bulkActionsPlacement?: TableBulkActionsPlacement;
  /** Show 'Select all matching' helper in bulk selection bar when filtered dataset exceeds current page (default true) */
  enableSelectAllFiltered?: boolean;
  /** Noun used in selection copy, e.g. 'transactions' or 'invoices' */
  itemNoun?: string;
  /** Allows scoping free-text search to a single field (renders a scope selector next to the search box) */
  searchScope?: Array<{ id: string; label: string }>;
  /** Shows Compact / Normal / Relaxed density switch in the table toolbar */
  enableDensityToggle?: boolean;
  defaultDensity?: TableDensity;
  /** Renders an expandable chevron per row; pair with rowDetail to supply the panel content */
  enableRowExpansion?: boolean;
  rowDetail?: (row: TRow) => TableRowDetail | null;
  /** Actions shown in the bulk-selection strip (Batch Approve, Flag, Delete, …) */
  bulkActions?: TableBulkAction[];
  /** Developer-selected small-screen rendering. 'cards' renders stacked records; 'table' keeps a horizontally scrollable semantic table. Defaults to 'cards' for compatibility with enableMobileCards. */
  responsiveLayout?: 'cards' | 'table';
  /** Container-width threshold in CSS pixels for the responsive layout (default 560). */
  mobileBreakpointPx?: number;
  /** @deprecated Use responsiveLayout: 'table' | 'cards'. */
  enableMobileCards?: boolean;
  /** Live toggle to blur/mask any column flagged with privacySensitive: true */
  privacyMasked?: boolean;
  virtualizeThreshold?: number;
  groupBy?: string | null;
  treeChildrenKey?: string;
  expandableRowFormId?: string;
  /** Controls whether rowActions render as labeled buttons or compact icon buttons (eye/pencil/trash) */
  rowActionsLayout?: 'buttons' | 'icons';
  /** Optional extra toolbar action buttons shown alongside Export / Columns (e.g., Refresh, Merge, + Add) */
  toolbarActions?: Array<{
    id: string;
    label: string;
    icon?: 'refresh' | 'add' | 'merge' | 'history' | 'columns' | 'upload' | 'users' | 'filter' | 'custom';
    variant?: 'solid' | 'outline' | 'soft' | 'ghost';
    intent?: 'neutral' | 'primary' | 'danger';
  }>;
  rowActions?: Array<{
    id: string;
    label: string;
    icon?: 'view' | 'edit' | 'delete' | 'mail' | 'document' | 'custom';
    intent?: 'neutral' | 'primary' | 'danger';
    actionType: 'open-drawer' | 'open-modal' | 'confirm-delete' | 'custom';
    formSchemaId?: string;
    visibleWhen?: ConditionRule;
    permissions?: PermissionRule;
  }>;
}

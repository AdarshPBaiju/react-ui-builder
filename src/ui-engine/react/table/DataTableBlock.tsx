import { Children, isValidElement, Fragment, memo, startTransition, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Bookmark,
  BookmarkPlus,
  Check,
  ClipboardCopy,
  ChevronDown,
  ChevronRight,
  Columns3,
  Download,
  Eye,
  Filter,
  GitMerge,
  GripVertical,
  History,
  Inbox,
  Mail,
  FileText,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  UsersRound,
  X,
} from 'lucide-react';
import type {
  ColumnSchema,
  FilterOperator,
  PredefinedFilterConfig,
  SavedTableView,
  TableBulkActionsPlacement,
  TableDensity,
  TablePreferencesState,
  TableSchema,
} from '../../core/schemas/table.schema';
import { TableStore } from '../../core/engines/table-engine/table-store';
import {
  buildTableUrlQueryUpdates,
  parseTableUrlParams,
  updateUrlQueryParams,
} from '../../core/engines/table-engine/url-params';
import { formatCurrencyValue } from '../../core/engines/intl-engine/intl';
import { applyIdMask } from '../../core/engines/rule-engine/masking-engine';
import { resolveTemporalDisplay, type UtcDisplayMode } from '../../core/engines/temporal-engine/calendar-math';
import { useContainerWidth } from '../hooks/useFormEngine';
import { useI18n } from '../hooks/useI18n';
import { useEngine } from '../providers/EngineProvider';
import type { StateSyncMode } from '../../core/engines/control-engine/types';
import { useUIControl } from '../providers/UIControlProvider';
import { AnchoredPopover, isInsideFloatingPanel } from '../primitives/AnchoredPopover';
import { Badge } from '../primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../primitives/Button';
import { EngineCheckbox, EngineInput, EngineNumberInput } from '../primitives/EngineInput';
import { StyledSelect } from '../primitives/StyledSelect';
import { CopyableText } from '../primitives/NavigationPrimitives';
import { Pagination } from '../primitives/Pagination';
import { ChartSparkline } from '../../plugins/charts/chart-js';
import { ColumnChooser } from './ColumnChooser';
import {
  FilterBuilder,
  FilterDateInput,
  PredefinedQuickFiltersBar,
  UnifiedFilterModalTrigger,
} from './FilterBuilder';

function safeReadFeTablePrefs(tableId: string): Partial<TablePreferencesState> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage?.getItem?.(`uie_table_prefs_${tableId}`);
    return raw ? (JSON.parse(raw) as Partial<TablePreferencesState>) : null;
  } catch {
    return null;
  }
}

function safeWriteFeTablePrefs(tableId: string, prefs: TablePreferencesState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem?.(`uie_table_prefs_${tableId}`, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota/sandbox errors
  }
}

const DETAIL_TONE_CLASSES: Record<string, string> = {
  default: 'text-[var(--uie-text-primary)]',
  primary: 'text-[var(--uie-accent-primary)]',
  success: 'text-[var(--uie-success)]',
  warning: 'text-[var(--uie-warning)]',
  danger: 'text-[var(--uie-danger)]',
};

/**
 * Scalable Saved Views Manager:
 * - 0 views: compact `+ Save View` button
 * - 1..2 views: crisp toggleable chips + `+ Save View`
 * - 3+ views (e.g. 25+ views): collapses cleanly into a single searchable `Saved Views (N) ▾` dropdown popover
 *   so toolbar actions never get pushed down or cluttered.
 */
const SavedViewsControl: React.FC<{
  savedViews: SavedTableView[];
  activeViewId: string | null;
  onApplyView: (viewId: string) => void;
  onSaveView: (name?: string) => void;
  onDeleteView: (viewId: string) => void;
  onClearViews: () => void;
}> = memo(({ savedViews, activeViewId, onApplyView, onSaveView, onDeleteView, onClearViews }) => {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [viewQuery, setViewQuery] = useState('');
  const [newName, setNewName] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const activeView = useMemo(
    () => savedViews.find((v) => v.id === activeViewId) ?? null,
    [savedViews, activeViewId]
  );

  const filteredViews = useMemo(() => {
    const q = viewQuery.trim().toLowerCase();
    if (!q) return savedViews;
    return savedViews.filter((v) => v.name.toLowerCase().includes(q));
  }, [savedViews, viewQuery]);

  useEffect(() => {
    if (!open) {
      setViewQuery('');
      return;
    }
    if (savedViews.length > 4) {
      const id = requestAnimationFrame(() => searchRef.current?.focus());
      return () => cancelAnimationFrame(id);
    }
  }, [open, savedViews.length]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!triggerRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const inlineMode = savedViews.length <= 2;

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0">
      {inlineMode ? (
        savedViews.map((v) => {
          const isActive = v.id === activeViewId;
          return (
            <div key={v.id} className="inline-flex items-center">
              <Button
                size="xs"
                variant={isActive ? 'soft' : 'outline'}
                intent={isActive ? 'primary' : 'neutral'}
                onClick={() => onApplyView(v.id)}
              >
                {v.name}
              </Button>
            </div>
          );
        })
      ) : (
        <div className="relative inline-flex">
          <EngineButton
            ref={triggerRef}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={`${t('table.savedViews')} (${savedViews.length})`}
            onClick={() => setOpen((o) => !o)}
            className={`h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[var(--uie-radius-sm)] border text-xs font-medium transition-colors ${
              activeView || open
                ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 shrink-0" />
            <span className="max-w-[130px] truncate">
              {activeView ? activeView.name : t('table.savedViews')}
            </span>
            <span className="px-1.5 py-0.2 rounded-full bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] font-mono text-[10px] tabular-nums">
              {savedViews.length}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 opacity-75 transition-transform duration-150 ${
                open ? 'rotate-180' : ''
              }`}
            />
          </EngineButton>

          <AnchoredPopover
            open={open}
            anchorRef={triggerRef}
            align="end"
            minWidthPx={300}
            maxHeight={420}
            gap={6}
            scroll={false}
            role="dialog"
            aria-label={`${t('table.savedViews')} menu`}
            className="uie-dropdown-panel w-80 flex flex-col p-0 overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] shrink-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--uie-text-primary)]">
                <Bookmark className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />
                <span>{t('table.savedViews')}</span>
                <span className="px-1.5 py-0.2 rounded-full bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-mono text-[10px] tabular-nums">
                  {savedViews.length}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {savedViews.length > 1 && (
                  <EngineButton
                    onClick={() => {
                      onClearViews();
                      setOpen(false);
                    }}
                    className="text-[11px] font-semibold text-[var(--uie-danger)] hover:underline"
                  >
                    {t('table.clearAllViews')}
                  </EngineButton>
                )}
                <EngineButton
                  aria-label="Close saved views"
                  onClick={() => setOpen(false)}
                  className="p-0.5 rounded-[var(--uie-radius-sm)] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]"
                >
                  <X className="w-3.5 h-3.5" />
                </EngineButton>
              </div>
            </div>

            {savedViews.length > 4 && (
              <div className="px-3 pt-2.5 shrink-0">
                <EngineInput
                  ref={searchRef}
                  size="sm"
                  type="text"
                  value={viewQuery}
                  clearable
                  onClear={() => setViewQuery('')}
                  leadingIcon={<Search className="w-3.5 h-3.5" />}
                  onChange={(e) => setViewQuery(e.target.value)}
                  placeholder={t('table.searchViews')}
                  className="text-xs"
                />
              </div>
            )}

            <div className="uie-scroll-thin min-h-0 max-h-56 flex-1 overflow-y-auto px-3 py-2 space-y-1">
              {filteredViews.length === 0 ? (
                <div className="py-4 text-center text-[11px] text-[var(--uie-text-muted)]">
                  {t('table.noSavedViews')}
                </div>
              ) : (
                filteredViews.map((v) => {
                  const isActive = v.id === activeViewId;
                  const quickCnt = v.quickFilters ? Object.keys(v.quickFilters).length : 0;
                  const ruleCnt = (v.filters?.conditions?.length ?? 0) + quickCnt;
                  return (
                    <div
                      key={v.id}
                      className={`group flex items-center justify-between gap-2 px-2 py-1.5 rounded-[var(--uie-radius-sm)] transition-colors ${
                        isActive
                          ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                          : 'hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-primary)]'
                      }`}
                    >
                      <EngineButton
                        onClick={() => {
                          onApplyView(v.id);
                          setOpen(false);
                        }}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left"
                      >
                        <span className="w-3.5 h-3.5 inline-flex items-center justify-center shrink-0">
                          {isActive && <Check className="w-3.5 h-3.5 text-[var(--uie-accent-primary)]" />}
                        </span>
                        <span className={`truncate text-xs ${isActive ? 'font-semibold' : 'font-medium'}`}>
                          {v.name}
                        </span>
                      </EngineButton>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="px-1.5 py-0.2 rounded bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)] font-mono text-[10px] tabular-nums">
                          {v.visibleColumnIds.length}c{ruleCnt > 0 ? ` · ${ruleCnt}f` : ''}
                        </span>
                        <EngineButton
                          aria-label={`Delete ${v.name}`}
                          title={`Delete ${v.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteView(v.id);
                          }}
                          className="p-1 rounded-[var(--uie-radius-sm)] text-[var(--uie-text-muted)] hover:text-[var(--uie-danger)] hover:bg-[var(--uie-danger-soft)] transition-colors"
                        >
                          <Trash2 className="w-3 h-3" />
                        </EngineButton>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form
              className="flex items-center gap-1.5 px-3 py-2.5 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/35 shrink-0"
              onSubmit={(e) => {
                e.preventDefault();
                onSaveView(newName.trim() || undefined);
                setNewName('');
              }}
            >
              <EngineInput
                size="xs"
                type="text"
                value={newName}
                clearable
                onClear={() => setNewName('')}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={t('table.viewNamePlaceholder')}
                wrapperClassName="flex-1 min-w-0"
              />
              <Button size="xs" type="submit" leftIcon={<BookmarkPlus className="w-3 h-3" />}>
                {t('table.saveView')}
              </Button>
            </form>
          </AnchoredPopover>
        </div>
      )}

      <Button
        size="sm"
        variant="ghost"
        intent="neutral"
        leftIcon={<BookmarkPlus className="w-3.5 h-3.5" />}
        onClick={() => onSaveView(`View ${savedViews.length + 1}`)}
      >
        {t('table.saveView')}
      </Button>
    </div>
  );
});
SavedViewsControl.displayName = 'SavedViewsControl';

interface PinGeometry {
  hasLeftPinned: boolean;
  expandStickyLeft: number;
  leftOffsets: Record<string, number>;
  rightOffsets: Record<string, number>;
  lastLeftPinnedId?: string;
  firstRightPinnedId?: string;
  actionsPinnedRight: boolean;
  rightPinnedCount: number;
}

interface MemoizedDataRowProps<TRow extends Record<string, unknown>> {
  id: string;
  row: TRow;
  rowIndex: number;
  visibleCols: ColumnSchema<TRow>[];
  columnWidths: Record<string, number>;
  enableColumnBorders?: boolean;
  enableStripedRows?: boolean;
  enableRowSelection?: boolean;
  canExpand: boolean;
  selected: boolean;
  expanded: boolean;
  cellPad: string;
  columnCount: number;
  pinGeometry: PinGeometry;
  rowActions?: TableSchema<TRow>['rowActions'];
  rowActionsLayout?: TableSchema<TRow>['rowActionsLayout'];
  rowDetail?: TableSchema<TRow>['rowDetail'];
  checkboxAppearance?: TableSchema<TRow>['checkboxAppearance'];
  renderCell: (col: ColumnSchema<TRow>, row: TRow) => React.ReactNode;
  onToggleSelect: (rowId: string) => void;
  onToggleExpand: (rowId: string) => void;
  onRowAction?: (actionId: string, row: TRow, rowIndex: number) => void;
}

const DataTableDesktopRow = memo(function DataTableDesktopRow<TRow extends Record<string, unknown>>({
  id,
  row,
  rowIndex,
  visibleCols,
  columnWidths,
  enableColumnBorders,
  enableStripedRows,
  enableRowSelection,
  canExpand,
  selected,
  expanded,
  cellPad,
  columnCount,
  pinGeometry,
  rowActions,
  rowActionsLayout,
  rowDetail,
  checkboxAppearance,
  renderCell,
  onToggleSelect,
  onToggleExpand,
  onRowAction,
}: MemoizedDataRowProps<TRow>) {
  const detail = canExpand && expanded ? rowDetail?.(row) ?? null : null;
  const isOddStripe = Boolean(enableStripedRows && rowIndex % 2 === 1);
  const stickyBodyBg = selected
    ? 'bg-[var(--uie-bg-elevated)]'
    : isOddStripe
      ? 'bg-[var(--uie-bg-subtle)]'
      : 'bg-[var(--uie-bg-surface)]';
  const hasActionsCol = Boolean(rowActions && rowActions.length > 0);
  return (
    <Fragment>
      <tr
        data-striped={enableStripedRows ? (isOddStripe ? 'odd' : 'even') : undefined}
        className={`border-b border-[var(--uie-border-subtle)] hover:bg-[var(--uie-accent-soft)]/25 transition-colors ${
          selected
            ? 'bg-[var(--uie-accent-soft)]/45'
            : isOddStripe
              ? 'bg-[var(--uie-bg-subtle)]/65'
              : ''
        }`}
      >
        {enableRowSelection && (
          <td
            data-pinned={pinGeometry.hasLeftPinned ? 'left' : undefined}
            style={
              pinGeometry.hasLeftPinned
                ? {
                    position: 'sticky',
                    left: '0px',
                    zIndex: 14,
                    ...(selected ? { boxShadow: 'inset 3px 0 0 var(--uie-accent-primary)' } : undefined),
                  }
                : selected
                  ? { boxShadow: 'inset 3px 0 0 var(--uie-accent-primary)' }
                  : undefined
            }
            className={`${cellPad} text-center ${
              pinGeometry.hasLeftPinned ? stickyBodyBg : ''
            } ${enableColumnBorders ? 'border-r border-[var(--uie-border-default)]' : ''}`}
          >
            <div className="inline-flex items-center justify-center">
              <EngineCheckbox
                checked={selected}
                ariaLabel={`Select row ${id}`}
                onChange={() => onToggleSelect(id)}
                appearance={checkboxAppearance}
              />
            </div>
          </td>
        )}
        {canExpand && (
          <td
            data-pinned={pinGeometry.hasLeftPinned ? 'left' : undefined}
            style={
              pinGeometry.hasLeftPinned
                ? { position: 'sticky', left: `${pinGeometry.expandStickyLeft}px`, zIndex: 14 }
                : undefined
            }
            className={`${cellPad} text-center ${
              pinGeometry.hasLeftPinned ? stickyBodyBg : ''
            } ${enableColumnBorders ? 'border-r border-[var(--uie-border-default)]' : ''}`}
          >
            <EngineButton
              aria-label={expanded ? 'Collapse row details' : 'Expand row details'}
              aria-expanded={expanded}
              onClick={() => onToggleExpand(id)}
              className="text-[var(--uie-text-muted)] hover:text-[var(--uie-accent-primary)]"
            >
              {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </EngineButton>
          </td>
        )}
        {visibleCols.map((col, colIdx) => {
          const isLeft = col.id in pinGeometry.leftOffsets;
          const isRight = col.id in pinGeometry.rightOffsets;
          const isLastLeft = col.id === pinGeometry.lastLeftPinnedId;
          const isFirstRight = col.id === pinGeometry.firstRightPinnedId;
          const customW = columnWidths[col.id];
          const widthStyle: React.CSSProperties | undefined = customW
            ? { width: `${customW}px`, minWidth: `${customW}px`, maxWidth: `${customW}px` }
            : col.width
              ? { width: `${col.width}px`, minWidth: col.minWidth ? `${col.minWidth}px` : undefined }
              : col.minWidth
                ? { minWidth: `${col.minWidth}px` }
                : undefined;
          const pinStyle: React.CSSProperties | undefined = isLeft
            ? { position: 'sticky', left: `${pinGeometry.leftOffsets[col.id]}px`, zIndex: 14, ...widthStyle }
            : isRight
              ? { position: 'sticky', right: `${pinGeometry.rightOffsets[col.id]}px`, zIndex: 14, ...widthStyle }
              : widthStyle;

          const alignCls =
            col.align === 'right'
              ? 'text-right'
              : col.align === 'center'
                ? 'text-center'
                : 'text-left';
          const isLastCell = colIdx === visibleCols.length - 1 && !hasActionsCol;
          const splitBorderCls =
            enableColumnBorders && !isLastLeft && !isLastCell
              ? 'border-r border-[var(--uie-border-default)]'
              : '';

          return (
            <td
              key={col.id}
              data-column-id={col.id}
              data-pinned={isLeft ? 'left' : isRight ? 'right' : undefined}
              style={pinStyle}
              className={`${cellPad} ${alignCls} text-[var(--uie-text-primary)] ${
                isLeft || isRight ? stickyBodyBg : ''
              } ${
                isLastLeft
                  ? 'border-r border-[var(--uie-border-default)] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]'
                  : splitBorderCls
              } ${
                isFirstRight
                  ? 'border-l border-[var(--uie-border-default)] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)]'
                  : ''
              }`}
            >
              {renderCell(col, row)}
            </td>
          );
        })}
        {rowActions && rowActions.length > 0 && (
          <td
            data-pinned={pinGeometry.actionsPinnedRight ? 'right' : undefined}
            style={
              pinGeometry.actionsPinnedRight
                ? { position: 'sticky', right: '0px', zIndex: 15 }
                : undefined
            }
            className={`${cellPad} text-right space-x-1 whitespace-nowrap ${
              pinGeometry.actionsPinnedRight
                ? `${stickyBodyBg} ${
                    pinGeometry.rightPinnedCount === 0
                      ? 'border-l border-[var(--uie-border-default)] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)]'
                      : ''
                  }`
                : ''
            }`}
          >
            {rowActions.map((act) => {
              if (rowActionsLayout === 'icons' || act.icon) {
                const iconNode =
                  act.icon === 'edit' ? (
                    <Pencil className="w-3.5 h-3.5" />
                  ) : act.icon === 'mail' ? (
                    <Mail className="w-3.5 h-3.5" />
                  ) : act.icon === 'document' ? (
                    <FileText className="w-3.5 h-3.5" />
                  ) : act.icon === 'delete' || act.intent === 'danger' ? (
                    <Trash2 className="w-3.5 h-3.5" />
                  ) : (
                    <Eye className="w-3.5 h-3.5" />
                  );
                return (
                  <EngineButton
                    key={act.id}
                    aria-label={act.label}
                    title={act.label}
                    onClick={() => onRowAction?.(act.id, row, rowIndex)}
                    className={`p-1.5 rounded-[var(--uie-radius-sm)] transition-colors ${
                      act.intent === 'danger' || act.icon === 'delete'
                        ? 'text-[var(--uie-danger)] hover:bg-[var(--uie-danger-soft)]'
                        : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-accent-primary)] hover:bg-[var(--uie-bg-hover)]'
                    }`}
                  >
                    {iconNode}
                  </EngineButton>
                );
              }
              return (
                <Button
                  key={act.id}
                  size="xs"
                  variant="ghost"
                  intent={act.intent === 'danger' ? 'danger' : 'primary'}
                  onClick={() => onRowAction?.(act.id, row, rowIndex)}
                >
                  {act.label}
                </Button>
              );
            })}
          </td>
        )}
      </tr>
      {detail && (
        <tr className="bg-[var(--uie-bg-subtle)]/60 border-b border-[var(--uie-border-default)]">
          <td colSpan={columnCount} className="p-0">
            <div className="p-3 border-l-4 border-[var(--uie-accent-primary)] bg-[var(--uie-bg-subtle)]/40 space-y-2">
              {(detail.title || detail.subtitle) && (
                <div>
                  {detail.title && (
                    <div className="text-xs font-bold text-[var(--uie-text-primary)]">{detail.title}</div>
                  )}
                  {detail.subtitle && (
                    <div className="text-[10px] font-mono text-[var(--uie-text-muted)]">{detail.subtitle}</div>
                  )}
                </div>
              )}
              <dl className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {detail.items.map((item) => (
                  <div
                    key={item.label}
                    className="p-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]"
                  >
                    <dt className="text-[9px] uppercase tracking-wider font-mono text-[var(--uie-text-muted)]">
                      {item.label}
                    </dt>
                    <dd className={`text-xs font-mono font-semibold ${DETAIL_TONE_CLASSES[item.tone ?? 'default']}`}>
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}) as <TRow extends Record<string, unknown>>(props: MemoizedDataRowProps<TRow>) => React.ReactElement;

/** Sort actual controls, preserving keyboard order as well as visual order. */
function TableToolbarItems({ order = [], primaryItems, availableWidth, children, className }: {
  order?: string[]; primaryItems?: string[]; availableWidth: number;
  children: React.ReactNode; className: string;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const compact = Boolean(primaryItems && availableWidth < 1080);
  const itemId = (item: React.ReactNode) => isValidElement<{ 'data-toolbar-item'?: string }>(item)
    ? item.props['data-toolbar-item'] ?? '' : '';
  const rank = (item: React.ReactNode) => {
    const index = order.indexOf(itemId(item));
    return index < 0 ? order.length : index;
  };
  const items = Children.toArray(children).sort((a, b) => rank(a) - rank(b));
  const secondary = compact ? items.filter(item => !primaryItems!.includes(itemId(item))) : [];
  useEffect(() => { if (!compact) setOpen(false); }, [compact]);
  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => panelRef.current?.querySelector<HTMLElement>('button')?.focus(), 50);
    const dismiss = (event: PointerEvent) => {
      if (!anchorRef.current?.contains(event.target as Node) && !isInsideFloatingPanel(event.target)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        anchorRef.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  return <div className={className}>
    {compact ? items.filter(item => primaryItems!.includes(itemId(item))) : items}
    {secondary.length > 0 && <div ref={anchorRef}>
      <Button size="sm" variant="outline" intent="neutral" aria-expanded={open} aria-haspopup="dialog"
        rightIcon={<ChevronDown className="w-3 h-3" />} onClick={() => setOpen(value => !value)}>More</Button>
      <AnchoredPopover open={open} anchorRef={anchorRef} align="end" maxHeight={400}
        role="dialog" aria-label="More table actions" className="uie-dropdown-panel uie-directory-more">
        <div ref={panelRef}>{secondary}</div>
      </AnchoredPopover>
    </div>}
  </div>;
}

export interface DataTableBlockProps<TRow extends Record<string, unknown> = Record<string, unknown>> {
  schema: TableSchema<TRow>;
  store?: TableStore<TRow>;
  /** Developer choice overriding schema.paginationMode ('numbered' | 'infinite' | 'cursor' | 'compact') */
  paginationMode?: TableSchema<TRow>['paginationMode'];
  /** Override schema.enableColumnBorders: vertical borders splitting columns */
  enableColumnBorders?: boolean;
  /** Override schema.enableStripedRows: alternating zigzag row background colors */
  enableStripedRows?: boolean;
  /** Override schema.enableColumnResize: draggable right-edge header width resizing */
  enableColumnResize?: boolean;
  /** Override schema.bulkActionsPlacement: floating bottom-middle dock (default), top bar, both, or none */
  bulkActionsPlacement?: TableBulkActionsPlacement;
  /** Override URL query param vs pure React state sync ('url' | 'state' | 'hybrid') */
  stateSync?: StateSyncMode;
  onRowAction?: (actionId: string, row: TRow, rowIndex: number) => void;
  onBulkAction?: (actionId: string, selectedIds: string[]) => void;
  onToolbarAction?: (actionId: string) => void;
  onRefresh?: () => void;
  /** Shows skeleton rows while data is loading; overrides schema.loading.initial. */
  isLoading?: boolean;
  /** Opt-in body sizing. Omit to preserve schema.maxBodyHeight and the existing layout. */
  heightMode?: 'content' | 'viewport';
  /** Minimum/maximum complete table frame height in pixels for content sizing. */
  minHeight?: number;
  maxHeight?: number;
  /** Extra viewport space reserved below the table in viewport mode. */
  viewportOffset?: number;
  /** Whether the user can switch between content and available-screen sizing. */
  allowHeightModeSwitch?: boolean;
  /** Optional renderer for applications that want a fully custom mode switch. */
  renderHeightModeControl?: (mode: 'content' | 'viewport', setMode: (mode: 'content' | 'viewport') => void) => React.ReactNode;
  /** Styling hooks for the sizing controls and scroll viewport. */
  heightControlClassName?: string;
  viewportClassName?: string;
}

export function DataTableBlock<TRow extends Record<string, unknown>>({
  schema,
  store: externalStore,
  paginationMode,
  enableColumnBorders,
  enableStripedRows,
  enableColumnResize,
  bulkActionsPlacement,
  stateSync,
  onRowAction,
  onBulkAction,
  onToolbarAction,
  onRefresh,
  isLoading,
  heightMode: controlledHeightMode,
  minHeight = 280,
  maxHeight = 720,
  viewportOffset = 24,
  allowHeightModeSwitch = false,
  renderHeightModeControl,
  heightControlClassName = '',
  viewportClassName = '',
}: DataTableBlockProps<TRow>) {
  const { adapters } = useEngine();
  const { resolved } = useUIControl();
  const { t } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const [heightMode, setHeightMode] = useState<'content' | 'viewport'>(controlledHeightMode ?? 'content');
  const [availableHeight, setAvailableHeight] = useState(0);
  const infiniteSentinelRef = useRef<HTMLDivElement>(null);
  const width = useContainerWidth(containerRef, 960);
  useEffect(() => { if (controlledHeightMode) setHeightMode(controlledHeightMode); }, [controlledHeightMode]);
  useEffect(() => {
    if (controlledHeightMode === undefined && !allowHeightModeSwitch) return;
    const element = containerRef.current;
    if (!element) return;
    let frame = 0;
    const measure = () => {
      const viewport = window.visualViewport?.height ?? window.innerHeight;
      let host = element.parentElement;
      while (host && getComputedStyle(host).overflowY === 'visible') host = host.parentElement;
      const hostTop = host ? Math.max(0, host.getBoundingClientRect().top) : 0;
      setAvailableHeight(Math.max(minHeight, Math.floor(viewport - hostTop - Math.max(0, viewportOffset))));
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    if (element.parentElement) observer.observe(element.parentElement);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    window.visualViewport?.addEventListener('resize', schedule);
    return () => { cancelAnimationFrame(frame); observer.disconnect(); window.removeEventListener('resize', schedule); window.removeEventListener('scroll', schedule, true); window.visualViewport?.removeEventListener('resize', schedule); };
  }, [controlledHeightMode, allowHeightModeSwitch, minHeight, viewportOffset]);

  const effectiveStateSync: StateSyncMode =
    stateSync ??
    schema.stateSync ??
    (schema.syncUrlParams === false
      ? 'state'
      : schema.syncUrlParams === true
        ? 'hybrid'
        : (resolved.navigation?.stateSyncMode ?? 'hybrid'));
  const urlSyncEnabled = effectiveStateSync !== 'state' && typeof window !== 'undefined';

  const effectivePaginationMode = paginationMode ?? schema.paginationMode ?? 'numbered';
  const tableIsLoading = isLoading ?? schema.loading?.initial ?? false;

  const store = useMemo(() => {
    if (externalStore) return externalStore;
    const nextStore = new TableStore<TRow>(schema, adapters.permissions);
    if (urlSyncEnabled) {
      const parsed = parseTableUrlParams(window.location.search, schema);
      if (parsed.hasAnyParam) nextStore.hydrateUrlState(parsed);
    }
    return nextStore;
    // Key store lifecycle strictly on externalStore/schema.id/permissions/urlSyncEnabled so
    // live schema flag or data updates preserve columnWidths, filters, page & selections.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalStore, schema.id, adapters.permissions, urlSyncEnabled]);

  if (!externalStore && store.schema !== schema && store.schema.id === schema.id) {
    store.syncSchema(schema, { emit: false });
  }

  useEffect(() => {
    store.setPaginationMode(paginationMode);
  }, [store, paginationMode]);

  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const permittedCols = useMemo(() => store.getPermittedColumns(), [store]);
  const visibleCols = store.getVisibleColumns();
  const { pageRows, filteredTotal, filteredRows } = store.getProcessedRows(effectivePaginationMode);
  const loadingRowCount = Math.max(1, Math.min(50, Math.floor(schema.loading?.rows ?? snap.pageSize)));
  const loadingAnimationClass = resolved.loading.animation === 'shimmer'
    ? 'uie-skeleton-shimmer'
    : resolved.loading.animation === 'pulse' ? 'uie-skeleton-pulse' : '';
  const loadingAnnouncement = schema.loading?.announcement ?? 'Loading table rows';
  const hasMoreInfiniteRows =
    effectivePaginationMode === 'infinite' && pageRows.length < filteredTotal;
  const hasAggregateColumns = useMemo(
    () => schema.enableTotalsFooter !== false && visibleCols.some((c) => Boolean(c.aggregate)),
    [schema.enableTotalsFooter, visibleCols]
  );
  const columnAggregates = useMemo(
    () => (hasAggregateColumns ? store.getColumnAggregates(filteredRows) : {}),
    [hasAggregateColumns, store, filteredRows]
  );

  useEffect(() => {
    if (
      !hasMoreInfiniteRows ||
      schema.enableInfiniteAutoLoad === false ||
      typeof IntersectionObserver === 'undefined'
    ) {
      return;
    }
    const sentinel = infiniteSentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          store.setPage(snap.page + 1);
        }
      },
      {
        root: schema.maxBodyHeight ? tableScrollRef.current : null,
        rootMargin: '120px',
      }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreInfiniteRows, schema.enableInfiniteAutoLoad, schema.maxBodyHeight, store, snap.page]);
  const [showFilters, setShowFilters] = useState(false);
  const filterBuilderPopoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showFilters) return;
    const onOutside = (e: MouseEvent) => {
      if (!filterBuilderPopoverRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) {
        setShowFilters(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowFilters(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [showFilters]);

  // URL parameter hydration (externalStore + popstate restoration + optimized batched replaceState sync)
  const urlHydratedStoreRef = useRef<TableStore<TRow> | null>(null);
  const urlSyncInitSkippedRef = useRef<TableStore<TRow> | null>(null);
  const prevSearchRef = useRef<string>(snap.search);

  useEffect(() => {
    if (!urlSyncEnabled) return;
    if (urlHydratedStoreRef.current !== store) {
      urlHydratedStoreRef.current = store;
      const parsed = parseTableUrlParams(window.location.search, schema);
      if (parsed.hasAnyParam) {
        store.hydrateUrlState(parsed);
        if (parsed.headerFilters && Object.keys(parsed.headerFilters).length > 0) {
          setShowHeaderFilterRow(true);
        }
      }
    }
    const onPopState = () => {
      const parsed = parseTableUrlParams(window.location.search, schema);
      store.hydrateUrlState(parsed, { resetMissing: true });
      if (parsed.headerFilters && Object.keys(parsed.headerFilters).length > 0) {
        setShowHeaderFilterRow(true);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [urlSyncEnabled, schema, store]);

  useEffect(() => {
    if (!urlSyncEnabled) return;
    if (urlSyncInitSkippedRef.current !== store) {
      urlSyncInitSkippedRef.current = store;
      prevSearchRef.current = snap.search;
      return;
    }
    const commit = () => {
      const updates = buildTableUrlQueryUpdates(
        {
          search: snap.search,
          searchFieldId: snap.searchFieldId,
          quickFilters: snap.quickFilters,
          headerFilters: snap.headerFilters,
          filters: snap.filters,
          sort: snap.sort,
          page: snap.page,
          pageSize: snap.pageSize,
        },
        schema
      );
      updateUrlQueryParams(updates, { historyMode: 'replace' });
    };
    const isTypingSearch = snap.search !== prevSearchRef.current && snap.search !== '';
    prevSearchRef.current = snap.search;
    if (isTypingSearch) {
      const t = window.setTimeout(commit, 140);
      return () => window.clearTimeout(t);
    }
    commit();
  }, [
    urlSyncEnabled,
    schema,
    store,
    snap.search,
    snap.searchFieldId,
    snap.quickFilters,
    snap.headerFilters,
    snap.filters,
    snap.sort,
    snap.page,
    snap.pageSize,
  ]);
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [copiedSelection, setCopiedSelection] = useState(false);
  const [density, setDensity] = useState<TableDensity>(schema.defaultDensity ?? 'normal');
  const [dragColId, setDragColId] = useState<string | null>(null);
  const [dropTargetColId, setDropTargetColId] = useState<string | null>(null);
  const [openHeaderColId, setOpenHeaderColId] = useState<string | null>(null);
  const headerMenuAnchorRef = useRef<HTMLTableCellElement | null>(null);

  const effectiveFilterMode = useMemo(() => {
    if (schema.filterMode) return schema.filterMode;
    const hasPredef = Boolean(schema.predefinedFilters?.length);
    const hasBuilder = schema.enableFilterBuilder !== false;
    if (hasPredef && hasBuilder) return 'both';
    if (hasPredef) return 'predefined';
    if (hasBuilder) return 'builder';
    return 'none';
  }, [schema.filterMode, schema.predefinedFilters, schema.enableFilterBuilder]);

  const [showHeaderFilterRow, setShowHeaderFilterRow] = useState<boolean>(
    () =>
      Boolean(schema.defaultShowHeaderFilterRow) ||
      effectiveFilterMode === 'header' ||
      effectiveFilterMode === 'all' ||
      Object.keys(snap.headerFilters).length > 0
  );

  const persistenceMode = schema.persistence ?? 'fe';
  const prefsHydratedRef = useRef<string | null>(null);

  // Hydrate persisted preferences from FE (localStorage) and/or BE callbacks
  useEffect(() => {
    if (persistenceMode === 'none' || prefsHydratedRef.current === schema.id) return;
    prefsHydratedRef.current = schema.id;
    let alive = true;

    if (persistenceMode === 'fe' || persistenceMode === 'hybrid') {
      const fePrefs = safeReadFeTablePrefs(schema.id);
      if (fePrefs) {
        store.hydratePreferences(fePrefs);
        if (fePrefs.density) setDensity(fePrefs.density);
      }
    }

    const beLoader = schema.onLoadPreferences ?? adapters.tablePreferences?.load;
    if ((persistenceMode === 'be' || persistenceMode === 'hybrid') && beLoader) {
      Promise.resolve(beLoader(schema.id))
        .then((bePrefs) => {
          if (!alive || !bePrefs) return;
          store.hydratePreferences(bePrefs);
          if (bePrefs.density) setDensity(bePrefs.density);
        })
        .catch(() => undefined);
    }

    return () => {
      alive = false;
    };
  }, [persistenceMode, schema.id, schema.onLoadPreferences, adapters.tablePreferences, store]);

  const prefsSignature = useMemo(
    () =>
      JSON.stringify({
        v: snap.visibleColumnIds,
        o: snap.columnOrder,
        pl: snap.pinnedLeftIds,
        pr: snap.pinnedRightIds,
        apr: snap.actionsPinnedRight,
        cw: snap.columnWidths,
        ps: snap.pageSize,
        s: snap.sort,
        d: density,
        sv: snap.savedViews,
      }),
    [
      snap.visibleColumnIds,
      snap.columnOrder,
      snap.pinnedLeftIds,
      snap.pinnedRightIds,
      snap.actionsPinnedRight,
      snap.columnWidths,
      snap.pageSize,
      snap.sort,
      density,
      snap.savedViews,
    ]
  );

  // Save column order, visibility, pinning, page size & saved views to FE and/or BE
  const firstWriteSkippedRef = useRef<string | null>(null);
  useEffect(() => {
    if (persistenceMode === 'none') return;
    if (firstWriteSkippedRef.current !== schema.id) {
      firstWriteSkippedRef.current = schema.id;
      return;
    }
    const payload: TablePreferencesState = {
      ...store.getPreferencesSnapshot(),
      density,
    };
    if (persistenceMode === 'fe' || persistenceMode === 'hybrid') {
      safeWriteFeTablePrefs(schema.id, payload);
    }
    const beSaver = schema.onSavePreferences ?? adapters.tablePreferences?.save;
    if ((persistenceMode === 'be' || persistenceMode === 'hybrid') && beSaver) {
      void beSaver(schema.id, payload);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefsSignature, persistenceMode, schema.id]);

  // Outside click / Escape closes column header popover
  useEffect(() => {
    if (!openHeaderColId) return;
    const onDown = (e: MouseEvent) => {
      if (!isInsideFloatingPanel(e.target) && !headerMenuAnchorRef.current?.contains(e.target as Node)) {
        setOpenHeaderColId(null);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenHeaderColId(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onEsc);
    };
  }, [openHeaderColId]);

  const filterBarLayout = schema.filterBarLayout ?? 'pills';
  const showPredefinedPills =
    Boolean(schema.predefinedFilters?.length) &&
    (effectiveFilterMode === 'predefined' || effectiveFilterMode === 'both' || effectiveFilterMode === 'all') &&
    (filterBarLayout === 'pills' || filterBarLayout === 'both');
  const showUnifiedFilterModal =
    Boolean(schema.predefinedFilters?.length) &&
    (effectiveFilterMode === 'predefined' || effectiveFilterMode === 'both' || effectiveFilterMode === 'all') &&
    (filterBarLayout === 'modal' || filterBarLayout === 'both');
  const showBuilderToggle =
    effectiveFilterMode === 'builder' || effectiveFilterMode === 'both' || effectiveFilterMode === 'all';
  const headerFilteringEnabled =
    schema.enableHeaderFilters !== false && effectiveFilterMode !== 'none';
  const columnReorderEnabled = schema.enableColumnReorder !== false;
  const columnBordersEnabled = Boolean(enableColumnBorders ?? schema.enableColumnBorders);
  const stripedRowsEnabled = Boolean(enableStripedRows ?? schema.enableStripedRows);
  const columnResizeEnabled = Boolean(enableColumnResize ?? schema.enableColumnResize);
  const [resizingColId, setResizingColId] = useState<string | null>(null);
  const resizeCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      resizeCleanupRef.current?.();
    };
  }, []);

  const startColumnResize = useCallback(
    (col: ColumnSchema<TRow>, e: React.MouseEvent<HTMLDivElement>) => {
      if (!columnResizeEnabled || col.resizable === false) return;
      e.preventDefault();
      e.stopPropagation();
      resizeCleanupRef.current?.();
      const thEl = headerCellRefs.current[col.id];
      const startW =
        snap.columnWidths[col.id] ??
        (thEl?.offsetWidth && thEl.offsetWidth > 0 ? thEl.offsetWidth : undefined) ??
        col.width ??
        col.minWidth ??
        160;
      const startX = e.clientX;
      setResizingColId(col.id);

      const onMove = (ev: MouseEvent) => {
        store.setColumnWidth(col.id, startW + (ev.clientX - startX));
      };
      const cleanup = () => {
        setResizingColId(null);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', cleanup);
        resizeCleanupRef.current = null;
      };
      resizeCleanupRef.current = cleanup;
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', cleanup);
    },
    [columnResizeEnabled, snap.columnWidths, store]
  );

  const mobileBreakpoint = Number.isFinite(schema.mobileBreakpointPx)
    ? Math.max(320, schema.mobileBreakpointPx!)
    : 560;
  const mobileLayout = schema.responsiveLayout ?? (schema.enableMobileCards === false ? 'table' : 'cards');
  const isMobileCards = mobileLayout === 'cards' && width < mobileBreakpoint;
  const rowKey = schema.rowKey ?? 'id';

  const canExpand = Boolean(schema.enableRowExpansion && schema.rowDetail);
  const cellPad = density === 'compact' ? 'px-2 py-1.5' : density === 'relaxed' ? 'px-3 py-4' : 'px-3 py-2.5';
  const headPad = density === 'compact' ? 'px-2 py-2' : 'px-3 py-2.5';
  const columnCount =
    visibleCols.length +
    (schema.enableRowSelection ? 1 : 0) +
    (canExpand ? 1 : 0) +
    (schema.rowActions?.length ? 1 : 0);

  const activeFilterDefs = schema.predefinedFilters ?? [];

  const formatChipValue = (def: PredefinedFilterConfig, value: unknown): string => {
    if (def.type === 'number-range') {
      const r = (value ?? {}) as { min?: string; max?: string };
      const money = (v: string) => `$${Number(v).toLocaleString()}`;
      if (r.min && r.max) return `${money(r.min)} – ${money(r.max)}`;
      if (r.min) return `≥ ${money(r.min)}`;
      if (r.max) return `≤ ${money(r.max)}`;
      return '';
    }
    if (def.type === 'date-range') {
      const r = (value ?? {}) as { start?: string; end?: string };
      if (r.start && r.end) return `${r.start} → ${r.end}`;
      return r.start || r.end || '';
    }
    if (Array.isArray(value)) return value.map(String).join(', ');
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    return String(value);
  };

  const activeQuickChips = activeFilterDefs.flatMap((def) => {
    const value = snap.quickFilters[def.id];
    const isEmpty =
      value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0);
    if (isEmpty) return [];
    return [{ id: def.id, label: def.label, text: formatChipValue(def, value) }];
  });

  const selectedIdSet = useMemo(() => new Set(snap.selectedRowIds), [snap.selectedRowIds]);
  const pageRowIds = useMemo(
    () => pageRows.map((row, rIdx) => String(row[rowKey] ?? rIdx)),
    [pageRows, rowKey]
  );
  const allFilteredRowIds = useMemo(
    () => filteredRows.map((row, rIdx) => String(row[rowKey] ?? rIdx)),
    [filteredRows, rowKey]
  );
  const pageAllSelected =
    pageRowIds.length > 0 && pageRowIds.every((id) => selectedIdSet.has(id));
  const allFilteredSelected =
    allFilteredRowIds.length > 0 && allFilteredRowIds.every((id) => selectedIdSet.has(id));

  const effectiveBulkPlacement: TableBulkActionsPlacement =
    bulkActionsPlacement ?? schema.bulkActionsPlacement ?? 'floating-bottom';

  const handleExport = (scope: 'page' | 'selected' = 'page') => {
    const csv = store.exportCsv(scope, rowKey);
    if (typeof Blob === 'undefined' || typeof URL.createObjectURL !== 'function') return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${schema.id}${scope === 'selected' ? '-selected' : ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySelected = async () => {
    const value = store.exportTsv('selected', rowKey);
    try {
      await navigator.clipboard.writeText(value);
      setCopiedSelection(true);
      window.setTimeout(() => setCopiedSelection(false), 1600);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      textarea.remove();
      if (copied) {
        setCopiedSelection(true);
        window.setTimeout(() => setCopiedSelection(false), 1600);
      }
    }
  };

  const renderBulkSelectionBar = (placement: 'top' | 'floating-bottom') => {
    if (snap.selectedRowIds.length === 0) return null;
    const isFloating = placement === 'floating-bottom';
    const actionsList =
      schema.bulkActions && schema.bulkActions.length > 0
        ? schema.bulkActions
        : onBulkAction
          ? [{ id: 'bulk', label: 'Run Bulk Action', intent: 'primary' as const }]
          : [];
    const canSelectAllMatching =
      schema.enableSelectAllFiltered !== false &&
      allFilteredRowIds.length > 0 &&
      !allFilteredSelected;

    return (
      <div
        role="region"
        aria-label="Selected rows bulk actions"
        data-bulk-placement={placement}
        className={
          isFloating
            ? 'fixed bottom-5 left-1/2 -translate-x-1/2 z-40 w-[min(94vw,860px)] sm:w-auto max-w-[94vw] rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-strong)] bg-[var(--uie-bg-elevated)]/95 backdrop-blur-md px-3.5 py-2.5 shadow-[0_18px_42px_-12px_rgba(15,23,42,0.38)] flex flex-wrap items-center justify-between gap-2.5 text-xs animate-[uie-modal-in_160ms_ease-out]'
            : 'flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-[var(--uie-radius-md)] bg-[var(--uie-accent-soft)]/80 border border-[var(--uie-accent-primary)]/45 shadow-[var(--uie-shadow-sm)] text-xs'
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-mono text-[10px] font-bold tabular-nums">
            {snap.selectedRowIds.length}
          </span>
          <span
            className={`font-semibold ${
              isFloating ? 'text-[var(--uie-text-primary)]' : 'text-[var(--uie-accent-primary)]'
            }`}
          >
            {schema.itemNoun ?? 'row(s)'} selected
          </span>
          {allFilteredSelected && allFilteredRowIds.length > 1 ? (
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)]">
              All {filteredTotal}
            </span>
          ) : (
            canSelectAllMatching && (
              <Button
                size="xs"
                variant="ghost"
                intent="primary"
                onClick={() => store.togglePageSelection(allFilteredRowIds, true)}
              >
                Select all ({filteredTotal})
              </Button>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {actionsList.map((act) => (
            <Button
              key={act.id}
              size="xs"
              variant={
                act.intent === 'danger'
                  ? 'outline'
                  : isFloating && act.intent === 'primary'
                    ? 'solid'
                    : 'soft'
              }
              intent={
                act.intent === 'danger'
                  ? 'danger'
                  : act.intent === 'primary'
                    ? 'primary'
                    : 'neutral'
              }
              onClick={() => onBulkAction?.(act.id, snap.selectedRowIds)}
            >
              {act.label}
            </Button>
          ))}
          {schema.enableExport !== false && (
            <Button
              size="xs"
              variant="outline"
              intent="neutral"
              leftIcon={<Download className="w-3 h-3" />}
              onClick={() => handleExport('selected')}
            >
              Export Selected
            </Button>
          )}
          <Button size="xs" variant="outline" intent="neutral" leftIcon={<ClipboardCopy className="w-3 h-3" />} onClick={() => void handleCopySelected()}>
            {copiedSelection ? 'Copied TSV' : 'Copy Selected TSV'}
          </Button>
          {isFloating ? (
            <IconButton
              ariaLabel="Clear selection"
              size="xs"
              variant="ghost"
              intent="neutral"
              icon={<X className="w-3.5 h-3.5" />}
              onClick={() => store.clearSelection()}
            />
          ) : (
            <Button
              size="xs"
              variant="ghost"
              intent="neutral"
              onClick={() => store.clearSelection()}
            >
              Clear
            </Button>
          )}
        </div>
      </div>
    );
  };

  const handleToggleSelectRow = useCallback(
    (rowId: string) => store.toggleRowSelection(rowId),
    [store]
  );
  const handleToggleExpandRow = useCallback(
    (rowId: string) => setExpandedRowId((prev) => (prev === rowId ? null : rowId)),
    []
  );

  const renderCell = useCallback((col: ColumnSchema<TRow>, row: TRow) => {
    const raw = col.accessorFn ? col.accessorFn(row) : row[col.accessorKey ?? col.id];
    const shouldMaskPhi = Boolean(schema.privacyMasked && col.privacySensitive);
    if (col.cellActionId && !shouldMaskPhi) {
      return <EngineButton className="uie-table-cell-action" onClick={() => onRowAction?.(col.cellActionId!, row, pageRows.indexOf(row))}>{String(raw ?? '')}</EngineButton>;
    }
    const phiClass = shouldMaskPhi ? 'blur-[5px] select-none transition-[filter] duration-150' : '';
    const subtext = col.subtextFn
      ? col.subtextFn(row)
      : col.subtextKey
        ? String(row[col.subtextKey] ?? '')
        : undefined;
    const toneClassMap: Record<string, string> = {
      default: 'text-[var(--uie-text-primary)]',
      primary: 'text-[var(--uie-accent-primary)]',
      success: 'text-[var(--uie-success)]',
      warning: 'text-[var(--uie-warning)]',
      danger: 'text-[var(--uie-danger)]',
    };
    const toneClass =
      (col.valueToneMap && toneClassMap[col.valueToneMap[String(raw)] ?? '']) || '';

    const wrapSubtext = (mainNode: React.ReactNode) =>
      subtext ? (
        <div className="flex flex-col leading-tight">
          <div className={toneClass}>{mainNode}</div>
          <span className="text-[10px] font-mono text-[var(--uie-text-muted)] mt-0.5">{subtext}</span>
        </div>
      ) : toneClass ? (
        <span className={toneClass}>{mainNode}</span>
      ) : (
        mainNode
      );

    if (col.format === 'currency') {
      const numVal = Number(raw ?? 0);
      if (col.zeroDisplay !== undefined && (!Number.isFinite(numVal) || numVal === 0)) {
        return wrapSubtext(
          <span className="font-mono tabular-nums text-[var(--uie-text-muted)]">
            {col.zeroDisplay}
          </span>
        );
      }
      return wrapSubtext(
        <span className="font-mono tabular-nums font-medium">
          {formatCurrencyValue(numVal, col.currencyCode ?? 'USD')}
        </span>
      );
    }
    if (col.format === 'percentage') {
      const numVal = Number(raw ?? 0);
      if (col.zeroDisplay !== undefined && (!Number.isFinite(numVal) || numVal === 0)) {
        return wrapSubtext(
          <span className="font-mono tabular-nums text-[var(--uie-text-muted)]">
            {col.zeroDisplay}
          </span>
        );
      }
      return wrapSubtext(<span className="font-mono tabular-nums">{numVal}%</span>);
    }
    if (col.format === 'copyable-code') return wrapSubtext(<CopyableText value={String(raw ?? '')} />);
    if (col.format === 'avatar-text') {
      const labelStr = String(raw ?? '—');
      const avatarVal = col.avatarKey ? String(row[col.avatarKey] ?? '') : labelStr.slice(0, 1).toUpperCase();
      return (
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-mono font-bold text-[11px] inline-flex items-center justify-center shrink-0">
            {avatarVal || '?'}
          </span>
          <div className="flex flex-col leading-tight min-w-0">
            <span className={`font-semibold text-[var(--uie-text-primary)] truncate ${phiClass}`}>{labelStr}</span>
            {subtext && <span className={`text-[10px] font-mono text-[var(--uie-text-muted)] truncate ${phiClass}`}>{subtext}</span>}
          </div>
        </div>
      );
    }
    if (col.format === 'status-dot') {
      const valStr = String(raw ?? '—');
      const dotTone = col.badgeToneMap?.[valStr] ?? 'neutral';
      const dotColor =
        dotTone === 'success'
          ? 'bg-[var(--uie-success)] text-[var(--uie-success)]'
          : dotTone === 'danger'
            ? 'bg-[var(--uie-danger)] text-[var(--uie-danger)]'
            : dotTone === 'warning'
              ? 'bg-[var(--uie-warning)] text-[var(--uie-warning)]'
              : dotTone === 'info'
                ? 'bg-[var(--uie-info)] text-[var(--uie-info)]'
                : 'bg-[var(--uie-text-muted)] text-[var(--uie-text-secondary)]';
      return (
        <span className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-medium ${dotColor.split(' ')[1]}`}>
          <span className={`w-2 h-2 rounded-full ${dotColor.split(' ')[0]}`} />
          <span>{valStr}</span>
        </span>
      );
    }
    if (col.format === 'progress-bar') {
      const pct = Math.min(100, Math.max(0, Number(raw ?? 0)));
      return (
        <div className="flex items-center gap-2 min-w-[90px]">
          <div className="flex-1 h-1.5 rounded-full bg-[var(--uie-bg-subtle)] overflow-hidden">
            <div className="h-full bg-[var(--uie-accent-primary)] rounded-full" style={{ width: `${pct}%` }} />
          </div>
          <span className="font-mono text-[10px] text-[var(--uie-text-muted)]">{pct}%</span>
        </div>
      );
    }
    if (col.format === 'sparkline' && Array.isArray(raw)) {
      const nums = raw.map(Number);
      return (
        <ChartSparkline
          values={nums}
          color="var(--uie-accent-primary)"
          className="w-16 h-4"
          ariaLabel="Trend sparkline"
        />
      );
    }
    if (col.format === 'masked-id') {
      const globalMask = resolved.masking;
      const maskRes = applyIdMask(raw, {
        mode:
          col.masking?.mode && col.masking.mode !== 'inherit'
            ? col.masking.mode
            : globalMask?.defaultMode ?? 'fe',
        strategy: col.masking?.strategy ?? globalMask?.defaultStrategy ?? 'last4',
        maskChar: col.masking?.maskChar ?? globalMask?.maskChar ?? '•',
        showFirst: col.masking?.showFirst,
        showLast: col.masking?.showLast,
        preserveSeparators: col.masking?.preserveSeparators,
      });
      return (
        <span className="inline-flex items-center gap-1.5 font-mono text-xs">
          <span>{maskRes.masked}</span>
          <span className="px-1 rounded text-[9px] uppercase bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)]">
            {maskRes.mode}
          </span>
        </span>
      );
    }
    if (col.format === 'badge') {
      const tone = col.badgeToneMap?.[String(raw)] ?? 'neutral';
      return <Badge tone={tone}>{String(raw ?? '')}</Badge>;
    }
    if (col.format === 'boolean-icon') return raw ? 'Yes' : 'No';
    if (col.format === 'date' || col.format === 'datetime' || col.format === 'time') {
      const colUtcMode: UtcDisplayMode =
        col.utcDisplayMode && col.utcDisplayMode !== 'inherit'
          ? col.utcDisplayMode
          : resolved.temporal.utcDisplayMode ?? 'preserve-be';
      const tz = col.timeZone ?? resolved.temporal.timeZone;
      const res = resolveTemporalDisplay(raw as string | number, {
        mode: colUtcMode,
        targetZone: tz,
        locale: resolved.temporal.locale,
        timeFormat: resolved.temporal.timeFormat,
      });
      return (
        <span
          className="inline-flex items-center gap-1.5 font-mono text-[11px]"
          title={res.isUtcSource ? `Raw: ${res.raw} | Zone: ${res.resolvedZone}` : undefined}
        >
          <span>{res.formatted || '—'}</span>
          {res.isUtcSource && (
            <span className="px-1 py-0.2 rounded bg-[var(--uie-bg-subtle)] text-[9px] text-[var(--uie-text-muted)]">
              {res.wasConverted ? 'Local' : 'BE'}
            </span>
          )}
        </span>
      );
    }
    return wrapSubtext(
      phiClass ? <span className={phiClass}>{String(raw ?? '—')}</span> : String(raw ?? '—')
    );
  }, [onRowAction, pageRows, schema.privacyMasked, resolved.masking, resolved.temporal]);

  const [searchDraft, setSearchDraft] = useState(snap.search);
  useEffect(() => {
    setSearchDraft(snap.search);
  }, [snap.search]);

  const quickCount = Object.keys(snap.quickFilters).length;
  const builderCount = snap.filters.conditions.length;
  const headerFilterCount = Object.keys(snap.headerFilters).length;
  const totalFilterCount = quickCount + builderCount + headerFilterCount + (snap.search ? 1 : 0);

  const distinctValuesByCol = useMemo(() => {
    if (!showHeaderFilterRow && !openHeaderColId) return {};
    const targetCols = showHeaderFilterRow
      ? store.getPermittedColumns()
      : store.getPermittedColumns().filter((c) => c.id === openHeaderColId);
    const map: Record<string, string[]> = {};
    for (const col of targetCols) {
      const key = col.accessorKey ?? col.id;
      const seen = new Set<string>();
      for (const row of snap.rows) {
        const raw = col.accessorFn ? col.accessorFn(row) : row[key];
        if (raw !== undefined && raw !== null && raw !== '') {
          seen.add(String(raw));
          if (seen.size >= 25) break;
        }
      }
      map[col.id] = [...seen];
    }
    return map;
  }, [store, snap.rows, showHeaderFilterRow, openHeaderColId]);

  const columnPinningEnabled = schema.enableColumnPinning !== false;
  const headerCellRefs = useRef<Record<string, HTMLTableCellElement | null>>({});
  const [measuredColWidths, setMeasuredColWidths] = useState<Record<string, number>>({});

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const pinnedSet = new Set([...snap.pinnedLeftIds, ...snap.pinnedRightIds]);
    if (pinnedSet.size === 0 && !snap.actionsPinnedRight) return;
    const updates: Record<string, number> = {};
    let changed = false;
    for (const id of pinnedSet) {
      const w = headerCellRefs.current[id]?.offsetWidth ?? 0;
      if (w > 0 && Math.abs((measuredColWidths[id] ?? 0) - w) > 2) {
        updates[id] = w;
        changed = true;
      }
    }
    if (changed) {
      setMeasuredColWidths((prev) => ({ ...prev, ...updates }));
    }
  }, [snap.pinnedLeftIds, snap.pinnedRightIds, snap.actionsPinnedRight, snap.visibleColumnIds, measuredColWidths]);

  const pinGeometry = useMemo<PinGeometry>(() => {
    const SELECT_W = 40;
    const EXPAND_W = 32;
    const ACTIONS_W =
      headerCellRefs.current.__actions__?.offsetWidth ||
      ((schema.rowActions?.length ?? 0) > 1 ? 128 : 96);

    const leftSet = new Set(snap.pinnedLeftIds);
    const rightSet = new Set(snap.pinnedRightIds);
    const leftCols = visibleCols.filter((c) => leftSet.has(c.id));
    const rightCols = visibleCols.filter((c) => rightSet.has(c.id));
    const hasLeftPinned = leftCols.length > 0;
    const actionsPinnedRight = Boolean(schema.rowActions?.length && snap.actionsPinnedRight);

    const colWidth = (c: ColumnSchema<TRow>) =>
      snap.columnWidths[c.id] || measuredColWidths[c.id] || c.width || c.minWidth || 160;

    const expandStickyLeft = schema.enableRowSelection ? SELECT_W : 0;
    let curLeft = (schema.enableRowSelection ? SELECT_W : 0) + (schema.enableRowExpansion || schema.expandableRowFormId ? EXPAND_W : 0);
    const leftOffsets: Record<string, number> = {};
    for (const c of leftCols) {
      leftOffsets[c.id] = curLeft;
      curLeft += colWidth(c);
    }

    let curRight = actionsPinnedRight ? ACTIONS_W : 0;
    const rightOffsets: Record<string, number> = {};
    for (let i = rightCols.length - 1; i >= 0; i--) {
      const c = rightCols[i];
      rightOffsets[c.id] = curRight;
      curRight += colWidth(c);
    }

    return {
      hasLeftPinned,
      expandStickyLeft,
      leftOffsets,
      rightOffsets,
      lastLeftPinnedId: leftCols[leftCols.length - 1]?.id,
      firstRightPinnedId: rightCols[0]?.id,
      actionsPinnedRight,
      rightPinnedCount: rightCols.length,
    };
  }, [
    visibleCols,
    snap.pinnedLeftIds,
    snap.pinnedRightIds,
    snap.actionsPinnedRight,
    snap.columnWidths,
    schema.enableRowSelection,
    schema.enableRowExpansion,
    schema.expandableRowFormId,
    schema.rowActions,
    measuredColWidths,
  ]);

  const activeHeaderCol: ColumnSchema<TRow> | undefined = openHeaderColId
    ? visibleCols.find((c) => c.id === openHeaderColId)
    : undefined;

  return (
    <div ref={containerRef} data-toolbar-layout={schema.toolbarLayout} className="min-w-0 space-y-3" data-table-height-mode={controlledHeightMode ?? (allowHeightModeSwitch ? heightMode : undefined)}>
      {/* Primary Toolbar */}
      <div className={schema.toolbarLayout === 'compact-list'
        ? 'uie-directory-toolbar'
        : 'grid min-w-0 grid-cols-1 items-start gap-2.5 xl:grid-cols-[minmax(0,1fr)_auto]'}>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {schema.searchScope && schema.searchScope.length > 0 ? (
            <div className={`uie-input-base uie-input-sm uie-input-${resolved.forms.inputVariant} uie-input-group flex min-w-0 max-w-full flex-1 basis-[280px] items-stretch !p-0`}>
              <span className="uie-input-affix shrink-0">
                <Search className="w-3.5 h-3.5" />
              </span>
              <StyledSelect
                ariaLabel="Search scope"
                size="xs"
                value={snap.searchFieldId ?? ''}
                onChange={(v) => store.setSearchField(v || null)}
                className="w-32 border-r border-[var(--uie-border-subtle)]"
                options={[
                  { value: '', label: t('table.allFields') },
                  ...schema.searchScope.map((f) => ({ value: f.id, label: f.label })),
                ]}
              />
              <EngineInput
                size="sm"
                type="search"
                value={searchDraft}
                clearable
                onClear={() => {
                  setSearchDraft('');
                  startTransition(() => store.setSearch(''));
                }}
                onChange={(e) => {
                  const next = e.target.value;
                  setSearchDraft(next);
                  startTransition(() => store.setSearch(next));
                }}
                placeholder={schema.searchPlaceholder ?? t('table.search', { title: schema.title ?? 'records' })}
                wrapperClassName="!border-0 !bg-transparent flex-1 min-w-0 !rounded-none"
                className="text-xs"
              />
            </div>
          ) : (
            <EngineInput
              size="sm"
              type="search"
              value={searchDraft}
              clearable
              onClear={() => {
                setSearchDraft('');
                startTransition(() => store.setSearch(''));
              }}
              leadingIcon={<Search className="w-3.5 h-3.5" />}
              onChange={(e) => {
                const next = e.target.value;
                setSearchDraft(next);
                startTransition(() => store.setSearch(next));
              }}
              placeholder={schema.searchPlaceholder ?? t('table.search', { title: schema.title ?? 'records' })}
              wrapperClassName={schema.toolbarLayout === 'compact-list'
                ? 'uie-directory-search'
                : 'min-w-0 max-w-full flex-1 basis-[220px] xl:max-w-md'}
              className="text-xs"
            />
          )}
          {showBuilderToggle && (
            <div ref={filterBuilderPopoverRef} className="relative">
              <Button
                size="sm"
                variant={showFilters || builderCount > 0 ? 'soft' : 'outline'}
                intent={builderCount > 0 ? 'primary' : 'neutral'}
                leftIcon={<Filter className="w-3.5 h-3.5" />}
                rightIcon={<ChevronDown className={`w-3.5 h-3.5 transition-transform ${showFilters ? 'rotate-180' : ''}`} />}
                onClick={() => setShowFilters((s) => !s)}
              >
                {t('table.filterBuilder')} {builderCount > 0 ? `(${builderCount})` : ''}
              </Button>
              <AnchoredPopover
                open={showFilters}
                anchorRef={filterBuilderPopoverRef}
                align="start"
                minWidthPx={520}
                maxHeight={420}
                role="dialog"
                aria-label="Filter Builder dropdown"
                className="uie-dropdown-panel w-[min(640px,92vw)] p-3.5"
              >
                <FilterBuilder
                  columns={permittedCols}
                  filters={snap.filters}
                  rows={snap.rows}
                  onChange={(next) => store.setFilters(next)}
                  onClose={() => setShowFilters(false)}
                />
              </AnchoredPopover>
            </div>
          )}
          {headerFilteringEnabled && (
            <Button
              size="sm"
              variant={showHeaderFilterRow || headerFilterCount > 0 ? 'soft' : 'outline'}
              intent={headerFilterCount > 0 ? 'primary' : 'neutral'}
              leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
              onClick={() => setShowHeaderFilterRow((s) => !s)}
            >
              {t('table.columnFilters')} {headerFilterCount > 0 ? `(${headerFilterCount})` : ''}
            </Button>
          )}
          {totalFilterCount > 0 && (
            <Button
              size="xs"
              variant="ghost"
              intent="neutral"
              leftIcon={<RotateCcw className="w-3 h-3" />}
              onClick={() => store.resetAllFilters()}
            >
              {t('table.resetCount', { count: totalFilterCount })}
            </Button>
          )}
        </div>

        <TableToolbarItems order={schema.toolbarItemOrder} primaryItems={schema.toolbarPrimaryItems} availableWidth={width} className={schema.toolbarLayout === 'compact-list'
          ? 'uie-directory-actions'
          : 'flex min-w-0 flex-wrap items-center justify-start gap-1.5 xl:justify-end'}>
          {schema.enableSavedViews && (
            <SavedViewsControl
              savedViews={snap.savedViews}
              activeViewId={snap.activeViewId}
              onApplyView={(viewId) => store.applyView(viewId)}
              onSaveView={(name) => store.saveView(name)}
              onDeleteView={(viewId) => store.deleteView(viewId)}
              onClearViews={() => store.clearSavedViews()}
            />
          )}

          {schema.enableDensityToggle && (
            <div className="inline-flex items-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] p-0.5">
              {(['compact', 'normal', 'relaxed'] as TableDensity[]).map((d) => (
                <EngineButton
                  key={d}
                  aria-pressed={density === d}
                  onClick={() => setDensity(d)}
                  className={`px-2 py-1 rounded text-[10px] capitalize transition-colors ${
                    density === d
                      ? 'bg-[var(--uie-bg-surface)] font-semibold text-[var(--uie-text-primary)] shadow-sm'
                      : 'text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)]'
                  }`}
                >
                  {d}
                </EngineButton>
              ))}
            </div>
          )}

          {schema.enableColumnChooser !== false && (
            <ColumnChooser
              data-toolbar-item="columns"
              label={schema.columnChooserLabel}
              store={store}
              columnOrder={snap.columnOrder}
              visibleColumnIds={snap.visibleColumnIds}
              pinnedLeftIds={snap.pinnedLeftIds}
              pinnedRightIds={snap.pinnedRightIds}
              actionsPinnedRight={snap.actionsPinnedRight}
              hasActionsColumn={Boolean(schema.rowActions && schema.rowActions.length > 0)}
              enableColumnPinning={columnPinningEnabled}
            />
          )}

          {schema.enableExport && (
            <Button
              size="sm"
              variant="outline"
              intent="neutral"
              leftIcon={<Download className="w-3.5 h-3.5" />}
              data-toolbar-item="export"
              onClick={() => handleExport('page')}
            >
              {t('table.exportCsv')}
            </Button>
          )}

          {(schema.pageSizeControlPosition === 'toolbar' || schema.pageSizeControlPosition === 'both') && (
            <label data-toolbar-item="page-size" className="inline-flex min-h-9 items-center gap-1.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-2 text-[11px] text-[var(--uie-text-secondary)]">
              <span>Rows</span>
              <StyledSelect
                ariaLabel="Page size"
                size="xs"
                value={String(snap.pageSize)}
                onChange={(next) => store.setPageSize(Number(next))}
                options={resolved.primitives.pagination.pageSizeOptions.map((size) => ({ value: String(size), label: String(size) }))}
                className="w-12 border-0 bg-transparent"
              />
            </label>
          )}

          {showUnifiedFilterModal && schema.predefinedFilters && (
            <span data-toolbar-item="filters" className="inline-flex"><UnifiedFilterModalTrigger
              label={schema.unifiedFilterLabel}
              definitions={schema.predefinedFilters}
              values={snap.quickFilters}
              columns={permittedCols}
              rows={snap.rows}
              onApply={(nextMap) => store.setQuickFiltersBatch(nextMap)}
              onReset={() => store.resetAllFilters()}
            /></span>
          )}

          {onRefresh && (
            <Button
              size="sm"
              variant="outline"
              intent="neutral"
              data-toolbar-item="refresh"
              aria-label={t('table.refresh')}
              onClick={onRefresh}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            />
          )}

          {schema.toolbarActions?.map((ta) => {
            const taIcon =
              ta.icon === 'add' ? (
                <Plus className="w-3.5 h-3.5" />
              ) : ta.icon === 'merge' ? (
                <GitMerge className="w-3.5 h-3.5" />
              ) : ta.icon === 'history' ? (
                <History className="w-3.5 h-3.5" />
              ) : ta.icon === 'columns' ? (
                <Columns3 className="w-3.5 h-3.5" />
              ) : ta.icon === 'upload' ? (
                <Upload className="w-3.5 h-3.5" />
              ) : ta.icon === 'users' ? (
                <UsersRound className="w-3.5 h-3.5" />
              ) : ta.icon === 'filter' ? (
                <SlidersHorizontal className="w-3.5 h-3.5" />
              ) : ta.icon === 'refresh' ? (
                <RefreshCw className="w-3.5 h-3.5" />
              ) : undefined;
            return (
              <Button
                key={ta.id}
                data-toolbar-item={ta.id}
                size="sm"
                variant={ta.variant ?? (ta.intent === 'primary' ? 'solid' : 'outline')}
                intent={ta.intent ?? 'neutral'}
                leftIcon={taIcon}
                onClick={() => onToolbarAction?.(ta.id)}
              >
                {ta.label}
              </Button>
            );
          })}
        </TableToolbarItems>
      </div>

      {schema.toolbarLayout === 'compact-list' && !isMobileCards && width < 1080 && (
        <p className="uie-directory-scroll-hint">Scroll horizontally to view all columns.</p>
      )}

      {/* Active filter chips (quick filters currently narrowing the result set) */}
      {activeQuickChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase font-mono tracking-wider text-[var(--uie-text-muted)] mr-1">
            Active Filters:
          </span>
          {activeQuickChips.map((chip) => (
            <span
              key={chip.id}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-default)] font-mono text-[10px] text-[var(--uie-text-primary)]"
            >
              <span className="text-[var(--uie-text-muted)]">{chip.label}:</span>
              {chip.text}
              <EngineButton
                aria-label={`Remove ${chip.label} filter`}
                onClick={() => store.setQuickFilter(chip.id, undefined)}
                className="ml-0.5 text-[var(--uie-text-muted)] hover:text-[var(--uie-danger)]"
              >
                <X className="w-3 h-3" />
              </EngineButton>
            </span>
          ))}
          <EngineButton
            onClick={() => store.resetAllFilters()}
            className="ml-auto text-[10px] font-mono text-[var(--uie-danger)] hover:underline"
          >
            Reset All
          </EngineButton>
        </div>
      )}

      {/* Normal Predefined Dropdown Filter Pills */}
      {showPredefinedPills && schema.predefinedFilters && (
        <PredefinedQuickFiltersBar
          definitions={schema.predefinedFilters}
          values={snap.quickFilters}
          columns={permittedCols}
          rows={snap.rows}
          onChange={(id, nextVal) => store.setQuickFilter(id, nextVal)}
          onReset={() => store.resetAllFilters()}
        />
      )}

      {(effectiveBulkPlacement === 'top' || effectiveBulkPlacement === 'both') &&
        renderBulkSelectionBar('top')}

      {tableIsLoading && (
        <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {loadingAnnouncement}
        </span>
      )}

      {isMobileCards ? (
        <div className="space-y-2.5" aria-busy={tableIsLoading}>
          {tableIsLoading ? Array.from({ length: loadingRowCount }, (_, rowIndex) => (
            <div key={`loading-card-${rowIndex}`} aria-hidden="true" className="min-w-0 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-3">
              <div className={`mb-2 h-4 w-2/5 ${loadingAnimationClass} uie-skeleton-block`} />
              {visibleCols.map((column, columnIndex) => (
                <div key={column.id} className="grid grid-cols-[minmax(5rem,0.7fr)_minmax(0,1.3fr)] items-center gap-3 py-2">
                  <div className={`h-3 ${loadingAnimationClass} uie-skeleton-block`} style={{ width: `${48 + (columnIndex % 3) * 12}%` }} />
                  <div className={`ml-auto h-3 ${loadingAnimationClass} uie-skeleton-block`} style={{ width: `${55 + (rowIndex % 3) * 10}%` }} />
                </div>
              ))}
            </div>
          )) : pageRows.map((row, rIdx) => {
            const id = String(row[rowKey] ?? rIdx);
            const selected = selectedIdSet.has(id);
            const expanded = expandedRowId === id;
            const detail = expanded ? schema.rowDetail?.(row) : null;
            return (
              <div
                key={id}
                className="min-w-0 p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-1.5"
              >
                {(schema.enableRowSelection || canExpand) && (
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--uie-border-subtle)]">
                    {schema.enableRowSelection ? (
                      <EngineCheckbox checked={selected} ariaLabel={`${selected ? 'Deselect' : 'Select'} row ${id}`} onChange={() => handleToggleSelectRow(id)} />
                    ) : <span />}
                    {canExpand && (
                      <EngineButton aria-expanded={expanded} aria-label={`${expanded ? 'Hide' : 'Show'} details for row ${id}`} onClick={() => handleToggleExpandRow(id)} className="min-h-11 min-w-11 inline-flex items-center justify-center rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)]">
                        <ChevronDown className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                      </EngineButton>
                    )}
                  </div>
                )}
                {visibleCols.map((col) => (
                  <div key={col.id} className="grid grid-cols-[minmax(5rem,0.7fr)_minmax(0,1.3fr)] items-start gap-3 py-1.5 text-xs">
                    <span className="min-w-0 text-[var(--uie-text-muted)] break-words">{col.header}</span>
                    <span className="min-w-0 text-right font-medium text-[var(--uie-text-primary)] break-words">{renderCell(col, row)}</span>
                  </div>
                ))}
                {detail && (
                  <section className="pt-2 border-t border-[var(--uie-border-subtle)]" aria-label={detail.title ?? 'Row details'}>
                    {detail.title && <h3 className="text-xs font-semibold">{detail.title}</h3>}
                    {detail.subtitle && <p className="mb-2 text-xs text-[var(--uie-text-muted)]">{detail.subtitle}</p>}
                    <dl className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-x-3 gap-y-2">
                      {detail.items.map((item, index) => <div key={`${item.label}-${index}`} className="min-w-0"><dt className="text-[11px] text-[var(--uie-text-muted)]">{item.label}</dt><dd className="break-words text-xs text-[var(--uie-text-primary)]">{item.value}</dd></div>)}
                    </dl>
                  </section>
                )}
                {schema.rowActions && schema.rowActions.length > 0 && (
                  <div className="flex justify-end gap-1.5 pt-2 border-t border-[var(--uie-border-subtle)]">
                    {schema.rowActions.map((act) => (
                      <Button
                        key={act.id}
                        size="sm"
                        variant="soft"
                        intent={act.intent === 'danger' ? 'danger' : 'primary'}
                        onClick={() => onRowAction?.(act.id, row, rIdx)}
                      >
                        {act.label}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <>
        {allowHeightModeSwitch && controlledHeightMode === undefined && (
          <div className={`flex flex-wrap items-center justify-between gap-2 ${heightControlClassName}`}>
            <span className="text-xs text-[var(--uie-text-secondary)]">Table body height</span>
            {renderHeightModeControl?.(heightMode, setHeightMode) ?? <div role="group" aria-label="Table height mode" className="inline-flex gap-1">
              <Button size="xs" variant={heightMode === 'content' ? 'soft' : 'ghost'} intent="neutral" aria-pressed={heightMode === 'content'} onClick={() => setHeightMode('content')}>Fit rows</Button>
              <Button size="xs" variant={heightMode === 'viewport' ? 'soft' : 'ghost'} intent="neutral" aria-pressed={heightMode === 'viewport'} onClick={() => setHeightMode('viewport')}>Fit screen</Button>
            </div>}
          </div>
        )}
        <div
          ref={tableScrollRef}
          style={controlledHeightMode !== undefined || allowHeightModeSwitch ? (() => {
            const contentLimit = Math.min(Math.max(minHeight, maxHeight), Math.max(minHeight, 44 + pageRows.length * (density === 'compact' ? 30 : density === 'relaxed' ? 54 : 40)));
            const frameHeight = heightMode === 'viewport' ? Math.max(minHeight, availableHeight) : contentLimit;
            return { height: `${Math.max(120, frameHeight - 42)}px`, maxHeight: `${Math.max(120, frameHeight - 42)}px` };
          })() : schema.maxBodyHeight ? { maxHeight: typeof schema.maxBodyHeight === 'number' ? `${schema.maxBodyHeight}px` : schema.maxBodyHeight } : undefined}
          data-table-viewport="true"
          className={`uie-scroll-thin overflow-auto rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] ${viewportClassName}`}
          aria-busy={tableIsLoading}
        >
          <table
            aria-busy={tableIsLoading}
            data-column-borders={columnBordersEnabled ? 'true' : undefined}
            data-striped-rows={stripedRowsEnabled ? 'true' : undefined}
            data-column-resize={columnResizeEnabled ? 'true' : undefined}
            className={`${
              Object.keys(snap.columnWidths).length > 0 ? 'w-max min-w-full' : 'w-full'
            } text-xs border-collapse`}
          >
            <thead className={schema.maxBodyHeight || controlledHeightMode !== undefined || allowHeightModeSwitch ? 'sticky top-0 z-25 bg-[var(--uie-bg-subtle)]' : undefined}>
              <tr className={`${schema.toolbarLayout === 'compact-list' ? 'bg-[var(--uie-directory-header)]' : 'bg-[var(--uie-bg-subtle)]'} border-b border-[var(--uie-border-default)] text-[11px] uppercase tracking-[0.03em]`}>
                {schema.enableRowSelection && (
                  <th
                    data-pinned={pinGeometry.hasLeftPinned ? 'left' : undefined}
                    style={
                      pinGeometry.hasLeftPinned
                        ? { position: 'sticky', left: '0px', zIndex: 24 }
                        : undefined
                    }
                    className={`${headPad} w-10 text-center ${
                      pinGeometry.hasLeftPinned ? 'bg-[var(--uie-bg-subtle)]' : ''
                    } ${columnBordersEnabled ? 'border-r border-[var(--uie-border-default)]' : ''}`}
                  >
                    <div className="inline-flex items-center justify-center">
                      <EngineCheckbox
                        checked={pageAllSelected}
                        indeterminate={!pageAllSelected && pageRowIds.some((id) => selectedIdSet.has(id))}
                        ariaLabel={pageAllSelected ? 'Deselect all rows' : 'Select all rows'}
                        onChange={() => store.togglePageSelection(pageRowIds, !pageAllSelected)}
                        appearance={schema.checkboxAppearance}
                      />
                    </div>
                  </th>
                )}
                {canExpand && (
                  <th
                    data-pinned={pinGeometry.hasLeftPinned ? 'left' : undefined}
                    style={
                      pinGeometry.hasLeftPinned
                        ? { position: 'sticky', left: `${pinGeometry.expandStickyLeft}px`, zIndex: 24 }
                        : undefined
                    }
                    className={`w-8 ${pinGeometry.hasLeftPinned ? 'bg-[var(--uie-bg-subtle)]' : ''} ${
                      columnBordersEnabled ? 'border-r border-[var(--uie-border-default)]' : ''
                    }`}
                  >
                    <span className="sr-only">Expand</span>
                  </th>
                )}
                {visibleCols.map((col, colIdx) => {
                  const sortKey = col.accessorKey ?? col.id;
                  const sortSpec = snap.sort.find((s) => s.id === sortKey);
                  const activeHdrFilter = snap.headerFilters[col.id];
                  const isDropTarget = dropTargetColId === col.id && dragColId !== col.id;
                  const isPinnedLeft = col.id in pinGeometry.leftOffsets;
                  const isPinnedRight = col.id in pinGeometry.rightOffsets;
                  const isLastLeft = col.id === pinGeometry.lastLeftPinnedId;
                  const isFirstRight = col.id === pinGeometry.firstRightPinnedId;
                  const hasActionsCol = Boolean(schema.rowActions && schema.rowActions.length > 0);
                  const isLastHeaderCell = colIdx === visibleCols.length - 1 && !hasActionsCol;
                  const customW = snap.columnWidths[col.id];
                  const widthStyle: React.CSSProperties | undefined = customW
                    ? { width: `${customW}px`, minWidth: `${customW}px`, maxWidth: `${customW}px` }
                    : col.width
                      ? { width: `${col.width}px`, minWidth: col.minWidth ? `${col.minWidth}px` : undefined }
                      : col.minWidth
                        ? { minWidth: `${col.minWidth}px` }
                        : undefined;
                  const thPinStyle: React.CSSProperties | undefined = isPinnedLeft
                    ? { position: 'sticky', left: `${pinGeometry.leftOffsets[col.id]}px`, zIndex: 24, ...widthStyle }
                    : isPinnedRight
                      ? { position: 'sticky', right: `${pinGeometry.rightOffsets[col.id]}px`, zIndex: 24, ...widthStyle }
                      : widthStyle;
                  const colResizable = columnResizeEnabled && col.resizable !== false;
                  const splitBorderCls =
                    columnBordersEnabled && !isLastLeft && !isLastHeaderCell
                      ? 'border-r border-[var(--uie-border-default)]'
                      : '';

                  return (
                    <th
                      key={col.id}
                      data-pinned={isPinnedLeft ? 'left' : isPinnedRight ? 'right' : undefined}
                      style={thPinStyle}
                      ref={(el) => {
                        headerCellRefs.current[col.id] = el;
                        if (openHeaderColId === col.id) headerMenuAnchorRef.current = el;
                      }}
                      draggable={columnReorderEnabled && resizingColId !== col.id}
                      onDragStart={() => {
                        if (resizingColId === col.id) return;
                        setDragColId(col.id);
                      }}
                      onDragOver={(e) => {
                        if (!columnReorderEnabled) return;
                        e.preventDefault();
                        setDropTargetColId(col.id);
                      }}
                      onDragLeave={() => {
                        if (dropTargetColId === col.id) setDropTargetColId(null);
                      }}
                      onDrop={(e) => {
                        if (!columnReorderEnabled) return;
                        e.preventDefault();
                        if (dragColId && dragColId !== col.id) {
                          store.moveColumn(dragColId, col.id);
                        }
                        setDragColId(null);
                        setDropTargetColId(null);
                      }}
                      className={`relative group/th ${headPad} ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      } font-semibold text-[var(--uie-text-secondary)] select-none transition-colors ${
                        isPinnedLeft || isPinnedRight ? 'bg-[var(--uie-bg-subtle)]' : ''
                      } ${
                        isLastLeft
                          ? 'border-r border-[var(--uie-border-default)] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]'
                          : splitBorderCls
                      } ${
                        isFirstRight
                          ? 'border-l border-[var(--uie-border-default)] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)]'
                          : ''
                      } ${
                        isDropTarget ? 'bg-[var(--uie-accent-soft)] ring-1 ring-inset ring-[var(--uie-accent-primary)]' : ''
                      }`}
                    >
                      <div
                        className={`flex items-center gap-1.5 ${
                          col.align === 'right'
                            ? 'justify-end'
                            : col.align === 'center'
                              ? 'justify-center'
                              : 'justify-between'
                        }`}
                      >
                        <div className="inline-flex items-center gap-1 min-w-0">
                          {columnReorderEnabled && (
                            <span
                              title="Drag column header to reorder"
                              className="text-[var(--uie-text-muted)] opacity-55 hover:opacity-100 cursor-grab shrink-0"
                            >
                              <GripVertical className="w-3 h-3" />
                            </span>
                          )}
                          {col.sortable !== false ? (
                            <EngineButton
                              onClick={() => store.toggleSort(sortKey)}
                              className="inline-flex items-center gap-1 hover:text-[var(--uie-text-primary)] truncate"
                            >
                              <span className="truncate">{col.header}</span>
                              {sortSpec && (sortSpec.desc ? <ArrowDown className="w-3 h-3 shrink-0" /> : <ArrowUp className="w-3 h-3 shrink-0" />)}
                            </EngineButton>
                          ) : (
                            <span className="truncate">{col.header}</span>
                          )}
                          {columnPinningEnabled && (
                            <EngineButton
                              aria-label={`Pin ${col.header}`}
                              title={isPinnedLeft ? 'Pinned Left (click to unpin)' : isPinnedRight ? 'Pinned Right (click to unpin)' : 'Pin column left'}
                              onClick={(e) => {
                                e.stopPropagation();
                                store.togglePin(col.id, isPinnedLeft || isPinnedRight ? null : 'left');
                              }}
                              className={`p-0.5 rounded-[var(--uie-radius-sm)] transition-colors shrink-0 ${
                                isPinnedLeft || isPinnedRight
                                  ? 'text-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]'
                                  : 'text-[var(--uie-text-muted)] opacity-55 hover:opacity-100 hover:bg-[var(--uie-bg-hover)]'
                              }`}
                            >
                              <Pin className="w-2.5 h-2.5" />
                            </EngineButton>
                          )}
                        </div>

                        {(headerFilteringEnabled || columnReorderEnabled) && (
                          <div
                            className={`inline-flex items-center gap-0.5 shrink-0 ${
                              colResizable ? 'pr-1.5' : ''
                            }`}
                          >
                            {headerFilteringEnabled && col.filterable !== false && (
                              <EngineButton
                                aria-label={`${col.header} header filter`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  headerMenuAnchorRef.current = (e.currentTarget.closest('th') as HTMLTableCellElement) ?? null;
                                  setOpenHeaderColId((cur) => (cur === col.id ? null : col.id));
                                }}
                                className={`p-1 rounded-[var(--uie-radius-sm)] transition-colors ${
                                  activeHdrFilter || openHeaderColId === col.id
                                    ? 'text-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]'
                                    : 'text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
                                }`}
                              >
                                <Filter className="w-3 h-3" />
                              </EngineButton>
                            )}
                            {columnReorderEnabled && colIdx > 0 && (
                              <EngineButton
                                aria-label={`Move ${col.header} column left`}
                                title="Move column left"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  store.moveColumnByOffset(col.id, -1);
                                }}
                                className="p-0.5 rounded-[var(--uie-radius-sm)] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] hidden xl:inline-flex"
                              >
                                <ArrowLeft className="w-2.5 h-2.5" />
                              </EngineButton>
                            )}
                            {columnReorderEnabled && colIdx < visibleCols.length - 1 && (
                              <EngineButton
                                aria-label={`Move ${col.header} column right`}
                                title="Move column right"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  store.moveColumnByOffset(col.id, 1);
                                }}
                                className="p-0.5 rounded-[var(--uie-radius-sm)] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] hidden xl:inline-flex"
                              >
                                <ArrowRight className="w-2.5 h-2.5" />
                              </EngineButton>
                            )}
                          </div>
                        )}
                      </div>
                      {colResizable && (
                        <div
                          role="separator"
                          aria-orientation="vertical"
                          aria-label={`Resize ${col.header} column`}
                          title="Drag to resize column width (double-click to reset)"
                          onMouseDown={(e) => startColumnResize(col, e)}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            store.resetColumnWidth(col.id);
                          }}
                          className="group/resizer absolute -right-[3px] top-0 bottom-0 w-[7px] z-10 cursor-col-resize select-none inline-flex items-center justify-center"
                        >
                          <span
                            className={`w-[2px] rounded-full ${
                              resizingColId === col.id
                                ? 'h-full bg-[var(--uie-accent-primary)] opacity-100'
                                : columnBordersEnabled
                                  ? 'h-full bg-[var(--uie-accent-primary)] opacity-0 group-hover/resizer:opacity-100'
                                  : 'h-3.5 bg-[var(--uie-border-strong)]/60 group-hover/resizer:h-full group-hover/resizer:bg-[var(--uie-accent-primary)]'
                            }`}
                          />
                        </div>
                      )}
                    </th>
                  );
                })}
                {schema.rowActions && schema.rowActions.length > 0 && (
                  <th
                    ref={(el) => {
                      headerCellRefs.current.__actions__ = el;
                    }}
                    data-pinned={pinGeometry.actionsPinnedRight ? 'right' : undefined}
                    style={
                      pinGeometry.actionsPinnedRight
                        ? { position: 'sticky', right: '0px', zIndex: 25 }
                        : undefined
                    }
                    className={`${headPad} text-right font-semibold text-[var(--uie-text-secondary)] ${
                      pinGeometry.actionsPinnedRight
                        ? `bg-[var(--uie-bg-subtle)] ${
                            pinGeometry.rightPinnedCount === 0
                              ? 'border-l border-[var(--uie-border-default)] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)]'
                              : ''
                          }`
                        : ''
                    }`}
                  >
                    <div className="inline-flex items-center justify-end gap-1">
                      <span>{t('table.actions')}</span>
                      {columnPinningEnabled && (
                        <EngineButton
                          aria-label={snap.actionsPinnedRight ? 'Unpin Actions column' : 'Pin Actions column'}
                          title={snap.actionsPinnedRight ? 'Pinned Right (click to unpin)' : 'Pin Actions column right'}
                          onClick={() => store.toggleActionsPin()}
                          className={`p-0.5 rounded-[var(--uie-radius-sm)] transition-colors ${
                            snap.actionsPinnedRight
                              ? 'text-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]'
                              : 'text-[var(--uie-text-muted)] opacity-55 hover:opacity-100 hover:bg-[var(--uie-bg-hover)]'
                          }`}
                        >
                          <Pin className="w-2.5 h-2.5" />
                        </EngineButton>
                      )}
                    </div>
                  </th>
                )}
              </tr>

              {/* Typical Inline Column Header Filter Row */}
              {headerFilteringEnabled && showHeaderFilterRow && (
                    <tr className="bg-[var(--uie-bg-surface)] border-b border-[var(--uie-border-subtle)]">
                  {schema.enableRowSelection && (
                    <th
                      style={
                        pinGeometry.hasLeftPinned
                          ? { position: 'sticky', left: '0px', zIndex: 24 }
                          : undefined
                      }
                      className={`${pinGeometry.hasLeftPinned ? 'bg-[var(--uie-bg-surface)]' : ''} ${
                        columnBordersEnabled ? 'border-r border-[var(--uie-border-default)]' : ''
                      }`}
                    />
                  )}
                  {canExpand && (
                    <th
                      style={
                        pinGeometry.hasLeftPinned
                          ? { position: 'sticky', left: `${pinGeometry.expandStickyLeft}px`, zIndex: 24 }
                          : undefined
                      }
                      className={`${pinGeometry.hasLeftPinned ? 'bg-[var(--uie-bg-surface)]' : ''} ${
                        columnBordersEnabled ? 'border-r border-[var(--uie-border-default)]' : ''
                      }`}
                    />
                  )}
                  {visibleCols.map((col, hfIdx) => {
                    const isLeft = col.id in pinGeometry.leftOffsets;
                    const isRight = col.id in pinGeometry.rightOffsets;
                    const isLastLeft = col.id === pinGeometry.lastLeftPinnedId;
                    const hasActionsCol = Boolean(schema.rowActions && schema.rowActions.length > 0);
                    const isLastHfCell = hfIdx === visibleCols.length - 1 && !hasActionsCol;
                    const hfStyle: React.CSSProperties | undefined = isLeft
                      ? { position: 'sticky', left: `${pinGeometry.leftOffsets[col.id]}px`, zIndex: 24 }
                      : isRight
                        ? { position: 'sticky', right: `${pinGeometry.rightOffsets[col.id]}px`, zIndex: 24 }
                        : undefined;
                    const hfCls = `${isLeft || isRight ? 'bg-[var(--uie-bg-surface)]' : ''} ${
                      isLastLeft || (columnBordersEnabled && !isLastHfCell)
                        ? 'border-r border-[var(--uie-border-default)]'
                        : ''
                    } ${
                      col.id === pinGeometry.firstRightPinnedId ? 'border-l border-[var(--uie-border-default)]' : ''
                    }`;

                    if (col.filterable === false) {
                      return <th key={`hf_${col.id}`} style={hfStyle} className={`px-2 py-1.5 ${hfCls}`} />;
                    }
                    const cur = snap.headerFilters[col.id];
                    const valStr = Array.isArray(cur?.value)
                      ? ''
                      : cur?.value !== undefined && cur?.value !== null
                        ? String(cur.value)
                        : '';
                    const isSelectCol = col.filterType === 'select' || col.format === 'badge' || Boolean(col.filterOptions?.length);
                    const selectOpts = distinctValuesByCol[col.id] ?? [];

                    return (
                      <th key={`hf_${col.id}`} style={hfStyle} className={`px-2 py-1.5 font-normal ${hfCls}`}>
                        {isSelectCol && selectOpts.length > 0 ? (
                          <StyledSelect
                            ariaLabel={`Filter ${col.header}`}
                            size="xs"
                            value={valStr}
                            onChange={(v) =>
                              store.setHeaderFilter(col.id, v ? { op: 'eq', value: v } : null)
                            }
                            options={[
                              { value: '', label: 'All' },
                              ...selectOpts.map((opt) => ({ value: opt, label: opt })),
                            ]}
                          />
                        ) : col.filterType === 'date' ? (
                          <FilterDateInput
                            label={col.header}
                            value={valStr}
                            onChange={(nextVal) =>
                              store.setHeaderFilter(col.id, nextVal ? { op: 'startsWith', value: nextVal } : null)
                            }
                          />
                        ) : col.filterType === 'number' ? (
                          <EngineNumberInput
                            size="xs"
                            align="left"
                            aria-label={`Filter ${col.header}`}
                            value={valStr}
                            onValueChange={(nextVal) =>
                              store.setHeaderFilter(col.id, nextVal ? { op: 'gte', value: nextVal } : null)
                            }
                            placeholder="Min…"
                          />
                        ) : (
                          <EngineInput
                            size="xs"
                            type="text"
                            aria-label={`Filter ${col.header}`}
                            value={valStr}
                            clearable
                            onClear={() => store.setHeaderFilter(col.id, null)}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              if (!nextVal) store.setHeaderFilter(col.id, null);
                              else {
                                store.setHeaderFilter(col.id, {
                                  op: 'contains',
                                  value: nextVal,
                                });
                              }
                            }}
                            placeholder={`Filter ${col.header}…`}
                          />
                        )}
                      </th>
                    );
                  })}
                  {schema.rowActions && schema.rowActions.length > 0 && (
                    <th
                      style={
                        pinGeometry.actionsPinnedRight
                          ? { position: 'sticky', right: '0px', zIndex: 25 }
                          : undefined
                      }
                      className={
                        pinGeometry.actionsPinnedRight
                          ? `bg-[var(--uie-bg-surface)] ${
                              pinGeometry.rightPinnedCount === 0 ? 'border-l border-[var(--uie-border-default)]' : ''
                            }`
                          : undefined
                      }
                    />
                  )}
                </tr>
              )}
            </thead>
            <tbody>
              {tableIsLoading ? Array.from({ length: loadingRowCount }, (_, rowIndex) => (
                <tr key={`loading-row-${rowIndex}`} aria-hidden="true" className={`border-b border-[var(--uie-border-subtle)] ${stripedRowsEnabled && rowIndex % 2 === 1 ? 'bg-[var(--uie-bg-subtle)]/55' : ''}`}>
                  {schema.enableRowSelection && <td className={`${cellPad} w-10 ${columnBordersEnabled ? 'border-r border-[var(--uie-border-default)]' : ''}`} />}
                  {canExpand && <td className={`${cellPad} w-8 ${columnBordersEnabled ? 'border-r border-[var(--uie-border-default)]' : ''}`} />}
                  {visibleCols.map((column, columnIndex) => (
                    <td key={column.id} className={`${cellPad} ${columnBordersEnabled && columnIndex < visibleCols.length - 1 ? 'border-r border-[var(--uie-border-default)]' : ''}`}>
                      <div className={`h-3 ${loadingAnimationClass} uie-skeleton-block`} style={{ width: `${48 + ((rowIndex + columnIndex) % 4) * 11}%`, maxWidth: '100%' }} />
                    </td>
                  ))}
                  {schema.rowActions?.length ? <td className={cellPad}><div className={`ml-auto h-3 w-16 ${loadingAnimationClass} uie-skeleton-block`} /></td> : null}
                </tr>
              )) : pageRows.length === 0 ? (
                <tr>
                  <td colSpan={columnCount} className="py-12 px-4 text-center">
                    <div className="inline-flex flex-col items-center gap-2 max-w-xs mx-auto">
                      <span className="w-9 h-9 rounded-full bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)] inline-flex items-center justify-center">
                        <Inbox className="w-4 h-4" />
                      </span>
                      <div className="text-xs font-medium text-[var(--uie-text-secondary)]">
                        {t('table.noRecords')}
                      </div>
                      {totalFilterCount > 0 && (
                        <Button
                          size="xs"
                          variant="outline"
                          intent="neutral"
                          leftIcon={<RotateCcw className="w-3 h-3" />}
                          onClick={() => store.resetAllFilters()}
                        >
                          {t('table.resetCount', { count: totalFilterCount })}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                pageRows.map((row, rIdx) => {
                  const id = String(row[rowKey] ?? rIdx);
                  return (
                    <DataTableDesktopRow
                      key={id}
                      id={id}
                      row={row}
                      rowIndex={rIdx}
                      visibleCols={visibleCols}
                      columnWidths={snap.columnWidths}
                      enableColumnBorders={columnBordersEnabled}
                      enableStripedRows={stripedRowsEnabled}
                      enableRowSelection={schema.enableRowSelection}
                      canExpand={canExpand}
                      selected={selectedIdSet.has(id)}
                      expanded={expandedRowId === id}
                      cellPad={cellPad}
                      columnCount={columnCount}
                      pinGeometry={pinGeometry}
                      rowActions={schema.rowActions}
                      rowActionsLayout={schema.rowActionsLayout}
                      rowDetail={schema.rowDetail}
                      checkboxAppearance={schema.checkboxAppearance}
                      renderCell={renderCell}
                      onToggleSelect={handleToggleSelectRow}
                      onToggleExpand={handleToggleExpandRow}
                      onRowAction={onRowAction}
                    />
                  );
                })
              )}
            </tbody>
            {hasAggregateColumns && (
              <tfoot
                className={
                  schema.maxBodyHeight
                    ? 'sticky bottom-0 z-20 bg-[var(--uie-bg-subtle)]'
                    : 'bg-[var(--uie-bg-subtle)]'
                }
              >
                <tr className="border-t-2 border-[var(--uie-border-default)] font-semibold text-[var(--uie-text-primary)]">
                  {schema.enableRowSelection && (
                    <td
                      style={
                        pinGeometry.hasLeftPinned
                          ? { position: 'sticky', left: '0px', zIndex: 22 }
                          : undefined
                      }
                      className={`${cellPad} ${
                        pinGeometry.hasLeftPinned ? 'bg-[var(--uie-bg-subtle)]' : ''
                      } ${columnBordersEnabled ? 'border-r border-[var(--uie-border-default)]' : ''}`}
                    />
                  )}
                  {canExpand && (
                    <td
                      style={
                        pinGeometry.hasLeftPinned
                          ? { position: 'sticky', left: `${pinGeometry.expandStickyLeft}px`, zIndex: 22 }
                          : undefined
                      }
                      className={`${cellPad} ${
                        pinGeometry.hasLeftPinned ? 'bg-[var(--uie-bg-subtle)]' : ''
                      } ${columnBordersEnabled ? 'border-r border-[var(--uie-border-default)]' : ''}`}
                    />
                  )}
                  {visibleCols.map((col, idx) => {
                    const isLeft = col.id in pinGeometry.leftOffsets;
                    const isRight = col.id in pinGeometry.rightOffsets;
                    const isLastLeft = col.id === pinGeometry.lastLeftPinnedId;
                    const isFirstRight = col.id === pinGeometry.firstRightPinnedId;
                    const hasActionsCol = Boolean(schema.rowActions && schema.rowActions.length > 0);
                    const isLastFooterCell = idx === visibleCols.length - 1 && !hasActionsCol;
                    const agg = columnAggregates[col.id];
                    const pinStyle: React.CSSProperties | undefined = isLeft
                      ? { position: 'sticky', left: `${pinGeometry.leftOffsets[col.id]}px`, zIndex: 22 }
                      : isRight
                        ? { position: 'sticky', right: `${pinGeometry.rightOffsets[col.id]}px`, zIndex: 22 }
                        : undefined;
                    const alignCls =
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left';

                    return (
                      <td
                        key={`agg_${col.id}`}
                        style={pinStyle}
                        className={`${cellPad} ${alignCls} bg-[var(--uie-bg-subtle)] ${
                          isLastLeft
                            ? 'border-r border-[var(--uie-border-default)] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.08)]'
                            : columnBordersEnabled && !isLastFooterCell
                              ? 'border-r border-[var(--uie-border-default)]'
                              : ''
                        } ${
                          isFirstRight
                            ? 'border-l border-[var(--uie-border-default)] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)]'
                            : ''
                        }`}
                      >
                        {agg ? (
                          <span className="font-mono tabular-nums text-[var(--uie-text-primary)]">
                            {col.aggregateLabel ? `${col.aggregateLabel} ` : ''}
                            {col.format === 'currency'
                              ? formatCurrencyValue(agg.value, col.currencyCode ?? 'USD')
                              : col.format === 'percentage'
                                ? `${agg.value.toFixed(1)}%`
                                : agg.value.toLocaleString()}
                          </span>
                        ) : idx === 0 ? (
                          <span className="text-[11px] uppercase tracking-wider text-[var(--uie-text-secondary)]">
                            Totals ({filteredTotal})
                          </span>
                        ) : null}
                      </td>
                    );
                  })}
                  {schema.rowActions && schema.rowActions.length > 0 && (
                    <td
                      style={
                        pinGeometry.actionsPinnedRight
                          ? { position: 'sticky', right: '0px', zIndex: 22 }
                          : undefined
                      }
                      className={`${cellPad} bg-[var(--uie-bg-subtle)] ${
                        pinGeometry.actionsPinnedRight && pinGeometry.rightPinnedCount === 0
                          ? 'border-l border-[var(--uie-border-default)] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.08)]'
                          : ''
                      }`}
                    />
                  )}
                </tr>
              </tfoot>
            )}
          </table>
          {hasMoreInfiniteRows && (
            <div ref={infiniteSentinelRef} className="h-2 w-full" aria-hidden="true" />
          )}
        </div>
        </>
      )}

      <AnchoredPopover
        open={Boolean(activeHeaderCol)}
        anchorRef={headerMenuAnchorRef}
        maxHeight={360}
        role="dialog"
        aria-label={activeHeaderCol ? `${activeHeaderCol.header} column options` : 'Column options'}
        className="uie-dropdown-panel w-72 p-3 space-y-2.5 text-xs"
      >
        {activeHeaderCol && (() => {
          const curFilter = snap.headerFilters[activeHeaderCol.id];
          const curOp: FilterOperator = curFilter?.op ?? (activeHeaderCol.filterType === 'number' ? 'gte' : 'contains');
          const curVal =
            curFilter?.value !== undefined && curFilter?.value !== null && !Array.isArray(curFilter.value)
              ? String(curFilter.value)
              : '';
          const distinctVals = distinctValuesByCol[activeHeaderCol.id] ?? [];
          const selectedInList = Array.isArray(curFilter?.value) ? curFilter.value.map(String) : [];

          return (
            <>
              <div className="flex items-center justify-between border-b border-[var(--uie-border-subtle)] pb-1.5">
                <span className="font-semibold text-[var(--uie-text-primary)] truncate">
                  {activeHeaderCol.header}
                </span>
                {curFilter && (
                  <EngineButton
                    onClick={() => store.setHeaderFilter(activeHeaderCol.id, null)}
                    className="text-[11px] text-[var(--uie-danger)] hover:underline"
                  >
                    Clear Filter
                  </EngineButton>
                )}
              </div>

              {columnPinningEnabled && (
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--uie-text-muted)]">
                    Fix Column
                  </span>
                  <div className="inline-flex items-center gap-1">
                    {([
                      { id: 'left' as const, label: 'Left' },
                      { id: 'right' as const, label: 'Right' },
                      { id: null, label: 'Unpin' },
                    ]).map((opt) => {
                      const activePin =
                        opt.id === 'left'
                          ? snap.pinnedLeftIds.includes(activeHeaderCol.id)
                          : opt.id === 'right'
                            ? snap.pinnedRightIds.includes(activeHeaderCol.id)
                            : !snap.pinnedLeftIds.includes(activeHeaderCol.id) &&
                              !snap.pinnedRightIds.includes(activeHeaderCol.id);
                      return (
                        <Button
                          key={opt.label}
                          size="xs"
                          variant={activePin ? 'solid' : 'outline'}
                          intent={activePin ? 'primary' : 'neutral'}
                          onClick={() => store.togglePin(activeHeaderCol.id, opt.id)}
                        >
                          {opt.label}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-1.5 items-center">
                <StyledSelect
                  ariaLabel="Header filter operator"
                  size="xs"
                  value={curOp}
                  onChange={(op) =>
                    store.setHeaderFilter(activeHeaderCol.id, {
                      op: op as FilterOperator,
                      value: curVal,
                    })
                  }
                  options={[
                    { value: 'contains', label: 'Contains' },
                    { value: 'eq', label: 'Equals' },
                    { value: 'neq', label: 'Not equal' },
                    { value: 'startsWith', label: 'Starts with' },
                    { value: 'gte', label: '>= Min' },
                    { value: 'lte', label: '<= Max' },
                    { value: 'isEmpty', label: 'Is empty' },
                  ]}
                />
                {curOp !== 'isEmpty' && (
                  activeHeaderCol.filterType === 'date' ? (
                    <FilterDateInput
                      label={activeHeaderCol.header}
                      value={curVal}
                      onChange={(v) =>
                        store.setHeaderFilter(activeHeaderCol.id, v ? { op: curOp, value: v } : null)
                      }
                    />
                  ) : activeHeaderCol.filterType === 'number' ? (
                    <EngineNumberInput
                      size="xs"
                      align="left"
                      aria-label="Header filter value"
                      value={curVal}
                      onValueChange={(v) =>
                        store.setHeaderFilter(activeHeaderCol.id, v ? { op: curOp, value: v } : null)
                      }
                      placeholder="Value…"
                    />
                  ) : (
                    <EngineInput
                      size="xs"
                      type="text"
                      aria-label="Header filter value"
                      value={curVal}
                      clearable
                      onClear={() => store.setHeaderFilter(activeHeaderCol.id, null)}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (!v) store.setHeaderFilter(activeHeaderCol.id, null);
                        else store.setHeaderFilter(activeHeaderCol.id, { op: curOp, value: v });
                      }}
                      placeholder="Value…"
                    />
                  )
                )}
              </div>

              {distinctVals.length > 0 && (
                <div className="space-y-1 pt-1 border-t border-[var(--uie-border-subtle)]">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--uie-text-muted)]">
                    Quick Pick Values
                  </div>
                  <div className="uie-scroll-thin max-h-32 overflow-y-auto space-y-1">
                    {distinctVals.map((val) => {
                      const checked = selectedInList.includes(val);
                      return (
                        <div
                          key={val}
                          className="flex items-center px-1.5 py-0.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)]"
                        >
                          <EngineCheckbox
                            checked={checked}
                            onChange={() => {
                              const next = checked
                                ? selectedInList.filter((x) => x !== val)
                                : [...selectedInList, val];
                              store.setHeaderFilter(
                                activeHeaderCol.id,
                                next.length > 0 ? { op: 'in', value: next } : null
                              );
                            }}
                            label={<span className="truncate text-[var(--uie-text-primary)]">{val}</span>}
                            className="w-full min-w-0"
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {columnReorderEnabled && (
                <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-[var(--uie-border-subtle)]">
                  <Button
                    size="xs"
                    variant="outline"
                    intent="neutral"
                    onClick={() => store.moveColumnByOffset(activeHeaderCol.id, -1)}
                  >
                    Move Left
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    intent="neutral"
                    onClick={() => store.moveColumnByOffset(activeHeaderCol.id, 1)}
                  >
                    Move Right
                  </Button>
                  <Button size="xs" variant="soft" onClick={() => setOpenHeaderColId(null)}>
                    Done
                  </Button>
                </div>
              )}
            </>
          );
        })()}
      </AnchoredPopover>

      <Pagination
        appearance={schema.paginationAppearance}
        mode={effectivePaginationMode}
        page={snap.page}
        pageSize={snap.pageSize}
        totalItems={filteredTotal}
        showPageSizeSelector={schema.pageSizeControlPosition !== 'toolbar' && schema.pageSizeControlPosition !== 'both' && schema.pageSizeControlPosition !== 'hidden'}
        onPageChange={(p) => store.setPage(p)}
        onPageSizeChange={(s) => store.setPageSize(s)}
        onLoadMore={() => store.setPage(snap.page + 1)}
      />

      {(effectiveBulkPlacement === 'floating-bottom' || effectiveBulkPlacement === 'both') &&
        renderBulkSelectionBar('floating-bottom')}
    </div>
  );
}


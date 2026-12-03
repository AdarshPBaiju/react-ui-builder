import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { buildPaginationWindow } from '../../core/engines/pagination-engine/window-math';
import { useI18n } from '../hooks/useI18n';
import { useUIControl } from '../providers/UIControlProvider';
import { Button, IconButton } from './Button';
import { EngineNumberInput } from './EngineInput';
import { StyledSelect } from './StyledSelect';

export interface PaginationProps {
  mode?: 'numbered' | 'cursor' | 'compact' | 'infinite' | 'record-stepper';
  appearance?: 'standard' | 'minimal';
  page: number;
  pageSize: number;
  totalItems: number;
  hasNextCursor?: boolean;
  hasPrevCursor?: boolean;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextSize: number) => void;
  onLoadMore?: () => void;
  onPrefetchNext?: () => void;
  showPageSizeSelector?: boolean;
}

export const Pagination: React.FC<PaginationProps> = ({
  mode: propMode,
  appearance = 'standard',
  page,
  pageSize,
  totalItems,
  hasNextCursor,
  hasPrevCursor,
  onPageChange,
  onPageSizeChange,
  onLoadMore,
  onPrefetchNext,
  showPageSizeSelector,
}) => {
  const { resolved } = useUIControl();
  const { t } = useI18n();
  const cfg = resolved.primitives.pagination;
  const mode = propMode ?? cfg.defaultMode;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const [jumpVal, setJumpVal] = useState(() => String(page));

  // Keep the page input synced immediately whenever external pagination or filter changes happen
  useEffect(() => {
    setJumpVal(String(page));
  }, [page]);

  const commitJumpPage = () => {
    const num = Number(jumpVal.trim());
    if (jumpVal.trim() !== '' && Number.isFinite(num) && num >= 1) {
      const clamped = Math.min(totalPages, Math.max(1, Math.round(num)));
      setJumpVal(String(clamped));
      if (clamped !== page) onPageChange(clamped);
    } else {
      setJumpVal(String(page));
    }
  };

  if (mode === 'infinite') {
    const shown = Math.min(page * pageSize, totalItems);
    const allLoaded = shown >= totalItems;
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs text-[var(--uie-text-secondary)]">
        <span className="font-medium tabular-nums">
          {t('pagination.showing', { from: shown === 0 ? 0 : 1, to: shown, total: totalItems })}
        </span>
        <div className="flex items-center gap-2">
          {onPageSizeChange && (
            <label className="inline-flex items-center gap-1.5 text-[var(--uie-text-muted)]">
              <span className="hidden sm:inline">{t('pagination.perPage')}</span>
              <StyledSelect
                ariaLabel="Batch size per load"
                size="xs"
                value={String(pageSize)}
                onChange={(v) => onPageSizeChange(Number(v))}
                options={cfg.pageSizeOptions.map((n) => ({ value: String(n), label: `${n} / load` }))}
              />
            </label>
          )}
          {!allLoaded ? (
            <Button
              size="sm"
              variant="outline"
              intent="neutral"
              onClick={onLoadMore ?? (() => onPageChange(page + 1))}
            >
              {t('pagination.loadMore')}
            </Button>
          ) : (
            totalItems > 0 && (
              <span className="text-[11px] text-[var(--uie-text-muted)] px-2 py-1 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)]">
                All {totalItems} loaded
              </span>
            )
          )}
        </div>
      </div>
    );
  }

  if (mode === 'record-stepper' || mode === 'compact') {
    return (
      <div className="inline-flex items-center gap-2 text-xs text-[var(--uie-text-secondary)]">
        <IconButton
          ariaLabel={t('pagination.previous')}
          variant="outline"
          intent="neutral"
          size="xs"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          icon={<ChevronLeft className="w-3.5 h-3.5" />}
        />
        <span className="font-mono">
          {mode === 'record-stepper' ? t('pagination.recordOf', { page, total: totalItems }) : `${page} / ${totalPages}`}
        </span>
        <IconButton
          ariaLabel={t('pagination.next')}
          variant="outline"
          intent="neutral"
          size="xs"
          disabled={mode === 'record-stepper' ? page >= totalItems : page >= totalPages}
          onMouseEnter={onPrefetchNext}
          onClick={() => onPageChange(page + 1)}
          icon={<ChevronRight className="w-3.5 h-3.5" />}
        />
      </div>
    );
  }

  if (mode === 'cursor') {
    return (
      <div className="flex items-center justify-between gap-3 py-2 text-xs">
        <span className="text-[var(--uie-text-secondary)]">
          {t('pagination.page')} {page} {totalItems > 0 ? `· ${totalItems}+` : ''}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            size="xs"
            variant="outline"
            intent="neutral"
            disabled={!hasPrevCursor && page <= 1}
            onClick={() => onPageChange(page - 1)}
            leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
          >
            {t('pagination.previous')}
          </Button>
          <Button
            size="xs"
            variant="outline"
            intent="neutral"
            disabled={hasNextCursor === false}
            onMouseEnter={onPrefetchNext}
            onClick={() => onPageChange(page + 1)}
            rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
          >
            {t('pagination.next')}
          </Button>
        </div>
      </div>
    );
  }

  const minimal = appearance === 'minimal';
  const tokens = buildPaginationWindow(page, totalPages, minimal ? 1 : cfg.siblingCount, 1);

  return (
    <div data-appearance={appearance} className="uie-pagination flex flex-wrap items-center justify-between gap-3 py-2 text-xs min-w-0" style={{ containerType: 'inline-size', containerName: 'pagination' }}>
      <div className="flex flex-wrap items-center gap-3 text-[var(--uie-text-secondary)]">
        {cfg.showTotalCount && (
          <span>
            {t('pagination.showing', {
              from: totalItems === 0 ? 0 : (page - 1) * pageSize + 1,
              to: Math.min(page * pageSize, totalItems),
              total: totalItems,
            })}
          </span>
        )}
        {(showPageSizeSelector ?? cfg.showPageSizeSelector) && onPageSizeChange && (
          <div className="inline-flex items-center gap-1.5">
            <span>{t('pagination.rows')}</span>
            <StyledSelect
              ariaLabel="Page size"
              size="xs"
              value={String(pageSize)}
              onChange={(val) => onPageSizeChange(Number(val))}
              className="w-16"
              options={cfg.pageSizeOptions.map((opt) => ({ value: String(opt), label: String(opt) }))}
            />
          </div>
        )}
      </div>

      <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1 max-w-full">
        {!minimal && <IconButton
          ariaLabel={t('pagination.firstPage')}
          size="xs"
          variant="ghost"
          intent="neutral"
          disabled={page <= 1}
          onClick={() => onPageChange(1)}
          icon={<ChevronsLeft className="w-3.5 h-3.5" />}
        />}
        <IconButton
          ariaLabel={t('pagination.previousPage')}
          size="xs"
          variant="outline"
          intent="neutral"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          icon={<ChevronLeft className="w-3.5 h-3.5" />}
        />

        <span className="uie-pagination-pages inline-flex items-center gap-1">
        {tokens.map((tok, idx) =>
          typeof tok === 'number' ? (
            <Button
              key={tok}
              size="xs"
              variant={tok === page ? 'solid' : 'ghost'}
              intent={tok === page ? 'primary' : 'neutral'}
              aria-current={tok === page ? 'page' : undefined}
              onClick={() => onPageChange(tok)}
              className="min-w-7 px-1.5"
            >
              {tok}
            </Button>
          ) : (
            <span key={`${tok}_${idx}`} className="px-1.5 text-[var(--uie-text-muted)]">
              …
            </span>
          )
        )}
        </span>
        <span className="uie-pagination-counter px-2 font-mono tabular-nums" aria-live="polite">{page} / {totalPages}</span>

        <IconButton
          ariaLabel={t('pagination.nextPage')}
          size="xs"
          variant="outline"
          intent="neutral"
          disabled={page >= totalPages}
          onMouseEnter={onPrefetchNext}
          onClick={() => onPageChange(page + 1)}
          icon={<ChevronRight className="w-3.5 h-3.5" />}
        />
        {!minimal && <IconButton
          ariaLabel={t('pagination.lastPage')}
          size="xs"
          variant="ghost"
          intent="neutral"
          disabled={page >= totalPages}
          onClick={() => onPageChange(totalPages)}
          icon={<ChevronsRight className="w-3.5 h-3.5" />}
        />}

        {!minimal && cfg.showJumpToPage && totalPages > 1 && (
          <form
            className="inline-flex items-center gap-1.5 ml-2 pl-2 border-l border-[var(--uie-border-subtle)]"
            onSubmit={(e) => {
              e.preventDefault();
              commitJumpPage();
            }}
          >
            <EngineNumberInput
              size="xs"
              align="center"
              min={1}
              max={totalPages}
              value={jumpVal}
              onValueChange={setJumpVal}
              onBlur={commitJumpPage}
              placeholder={String(page)}
              aria-label={t('pagination.jumpToPage')}
              wrapperClassName="!w-16"
            />
            <span className="text-[11px] font-mono tabular-nums text-[var(--uie-text-muted)]">
              / {totalPages}
            </span>
          </form>
        )}
      </nav>
    </div>
  );
};

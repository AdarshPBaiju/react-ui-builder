import React from 'react';
import type { FormSchema } from '../../core/schemas/form.schema';
import type { TableSchema } from '../../core/schemas/table.schema';
import { planFormSkeleton, planTableSkeleton } from '../../core/engines/loading-engine/skeleton-planner';
import { useUIControl } from '../providers/UIControlProvider';

export const AutoSkeleton: React.FC<{
  formSchema?: FormSchema;
  tableSchema?: TableSchema;
  visibleColumnIds?: string[];
  className?: string;
}> = ({ formSchema, tableSchema, visibleColumnIds, className = '' }) => {
  const { resolved } = useUIControl();
  const animClass =
    resolved.loading.animation === 'shimmer'
      ? 'uie-skeleton-shimmer'
      : resolved.loading.animation === 'pulse'
        ? 'uie-skeleton-pulse'
        : '';

  if (formSchema) {
    const plan = planFormSkeleton(formSchema);
    return (
      <div
        aria-busy="true"
        aria-label="Loading form"
        className={`uie-grid ${className}`}
        style={{ '--uie-grid-cols': 12 } as React.CSSProperties}
      >
        {plan.map((item) => (
          <div
            key={item.id}
            className="uie-grid-item space-y-2"
            style={{ '--uie-col-span': item.colSpan ?? 12 } as React.CSSProperties}
          >
            {item.kind !== 'heading' && item.kind !== 'toggle' && (
              <div
                className={`uie-skeleton-block ${animClass}`}
                style={{ height: 12, width: `${item.labelWidthPct ?? 40}%` }}
              />
            )}
            <div
              className={`uie-skeleton-block ${animClass}`}
              style={{ height: item.heightPx, width: '100%' }}
            />
          </div>
        ))}
      </div>
    );
  }

  if (tableSchema) {
    const plan = planTableSkeleton(tableSchema, visibleColumnIds, 5);
    return (
      <div aria-busy="true" aria-label="Loading table" className={`space-y-2 ${className}`}>
        <div
          className="grid gap-3"
          style={{ gridTemplateColumns: `repeat(${plan.columnCount}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: plan.columnCount }).map((_, idx) => (
            <div key={idx} className={`uie-skeleton-block ${animClass}`} style={{ height: 28 }} />
          ))}
        </div>
        {Array.from({ length: plan.rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="grid gap-3"
            style={{ gridTemplateColumns: `repeat(${plan.columnCount}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: plan.columnCount }).map((_, cIdx) => (
              <div key={cIdx} className={`uie-skeleton-block ${animClass}`} style={{ height: 34 }} />
            ))}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div aria-busy="true" className={`space-y-3 ${className}`}>
      <div className={`uie-skeleton-block ${animClass}`} style={{ height: 24, width: '40%' }} />
      <div className={`uie-skeleton-block ${animClass}`} style={{ height: 80, width: '100%' }} />
    </div>
  );
};

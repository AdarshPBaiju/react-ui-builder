import type { SizeHint } from '../../schemas/form.schema';

export interface LayoutFieldBox {
  id: string;
  sizeHint?: SizeHint;
  colSpan?: number;
  minWidthPx?: number;
  priority?: 1 | 2 | 3;
}

export interface ComputedGridPlacement {
  id: string;
  colSpan: number;
  hiddenOnCompact?: boolean;
}

const SIZE_HINT_SPAN: Record<SizeHint, number> = {
  xs: 3,
  sm: 4,
  md: 6,
  lg: 8,
  full: 12,
};

/**
 * Resolves container-aware column budget and field spans without Tailwind dynamic classes.
 * Balances trailing row items when pack === 'balance-last-row'.
 */
export function solveGridLayout(
  items: LayoutFieldBox[],
  containerWidthPx: number,
  options: { baseColumns?: number; pack?: 'strict' | 'dense' | 'balance-last-row' } = {}
): { columns: number; placements: ComputedGridPlacement[] } {
  const maxCols = options.baseColumns ?? 12;
  const effectiveCols =
    containerWidthPx < 520 ? 1 : containerWidthPx < 780 ? Math.min(maxCols, 6) : maxCols;

  const rawPlacements: ComputedGridPlacement[] = items.map((item) => {
    const requested = item.colSpan ?? (item.sizeHint ? SIZE_HINT_SPAN[item.sizeHint] : 12);
    const scaled =
      effectiveCols === 1
        ? 1
        : effectiveCols < maxCols
          ? Math.min(effectiveCols, Math.max(1, Math.round((requested / maxCols) * effectiveCols)))
          : Math.min(effectiveCols, Math.max(1, requested));

    return { id: item.id, colSpan: scaled };
  });

  if (options.pack === 'balance-last-row' && effectiveCols > 1 && rawPlacements.length > 0) {
    // Find items on the last row and stretch trailing span if an awkward single void remains
    let rowSum = 0;
    let lastRowStartIdx = 0;
    for (let i = 0; i < rawPlacements.length; i++) {
      const span = rawPlacements[i].colSpan;
      if (rowSum + span > effectiveCols) {
        lastRowStartIdx = i;
        rowSum = span;
      } else {
        rowSum += span;
      }
    }
    if (rowSum > 0 && rowSum < effectiveCols) {
      const lastRowCount = rawPlacements.length - lastRowStartIdx;
      const remainder = effectiveCols - rowSum;
      if (lastRowCount === 1 && remainder <= Math.floor(effectiveCols / 2)) {
        rawPlacements[lastRowStartIdx].colSpan = effectiveCols;
      }
    }
  }

  return { columns: effectiveCols, placements: rawPlacements };
}

/**
 * Packs toolbar actions by priority into visible vs overflow ("••• More") buckets.
 */
export function partitionOverflowActions<T extends { id: string; priority?: 1 | 2 | 3 }>(
  actions: T[],
  containerWidthPx: number,
  approxActionWidthPx = 120
): { visible: T[]; overflow: T[] } {
  if (containerWidthPx <= 0 || actions.length <= 1) {
    return { visible: actions, overflow: [] };
  }
  const maxVisible = Math.max(1, Math.floor((containerWidthPx - 48) / approxActionWidthPx));
  if (actions.length <= maxVisible) {
    return { visible: actions, overflow: [] };
  }

  const sortedByPriority = [...actions].sort((a, b) => (a.priority ?? 2) - (b.priority ?? 2));
  const visibleIds = new Set(sortedByPriority.slice(0, maxVisible).map((a) => a.id));

  return {
    visible: actions.filter((a) => visibleIds.has(a.id)),
    overflow: actions.filter((a) => !visibleIds.has(a.id)),
  };
}

/**
 * Computes uniform inline label width for a section and auto-stacks below threshold.
 */
export function computeInlineLabelMetrics(
  labels: string[],
  containerWidthPx: number,
  autoStackThresholdPx = 520,
  configuredWidth = '160px'
): { stacked: boolean; labelWidth: string } {
  if (containerWidthPx > 0 && containerWidthPx < autoStackThresholdPx) {
    return { stacked: true, labelWidth: '100%' };
  }
  if (labels.length === 0) {
    return { stacked: false, labelWidth: configuredWidth };
  }
  const longestChars = Math.max(...labels.map((l) => l.length));
  const estimatedPx = Math.min(240, Math.max(120, longestChars * 7.5 + 24));
  return { stacked: false, labelWidth: `${Math.round(estimatedPx)}px` };
}

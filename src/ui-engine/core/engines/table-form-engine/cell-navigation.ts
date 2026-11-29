/**
 * Pure-TS 2D Cell Navigation & Drag-Fill Range Solver for TableForm.
 */

export interface CellCoord {
  rowIdx: number;
  colIdx: number;
}

export interface MoveCellFocusResult {
  next: CellCoord;
  shouldAppendRow: boolean;
}

export function moveCellFocus(params: {
  current: CellCoord;
  direction: 'up' | 'down' | 'left' | 'right' | 'next' | 'prev';
  rowCount: number;
  colCount: number;
  autoAppendOnLastCell?: boolean;
}): MoveCellFocusResult {
  const { current, direction, rowCount, colCount, autoAppendOnLastCell = true } = params;
  const maxRow = Math.max(0, rowCount - 1);
  const maxCol = Math.max(0, colCount - 1);

  if (rowCount === 0 || colCount === 0) {
    return { next: { rowIdx: 0, colIdx: 0 }, shouldAppendRow: false };
  }

  let { rowIdx, colIdx } = current;

  if (direction === 'up') {
    rowIdx = Math.max(0, rowIdx - 1);
  } else if (direction === 'down') {
    if (rowIdx === maxRow && autoAppendOnLastCell) {
      return { next: { rowIdx: rowIdx + 1, colIdx }, shouldAppendRow: true };
    }
    rowIdx = Math.min(maxRow, rowIdx + 1);
  } else if (direction === 'left') {
    colIdx = Math.max(0, colIdx - 1);
  } else if (direction === 'right') {
    colIdx = Math.min(maxCol, colIdx + 1);
  } else if (direction === 'next') {
    if (colIdx < maxCol) {
      colIdx += 1;
    } else if (rowIdx < maxRow) {
      rowIdx += 1;
      colIdx = 0;
    } else if (autoAppendOnLastCell) {
      return { next: { rowIdx: rowIdx + 1, colIdx: 0 }, shouldAppendRow: true };
    }
  } else if (direction === 'prev') {
    if (colIdx > 0) {
      colIdx -= 1;
    } else if (rowIdx > 0) {
      rowIdx -= 1;
      colIdx = maxCol;
    }
  }

  return { next: { rowIdx, colIdx }, shouldAppendRow: false };
}

/**
 * Computes downward drag-fill values from a seed value.
 * Supports constant values, numeric increment when incrementSeries=true,
 * and trailing integer tokens like "Batch-001" -> "Batch-002", "Batch-003".
 */
export function computeDragFillValues(
  seedValue: unknown,
  count: number,
  options?: { incrementSeries?: boolean }
): unknown[] {
  if (count <= 0) return [];
  const increment = options?.incrementSeries ?? false;

  if (!increment) {
    return Array.from({ length: count }, () => seedValue);
  }

  if (typeof seedValue === 'number' && Number.isFinite(seedValue)) {
    return Array.from({ length: count }, (_, idx) => seedValue + idx + 1);
  }

  if (typeof seedValue === 'string') {
    const m = /^(.*?)(\d+)$/.exec(seedValue);
    if (m) {
      const prefix = m[1];
      const numStr = m[2];
      const base = Number(numStr);
      const padLen = numStr.length;
      return Array.from({ length: count }, (_, idx) =>
        `${prefix}${String(base + idx + 1).padStart(padLen, '0')}`
      );
    }
  }

  return Array.from({ length: count }, () => seedValue);
}

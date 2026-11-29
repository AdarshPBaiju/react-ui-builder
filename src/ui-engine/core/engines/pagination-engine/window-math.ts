export type PageToken = number | 'ellipsis-left' | 'ellipsis-right';

export function buildPaginationWindow(
  currentPage: number,
  totalPages: number,
  siblingCount = 1,
  boundaryCount = 1
): PageToken[] {
  if (totalPages <= 0) return [];
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const range = (start: number, end: number) =>
    start > end ? [] : Array.from({ length: end - start + 1 }, (_, i) => start + i);

  const startPages = range(1, Math.min(boundaryCount, totalPages));
  const endPages = range(Math.max(totalPages - boundaryCount + 1, boundaryCount + 1), totalPages);

  const siblingsStart = Math.max(
    Math.min(safePage - siblingCount, totalPages - boundaryCount - siblingCount * 2 - 1),
    boundaryCount + 2
  );
  const siblingsEnd = Math.min(
    Math.max(safePage + siblingCount, boundaryCount + siblingCount * 2 + 2),
    endPages.length > 0 ? endPages[0] - 2 : totalPages - 1
  );

  const tokens: PageToken[] = [...startPages];

  if (siblingsStart > boundaryCount + 2) {
    tokens.push('ellipsis-left');
  } else if (boundaryCount + 1 < totalPages - boundaryCount) {
    tokens.push(boundaryCount + 1);
  }

  tokens.push(...range(siblingsStart, siblingsEnd));

  if (siblingsEnd < totalPages - boundaryCount - 1) {
    tokens.push('ellipsis-right');
  } else if (totalPages - boundaryCount > boundaryCount) {
    tokens.push(totalPages - boundaryCount);
  }

  tokens.push(...endPages);
  // Deduplicate adjacent numbers cleanly
  return tokens.filter((t, idx) => idx === 0 || t !== tokens[idx - 1]);
}

/**
 * Preserves the user's top visible item index when switching page sizes (e.g. 25 -> 100).
 */
export function computePageAfterPageSizeChange(
  currentPage: number,
  oldPageSize: number,
  newPageSize: number,
  totalItems: number
): number {
  const firstVisibleIndex = Math.max(0, (currentPage - 1) * oldPageSize);
  const maxPage = Math.max(1, Math.ceil(totalItems / newPageSize));
  return Math.min(maxPage, Math.floor(firstVisibleIndex / newPageSize) + 1);
}

import { computePageAfterPageSizeChange } from './window-math';
import { CursorStack } from './cursor-stack';

export interface PaginationSnapshot {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  cursor: string | null;
  canPrev: boolean;
  canNext: boolean;
}

export class PaginationStore {
  private cursorStack = new CursorStack();
  private snapshot: PaginationSnapshot;
  private listeners = new Set<() => void>();

  constructor(initial: { page?: number; pageSize?: number; totalItems?: number } = {}) {
    const pageSize = initial.pageSize ?? 25;
    const totalItems = initial.totalItems ?? 0;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const page = Math.min(Math.max(1, initial.page ?? 1), totalPages);

    this.snapshot = {
      page,
      pageSize,
      totalItems,
      totalPages,
      cursor: null,
      canPrev: page > 1,
      canNext: page < totalPages,
    };
  }

  getSnapshot = (): PaginationSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setPage(nextPage: number) {
    const clamped = Math.min(Math.max(1, nextPage), this.snapshot.totalPages);
    this.snapshot = {
      ...this.snapshot,
      page: clamped,
      canPrev: clamped > 1,
      canNext: clamped < this.snapshot.totalPages,
    };
    this.emit();
  }

  setPageSize(newSize: number) {
    const nextPage = computePageAfterPageSizeChange(
      this.snapshot.page,
      this.snapshot.pageSize,
      newSize,
      this.snapshot.totalItems
    );
    const totalPages = Math.max(1, Math.ceil(this.snapshot.totalItems / newSize));
    this.cursorStack.reset();
    this.snapshot = {
      ...this.snapshot,
      pageSize: newSize,
      page: nextPage,
      totalPages,
      cursor: null,
      canPrev: nextPage > 1,
      canNext: nextPage < totalPages,
    };
    this.emit();
  }

  setTotalItems(totalItems: number) {
    const totalPages = Math.max(1, Math.ceil(totalItems / this.snapshot.pageSize));
    const page = Math.min(this.snapshot.page, totalPages);
    this.snapshot = {
      ...this.snapshot,
      totalItems,
      totalPages,
      page,
      canPrev: page > 1,
      canNext: page < totalPages,
    };
    this.emit();
  }

  pushCursorPage(nextCursor: string | null, hasMore: boolean) {
    if (nextCursor) this.cursorStack.pushNext(nextCursor);
    this.snapshot = {
      ...this.snapshot,
      cursor: this.cursorStack.getCurrentCursor(),
      canPrev: this.cursorStack.canGoPrev(),
      canNext: hasMore,
    };
    this.emit();
  }

  prevCursorPage() {
    const cur = this.cursorStack.goPrev();
    this.snapshot = {
      ...this.snapshot,
      cursor: cur,
      canPrev: this.cursorStack.canGoPrev(),
      canNext: true,
    };
    this.emit();
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}

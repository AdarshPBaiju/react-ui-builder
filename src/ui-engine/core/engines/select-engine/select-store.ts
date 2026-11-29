import type { SelectOption } from '../../schemas/form.schema';
import { RemoteOptionPager } from './remote-pager';

export interface SelectStoreSnapshot {
  open: boolean;
  query: string;
  activeIndex: number;
  items: SelectOption[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  nextCursor: string | null;
  page: number;
  error: string | null;
}

export class SelectStore {
  readonly pager = new RemoteOptionPager();
  private snapshot: SelectStoreSnapshot = {
    open: false,
    query: '',
    activeIndex: 0,
    items: [],
    loading: false,
    loadingMore: false,
    hasMore: false,
    nextCursor: null,
    page: 1,
    error: null,
  };
  private listeners = new Set<() => void>();

  getSnapshot = (): SelectStoreSnapshot => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  setOpen(open: boolean) {
    if (this.snapshot.open === open) return;
    this.snapshot = {
      ...this.snapshot,
      open,
      activeIndex: 0,
      query: open ? this.snapshot.query : '',
    };
    this.emit();
  }

  setQuery(query: string) {
    if (this.snapshot.query === query) return;
    this.snapshot = { ...this.snapshot, query, activeIndex: 0 };
    this.emit();
  }

  setActiveIndex(idx: number, totalCount = this.snapshot.items.length) {
    const max = Math.max(0, totalCount - 1);
    const clamped = Math.min(Math.max(0, idx), max);
    if (clamped === this.snapshot.activeIndex) return;
    this.snapshot = { ...this.snapshot, activeIndex: clamped };
    this.emit();
  }

  moveActive(delta: number, totalCount: number) {
    if (totalCount <= 0) return;
    const next = (this.snapshot.activeIndex + delta + totalCount) % totalCount;
    this.setActiveIndex(next, totalCount);
  }

  patch(partial: Partial<SelectStoreSnapshot>) {
    this.snapshot = { ...this.snapshot, ...partial };
    this.emit();
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}

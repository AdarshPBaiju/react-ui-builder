/**
 * Pure-TS Toast Queue & Lifecycle Store (zero React/DOM imports).
 */

export type ToastTone = 'info' | 'success' | 'warning' | 'danger' | 'loading';
export type ToastPosition =
  | 'top-right'
  | 'top-left'
  | 'top-center'
  | 'bottom-right'
  | 'bottom-left'
  | 'bottom-center';

export interface ToastAction {
  id: string;
  label: string;
  onClick: () => void;
}

export interface ToastItemInput {
  id?: string;
  tone: ToastTone;
  title: string;
  description?: string;
  durationMs?: number;
  dismissible?: boolean;
  dedupeKey?: string;
  undoLabel?: string;
  onUndo?: () => void;
  actions?: ToastAction[];
}

export interface ToastItemState {
  id: string;
  tone: ToastTone;
  title: string;
  description?: string;
  durationMs: number;
  dismissible: boolean;
  dedupeKey?: string;
  undoLabel?: string;
  onUndo?: () => void;
  actions?: ToastAction[];
  createdAt: number;
  paused: boolean;
  count: number;
}

export interface ToastStoreSnapshot {
  toasts: ToastItemState[];
  position: ToastPosition;
  maxVisible: number;
}

export class ToastStore {
  private snapshot: ToastStoreSnapshot;
  private listeners = new Set<() => void>();
  private seq = 0;

  constructor(opts: { position?: ToastPosition; maxVisible?: number } = {}) {
    this.snapshot = {
      toasts: [],
      position: opts.position ?? 'bottom-right',
      maxVisible: opts.maxVisible ?? 5,
    };
  }

  getSnapshot = (): ToastStoreSnapshot => this.snapshot;

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };

  private emit(next: Partial<ToastStoreSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...next };
    this.listeners.forEach((fn) => fn());
  }

  setConfig(opts: { position?: ToastPosition; maxVisible?: number }): void {
    this.emit({
      position: opts.position ?? this.snapshot.position,
      maxVisible: opts.maxVisible ?? this.snapshot.maxVisible,
    });
  }

  push(input: ToastItemInput): string {
    if (input.dedupeKey) {
      const existing = this.snapshot.toasts.find((t) => t.dedupeKey === input.dedupeKey);
      if (existing) {
        const updated = this.snapshot.toasts.map((t) =>
          t.id === existing.id
            ? {
                ...t,
                title: input.title,
                description: input.description,
                tone: input.tone,
                count: t.count + 1,
                createdAt: Date.now(),
              }
            : t
        );
        this.emit({ toasts: updated });
        return existing.id;
      }
    }

    this.seq += 1;
    const id = input.id ?? `toast_${Date.now().toString(36)}_${this.seq}`;
    const durationMs =
      input.durationMs !== undefined
        ? input.durationMs
        : input.tone === 'loading'
          ? 0
          : 4500;

    const item: ToastItemState = {
      id,
      tone: input.tone,
      title: input.title,
      description: input.description,
      durationMs,
      dismissible: input.dismissible ?? true,
      dedupeKey: input.dedupeKey,
      undoLabel: input.undoLabel,
      onUndo: input.onUndo,
      actions: input.actions,
      createdAt: Date.now(),
      paused: false,
      count: 1,
    };

    this.emit({ toasts: [...this.snapshot.toasts, item] });
    return id;
  }

  update(id: string, patch: Partial<Omit<ToastItemInput, 'id'>>): void {
    this.emit({
      toasts: this.snapshot.toasts.map((t) =>
        t.id === id
          ? {
              ...t,
              ...patch,
              durationMs:
                patch.durationMs !== undefined
                  ? patch.durationMs
                  : patch.tone && patch.tone !== 'loading' && t.durationMs === 0
                    ? 4000
                    : t.durationMs,
              createdAt: Date.now(),
            }
          : t
      ),
    });
  }

  setPaused(id: string, paused: boolean): void {
    this.emit({
      toasts: this.snapshot.toasts.map((t) => (t.id === id ? { ...t, paused } : t)),
    });
  }

  dismiss(id: string): void {
    this.emit({ toasts: this.snapshot.toasts.filter((t) => t.id !== id) });
  }

  dismissAll(): void {
    this.emit({ toasts: [] });
  }

  async promise<T>(
    promiseOrFn: Promise<T> | (() => Promise<T>),
    msgs: {
      loading: string;
      success: string | ((val: T) => string);
      error: string | ((err: unknown) => string);
    }
  ): Promise<T> {
    const id = this.push({ tone: 'loading', title: msgs.loading, durationMs: 0 });
    try {
      const res = await (typeof promiseOrFn === 'function' ? promiseOrFn() : promiseOrFn);
      const title = typeof msgs.success === 'function' ? msgs.success(res) : msgs.success;
      this.update(id, { tone: 'success', title, durationMs: 3800 });
      return res;
    } catch (err) {
      const title = typeof msgs.error === 'function' ? msgs.error(err) : msgs.error;
      this.update(id, { tone: 'danger', title, durationMs: 5500 });
      throw err;
    }
  }
}

export const globalToastStore = new ToastStore();

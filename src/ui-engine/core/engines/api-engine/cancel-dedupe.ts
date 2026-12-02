/**
 * Keyed AbortController registry (auto-cancels superseded requests) +
 * in-flight GET deduplication so identical concurrent calls share 1 physical request.
 */
export class CancelDedupeController {
  private keyedControllers = new Map<string, AbortController>();
  private inFlightGets = new Map<string, Promise<unknown>>();

  acquireSignal(cancelKey?: string, externalSignal?: AbortSignal): AbortSignal {
    const controller = new AbortController();

    if (cancelKey) {
      const prev = this.keyedControllers.get(cancelKey);
      if (prev) prev.abort();
      this.keyedControllers.set(cancelKey, controller);
    }

    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
      }
    }

    return controller.signal;
  }

  releaseCancelKey(cancelKey?: string, signal?: AbortSignal) {
    if (cancelKey) {
      const current = this.keyedControllers.get(cancelKey);
      // A superseded request must not release the controller registered by its successor.
      if (!signal || current?.signal === signal) this.keyedControllers.delete(cancelKey);
    }
  }

  dedupeGet<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const existing = this.inFlightGets.get(key);
    if (existing) {
      return existing as Promise<T>;
    }
    const promise = fn().finally(() => {
      this.inFlightGets.delete(key);
    });
    this.inFlightGets.set(key, promise);
    return promise;
  }

  abortAll() {
    for (const c of this.keyedControllers.values()) c.abort();
    this.keyedControllers.clear();
  }
}

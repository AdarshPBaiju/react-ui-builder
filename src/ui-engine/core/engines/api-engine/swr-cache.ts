interface CacheEntry<T = unknown> {
  data: T;
  etag?: string;
  tags: string[];
  storedAt: number;
  staleTimeMs: number;
}

export class SwrCache {
  private entries = new Map<string, CacheEntry>();

  constructor(private maxEntries = 300) {}

  get<T>(key: string): { hit: boolean; stale: boolean; entry?: CacheEntry<T> } {
    const entry = this.entries.get(key) as CacheEntry<T> | undefined;
    if (!entry) return { hit: false, stale: false };
    // Refresh LRU position
    this.entries.delete(key);
    this.entries.set(key, entry);
    const stale = Date.now() - entry.storedAt > entry.staleTimeMs;
    return { hit: true, stale, entry };
  }

  set<T>(key: string, data: T, staleTimeMs: number, tags: string[] = [], etag?: string) {
    if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest) this.entries.delete(oldest);
    }
    this.entries.set(key, {
      data,
      etag,
      tags,
      storedAt: Date.now(),
      staleTimeMs,
    });
  }

  touch(key: string) {
    const entry = this.entries.get(key);
    if (entry) {
      entry.storedAt = Date.now();
    }
  }

  invalidateTags(tags: string[]) {
    if (tags.length === 0) return;
    const tagSet = new Set(tags);
    for (const [k, entry] of this.entries.entries()) {
      if (entry.tags.some((t) => tagSet.has(t))) {
        this.entries.delete(k);
      }
    }
  }

  clear() {
    this.entries.clear();
  }
}

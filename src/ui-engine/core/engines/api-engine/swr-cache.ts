interface CacheEntry<T = unknown> {
  data: T;
  etag?: string;
  tags: string[];
  storedAt: number;
  staleTimeMs: number;
}

export class SwrCache {
  private entries = new Map<string, CacheEntry>();
  private tagVersions = new Map<string, number>();
  private generation = 0;

  constructor(private maxEntries = 300) {
    this.maxEntries = Number.isFinite(maxEntries) ? Math.max(0, Math.floor(maxEntries)) : 300;
  }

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
    if (this.maxEntries === 0) return;
    this.entries.delete(key);
    if (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest) this.entries.delete(oldest);
    }
    this.entries.set(key, {
      data,
      etag,
      tags,
      storedAt: Date.now(),
      staleTimeMs: Number.isFinite(staleTimeMs) ? Math.max(0, staleTimeMs) : 0,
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
    for (const tag of tagSet) this.tagVersions.set(tag, (this.tagVersions.get(tag) ?? 0) + 1);
    for (const [k, entry] of this.entries.entries()) {
      if (entry.tags.some((t) => tagSet.has(t))) {
        this.entries.delete(k);
      }
    }
  }

  getTagVersions(tags: string[]): Map<string, number> {
    return new Map([['$cache', this.generation], ...tags.map((tag) => [tag, this.tagVersions.get(tag) ?? 0] as [string, number])]);
  }

  areTagVersionsCurrent(versions: Map<string, number>): boolean {
    return [...versions].every(([tag, version]) => (this.tagVersions.get(tag) ?? 0) === version);
  }

  clear() {
    this.entries.clear();
    this.generation++;
    for (const tag of this.tagVersions.keys()) this.tagVersions.set(tag, this.tagVersions.get(tag)! + 1);
  }
}

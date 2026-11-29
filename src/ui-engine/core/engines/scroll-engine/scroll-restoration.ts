export interface ScrollCoordinates {
  top: number;
  left: number;
  updatedAt: number;
}

/**
 * Pure-TS LRU cache for route/tab scroll restoration (React 19.2 <Activity> & tab-engine compatible).
 */
export class ScrollRestorationStore {
  private map = new Map<string, ScrollCoordinates>();
  private readonly maxEntries: number;

  constructor(maxEntries = 100) {
    this.maxEntries = Math.max(10, maxEntries);
  }

  save(key: string, top: number, left = 0): void {
    if (!key) return;
    if (this.map.has(key)) {
      this.map.delete(key);
    }
    this.map.set(key, {
      top: Math.max(0, Math.round(top)),
      left: Math.max(0, Math.round(left)),
      updatedAt: Date.now(),
    });
    if (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) {
        this.map.delete(oldest);
      }
    }
  }

  get(key: string): ScrollCoordinates | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    // Touch LRU order
    this.map.delete(key);
    this.map.set(key, entry);
    return entry;
  }

  delete(key: string): boolean {
    return this.map.delete(key);
  }

  clear(): void {
    this.map.clear();
  }

  size(): number {
    return this.map.size;
  }
}

export const globalScrollRestorationStore = new ScrollRestorationStore(120);

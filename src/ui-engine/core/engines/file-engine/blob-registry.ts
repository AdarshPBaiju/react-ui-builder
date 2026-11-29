/**
 * Leak-proof registry tracking every generated Blob URL so removals or unmounts
 * always invoke URL.revokeObjectURL cleanly.
 */
export class BlobUrlRegistry {
  private urls = new Map<string, string>();

  create(key: string, blob: Blob): string {
    this.revoke(key);
    const url =
      typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
        ? URL.createObjectURL(blob)
        : `blob:mock/${key}`;
    this.urls.set(key, url);
    return url;
  }

  get(key: string): string | undefined {
    return this.urls.get(key);
  }

  revoke(key: string) {
    const existing = this.urls.get(key);
    if (!existing) return;
    if (typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(existing);
    }
    this.urls.delete(key);
  }

  revokeAll() {
    for (const key of [...this.urls.keys()]) {
      this.revoke(key);
    }
  }

  get activeCount(): number {
    return this.urls.size;
  }
}

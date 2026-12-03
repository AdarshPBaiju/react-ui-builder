import { BlobUrlRegistry } from './blob-registry';
import { verifyFileMagicSignature } from './magic-bytes';

const PREVIEW_MIME_BY_EXTENSION: Record<string, string> = {
  '.pdf': 'application/pdf', '.csv': 'text/csv', '.json': 'application/json', '.txt': 'text/plain',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.bmp': 'image/bmp', '.tif': 'image/tiff', '.tiff': 'image/tiff',
  '.md': 'text/markdown', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mkv': 'video/x-matroska',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.flac': 'audio/flac',
};
const TEXT_PREVIEW_MIMES = new Set([
  'application/json', 'application/xml', 'application/javascript', 'application/x-yaml',
]);
const TEXT_PREVIEW_EXTENSIONS = new Set([
  '.csv', '.txt', '.md', '.log', '.json', '.xml', '.yaml', '.yml', '.js', '.jsx', '.ts', '.tsx',
  '.css', '.html', '.htm', '.sql', '.sh', '.ps1', '.py', '.java', '.c', '.h', '.cpp', '.rs',
  '.go', '.toml', '.ini', '.env', '.rtf',
]);

export type UploadStatus =
  | 'queued'
  | 'uploading'
  | 'paused'
  | 'scanning'
  | 'verified'
  | 'quarantined'
  | 'failed'
  | 'cancelled';

export interface FileQueueItem {
  id: string;
  name: string;
  size: number;
  mime: string;
  status: UploadStatus;
  progressPct: number;
  previewUrl?: string;
  textContent?: string;
  remoteId?: string;
  error?: string;
  slotId?: string;
  expiryDate?: string;
  uncommitted?: boolean;
}

export interface UploadRunnerHooks {
  uploadFile: (
    file: File,
    options: { signal: AbortSignal; onProgress: (pct: number) => void; chunkSizeBytes: number }
  ) => Promise<{ remoteId: string; status?: UploadStatus }>;
  deleteOrphan?: (remoteId: string) => Promise<void>;
}

export class FileUploadQueue {
  readonly blobRegistry = new BlobUrlRegistry();
  private items: FileQueueItem[] = [];
  private filesMap = new Map<string, File>();
  private controllers = new Map<string, AbortController>();
  private activeCount = 0;
  private destroyed = false;
  private listeners = new Set<() => void>();

  constructor(
    private options: {
      maxConcurrent?: number;
      chunkSizeBytes?: number;
      verifyMagicBytes?: boolean;
      accept?: string[];
      maxSizeBytes?: number;
      minSizeBytes?: number;
      maxFiles?: number;
      hooks?: UploadRunnerHooks;
    } = {}
  ) {}

  getItems = (): FileQueueItem[] => this.items;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  async enqueue(files: File[], slotId?: string) {
    for (const file of files) {
      if (this.destroyed) return;
      const id = `f_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      if (this.options.maxFiles !== undefined && this.items.filter((item) => !['cancelled', 'failed'].includes(item.status)).length >= this.options.maxFiles) {
        this.items = [...this.items, { id, name: file.name, size: file.size, mime: file.type || 'application/octet-stream', status: 'failed', progressPct: 0, error: `You can upload up to ${this.options.maxFiles} file${this.options.maxFiles === 1 ? '' : 's'}.`, slotId }];
        this.emit();
        continue;
      }

      if (this.options.minSizeBytes !== undefined && file.size < this.options.minSizeBytes) {
        this.items = [...this.items, { id, name: file.name, size: file.size, mime: file.type || 'application/octet-stream', status: 'failed', progressPct: 0, error: `File is smaller than the minimum size (${Math.ceil(this.options.minSizeBytes / 1024)} KB).`, slotId }];
        this.emit();
        continue;
      }

      if (this.options.maxSizeBytes !== undefined && file.size > this.options.maxSizeBytes) {
        this.items = [
          ...this.items,
          {
            id,
            name: file.name,
            size: file.size,
            mime: file.type || 'application/octet-stream',
            status: 'failed',
            progressPct: 0,
            error: `File exceeds max size limit (${Math.round(this.options.maxSizeBytes / 1024)} KB).`,
            slotId,
          },
        ];
        this.emit();
        continue;
      }

      if (this.options.verifyMagicBytes !== false) {
        const check = await verifyFileMagicSignature(file, file.type, this.options.accept, file.name);
        if (this.destroyed) return;
        if (!check.ok) {
          this.items = [
            ...this.items,
            {
              id,
              name: file.name,
              size: file.size,
              mime: file.type || 'application/octet-stream',
              status: 'failed',
              progressPct: 0,
              error: check.reason,
              slotId,
            },
          ];
          this.emit();
          continue;
        }
      }

      const extension = file.name.toLowerCase().match(/\.[^.]+$/)?.[0] ?? '';
      const mime = file.type || PREVIEW_MIME_BY_EXTENSION[extension] || 'application/octet-stream';
      // Keep a local object URL for every accepted format so renderer plugins can
      // fetch/decode binary formats (Office, archives, CAD, etc.) without needing
      // a second copy of the original File in the form value.
      const previewUrl = this.blobRegistry.create(id, file);
      let textContent: string | undefined;
      if (
        file.size <= 1024 * 1024 &&
        (mime.startsWith('text/') || TEXT_PREVIEW_MIMES.has(mime) || TEXT_PREVIEW_EXTENSIONS.has(extension))
      ) {
        try {
          textContent = await file.text();
        } catch {
          textContent = undefined;
        }
        if (this.destroyed) return;
      }

      this.filesMap.set(id, file);
      this.items = [
        ...this.items,
        {
          id,
          name: file.name,
          size: file.size,
          mime,
          status: 'queued',
          progressPct: 0,
          previewUrl,
          textContent,
          slotId,
        },
      ];
      this.emit();
    }

    this.pump();
  }

  private pump() {
    if (this.destroyed) return;
    const max = this.options.maxConcurrent ?? 3;
    while (this.activeCount < max) {
      const next = this.items.find((i) => i.status === 'queued');
      if (!next) break;
      void this.runUpload(next.id);
    }
  }

  private async runUpload(id: string) {
    const file = this.filesMap.get(id);
    if (!file) return;

    const ctrl = new AbortController();
    this.controllers.set(id, ctrl);
    this.activeCount++;
    this.patchItem(id, { status: 'uploading', error: undefined });

    try {
      if (!this.options.hooks?.uploadFile) {
        // FE-local driver completes cleanly in memory
        this.patchItem(id, { status: 'verified', progressPct: 100, remoteId: id });
      } else {
        const res = await this.options.hooks.uploadFile(file, {
          signal: ctrl.signal,
          chunkSizeBytes: this.options.chunkSizeBytes ?? 5 * 1024 * 1024,
          onProgress: (pct) => this.patchItem(id, { progressPct: pct }),
        });
        this.patchItem(id, {
          status: res.status ?? 'verified',
          progressPct: 100,
          remoteId: res.remoteId,
          uncommitted: true,
        });
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === 'AbortError' || ctrl.signal.aborted) {
        const cur = this.items.find((i) => i.id === id);
        if (cur && cur.status !== 'paused' && cur.status !== 'cancelled') {
          this.patchItem(id, { status: 'cancelled' });
        }
      } else {
        this.patchItem(id, {
          status: 'failed',
          error: err instanceof Error ? err.message : 'Upload failed',
        });
      }
    } finally {
      this.controllers.delete(id);
      this.activeCount = Math.max(0, this.activeCount - 1);
      this.pump();
    }
  }

  pause(id: string) {
    const item = this.items.find((entry) => entry.id === id);
    if (!item || !['queued', 'uploading'].includes(item.status)) return;
    if (item.status === 'queued') {
      this.patchItem(id, { status: 'paused' });
      return;
    }
    this.patchItem(id, { status: 'paused' });
    this.controllers.get(id)?.abort();
  }

  resume(id: string) {
    const item = this.items.find((i) => i.id === id);
    if (!item || item.status !== 'paused') return;
    this.patchItem(id, { status: 'queued' });
    this.pump();
  }

  cancel(id: string) {
    if (!this.items.some((item) => item.id === id)) return;
    this.patchItem(id, { status: 'cancelled' });
    this.controllers.get(id)?.abort();
    this.blobRegistry.revoke(id);
  }

  remove(id: string) {
    this.cancel(id);
    this.filesMap.delete(id);
    this.items = this.items.filter((i) => i.id !== id);
    this.emit();
  }

  async deleteUncommittedFiles(): Promise<string[]> {
    const deletedIds: string[] = [];
    const uncommitted = this.items.filter((i) => i.uncommitted && i.remoteId);
    for (const item of uncommitted) {
      if (item.remoteId) {
        await this.options.hooks?.deleteOrphan?.(item.remoteId);
        deletedIds.push(item.remoteId);
        item.uncommitted = false;
      }
    }
    return deletedIds;
  }

  commitAll() {
    this.items = this.items.map((i) => ({ ...i, uncommitted: false }));
    this.emit();
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    for (const c of this.controllers.values()) c.abort();
    this.controllers.clear();
    this.items = this.items.map((item) => ['queued', 'uploading', 'paused'].includes(item.status)
      ? { ...item, status: 'cancelled' }
      : item);
    this.filesMap.clear();
    this.blobRegistry.revokeAll();
    this.emit();
    this.listeners.clear();
  }

  private patchItem(id: string, patch: Partial<FileQueueItem>) {
    this.items = this.items.map((i) => (i.id === id ? { ...i, ...patch } : i));
    this.emit();
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}

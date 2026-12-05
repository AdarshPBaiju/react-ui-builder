import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Eye, FileUp, Pause, Play, Trash2, UploadCloud, X } from 'lucide-react';
import { describeAcceptedFormats } from '../../../core/engines/file-engine/magic-bytes';
import { FileUploadQueue, type FileQueueItem } from '../../../core/engines/file-engine/upload-queue';
import type { FieldComponentProps } from '../../providers/RegistryProvider';
import { resolveFileRenderer, useComponentRegistry } from '../../providers/RegistryProvider';
import { useUIControl } from '../../providers/UIControlProvider';
import { Badge } from '../../primitives/BadgeAvatar';
import { EngineButton } from '../../primitives/Button';
import { ProgressBar } from '../../primitives/FeedbackStates';
import { DocumentViewerDrawer } from '../../../plugins/doc-viewer/DocumentViewerDrawer';

const DefaultFilePreview: React.FC<{ item: FileQueueItem; onClose: () => void }> = ({ item, onClose }) => (
  <DocumentViewerDrawer
    open
    documents={[
      {
        id: item.id,
        name: item.name,
        mime: item.mime,
        sizeBytes: item.size,
        url: item.previewUrl,
        textContent: item.textContent,
        scanStatus:
          item.status === 'quarantined' || item.status === 'scanning'
            ? item.status
            : item.status === 'verified'
              ? 'verified'
              : undefined,
      },
    ]}
    onClose={onClose}
  />
);

export const FileUploadField: React.FC<
  FieldComponentProps & { inputId: string; onPreviewItem?: (item: FileQueueItem) => void }
> = ({
  field,
  onChange,
  onBlur,
  disabled,
  readOnly,
  inputId,
  onPreviewItem,
}) => {
  const { resolved } = useUIControl();
  const registry = useComponentRegistry();
  const cfg = field.fileConfig ?? {};
  const [previewItem, setPreviewItem] = useState<FileQueueItem | null>(null);

  const supportedFormats = useMemo(
    () => describeAcceptedFormats(cfg.accept),
    [cfg.accept]
  );

  const acceptAttr = useMemo(() => {
    if (cfg.accept && cfg.accept.length > 0) return cfg.accept.join(',');
    return supportedFormats.flatMap((f) => [...f.extensions, ...f.mimes]).join(',');
  }, [cfg.accept, supportedFormats]);

  const queue = useMemo(
    () =>
      new FileUploadQueue({
        maxConcurrent: resolved.files.upload.maxConcurrentUploads,
        chunkSizeBytes: resolved.files.upload.chunkSizeBytes,
        verifyMagicBytes: cfg.verifyMagicBytes ?? resolved.files.upload.verifyMagicBytes,
        accept: cfg.accept,
        maxSizeBytes: cfg.maxSizeBytes,
        minSizeBytes: cfg.minSizeBytes,
        maxFiles: cfg.maxFiles,
      }),
    [
      resolved.files.upload.maxConcurrentUploads,
      resolved.files.upload.chunkSizeBytes,
      resolved.files.upload.verifyMagicBytes,
      cfg.verifyMagicBytes,
      cfg.accept,
      cfg.maxSizeBytes,
      cfg.minSizeBytes,
      cfg.maxFiles,
    ]
  );

  useEffect(() => () => queue.destroy(), [queue]);

  const items = useSyncExternalStore(queue.subscribe, queue.getItems, queue.getItems);
  const activeFileCount = items.filter((item) => !['cancelled', 'failed'].includes(item.status)).length;

  const handleFiles = async (fileList: FileList | null, slotId?: string) => {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    const isSingle = cfg.multiple === false || Boolean(slotId);
    const accepted = isSingle ? incoming.slice(0, 1) : incoming;
    if (isSingle) {
      const existing = queue.getItems().filter((item) => slotId ? item.slotId === slotId : true);
      existing.forEach((item) => queue.remove(item.id));
    }
    await queue.enqueue(accepted, slotId);
    onChange(queue.getItems(), { discrete: true });
    onBlur();
  };

  const openPreview = (item: FileQueueItem) => {
    if (onPreviewItem) {
      onPreviewItem(item);
    } else {
      setPreviewItem(item);
    }
  };

  const PreviewRenderer = previewItem
    ? resolveFileRenderer(registry.filePreviewRenderers, previewItem.mime, previewItem.name) ?? DefaultFilePreview
    : null;
  const previewModal = previewItem && PreviewRenderer ? (
    <PreviewRenderer key={previewItem.id} item={previewItem} onClose={() => setPreviewItem(null)} />
  ) : null;

  if (field.presentation === 'structured-slots' && cfg.structuredSlots?.length) {
    return (
      <div id={inputId} className={`space-y-2.5 w-full ${field.uiOverride?.stretch ? 'uie-file-stretch' : ''}`}>
        {cfg.structuredSlots.map((slot) => {
          const matched = items.find((i) => i.slotId === slot.id);
          const slotFormats = describeAcceptedFormats(slot.accept ?? cfg.accept);
          return (
            <div
              key={slot.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-input-shadow)] hover:border-[var(--uie-border-strong)] transition-colors"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs font-semibold text-[var(--uie-text-primary)]">
                  {slot.label} {slot.required && <span className="text-[var(--uie-danger)]">*</span>}
                </div>
                {matched ? (
                  <div className="text-[11px] text-[var(--uie-text-secondary)] flex items-center gap-1.5 flex-wrap">
                    <span className="truncate font-medium">{matched.name}</span>
                    <Badge tone={matched.status === 'verified' ? 'success' : 'danger'}>{matched.status}</Badge>
                    {matched.error && <span className="text-[var(--uie-danger)]">{matched.error}</span>}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[11px] text-[var(--uie-text-muted)] mr-1">Supported:</span>
                    {slotFormats.slice(0, 6).map((fmt) => (
                      <span
                        key={fmt.id}
                        className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] border border-[var(--uie-border-subtle)]"
                      >
                        {fmt.label}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {matched && (
                  <EngineButton
                    type="button"
                    onClick={() => openPreview(matched)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] hover:bg-[var(--uie-bg-hover)] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    Preview
                  </EngineButton>
                )}
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] hover:border-[var(--uie-accent-primary)] hover:text-[var(--uie-accent-primary)] cursor-pointer transition-colors">
                  <UploadCloud className="w-3.5 h-3.5" />
                  {matched ? 'Replace' : 'Upload'}
                  <input
                    type="file"
                    className="sr-only"
                    disabled={disabled || readOnly}
                    accept={slot.accept?.join(',') ?? acceptAttr}
                    onChange={(e) => { void handleFiles(e.target.files, slot.id); e.currentTarget.value = ''; }}
                  />
                </label>
              </div>
            </div>
          );
        })}
        {previewModal}
      </div>
    );
  }

  return (
    <div
      id={inputId}
      className={`space-y-2.5 w-full ${field.uiOverride?.stretch ? 'uie-file-stretch' : ''}`}
      onPaste={(e) => {
        if (disabled || readOnly || !resolved.files.upload.allowClipboardPaste) return;
        const files = e.clipboardData.files;
        if (files && files.length > 0) void handleFiles(files);
      }}
    >
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!disabled && !readOnly) void handleFiles(e.dataTransfer.files);
        }}
        className={`uie-specialty-input group flex flex-col items-center justify-center gap-2 p-6 rounded-[var(--uie-radius-md)] border-2 border-dashed border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)]/70 hover:bg-[var(--uie-accent-soft)]/25 hover:border-[var(--uie-accent-primary)] shadow-[var(--uie-input-shadow)] text-center cursor-pointer transition-[color,background-color,border-color,box-shadow] duration-150 ${
          disabled || readOnly ? 'opacity-60 pointer-events-none' : ''
        }`}
      >
        <div className="w-10 h-10 rounded-full bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] inline-flex items-center justify-center group-hover:scale-105 transition-transform">
          <FileUp className="w-5 h-5" />
        </div>
        <div className="text-xs font-semibold text-[var(--uie-text-primary)]">
          Drag & drop files, paste screenshot, or click to browse
        </div>

        {/* Supported formats showcase chips */}
        <div className="flex flex-wrap items-center justify-center gap-1 max-w-md pt-0.5">
          {supportedFormats.map((fmt) => (
            <span
              key={fmt.id}
              className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] border border-[var(--uie-border-subtle)]"
            >
              {fmt.label}
            </span>
          ))}
        {cfg.minSizeBytes !== undefined && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] font-semibold">
              Min {formatBytes(cfg.minSizeBytes)}
            </span>
          )}
          {cfg.maxSizeBytes !== undefined && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold">
              Max {formatBytes(cfg.maxSizeBytes)}
            </span>
          )}
          {cfg.maxFiles !== undefined && <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold">{Math.max(0, cfg.maxFiles - activeFileCount)} of {cfg.maxFiles} slots left</span>}
        </div>

        <input
          type="file"
          className="sr-only"
          multiple={cfg.multiple !== false && (cfg.maxFiles === undefined || cfg.maxFiles > 1)}
          disabled={disabled || readOnly}
          accept={acceptAttr}
          onChange={(e) => { void handleFiles(e.target.files); e.currentTarget.value = ''; }}
        />
      </label>

      {items.length > 0 && (
        <ul className="space-y-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-sm)] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  {item.mime.startsWith('image/') && item.previewUrl ? (
                    <img src={item.previewUrl} alt="" className="w-8 h-8 rounded object-cover shrink-0 border border-[var(--uie-border-subtle)]" />
                  ) : (
                    <FileUp aria-hidden="true" className="w-4 h-4 shrink-0 text-[var(--uie-text-muted)]" />
                  )}
                  <span title={item.name} className="min-w-0 truncate font-semibold text-[var(--uie-text-primary)]">{item.name}</span>
                  <span className="shrink-0 text-[10px] text-[var(--uie-text-muted)]">{formatBytes(item.size)}</span>
                  <Badge
                    tone={
                      item.status === 'verified'
                        ? 'success'
                        : item.status === 'failed' || item.status === 'quarantined'
                          ? 'danger'
                          : 'info'
                    }
                  >
                    {item.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-1">
                  <EngineButton
                    type="button"
                    aria-label="Preview file"
                    disabled={!item.previewUrl}
                    onClick={() => openPreview(item)}
                    className="p-1 rounded hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </EngineButton>
                  {item.status === 'uploading' && (
                    <EngineButton type="button" aria-label="Pause upload" onClick={() => queue.pause(item.id)} className="p-1 rounded hover:bg-[var(--uie-bg-hover)] cursor-pointer">
                      <Pause className="w-3.5 h-3.5" />
                    </EngineButton>
                  )}
                  {item.status === 'paused' && (
                    <EngineButton type="button" aria-label="Resume upload" onClick={() => queue.resume(item.id)} className="p-1 rounded hover:bg-[var(--uie-bg-hover)] cursor-pointer">
                      <Play className="w-3.5 h-3.5" />
                    </EngineButton>
                  )}
                  {item.status === 'uploading' && (
                    <EngineButton type="button" aria-label="Cancel upload" onClick={() => queue.cancel(item.id)} className="p-1 rounded hover:bg-[var(--uie-bg-hover)] cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </EngineButton>
                  )}
                  <EngineButton
                    type="button"
                    aria-label="Remove file"
                    onClick={() => {
                      queue.remove(item.id);
                      onChange(queue.getItems(), { discrete: true });
                    }}
                    className="p-1 rounded hover:bg-[var(--uie-danger-soft)] text-[var(--uie-danger)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </EngineButton>
                </div>
              </div>
              {item.status === 'uploading' && <ProgressBar value={item.progressPct} />}
              {item.error && <div className="text-[11px] text-[var(--uie-danger)]">{item.error}</div>}
            </li>
          ))}
        </ul>
      )}
      {previewModal}
    </div>
  );
};

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

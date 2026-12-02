import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Eye, FileText, FileUp, Pause, Play, Trash2, UploadCloud, X } from 'lucide-react';
import { describeAcceptedFormats } from '../../../core/engines/file-engine/magic-bytes';
import { FileUploadQueue, type FileQueueItem } from '../../../core/engines/file-engine/upload-queue';
import type { FieldComponentProps } from '../../providers/RegistryProvider';
import { useUIControl } from '../../providers/UIControlProvider';
import { Badge } from '../../primitives/BadgeAvatar';
import { EngineButton } from '../../primitives/Button';
import { ProgressBar } from '../../primitives/FeedbackStates';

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
      }),
    [
      resolved.files.upload.maxConcurrentUploads,
      resolved.files.upload.chunkSizeBytes,
      resolved.files.upload.verifyMagicBytes,
      cfg.verifyMagicBytes,
      cfg.accept,
      cfg.maxSizeBytes,
    ]
  );

  useEffect(() => () => queue.destroy(), [queue]);

  const items = useSyncExternalStore(queue.subscribe, queue.getItems, queue.getItems);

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

  const previewModal = previewItem ? (
    <div className="fixed inset-0 z-[95] flex items-center justify-center bg-black/55 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Preview ${previewItem.name}`}
        className="w-full max-w-lg rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-lg)] overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)]">
          <div className="flex items-center gap-2 text-xs font-semibold truncate">
            <FileText className="w-4 h-4 text-[var(--uie-accent-primary)] shrink-0" />
            <span className="truncate">{previewItem.name}</span>
          </div>
          <EngineButton
            type="button"
            aria-label="Close preview"
            onClick={() => setPreviewItem(null)}
            className="p-1 rounded hover:bg-[var(--uie-bg-hover)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </EngineButton>
        </div>
        <div className="p-5 flex flex-col items-center gap-3 text-xs">
          {previewItem.previewUrl ? (
            <img src={previewItem.previewUrl} alt={previewItem.name} className="max-h-72 rounded border border-[var(--uie-border-subtle)]" />
          ) : (
            <div className="p-6 rounded-[var(--uie-radius-md)] bg-[var(--uie-bg-subtle)] text-center space-y-1 w-full">
              <div className="font-semibold text-[var(--uie-text-primary)]">{previewItem.name}</div>
              <div className="text-[var(--uie-text-muted)]">
                MIME: {previewItem.mime} · {(previewItem.size / 1024).toFixed(1)} KB
              </div>
              <Badge tone={previewItem.status === 'verified' ? 'success' : 'info'}>{previewItem.status}</Badge>
            </div>
          )}
        </div>
      </div>
    </div>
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
        className={`group flex flex-col items-center justify-center gap-2 p-6 rounded-[var(--uie-radius-md)] border-2 border-dashed border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)]/70 hover:bg-[var(--uie-accent-soft)]/25 hover:border-[var(--uie-accent-primary)] shadow-[var(--uie-input-shadow)] text-center cursor-pointer transition-all ${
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
          {cfg.maxSizeBytes && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold">
              Max {cfg.maxSizeBytes >= 1024 * 1024 ? `${(cfg.maxSizeBytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(cfg.maxSizeBytes / 1024)} KB`}
            </span>
          )}
        </div>

        <input
          type="file"
          className="sr-only"
          multiple={cfg.multiple !== false}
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
                  {item.previewUrl && (
                    <img src={item.previewUrl} alt={item.name} className="w-8 h-8 rounded object-cover shrink-0 border border-[var(--uie-border-subtle)]" />
                  )}
                  <span className="truncate font-semibold text-[var(--uie-text-primary)]">{item.name}</span>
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

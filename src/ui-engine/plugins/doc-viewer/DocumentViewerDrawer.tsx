import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Maximize2, RotateCw, SplitSquareHorizontal, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useUIControl } from '../../react/providers/UIControlProvider';
import { Button, IconButton } from '../../react/primitives/Button';
import { Badge } from '../../react/primitives/BadgeAvatar';

export interface PreviewDocumentItem {
  id: string;
  name: string;
  mime: string;
  sizeBytes: number;
  url?: string;
  textContent?: string;
  sha256?: string;
  scanStatus?: 'verified' | 'scanning' | 'quarantined';
}

export const DocumentViewerDrawer: React.FC<{
  open: boolean;
  documents: PreviewDocumentItem[];
  initialDocId?: string;
  allowDownload?: boolean;
  watermarkText?: string;
  verifySidePanel?: React.ReactNode;
  onClose: () => void;
}> = ({
  open,
  documents,
  initialDocId,
  allowDownload = true,
  watermarkText,
  verifySidePanel,
  onClose,
}) => {
  const { resolved } = useUIControl();
  const [activeId, setActiveId] = useState(initialDocId ?? documents[0]?.id);
  const [zoom, setZoom] = useState(1);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [splitVerify, setSplitVerify] = useState(Boolean(verifySidePanel));
  const [fullscreen, setFullscreen] = useState(false);

  if (!open || documents.length === 0) return null;

  const idx = Math.max(0, documents.findIndex((d) => d.id === activeId));
  const doc = documents[idx] ?? documents[0];
  const wm = watermarkText ?? resolved.files.viewer.watermarkTemplate ?? 'CONFIDENTIAL';

  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/55">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Document Viewer: ${doc.name}`}
        style={{
          width: fullscreen ? '100vw' : splitVerify ? 'min(96vw, 1180px)' : `min(94vw, ${resolved.files.viewer.defaultWidthPx}px)`,
        }}
        className="h-full flex flex-col bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] border-l border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)]"
      >
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-semibold truncate">{doc.name}</span>
            <Badge tone={doc.scanStatus === 'quarantined' ? 'danger' : 'success'}>
              {doc.scanStatus ?? 'verified'}
            </Badge>
          </div>

          <div className="flex items-center gap-1">
            <IconButton ariaLabel="Zoom out" size="xs" variant="ghost" intent="neutral" icon={<ZoomOut className="w-3.5 h-3.5" />} onClick={() => setZoom((z) => Math.max(0.25, z - 0.25))} />
            <span className="text-xs font-mono px-1">{Math.round(zoom * 100)}%</span>
            <IconButton ariaLabel="Zoom in" size="xs" variant="ghost" intent="neutral" icon={<ZoomIn className="w-3.5 h-3.5" />} onClick={() => setZoom((z) => Math.min(4, z + 0.25))} />
            <IconButton ariaLabel="Rotate 90 degrees" size="xs" variant="ghost" intent="neutral" icon={<RotateCw className="w-3.5 h-3.5" />} onClick={() => setRotateDeg((r) => (r + 90) % 360)} />

            {verifySidePanel && (
              <Button size="xs" variant={splitVerify ? 'solid' : 'outline'} intent="neutral" leftIcon={<SplitSquareHorizontal className="w-3.5 h-3.5" />} onClick={() => setSplitVerify((s) => !s)}>
                Split Verify
              </Button>
            )}
            {allowDownload && doc.url && (
              <a
                href={doc.url}
                download={doc.name}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-[var(--uie-border-default)] hover:bg-[var(--uie-bg-hover)]"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            )}
            <IconButton ariaLabel="Fullscreen" size="xs" variant="ghost" intent="neutral" icon={<Maximize2 className="w-3.5 h-3.5" />} onClick={() => setFullscreen((f) => !f)} />
            <IconButton ariaLabel="Close viewer" size="xs" variant="ghost" intent="neutral" icon={<X className="w-4 h-4" />} onClick={onClose} />
          </div>
        </header>

        <div className="flex-1 flex min-h-0">
          <div className="relative flex-1 overflow-auto bg-[var(--uie-bg-canvas)] flex items-center justify-center p-6">
            {/* RBAC non-selectable diagonal watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none fixed opacity-15 text-xl font-bold tracking-widest -rotate-24 text-[var(--uie-text-primary)]"
            >
              {wm}
            </div>

            <div
              style={{
                transform: `scale(${zoom}) rotate(${rotateDeg}deg)`,
                transition: 'transform 120ms ease-out',
              }}
              className="max-w-full"
            >
              {doc.mime.startsWith('image/') && doc.url ? (
                <img src={doc.url} alt={doc.name} className="max-h-[70vh] rounded shadow" />
              ) : doc.textContent ? (
                <pre className="p-4 rounded bg-[var(--uie-bg-surface)] border border-[var(--uie-border-default)] text-xs font-mono max-w-2xl overflow-auto">
                  {doc.textContent}
                </pre>
              ) : (
                <div className="p-8 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-center space-y-2 text-xs">
                  <div className="font-semibold text-sm">{doc.name}</div>
                  <div className="text-[var(--uie-text-muted)]">
                    MIME: {doc.mime} · {(doc.sizeBytes / 1024).toFixed(1)} KB
                  </div>
                  {doc.sha256 && <div className="font-mono text-[11px]">SHA-256: {doc.sha256}</div>}
                </div>
              )}
            </div>
          </div>

          {splitVerify && verifySidePanel && (
            <aside className="w-96 border-l border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-4 overflow-y-auto">
              {verifySidePanel}
            </aside>
          )}
        </div>

        {documents.length > 1 && (
          <footer className="flex items-center justify-between px-4 py-2 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)] text-xs">
            <Button
              size="xs"
              variant="ghost"
              intent="neutral"
              disabled={idx <= 0}
              leftIcon={<ChevronLeft className="w-3.5 h-3.5" />}
              onClick={() => setActiveId(documents[idx - 1].id)}
            >
              Prev File
            </Button>
            <span className="font-mono">
              {idx + 1} / {documents.length}
            </span>
            <Button
              size="xs"
              variant="ghost"
              intent="neutral"
              disabled={idx >= documents.length - 1}
              rightIcon={<ChevronRight className="w-3.5 h-3.5" />}
              onClick={() => setActiveId(documents[idx + 1].id)}
            >
              Next File
            </Button>
          </footer>
        )}
      </div>
    </div>
  );
};

export default DocumentViewerDrawer;

import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Maximize2, RotateCw, SplitSquareHorizontal, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useUIControl } from '../../react/providers/UIControlProvider';
import { Button, IconButton } from '../../react/primitives/Button';
import { Badge } from '../../react/primitives/BadgeAvatar';
import { resolveFileRenderer, useComponentRegistry } from '../../react/providers/RegistryProvider';

const PdfCanvasViewer = lazy(() => import('./PdfCanvasViewer').then((module) => ({ default: module.PdfCanvasViewer })));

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
  allowDownload,
  watermarkText,
  verifySidePanel,
  onClose,
}) => {
  const { resolved } = useUIControl();
  const registry = useComponentRegistry();
  const [activeId, setActiveId] = useState(initialDocId ?? documents[0]?.id);
  const [zoom, setZoom] = useState(1);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [splitVerify, setSplitVerify] = useState(resolved.files.viewer.defaultMode === 'drawer-split' && Boolean(verifySidePanel));
  const [fullscreen, setFullscreen] = useState(false);
  const [placement, setPlacement] = useState<'left' | 'right' | 'bottom' | 'fullscreen'>(() => {
    const preferred = resolved.files.viewer.defaultMode === 'modal-fullscreen' ? 'fullscreen' : 'right';
    const allowed = resolved.files.viewer.placements;
    return allowed?.length && !allowed.includes(preferred) ? allowed[0] : preferred;
  });
  const [drawerWidth, setDrawerWidth] = useState(resolved.files.viewer.defaultWidthPx);
  const [drawerHeight, setDrawerHeight] = useState(Math.round((typeof window === 'undefined' ? 900 : window.innerHeight) * 0.68));
  const resizing = useRef(false);
  const pendingSize = useRef<{ width?: number; height?: number } | null>(null);
  const resizeFrame = useRef<number | null>(null);

  useEffect(() => {
    if (!resolved.files.viewer.resizable) return;
    const flushSize = () => {
      resizeFrame.current = null;
      const next = pendingSize.current;
      pendingSize.current = null;
      if (next?.width !== undefined) setDrawerWidth(next.width);
      if (next?.height !== undefined) setDrawerHeight(next.height);
    };
    const onMove = (event: PointerEvent) => {
      if (!resizing.current) return;
      const minWidth = Math.min(360, Math.max(240, window.innerWidth - 24));
      if (placement === 'right') pendingSize.current = { width: Math.max(minWidth, Math.min(window.innerWidth - 24, window.innerWidth - event.clientX)) };
      else if (placement === 'left') pendingSize.current = { width: Math.max(minWidth, Math.min(window.innerWidth - 24, event.clientX)) };
      else if (placement === 'bottom') pendingSize.current = { height: Math.max(Math.min(240, window.innerHeight - 24), Math.min(window.innerHeight - 24, window.innerHeight - event.clientY)) };
      if (pendingSize.current && resizeFrame.current === null) resizeFrame.current = window.requestAnimationFrame(flushSize);
    };
    const onUp = () => { resizing.current = false; document.body.style.userSelect = ''; };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (resizeFrame.current !== null) window.cancelAnimationFrame(resizeFrame.current);
      resizeFrame.current = null;
      pendingSize.current = null;
      document.body.style.userSelect = '';
    };
  }, [placement, resolved.files.viewer.resizable]);

  if (!open || documents.length === 0) return null;

  const idx = Math.max(0, documents.findIndex((d) => d.id === activeId));
  const doc = documents[idx] ?? documents[0];
  const wm = watermarkText ?? resolved.files.viewer.watermarkTemplate ?? 'CONFIDENTIAL';
  const extension = doc.name.toLowerCase().match(/\.[^.]+$/)?.[0] ?? '';
  const DocumentRenderer = resolveFileRenderer(registry.documentViewers, doc.mime, doc.name);
  const isCsv = doc.mime === 'text/csv' || doc.mime === 'application/csv' || extension === '.csv';
  const isText = doc.mime.startsWith('text/') || [
    'application/json', 'application/xml', 'application/javascript', 'application/x-yaml',
  ].includes(doc.mime) || [
    '.txt', '.md', '.log', '.json', '.xml', '.yaml', '.yml', '.js', '.jsx', '.ts', '.tsx',
    '.css', '.html', '.htm', '.sql', '.sh', '.ps1', '.py', '.java', '.c', '.h', '.cpp',
    '.rs', '.go', '.toml', '.ini', '.env', '.rtf',
  ].includes(extension);
  const parsedCsv = isCsv && doc.textContent ? parseCsv(doc.textContent) : [];
  const csvRows = parsedCsv.slice(0, 500);
  const textPreview = isText && doc.textContent
    ? doc.mime === 'application/json' || extension === '.json'
      ? formatJson(doc.textContent)
      : doc.textContent
    : undefined;

  return (
    <div className={`fixed inset-0 z-[90] flex bg-black/55 ${placement === 'left' ? 'justify-start' : placement === 'bottom' ? 'items-end justify-center' : 'justify-end'}`}>
      <div
        role="dialog"
        id="uie-document-viewer-panel"
        aria-modal="true"
        aria-label={`Document Viewer: ${doc.name}`}
        style={{
          width: fullscreen || placement === 'fullscreen' ? '100vw' : placement === 'bottom' ? '100vw' : splitVerify ? 'min(96vw, 1180px)' : `min(calc(100vw - 24px), ${drawerWidth}px)`,
          height: placement === 'bottom' ? `${drawerHeight}px` : '100%',
          maxHeight: '100dvh',
        }}
        className={`relative flex flex-col bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)] ${placement === 'bottom' ? 'rounded-t-xl border-t' : placement === 'left' ? 'border-r' : 'border-l'}`}
      >
        {resolved.files.viewer.resizable && !fullscreen && placement !== 'fullscreen' && <div
          role="separator"
          tabIndex={0}
          aria-controls="uie-document-viewer-panel"
          aria-orientation={placement === 'bottom' ? 'horizontal' : 'vertical'}
          aria-label="Resize document viewer"
          aria-valuemin={placement === 'bottom' ? Math.min(240, Math.max(240, window.innerHeight - 24)) : Math.min(360, Math.max(240, window.innerWidth - 24))}
          aria-valuemax={placement === 'bottom' ? Math.max(240, window.innerHeight - 24) : Math.max(240, window.innerWidth - 24)}
          aria-valuenow={placement === 'bottom' ? Math.min(drawerHeight, Math.max(240, window.innerHeight - 24)) : Math.min(drawerWidth, Math.max(240, window.innerWidth - 24))}
          title="Drag to resize viewer; use arrow keys to adjust"
          onPointerDown={(event) => { event.preventDefault(); resizing.current = true; document.body.style.userSelect = 'none'; }}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 80 : 24;
            if (placement === 'bottom' && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
              event.preventDefault();
              setDrawerHeight((height) => {
                const maxHeight = Math.max(240, window.innerHeight - 24);
                return Math.max(Math.min(240, maxHeight), Math.min(maxHeight, height + (event.key === 'ArrowUp' ? step : -step)));
              });
            } else if (placement !== 'bottom' && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
              event.preventDefault();
              const grows = placement === 'right' ? event.key === 'ArrowLeft' : event.key === 'ArrowRight';
              setDrawerWidth((width) => {
                const maxWidth = Math.max(240, window.innerWidth - 24);
                return Math.max(Math.min(360, maxWidth), Math.min(maxWidth, width + (grows ? step : -step)));
              });
            }
          }}
          style={{ cursor: placement === 'bottom' ? 'ns-resize' : 'ew-resize' }}
          className={`absolute z-10 touch-none bg-[var(--uie-accent-primary)]/40 hover:bg-[var(--uie-accent-primary)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] ${placement === 'bottom' ? 'left-1/2 top-0 h-2 w-16 -translate-y-1/2 rounded-full' : `${placement === 'left' ? 'right-0' : 'left-0'} top-0 h-full w-2`}`}
        />}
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
            {resolved.files.viewer.allowPlacementChange && (resolved.files.viewer.placements ?? ['left', 'right', 'bottom', 'fullscreen']).map((position) => (
              <Button key={position} size="xs" variant={placement === position ? 'solid' : 'ghost'} intent="neutral" onClick={() => { setPlacement(position); setFullscreen(position === 'fullscreen'); }} aria-label={`Place viewer ${position}`} title={`Place ${position}`}>{position}</Button>
            ))}
            {(allowDownload ?? resolved.files.viewer.allowDownloadByDefault) && doc.url && (
              <a
                href={doc.url}
                download={doc.name}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded border border-[var(--uie-border-default)] hover:bg-[var(--uie-bg-hover)]"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </a>
            )}
            <IconButton ariaLabel={fullscreen || placement === 'fullscreen' ? 'Exit fullscreen' : 'Fullscreen'} size="xs" variant="ghost" intent="neutral" icon={<Maximize2 className="w-3.5 h-3.5" />} onClick={() => {
              if (placement === 'fullscreen') { setPlacement('right'); setFullscreen(false); }
              else setFullscreen((value) => !value);
            }} />
            <IconButton ariaLabel="Close viewer" size="xs" variant="ghost" intent="neutral" icon={<X className="w-4 h-4" />} onClick={onClose} />
          </div>
        </header>

        <div className="flex-1 flex min-h-0">
          {resolved.files.viewer.showFilmstrip && documents.length > 1 && <nav aria-label="Document filmstrip" className="uie-scroll-thin w-16 shrink-0 space-y-1 overflow-auto border-r border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)] p-1.5">
            {documents.map((item, itemIndex) => <button key={item.id} type="button" aria-label={`Open ${item.name}`} aria-current={item.id === doc.id ? 'page' : undefined} onClick={() => setActiveId(item.id)} title={item.name} className={`flex aspect-[3/4] w-full flex-col items-center justify-center gap-1 overflow-hidden rounded border px-1 text-[9px] ${item.id === doc.id ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]' : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]'}`}><span className="font-mono">{itemIndex + 1}</span><span className="line-clamp-2 break-all">{item.name.split('.').pop()?.toUpperCase()}</span></button>)}
          </nav>}
          <div className="relative flex-1 min-w-0 overflow-auto bg-[var(--uie-bg-canvas)] flex items-center justify-center p-6">
            {/* RBAC non-selectable diagonal watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none fixed opacity-15 text-xl font-bold tracking-widest -rotate-24 text-[var(--uie-text-primary)]"
            >
              {wm}
            </div>

            {DocumentRenderer ? (
              <DocumentRenderer
                key={`${doc.id}:${doc.mime}:${extension}`}
                document={doc}
                zoom={zoom}
                rotation={rotateDeg}
                onZoomChange={setZoom}
                onRotationChange={setRotateDeg}
                onClose={onClose}
              />
            ) : doc.mime === 'application/pdf' && doc.url ? (
              <Suspense fallback={<div className="p-8 text-sm text-[var(--uie-text-muted)]">Loading PDF viewer…</div>}>
                <PdfCanvasViewer src={doc.url} name={doc.name} zoom={zoom} rotation={rotateDeg} />
              </Suspense>
            ) : doc.mime.startsWith('video/') && doc.url ? (
              <video src={doc.url} controls playsInline className="max-h-[78vh] max-w-full rounded bg-black shadow-lg">
                Your browser cannot play this video format.
              </video>
            ) : doc.mime.startsWith('audio/') && doc.url ? (
              <div className="w-full max-w-2xl rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] p-6 shadow-md">
                <div className="mb-4 text-sm font-semibold">{doc.name}</div>
                <audio src={doc.url} controls className="w-full">Your browser cannot play this audio format.</audio>
              </div>
            ) : isCsv && doc.textContent ? (
              <div className="h-full w-full overflow-auto rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">
                <table className="min-w-full border-collapse text-xs">
                  <tbody>
                    {csvRows.map((row, rowIndex) => (
                      <tr key={rowIndex} className={rowIndex === 0 ? 'sticky top-0 bg-[var(--uie-bg-elevated)] font-semibold' : 'odd:bg-[var(--uie-bg-subtle)]/50'}>
                        {row.map((cell, cellIndex) => {
                          const Cell = rowIndex === 0 ? 'th' : 'td';
                          return <Cell key={cellIndex} className="max-w-80 border-b border-r border-[var(--uie-border-subtle)] px-3 py-2 text-left align-top">{cell}</Cell>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {parsedCsv.length > 500 && <div className="border-t border-[var(--uie-border-subtle)] p-2 text-center text-[11px] text-[var(--uie-text-muted)]">Showing first 500 rows</div>}
              </div>
            ) : (
              <div
                style={{
                  transform: `scale(${zoom}) rotate(${rotateDeg}deg)`,
                  transition: 'transform 120ms ease-out',
                }}
                className="max-w-full"
              >
              {doc.mime.startsWith('image/') && doc.url ? (
                <img src={doc.url} alt={doc.name} className="max-h-[70vh] rounded shadow" />
              ) : textPreview ? (
                <pre className="p-4 rounded bg-[var(--uie-bg-surface)] border border-[var(--uie-border-default)] text-xs font-mono max-w-2xl overflow-auto">
                  {textPreview}
                </pre>
              ) : (
                <div className="p-8 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-center space-y-2 text-xs">
                  <div className="font-semibold text-sm">{doc.name}</div>
                  <div className="text-[var(--uie-text-muted)]">
                    MIME: {doc.mime} · {(doc.sizeBytes / 1024).toFixed(1)} KB
                  </div>
                  <div className="max-w-xl text-[var(--uie-text-muted)]">No built-in renderer is registered for this file format. A developer can map a custom renderer by MIME type or extension.</div>
                  {doc.sha256 && <div className="font-mono text-[11px]">SHA-256: {doc.sha256}</div>}
                </div>
              )}
              </div>
            )}
          </div>

          {resolved.files.viewer.showMetadataRail && <aside aria-label="Document details" className="uie-scroll-thin hidden w-56 shrink-0 space-y-4 overflow-y-auto border-l border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)] p-3 xl:block">
            <div><div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">File details</div><div className="mt-1 break-words text-xs font-semibold">{doc.name}</div></div>
            <dl className="space-y-2 text-[11px]"><div><dt className="text-[var(--uie-text-muted)]">Format</dt><dd className="break-all">{doc.mime}</dd></div><div><dt className="text-[var(--uie-text-muted)]">Size</dt><dd>{formatFileSize(doc.sizeBytes)}</dd></div><div><dt className="text-[var(--uie-text-muted)]">Verification</dt><dd>{doc.scanStatus ?? 'verified'}</dd></div>{doc.sha256 && <div><dt className="text-[var(--uie-text-muted)]">SHA-256</dt><dd className="break-all font-mono text-[9px]">{doc.sha256}</dd></div>}</dl>
          </aside>}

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

function formatJson(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

function parseCsv(value: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === '"') {
      if (quoted && value[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && value[index + 1] === '\n') index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return 'Unknown';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export default DocumentViewerDrawer;

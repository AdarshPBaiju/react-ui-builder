import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X } from 'lucide-react';
import type { OverlayLayerConfig } from '../../core/schemas/overlay.schema';
import { useEngine } from '../providers/EngineProvider';
import { Button, IconButton } from '../primitives/Button';

export const OverlayManager: React.FC<{
  renderLayerBody: (layer: OverlayLayerConfig, close: () => void) => React.ReactNode;
}> = ({ renderLayerBody }) => {
  const { overlayStore } = useEngine();
  const stack = useSyncExternalStore(
    overlayStore.subscribe,
    overlayStore.getStack,
    overlayStore.getStack
  );

  const [dirtyPromptId, setDirtyPromptId] = useState<string | null>(null);
  const [fullscreenIds, setFullscreenIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (stack.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const top = stack[stack.length - 1];
        if (!top) return;
        const res = overlayStore.requestClose(top.id);
        if (res === 'confirm-dirty') setDirtyPromptId(top.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stack, overlayStore]);

  if (stack.length === 0) return null;

  return (
    <>
      {stack.map((layer, depthIdx) => {
        const isFullscreen = fullscreenIds.has(layer.id) || layer.size === 'fullscreen';
        const isModal = layer.surface === 'modal';
        const attemptClose = () => {
          const res = overlayStore.requestClose(layer.id);
          if (res === 'confirm-dirty') setDirtyPromptId(layer.id);
        };

        const sizeStyle: React.CSSProperties = isFullscreen
          ? { inset: 0, width: '100vw', height: '100vh' }
          : isModal
            ? {
                width:
                  layer.size === 'xl'
                    ? 'min(92vw, 1080px)'
                    : layer.size === 'lg'
                      ? 'min(90vw, 840px)'
                      : layer.size === 'sm'
                        ? 'min(90vw, 440px)'
                        : 'min(90vw, 640px)',
                maxHeight: '90vh',
              }
            : layer.surface === 'drawer-bottom'
              ? { width: '100%', maxHeight: '80vh' }
              : { width: `min(94vw, ${layer.widthPx ?? 640}px)`, height: '100vh' };

        const containerClass = isModal
          ? 'fixed inset-0 flex items-center justify-center p-4'
          : layer.surface === 'drawer-left'
            ? 'fixed inset-y-0 left-0 flex'
            : layer.surface === 'drawer-bottom'
              ? 'fixed inset-x-0 bottom-0 flex'
              : 'fixed inset-y-0 right-0 flex';

        const drawerSide =
          layer.surface === 'drawer-left'
            ? 'left'
            : layer.surface === 'drawer-bottom'
              ? 'bottom'
              : 'right';

        return (
          <div key={layer.id} style={{ zIndex: 60 + depthIdx * 10 }} className="fixed inset-0">
            <div
              data-state="open"
              className="uie-overlay-backdrop fixed inset-0 bg-black/45 backdrop-blur-[2px]"
              onClick={attemptClose}
              aria-hidden="true"
            />

            <div className={containerClass}>
              <div
                role="dialog"
                aria-modal="true"
                aria-label={layer.title}
                data-state="open"
                data-side={isModal ? undefined : drawerSide}
                style={sizeStyle}
                className={`${isModal ? 'uie-modal-panel' : 'uie-drawer-panel'} relative flex flex-col bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] border border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)] rounded-[var(--uie-radius-md)] overflow-hidden`}
              >
                <header className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)] shrink-0">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold truncate">{layer.title}</h3>
                    {layer.subtitle && (
                      <p className="text-xs text-[var(--uie-text-secondary)] truncate">{layer.subtitle}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {layer.recordStepping && (
                      <div className="inline-flex items-center gap-1 mr-1">
                        <IconButton
                          ariaLabel="Previous record"
                          size="xs"
                          variant="outline"
                          intent="neutral"
                          disabled={layer.recordStepping.currentIndex <= 0}
                          onClick={layer.recordStepping.onPrev}
                          icon={<ChevronLeft className="w-3.5 h-3.5" />}
                        />
                        <span className="text-[11px] font-mono text-[var(--uie-text-muted)]">
                          {layer.recordStepping.currentIndex + 1}/{layer.recordStepping.totalCount}
                        </span>
                        <IconButton
                          ariaLabel="Next record"
                          size="xs"
                          variant="outline"
                          intent="neutral"
                          disabled={layer.recordStepping.currentIndex >= layer.recordStepping.totalCount - 1}
                          onClick={layer.recordStepping.onNext}
                          icon={<ChevronRight className="w-3.5 h-3.5" />}
                        />
                      </div>
                    )}

                    {layer.enableFullscreenToggle && (
                      <IconButton
                        ariaLabel={isFullscreen ? 'Exit fullscreen' : 'Expand fullscreen'}
                        size="xs"
                        variant="ghost"
                        intent="neutral"
                        icon={isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                        onClick={() =>
                          setFullscreenIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(layer.id)) next.delete(layer.id);
                            else next.add(layer.id);
                            return next;
                          })
                        }
                      />
                    )}

                    <IconButton
                      ariaLabel="Close overlay"
                      size="xs"
                      variant="ghost"
                      intent="neutral"
                      icon={<X className="w-4 h-4" />}
                      onClick={attemptClose}
                    />
                  </div>
                </header>

                {dirtyPromptId === layer.id && (
                  <div className="flex items-center justify-between gap-2 px-4 py-2 bg-[var(--uie-warning-soft)] border-b border-[var(--uie-warning)] text-xs">
                    <span>You have unsaved changes. Discard them?</span>
                    <div className="flex items-center gap-2">
                      <Button size="xs" variant="ghost" intent="neutral" onClick={() => setDirtyPromptId(null)}>
                        Keep Editing
                      </Button>
                      <Button
                        size="xs"
                        intent="danger"
                        onClick={() => {
                          setDirtyPromptId(null);
                          overlayStore.forceClose(layer.id);
                        }}
                      >
                        Discard
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto p-4">
                  {renderLayerBody(layer, () => overlayStore.forceClose(layer.id))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
};

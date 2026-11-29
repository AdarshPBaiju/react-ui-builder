import React, { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, X, XCircle } from 'lucide-react';
import {
  globalToastStore,
  type ToastItemInput,
  type ToastItemState,
  type ToastPosition,
} from '../../core/engines/notification-engine/toast-store';
import { Badge } from '../primitives/BadgeAvatar';
import { Button, EngineButton } from '../primitives/Button';

export type ToastItem = Omit<ToastItemInput, 'id'> & { id: string };

const ToastContext = createContext<{
  pushToast: (t: ToastItemInput) => string;
  dismissToast: (id: string) => void;
  dismissAll: () => void;
  promiseToast: typeof globalToastStore.promise;
} | null>(null);

const POSITION_CLASSES: Record<ToastPosition, string> = {
  'top-right': 'top-4 right-4 items-end',
  'top-left': 'top-4 left-4 items-start',
  'top-center': 'top-4 left-1/2 -translate-x-1/2 items-center',
  'bottom-right': 'bottom-4 right-4 items-end',
  'bottom-left': 'bottom-4 left-4 items-start',
  'bottom-center': 'bottom-4 left-1/2 -translate-x-1/2 items-center',
};

const TONE_ACCENT: Record<ToastItemState['tone'], string> = {
  info: 'var(--uie-info)',
  success: 'var(--uie-success)',
  warning: 'var(--uie-warning)',
  danger: 'var(--uie-danger)',
  loading: 'var(--uie-accent-primary)',
};

const ToastCard: React.FC<{
  item: ToastItemState;
  onDismiss: (id: string) => void;
}> = ({ item, onDismiss }) => {
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    if (item.durationMs <= 0 || item.paused) return;
    const interval = setInterval(() => {
      const elapsed = Date.now() - item.createdAt;
      const remPct = Math.max(0, 100 - (elapsed / item.durationMs) * 100);
      setProgress(remPct);
      if (elapsed >= item.durationMs) {
        clearInterval(interval);
        onDismiss(item.id);
      }
    }, 60);
    return () => clearInterval(interval);
  }, [item.id, item.durationMs, item.createdAt, item.paused, onDismiss]);

  const Icon =
    item.tone === 'success'
      ? CheckCircle2
      : item.tone === 'danger'
        ? XCircle
        : item.tone === 'warning'
          ? AlertTriangle
          : item.tone === 'loading'
            ? Loader2
            : Info;

  return (
    <div
      role={item.tone === 'danger' ? 'alert' : 'status'}
      onMouseEnter={() => globalToastStore.setPaused(item.id, true)}
      onMouseLeave={() => globalToastStore.setPaused(item.id, false)}
      className="pointer-events-auto relative overflow-hidden flex items-start justify-between gap-2 p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] text-xs w-full max-w-sm"
    >
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <Icon
          className={`w-4 h-4 shrink-0 mt-0.5 ${item.tone === 'loading' ? 'animate-spin' : ''}`}
          style={{ color: TONE_ACCENT[item.tone] }}
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="font-semibold text-[var(--uie-text-primary)]">{item.title}</span>
            {item.count > 1 && <Badge tone="neutral">×{item.count}</Badge>}
          </div>
          {item.description && (
            <div className="text-[var(--uie-text-secondary)] mt-0.5">{item.description}</div>
          )}

          {(item.onUndo || (item.actions && item.actions.length > 0)) && (
            <div className="flex flex-wrap items-center gap-1.5 mt-2">
              {item.onUndo && (
                <Button
                  size="xs"
                  variant="soft"
                  intent="primary"
                  onClick={() => {
                    item.onUndo?.();
                    onDismiss(item.id);
                  }}
                >
                  {item.undoLabel ?? 'Undo'}
                </Button>
              )}
              {item.actions?.map((act) => (
                <Button
                  key={act.id}
                  size="xs"
                  variant="outline"
                  intent="neutral"
                  onClick={() => {
                    act.onClick();
                    onDismiss(item.id);
                  }}
                >
                  {act.label}
                </Button>
              ))}
            </div>
          )}
        </div>
      </div>

      {item.dismissible && (
        <EngineButton
          type="button"
          aria-label="Dismiss notification"
          onClick={() => onDismiss(item.id)}
          className="text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </EngineButton>
      )}

      {item.durationMs > 0 && (
        <div
          aria-hidden="true"
          style={{
            width: `${progress}%`,
            backgroundColor: TONE_ACCENT[item.tone],
          }}
          className="absolute bottom-0 left-0 h-0.5 transition-[width] duration-75"
        />
      )}
    </div>
  );
};

export const ToastProvider: React.FC<{
  children: React.ReactNode;
  position?: ToastPosition;
  maxVisible?: number;
}> = ({ children, position = 'bottom-right', maxVisible = 5 }) => {
  const snap = useSyncExternalStore(
    globalToastStore.subscribe,
    globalToastStore.getSnapshot,
    globalToastStore.getSnapshot
  );

  useEffect(() => {
    globalToastStore.setConfig({ position, maxVisible });
  }, [position, maxVisible]);

  const pushToast = useCallback((t: ToastItemInput) => globalToastStore.push(t), []);
  const dismissToast = useCallback((id: string) => globalToastStore.dismiss(id), []);
  const dismissAll = useCallback(() => globalToastStore.dismissAll(), []);

  const visibleToasts = snap.toasts.slice(-snap.maxVisible);
  const hiddenCount = Math.max(0, snap.toasts.length - visibleToasts.length);

  return (
    <ToastContext.Provider
      value={{
        pushToast,
        dismissToast,
        dismissAll,
        promiseToast: globalToastStore.promise.bind(globalToastStore),
      }}
    >
      {children}
      <div
        data-toast-position={snap.position}
        className={`fixed z-[95] flex flex-col gap-2 w-full max-w-sm pointer-events-none ${POSITION_CLASSES[snap.position]}`}
      >
        {hiddenCount > 0 && (
          <div className="pointer-events-auto flex items-center gap-2 px-2.5 py-1 rounded-[var(--uie-radius-pill)] bg-[var(--uie-bg-elevated)] border border-[var(--uie-border-default)] text-[11px] shadow-sm">
            <span className="text-[var(--uie-text-secondary)]">+{hiddenCount} more notifications</span>
            <EngineButton
              onClick={dismissAll}
              className="text-[var(--uie-accent-primary)] font-semibold hover:underline"
            >
              Clear all
            </EngineButton>
          </div>
        )}
        {visibleToasts.map((t) => (
          <ToastCard key={t.id} item={t} onDismiss={dismissToast} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  return (
    ctx ?? {
      pushToast: (t: ToastItemInput) => globalToastStore.push(t),
      dismissToast: (id: string) => globalToastStore.dismiss(id),
      dismissAll: () => globalToastStore.dismissAll(),
      promiseToast: globalToastStore.promise.bind(globalToastStore),
    }
  );
}

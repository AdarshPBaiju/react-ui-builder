import React, { createContext, useContext, useState } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { Button, EngineButton } from '../primitives/Button';

export interface ToastItem {
  id: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  description?: string;
  undoLabel?: string;
  onUndo?: () => void;
}

const ToastContext = createContext<{
  pushToast: (t: Omit<ToastItem, 'id'>) => void;
} | null>(null);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = (t: Omit<ToastItem, 'id'>) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...t, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  };

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[95] space-y-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => {
          const Icon = t.tone === 'success' ? CheckCircle2 : t.tone === 'danger' ? XCircle : Info;
          return (
            <div
              key={t.id}
              role="status"
              className="pointer-events-auto flex items-start justify-between gap-2 p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] text-xs"
            >
              <div className="flex items-start gap-2">
                <Icon className="w-4 h-4 shrink-0 mt-0.5 text-[var(--uie-accent-primary)]" />
                <div>
                  <div className="font-semibold text-[var(--uie-text-primary)]">{t.title}</div>
                  {t.description && (
                    <div className="text-[var(--uie-text-secondary)] mt-0.5">{t.description}</div>
                  )}
                  {t.onUndo && (
                    <Button
                      size="xs"
                      variant="soft"
                      className="mt-1.5"
                      onClick={() => {
                        t.onUndo?.();
                        setToasts((prev) => prev.filter((x) => x.id !== t.id));
                      }}
                    >
                      {t.undoLabel ?? 'Undo'}
                    </Button>
                  )}
                </div>
              </div>
              <EngineButton
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="text-[var(--uie-text-muted)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </EngineButton>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast() {
  const ctx = useContext(ToastContext);
  return ctx ?? { pushToast: () => {} };
}

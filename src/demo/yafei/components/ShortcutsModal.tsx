import React from 'react';
import { Keyboard } from 'lucide-react';
import { ModalDialog } from '../../../ui-engine/react/overlays/ModalDialog';

const SHORTCUTS = [
  { keys: 'Ctrl+K', label: 'Universal Command Palette' },
  { keys: 'Ctrl+B', label: 'Collapse / Expand Sidebar' },
  { keys: 'Ctrl+/', label: 'Filter 3-Level Sidebar Menu' },
  { keys: '?', label: 'Show Shortcuts Dialog' },
];

export const ShortcutsModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => (
  <ModalDialog
    open={open}
    onClose={onClose}
    size="sm"
    zIndex={98}
    icon={<Keyboard className="w-4 h-4" />}
    title="Keyboard Shortcuts — Yafei Operations"
  >
    <div className="space-y-2.5 text-xs">
      {SHORTCUTS.map((s) => (
        <div key={s.keys} className="flex items-center justify-between py-1 border-b border-[var(--uie-border-subtle)] last:border-b-0">
          <span className="text-[var(--uie-text-primary)]">{s.label}</span>
          <kbd className="font-mono px-2 py-0.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]">
            {s.keys}
          </kbd>
        </div>
      ))}
    </div>
  </ModalDialog>
);

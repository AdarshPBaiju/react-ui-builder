import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useKeybinding } from '../keymap/KeymapProvider';
import { EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';

export interface PaletteCommand {
  id: string;
  label: string;
  group?: string;
  shortcut?: string;
  onExecute: () => void;
}

export const CommandPalette: React.FC<{
  commands: PaletteCommand[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}> = ({ commands, open: controlledOpen, onOpenChange }) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const [query, setQuery] = useState('');
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean | ((prev: boolean) => boolean)) => {
    const resolved = typeof next === 'function' ? next(open) : next;
    if (controlledOpen === undefined) setInternalOpen(resolved);
    onOpenChange?.(resolved);
  };

  useKeybinding('cmd-palette-toggle', '$mod+k', () => setOpen((o) => !o), {
    scope: 'global',
    allowInInputs: true,
    description: 'Open Command Palette',
  });

  useKeybinding('cmd-palette-close', 'Escape', () => setOpen(false), {
    scope: 'command-palette',
    allowInInputs: true,
    enabled: open,
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? commands.filter((c) => c.label.toLowerCase().includes(q)) : commands;
  }, [commands, query]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[110] flex items-start justify-center pt-20 p-4 bg-black/50" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)] overflow-hidden"
      >
        <div className="px-3 py-2 border-b border-[var(--uie-border-subtle)]">
          <EngineInput
            size="sm"
            type="text"
            autoFocus
            value={query}
            clearable
            onClear={() => setQuery('')}
            leadingIcon={<Search className="w-4 h-4" />}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or jump to page…"
            className="text-sm"
          />
        </div>
        <div className="max-h-72 overflow-y-auto py-1">
          {filtered.map((cmd) => (
            <EngineButton
              key={cmd.id}
              onClick={() => {
                setOpen(false);
                cmd.onExecute();
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-xs text-left hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-primary)]"
            >
              <span>{cmd.label}</span>
              {cmd.group && <span className="text-[var(--uie-text-muted)]">{cmd.group}</span>}
            </EngineButton>
          ))}
        </div>
      </div>
    </div>
  );
};

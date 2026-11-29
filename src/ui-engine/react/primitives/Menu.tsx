import React, { useEffect, useRef, useState } from 'react';
import { Kbd } from '../keymap/KeymapProvider';
import { EngineButton } from './Button';

export interface MenuItemConfig {
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export const DropdownMenu: React.FC<{
  trigger: React.ReactNode;
  items: MenuItemConfig[];
  align?: 'left' | 'right';
}> = ({ trigger, items, align = 'right' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (ev: MouseEvent) => {
      if (!containerRef.current?.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  return (
    <div ref={containerRef} className="relative inline-block">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <div
          role="menu"
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-1 z-50 min-w-[190px] py-1 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)]`}
        >
          {items.map((item) => (
            <EngineButton
              key={item.id}
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={`w-full flex items-center justify-between gap-3 px-3 py-1.5 text-sm text-left hover:bg-[var(--uie-bg-hover)] disabled:opacity-45 ${
                item.danger ? 'text-[var(--uie-danger)]' : 'text-[var(--uie-text-primary)]'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                {item.icon}
                <span>{item.label}</span>
              </span>
              {item.shortcut && <Kbd binding={item.shortcut} />}
            </EngineButton>
          ))}
        </div>
      )}
    </div>
  );
};

export const ContextMenu: React.FC<{
  items: MenuItemConfig[];
  children: React.ReactNode;
}> = ({ items, children }) => {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [pos]);

  return (
    <div
      onContextMenu={(e) => {
        e.preventDefault();
        setPos({ x: e.clientX, y: e.clientY });
      }}
    >
      {children}
      {pos && (
        <div
          role="menu"
          style={{ position: 'fixed', left: pos.x, top: pos.y }}
          className="z-[90] min-w-[180px] py-1 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-elevated)] shadow-[var(--uie-shadow-lg)]"
        >
          {items.map((item) => (
            <EngineButton
              key={item.id}
              role="menuitem"
              disabled={item.disabled}
              onClick={() => {
                setPos(null);
                item.onSelect();
              }}
              className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-sm text-left text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]"
            >
              <span>{item.label}</span>
              {item.shortcut && <Kbd binding={item.shortcut} />}
            </EngineButton>
          ))}
        </div>
      )}
    </div>
  );
};

import React from 'react';
import { ChevronRight } from 'lucide-react';
import { CopyButton, EngineButton } from './Button';

export const Breadcrumb: React.FC<{
  items: Array<{ id: string; label: string; onClick?: () => void }>;
}> = ({ items }) => {
  const collapsed =
    items.length > 4
      ? [items[0], { id: '_ellipsis', label: '…' }, ...items.slice(items.length - 2)]
      : items;

  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[var(--uie-text-secondary)]">
      {collapsed.map((item, idx) => (
        <React.Fragment key={item.id}>
          {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-[var(--uie-text-muted)]" />}
          {item.onClick ? (
            <EngineButton
              onClick={item.onClick}
              className="hover:text-[var(--uie-text-primary)] underline-offset-2 hover:underline"
            >
              {item.label}
            </EngineButton>
          ) : (
            <span className={idx === collapsed.length - 1 ? 'font-semibold text-[var(--uie-text-primary)]' : ''}>
              {item.label}
            </span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
};

export const SegmentedControl: React.FC<{
  options: Array<{ label: string; value: string }>;
  value: string;
  onChange: (val: string) => void;
}> = ({ options, value, onChange }) => (
  <div
    role="radiogroup"
    className="inline-flex p-0.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
  >
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <EngineButton
          key={opt.value}
          role="radio"
          aria-checked={active}
          onClick={() => onChange(opt.value)}
          className={`px-2.5 py-1 text-xs font-medium rounded-[calc(var(--uie-radius-sm)-2px)] transition-colors ${
            active
              ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] shadow-[var(--uie-shadow-sm)]'
              : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
          }`}
        >
          {opt.label}
        </EngineButton>
      );
    })}
  </div>
);

export const CopyableText: React.FC<{ value: string; mono?: boolean }> = ({ value, mono = true }) => (
  <span className="inline-flex items-center gap-1">
    <span className={mono ? 'font-mono text-xs' : 'text-sm'}>{value}</span>
    <CopyButton value={value} />
  </span>
);

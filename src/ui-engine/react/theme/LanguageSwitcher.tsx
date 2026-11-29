import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useI18n } from '../hooks/useI18n';
import { AnchoredPopover, isInsideFloatingPanel } from '../primitives/AnchoredPopover';
import { EngineButton } from '../primitives/Button';

/**
 * Navbar Language Controller: instant client-wide locale & RTL/LTR switcher with portal menu.
 */
export const LanguageSwitcher: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { locale, meta, languages, setLanguage, t } = useI18n();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (!triggerRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  return (
    <div className="relative inline-flex">
      <EngineButton
        ref={triggerRef}
        aria-label={t('lang.select')}
        aria-haspopup="listbox"
        aria-expanded={open}
        title={`${t('lang.label')}: ${meta.nativeLabel}`}
        onClick={() => setOpen((o) => !o)}
        className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[var(--uie-radius-sm)] border text-xs font-medium transition-colors ${
          open
            ? 'border-[var(--uie-focus-border-color,var(--uie-accent-primary))] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
            : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
        }`}
      >
        <Globe className="w-3.5 h-3.5 shrink-0 text-[var(--uie-accent-primary)]" />
        <span className="font-mono font-semibold text-[11px]">{meta.shortCode}</span>
        {!compact && <span className="hidden xl:inline text-[11px] text-[var(--uie-text-secondary)]">{meta.nativeLabel}</span>}
        <ChevronDown className={`w-3 h-3 shrink-0 opacity-70 transition-transform duration-150 ${open ? 'rotate-180' : ''}`} />
      </EngineButton>

      <AnchoredPopover
        open={open}
        anchorRef={triggerRef}
        align="end"
        minWidthPx={200}
        maxHeight={300}
        gap={6}
        role="listbox"
        aria-label={t('lang.select')}
        className="uie-dropdown-panel w-52 p-1.5 space-y-0.5"
      >
        <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)] border-b border-[var(--uie-border-subtle)] mb-1">
          {t('lang.label')}
        </div>
        {languages.map((lang) => {
          const active = lang.code === locale;
          return (
            <EngineButton
              key={lang.code}
              role="option"
              aria-selected={active}
              onClick={() => {
                setLanguage(lang.code);
                setOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--uie-radius-sm)] text-xs text-left transition-colors ${
                active
                  ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                  : 'text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <span className="px-1.5 py-0.2 rounded bg-[var(--uie-bg-subtle)] font-mono text-[10px] font-bold text-[var(--uie-text-secondary)] shrink-0">
                  {lang.shortCode}
                </span>
                <span className="truncate">{lang.nativeLabel}</span>
                {lang.dir === 'rtl' && (
                  <span className="text-[9px] font-mono uppercase px-1 rounded bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)]">
                    RTL
                  </span>
                )}
              </span>
              {active && <Check className="w-3.5 h-3.5 shrink-0" />}
            </EngineButton>
          );
        })}
      </AnchoredPopover>
    </div>
  );
};

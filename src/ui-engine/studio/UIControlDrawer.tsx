import React, { useState } from 'react';
import { Check, Copy, RotateCcw, X } from 'lucide-react';
import type {
  AppModeName,
  DensityLevel,
  InputVariant,
  LabelPlacement,
  PresetName,
  ShellLayoutType,
  ThemeChangerSurface,
} from '../core/engines/control-engine/types';
import type { CvdMode } from '../core/engines/color-engine/cvd-palettes';
import type { MaskingExecutionMode, MaskingStrategy } from '../core/engines/rule-engine/masking-engine';
import { useUIControl } from '../react/providers/UIControlProvider';
import { getAllowedThemeModes, THEME_MODES, themeChangerVisibleIn, themeModeLabel } from '../react/theme/theme-modes';
import { LanguageSwitcher } from '../react/theme/LanguageSwitcher';
import { useI18n } from '../react/hooks/useI18n';
import { Button, EngineButton, IconButton } from '../react/primitives/Button';
import { StyledSelect } from '../react/primitives/StyledSelect';
import { Badge } from '../react/primitives/BadgeAvatar';

export const UIControlDrawer: React.FC<{
  open: boolean;
  activePageId: string;
  onClose: () => void;
}> = ({ open, activePageId, onClose }) => {
  const {
    config,
    resolved,
    themeMode,
    resolvedThemeMode,
    updateRuntimeConfig,
    resetRuntimeConfig,
    setThemeMode,
    exportConfigTs,
  } = useUIControl();
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);
  const changerSurface = resolved.theme.picker.surface;
  const allowedModes = getAllowedThemeModes(resolved.theme.picker.modes);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[95] flex justify-end">
      <div
        data-state="open"
        aria-hidden="true"
        onClick={onClose}
        className="uie-overlay-backdrop fixed inset-0 bg-black/45 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Global UI Control Panel"
        data-side="right"
        data-state="open"
        className="uie-drawer-panel relative w-full max-w-md h-full flex flex-col bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] border-l border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)]"
      >
        <header className="flex items-center justify-between px-4 py-3 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)] gap-2">
          <div className="min-w-0">
            <h2 className="text-sm font-bold truncate">{t('shell.uiControl')}</h2>
            <p className="text-[11px] text-[var(--uie-text-muted)] truncate">
              Live-edits <code>ui-control.config.ts</code> across ALL pages
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <LanguageSwitcher compact />
            <IconButton ariaLabel="Close drawer" variant="ghost" intent="neutral" icon={<X className="w-4 h-4" />} onClick={onClose} />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Preset */}
          <div className="space-y-1">
            <label className="font-semibold block">Design Preset</label>
            <StyledSelect
              ariaLabel="Design Preset"
              size="md"
              value={config.activePreset}
              onChange={(v) => updateRuntimeConfig({ activePreset: v as PresetName })}
              options={[
                { value: 'cyber-indigo', label: 'Cyber Indigo' },
                { value: 'enterprise-obsidian', label: 'Enterprise Obsidian (Dark)' },
                { value: 'editorial-ivory', label: 'Editorial Ivory' },
                { value: 'aurora-glass', label: 'Aurora Glass' },
                { value: 'neo-brutalist', label: 'Neo Brutalist' },
                { value: 'custom', label: 'Custom' },
              ]}
            />
          </div>

          {/* Single-Seed OKLCH Brand Color & Adaptive Mode */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold block">Brand Seed (OKLCH)</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Brand seed color"
                  value={resolved.theme.seeds.brand}
                  onChange={(e) =>
                    updateRuntimeConfig({
                      activePreset: 'custom',
                      theme: { seeds: { brand: e.target.value } },
                    })
                  }
                  className="w-9 h-8 rounded border border-[var(--uie-border-default)] cursor-pointer"
                />
                <span className="font-mono">{resolved.theme.seeds.brand}</span>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-1">
                <label className="font-semibold">Theme Mode</label>
                <Badge tone="primary" className="text-[10px] py-0">
                  {themeModeLabel(themeMode)}
                  {themeMode === 'system' ? ` (${resolvedThemeMode})` : ''}
                </Badge>
              </div>
              {themeChangerVisibleIn(changerSurface, 'drawer') ? (
                <div
                  role="radiogroup"
                  aria-label="Theme Mode"
                  className="inline-flex flex-wrap items-center w-full p-0.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] gap-0.5"
                >
                  {allowedModes.map((m) => {
                    const active = themeMode === m.id;
                    return (
                      <EngineButton
                        key={m.id}
                        role="radio"
                        aria-checked={active}
                        onClick={() => setThemeMode(m.id)}
                        className={`flex-1 min-w-[54px] h-7 px-2 rounded-[calc(var(--uie-radius-sm)-2px)] text-[11px] transition-colors transition-shadow duration-150 ${
                          active
                            ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] font-semibold shadow-[var(--uie-shadow-sm)] border border-[var(--uie-border-subtle)]'
                            : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)] font-medium'
                        }`}
                      >
                        {m.short}
                      </EngineButton>
                    );
                  })}
                </div>
              ) : (
                <p className="text-[10px] text-[var(--uie-text-muted)] pt-1.5">
                  Pinned to navbar · Current: <strong>{themeModeLabel(themeMode)}</strong>
                </p>
              )}
            </div>
          </div>

          {/* Developer control: where the theme changer renders + which modes it offers */}
          <div className="space-y-2 pt-2 border-t border-[var(--uie-border-subtle)]">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold">Theme Changer Location</label>
              <StyledSelect
                ariaLabel="Theme changer location"
                size="sm"
                value={changerSurface ?? 'both'}
                onChange={(v) =>
                  updateRuntimeConfig({
                    theme: { picker: { surface: v as ThemeChangerSurface } },
                  })
                }
                className="w-36"
                options={[
                  { value: 'both', label: 'Navbar + Panel' },
                  { value: 'navbar', label: 'Navbar only' },
                  { value: 'drawer', label: 'Panel only' },
                  { value: 'hidden', label: 'Hidden' },
                ]}
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold block">Offered Modes</label>
              <div className="flex flex-wrap gap-1">
                {THEME_MODES.map((m) => {
                  const enabled = allowedModes.some((a) => a.id === m.id);
                  return (
                    <EngineButton
                      key={m.id}
                      aria-pressed={enabled}
                      onClick={() => {
                        const ids = allowedModes.map((a) => a.id);
                        const next = enabled
                          ? ids.filter((id) => id !== m.id)
                          : [...ids, m.id];
                        if (next.length === 0) return;
                        updateRuntimeConfig({ theme: { picker: { modes: next } } });
                      }}
                      className={`px-2 py-1 text-[10px] rounded-[var(--uie-radius-sm)] border transition-colors ${
                        enabled
                          ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                          : 'border-[var(--uie-border-default)] text-[var(--uie-text-muted)] hover:bg-[var(--uie-bg-hover)]'
                      }`}
                    >
                      {m.short}
                    </EngineButton>
                  );
                })}
              </div>
              <p className="text-[10px] text-[var(--uie-text-muted)]">
                Developer-chosen modes are the only ones rendered by the theme changer.
              </p>
            </div>
          </div>

          {/* App Mode & Shell Layout */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold block">Global App Mode</label>
              <StyledSelect
                ariaLabel="Global App Mode"
                size="md"
                value={config.activeMode}
                onChange={(v) => updateRuntimeConfig({ activeMode: v as AppModeName })}
                options={[
                  { value: 'default', label: 'Default Interactive' },
                  { value: 'readOnly-audit', label: 'Read-Only Audit' },
                  { value: 'kiosk', label: 'Kiosk' },
                  { value: 'print', label: 'Print Preview' },
                ]}
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold block">Shell Chrome</label>
              <StyledSelect
                ariaLabel="Shell Chrome"
                size="md"
                value={resolved.shell.layout}
                onChange={(v) => updateRuntimeConfig({ shell: { layout: v as ShellLayoutType } })}
                options={[
                  { value: 'dual-contextual-nav', label: 'Dual Contextual Nav' },
                  { value: 'sidebar-collapsible', label: 'Sidebar Collapsible' },
                  { value: 'sidebar-left', label: 'Sidebar Left' },
                  { value: 'topbar', label: 'Topbar Only' },
                  { value: 'canvas-only', label: 'Canvas Only' },
                ]}
              />
            </div>
          </div>

          {/* Density, Input Variant & Label Placement */}
          <div className="grid grid-cols-3 gap-2">
            <div className="space-y-1">
              <label className="font-semibold block">Density</label>
              <StyledSelect
                ariaLabel="Density"
                size="sm"
                value={resolved.tokens.density}
                onChange={(v) => updateRuntimeConfig({ tokens: { density: v as DensityLevel } })}
                options={[
                  { value: 'ultra-compact', label: 'Ultra' },
                  { value: 'compact', label: 'Compact' },
                  { value: 'comfortable', label: 'Comfy' },
                  { value: 'spacious', label: 'Spacious' },
                ]}
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold block">Inputs</label>
              <StyledSelect
                ariaLabel="Inputs"
                size="sm"
                value={resolved.forms.inputVariant}
                onChange={(v) => updateRuntimeConfig({ forms: { inputVariant: v as InputVariant } })}
                options={[
                  { value: 'outlined', label: 'Outlined' },
                  { value: 'filled', label: 'Filled' },
                  { value: 'underlined', label: 'Underlined' },
                  { value: 'glass', label: 'Glass' },
                  { value: 'brutal', label: 'Brutal' },
                  { value: 'dotted', label: 'Dotted border' },
                ]}
              />
            </div>
            <div className="space-y-1">
              <label className="font-semibold block">Labels</label>
              <StyledSelect
                ariaLabel="Labels"
                size="sm"
                value={resolved.forms.labelPlacement}
                onChange={(v) => updateRuntimeConfig({ forms: { labelPlacement: v as LabelPlacement } })}
                options={[
                  { value: 'top', label: 'Top' },
                  { value: 'left-inline', label: 'Inline' },
                  { value: 'hidden', label: 'Hidden' },
                ]}
              />
            </div>
          </div>

          {/* Input Inner Padding, Non-Focus Border & Custom Thin Focus Ring Controls */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--uie-border-subtle)]">
            <label className="font-semibold block">Input Borders, Padding &amp; Focus Gap</label>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--uie-text-muted)] block">Non-Focus Border</span>
                <StyledSelect
                  ariaLabel="Non-focus border width"
                  size="sm"
                  value={String(resolved.forms.inputBorderWidthPx ?? 1)}
                  onChange={(v) => updateRuntimeConfig({ forms: { inputBorderWidthPx: Number(v) } })}
                  options={[
                    { value: '0', label: '0px (None)' },
                    { value: '0.5', label: '0.5px (Hairline)' },
                    { value: '1', label: '1px (Thin Default)' },
                    { value: '1.5', label: '1.5px (Medium)' },
                    { value: '2', label: '2px (Bold)' },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--uie-text-muted)] block">Border Contrast</span>
                <StyledSelect
                  ariaLabel="Non-focus border tone"
                  size="sm"
                  value={resolved.forms.inputBorderTone ?? 'default'}
                  onChange={(v) =>
                    updateRuntimeConfig({
                      forms: { inputBorderTone: v as 'subtle' | 'default' | 'strong' },
                    })
                  }
                  options={[
                    { value: 'subtle', label: 'Subtle' },
                    { value: 'default', label: 'Default' },
                    { value: 'strong', label: 'Strong' },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--uie-text-muted)] block">Focus Border Width</span>
                <StyledSelect
                  ariaLabel="Focus border width"
                  size="sm"
                  value={String(resolved.forms.focusBorderWidthPx ?? 1)}
                  onChange={(v) => updateRuntimeConfig({ forms: { focusBorderWidthPx: Number(v) } })}
                  options={[
                    { value: '1', label: '1px (Thin)' },
                    { value: '1.5', label: '1.5px (Crisp)' },
                    { value: '2', label: '2px (Standard)' },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--uie-text-muted)] block">Space After Focus Border</span>
                <StyledSelect
                  ariaLabel="Focus border gap"
                  size="sm"
                  value={String(resolved.forms.focusRingOffsetPx ?? 2)}
                  onChange={(v) => updateRuntimeConfig({ forms: { focusRingOffsetPx: Number(v) } })}
                  options={[
                    { value: '0', label: '0px (Flush)' },
                    { value: '1', label: '1px (Tight)' },
                    { value: '2', label: '2px (Clean Space)' },
                    { value: '3', label: '3px (Wide Space)' },
                  ]}
                />
              </div>
              <div className="space-y-1 col-span-2">
                <span className="text-[10px] text-[var(--uie-text-muted)] block">Focus Indicator Style</span>
                <div className="grid grid-cols-2 gap-1">
                  {[
                    { label: 'Single Border', v: 'single' as const },
                    { label: 'Outer Ring + Gap', v: 'outer-offset' as const },
                  ].map((opt) => {
                    const active = (resolved.forms.focusStyle ?? 'single') === opt.v;
                    return (
                      <EngineButton
                        key={opt.v}
                        aria-pressed={active}
                        onClick={() => updateRuntimeConfig({ forms: { focusStyle: opt.v } })}
                        className={`h-8 px-2 rounded-[var(--uie-radius-sm)] border text-[11px] transition-colors ${
                          active
                            ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                            : 'border-[var(--uie-border-default)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                        }`}
                      >
                        {opt.label}
                      </EngineButton>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--uie-text-muted)] block">Focus Border Tone</span>
                <StyledSelect
                  ariaLabel="Focus border tone"
                  size="sm"
                  value={resolved.forms.focusBorderTone ?? 'accent'}
                  onChange={(v) =>
                    updateRuntimeConfig({
                      forms: { focusBorderTone: v as 'accent' | 'strong' | 'neutral' },
                    })
                  }
                  options={[
                    { value: 'accent', label: 'Brand Accent' },
                    { value: 'strong', label: 'Muted Slate' },
                    { value: 'neutral', label: 'High Contrast' },
                  ]}
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] text-[var(--uie-text-muted)] block">Input Shadow</span>
                <div className="grid grid-cols-2 gap-1">
                  {[
                    { label: 'Off', v: false },
                    { label: 'Subtle', v: true },
                  ].map((opt) => {
                    const active = Boolean(resolved.forms.inputShadowEnabled) === opt.v;
                    return (
                      <EngineButton
                        key={opt.label}
                        aria-pressed={active}
                        onClick={() => updateRuntimeConfig({ forms: { inputShadowEnabled: opt.v } })}
                        className={`h-8 px-2 rounded-[var(--uie-radius-sm)] border text-[11px] transition-colors ${
                          active
                            ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                            : 'border-[var(--uie-border-default)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                        }`}
                      >
                        {opt.label}
                      </EngineButton>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1 col-span-2">
                <span className="text-[10px] text-[var(--uie-text-muted)] block">International Phone Selector</span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { label: 'Flag + Code', v: 'both' as const },
                    { label: 'Icon Only', v: 'icon' as const },
                    { label: 'Code Only', v: 'code' as const },
                  ].map((opt) => {
                    const active = (resolved.forms.phoneDisplayMode ?? 'both') === opt.v;
                    return (
                      <EngineButton
                        key={opt.v}
                        aria-pressed={active}
                        onClick={() => updateRuntimeConfig({ forms: { phoneDisplayMode: opt.v } })}
                        className={`h-8 px-2 rounded-[var(--uie-radius-sm)] border text-[11px] transition-colors ${
                          active
                            ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                            : 'border-[var(--uie-border-default)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                        }`}
                      >
                        {opt.label}
                      </EngineButton>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1 col-span-2">
                <span className="text-[10px] text-[var(--uie-text-muted)] block">Route &amp; Pagination Sync Mode</span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { label: 'Hybrid (URL+State)', v: 'hybrid' as const },
                    { label: 'URL Params', v: 'url' as const },
                    { label: 'State Only', v: 'state' as const },
                  ].map((opt) => {
                    const active = (resolved.navigation?.stateSyncMode ?? 'hybrid') === opt.v;
                    return (
                      <EngineButton
                        key={opt.v}
                        aria-pressed={active}
                        onClick={() =>
                          updateRuntimeConfig({ navigation: { stateSyncMode: opt.v } })
                        }
                        className={`h-8 px-2 rounded-[var(--uie-radius-sm)] border text-[11px] transition-colors ${
                          active
                            ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                            : 'border-[var(--uie-border-default)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                        }`}
                      >
                        {opt.label}
                      </EngineButton>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1 col-span-2">
                <span className="text-[10px] text-[var(--uie-text-muted)] block">Focus Glow Shadow</span>
                <div className="grid grid-cols-2 gap-1">
                  {[
                    { label: 'Off (Sharp Focus Border)', v: false },
                    { label: 'Soft Outer Glow', v: true },
                  ].map((opt) => {
                    const active = Boolean(resolved.forms.focusShadowEnabled) === opt.v;
                    return (
                      <EngineButton
                        key={opt.label}
                        aria-pressed={active}
                        onClick={() => updateRuntimeConfig({ forms: { focusShadowEnabled: opt.v } })}
                        className={`h-8 px-2 rounded-[var(--uie-radius-sm)] border text-[11px] transition-colors ${
                          active
                            ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                            : 'border-[var(--uie-border-default)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                        }`}
                      >
                        {opt.label}
                      </EngineButton>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-[10px] text-[var(--uie-text-muted)] block">Input Inner Padding (X)</span>
              <div className="grid grid-cols-3 gap-1">
                {[
                  { label: 'Compact (10px)', v: 10 },
                  { label: 'Balanced (14px)', v: 14 },
                  { label: 'Relaxed (18px)', v: 18 },
                ].map((opt) => {
                  const active = (resolved.forms.inputPaddingX ?? 14) === opt.v;
                  return (
                    <EngineButton
                      key={opt.v}
                      aria-pressed={active}
                      onClick={() => updateRuntimeConfig({ forms: { inputPaddingX: opt.v } })}
                      className={`h-7 px-1.5 rounded-[var(--uie-radius-sm)] border text-[10px] transition-colors ${
                        active
                          ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                          : 'border-[var(--uie-border-default)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                      }`}
                    >
                      {opt.label}
                    </EngineButton>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-[var(--uie-border-subtle)]">
            <label className="font-semibold block">Checkbox appearance</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: 'Selected color', key: 'checkboxCheckedColor', value: resolved.forms.checkboxCheckedColor ?? '#4f46e5' },
                { label: 'Checkmark color', key: 'checkboxMarkColor', value: resolved.forms.checkboxMarkColor ?? '#ffffff' },
                { label: 'Unchecked fill', key: 'checkboxSurfaceColor', value: resolved.forms.checkboxSurfaceColor ?? '#ffffff' },
                { label: 'Unchecked border', key: 'checkboxBorderColor', value: resolved.forms.checkboxBorderColor ?? '#64748b' },
              ].map((control) => (
                <label key={control.key} className="flex items-center justify-between gap-2 text-xs text-[var(--uie-text-secondary)]">
                  {control.label}
                  <input aria-label={control.label} type="color" value={control.value} onChange={(event) => updateRuntimeConfig({ forms: { [control.key]: event.target.value } })} className="h-8 w-12 cursor-pointer rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]" />
                </label>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1 text-xs text-[var(--uie-text-secondary)]">Size
                <input aria-label="Checkbox size" type="range" min="12" max="28" step="1" value={resolved.forms.checkboxSizePx ?? 16} onChange={(event) => updateRuntimeConfig({ forms: { checkboxSizePx: Number(event.target.value) } })} className="w-full" />
              </label>
              <label className="space-y-1 text-xs text-[var(--uie-text-secondary)]">Corner radius
                <input aria-label="Checkbox corner radius" type="range" min="0" max="10" step="1" value={resolved.forms.checkboxRadiusPx ?? 4} onChange={(event) => updateRuntimeConfig({ forms: { checkboxRadiusPx: Number(event.target.value) } })} className="w-full" />
              </label>
            </div>
          </div>

          {/* CVD & Per-Page Override */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-semibold block">CVD Safe Palettes</label>
              <StyledSelect
                ariaLabel="CVD Safe Palettes"
                size="md"
                value={resolved.theme.cvdSafeMode}
                onChange={(v) => updateRuntimeConfig({ theme: { cvdSafeMode: v as CvdMode } })}
                options={[
                  { value: 'none', label: 'Standard' },
                  { value: 'protanopia', label: 'Protanopia' },
                  { value: 'deuteranopia', label: 'Deuteranopia' },
                  { value: 'tritanopia', label: 'Tritanopia' },
                ]}
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold block">Page Override ({activePageId})</label>
              <Button
                size="sm"
                variant="outline"
                intent="neutral"
                className="w-full"
                onClick={() =>
                  updateRuntimeConfig({
                    pageOverrides: {
                      [activePageId]: {
                        forms: { inputVariant: 'filled', labelPlacement: 'left-inline' },
                      },
                    },
                  })
                }
              >
                Apply Inline Override
              </Button>
            </div>
          </div>

          {/* Temporal UTC Timezone Display Policy */}
          <div className="space-y-1.5 pt-2 border-t border-[var(--uie-border-subtle)]">
            <label className="font-semibold block">UTC Time Display Policy</label>
            <StyledSelect
              ariaLabel="UTC time display policy"
              size="md"
              value={resolved.temporal.utcDisplayMode ?? 'preserve-be'}
              onChange={(v) =>
                updateRuntimeConfig({
                  temporal: {
                    utcDisplayMode: v as 'preserve-be' | 'auto-local' | 'target-zone',
                  },
                })
              }
              options={[
                { value: 'preserve-be', label: 'Preserve Exact BE Timestamp (Default)' },
                { value: 'auto-local', label: 'Auto-Convert UTC to Browser Local Zone' },
                { value: 'target-zone', label: `Convert UTC to Configured Timezone (${resolved.temporal.timeZone})` },
              ]}
            />
            <p className="text-[10px] text-[var(--uie-text-muted)]">
              UTC values display verbatim unless developer explicitly opts into local/target-zone conversion.
            </p>
          </div>

          {/* Advanced FE / BE ID & PII Masking Policy */}
          <div className="space-y-2 pt-2 border-t border-[var(--uie-border-subtle)]">
            <label className="font-semibold block">ID / PII Masking Policy (FE vs BE)</label>
            <div className="grid grid-cols-2 gap-2">
              <StyledSelect
                ariaLabel="Global masking mode"
                size="md"
                value={resolved.masking?.defaultMode ?? 'fe'}
                onChange={(v) =>
                  updateRuntimeConfig({
                    masking: { defaultMode: v as MaskingExecutionMode },
                  })
                }
                options={[
                  { value: 'fe', label: 'FE Local Masking' },
                  { value: 'be', label: 'BE Server-Masked' },
                  { value: 'hybrid', label: 'Hybrid (BE Reveal)' },
                ]}
              />
              <StyledSelect
                ariaLabel="Global masking strategy"
                size="md"
                value={resolved.masking?.defaultStrategy ?? 'last4'}
                onChange={(v) =>
                  updateRuntimeConfig({
                    masking: { defaultStrategy: v as MaskingStrategy },
                  })
                }
                options={[
                  { value: 'last4', label: 'Last 4 (•••• 8492)' },
                  { value: 'first-last', label: 'First + Last (AB••••XY)' },
                  { value: 'token-prefix', label: 'Token Prefix (tok_••••9a2f)' },
                  { value: 'card', label: 'Card (•••• •••• •••• 4242)' },
                  { value: 'phone', label: 'Phone (+91 •••••• 3210)' },
                  { value: 'email', label: 'Email (a••••h@co.io)' },
                  { value: 'full', label: 'Full Redact (••••••••)' },
                ]}
              />
            </div>
          </div>
        </div>

        <footer className="flex items-center justify-between gap-2 px-4 py-3 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)]">
          <Button size="sm" variant="ghost" intent="neutral" leftIcon={<RotateCcw className="w-3.5 h-3.5" />} onClick={resetRuntimeConfig}>
            Reset
          </Button>
          <Button
            size="sm"
            leftIcon={copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            onClick={() => {
              navigator.clipboard?.writeText?.(exportConfigTs());
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            }}
          >
            {copied ? 'Copied Config TS' : 'Export ui-control.config.ts'}
          </Button>
        </footer>
      </div>
    </div>
  );
};

import type { DeepPartial, PresetName, UIControlSlice } from './types';

export const UI_PRESETS: Record<Exclude<PresetName, 'custom'>, DeepPartial<UIControlSlice>> = {
  'enterprise-obsidian': {
    tokens: {
      radiusScale: 'sm',
      borderWidthPx: 1,
      shadowIntensity: 'subtle',
      density: 'compact',
      motion: 'snappy',
    },
    theme: {
      mode: 'dark',
      seeds: { brand: '#6366f1', neutralTintStrength: 0.25 },
      darkSurfaceElevation: 'luminance-step',
    },
    shell: { layout: 'dual-contextual-nav', pageHeaderStyle: 'compact-toolbar' },
    components: { cardSurface: 'bordered', tabsVariant: 'underline' },
    forms: { inputVariant: 'outlined', labelPlacement: 'top', sectionStyle: 'card' },
  },
  'editorial-ivory': {
    tokens: {
      fontDisplay: 'Georgia, Cambria, "Times New Roman", serif',
      radiusScale: 'md',
      borderWidthPx: 1,
      shadowIntensity: 'subtle',
      density: 'spacious',
      motion: 'smooth',
    },
    theme: {
      mode: 'light',
      seeds: { brand: '#0f766e', neutralTintStrength: 0.15 },
    },
    shell: { layout: 'topbar', maxWidth: '5xl', pageHeaderStyle: 'hero-banner' },
    components: { cardSurface: 'elevated', tabsVariant: 'underline' },
    forms: { inputVariant: 'underlined', labelPlacement: 'top', sectionStyle: 'divider' },
  },
  'aurora-glass': {
    tokens: {
      radiusScale: 'lg',
      borderWidthPx: 1,
      shadowIntensity: 'elevated',
      backdropBlurPx: 16,
      density: 'comfortable',
      motion: 'spring',
    },
    theme: {
      mode: 'dark',
      seeds: { brand: '#06b6d4', neutralTintStrength: 0.45 },
      darkSurfaceElevation: 'luminance-step',
    },
    shell: { layout: 'sidebar-collapsible', pageHeaderStyle: 'split-title' },
    components: { cardSurface: 'glass', tabsVariant: 'pills' },
    forms: { inputVariant: 'glass', labelPlacement: 'floating', sectionStyle: 'card' },
  },
  'neo-brutalist': {
    tokens: {
      radiusScale: 'none',
      borderWidthPx: 2,
      shadowIntensity: 'dramatic',
      density: 'comfortable',
      motion: 'snappy',
    },
    theme: {
      mode: 'light',
      seeds: { brand: '#f59e0b', neutralTintStrength: 0.08 },
    },
    shell: { layout: 'sidebar-left', pageHeaderStyle: 'standard' },
    components: { cardSurface: 'brutal', tabsVariant: 'enclosed' },
    primitives: {
      buttons: {
        defaultVariant: 'solid',
        shape: 'square',
        size: 'md',
        uppercaseLabels: true,
        showKeycapHints: true,
        confirmHoldMs: 800,
        loadingDelayMs: 120,
      },
    },
    forms: { inputVariant: 'brutal', labelPlacement: 'top', sectionStyle: 'bordered' },
  },
  'cyber-indigo': {
    tokens: {
      radiusScale: 'md',
      borderWidthPx: 1,
      shadowIntensity: 'elevated',
      density: 'comfortable',
      motion: 'snappy',
    },
    theme: {
      mode: 'light',
      seeds: { brand: '#4f46e5', neutralTintStrength: 0.2 },
    },
    shell: { layout: 'dual-contextual-nav', pageHeaderStyle: 'standard' },
    components: { cardSurface: 'elevated', tabsVariant: 'pills' },
    forms: { inputVariant: 'outlined', labelPlacement: 'top', sectionStyle: 'card' },
  },
};

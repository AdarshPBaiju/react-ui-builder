import type { UIControlConfig } from '../../ui-engine/core/engines/control-engine/types';
import type { SidebarAppearance } from '../../ui-engine/react/shell/AppShell';
import { uiControlConfig } from '../../ui-host/ui-control.config';

export type ShowcaseSkinId = 'sovereign-teal' | 'cyber-indigo' | 'aurora-glass' | 'obsidian-pro';

export interface ShowcaseSkinPreset {
  id: ShowcaseSkinId;
  label: string;
  brand: string;
  accent: string;
  sidebarAppearance: SidebarAppearance;
  heroGradient: string;
  cardSurface: UIControlConfig['components']['cardSurface'];
  inputVariant: UIControlConfig['forms']['inputVariant'];
  focusStyle: 'single' | 'outer-offset';
  radiusScale: UIControlConfig['tokens']['radiusScale'];
  backdropBlurPx: number;
}

export const SHOWCASE_SKINS: Record<ShowcaseSkinId, ShowcaseSkinPreset> = {
  'sovereign-teal': {
    id: 'sovereign-teal',
    label: 'Sovereign Teal',
    brand: '#0f766e',
    accent: '#06b6d4',
    sidebarAppearance: {
      backgroundGradient: 'linear-gradient(175deg, #062827 0%, #0b3d3a 52%, #091e26 100%)',
      textColor: '#f8fafc',
      glowColor: 'rgba(20, 184, 166, 0.32)',
    },
    heroGradient: 'linear-gradient(135deg, rgba(15,118,110,0.14) 0%, rgba(6,182,212,0.08) 55%, rgba(15,23,42,0.02) 100%)',
    cardSurface: 'elevated',
    inputVariant: 'filled',
    focusStyle: 'outer-offset',
    radiusScale: 'md',
    backdropBlurPx: 8,
  },
  'cyber-indigo': {
    id: 'cyber-indigo',
    label: 'Cyber Indigo',
    brand: '#4f46e5',
    accent: '#8b5cf6',
    sidebarAppearance: {
      backgroundGradient: 'linear-gradient(175deg, #111439 0%, #1e1b4b 55%, #0f172a 100%)',
      textColor: '#f8fafc',
      glowColor: 'rgba(99, 102, 241, 0.34)',
    },
    heroGradient: 'linear-gradient(135deg, rgba(79,70,229,0.14) 0%, rgba(139,92,246,0.08) 55%, rgba(15,23,42,0.02) 100%)',
    cardSurface: 'bordered',
    inputVariant: 'outlined',
    focusStyle: 'outer-offset',
    radiusScale: 'md',
    backdropBlurPx: 6,
  },
  'aurora-glass': {
    id: 'aurora-glass',
    label: 'Aurora Glass',
    brand: '#0284c7',
    accent: '#14b8a6',
    sidebarAppearance: {
      backgroundGradient: 'linear-gradient(175deg, #082f49 0%, #0c4a6e 50%, #164e63 100%)',
      textColor: '#f0f9ff',
      glowColor: 'rgba(56, 189, 248, 0.32)',
    },
    heroGradient: 'linear-gradient(135deg, rgba(2,132,199,0.15) 0%, rgba(20,184,166,0.10) 60%, rgba(255,255,255,0.02) 100%)',
    cardSurface: 'glass',
    inputVariant: 'glass',
    focusStyle: 'outer-offset',
    radiusScale: 'lg',
    backdropBlurPx: 14,
  },
  'obsidian-pro': {
    id: 'obsidian-pro',
    label: 'Obsidian Slate',
    brand: '#d97706',
    accent: '#f59e0b',
    sidebarAppearance: {
      backgroundGradient: 'linear-gradient(175deg, #111827 0%, #1f2937 55%, #030712 100%)',
      textColor: '#f9fafb',
      glowColor: 'rgba(245, 158, 11, 0.28)',
    },
    heroGradient: 'linear-gradient(135deg, rgba(217,119,6,0.14) 0%, rgba(245,158,11,0.07) 55%, rgba(17,24,39,0.03) 100%)',
    cardSurface: 'bordered',
    inputVariant: 'underlined',
    focusStyle: 'single',
    radiusScale: 'sm',
    backdropBlurPx: 0,
  },
};

export const SHOWCASE_CONTROL_CONFIG: UIControlConfig = {
  ...uiControlConfig,
  activePreset: 'custom',
  tokens: {
    ...uiControlConfig.tokens,
    radiusScale: 'md',
    shadowIntensity: 'elevated',
    backdropBlurPx: 8,
    density: 'comfortable',
    motion: 'snappy',
  },
  theme: {
    ...uiControlConfig.theme,
    seeds: {
      brand: SHOWCASE_SKINS['sovereign-teal'].brand,
      accent: SHOWCASE_SKINS['sovereign-teal'].accent,
      neutralTintStrength: 0.28,
      semantic: {
        success: '#10b981',
        warning: '#d97706',
        danger: '#e11d48',
        info: '#0284c7',
      },
    },
    picker: {
      ...uiControlConfig.theme.picker,
      modes: ['system', 'light', 'dark', 'dark-oled', 'dim', 'high-contrast-light', 'high-contrast-dark'],
      surface: 'both',
    },
  },
  shell: {
    layout: 'dual-contextual-nav',
    maxWidth: 'full',
    stickyHeader: true,
    pageHeaderStyle: 'hero-banner',
  },
  components: {
    ...uiControlConfig.components,
    cardSurface: 'elevated',
    tabsVariant: 'pills',
  },
  primitives: {
    ...uiControlConfig.primitives,
    buttons: {
      ...uiControlConfig.primitives.buttons,
      shape: 'rounded',
      size: 'sm',
      showKeycapHints: true,
      confirmHoldMs: 700,
    },
  },
  forms: {
    ...uiControlConfig.forms,
    inputVariant: 'filled',
    inputSize: 'md',
    focusStyle: 'outer-offset',
    focusRingOffsetPx: 2,
    focusShadowEnabled: true,
    inputPaddingX: 16,
    phoneDisplayMode: 'both',
    labelPlacement: 'top',
    requiredIndicator: 'badge',
    sectionStyle: 'card',
    actionBarPosition: 'both',
  },
};

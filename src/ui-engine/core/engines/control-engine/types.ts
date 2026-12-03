import type { GlobalMaskingControlConfig } from '../rule-engine/masking-engine';

export type ThemeMode =
  | 'light'
  | 'dark'
  | 'dark-oled'
  | 'dim'
  | 'high-contrast-light'
  | 'high-contrast-dark'
  | 'system';

export type ThemeChangerSurface = 'navbar' | 'drawer' | 'both' | 'hidden';

export type PresetName =
  | 'enterprise-obsidian'
  | 'editorial-ivory'
  | 'aurora-glass'
  | 'neo-brutalist'
  | 'cyber-indigo'
  | 'custom';

export type BreakpointName = 'mobile' | 'tablet' | 'desktop' | 'wide';
export type AppModeName = 'default' | 'readOnly-audit' | 'kiosk' | 'print' | 'high-contrast';
export type StateSyncMode = 'url' | 'state' | 'hybrid';

export type ShellLayoutType =
  | 'sidebar-left'
  | 'sidebar-collapsible'
  | 'topbar'
  | 'dual-contextual-nav'
  | 'minimal-centered'
  | 'canvas-only';

export type InputVariant = 'outlined' | 'filled' | 'underlined' | 'glass' | 'brutal' | 'dotted';
export type InputSize = 'xs' | 'sm' | 'md' | 'lg';
export type LabelPlacement = 'top' | 'left-inline' | 'floating' | 'hidden';
export type CardSurface = 'elevated' | 'bordered' | 'glass' | 'flat' | 'brutal';
export type DensityLevel = 'ultra-compact' | 'compact' | 'comfortable' | 'spacious';
export type ScrollbarPreset = 'thin' | 'micro' | 'comfortable' | 'auto-hide' | 'none';

export interface ScrollControlConfig {
  defaultPreset: ScrollbarPreset;
  thinWidthPx: number;
  microWidthPx: number;
  comfortableWidthPx: number;
  thumbRadiusPx: number;
  stableGutterOnOverlays: boolean;
  overscrollContainOverlays: boolean;
  enableScrollDrivenShadows: boolean;
  enableHoverShieldOnDenseTables: boolean;
  enableShiftWheelHorizontal: boolean;
  smoothScrollRespectsReducedMotion: boolean;
  restoreScrollOnTabSwitch: boolean;
  stickToBottomThresholdPx: number;
}

export interface ColorThemeControlConfig {
  mode: ThemeMode;
  transition: 'instant-clean' | 'view-transition';
  persistence: 'fe' | 'be' | 'hybrid' | 'none';
  syncCrossTab: boolean;
  syncHostTheme: 'none' | 'tailwind-class' | 'data-theme';
  forceLightOnPrint: boolean;
  seeds: {
    brand: string;
    accent?: string;
    neutralTintStrength: number;
    semantic?: { success?: string; warning?: string; danger?: string; info?: string };
  };
  contrastEnforcement: 'apca' | 'wcag-aa' | 'wcag-aaa';
  darkSurfaceElevation: 'luminance-step' | 'border-only';
  cvdSafeMode: 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';
  picker: {
    defaultFormat: 'hex' | 'rgb' | 'hsl' | 'oklch';
    allowAlpha: boolean;
    showEyeDropper: boolean;
    showContrastBadge: boolean;
    presetSwatches: string[];
    recentColorsLimit: number;
    /** Developer-chosen subset of modes offered by the theme changer (default: all modes). */
    modes?: ThemeMode[];
    /** Where the theme changer is rendered (default: 'both'). Use 'navbar' to keep it only in the app header. */
    surface?: ThemeChangerSurface;
  };
}

export interface ApiControlConfig {
  baseURL: string;
  protocol: 'drf' | 'rest-rfc7807' | 'cursor-jsonapi' | 'graphql' | 'custom';
  timeoutMs: number;
  withCredentials: boolean;
  csrfCookieName?: string;
  csrfHeaderName?: string;
  retry: {
    maxAttempts: number;
    baseDelayMs: number;
    maxDelayMs: number;
    retryableStatuses: number[];
  };
  cache: {
    enabled: boolean;
    defaultStaleTimeMs: number;
    maxEntries: number;
    useETag: boolean;
  };
  circuitBreaker: {
    enabled: boolean;
    failureThreshold: number;
    cooldownMs: number;
  };
  idempotencyHeader: string;
  enableOfflineQueue: boolean;
  redactFields: string[];
}

export interface PrimitivesControlConfig {
  buttons: {
    defaultVariant: 'solid' | 'soft' | 'outline' | 'ghost';
    shape: 'rounded' | 'pill' | 'square';
    size: InputSize;
    uppercaseLabels: boolean;
    showKeycapHints: boolean;
    confirmHoldMs: number;
    loadingDelayMs: number;
  };
  pagination: {
    defaultMode: 'numbered' | 'cursor' | 'compact' | 'infinite';
    defaultPageSize: number;
    pageSizeOptions: number[];
    showTotalCount: boolean;
    showPageSizeSelector: boolean;
    showJumpToPage: boolean;
    siblingCount: number;
    prefetchNextOnHover: boolean;
    persistence: 'fe' | 'be' | 'hybrid' | 'none';
    syncToUrl: boolean;
  };
  badges: {
    variant: 'soft' | 'solid' | 'outline' | 'dot';
    shape: 'pill' | 'rounded' | 'square';
  };
  tooltips: {
    openDelayMs: number;
    skipDelayDurationMs: number;
  };
}

export interface FormErrorControlConfig {
  displayMode: 'inline' | 'popover-on-focus' | 'summary-banner' | 'both';
  validationTiming: 'onSubmit-then-onChange' | 'onBlur-then-onChange' | 'onChange' | 'onSubmit';
  maxVisibleErrorsPerField: 1 | 2 | 'all';
  showSummaryStepper: boolean;
  autoScrollAndFocusFirstError: boolean;
  autoOpenHiddenContainersOnError: boolean;
  clearServerErrorOnFieldEdit: boolean;
  promoteOrphanServerErrors: boolean;
  requireWarningAcknowledge: boolean;
  showTraceIdOnSystemError: boolean;
  gridErrorFilterToggle: boolean;
  shakeOnInvalidSubmit: boolean;
}

export interface EditableGridControlConfig {
  defaultRowEditorSurface: 'drawer-right' | 'drawer-left' | 'drawer-bottom' | 'modal';
  allowUserSurfaceSwitch: boolean;
  defaultCommitMode: 'live-sync' | 'staged-apply';
  drawerWidthPx: number;
  modalSize: 'md' | 'lg' | 'xl';
  autoOpenOnHiddenErrorSubmit: boolean;
  showPopulatedDetailsBadge: boolean;
  mobileRowEditorSurface: 'drawer-bottom' | 'modal-fullscreen';
}

export interface SelectControlConfig {
  defaultPageSize: number;
  defaultDebounceMs: number;
  virtualizeThreshold: number;
  maxDropdownHeightPx: number;
  multiChipDisplay: 'wrap' | 'single-line-overflow';
  showSearchHighlight: boolean;
  showOptionCountFooter: boolean;
  creatableFooterPosition: 'sticky-bottom' | 'inline-empty';
  mobilePresentation: 'dropdown' | 'bottom-sheet';
}

export interface TemporalControlConfig {
  locale: string;
  timeZone: string;
  /** Default 'preserve-be': preserves exact BE wall timestamps unless developer explicitly chooses 'auto-local' or 'target-zone' */
  utcDisplayMode?: 'preserve-be' | 'auto-local' | 'target-zone';
  weekStartsOn: 0 | 1 | 6;
  timeFormat: '12h' | '24h';
  fiscalYearStartMonth: number;
  defaultDateFormat: string;
  showTimeZoneBadge: boolean;
  rangeMonthsDesktop: 1 | 2;
  mobilePresentation: 'popover' | 'bottom-sheet';
}

export interface FileAndViewerControlConfig {
  upload: {
    defaultDriver: 'fe-local' | 'be-multipart' | 'be-presigned' | 'be-chunked';
    maxConcurrentUploads: number;
    chunkSizeBytes: number;
    verifyMagicBytes: boolean;
    stripImageExif: boolean;
    autoCompressImages: boolean;
    maxImageDimensionPx?: number;
    allowClipboardPaste: boolean;
    cleanupOrphansOnCancel: boolean;
  };
  viewer: {
    defaultMode: 'drawer-right' | 'drawer-split' | 'modal-fullscreen';
    defaultWidthPx: number;
    resizable: boolean;
    allowPlacementChange?: boolean;
    placements?: Array<'left' | 'right' | 'bottom' | 'fullscreen'>;
    showFilmstrip: boolean;
    showMetadataRail: boolean;
    allowDownloadByDefault: boolean;
    allowPrintByDefault: boolean;
    watermarkTemplate?: string;
    signedUrlRefreshBufferSec: number;
  };
}

export interface LoadingControlConfig {
  animation: 'shimmer' | 'pulse' | 'wave' | 'static';
  shimmerSpeedMs: number;
  delayMs: number;
  minDurationMs: number;
  slowThresholdMs: number;
  stallThresholdMs: number;
  revalidationStyle: 'top-bar' | 'corner-dot' | 'none';
  skeletonContrast: 'subtle' | 'medium' | 'high';
  crossfadeMs: number;
  autoPauseOffscreen: boolean;
}

export interface KeymapControlConfig {
  enabled: boolean;
  profile: 'standard' | 'vim-nav' | 'spreadsheet' | 'minimal';
  allowUserRemapping: boolean;
  persistence: 'fe' | 'be' | 'hybrid' | 'none';
  chordTimeoutMs: number;
  showKeycapHints: 'always' | 'tooltip-only' | 'on-hold' | 'never';
  holdToPeekKey: 'Alt' | 'Mod' | 'none';
  holdToPeekDelayMs: number;
  disableSingleKeyShortcuts: boolean;
  bypassSelectors: string[];
  overrides?: Record<string, string | string[] | null>;
}

export interface UIControlSlice {
  tokens: {
    fontSans: string;
    fontMono: string;
    fontDisplay: string;
    baseSizePx: number;
    radiusScale: 'none' | 'sm' | 'md' | 'lg' | 'pill';
    borderWidthPx: number;
    shadowIntensity: 'flat' | 'subtle' | 'elevated' | 'dramatic';
    backdropBlurPx: number;
    density: DensityLevel;
    motion: 'snappy' | 'smooth' | 'spring' | 'none';
  };
  theme: ColorThemeControlConfig;
  shell: {
    layout: ShellLayoutType;
    maxWidth: 'full' | '7xl' | '5xl' | '3xl';
    stickyHeader: boolean;
    pageHeaderStyle: 'standard' | 'hero-banner' | 'compact-toolbar' | 'split-title';
  };
  components: {
    cardSurface: CardSurface;
    tabsVariant: 'underline' | 'pills' | 'enclosed' | 'vertical-rail';
    tableDensity: DensityLevel;
    tableStriped: boolean;
    overlayType: 'modal' | 'drawer-right' | 'drawer-bottom';
  };
  primitives: PrimitivesControlConfig;
  forms: {
    inputVariant: InputVariant;
    inputSize: InputSize;
    /** Non-focus input border width in px (default 1) */
    inputBorderWidthPx?: number;
    /** Non-focus border contrast tone */
    inputBorderTone?: 'subtle' | 'default' | 'strong';
    /** Focus style: 'single' crisp border (default, no double line) or 'outer-offset' separate outer ring */
    focusStyle?: 'single' | 'outer-offset';
    /** Thin focus border width in px (default 1) */
    focusBorderWidthPx?: number;
    /** Focus border color tone */
    focusBorderTone?: 'accent' | 'strong' | 'neutral';
    /** Gap space in px between input edge and outer focus border (default 2) */
    focusRingOffsetPx?: number;
    /** Ambient shadow around resting/hover inputs (default false — flat clean border) */
    inputShadowEnabled?: boolean;
    /** Soft outer glow shadow around focus border (default false — crisp border/outline only) */
    focusShadowEnabled?: boolean;
    /** Global horizontal inner padding inside inputs in px (default 14) */
    inputPaddingX?: number;
    /** Checkbox selection surface; defaults to the active accent token. */
    checkboxCheckedColor?: string;
    /** Checkbox tick and indeterminate mark; defaults to the active on-accent token. */
    checkboxMarkColor?: string;
    /** Checkbox unchecked fill; defaults to the active surface token. */
    checkboxSurfaceColor?: string;
    /** Checkbox outline at rest; defaults to the active strong border token. */
    checkboxBorderColor?: string;
    /** Shared checkbox geometry, in CSS pixels. */
    checkboxSizePx?: number;
    checkboxRadiusPx?: number;
    /** International phone country trigger display mode: 'both' | 'icon' | 'code' (default 'both') */
    phoneDisplayMode?: 'both' | 'icon' | 'code';
    labelPlacement: LabelPlacement;
    labelWidth: string;
    autoStackThresholdPx: number;
    requiredIndicator: 'asterisk' | 'badge' | 'text' | 'none';
    actionBarPosition: 'bottom-inline' | 'bottom-sticky' | 'bottom-floating-pill' | 'top-right' | 'both';
    defaultGridColumns: number;
    defaultGap: string;
    sectionStyle: 'card' | 'bordered' | 'divider' | 'minimal';
    wizardStyle: 'stepper-top' | 'stepper-left' | 'progress-bar';
    repeaterStyle: 'cards' | 'table' | 'inline' | 'editable-grid';
    preserveHiddenValues: boolean;
    errors: FormErrorControlConfig;
    editableGrid: EditableGridControlConfig;
  };
  select: SelectControlConfig;
  temporal: TemporalControlConfig;
  files: FileAndViewerControlConfig;
  api: ApiControlConfig;
  loading: LoadingControlConfig;
  keymap: KeymapControlConfig;
  masking: GlobalMaskingControlConfig;
  calendar: {
    defaultView: 'month' | 'week' | 'day' | 'resource-timeline' | 'agenda';
    slotDurationMin: 15 | 30 | 60;
    eventSurface: 'soft-tint' | 'solid' | 'left-accent' | 'brutal';
    workerThreshold: number;
  };
  dashboard: {
    allowUserCustomization: boolean;
    persistence: 'fe' | 'be' | 'hybrid' | 'none';
    columns: { wide: number; desktop: number; tablet: number; mobile: number };
    rowHeightPx: number;
    compactStrategy: 'vertical' | 'dense-pack' | 'none';
    collisionMode: 'push-down' | 'swap';
  };
  flow: {
    backgroundPattern: 'dots' | 'grid' | 'cross' | 'none';
    snapToGrid: boolean;
    gridSizePx: number;
    defaultEdgeType: 'bezier' | 'smooth-step' | 'straight' | 'step';
    smartGuides: boolean;
    canvasEdgeThreshold: number;
    nodeSurface: 'inherit' | 'elevated' | 'bordered' | 'glass' | 'brutal';
  };
  navigation?: {
    /** Global developer choice for table pagination, filters, routes & drawers: URL query params, React state, or hybrid */
    stateSyncMode: StateSyncMode;
    historyMode?: 'replace' | 'push';
  };
  scroll?: ScrollControlConfig;
  switch?: {
    defaultVariant?:
      | 'pill'
      | 'slim-track'
      | 'architectural'
      | 'labeled-track'
      | 'binary-toggle'
      | 'tri-state'
      | 'setting-row'
      | 'card-tile';
    defaultSize?: 'xs' | 'sm' | 'md' | 'lg';
    enableDragScrub?: boolean;
  };
}

export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? Array<U>
    : T[K] extends (...args: any[]) => any
      ? T[K]
      : T[K] extends object
        ? DeepPartial<T[K]>
        : T[K];
};

export interface UIControlConfig extends UIControlSlice {
  activePreset: PresetName;
  activeMode: AppModeName;
  breakpointOverrides?: Partial<Record<BreakpointName, DeepPartial<UIControlSlice>>>;
  modeOverrides?: Partial<Record<AppModeName, DeepPartial<UIControlSlice>>>;
  pageOverrides?: Record<string, DeepPartial<UIControlSlice>>;
  componentOverrides?: Record<string, DeepPartial<UIControlSlice>>;
}

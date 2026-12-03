import type { UIControlConfig } from '../ui-engine/core/engines/control-engine/types';

/**
 * SINGLE MASTER UI CONTROL FILE
 * Editing this single file updates the design, layout, density, theme tokens,
 * form behavior, error routing, table controls, keymaps, and per-page overrides
 * across ALL pages and ALL cases.
 */
export const uiControlConfig: UIControlConfig = {
  activePreset: 'custom',
  activeMode: 'default',

  tokens: {
    fontSans: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    fontMono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontDisplay: 'Inter, ui-sans-serif, system-ui, sans-serif',
    baseSizePx: 14,
    radiusScale: 'sm',
    borderWidthPx: 1,
    shadowIntensity: 'subtle',
    backdropBlurPx: 0,
    density: 'comfortable',
    motion: 'snappy',
  },

  theme: {
    mode: 'light',
    transition: 'view-transition',
    persistence: 'fe',
    syncCrossTab: true,
    syncHostTheme: 'none',
    forceLightOnPrint: true,
    seeds: {
      brand: '#4f46e5',
      accent: '#06b6d4',
      neutralTintStrength: 0.25,
      semantic: {
        success: '#16a34a',
        warning: '#d97706',
        danger: '#dc2626',
        info: '#0284c7',
      },
    },
    contrastEnforcement: 'apca',
    darkSurfaceElevation: 'luminance-step',
    cvdSafeMode: 'none',
    picker: {
      defaultFormat: 'hex',
      allowAlpha: true,
      showEyeDropper: true,
      showContrastBadge: true,
      presetSwatches: ['#4f46e5', '#06b6d4', '#16a34a', '#d97706', '#dc2626', '#0f172a', '#ec4899', '#8b5cf6'],
      recentColorsLimit: 12,
      // Developer-chosen modes exposed by the theme changer (System / Light / Dark).
      modes: ['system', 'light', 'dark'],
      // Show theme changer cleanly in both the navbar and Global UI Control Panel (synced 1:1).
      surface: 'both',
    },
  },

  shell: {
    layout: 'dual-contextual-nav',
    maxWidth: '7xl',
    stickyHeader: true,
    pageHeaderStyle: 'standard',
  },

  components: {
    cardSurface: 'bordered',
    tabsVariant: 'underline',
    tableDensity: 'comfortable',
    tableStriped: false,
    overlayType: 'drawer-right',
  },

  primitives: {
    buttons: {
      defaultVariant: 'solid',
      shape: 'rounded',
      size: 'md',
      uppercaseLabels: false,
      showKeycapHints: true,
      confirmHoldMs: 800,
      loadingDelayMs: 120,
    },
    pagination: {
      defaultMode: 'numbered',
      defaultPageSize: 10,
      pageSizeOptions: [10, 25, 50, 100],
      showTotalCount: true,
      showPageSizeSelector: true,
      showJumpToPage: true,
      siblingCount: 1,
      prefetchNextOnHover: true,
      persistence: 'fe',
      syncToUrl: false,
    },
    badges: {
      variant: 'soft',
      shape: 'pill',
    },
    tooltips: {
      openDelayMs: 300,
      skipDelayDurationMs: 200,
    },
  },

  forms: {
    inputVariant: 'outlined',
    inputSize: 'md',
    inputBorderWidthPx: 1,
    inputBorderTone: 'default',
    focusStyle: 'single',
    focusBorderWidthPx: 1,
    focusBorderTone: 'accent',
    focusRingOffsetPx: 2,
    inputShadowEnabled: false,
    focusShadowEnabled: false,
    inputPaddingX: 14,
    phoneDisplayMode: 'both',
    labelPlacement: 'top',
    labelWidth: '165px',
    autoStackThresholdPx: 520,
    requiredIndicator: 'asterisk',
    actionBarPosition: 'bottom-sticky',
    defaultGridColumns: 12,
    defaultGap: '1rem',
    sectionStyle: 'card',
    wizardStyle: 'stepper-top',
    repeaterStyle: 'editable-grid',
    preserveHiddenValues: false,
    errors: {
      displayMode: 'both',
      validationTiming: 'onBlur-then-onChange',
      maxVisibleErrorsPerField: 2,
      showSummaryStepper: true,
      autoScrollAndFocusFirstError: true,
      autoOpenHiddenContainersOnError: true,
      clearServerErrorOnFieldEdit: true,
      promoteOrphanServerErrors: true,
      requireWarningAcknowledge: false,
      showTraceIdOnSystemError: true,
      gridErrorFilterToggle: true,
      shakeOnInvalidSubmit: true,
    },
    editableGrid: {
      defaultRowEditorSurface: 'drawer-right',
      allowUserSurfaceSwitch: true,
      defaultCommitMode: 'staged-apply',
      drawerWidthPx: 640,
      modalSize: 'lg',
      autoOpenOnHiddenErrorSubmit: true,
      showPopulatedDetailsBadge: true,
      mobileRowEditorSurface: 'drawer-bottom',
    },
  },

  select: {
    defaultPageSize: 30,
    defaultDebounceMs: 220,
    virtualizeThreshold: 60,
    maxDropdownHeightPx: 320,
    multiChipDisplay: 'wrap',
    showSearchHighlight: true,
    showOptionCountFooter: true,
    creatableFooterPosition: 'sticky-bottom',
    mobilePresentation: 'dropdown',
  },

  temporal: {
    locale: 'en-IN',
    timeZone: 'Asia/Kolkata',
    utcDisplayMode: 'preserve-be',
    weekStartsOn: 1,
    timeFormat: '24h',
    fiscalYearStartMonth: 4,
    defaultDateFormat: 'dd/MM/yyyy',
    showTimeZoneBadge: true,
    rangeMonthsDesktop: 2,
    mobilePresentation: 'popover',
  },

  files: {
    upload: {
      defaultDriver: 'fe-local',
      maxConcurrentUploads: 3,
      chunkSizeBytes: 5 * 1024 * 1024,
      verifyMagicBytes: true,
      stripImageExif: true,
      autoCompressImages: false,
      maxImageDimensionPx: 2400,
      allowClipboardPaste: true,
      cleanupOrphansOnCancel: true,
    },
    viewer: {
      defaultMode: 'drawer-right',
      defaultWidthPx: 720,
      resizable: true,
      allowPlacementChange: true,
      placements: ['left', 'right', 'bottom', 'fullscreen'],
      showFilmstrip: true,
      showMetadataRail: true,
      allowDownloadByDefault: true,
      allowPrintByDefault: true,
      watermarkTemplate: '{{user.email}} · CONFIDENTIAL',
      signedUrlRefreshBufferSec: 30,
    },
  },

  api: {
    baseURL: '/api',
    protocol: 'drf',
    timeoutMs: 15000,
    withCredentials: true,
    csrfCookieName: 'csrftoken',
    csrfHeaderName: 'X-CSRFToken',
    retry: {
      maxAttempts: 3,
      baseDelayMs: 350,
      maxDelayMs: 8000,
      retryableStatuses: [408, 429, 502, 503, 504],
    },
    cache: {
      enabled: true,
      defaultStaleTimeMs: 30000,
      maxEntries: 300,
      useETag: true,
    },
    circuitBreaker: {
      enabled: true,
      failureThreshold: 5,
      cooldownMs: 30000,
    },
    idempotencyHeader: 'Idempotency-Key',
    enableOfflineQueue: false,
    redactFields: ['password', 'token', 'otp', 'secret'],
  },

  loading: {
    animation: 'shimmer',
    shimmerSpeedMs: 1400,
    delayMs: 150,
    minDurationMs: 300,
    slowThresholdMs: 4000,
    stallThresholdMs: 12000,
    revalidationStyle: 'top-bar',
    skeletonContrast: 'medium',
    crossfadeMs: 140,
    autoPauseOffscreen: true,
  },

  keymap: {
    enabled: true,
    profile: 'standard',
    allowUserRemapping: true,
    persistence: 'fe',
    chordTimeoutMs: 750,
    showKeycapHints: 'tooltip-only',
    holdToPeekKey: 'Alt',
    holdToPeekDelayMs: 400,
    disableSingleKeyShortcuts: false,
    bypassSelectors: ['.monaco-editor', '.cm-editor', '[data-legacy-shortcut-zone]'],
  },

  masking: {
    defaultMode: 'fe',
    defaultStrategy: 'last4',
    maskChar: '•',
    allowTemporaryReveal: true,
    autoHideAfterMs: 5000,
    auditRevealEvents: true,
  },

  calendar: {
    defaultView: 'week',
    slotDurationMin: 30,
    eventSurface: 'soft-tint',
    workerThreshold: 1500,
  },

  dashboard: {
    allowUserCustomization: true,
    persistence: 'fe',
    columns: { wide: 12, desktop: 12, tablet: 6, mobile: 1 },
    rowHeightPx: 72,
    compactStrategy: 'vertical',
    collisionMode: 'push-down',
  },

  flow: {
    backgroundPattern: 'dots',
    snapToGrid: true,
    gridSizePx: 16,
    defaultEdgeType: 'smooth-step',
    smartGuides: true,
    canvasEdgeThreshold: 350,
    nodeSurface: 'inherit',
  },

  navigation: {
    stateSyncMode: 'hybrid',
    historyMode: 'replace',
  },

  breakpointOverrides: {
    mobile: {
      forms: { labelPlacement: 'top', defaultGridColumns: 1 },
      shell: { layout: 'topbar' },
    },
    tablet: {
      forms: { defaultGap: '0.85rem', labelWidth: '140px' },
    },
  },

  modeOverrides: {
    'readOnly-audit': {
      tokens: { density: 'compact' },
      forms: { inputVariant: 'underlined', actionBarPosition: 'top-right' },
    },
    print: {
      shell: { layout: 'canvas-only', stickyHeader: false },
      components: { cardSurface: 'bordered' },
      forms: { inputVariant: 'underlined' },
    },
  },

  pageOverrides: {},
  componentOverrides: {},
};

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import {
  extractLottieMeta,
  extractLottiePreviewShapes,
} from '../../core/engines/loading-engine/lottie-renderer';
import { useUIControl } from '../providers/UIControlProvider';
import { Badge } from '../primitives/BadgeAvatar';
import { Button, EngineButton } from '../primitives/Button';

export type FullScreenBackdropVariant = 'solid' | 'translucent' | 'transparent';
export type FullScreenMediaType = 'spinner' | 'text' | 'image' | 'gif' | 'lottie' | 'custom';
export type FullScreenSurfaceStyle = 'none' | 'card' | 'glass';

export interface FullScreenLoaderProps {
  open: boolean;
  /** 'fullscreen' covers entire viewport (fixed); 'container' covers nearest relative parent */
  scope?: 'fullscreen' | 'container';
  /** 'solid' = 100% opaque theme canvas; 'translucent' = dimmed opacity-reduced scrim; 'transparent' = 0 background opacity */
  backdropVariant?: FullScreenBackdropVariant;
  /** Custom opacity (0 to 1) used when backdropVariant === 'translucent' (default: 0.72) */
  backdropOpacity?: number;
  /** Backdrop blur in pixels for translucent/glass overlays (default: 8) */
  backdropBlurPx?: number;
  /** Optional custom CSS color for backdrop background */
  backdropColor?: string;
  /** Center visual payload type */
  mediaType?: FullScreenMediaType;
  /** Source URL or data URI for 'image', 'gif', or remote '.json'/'.lottie' LottieFiles URL */
  mediaSrc?: string;
  /** Accessible alt text for image/gif media */
  mediaAlt?: string;
  /** Dimensions in px for centered image, gif, or lottie viewport (default: 96) */
  mediaSizePx?: number;
  /** Inline Bodymovin / LottieFiles JSON object when mediaType === 'lottie' */
  lottieData?: Record<string, unknown>;
  /** Alias for remote LottieFiles .json / .lottie URL */
  lottieSrc?: string;
  lottieLoop?: boolean;
  lottieSpeed?: number;
  /** Surface container style around center content */
  surface?: FullScreenSurfaceStyle;
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  statusText?: string;
  badgeText?: string;
  /** Determinate progress percentage 0..100 */
  progress?: number;
  /** Show continuous indeterminate sweep bar even without progress value */
  indeterminate?: boolean;
  /** Anti-flicker entry delay in ms (defaults to 0 when uncontrolled, or pass 'config' timing) */
  delayMs?: number;
  /** Minimum visible duration in ms once shown */
  minDurationMs?: number;
  dismissible?: boolean;
  cancelLabel?: string;
  onCancel?: () => void;
  lockScroll?: boolean;
  className?: string;
  children?: React.ReactNode;
}

const LottieStage: React.FC<{
  lottieData?: Record<string, unknown>;
  lottieSrc?: string;
  sizePx: number;
  loop?: boolean;
  speed?: number;
}> = ({ lottieData, lottieSrc, sizePx, loop = true, speed = 1 }) => {
  const [remoteJson, setRemoteJson] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!lottieSrc || !lottieSrc.toLowerCase().endsWith('.json') || typeof fetch === 'undefined') {
      setRemoteJson(null);
      return;
    }
    let active = true;
    fetch(lottieSrc)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && typeof data === 'object') setRemoteJson(data as Record<string, unknown>);
      })
      .catch(() => {
        if (active) setRemoteJson(null);
      });
    return () => {
      active = false;
    };
  }, [lottieSrc]);

  const activeJson = lottieData ?? remoteJson;
  const meta = useMemo(() => extractLottieMeta(activeJson), [activeJson]);
  const shapes = useMemo(() => extractLottiePreviewShapes(activeJson, meta), [activeJson, meta]);
  const durationMs = Math.max(400, Math.round((meta.durationSec * 1000) / Math.max(0.25, speed)));
  const isDotLottieUrl = Boolean(lottieSrc && /\.lottie(\?|$)/i.test(lottieSrc));

  return (
    <div
      data-testid="uie-lottie-player"
      data-lottie-name={meta.name}
      style={{ width: sizePx, height: sizePx }}
      className="relative mx-auto flex items-center justify-center rounded-[var(--uie-radius-md)]"
    >
      {isDotLottieUrl ? (
        // Renders web-component slot if @lottiefiles/dotlottie-wc is loaded, plus synced vector orbital ring
        <div className="relative w-full h-full flex items-center justify-center">
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full uie-loader-ring"
            style={{ animationDuration: `${durationMs}ms`, animationIterationCount: loop ? 'infinite' : 1 }}
            aria-label={`Lottie animation ${lottieSrc}`}
          >
            <circle cx="50" cy="50" r="38" fill="none" stroke="var(--uie-accent-soft)" strokeWidth="6" />
            <path
              d="M50 12 A38 38 0 0 1 88 50"
              fill="none"
              stroke="var(--uie-accent-primary)"
              strokeWidth="6"
              strokeLinecap="round"
            />
          </svg>
          <Sparkles className="w-5 h-5 text-[var(--uie-accent-primary)] absolute animate-pulse" />
        </div>
      ) : (
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full overflow-visible"
          aria-label={meta.name}
        >
          {shapes.map((shape, idx) =>
            shape.kind === 'rect' ? (
              <rect
                key={shape.id}
                x={shape.cx - (shape.w ?? 24) / 2}
                y={shape.cy - (shape.h ?? 24) / 2}
                width={shape.w ?? 24}
                height={shape.h ?? 24}
                rx="6"
                fill="none"
                stroke={shape.color}
                strokeWidth="3.5"
                opacity={shape.opacity}
                className={idx % 2 === 0 ? 'uie-loader-ring origin-center' : 'uie-loader-ring-reverse origin-center'}
                style={{
                  transformOrigin: '50% 50%',
                  animationDuration: `${durationMs + shape.delayMs}ms`,
                  animationIterationCount: loop ? 'infinite' : 1,
                }}
              />
            ) : (
              <circle
                key={shape.id}
                cx={shape.cx}
                cy={shape.cy}
                r={shape.r ?? 18}
                fill={idx === shapes.length - 1 ? shape.color : 'none'}
                stroke={shape.color}
                strokeWidth={idx === shapes.length - 1 ? 0 : 4}
                strokeDasharray={idx % 2 === 0 ? '48 22' : '28 16'}
                opacity={shape.opacity}
                className={idx % 2 === 0 ? 'uie-loader-ring' : 'uie-loader-ring-reverse'}
                style={{
                  transformOrigin: '50% 50%',
                  animationDuration: `${durationMs + shape.delayMs}ms`,
                  animationIterationCount: loop ? 'infinite' : 1,
                }}
              />
            )
          )}
        </svg>
      )}
    </div>
  );
};

export const FullScreenLoader: React.FC<FullScreenLoaderProps> = ({
  open,
  scope = 'fullscreen',
  backdropVariant = 'solid',
  backdropOpacity = 0.72,
  backdropBlurPx = 8,
  backdropColor,
  mediaType = 'spinner',
  mediaSrc,
  mediaAlt = 'Loading preview',
  mediaSizePx = 92,
  lottieData,
  lottieSrc,
  lottieLoop = true,
  lottieSpeed = 1,
  surface = 'card',
  title = 'Loading workspace…',
  subtitle,
  statusText,
  badgeText,
  progress,
  indeterminate = false,
  delayMs = 0,
  minDurationMs = 0,
  dismissible = false,
  cancelLabel = 'Cancel',
  onCancel,
  lockScroll = true,
  className = '',
  children,
}) => {
  const control = (() => {
    try {
      // Optional hook access when mounted outside or inside UIControlProvider
      return useUIControl();
    } catch {
      return null;
    }
  })();

  const [visible, setVisible] = useState(open && delayMs <= 0);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [mediaSrc, mediaType]);

  useEffect(() => {
    if (open) {
      if (delayMs <= 0) {
        setVisible(true);
        return;
      }
      const timer = setTimeout(() => setVisible(true), delayMs);
      return () => clearTimeout(timer);
    }

    if (!visible || minDurationMs <= 0) {
      setVisible(false);
      return;
    }
    const minTimer = setTimeout(() => setVisible(false), minDurationMs);
    return () => clearTimeout(minTimer);
  }, [open, delayMs, minDurationMs, visible]);

  useEffect(() => {
    if (!visible || !lockScroll || scope !== 'fullscreen' || typeof document === 'undefined') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [visible, lockScroll, scope]);

  if (!visible) return null;

  const isReducedMotion = control?.resolved.tokens.motion === 'none';
  const positionCls = scope === 'container' ? 'absolute inset-0 z-40' : 'fixed inset-0 z-[9990]';

  const baseBg = backdropColor ?? 'var(--uie-bg-canvas)';
  const clampedOpacity = Math.max(0, Math.min(1, backdropOpacity));
  const backdropStyle: React.CSSProperties =
    backdropVariant === 'solid'
      ? { backgroundColor: baseBg }
      : backdropVariant === 'transparent'
        ? { backgroundColor: 'transparent' }
        : {
            backgroundColor: `color-mix(in srgb, ${baseBg} ${Math.round(clampedOpacity * 100)}%, transparent)`,
            backdropFilter: backdropBlurPx > 0 ? `blur(${backdropBlurPx}px)` : undefined,
            WebkitBackdropFilter: backdropBlurPx > 0 ? `blur(${backdropBlurPx}px)` : undefined,
          };

  const surfaceCls =
    surface === 'none'
      ? 'bg-transparent border-transparent shadow-none'
      : surface === 'glass'
        ? 'uie-dropdown-panel border border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)] px-7 py-6'
        : 'bg-[var(--uie-bg-elevated)] border border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)] px-7 py-6';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-uie-loader="true"
      data-uie-backdrop={backdropVariant}
      data-uie-media={mediaType}
      style={backdropStyle}
      className={`${positionCls} flex items-center justify-center p-4 uie-crossfade ${className}`}
    >
      <div
        className={`relative w-full max-w-sm rounded-[var(--uie-radius-lg)] text-center flex flex-col items-center gap-3.5 ${surfaceCls}`}
      >
        {dismissible && onCancel && (
          <EngineButton
            type="button"
            aria-label="Close loader"
            onClick={onCancel}
            className="absolute top-3 right-3 p-1 rounded-[var(--uie-radius-sm)] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </EngineButton>
        )}

        {badgeText && <Badge tone="primary">{badgeText}</Badge>}

        {/* CENTER MEDIA SLOT */}
        {mediaType === 'spinner' && (
          <div className="relative flex items-center justify-center w-14 h-14">
            <span className="absolute inset-0 rounded-full border-[3px] border-[var(--uie-accent-soft)]" />
            <span
              className={`absolute inset-0 rounded-full border-[3px] border-transparent border-t-[var(--uie-accent-primary)] ${
                isReducedMotion ? '' : 'uie-loader-ring'
              }`}
            />
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--uie-accent-primary)]" />
          </div>
        )}

        {mediaType === 'text' && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] text-xs font-semibold">
            <Loader2 className={`w-3.5 h-3.5 ${isReducedMotion ? '' : 'animate-spin'}`} />
            <span>{statusText ?? 'Synchronizing…'}</span>
          </div>
        )}

        {(mediaType === 'image' || mediaType === 'gif') && (
          <div
            style={{ width: mediaSizePx, height: mediaSizePx }}
            className={`rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] flex items-center justify-center overflow-hidden ${
              mediaType === 'image' && !isReducedMotion ? 'uie-loader-float' : ''
            }`}
          >
            {mediaSrc && !imgFailed ? (
              <img
                src={mediaSrc}
                alt={mediaAlt}
                onError={() => setImgFailed(true)}
                className="w-full h-full object-contain"
              />
            ) : (
              <Loader2 className={`w-7 h-7 text-[var(--uie-accent-primary)] ${isReducedMotion ? '' : 'animate-spin'}`} />
            )}
          </div>
        )}

        {mediaType === 'lottie' && (
          <LottieStage
            lottieData={lottieData}
            lottieSrc={lottieSrc ?? mediaSrc}
            sizePx={mediaSizePx}
            loop={lottieLoop}
            speed={lottieSpeed}
          />
        )}

        {mediaType === 'custom' && children && <div className="w-full flex justify-center">{children}</div>}

        {/* TEXT COPY */}
        {(title || subtitle || (mediaType !== 'text' && statusText)) && (
          <div className="space-y-1 max-w-xs">
            {title && (
              <div className="text-sm font-semibold text-[var(--uie-text-primary)] tracking-tight">
                {title}
              </div>
            )}
            {subtitle && <p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">{subtitle}</p>}
            {mediaType !== 'text' && statusText && (
              <div className="text-[11px] font-mono text-[var(--uie-text-muted)] pt-0.5">{statusText}</div>
            )}
          </div>
        )}

        {/* PROGRESS BAR */}
        {(typeof progress === 'number' || indeterminate) && (
          <div className="w-full space-y-1">
            <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
              {typeof progress === 'number' ? (
                <div
                  className="h-full w-full origin-left bg-[var(--uie-accent-primary)] transition-transform duration-150 rounded-full"
                  style={{ transform: `scaleX(${Math.min(100, Math.max(0, progress)) / 100})` }}
                />
              ) : (
                <div className="h-full bg-[var(--uie-accent-primary)] rounded-full uie-loader-indeterminate-bar" />
              )}
            </div>
            {typeof progress === 'number' && (
              <div className="text-[10.5px] font-mono text-[var(--uie-text-muted)] text-right">
                {Math.round(Math.min(100, Math.max(0, progress)))}%
              </div>
            )}
          </div>
        )}

        {dismissible && onCancel && (
          <Button size="xs" variant="outline" intent="neutral" onClick={onCancel}>
            {cancelLabel}
          </Button>
        )}
      </div>
    </div>
  );
};

export type FullScreenLoadingOptions = Omit<FullScreenLoaderProps, 'open'>;

interface FullScreenLoadingContextValue {
  isLoading: boolean;
  showLoading: (options?: FullScreenLoadingOptions) => void;
  updateLoading: (options: Partial<FullScreenLoadingOptions>) => void;
  hideLoading: () => void;
  withLoading: <T>(task: () => Promise<T>, options?: FullScreenLoadingOptions) => Promise<T>;
}

const FullScreenLoadingContext = createContext<FullScreenLoadingContextValue | null>(null);

export const FullScreenLoadingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [options, setOptions] = useState<FullScreenLoadingOptions | null>(null);

  const showLoading = useCallback((opts: FullScreenLoadingOptions = {}) => {
    setOptions(opts);
  }, []);

  const updateLoading = useCallback((patch: Partial<FullScreenLoadingOptions>) => {
    setOptions((prev) => (prev ? { ...prev, ...patch } : patch));
  }, []);

  const hideLoading = useCallback(() => {
    setOptions(null);
  }, []);

  const withLoading = useCallback(
    async <T,>(task: () => Promise<T>, opts: FullScreenLoadingOptions = {}) => {
      setOptions(opts);
      try {
        return await task();
      } finally {
        setOptions(null);
      }
    },
    []
  );

  const value = useMemo<FullScreenLoadingContextValue>(
    () => ({
      isLoading: options !== null,
      showLoading,
      updateLoading,
      hideLoading,
      withLoading,
    }),
    [options, showLoading, updateLoading, hideLoading, withLoading]
  );

  return (
    <FullScreenLoadingContext.Provider value={value}>
      {children}
      <FullScreenLoader open={options !== null} {...options} />
    </FullScreenLoadingContext.Provider>
  );
};

export function useFullScreenLoader(): FullScreenLoadingContextValue {
  const ctx = useContext(FullScreenLoadingContext);
  if (!ctx) {
    throw new Error('useFullScreenLoader must be used inside <FullScreenLoadingProvider>.');
  }
  return ctx;
}

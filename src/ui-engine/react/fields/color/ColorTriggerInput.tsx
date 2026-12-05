import { EngineInput } from '../../primitives/EngineInput';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Pipette, Sparkles, X } from 'lucide-react';
import { formatColor, parseColorString } from '../../../core/engines/color-engine/color-spaces';
import { autoFixColorContrast, evaluateContrast } from '../../../core/engines/color-engine/contrast';
import { generate12StepScale } from '../../../core/engines/color-engine/scale-generator';
import type { FieldComponentProps } from '../../providers/RegistryProvider';
import { useUIControl } from '../../providers/UIControlProvider';
import { AnchoredPopover, isInsideFloatingPanel } from '../../primitives/AnchoredPopover';
import { Badge } from '../../primitives/BadgeAvatar';
import { EngineButton } from '../../primitives/Button';

const FORMAT_CYCLE: Array<'hex' | 'rgb' | 'hsl' | 'oklch'> = ['hex', 'rgb', 'hsl', 'oklch'];

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : Math.round((d / max) * 100);
  const v = Math.round(max * 100);
  return { h, s, v };
}

function hsvToHex(h: number, s: number, v: number, alpha = 1): string {
  const sN = s / 100;
  const vN = v / 100;
  const c = vN * sN;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = vN - c;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) {
    r1 = c; g1 = x;
  } else if (h < 120) {
    r1 = x; g1 = c;
  } else if (h < 180) {
    g1 = c; b1 = x;
  } else if (h < 240) {
    g1 = x; b1 = c;
  } else if (h < 300) {
    r1 = x; b1 = c;
  } else {
    r1 = c; b1 = x;
  }
  const r = Math.round((r1 + m) * 255);
  const g = Math.round((g1 + m) * 255);
  const b = Math.round((b1 + m) * 255);
  const hex = `#${[r, g, b].map((ch) => Math.max(0, Math.min(255, ch)).toString(16).padStart(2, '0')).join('')}`;
  if (alpha < 0.999) {
    return `${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
  }
  return hex;
}

export const ColorTriggerInput: React.FC<
  FieldComponentProps & { variantClass: string; inputId: string; onTogglePicker?: () => void }
> = React.memo(({ field, value, onChange, onBlur, disabled, readOnly, hasError, describedById, variantClass, inputId, onTogglePicker }) => {
  const { resolved } = useUIControl();
  const rootRef = useRef<HTMLDivElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [format, setFormat] = useState<'hex' | 'rgb' | 'hsl' | 'oklch'>(
    field.colorConfig?.format ?? resolved.theme.picker.defaultFormat
  );

  const isGradient = field.type === 'color-gradient';
  const [gradStart, setGradStart] = useState('#4f46e5');
  const [gradEnd, setGradEnd] = useState('#06b6d4');
  const [gradAngle, setGradAngle] = useState(135);

  const strVal =
    typeof value === 'string' && value
      ? value
      : isGradient
        ? `linear-gradient(${gradAngle}deg, ${gradStart}, ${gradEnd})`
        : '#4f46e5';

  const parsed = useMemo(() => parseColorString(isGradient ? gradStart : strVal), [isGradient, gradStart, strVal]);

  const [hue, setHue] = useState(243);
  const [sat, setSat] = useState(69);
  const [valBright, setValBright] = useState(90);
  const [alpha, setAlpha] = useState(1);

  useEffect(() => {
    if (!parsed) return;
    const hsv = rgbToHsv(parsed.r, parsed.g, parsed.b);
    setHue((prev) => (hsv.s === 0 ? prev : hsv.h));
    setSat(hsv.s);
    setValBright(hsv.v);
    setAlpha(parsed.a ?? 1);
  }, [parsed]);

  const swatches = useMemo(
    () => field.colorConfig?.swatches ?? resolved.theme.picker.presetSwatches,
    [field.colorConfig?.swatches, resolved.theme.picker.presetSwatches]
  );

  const dynamicScale = useMemo(
    () => generate12StepScale(parsed ? formatColor(parsed, 'hex') : '#4f46e5', 'light', 1).slice(2, 10),
    [parsed]
  );

  const contrastEval = useMemo(() => {
    const bgTarget = field.colorConfig?.contrastAgainst;
    if (!bgTarget || typeof bgTarget !== 'string' || !parsed) return null;
    return evaluateContrast(parsed, bgTarget);
  }, [field.colorConfig?.contrastAgainst, parsed]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) {
        setPickerOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [pickerOpen]);

  const commitColorHex = (hex: string) => {
    if (isGradient) {
      setGradStart(hex);
      onChange(`linear-gradient(${gradAngle}deg, ${hex}, ${gradEnd})`, { discrete: true });
      return;
    }
    const p = parseColorString(hex);
    onChange(p ? formatColor(p, format) : hex, { discrete: true });
  };

  const applyHsv = (nextH: number, nextS: number, nextV: number, nextA = alpha) => {
    setHue(nextH);
    setSat(nextS);
    setValBright(nextV);
    setAlpha(nextA);
    commitColorHex(hsvToHex(nextH, nextS, nextV, nextA));
  };

  const cycleFormat = () => {
    const nextFmt = FORMAT_CYCLE[(FORMAT_CYCLE.indexOf(format) + 1) % FORMAT_CYCLE.length];
    setFormat(nextFmt);
    if (parsed && !isGradient) {
      onChange(formatColor(parsed, nextFmt));
    }
  };

  const handleEyeDropper = async () => {
    const win = window as unknown as { EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> } };
    if (!win.EyeDropper) return;
    try {
      const res = await new win.EyeDropper().open();
      commitColorHex(res.sRGBHex);
    } catch {
      // User cancelled eyedropper
    }
  };

  const handlePadPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)));
    applyHsv(hue, Math.round(x * 100), Math.round((1 - y) * 100), alpha);
  };

  return (
    <div ref={rootRef} className="relative space-y-1.5 w-full min-w-0">
      <div className="flex items-center gap-2 w-full min-w-0">
        <div
          className={`${variantClass} uie-input-group flex-1 min-w-0 items-center ${
            disabled || readOnly ? 'cursor-not-allowed' : ''
          }`}
          aria-readonly={readOnly || undefined}
        >
          <EngineButton
            type="button"
            aria-label="Toggle color picker"
            aria-expanded={pickerOpen}
            disabled={disabled || readOnly}
            onClick={() => {
              setPickerOpen((o) => !o);
              onTogglePicker?.();
            }}
            className="ms-3 w-6 h-6 rounded-[var(--uie-radius-sm)] border border-black/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_1px_2px_rgba(0,0,0,0.12)] shrink-0 cursor-pointer transition-transform hover:scale-105"
            style={{ background: strVal }}
          />

          <EngineInput
            embedded
            id={inputId}
            type="text"
            value={strVal}
            disabled={disabled}
            readOnly={readOnly}
            aria-invalid={hasError || undefined}
            aria-describedby={describedById}
            onChange={(e) => onChange(e.target.value)}
            onBlur={() => {
              if (!isGradient) {
                const p = parseColorString(strVal);
                if (p) onChange(formatColor(p, format));
              }
              onBlur();
            }}
            className="font-mono text-xs"
          />

          {!isGradient && (
            <EngineButton
              type="button"
              onClick={cycleFormat}
              title="Cycle color format"
              className="me-2 px-2 py-1 text-[10px] font-mono font-bold uppercase rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] hover:border-[var(--uie-accent-primary)] hover:text-[var(--uie-accent-primary)] text-[var(--uie-text-secondary)] transition-colors cursor-pointer shrink-0"
            >
              {format}
            </EngineButton>
          )}
        </div>

        {resolved.theme.picker.showEyeDropper && typeof window !== 'undefined' && 'EyeDropper' in window && (
          <EngineButton
            type="button"
            aria-label="Pick color from screen"
            onClick={handleEyeDropper}
            className="uie-specialty-input h-[var(--uie-input-h)] px-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)] cursor-pointer transition-colors shrink-0"
          >
            <Pipette className="w-4 h-4" />
          </EngineButton>
        )}
      </div>

      <AnchoredPopover
        open={pickerOpen}
        anchorRef={rootRef}
        maxHeight={480}
        role="dialog"
        aria-label="Color picker popover"
        className={`uie-dropdown-panel uie-color-popover p-3.5 space-y-3 ${
          field.uiOverride?.pickerClassName ?? ''
        }`}
      >
          <div className="flex items-center justify-between text-xs font-bold pb-2 border-b border-[var(--uie-border-subtle)]">
            <span className="flex items-center gap-2">
              <span
                className="w-3.5 h-3.5 rounded-full border border-black/15"
                style={{ background: strVal }}
              />
              {isGradient ? 'Gradient Designer' : 'OKLCH & Spectrum Picker'}
            </span>
            <EngineButton
              type="button"
              aria-label="Close color picker"
              onClick={() => setPickerOpen(false)}
              className="p-1 rounded hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-muted)] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </EngineButton>
          </div>

          {isGradient ? (
            <div className="space-y-2.5 text-xs">
              <div
                className="h-9 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] shadow-inner"
                style={{ background: `linear-gradient(${gradAngle}deg, ${gradStart}, ${gradEnd})` }}
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[var(--uie-text-muted)]">Start Stop</span>
                  <input
                    type="color"
                    value={gradStart}
                    onChange={(e) => {
                      setGradStart(e.target.value);
                      onChange(`linear-gradient(${gradAngle}deg, ${e.target.value}, ${gradEnd})`, { discrete: true });
                    }}
                    className="w-full h-8 rounded border border-[var(--uie-border-default)] cursor-pointer"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-medium text-[var(--uie-text-muted)]">End Stop</span>
                  <input
                    type="color"
                    value={gradEnd}
                    onChange={(e) => {
                      setGradEnd(e.target.value);
                      onChange(`linear-gradient(${gradAngle}deg, ${gradStart}, ${e.target.value})`, { discrete: true });
                    }}
                    className="w-full h-8 rounded border border-[var(--uie-border-default)] cursor-pointer"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-[var(--uie-text-muted)]">Angle: {gradAngle}°</span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={gradAngle}
                  onChange={(e) => {
                    const ang = Number(e.target.value);
                    setGradAngle(ang);
                    onChange(`linear-gradient(${ang}deg, ${gradStart}, ${gradEnd})`, { discrete: true });
                  }}
                  className="uie-range-slider w-full"
                />
              </label>
            </div>
          ) : (
            <>
              {/* 2D Saturation / Value Spectrum Pad */}
              <div
                onClick={handlePadPointer}
                onPointerMove={(e) => {
                  if (e.buttons === 1) handlePadPointer(e);
                }}
                style={{
                  background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hue}, 100%, 50%))`,
                }}
                className="uie-color-pad relative h-32 w-full rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] cursor-crosshair select-none overflow-hidden shadow-inner"
              >
                <span
                  aria-hidden="true"
                  style={{
                    left: `${sat}%`,
                    top: `${100 - valBright}%`,
                    backgroundColor: strVal,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.4)] pointer-events-none"
                />
              </div>

              {/* Hue Spectrum Slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-semibold text-[var(--uie-text-muted)]">
                  <span>Hue</span>
                  <span className="font-mono">{hue}°</span>
                </div>
                <input
                  type="range"
                  aria-label="Hue slider"
                  min={0}
                  max={360}
                  value={hue}
                  onChange={(e) => applyHsv(Number(e.target.value), sat, valBright, alpha)}
                  style={{
                    background:
                      'linear-gradient(to right, #ef4444, #eab308, #22c55e, #06b6d4, #3b82f6, #a855f7, #ef4444)',
                  }}
                  className="uie-range-slider w-full"
                />
              </div>

              {/* Alpha Slider */}
              {field.colorConfig?.allowAlpha !== false && resolved.theme.picker.allowAlpha && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-semibold text-[var(--uie-text-muted)]">
                    <span>Opacity</span>
                    <span className="font-mono">{Math.round(alpha * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    aria-label="Opacity slider"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={alpha}
                    onChange={(e) => applyHsv(hue, sat, valBright, Number(e.target.value))}
                    style={{
                      background: `linear-gradient(to right, transparent, ${hsvToHex(hue, sat, valBright, 1)})`,
                    }}
                    className="uie-range-slider w-full"
                  />
                </div>
              )}

              {/* Harmonious OKLCH Tonal Scale */}
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--uie-text-muted)]">
                  Perceptual Scale
                </div>
                <div className="grid grid-cols-8 gap-1">
                  {dynamicScale.map((hex) => (
                    <EngineButton
                      key={hex}
                      type="button"
                      title={hex}
                      onClick={() => commitColorHex(hex)}
                      style={{ backgroundColor: hex }}
                      className="h-5 rounded-[4px] border border-black/15 hover:scale-110 transition-transform cursor-pointer"
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Brand & Preset Swatches */}
          <div className="space-y-1.5 pt-2 border-t border-[var(--uie-border-subtle)]">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--uie-text-muted)]">
              Preset Swatches
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {swatches.map((hex) => {
                const selected = strVal.toLowerCase() === hex.toLowerCase();
                return (
                  <EngineButton
                    key={hex}
                    type="button"
                    aria-label={`Select color ${hex}`}
                    onClick={() => {
                      commitColorHex(hex);
                      onBlur();
                    }}
                    style={{ backgroundColor: hex }}
                    className={`uie-color-swatch w-6 h-6 rounded-full border inline-flex items-center justify-center transition-transform hover:scale-110 cursor-pointer ${
                      selected ? 'border-[var(--uie-text-primary)] ring-2 ring-[var(--uie-accent-soft)]' : 'border-black/15'
                    }`}
                  >
                    {selected && <Check className="w-3 h-3 text-white drop-shadow" />}
                  </EngineButton>
                );
              })}
            </div>
          </div>
      </AnchoredPopover>

      {contrastEval && (
        <div className="flex items-center justify-between text-xs">
          <Badge tone={contrastEval.passesAA ? 'success' : 'warning'}>
            WCAG {contrastEval.wcagRatio}:1 · {contrastEval.grade}
          </Badge>
          {!contrastEval.passesAA && typeof field.colorConfig?.contrastAgainst === 'string' && (
            <EngineButton
              type="button"
              onClick={() => {
                const fixed = autoFixColorContrast(
                  strVal,
                  field.colorConfig!.contrastAgainst as string,
                  field.colorConfig?.wcagTarget ?? 'AA'
                );
                onChange(fixed, { discrete: true });
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--uie-accent-primary)] hover:underline cursor-pointer"
            >
              <Sparkles className="w-3 h-3" />
              Auto-Fix Contrast
            </EngineButton>
          )}
        </div>
      )}
    </div>
  );
});
ColorTriggerInput.displayName = 'ColorTriggerInput';

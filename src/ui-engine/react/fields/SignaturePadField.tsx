import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Eraser, PenTool, Type, Undo2, Upload } from 'lucide-react';
import type { FieldComponentProps } from '../providers/RegistryProvider';
import { Button, EngineButton } from '../primitives/Button';
import { Badge } from '../primitives/BadgeAvatar';
import { EngineInput } from '../primitives/EngineInput';

export type SignatureMode = 'draw' | 'type' | 'upload';

export interface SignatureStrokePoint {
  x: number;
  y: number;
}

export interface SignatureValue {
  dataUrl: string;
  method: SignatureMode;
  signerName?: string;
  signedAt: string;
  strokes?: SignatureStrokePoint[][];
}

const PEN_SWATCHES = ['#0f172a', '#1d4ed8', '#0f766e', '#b91c1c'];
const STROKE_WIDTHS = [
  { label: 'Fine', px: 1.5 },
  { label: 'Medium', px: 2.5 },
  { label: 'Bold', px: 4 },
];

function buildTypedSignatureDataUrl(text: string, color: string): string {
  const safe = text.replace(/[<>&"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="140" viewBox="0 0 520 140"><rect width="520" height="140" fill="transparent"/><text x="260" y="88" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="38" fill="${color}">${safe}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

function normalizeSignatureValue(raw: unknown): SignatureValue | null {
  if (!raw) return null;
  if (typeof raw === 'string' && raw.startsWith('data:')) {
    return { dataUrl: raw, method: 'draw', signedAt: new Date().toISOString() };
  }
  if (typeof raw === 'object' && 'dataUrl' in raw) {
    return raw as SignatureValue;
  }
  return null;
}

/**
 * Digital Signature Pad Field:
 * supports mouse/touch/pen drawing on canvas with quadratic smoothing,
 * ink & stroke presets, undo/clear, cursive type-to-sign, and image upload attestation.
 */
export const SignaturePadField: React.FC<FieldComponentProps & { inputId: string }> = React.memo(
  ({ field, value, onChange, onBlur, disabled, readOnly, hasError, inputId }) => {
    const cfg = field.signatureConfig ?? {};
    const modes = cfg.modes ?? ['draw', 'type', 'upload'];
    const canvasHeight = cfg.heightPx ?? 160;
    const parsed = normalizeSignatureValue(value);

    const [mode, setMode] = useState<SignatureMode>(parsed?.method ?? cfg.defaultMode ?? modes[0]);
    const [penColor, setPenColor] = useState(cfg.penColors?.[0] ?? PEN_SWATCHES[0]);
    const [strokeWidth, setStrokeWidth] = useState(2.5);
    const [strokes, setStrokes] = useState<Array<{ color: string; width: number; pts: SignatureStrokePoint[] }>>([]);
    const [typedText, setTypedText] = useState(parsed?.method === 'type' ? parsed.signerName ?? '' : '');
    const [signerName, setSignerName] = useState(parsed?.signerName ?? '');
    const [isDrawing, setIsDrawing] = useState(false);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const currentStrokeRef = useRef<SignatureStrokePoint[]>([]);

    const redrawCanvas = useCallback(
      (allStrokes: Array<{ color: string; width: number; pts: SignatureStrokePoint[] }>) => {
        if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        let ctx: CanvasRenderingContext2D | null = null;
        try {
          ctx = canvas.getContext('2d');
        } catch {
          ctx = null;
        }
        if (!ctx) return;

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        for (const stroke of allStrokes) {
          if (stroke.pts.length === 0) continue;
          ctx.strokeStyle = stroke.color;
          ctx.lineWidth = stroke.width;
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(stroke.pts[0].x, stroke.pts[0].y);
          for (let i = 1; i < stroke.pts.length; i++) {
            const midX = (stroke.pts[i - 1].x + stroke.pts[i].x) / 2;
            const midY = (stroke.pts[i - 1].y + stroke.pts[i].y) / 2;
            ctx.quadraticCurveTo(stroke.pts[i - 1].x, stroke.pts[i - 1].y, midX, midY);
          }
          const last = stroke.pts[stroke.pts.length - 1];
          ctx.lineTo(last.x, last.y);
          ctx.stroke();
        }
      },
      []
    );

    useEffect(() => {
      redrawCanvas(strokes);
    }, [strokes, redrawCanvas]);

    const emitValue = (next: SignatureValue | null) => {
      if (!next) {
        onChange(null, { discrete: true });
        onBlur();
        return;
      }
      onChange(cfg.outputFormat === 'dataUrl' ? next.dataUrl : next, { discrete: true });
      onBlur();
    };

    const serializeStrokesToDataUrl = (
      allStrokes: Array<{ color: string; width: number; pts: SignatureStrokePoint[] }>
    ): string => {
      const canvas = canvasRef.current;
      if (canvas) {
        redrawCanvas(allStrokes);
        try {
          const url = canvas.toDataURL('image/png');
          if (url && url.startsWith('data:image/png')) return url;
        } catch {
          // jsdom fallback below
        }
      }
      const pathStr = allStrokes
        .map((s) => {
          if (s.pts.length === 0) return '';
          const cmds = s.pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`);
          return `<path d="${cmds.join(' ')}" stroke="${s.color}" stroke-width="${s.width}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
        })
        .join('');
      return `data:image/svg+xml;utf8,${encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="${canvasHeight}" viewBox="0 0 520 ${canvasHeight}">${pathStr}</svg>`
      )}`;
    };

    const canvasCoords = (e: React.PointerEvent<HTMLCanvasElement>): SignatureStrokePoint => {
      const rect = e.currentTarget.getBoundingClientRect();
      if (!rect.width || !rect.height) {
        return { x: e.clientX || 120, y: e.clientY || 72 };
      }
      return {
        x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
        y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
      };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (disabled || readOnly) return;
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore in headless tests
      }
      const pt = canvasCoords(e);
      currentStrokeRef.current = [pt, { x: pt.x + 0.5, y: pt.y + 0.5 }];
      setIsDrawing(true);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!isDrawing || disabled || readOnly) return;
      const pt = canvasCoords(e);
      currentStrokeRef.current = [...currentStrokeRef.current, pt];
      redrawCanvas([...strokes, { color: penColor, width: strokeWidth, pts: currentStrokeRef.current }]);
    };

    const handlePointerUp = () => {
      if (!isDrawing) return;
      setIsDrawing(false);
      const nextStrokes = [...strokes, { color: penColor, width: strokeWidth, pts: currentStrokeRef.current }];
      setStrokes(nextStrokes);
      currentStrokeRef.current = [];
      emitValue({
        dataUrl: serializeStrokesToDataUrl(nextStrokes),
        method: 'draw',
        signerName: signerName.trim() || undefined,
        signedAt: new Date().toISOString(),
        strokes: nextStrokes.map((s) => s.pts),
      });
    };

    const handleUndo = () => {
      const next = strokes.slice(0, -1);
      setStrokes(next);
      if (next.length === 0) emitValue(null);
      else {
        emitValue({
          dataUrl: serializeStrokesToDataUrl(next),
          method: 'draw',
          signerName: signerName.trim() || undefined,
          signedAt: new Date().toISOString(),
          strokes: next.map((s) => s.pts),
        });
      }
    };

    const handleClear = () => {
      setStrokes([]);
      setTypedText('');
      emitValue(null);
    };

    if (readOnly && parsed) {
      return (
        <div
          id={inputId}
          className="rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-3 space-y-2"
        >
          <div className="bg-white rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] p-2 flex items-center justify-center">
            <img src={parsed.dataUrl} alt={`${field.label} preview`} className="max-h-28 object-contain" />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[var(--uie-text-muted)]">
            <span>{parsed.signerName ? `Signed by ${parsed.signerName}` : 'Signed digitally'}</span>
            {cfg.showTimestamp !== false && <span className="font-mono">{parsed.signedAt.slice(0, 16)}</span>}
          </div>
        </div>
      );
    }

    return (
      <div
        id={inputId}
        className={`uie-specialty-input uie-signature-field w-full min-w-0 rounded-[var(--uie-radius-md)] border bg-[var(--uie-bg-surface)] overflow-hidden ${field.uiOverride?.stretch ? 'uie-signature-stretch' : ''} ${
          hasError ? 'border-[var(--uie-danger)]' : 'border-[var(--uie-border-default)]'
        }`}
      >
        {/* Mode & Ink Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/70">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)]">
            {[
              { id: 'draw' as const, label: 'Draw', icon: <PenTool className="w-3 h-3" /> },
              { id: 'type' as const, label: 'Type', icon: <Type className="w-3 h-3" /> },
              { id: 'upload' as const, label: 'Upload', icon: <Upload className="w-3 h-3" /> },
            ]
              .filter((m) => modes.includes(m.id))
              .map((m) => {
                const active = mode === m.id;
                return (
                  <EngineButton
                    key={m.id}
                    disabled={disabled}
                    onClick={() => setMode(m.id)}
                    className={`h-7 px-2.5 rounded-[var(--uie-radius-sm)] inline-flex items-center gap-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                        : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                    }`}
                  >
                    {m.icon}
                    <span>{m.label}</span>
                  </EngineButton>
                );
              })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {mode !== 'upload' &&
              (cfg.penColors ?? PEN_SWATCHES).map((hex) => (
                <EngineButton
                  key={hex}
                  aria-label={`Ink color ${hex}`}
                  disabled={disabled}
                  onClick={() => setPenColor(hex)}
                  style={{ backgroundColor: hex }}
                  className={`w-4 h-4 rounded-full border ${
                    penColor === hex
                      ? 'ring-2 ring-offset-1 ring-[var(--uie-accent-primary)] border-white'
                      : 'border-black/25'
                  }`}
                />
              ))}

            {mode === 'draw' && (
              <div className="inline-flex items-center gap-0.5 border-l border-[var(--uie-border-subtle)] pl-1.5">
                {STROKE_WIDTHS.map((sw) => (
                  <EngineButton
                    key={sw.label}
                    onClick={() => setStrokeWidth(sw.px)}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors ${
                      strokeWidth === sw.px
                        ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                        : 'text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)]'
                    }`}
                  >
                    {sw.label}
                  </EngineButton>
                ))}
              </div>
            )}

            <div className="inline-flex items-center gap-1 border-l border-[var(--uie-border-subtle)] pl-1.5">
              {mode === 'draw' && (
                <Button
                  size="xs"
                  variant="ghost"
                  intent="neutral"
                  disabled={disabled || strokes.length === 0}
                  leftIcon={<Undo2 className="w-3 h-3" />}
                  onClick={handleUndo}
                >
                  Undo
                </Button>
              )}
              <Button
                size="xs"
                variant="ghost"
                intent="danger"
                disabled={disabled || (!parsed && strokes.length === 0 && !typedText)}
                leftIcon={<Eraser className="w-3 h-3" />}
                onClick={handleClear}
              >
                Clear
              </Button>
            </div>
          </div>
        </div>

        {/* Drawing / Typing / Upload Area */}
        <div className="uie-signature-body p-3 space-y-2.5">
          {mode === 'draw' && (
            <div className="uie-specialty-input uie-signature-drawing relative rounded-[var(--uie-radius-sm)] border border-dashed border-[var(--uie-border-strong)] bg-white overflow-hidden">
              <canvas
                ref={canvasRef}
                width={520}
                height={canvasHeight}
                aria-label={`${field.label} drawing pad`}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                style={{ height: field.uiOverride?.stretch ? '100%' : `${canvasHeight}px`, minHeight: canvasHeight }}
                className={`w-full block touch-none ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-crosshair'}`}
              />
              {strokes.length === 0 && !parsed?.dataUrl && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-slate-400 text-xs">
                  <span>Sign inside this area using mouse, touch, or stylus</span>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-8 bottom-5 border-b border-slate-200" />
            </div>
          )}

          {mode === 'type' && (
            <div className="space-y-2">
              <EngineInput
                size="sm"
                type="text"
                value={typedText}
                disabled={disabled}
                placeholder="Type full legal name to sign…"
                onChange={(e) => {
                  const next = e.target.value;
                  setTypedText(next);
                  setSignerName(next);
                  if (!next.trim()) {
                    emitValue(null);
                  } else {
                    emitValue({
                      dataUrl: buildTypedSignatureDataUrl(next.trim(), penColor),
                      method: 'type',
                      signerName: next.trim(),
                      signedAt: new Date().toISOString(),
                    });
                  }
                }}
              />
              <div className="uie-specialty-input min-h-[84px] rounded-[var(--uie-radius-sm)] border border-dashed border-[var(--uie-border-default)] bg-white px-4 flex items-center justify-center">
                {typedText.trim() ? (
                  <span style={{ color: penColor }} className="text-2xl italic font-serif tracking-wide">
                    {typedText}
                  </span>
                ) : (
                  <span className="text-xs text-slate-400">Live signature preview appears here</span>
                )}
              </div>
            </div>
          )}

          {mode === 'upload' && (
            <div className="space-y-2">
              <label className="uie-specialty-input flex flex-col items-center justify-center gap-1.5 min-h-[110px] rounded-[var(--uie-radius-sm)] border border-dashed border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)]/50 hover:border-[var(--uie-accent-primary)] cursor-pointer text-xs text-[var(--uie-text-secondary)]">
                <Upload className="w-4 h-4 text-[var(--uie-accent-primary)]" />
                <span>Upload scanned signature image (PNG, JPG, SVG)</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={disabled}
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const res = typeof reader.result === 'string' ? reader.result : '';
                      if (res) {
                        emitValue({
                          dataUrl: res,
                          method: 'upload',
                          signerName: signerName.trim() || file.name,
                          signedAt: new Date().toISOString(),
                        });
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              {parsed?.dataUrl && parsed.method === 'upload' && (
                <div className="p-2 rounded border border-[var(--uie-border-subtle)] bg-white flex justify-center">
                  <img src={parsed.dataUrl} alt="Uploaded signature" className="max-h-24 object-contain" />
                </div>
              )}
            </div>
          )}

          {/* Optional Signer Name + Timestamp Attestation */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
            {(cfg.requireAttestationName || signerName) && (
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <EngineInput
                  size="xs"
                  type="text"
                  value={signerName}
                  disabled={disabled}
                  placeholder="Signer printed name…"
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setSignerName(nextName);
                    if (parsed) {
                      emitValue({ ...parsed, signerName: nextName.trim() || undefined });
                    }
                  }}
                />
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 ml-auto text-[var(--uie-text-muted)]">
              {parsed?.dataUrl ? (
                <Badge tone="success">
                  <span className="inline-flex items-center gap-1">
                    <Check className="w-3 h-3" /> Captured
                  </span>
                </Badge>
              ) : (
                <Badge tone="neutral">Awaiting signature</Badge>
              )}
              {cfg.showTimestamp !== false && parsed?.signedAt && (
                <span className="font-mono">{parsed.signedAt.slice(0, 16)}</span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }
);
SignaturePadField.displayName = 'SignaturePadField';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  FlipHorizontal,
  RotateCcw,
  RotateCw,
  Trash2,
  Upload,
  VideoOff,
} from 'lucide-react';
import type { AvatarAppearance } from '../../core/schemas/form.schema';
import type { FieldComponentProps } from '../providers/RegistryProvider';
import {
  compressCanvasToTargetSize,
  computeAvatarDrawGeometry,
  estimateDataUrlBytes,
  type AvatarCaptureValue,
  type AvatarCropTransform,
  type AvatarShape,
} from '../../core/engines/media-engine/avatar-processor';
import { Badge } from '../primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../primitives/Button';

export interface WebcamAvatarFieldProps extends Partial<FieldComponentProps> {
  inputId?: string;
  displayMode?: 'edit' | 'detail' | 'inline-edit';
  appearance?: AvatarAppearance;
  className?: string;
  style?: React.CSSProperties;
  shape?: AvatarShape;
  sizePx?: number;
  targetMaxKb?: number;
  enableWebcam?: boolean;
  enableUpload?: boolean;
  enableCrop?: boolean;
  outputFormat?: 'image/webp' | 'image/jpeg' | 'image/png';
}

const DEFAULT_CROP: AvatarCropTransform = {
  zoom: 1,
  offsetX: 0,
  offsetY: 0,
  rotationDeg: 0,
};

function normalizeAvatarValue(raw: unknown, defaultShape: AvatarShape): AvatarCaptureValue | null {
  if (!raw) return null;
  if (typeof raw === 'string' && raw.startsWith('data:')) {
    return {
      dataUrl: raw,
      shape: defaultShape,
      mimeType: 'image/jpeg',
      sizeBytes: estimateDataUrlBytes(raw),
      qualityUsed: 0.9,
      width: 256,
      height: 256,
      crop: DEFAULT_CROP,
      capturedAt: new Date().toISOString(),
    };
  }
  if (typeof raw === 'object' && 'dataUrl' in raw) {
    return raw as AvatarCaptureValue;
  }
  return null;
}

export const WebcamAvatarField: React.FC<WebcamAvatarFieldProps> = ({
  field,
  value,
  onChange,
  onBlur,
  disabled = false,
  readOnly = false,
  displayMode = 'edit',
  inputId,
  shape: propShape,
  sizePx: propSizePx,
  targetMaxKb: propTargetKb,
  enableWebcam: propEnableWebcam,
  enableUpload: propEnableUpload,
  enableCrop: propEnableCrop,
  outputFormat: propOutputFormat,
  appearance: propAppearance,
  className = '',
  style,
}) => {
  const cfg = field?.avatarConfig;
  const appearance = { ...cfg?.appearance, ...propAppearance };
  const previewSize = Math.max(32, Math.min(256, appearance.previewSizePx ?? 80));
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const shape: AvatarShape = propShape ?? cfg?.shape ?? 'circle';
  const sizePx = Math.max(64, propSizePx ?? cfg?.sizePx ?? 256);
  const targetMaxKb = propTargetKb ?? cfg?.targetMaxKb ?? 120;
  const enableWebcam = propEnableWebcam ?? cfg?.enableWebcam ?? true;
  const enableUpload = propEnableUpload ?? cfg?.enableUpload ?? true;
  const enableCrop = propEnableCrop ?? cfg?.enableCrop ?? true;
  const outputFormat = propOutputFormat ?? cfg?.outputFormat ?? 'image/jpeg';

  const currentVal = normalizeAvatarValue(value, shape);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [mirrorCamera, setMirrorCamera] = useState(true);
  const [sourceImageUrl, setSourceImageUrl] = useState<string | null>(null);
  const [sourceDims, setSourceDims] = useState<{ w: number; h: number }>({ w: 320, h: 320 });
  const [crop, setCrop] = useState<AvatarCropTransform>(DEFAULT_CROP);
  const [originalBytes, setOriginalBytes] = useState<number | undefined>(undefined);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const shapeRadiusCls =
    shape === 'circle'
      ? 'rounded-full'
      : shape === 'rounded-square'
        ? 'rounded-[var(--uie-radius-lg)]'
        : 'rounded-none';

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      typeof navigator.mediaDevices.getUserMedia !== 'function'
    ) {
      setCameraError('Webcam API is not available in this browser/environment. Upload an image instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play?.();
        }
      });
    } catch (err) {
      setCameraError(err instanceof Error ? err.message : 'Unable to access webcam permission.');
    }
  };

  const renderCroppedAndCompress = useCallback(
    (
      drawSource: CanvasImageSource | null,
      srcW: number,
      srcH: number,
      cropTransform: AvatarCropTransform,
      rawBytes?: number
    ): AvatarCaptureValue => {
      const targetMaxBytes = targetMaxKb * 1024;
      const encodeFn = (w: number, h: number, quality: number): string => {
        if (typeof document === 'undefined') return sourceImageUrl ?? '';
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) return sourceImageUrl ?? '';

        ctx.clearRect(0, 0, w, h);
        if (shape === 'circle') {
          ctx.beginPath();
          ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
        }

        const geom = computeAvatarDrawGeometry({
          sourceWidth: srcW,
          sourceHeight: srcH,
          targetWidth: w,
          targetHeight: h,
          crop: cropTransform,
        });

        ctx.save();
        ctx.translate(geom.translateX, geom.translateY);
        ctx.rotate(geom.rotationRad);
        if (drawSource) {
          ctx.drawImage(drawSource, -geom.drawW / 2, -geom.drawH / 2, geom.drawW, geom.drawH);
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }
        ctx.restore();

        try {
          return canvas.toDataURL(outputFormat, quality);
        } catch {
          return sourceImageUrl ?? `data:${outputFormat};base64,AA==`;
        }
      };

      const compressed = compressCanvasToTargetSize({
        encodeFn,
        baseWidth: sizePx,
        baseHeight: sizePx,
        targetMaxBytes,
      });

      return {
        dataUrl: compressed.dataUrl,
        shape,
        mimeType: outputFormat,
        sizeBytes: compressed.sizeBytes,
        originalBytes: rawBytes,
        qualityUsed: compressed.qualityUsed,
        width: compressed.width,
        height: compressed.height,
        crop: cropTransform,
        capturedAt: new Date().toISOString(),
      };
    },
    [shape, sizePx, targetMaxKb, outputFormat, sourceImageUrl]
  );

  const captureFromVideo = () => {
    const video = videoRef.current;
    if (!video || typeof document === 'undefined') return;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const snapCanvas = document.createElement('canvas');
    snapCanvas.width = vw;
    snapCanvas.height = vh;
    const sCtx = snapCanvas.getContext('2d');
    if (sCtx) {
      sCtx.save();
      if (mirrorCamera) {
        sCtx.translate(vw, 0);
        sCtx.scale(-1, 1);
      }
      sCtx.drawImage(video, 0, 0, vw, vh);
      sCtx.restore();
    }
    let rawUrl = '';
    try {
      rawUrl = snapCanvas.toDataURL('image/png') || '';
    } catch {
      rawUrl = '';
    }
    if (!rawUrl) {
      rawUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    }
    stopCamera();
    setSourceDims({ w: vw, h: vh });
    setOriginalBytes(estimateDataUrlBytes(rawUrl));
    setCrop(DEFAULT_CROP);
    if (enableCrop) {
      setSourceImageUrl(rawUrl);
    } else {
      const res = renderCroppedAndCompress(snapCanvas, vw, vh, DEFAULT_CROP, estimateDataUrlBytes(rawUrl));
      onChange?.(res, { discrete: true });
      onBlur?.();
    }
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : null;
      if (!url) return;
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || 320;
        const h = img.naturalHeight || 320;
        setSourceDims({ w, h });
        setOriginalBytes(file.size);
        setCrop(DEFAULT_CROP);
        if (enableCrop) {
          setSourceImageUrl(url);
        } else {
          const res = renderCroppedAndCompress(img, w, h, DEFAULT_CROP, file.size);
          onChange?.(res, { discrete: true });
          onBlur?.();
        }
      };
      img.src = url;
    };
    reader.readAsDataURL(file);
  };

  const applyPendingCrop = () => {
    if (!sourceImageUrl) return;
    const res = renderCroppedAndCompress(
      cropImgRef.current,
      sourceDims.w,
      sourceDims.h,
      crop,
      originalBytes
    );
    setSourceImageUrl(null);
    onChange?.(res, { discrete: true });
    onBlur?.();
  };

  // Detail Mode
  if (displayMode === 'detail' || readOnly) {
    return (
      <div className="inline-flex items-center gap-3" data-avatar-shape={shape}>
        <div
          className={`w-16 h-16 overflow-hidden border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] flex items-center justify-center ${shapeRadiusCls}`}
        >
          {currentVal?.dataUrl ? (
            <img
              src={currentVal.dataUrl}
              alt={field?.label ?? 'Profile picture'}
              className="w-full h-full object-cover"
            />
          ) : (
            <Camera className="w-5 h-5 text-[var(--uie-text-muted)]" />
          )}
        </div>
        {currentVal && (
          <div className="text-xs text-[var(--uie-text-secondary)] font-mono">
            {(currentVal.sizeBytes / 1024).toFixed(1)} KB • {currentVal.width}×{currentVal.height}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      id={inputId}
      data-avatar-shape={shape}
      data-avatar-layout={appearance.layout ?? 'inline'}
      data-avatar-surface={appearance.surface ?? 'bordered'}
      className={`uie-specialty-input uie-avatar-field space-y-3 text-xs ${appearance.className ?? ''} ${className}`}
      style={{
        '--uie-avatar-radius': appearance.radius,
        '--uie-avatar-padding': appearance.padding,
        '--uie-avatar-bg': appearance.background,
        '--uie-avatar-border': appearance.borderColor,
        ...style,
      } as React.CSSProperties}
    >
      {/* Top Preview & Action Row */}
      <div className="uie-avatar-summary flex flex-wrap items-center gap-4">
        <div
          data-testid="avatar-preview-frame"
          style={{ width: previewSize, height: previewSize, maxWidth: '100%' }}
          className={`uie-specialty-input overflow-hidden border-2 border-[var(--uie-border-strong)] bg-[var(--uie-bg-subtle)] flex items-center justify-center shrink-0 ${shapeRadiusCls} ${appearance.previewClassName ?? ''}`}
        >
          {currentVal?.dataUrl ? (
            <img
              src={currentVal.dataUrl}
              alt={field?.label ?? 'Captured profile picture'}
              className="w-full h-full object-cover"
            />
          ) : (
            appearance.placeholderText ? <span className="text-lg font-semibold text-[var(--uie-text-muted)]">{appearance.placeholderText}</span> : <Camera className="w-6 h-6 text-[var(--uie-text-muted)]" />
          )}
        </div>

        <div className="uie-avatar-details space-y-2 flex-1 min-w-0">
          {(appearance.title || appearance.description) && <div className="space-y-1">
            {appearance.title && <div className="text-sm font-semibold">{appearance.title}</div>}
            {appearance.description && <p className="text-xs text-[var(--uie-text-secondary)]">{appearance.description}</p>}
          </div>}
          {appearance.showMetadata !== false && <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="neutral">{shape}</Badge>
            <Badge tone="info">Max {targetMaxKb} KB</Badge>
            {currentVal && (
              <Badge tone={currentVal.sizeBytes <= targetMaxKb * 1024 ? 'success' : 'warning'}>
                {(currentVal.sizeBytes / 1024).toFixed(1)} KB • q{Math.round(currentVal.qualityUsed * 100)}
              </Badge>
            )}
          </div>}

          <div className={`uie-avatar-actions flex flex-wrap items-center gap-2 ${appearance.actionsClassName ?? ''}`}>
            {enableWebcam && !cameraOpen && (
              <Button
                size={appearance.buttonSize ?? 'xs'}
                variant={appearance.buttonVariant ?? 'soft'}
                intent="primary"
                disabled={disabled}
                leftIcon={<Camera className="w-3.5 h-3.5" />}
                onClick={() => void startCamera()}
              >
                {appearance.webcamLabel ?? 'Open Webcam'}
              </Button>
            )}

            {enableUpload && (
              <>
                <Button size={appearance.buttonSize ?? 'xs'} variant={appearance.buttonVariant ?? 'outline'} intent="neutral"
                  disabled={disabled} leftIcon={<Upload className="w-3.5 h-3.5" />} onClick={() => uploadInputRef.current?.click()}>
                  {appearance.uploadLabel ?? 'Upload Image'}
                </Button>
                <input ref={uploadInputRef} type="file" accept="image/*" aria-label="Upload profile picture"
                  disabled={disabled} className="hidden" onChange={(e) => {
                    handleFileUpload(e.target.files?.[0]);
                    e.target.value = '';
                  }} />
              </>
            )}

            {currentVal && (
              <IconButton
                ariaLabel="Clear profile picture"
                size="xs"
                variant="ghost"
                intent="danger"
                icon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => {
                  setSourceImageUrl(null);
                  onChange?.(null, { discrete: true });
                }}
              />
            )}
          </div>
        </div>
      </div>

      {cameraError && (
        <div role="alert" className="text-[11px] font-medium text-[var(--uie-danger)]">
          {cameraError}
        </div>
      )}

      {/* Live Webcam Viewfinder */}
      {cameraOpen && (
        <div className={`p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-accent-primary)]/40 bg-[var(--uie-bg-subtle)]/50 space-y-2.5 ${appearance.studioClassName ?? ''}`}>
          <div className="relative mx-auto w-56 max-w-full aspect-square overflow-hidden border-2 border-[var(--uie-accent-primary)] bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              style={{ transform: mirrorCamera ? 'scaleX(-1)' : undefined }}
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-2 border-2 border-dashed border-white/80 ${shapeRadiusCls}`}
            />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button
              size="xs"
              variant="outline"
              intent="neutral"
              leftIcon={<FlipHorizontal className="w-3.5 h-3.5" />}
              onClick={() => setMirrorCamera((m) => !m)}
            >
              Mirror
            </Button>
            <Button
              size="xs"
              intent="primary"
              leftIcon={<Camera className="w-3.5 h-3.5" />}
              onClick={captureFromVideo}
            >
              Capture Photo
            </Button>
            <Button
              size="xs"
              variant="ghost"
              intent="danger"
              leftIcon={<VideoOff className="w-3.5 h-3.5" />}
              onClick={stopCamera}
            >
              Close
            </Button>
          </div>
        </div>
      )}

      {/* Interactive Crop & Auto-Compress Studio */}
      {sourceImageUrl && (
        <div
          aria-label="Crop and compress profile picture"
          className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-accent-primary)] bg-[var(--uie-bg-subtle)]/40 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="font-bold text-[var(--uie-text-primary)]">
              Adjust Crop ({shape}) • Auto-compress ≤ {targetMaxKb} KB
            </span>
            <EngineButton
              onClick={() => setCrop(DEFAULT_CROP)}
              className="text-[11px] text-[var(--uie-accent-primary)] font-semibold hover:underline"
            >
              Reset Crop
            </EngineButton>
          </div>

          <div
            onPointerDown={(e) => {
              dragRef.current = {
                startX: e.clientX,
                startY: e.clientY,
                origX: crop.offsetX,
                origY: crop.offsetY,
              };
            }}
            onPointerMove={(e) => {
              if (!dragRef.current) return;
              const dx = (e.clientX - dragRef.current.startX) / 80;
              const dy = (e.clientY - dragRef.current.startY) / 80;
              setCrop((c) => ({
                ...c,
                offsetX: Math.max(-1, Math.min(1, dragRef.current!.origX + dx)),
                offsetY: Math.max(-1, Math.min(1, dragRef.current!.origY + dy)),
              }));
            }}
            onPointerUp={() => {
              dragRef.current = null;
            }}
            className={`relative mx-auto w-44 h-44 overflow-hidden border-2 border-[var(--uie-accent-primary)] bg-black cursor-move ${shapeRadiusCls}`}
          >
            <img
              ref={cropImgRef}
              src={sourceImageUrl}
              alt="Crop preview"
              draggable={false}
              style={{
                transform: `translate(${crop.offsetX * 30}px, ${crop.offsetY * 30}px) scale(${crop.zoom}) rotate(${crop.rotationDeg}deg)`,
              }}
              className="w-full h-full object-cover select-none transition-transform duration-75"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 flex-1 min-w-[160px]">
              <span className="font-semibold text-[var(--uie-text-secondary)]">Zoom</span>
              <input
                type="range"
                aria-label="Crop zoom"
                min={1}
                max={3}
                step={0.05}
                value={crop.zoom}
                onChange={(e) => setCrop((c) => ({ ...c, zoom: Number(e.target.value) }))}
                className="flex-1 accent-[var(--uie-accent-primary)]"
              />
              <span className="font-mono w-9 text-right">{crop.zoom.toFixed(1)}x</span>
            </label>

            <div className="flex items-center gap-1">
              <IconButton
                ariaLabel="Rotate left"
                size="xs"
                variant="outline"
                intent="neutral"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => setCrop((c) => ({ ...c, rotationDeg: c.rotationDeg - 90 }))}
              />
              <IconButton
                ariaLabel="Rotate right"
                size="xs"
                variant="outline"
                intent="neutral"
                icon={<RotateCw className="w-3.5 h-3.5" />}
                onClick={() => setCrop((c) => ({ ...c, rotationDeg: c.rotationDeg + 90 }))}
              />
            </div>
          </div>

          <div className="flex justify-end gap-1.5">
            <Button size="xs" variant="ghost" intent="neutral" onClick={() => setSourceImageUrl(null)}>
              Cancel
            </Button>
            <Button
              size="xs"
              intent="primary"
              leftIcon={<Check className="w-3.5 h-3.5" />}
              onClick={applyPendingCrop}
            >
              Crop & Save
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

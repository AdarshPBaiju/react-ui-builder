import React, { useState } from 'react';
import { Loader2, Sparkles } from 'lucide-react';
import { SAMPLE_LOTTIE_PULSE_JSON } from '../../../ui-engine/core/engines/loading-engine/lottie-renderer';
import {
  FullScreenLoader,
  type FullScreenBackdropVariant,
  type FullScreenMediaType,
  type FullScreenSurfaceStyle,
} from '../../../ui-engine/react/loading/FullScreenLoader';
import { Button } from '../../../ui-engine/react/primitives/Button';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { StyledSelect } from '../../../ui-engine/react/primitives/StyledSelect';

const DEMO_SVG_IMAGE_DATA =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="18" fill="#4f46e5"/><circle cx="48" cy="48" r="22" fill="none" stroke="#ffffff" stroke-width="6" stroke-dasharray="90 35"/></svg>'
  );

// Compact 1x1 transparent-safe animated-looking SVG placeholder usable offline in demo & tests
const DEMO_GIF_PREVIEW_DATA =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="16" fill="#0f172a"/><circle cx="30" cy="48" r="7" fill="#38bdf8"/><circle cx="48" cy="48" r="7" fill="#818cf8"/><circle cx="66" cy="48" r="7" fill="#34d399"/></svg>'
  );

export const LoadingPlayground: React.FC = () => {
  const [fsOpen, setFsOpen] = useState(false);
  const [containerOpen, setContainerOpen] = useState(true);
  const [backdropVariant, setBackdropVariant] = useState<FullScreenBackdropVariant>('solid');
  const [backdropOpacity, setBackdropOpacity] = useState(0.72);
  const [surface, setSurface] = useState<FullScreenSurfaceStyle>('card');
  const [mediaType, setMediaType] = useState<FullScreenMediaType>('lottie');

  const launchPreset = (
    bv: FullScreenBackdropVariant,
    mt: FullScreenMediaType,
    surf: FullScreenSurfaceStyle = 'card',
    op = 0.72
  ) => {
    setBackdropVariant(bv);
    setMediaType(mt);
    setSurface(surf);
    setBackdropOpacity(op);
    setFsOpen(true);
  };

  return (
    <div className="space-y-4">
      <Card
        title="Advanced Full-Screen Loading Showcase (Dark & Light Synced)"
        subtitle="Supports solid opaque canvas or opacity-reduced/transparent scrims with centered Text, Spinner, Image, GIF, and LottieFiles payloads."
        headerActions={<Badge tone="primary">100% Theme Synced</Badge>}
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4 text-xs">
          <div>
            <label className="block font-semibold mb-1 text-[var(--uie-text-secondary)]">Backdrop Variant</label>
            <StyledSelect
              ariaLabel="Loader backdrop variant"
              size="sm"
              value={backdropVariant}
              onChange={(v) => setBackdropVariant(v as FullScreenBackdropVariant)}
              options={[
                { value: 'solid', label: 'Solid Opaque Background' },
                { value: 'translucent', label: 'Opacity-Reduced (Translucent Blur)' },
                { value: 'transparent', label: 'Transparent Background' },
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-[var(--uie-text-secondary)]">Center Media Case</label>
            <StyledSelect
              ariaLabel="Loader media type"
              size="sm"
              value={mediaType}
              onChange={(v) => setMediaType(v as FullScreenMediaType)}
              options={[
                { value: 'text', label: 'Centered Text + Progress' },
                { value: 'spinner', label: 'Precision Spinner' },
                { value: 'image', label: 'Centered Image' },
                { value: 'gif', label: 'Animated GIF' },
                { value: 'lottie', label: 'LottieFiles Animation (JSON / URL)' },
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-[var(--uie-text-secondary)]">Center Card Surface</label>
            <StyledSelect
              ariaLabel="Loader surface style"
              size="sm"
              value={surface}
              onChange={(v) => setSurface(v as FullScreenSurfaceStyle)}
              options={[
                { value: 'card', label: 'Elevated Card' },
                { value: 'glass', label: 'Glass Panel' },
                { value: 'none', label: 'Frameless (Direct on Backdrop)' },
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold mb-1 text-[var(--uie-text-secondary)]">
              Backdrop Opacity ({Math.round(backdropOpacity * 100)}%)
            </label>
            <input
              type="range"
              min={0.1}
              max={0.95}
              step={0.05}
              value={backdropOpacity}
              onChange={(e) => setBackdropOpacity(Number(e.target.value))}
              className="uie-range-slider w-full mt-2"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" leftIcon={<Sparkles className="w-3.5 h-3.5" />} onClick={() => setFsOpen(true)}>
            Launch Configured Full-Screen Loader
          </Button>
          <Button size="xs" variant="outline" intent="neutral" onClick={() => launchPreset('solid', 'text', 'none')}>
            Case: Solid + Text Only
          </Button>
          <Button size="xs" variant="outline" intent="neutral" onClick={() => launchPreset('solid', 'lottie', 'card')}>
            Case: Solid + LottieFiles
          </Button>
          <Button
            size="xs"
            variant="outline"
            intent="neutral"
            onClick={() => launchPreset('translucent', 'image', 'glass', 0.65)}
          >
            Case: Opacity-Reduced + Image
          </Button>
          <Button
            size="xs"
            variant="outline"
            intent="neutral"
            onClick={() => launchPreset('transparent', 'gif', 'card', 0)}
          >
            Case: Transparent + GIF Card
          </Button>
        </div>
      </Card>

      {/* Container-scoped live preview */}
      <Card
        title="Container-Scoped Live Preview (Auto-Syncs With Navbar Light/Dark Theme)"
        headerActions={
          <Button
            size="xs"
            variant="soft"
            leftIcon={<Loader2 className="w-3 h-3" />}
            onClick={() => setContainerOpen((o) => !o)}
          >
            {containerOpen ? 'Hide Container Overlay' : 'Show Container Overlay'}
          </Button>
        }
      >
        <div className="relative min-h-[260px] rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-6">
          <div className="space-y-2 opacity-80">
            <div className="text-sm font-bold text-[var(--uie-text-primary)]">Underlying Live Workspace Content</div>
            <p className="text-xs text-[var(--uie-text-secondary)] max-w-xl">
              Toggle the Backdrop Variant above between Solid Opaque and Opacity-Reduced Translucent / Transparent to verify how content visibility and Light/Dark theme tokens adapt cleanly.
            </p>
          </div>

          <FullScreenLoader
            open={containerOpen}
            scope="container"
            backdropVariant={backdropVariant}
            backdropOpacity={backdropOpacity}
            surface={surface}
            mediaType={mediaType}
            mediaSrc={mediaType === 'gif' ? DEMO_GIF_PREVIEW_DATA : DEMO_SVG_IMAGE_DATA}
            lottieData={SAMPLE_LOTTIE_PULSE_JSON}
            title={`Centered ${mediaType.toUpperCase()} Loader`}
            subtitle={`Backdrop: ${backdropVariant} (${backdropVariant === 'translucent' ? `${Math.round(backdropOpacity * 100)}% opacity` : backdropVariant})`}
            indeterminate
          />
        </div>
      </Card>

      <FullScreenLoader
        open={fsOpen}
        scope="fullscreen"
        backdropVariant={backdropVariant}
        backdropOpacity={backdropOpacity}
        surface={surface}
        mediaType={mediaType}
        mediaSrc={mediaType === 'gif' ? DEMO_GIF_PREVIEW_DATA : DEMO_SVG_IMAGE_DATA}
        lottieData={SAMPLE_LOTTIE_PULSE_JSON}
        badgeText="Full-Screen Mode"
        title={`Synchronizing Enterprise Modules (${mediaType})`}
        subtitle="Press Cancel below to close this fullscreen preview overlay."
        progress={68}
        dismissible
        onCancel={() => setFsOpen(false)}
      />
    </div>
  );
};

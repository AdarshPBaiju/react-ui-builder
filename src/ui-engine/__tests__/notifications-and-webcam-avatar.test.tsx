import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { ToastStore } from '../core/engines/notification-engine/toast-store';
import { ToastProvider, useToast } from '../react/overlays/ToastCenter';
import { Alert } from '../react/primitives/FeedbackStates';
import {
  compressCanvasToTargetSize,
  computeAvatarDrawGeometry,
} from '../core/engines/media-engine/avatar-processor';
import { WebcamAvatarField } from '../react/fields/WebcamAvatarField';
import { StudioPage } from '../studio/StudioPage';

describe('Advanced Toast, Advanced Alert, and Webcam Profile Avatar Suite', () => {
  afterEach(() => {
    cleanup();
    window.localStorage?.clear?.();
  });

  it('supports deduplication, queue maxVisible overflow, actions, and promise transitions in ToastStore & ToastProvider', async () => {
    const store = new ToastStore({ position: 'top-center', maxVisible: 2 });
    store.push({ tone: 'info', title: 'Syncing', dedupeKey: 'sync' });
    store.push({ tone: 'info', title: 'Syncing', dedupeKey: 'sync' });
    expect(store.getSnapshot().toasts).toHaveLength(1);
    expect(store.getSnapshot().toasts[0].count).toBe(2);

    await store.promise(Promise.resolve('OK'), {
      loading: 'Saving...',
      success: (v) => `Saved: ${v}`,
      error: 'Failed',
    });
    expect(store.getSnapshot().toasts[1].tone).toBe('success');
    expect(store.getSnapshot().toasts[1].title).toBe('Saved: OK');

    const onUndo = vi.fn();
    function ToastTrigger() {
      const { pushToast, dismissAll } = useToast();
      return (
        <div>
          <button
            type="button"
            onClick={() => {
              dismissAll();
              pushToast({ tone: 'warning', title: 'Toast One' });
              pushToast({ tone: 'info', title: 'Toast Two' });
              pushToast({ tone: 'success', title: 'Invoice Paid', undoLabel: 'Revert', onUndo });
            }}
          >
            Trigger Queue
          </button>
        </div>
      );
    }

    render(
      <UIControlProvider config={uiControlConfig}>
        <ToastProvider position="top-right" maxVisible={2}>
          <ToastTrigger />
        </ToastProvider>
      </UIControlProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Trigger Queue' }));
    expect(screen.getByText('+1 more notifications')).toBeInTheDocument();
    expect(screen.getByText('Invoice Paid')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Revert' }));
    expect(onUndo).toHaveBeenCalledTimes(1);
  });

  it('supports advanced Alert variants, collapsible details, CTA actions, and persistent dismissal', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <UIControlProvider config={uiControlConfig}>
        <Alert
          tone="danger"
          variant="left-accent"
          title="Connection Degraded"
          message="Primary replica latency exceeded 400ms."
          details="Region ap-south-1 reported elevated RTT."
          dismissible
          persistDismissKey="replica_warn"
          actions={[{ id: 'retry', label: 'Retry Probe', onClick: onRetry }]}
        />
      </UIControlProvider>
    );

    expect(screen.getByRole('alert')).toHaveAttribute('data-alert-variant', 'left-accent');
    fireEvent.click(screen.getByRole('button', { name: /View details/i }));
    expect(screen.getByText(/ap-south-1 reported elevated RTT/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Retry Probe' }));
    expect(onRetry).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss alert' }));
    expect(screen.queryByText('Connection Degraded')).not.toBeInTheDocument();

    // Re-mounting with same persistDismissKey stays dismissed
    cleanup();
    render(
      <UIControlProvider config={uiControlConfig}>
        <Alert
          tone="danger"
          message="Replica warning"
          persistDismissKey="replica_warn"
        />
      </UIControlProvider>
    );
    expect(screen.queryByText('Replica warning')).not.toBeInTheDocument();
    void rerender;
  });

  it('computes avatar crop geometry, auto-compresses to target KB, supports circle/square webcam capture & Studio config', async () => {
    const geom = computeAvatarDrawGeometry({
      sourceWidth: 640,
      sourceHeight: 480,
      targetWidth: 256,
      targetHeight: 256,
      crop: { zoom: 2, offsetX: 0.5, offsetY: 0, rotationDeg: 90 },
    });
    expect(geom.drawH).toBe(512);
    expect(geom.rotationRad).toBeCloseTo(Math.PI / 2, 4);

    // Pure-TS iterative compression shrinks oversized base64 payload below budget
    const fakeCompressed = compressCanvasToTargetSize({
      baseWidth: 512,
      baseHeight: 512,
      targetMaxBytes: 1500,
      encodeFn: (w, _h, q) => {
        const len = Math.max(400, Math.round((w / 512) * q * 6000));
        return `data:image/jpeg;base64,${'A'.repeat(len)}`;
      },
    });
    expect(fakeCompressed.sizeBytes).toBeLessThanOrEqual(1500);

    // Mock canvas 2D context + toDataURL in jsdom
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      scale: vi.fn(),
      rotate: vi.fn(),
      clearRect: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      closePath: vi.fn(),
      clip: vi.fn(),
      drawImage: vi.fn(),
      fillRect: vi.fn(),
      fillStyle: '#000',
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue(
      `data:image/jpeg;base64,${'A'.repeat(600)}`
    );

    // Mock webcam getUserMedia cleanly
    const stopTrack = vi.fn();
    Object.defineProperty(globalThis.navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: stopTrack }],
        }),
      },
    });

    const onCapture = vi.fn();
    const { rerender } = render(
      <UIControlProvider config={uiControlConfig}>
        <WebcamAvatarField
          shape="circle"
          targetMaxKb={50}
          sizePx={256}
          onChange={onCapture}
        />
      </UIControlProvider>
    );

    expect(screen.getByTestId('avatar-preview-frame').className).toContain('rounded-full');

    // Switch to square frame shape cleanly
    rerender(
      <UIControlProvider config={uiControlConfig}>
        <WebcamAvatarField
          shape="square"
          targetMaxKb={50}
          sizePx={256}
          onChange={onCapture}
        />
      </UIControlProvider>
    );
    expect(screen.getByTestId('avatar-preview-frame').className).toContain('rounded-none');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Open Webcam/i }));
    });
    expect(screen.getByRole('button', { name: /Capture Photo/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Capture Photo/i }));
    expect(stopTrack).toHaveBeenCalled();

    // Crop controls mounted for captured snapshot
    expect(screen.getByLabelText('Crop zoom')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rotate right' }));
    fireEvent.click(screen.getByRole('button', { name: /Crop & Save/i }));
    expect(onCapture).toHaveBeenCalled();
    expect(onCapture.mock.calls[0][0].shape).toBe('square');

    // StudioPage registration check
    cleanup();
    render(
      <UIControlProvider config={uiControlConfig}>
        <StudioPage />
      </UIControlProvider>
    );
    const avatarBtn = screen.getByRole('button', { name: /Webcam Profile Avatar/i });
    fireEvent.click(avatarBtn);
    expect(screen.getByText(/Webcam Avatar Configuration/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Avatar frame shape')).toBeInTheDocument();
  });
});

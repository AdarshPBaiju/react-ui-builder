import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { SideDrawer } from '../react/overlays/SideDrawer';
import { OverlayManager } from '../react/overlays/OverlayManager';
import { EngineProvider, useEngine } from '../react/providers/EngineProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';

describe('shared SideDrawer resizing', () => {
  it('supports keyboard width adjustment and a developer opt-out', () => {
    const { rerender } = render(
      <UIControlProvider config={uiControlConfig}>
        <SideDrawer open onClose={() => {}} widthPx={500} title="Resizable drawer">Content</SideDrawer>
      </UIControlProvider>
    );

    const panel = screen.getByRole('dialog', { name: 'Resizable drawer' });
    const resize = screen.getByRole('separator', { name: 'Resize drawer' });
    expect(panel.style.width).toContain('500px');
    expect(panel.style.width).toContain('100vw');
    fireEvent.keyDown(resize, { key: 'ArrowLeft' });
    expect(resize).toHaveAttribute('aria-valuenow', '524');
    expect(panel.style.width).toContain('524px');
    expect(panel.style.width).toContain('100vw');

    rerender(
      <UIControlProvider config={uiControlConfig}>
        <SideDrawer open onClose={() => {}} widthPx={500} resizable={false} title="Locked drawer">Content</SideDrawer>
      </UIControlProvider>
    );
    expect(screen.queryByRole('separator', { name: 'Resize drawer' })).not.toBeInTheDocument();
  });

  it('makes engine-managed drawer layers resizable by default and honors per-layer opt-out', () => {
    const OpenLayer: React.FC<{ resizable?: boolean }> = ({ resizable }) => {
      const { overlayStore } = useEngine();
      React.useEffect(() => {
        overlayStore.open({ id: 'layer', surface: 'drawer-right', widthPx: 640, resizable, title: 'Engine drawer' });
      }, [overlayStore, resizable]);
      return null;
    };

    const { rerender } = render(
      <UIControlProvider config={uiControlConfig}>
        <EngineProvider>
          <OpenLayer />
          <OverlayManager renderLayerBody={() => <div>Managed content</div>} />
        </EngineProvider>
      </UIControlProvider>
    );
    const resize = screen.getByRole('separator', { name: 'Resize drawer' });
    fireEvent.keyDown(resize, { key: 'ArrowLeft' });
    expect(resize).toHaveAttribute('aria-valuenow', '664');

    rerender(
      <UIControlProvider config={uiControlConfig}>
        <EngineProvider>
          <OpenLayer resizable={false} />
          <OverlayManager renderLayerBody={() => <div>Managed content</div>} />
        </EngineProvider>
      </UIControlProvider>
    );
    expect(screen.queryByRole('separator', { name: 'Resize drawer' })).not.toBeInTheDocument();
  });
});

import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { SAMPLE_LOTTIE_PULSE_JSON } from '../core/engines/loading-engine/lottie-renderer';
import { UIControlProvider, useUIControl } from '../react/providers/UIControlProvider';
import { EngineProvider } from '../react/providers/EngineProvider';
import { ThemeModeToggle } from '../react/theme/ThemeModeToggle';
import { ThemeScope } from '../react/theme/ThemeScope';
import { EnterpriseNavProvider } from '../react/nav/EnterpriseNavProvider';
import { EnterpriseNavShell } from '../react/nav/EnterpriseNavShell';
import { YAFEI_ENTERPRISE_NAV_CONFIG } from '../../demo/yafei/enterpriseNavConfig';
import {
  FullScreenLoader,
  FullScreenLoadingProvider,
  useFullScreenLoader,
} from '../react/loading/FullScreenLoader';

const ThemeSyncProbe: React.FC = () => {
  const { resolvedThemeMode, setThemeMode } = useUIControl();
  return (
    <div>
      <span data-testid="probe-mode">{resolvedThemeMode}</span>
      <button type="button" onClick={() => setThemeMode('dark-oled')}>
        Force OLED
      </button>
      <button type="button" onClick={() => setThemeMode('dim')}>
        Force Dim
      </button>
      <button type="button" onClick={() => setThemeMode('high-contrast-light')}>
        Force HC Light
      </button>
      <button type="button" onClick={() => setThemeMode('high-contrast-dark')}>
        Force HC Dark
      </button>
    </div>
  );
};

const ImperativeLoaderHarness: React.FC = () => {
  const { showLoading, updateLoading, hideLoading } = useFullScreenLoader();
  return (
    <div>
      <button
        type="button"
        onClick={() =>
          showLoading({
            backdropVariant: 'translucent',
            backdropOpacity: 0.65,
            mediaType: 'lottie',
            lottieData: SAMPLE_LOTTIE_PULSE_JSON,
            title: 'Bootstrapping ERP',
            progress: 25,
          })
        }
      >
        Show Imperative Loader
      </button>
      <button type="button" onClick={() => updateLoading({ title: 'Almost Done', progress: 90 })}>
        Update Progress
      </button>
      <button type="button" onClick={hideLoading}>
        Hide Loader
      </button>
    </div>
  );
};

describe('Dark & Light Theme Synchronization + Advanced Full-Screen Loading', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    document.documentElement.removeAttribute('data-uie-mode');
  });

  it('syncs light, dark, dark-oled, dim & high-contrast modes across Navbar, NavShell, ThemeScope & FullScreenLoader', () => {
    render(
      <UIControlProvider config={uiControlConfig} scope="root">
        <EngineProvider>
          <EnterpriseNavProvider config={YAFEI_ENTERPRISE_NAV_CONFIG}>
            <EnterpriseNavShell brandTitle="ThemeTest">
              <div className="space-y-4">
                <ThemeModeToggle />
                <ThemeSyncProbe />
                <ThemeScope mode="dark-oled">
                  <span data-testid="island-content">Isolated OLED Island</span>
                </ThemeScope>
                <FullScreenLoader
                  open
                  scope="container"
                  backdropVariant="solid"
                  mediaType="text"
                  statusText="Theme Synced Text"
                  title="Loading Canvas"
                />
              </div>
            </EnterpriseNavShell>
          </EnterpriseNavProvider>
        </EngineProvider>
      </UIControlProvider>
    );

    const rootEl = document.querySelector<HTMLElement>('[data-uie-root="true"]')!;
    expect(rootEl).toHaveAttribute('data-uie-mode', 'light');
    expect(screen.getByTestId('probe-mode')).toHaveTextContent('light');

    // Switch via ThemeModeToggle segmented radio -> Dark & System immediately without reload
    const darkRadios = screen.getAllByRole('radio', { name: 'Dark' });
    fireEvent.click(darkRadios[0]);
    expect(rootEl).toHaveAttribute('data-uie-mode', 'dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(screen.getAllByRole('radio', { name: 'Dark' })[0]).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getAllByRole('radio', { name: 'System' })[0]);
    expect(screen.getAllByRole('radio', { name: 'System' })[0]).toHaveAttribute('aria-checked', 'true');

    // Switch across OLED, Dim, High-Contrast Light & High-Contrast Dark
    fireEvent.click(screen.getByRole('button', { name: 'Force OLED' }));
    expect(rootEl).toHaveAttribute('data-uie-mode', 'dark-oled');
    expect(document.documentElement.style.getPropertyValue('--uie-bg-canvas').trim()).toBe('#000000');
    // The root wrapper must carry the resolved palette itself: tokens.css declares the
    // static light palette on [data-uie-root], which would otherwise shadow the dark
    // values inherited from <html> and leave the page chrome light.
    expect(rootEl.style.getPropertyValue('--uie-bg-canvas').trim()).toBe('#000000');
    expect(rootEl.style.getPropertyValue('--uie-bg-surface').trim()).toBe(
      document.documentElement.style.getPropertyValue('--uie-bg-surface').trim()
    );

    fireEvent.click(screen.getByRole('button', { name: 'Force Dim' }));
    expect(rootEl).toHaveAttribute('data-uie-mode', 'dim');

    fireEvent.click(screen.getByRole('button', { name: 'Force HC Dark' }));
    expect(rootEl).toHaveAttribute('data-uie-mode', 'high-contrast-dark');

    fireEvent.click(screen.getByRole('button', { name: 'Force HC Light' }));
    expect(rootEl).toHaveAttribute('data-uie-mode', 'high-contrast-light');
    expect(document.documentElement.style.colorScheme).toBe('light');

    // Scoped island preserves explicit mode independent of root
    expect(screen.getByTestId('island-content').parentElement).toHaveAttribute('data-uie-theme-island', 'dark-oled');
  });

  it('supports Solid + Opacity-Reduced/Transparent backdrops and Text, Image, GIF & LottieFiles center media', () => {
    const onCancel = vi.fn();

    const { rerender } = render(
      <UIControlProvider config={uiControlConfig}>
        <FullScreenLoader
          open
          backdropVariant="solid"
          mediaType="text"
          title="Loading Solid Workspace"
          statusText="Step 1 of 2"
          progress={55}
        />
      </UIControlProvider>
    );

    let loaderEl = document.querySelector('[data-uie-loader="true"]')!;
    expect(loaderEl).toHaveAttribute('data-uie-backdrop', 'solid');
    expect(loaderEl).toHaveAttribute('data-uie-media', 'text');
    expect(screen.getByText('Loading Solid Workspace')).toBeInTheDocument();
    expect(screen.getByText('55%')).toBeInTheDocument();

    // Case 2: Opacity-reduced translucent backdrop + Centered Image
    rerender(
      <UIControlProvider config={uiControlConfig}>
        <FullScreenLoader
          open
          backdropVariant="translucent"
          backdropOpacity={0.6}
          backdropBlurPx={10}
          mediaType="image"
          mediaSrc="https://example.com/logo.png"
          mediaAlt="Company emblem"
          title="Preparing Dashboard"
        />
      </UIControlProvider>
    );
    loaderEl = document.querySelector('[data-uie-loader="true"]')!;
    expect(loaderEl).toHaveAttribute('data-uie-backdrop', 'translucent');
    expect(loaderEl).toHaveAttribute('data-uie-media', 'image');
    expect(screen.getByAltText('Company emblem')).toHaveAttribute('src', 'https://example.com/logo.png');

    // Case 3: Transparent backdrop + Centered GIF + Cancel button
    rerender(
      <UIControlProvider config={uiControlConfig}>
        <FullScreenLoader
          open
          backdropVariant="transparent"
          mediaType="gif"
          mediaSrc="https://example.com/loader.gif"
          mediaAlt="Animated sync gif"
          title="Uploading Assets"
          dismissible
          onCancel={onCancel}
        />
      </UIControlProvider>
    );
    loaderEl = document.querySelector('[data-uie-loader="true"]')!;
    expect(loaderEl).toHaveAttribute('data-uie-backdrop', 'transparent');
    expect(loaderEl).toHaveAttribute('data-uie-media', 'gif');
    expect(screen.getByAltText('Animated sync gif')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    // Case 4: LottieFiles JSON & .lottie URL support
    rerender(
      <UIControlProvider config={uiControlConfig}>
        <FullScreenLoader
          open
          backdropVariant="solid"
          mediaType="lottie"
          lottieData={SAMPLE_LOTTIE_PULSE_JSON}
          title="Running Lottie Animation"
        />
      </UIControlProvider>
    );
    expect(screen.getByTestId('uie-lottie-player')).toHaveAttribute('data-lottie-name', 'Enterprise Sync Pulse');
  });

  it('supports imperative FullScreenLoadingProvider and useFullScreenLoader lifecycle', () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <FullScreenLoadingProvider>
          <ImperativeLoaderHarness />
        </FullScreenLoadingProvider>
      </UIControlProvider>
    );

    expect(document.querySelector('[data-uie-loader="true"]')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show Imperative Loader' }));
    expect(screen.getByText('Bootstrapping ERP')).toBeInTheDocument();
    expect(screen.getByText('25%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Update Progress' }));
    expect(screen.getByText('Almost Done')).toBeInTheDocument();
    expect(screen.getByText('90%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Hide Loader' }));
    expect(document.querySelector('[data-uie-loader="true"]')).toBeNull();
  });

  it('applies System / Light / Dark segmented toggle immediately on click inside React.StrictMode without refresh', () => {
    render(
      <StrictMode>
        <UIControlProvider config={uiControlConfig} scope="root">
          <ThemeModeToggle />
          <ThemeSyncProbe />
        </UIControlProvider>
      </StrictMode>
    );

    const rootEl = document.querySelector('[data-uie-root="true"]')!;
    expect(rootEl).toHaveAttribute('data-uie-mode', 'light');

    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(rootEl).toHaveAttribute('data-uie-mode', 'dark');
    expect(document.documentElement).toHaveAttribute('data-uie-mode', 'dark');
    expect(screen.getByTestId('probe-mode')).toHaveTextContent('dark');
    expect(screen.getByRole('radio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(screen.getByRole('radio', { name: 'Light' }));
    expect(rootEl).toHaveAttribute('data-uie-mode', 'light');
    expect(screen.getByTestId('probe-mode')).toHaveTextContent('light');

    fireEvent.click(screen.getByRole('radio', { name: 'System' }));
    expect(screen.getByRole('radio', { name: 'System' })).toHaveAttribute('aria-checked', 'true');
  });
});

import React, { useEffect, useState } from 'react';
import { Activity, ArrowRight, KeyRound, LayoutDashboard, SlidersHorizontal, Sparkles } from 'lucide-react';
import { UIControlProvider } from './ui-engine/react/providers/UIControlProvider';
import { readUrlQueryParam, updateUrlQueryParams } from './ui-engine/core/engines/table-engine/url-params';
import { uiControlConfig } from './ui-host/ui-control.config';
import { SignInPage } from './ui-engine/react/auth/SignInPage';
import { Button, EngineButton } from './ui-engine/react/primitives/Button';
import { ThemeModeToggle } from './ui-engine/react/theme/ThemeModeToggle';
import { LanguageSwitcher } from './ui-engine/react/theme/LanguageSwitcher';
import { Badge } from './ui-engine/react/primitives/BadgeAvatar';
import { NexusAppPage } from './demo/nexus/NexusAppPage';
import { YafeiCommandCenterPage } from './demo/yafei/YafeiCommandCenterPage';
import { PlatformDemoPage } from './demo/platform/PlatformDemoPage';
import { ShowcaseAppPage } from './demo/showcase/ShowcaseAppPage';

export type TopRoute = 'main' | 'nexus' | 'yafei' | 'demo' | 'login' | 'showcase';

function readRouteFromUrl(): TopRoute {
  if (typeof window === 'undefined') return 'main';
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  const appParam = readUrlQueryParam('app')?.toLowerCase();
  const legacyPageParam = readUrlQueryParam('page')?.toLowerCase();
  const queryRoute =
    appParam ||
    (legacyPageParam === 'nexus' ||
    legacyPageParam === 'yafei' ||
    legacyPageParam === 'demo' ||
    legacyPageParam === 'login' ||
    legacyPageParam === 'showcase' ||
    legacyPageParam === 'main'
      ? legacyPageParam
      : '');
  const target = queryRoute || hash;
  if (target === 'nexus' || target.startsWith('nexus/')) return 'nexus';
  if (target === 'yafei' || target.startsWith('yafei/')) return 'yafei';
  if (target === 'demo' || target.startsWith('demo/')) return 'demo';
  if (target === 'login' || target.startsWith('login/')) return 'login';
  if (target === 'showcase' || target.startsWith('showcase/')) return 'showcase';
  return 'main';
}

const MainPortalLauncher: React.FC<{ onNavigate: (route: TopRoute) => void }> = ({ onNavigate }) => (
  <UIControlProvider config={uiControlConfig} scope="root">
    <div className="min-h-screen bg-[var(--uie-bg-canvas)] text-[var(--uie-text-primary)] flex flex-col">
      <header className="border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] flex items-center justify-center font-bold">
            UI
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight">React Schema UI Engine — Main Workspace</div>
            <div className="text-[11px] font-mono text-[var(--uie-text-muted)]">
              Independent Applications &amp; Platform Previewer
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            intent="primary"
            leftIcon={<KeyRound className="w-3.5 h-3.5" />}
            onClick={() => onNavigate('login')}
          >
            Login Portal
          </Button>
          <LanguageSwitcher />
          <ThemeModeToggle />
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-10 space-y-8">
        <div className="space-y-2 max-w-2xl">
          <Badge tone="primary">Independent Standalone Routes</Badge>
          <h1 className="text-3xl font-bold tracking-tight">Select an Application or Studio</h1>
          <p className="text-sm text-[var(--uie-text-secondary)] leading-relaxed">
            Both <strong>Nexus / Apex Cloud</strong> and <strong>Yafei Hospital &amp; ERP Command Center</strong> run as
            completely independent full-screen apps built with <code>@ui-engine</code> components—outside the UI Control
            Panel and Demo Previewer.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {/* Card 1: Nexus / Apex Cloud */}
          <EngineButton
            onClick={() => onNavigate('nexus')}
            className="text-left p-6 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] hover:shadow-[var(--uie-shadow-md)] transition-all flex flex-col justify-between gap-5 group"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-[var(--uie-radius-md)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] flex items-center justify-center">
                  <LayoutDashboard className="w-5 h-5" />
                </span>
                <Badge tone="success">Independent App</Badge>
              </div>
              <h2 className="text-lg font-bold">Apex Cloud (Nexus Executive)</h2>
              <p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">
                Telemetry overview, quad sparkline/progress KPIs, interactive multi-series Area &amp; Donut channel mix
                charts, audit table with Filter Builder &amp; masked org IDs.
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[var(--uie-border-subtle)] text-xs font-semibold text-[var(--uie-accent-primary)]">
              <span>Launch #/nexus</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </EngineButton>

          {/* Card 2: Yafei Hospital & ERP */}
          <EngineButton
            onClick={() => onNavigate('yafei')}
            className="text-left p-6 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-teal-600 hover:shadow-[var(--uie-shadow-md)] transition-all flex flex-col justify-between gap-5 group"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-[var(--uie-radius-md)] bg-teal-500/15 text-teal-700 dark:text-teal-300 flex items-center justify-center">
                  <Activity className="w-5 h-5" />
                </span>
                <Badge tone="success">Independent App</Badge>
              </div>
              <h2 className="text-lg font-bold">Yafei Hospital &amp; ERP Center</h2>
              <p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">
                4 ERP modules (Healthcare, Accounting, HRMS, Inventory), 3-level searchable tree sidebar + 68px flyout rail,
                live vitals sparklines, PHI masking toggle, Chart Drawer &amp; PIN lock.
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[var(--uie-border-subtle)] text-xs font-semibold text-teal-700 dark:text-teal-300">
              <span>Launch #/yafei</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </EngineButton>

          {/* Card 3: Platform Demo & Studio */}
          <EngineButton
            onClick={() => onNavigate('demo')}
            className="text-left p-6 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] hover:shadow-[var(--uie-shadow-md)] transition-all flex flex-col justify-between gap-5 group"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-[var(--uie-radius-md)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)] flex items-center justify-center">
                  <SlidersHorizontal className="w-5 h-5" />
                </span>
                <Badge tone="info">Control Panel + Studio</Badge>
              </div>
              <h2 className="text-lg font-bold">Platform Previewer &amp; Visual Studio</h2>
              <p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">
                UIControlDrawer configurator, Visual Form/Questionnaire/Table Studio, OptionsListEditor, FE/BE masking
                sandbox, Plugins &amp; EngineDevTools.
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[var(--uie-border-subtle)] text-xs font-semibold text-[var(--uie-text-primary)]">
              <span className="inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" /> Open #/demo
              </span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </EngineButton>

          {/* Card 4: Account Sign-In Page */}
          <EngineButton
            onClick={() => onNavigate('login')}
            className="text-left p-6 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] hover:shadow-[var(--uie-shadow-md)] transition-all flex flex-col justify-between gap-5 group"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-[var(--uie-radius-md)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] flex items-center justify-center">
                  <KeyRound className="w-5 h-5" />
                </span>
                <Badge tone="primary">Authentication</Badge>
              </div>
              <h2 className="text-lg font-bold">Account Sign-In Page</h2>
              <p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">
                Clean split-panel sign-in experience with password toggle, Caps Lock warning, password recovery, role
                access selector, and multi-language switcher.
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[var(--uie-border-subtle)] text-xs font-semibold text-[var(--uie-accent-primary)]">
              <span>Launch #/login</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </EngineButton>

          {/* Card 5: Vanguard ERP 360 Showcase */}
          <EngineButton
            onClick={() => onNavigate('showcase')}
            className="group text-left p-6 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] hover:shadow-md transition-all flex flex-col justify-between gap-4 md:col-span-2"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-[var(--uie-radius-md)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </span>
                <Badge tone="success">New · Full Suite</Badge>
              </div>
              <h2 className="text-lg font-bold">Vanguard ERP 360 — Core Capabilities Showcase</h2>
              <p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">
                Standalone 10-suite enterprise flagship app demonstrating every advanced engine end-to-end: DashboardCanvas,
                DocumentViewerDrawer &amp; phrase ConfirmDialog, BigInt DataTable + CSV ImportWizard, FK locks &amp; BE 422/409
                Forms, Webcam circle/square crop, 360° PHI Detail + ABAC Persona, 500-Node Quadtree Canvas, Lazy Drive
                Tree, Scored Questionnaire Studio, BookingScheduler, Auth Lock &amp; OKLCH/Magic-Byte Engine Lab.
              </p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[var(--uie-border-subtle)] text-xs font-semibold text-[var(--uie-accent-primary)]">
              <span>Launch #/showcase</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
            </div>
          </EngineButton>
        </div>
      </main>
    </div>
  </UIControlProvider>
);

export function App({ initialRoute }: { initialRoute?: TopRoute }) {
  const [route, setRoute] = useState<TopRoute>(() => initialRoute ?? readRouteFromUrl());

  useEffect(() => {
    if (initialRoute) return;
    const onUrl = () => setRoute(readRouteFromUrl());
    window.addEventListener('hashchange', onUrl);
    window.addEventListener('popstate', onUrl);
    return () => {
      window.removeEventListener('hashchange', onUrl);
      window.removeEventListener('popstate', onUrl);
    };
  }, [initialRoute]);

  const navigate = (next: TopRoute) => {
    setRoute(next);
    if (typeof window !== 'undefined') {
      updateUrlQueryParams(
        {
          app: next === 'main' ? null : next,
          page: null,
          mod: next === 'yafei' ? readUrlQueryParam('mod') : null,
          route: next === 'yafei' ? readUrlQueryParam('route') : null,
          pf: next === 'yafei' ? readUrlQueryParam('pf') : null,
          if: next === 'yafei' ? readUrlQueryParam('if') : null,
          detail: next === 'yafei' || next === 'nexus' ? readUrlQueryParam('detail') : null,
          nav: next === 'nexus' || next === 'demo' ? readUrlQueryParam('nav') : null,
        },
        { historyMode: 'push', hash: next === 'main' ? '#/' : `#/${next}` }
      );
    }
  };

  if (route === 'nexus') {
    return <NexusAppPage onBackToMain={() => navigate('main')} />;
  }
  if (route === 'yafei') {
    return <YafeiCommandCenterPage onBackToMain={() => navigate('main')} />;
  }
  if (route === 'login') {
    return (
      <UIControlProvider config={uiControlConfig} scope="root">
        <SignInPage
          onBack={() => navigate('main')}
          backLabel="Apps Hub"
          onAuthenticate={() => navigate('yafei')}
        />
      </UIControlProvider>
    );
  }
  if (route === 'demo') {
    return <PlatformDemoPage onBackToMain={() => navigate('main')} />;
  }
  if (route === 'showcase') {
    return <ShowcaseAppPage onBackToMain={() => navigate('main')} />;
  }
  return <MainPortalLauncher onNavigate={navigate} />;
}

export default App;

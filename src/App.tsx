import React, { useEffect, useRef } from 'react';
import { Outlet, useNavigate, type DataRouter } from 'react-router-dom';
import { Activity, ArrowRight, KeyRound, LayoutDashboard, SlidersHorizontal, Sparkles, ShoppingBag } from 'lucide-react';
import { UIControlProvider } from './ui-engine/react/providers/UIControlProvider';
import { readUrlQueryParam, updateUrlQueryParams } from './ui-engine/core/engines/table-engine/url-params';
import { createEngineRouter, EngineLink, EngineRouteErrorBoundary, EngineRouterProvider, EngineScrollRestoration, type EngineRouteObject } from './ui-engine/react/routing/engine-router';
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
import { CommerceDemoPage } from './demo/commerce/CommerceDemoPage';
import { EngineCapabilitiesApp } from './demo/engine/EngineCapabilitiesApp';

export type TopRoute = 'main' | 'nexus' | 'yafei' | 'demo' | 'login' | 'showcase' | 'commerce' | 'engine';

const ROUTE_PATH: Record<TopRoute, string> = {
  main: '/',
  nexus: '/nexus',
  yafei: '/yafei',
  demo: '/demo',
  login: '/login',
  showcase: '/showcase',
  commerce: '/commerce',
  engine: '/engine',
};

const TOP_ROUTES = new Set<TopRoute>(['main', 'nexus', 'yafei', 'demo', 'login', 'showcase', 'commerce', 'engine']);

function readLegacyRoute(): TopRoute | null {
  if (typeof window === 'undefined') return null;
  const hashSearch = window.location.hash.includes('?')
    ? window.location.hash.slice(window.location.hash.indexOf('?') + 1)
    : '';
  const params = new URLSearchParams(window.location.search || hashSearch);
  const value = (params.get('app') ?? params.get('page'))?.toLowerCase() as TopRoute | undefined;
  return value && TOP_ROUTES.has(value) ? value : null;
}

const RootLayout: React.FC = () => <><EngineScrollRestoration /><Outlet /></>;

function useTopRouteNavigation() {
  const navigate = useNavigate();
  return (route: TopRoute) => {
    updateUrlQueryParams(
      {
        app: null,
        page: null,
        mod: route === 'yafei' ? readUrlQueryParam('mod') : null,
        route: route === 'yafei' ? readUrlQueryParam('route') : null,
        pf: route === 'yafei' ? readUrlQueryParam('pf') : null,
        if: route === 'yafei' ? readUrlQueryParam('if') : null,
        detail: route === 'yafei' || route === 'nexus' ? readUrlQueryParam('detail') : null,
        nav: route === 'nexus' || route === 'demo' ? readUrlQueryParam('nav') : null,
      },
      { historyMode: 'replace' }
    );
    navigate(ROUTE_PATH[route]);
  };
}

const MainPortalLauncherRoute: React.FC = () => {
  const navigate = useTopRouteNavigation();
  const routerNavigate = useNavigate();
  useEffect(() => {
    const legacyRoute = readLegacyRoute();
    if (!legacyRoute) return;
    const params = new URLSearchParams(window.location.search);
    if (params.has('app') || params.has('page')) {
      const hadAppRoute = params.has('app');
      params.delete('app');
      if (!hadAppRoute) params.delete('page');
      const query = params.toString();
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`
      );
    }
    routerNavigate(ROUTE_PATH[legacyRoute], { replace: true });
  }, [routerNavigate]);
  return <MainPortalLauncher onNavigate={navigate} />;
};

const NexusRoute: React.FC = () => {
  const navigate = useTopRouteNavigation();
  return <NexusAppPage onBackToMain={() => navigate('main')} />;
};

const YafeiRoute: React.FC = () => {
  const navigate = useTopRouteNavigation();
  return <YafeiCommandCenterPage onBackToMain={() => navigate('main')} />;
};

const PlatformDemoRoute: React.FC = () => {
  const navigate = useTopRouteNavigation();
  return <PlatformDemoPage onBackToMain={() => navigate('main')} />;
};

const ShowcaseRoute: React.FC = () => {
  const navigate = useTopRouteNavigation();
  return <ShowcaseAppPage onBackToMain={() => navigate('main')} />;
};

const CommerceRoute: React.FC = () => {
  const navigate = useTopRouteNavigation();
  return <CommerceDemoPage onBackToMain={() => navigate('main')} />;
};

const EngineRoute: React.FC = () => {
  const navigate = useTopRouteNavigation();
  return <EngineCapabilitiesApp onBackToMain={() => navigate('main')} />;
};

const LoginRoute: React.FC = () => {
  const navigate = useNavigate();
  return (
    <UIControlProvider config={uiControlConfig} scope="root">
      <SignInPage onBack={() => navigate('/')} backLabel="Apps Hub" onAuthenticate={() => navigate('/yafei')} />
    </UIControlProvider>
  );
};

const NotFoundRoute: React.FC = () => (
  <main data-uie-root className="min-h-[60vh] grid place-items-center p-6">
    <section className="max-w-md space-y-3 text-center">
      <h1 className="text-xl font-semibold">This workspace route does not exist.</h1>
      <EngineLink to="/" className="inline-flex min-h-11 items-center rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] px-4 text-sm font-semibold text-[var(--uie-on-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)]">Return to the app hub</EngineLink>
    </section>
  </main>
);

export const appRouteTree: EngineRouteObject[] = [
  {
    id: 'application',
    path: '/',
    Component: RootLayout,
    ErrorBoundary: EngineRouteErrorBoundary,
    handle: { breadcrumb: 'Workspace' },
    children: [
      { id: 'home', index: true, Component: MainPortalLauncherRoute, handle: { title: 'Application hub', navItemId: 'home', breadcrumb: 'Home' } },
      { id: 'nexus', path: 'nexus/*', Component: NexusRoute, handle: { title: 'Apex Cloud', navItemId: 'nexus', breadcrumb: 'Apex Cloud' } },
      { id: 'yafei', path: 'yafei/*', Component: YafeiRoute, handle: { title: 'Yafei Hospital & ERP', navItemId: 'yafei', breadcrumb: 'Yafei ERP' } },
      { id: 'demo', path: 'demo/*', Component: PlatformDemoRoute, handle: { title: 'Platform Studio', navItemId: 'demo', breadcrumb: 'Platform Studio' } },
      { id: 'login', path: 'login', Component: LoginRoute, handle: { title: 'Sign in', breadcrumb: 'Sign in' } },
      { id: 'showcase-index', path: 'showcase', Component: ShowcaseRoute, handle: { title: 'Vanguard ERP 360', navItemId: 'showcase', breadcrumb: 'Vanguard ERP 360' } },
      { id: 'showcase-suite', path: 'showcase/:suiteId', Component: ShowcaseRoute, handle: { title: 'Vanguard ERP 360', navItemId: 'showcase', breadcrumb: 'Vanguard suite' } },
      { id: 'commerce', path: 'commerce', Component: CommerceRoute, handle: { title: 'Form & Field Commerce', breadcrumb: 'Commerce' } },
      { id: 'engine', path: 'engine', Component: EngineRoute, handle: { title: 'UI Engine Playground', navItemId: 'engine', breadcrumb: 'Engine Playground' } },
      { id: 'not-found', path: '*', Component: NotFoundRoute, handle: { title: 'Not found', breadcrumb: 'Not found' } },
    ],
  },
];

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
          <EngineButton onClick={() => onNavigate('commerce')} className="group text-left p-6 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] hover:shadow-[var(--uie-shadow-md)] transition-colors flex flex-col justify-between gap-5 md:col-span-2">
            <div className="space-y-3"><div className="flex items-center justify-between"><span className="w-10 h-10 rounded-[var(--uie-radius-md)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] flex items-center justify-center"><ShoppingBag className="w-5 h-5" /></span><Badge tone="primary">Commerce experience</Badge></div><h2 className="text-lg font-bold">Form &amp; Field — Commerce Showcase</h2><p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">A responsive retail journey with live product search, collection filters, wishlist, quantity controls, cart drawer, empty states, accessible actions, and token-driven components.</p></div><div className="flex justify-between pt-3 border-t border-[var(--uie-border-subtle)] text-xs font-semibold text-[var(--uie-accent-primary)]"><span>Launch #/commerce</span><ArrowRight className="w-4 h-4"/></div>
          </EngineButton>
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

          <EngineButton
            onClick={() => onNavigate('engine')}
            className="group text-left p-6 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] hover:shadow-[var(--uie-shadow-md)] transition-all flex flex-col justify-between gap-4 md:col-span-2"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="w-10 h-10 rounded-[var(--uie-radius-md)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] flex items-center justify-center"><SlidersHorizontal className="w-5 h-5" /></span>
                <Badge tone="primary">UI Engine · Live Playground</Badge>
              </div>
              <h2 className="text-lg font-bold">UI Engine Capabilities &amp; Control Panel</h2>
              <p className="text-xs text-[var(--uie-text-secondary)] leading-relaxed">A focused standalone app for the default navigation shell, schema driven table, responsive layout, skeleton states and resizable, repositionable drawers. Tune developer options live in the control panel.</p>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-[var(--uie-border-subtle)] text-xs font-semibold text-[var(--uie-accent-primary)]"><span>Launch #/engine</span><ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" /></div>
          </EngineButton>
        </div>
      </main>
    </div>
  </UIControlProvider>
);

export function App({ initialRoute }: { initialRoute?: TopRoute }) {
  const routerRef = useRef<DataRouter | null>(null);
  if (!routerRef.current) {
    routerRef.current = initialRoute
      ? createEngineRouter(appRouteTree, { strategy: 'memory', initialEntries: [ROUTE_PATH[initialRoute]] })
      : createEngineRouter(appRouteTree, { strategy: 'hash' });
  }
  return <EngineRouterProvider router={routerRef.current} />;
}

export default App;

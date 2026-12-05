import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowLeft,
  Building2,
  CalendarRange,
  ClipboardCheck,
  Cpu,
  Database,
  FileSpreadsheet,
  FolderTree,
  GitFork,
  Layers,
  LayoutDashboard,
  Lock,
  MapPinned,
  Palette,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { AppShell, type ContextSegment, type NavItem } from '../../ui-engine/react/shell/AppShell';
import { CommandPalette, type PaletteCommand } from '../../ui-engine/react/shell/CommandPalette';
import { useKeybinding } from '../../ui-engine/react/keymap/KeymapProvider';
import { useUIControl } from '../../ui-engine/react/providers/UIControlProvider';
import { UIControlDrawer } from '../../ui-engine/studio/UIControlDrawer';
import { Badge } from '../../ui-engine/react/primitives/BadgeAvatar';
import { Button, EngineButton } from '../../ui-engine/react/primitives/Button';
import { useToast } from '../../ui-engine/react/overlays/ToastCenter';
import {
  SHOWCASE_SKINS,
  type ShowcaseSkinId,
} from './showcase.config';
import type { ShowcaseRouteId } from './showcase.data';
import { ShowcasePageHeader } from './components/ShowcasePageHeader';
import { ShowcaseOverviewView } from './views/ShowcaseOverviewView';
import { ShowcaseLedgerView } from './views/ShowcaseLedgerView';
import { ShowcaseFormsView } from './views/ShowcaseFormsView';
import { ShowcaseRecord360View } from './views/ShowcaseRecord360View';
import { ShowcaseCanvasView } from './views/ShowcaseCanvasView';
import { ShowcaseDriveView } from './views/ShowcaseDriveView';
import { ShowcaseQuestionnaireView } from './views/ShowcaseQuestionnaireView';
import { ShowcasePluginsStudioView } from './views/ShowcasePluginsStudioView';
import { ShowcaseSecurityView } from './views/ShowcaseSecurityView';
import { ShowcaseEngineLabView } from './views/ShowcaseEngineLabView';
import { ShowcaseUniversalComponentsView } from './views/ShowcaseUniversalComponentsView';
import { ShowcaseMapsView } from './views/ShowcaseMapsView';

const NAV_ITEMS: NavItem[] = [
  {
    id: 'grp-core',
    label: 'Core Operations',
    defaultExpanded: true,
    icon: <LayoutDashboard className="w-4 h-4" />,
    children: [
      {
        id: 'executive-overview',
        label: 'Executive Overview',
        badge: 'Telemetry',
        dotColor: '#10b981',
        icon: <Activity className="w-4 h-4" />,
      },
      {
        id: 'erp-ledger',
        label: 'ERP Finance Ledger',
        badge: 'BigInt GL',
        dotColor: '#06b6d4',
        icon: <FileSpreadsheet className="w-4 h-4" />,
      },
      {
        id: 'universal-components',
        label: 'Universal components',
        badge: 'Reusable',
        icon: <Layers className="w-4 h-4" />,
      },
    ],
  },
  {
    id: 'grp-records',
    label: 'Forms, Biometrics & 360°',
    defaultExpanded: true,
    icon: <Database className="w-4 h-4" />,
    children: [
      {
        id: 'forms-media',
        label: 'Forms, Ink, Webcam & 409',
        badge: 'Custom Inputs',
        dotColor: '#8b5cf6',
        icon: <ShieldCheck className="w-4 h-4" />,
      },
      {
        id: 'record-360',
        label: '360° Record & Entity Views',
        badge: 'ABAC + SLA',
        dotColor: '#f59e0b',
        icon: <Layers className="w-4 h-4" />,
      },
    ],
  },
  {
    id: 'grp-engines',
    label: 'Spatial & Plug-in Engines',
    defaultExpanded: true,
    icon: <Sparkles className="w-4 h-4" />,
    children: [
      {
        id: 'canvas-suite',
        label: 'Workflow & Org Canvas',
        badge: '500 Nodes',
        dotColor: '#38bdf8',
        icon: <GitFork className="w-4 h-4" />,
      },
      {
        id: 'maps-suite',
        label: 'Maps & Location Search',
        badge: '4 Purposes',
        icon: <MapPinned className="w-4 h-4" />,
      },
      {
        id: 'drive-repository',
        label: 'Document Vault Tree',
        badge: 'Lazy DnD',
        dotColor: '#34d399',
        icon: <FolderTree className="w-4 h-4" />,
      },
      {
        id: 'questionnaire-suite',
        label: 'Questionnaire & Audit Suite',
        badge: 'CAPA',
        dotColor: '#fb7185',
        icon: <ClipboardCheck className="w-4 h-4" />,
      },
      {
        id: 'plugins-studio',
        label: 'Kanban, Calendar & Studio',
        badge: '4 Suites',
        dotColor: '#a78bfa',
        icon: <SlidersHorizontal className="w-4 h-4" />,
      },
    ],
  },
  {
    id: 'grp-arch',
    label: 'Security & Engine Core',
    defaultExpanded: true,
    icon: <Cpu className="w-4 h-4" />,
    children: [
      {
        id: 'security-auth',
        label: 'Auth, Lock & Keymap Trie',
        badge: 'Zero-Trust',
        dotColor: '#f43f5e',
        icon: <ShieldAlert className="w-4 h-4" />,
      },
      {
        id: 'engine-lab',
        label: 'OKLCH, Codecs & Magic-Byte Lab',
        badge: 'APCA Lc',
        dotColor: '#22d3ee',
        icon: <Cpu className="w-4 h-4" />,
      },
    ],
  },
];

const VALID_ROUTES: ShowcaseRouteId[] = [
  'executive-overview',
  'erp-ledger',
  'forms-media',
  'record-360',
  'canvas-suite',
  'drive-repository',
  'questionnaire-suite',
  'plugins-studio',
  'security-auth',
  'engine-lab',
  'universal-components',
  'maps-suite',
];

export const ShowcaseWorkspace: React.FC<{ onBackToMain?: () => void }> = ({ onBackToMain }) => {
  const { resolved, updateRuntimeConfig, resetRuntimeConfig } = useUIControl();
  const { pushToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const routeSegment = location.pathname.split('/').filter(Boolean)[1];
  const activeRoute = VALID_ROUTES.includes(routeSegment as ShowcaseRouteId)
    ? routeSegment as ShowcaseRouteId
    : 'executive-overview';
  const setActiveRoute = useCallback((routeId: ShowcaseRouteId) => {
    navigate(`/showcase/${routeId}`, { preventScrollReset: true });
  }, [navigate]);

  useEffect(() => {
    if (routeSegment !== activeRoute) {
      navigate(`/showcase/${activeRoute}`, { replace: true });
    }
  }, [activeRoute, navigate, routeSegment]);
  const [skinId, setSkinId] = useState<ShowcaseSkinId>('sovereign-teal');
  const [orgUnit, setOrgUnit] = useState('global-hq');
  const [fiscalPeriod, setFiscalPeriod] = useState('fy26-q4');
  const [controlsOpen, setControlsOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  const activeSkin = SHOWCASE_SKINS[skinId];

  const applySkin = useCallback((nextId: ShowcaseSkinId) => {
    const s = SHOWCASE_SKINS[nextId];
    setSkinId(nextId);
    updateRuntimeConfig({
      tokens: { radiusScale: s.radiusScale, backdropBlurPx: s.backdropBlurPx },
      theme: { seeds: { brand: s.brand, accent: s.accent } },
      components: { cardSurface: s.cardSurface },
      forms: { inputVariant: s.inputVariant, focusStyle: s.focusStyle },
    });
    pushToast({
      tone: 'info',
      title: `Skin switched → ${s.label}`,
      description: `Inputs: ${s.inputVariant} • Cards: ${s.cardSurface} • Sidebar gradient synced`,
    });
  }, [pushToast, updateRuntimeConfig]);

  useKeybinding('sc-go-overview', 'g o', () => setActiveRoute('executive-overview'), {
    description: 'Jump to Executive Overview',
  });
  useKeybinding('sc-go-ledger', 'g l', () => setActiveRoute('erp-ledger'), {
    description: 'Jump to ERP Finance Ledger',
  });
  useKeybinding('sc-go-forms', 'g f', () => setActiveRoute('forms-media'), {
    description: 'Jump to Forms & Media Suite',
  });
  useKeybinding('sc-go-canvas', 'g c', () => setActiveRoute('canvas-suite'), {
    description: 'Jump to Spatial Canvas Engine',
  });
  useKeybinding('sc-go-lab', 'g e', () => setActiveRoute('engine-lab'), {
    description: 'Jump to OKLCH & Codec Engine Lab',
  });

  const contextSegments: ContextSegment[] = useMemo(
    () => [
      {
        id: 'entity',
        label: 'Entity',
        selectedId: orgUnit,
        icon: <Building2 className="w-3.5 h-3.5" />,
        valueLabel:
          orgUnit === 'global-hq'
            ? 'Vanguard Global HQ'
            : orgUnit === 'clinical-south'
              ? 'Clinical South Wing'
              : 'Treasury Europe',
        options: [
          { id: 'global-hq', label: 'Vanguard Global HQ', description: 'Consolidated ERP parent' },
          { id: 'clinical-south', label: 'Clinical South Wing', description: 'NABH accredited branch' },
          { id: 'treasury-eu', label: 'Treasury Europe', description: 'SEPA / Multi-currency ledger' },
        ],
        onSelect: (id) => {
          setOrgUnit(id);
          pushToast({ tone: 'info', title: 'Entity context switched', description: `Active entity: ${id}` });
        },
      },
      {
        id: 'period',
        label: 'Period',
        selectedId: fiscalPeriod,
        icon: <CalendarRange className="w-3.5 h-3.5" />,
        valueLabel: fiscalPeriod === 'fy26-q4' ? 'FY 2026 · Q4' : 'FY 2026 · Q3',
        options: [
          { id: 'fy26-q4', label: 'FY 2026 · Q4', description: 'Open posting period' },
          { id: 'fy26-q3', label: 'FY 2026 · Q3', description: 'Closed audited period' },
        ],
        onSelect: (id) => {
          setFiscalPeriod(id);
          pushToast({ tone: 'info', title: 'Fiscal period switched', description: `Active period: ${id}` });
        },
      },
    ],
    [orgUnit, fiscalPeriod, pushToast]
  );

  const commands: PaletteCommand[] = useMemo(
    () => [
      { id: 'go-overview', label: 'Go to Executive Overview (DashboardCanvas, Alerts, Toasts, Overlays)', group: 'Showcase Views', shortcut: 'g o', onExecute: () => setActiveRoute('executive-overview') },
      { id: 'go-ledger', label: 'Go to ERP Finance Ledger (DataTableBlock, Codecs, CSV Import)', group: 'Showcase Views', shortcut: 'g l', onExecute: () => setActiveRoute('erp-ledger') },
      { id: 'go-forms', label: 'Go to Forms, Custom Inputs, Webcam Avatar, 422 & 409 Conflict', group: 'Showcase Views', shortcut: 'g f', onExecute: () => setActiveRoute('forms-media') },
      { id: 'go-360', label: 'Go to 360° Record Detail, ABAC Persona & ApprovalFlow', group: 'Showcase Views', onExecute: () => setActiveRoute('record-360') },
      { id: 'go-canvas', label: 'Go to Workflow, Org Tree & 500-Node Canvas Benchmark', group: 'Showcase Views', shortcut: 'g c', onExecute: () => setActiveRoute('canvas-suite') },
      { id: 'go-drive', label: 'Go to Document Vault TreeList & DocViewerDrawer', group: 'Showcase Views', onExecute: () => setActiveRoute('drive-repository') },
      { id: 'go-quest', label: 'Go to Questionnaire Builder, Runner & Analytics', group: 'Showcase Views', onExecute: () => setActiveRoute('questionnaire-suite') },
      { id: 'go-studio', label: 'Go to Kanban, 3 Schedulers & Embedded Schema Studio', group: 'Showcase Views', onExecute: () => setActiveRoute('plugins-studio') },
      { id: 'go-sec', label: 'Go to Enterprise SignInPage, Session Lock & Keymap Trie', group: 'Architecture', onExecute: () => setActiveRoute('security-auth') },
      { id: 'go-lab', label: 'Go to OKLCH Scale, APCA Solver, Wire Codecs & Magic Bytes', group: 'Architecture', shortcut: 'g e', onExecute: () => setActiveRoute('engine-lab') },
      { id: 'skin-teal', label: 'Apply Sovereign Teal Theme & Filled Inputs', group: 'Appearance', onExecute: () => applySkin('sovereign-teal') },
      { id: 'skin-indigo', label: 'Apply Cyber Indigo Theme & Outlined Inputs', group: 'Appearance', onExecute: () => applySkin('cyber-indigo') },
      { id: 'skin-aurora', label: 'Apply Aurora Glass Theme & Translucent Inputs', group: 'Appearance', onExecute: () => applySkin('aurora-glass') },
      { id: 'open-ctrl', label: 'Open Live UI Control Drawer', group: 'System', onExecute: () => setControlsOpen(true) },
      ...(onBackToMain
        ? [{ id: 'back-hub', label: 'Return to Apps Hub', group: 'System', onExecute: onBackToMain }]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [applySkin, onBackToMain, setActiveRoute]
  );

  const renderActiveView = () => {
    switch (activeRoute) {
      case 'executive-overview':
        return <ShowcaseOverviewView />;
      case 'erp-ledger':
        return <ShowcaseLedgerView />;
      case 'forms-media':
        return <ShowcaseFormsView />;
      case 'record-360':
        return <ShowcaseRecord360View />;
      case 'canvas-suite':
        return <ShowcaseCanvasView />;
      case 'drive-repository':
        return <ShowcaseDriveView />;
      case 'questionnaire-suite':
        return <ShowcaseQuestionnaireView />;
      case 'plugins-studio':
        return <ShowcasePluginsStudioView />;
      case 'security-auth':
        return <ShowcaseSecurityView />;
      case 'engine-lab':
        return <ShowcaseEngineLabView />;
      case 'universal-components':
        return <ShowcaseUniversalComponentsView />;
      case 'maps-suite':
        return <ShowcaseMapsView />;
    }
  };

  const brandLogo = (
    <div
      className="w-8 h-8 rounded-[var(--uie-radius-md)] flex items-center justify-center text-white font-black text-xs tracking-tighter shadow-sm ring-1 ring-white/25 shrink-0"
      style={{
        background: `linear-gradient(135deg, ${activeSkin.brand} 0%, ${activeSkin.accent} 100%)`,
      }}
    >
      V360
    </div>
  );

  return (
    <>
      <AppShell
        brandTitle="Vanguard ERP 360"
        brandSubtitle="Enterprise Reference · 10 Suites"
        brandLogo={brandLogo}
        navItems={NAV_ITEMS}
        activeNavId={activeRoute}
        onSelectNav={(id) => {
          if (VALID_ROUTES.includes(id as ShowcaseRouteId)) {
            setActiveRoute(id as ShowcaseRouteId);
          }
        }}
        workspaceSwitcher={{
          label: 'Vanguard Core Platform',
          sublabel: `${activeSkin.label.toUpperCase()} • ${resolved.forms.inputVariant.toUpperCase()} INPUTS`,
        }}
        sidebarAppearance={activeSkin.sidebarAppearance}
        hierarchicalTopNav
        sidebarSearchable
        resizableSidebar
        contextSegments={contextSegments}
        statusPill={{ label: '10/10 Suites Active', tone: 'success' }}
        notificationCount={4}
        onOpenNotifications={() =>
          pushToast({
            tone: 'info',
            title: 'Notification Feed',
            description: 'Use Executive Overview to inspect the interactive Alert & Toast deck.',
          })
        }
        onOpenSearch={() => setCmdOpen(true)}
        onOpenControlDrawer={() => setControlsOpen(true)}
        userProfile={{ name: 'Ananya Deshmukh', role: 'VP Enterprise Architecture' }}
        userMenuContent={
          <div className="space-y-3 text-xs">
            <div className="pb-2 border-b border-[var(--uie-border-subtle)] flex items-center justify-between">
              <div>
                <div className="font-bold text-[var(--uie-text-primary)]">Ananya Deshmukh</div>
                <div className="text-[11px] text-[var(--uie-text-muted)]">Principal Sovereign Admin</div>
              </div>
              <Badge tone="success">MFA Active</Badge>
            </div>
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
                App Visual Skin Preset
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(Object.keys(SHOWCASE_SKINS) as ShowcaseSkinId[]).map((id) => (
                  <EngineButton
                    key={id}
                    onClick={() => applySkin(id)}
                    className={`px-2 py-1 rounded text-[11px] font-semibold text-left border ${
                      skinId === id
                        ? 'bg-[var(--uie-accent-soft)] border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)]'
                        : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                    }`}
                  >
                    {SHOWCASE_SKINS[id].label}
                  </EngineButton>
                ))}
              </div>
            </div>
            <div className="pt-2 border-t border-[var(--uie-border-subtle)] flex flex-col gap-1.5">
              <Button
                size="xs"
                variant="outline"
                leftIcon={<Lock className="w-3.5 h-3.5" />}
                onClick={() => setActiveRoute('security-auth')}
              >
                Open Auth &amp; Lock Controls
              </Button>
              <Button
                size="xs"
                variant="ghost"
                intent="danger"
                leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => {
                  resetRuntimeConfig();
                  setSkinId('sovereign-teal');
                  pushToast({ tone: 'info', title: 'Engine customizations reset to defaults' });
                }}
              >
                Reset Customizations
              </Button>
            </div>
          </div>
        }
        quotaWidget={{
          label: 'Core Capabilities Active',
          percent: 100,
          usedText: '10 / 10 Suites',
          capText: 'Zero Drift',
        }}
        telemetryStatus={{ label: 'Core Engine v2', version: '2.4.0', active: true }}
        sidebarFooterExtras={
          <div className="px-2.5 py-2 rounded-[var(--uie-radius-sm)] bg-white/10 border border-white/15 text-[10.5px] space-y-1">
            <div className="flex items-center justify-between font-semibold">
              <span>Live Input Spec</span>
              <span className="font-mono uppercase text-cyan-200">{resolved.forms.inputVariant}</span>
            </div>
            <div className="flex items-center justify-between opacity-80">
              <span>Surface / Density</span>
              <span className="font-mono">
                {resolved.components.cardSurface} · {resolved.tokens.density}
              </span>
            </div>
          </div>
        }
        headerExtras={
          <div className="flex items-center gap-1 shrink-0 min-w-0">
            <div className="hidden 2xl:inline-flex items-center gap-0.5 shrink-0 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-0.5">
              <Palette className="w-3 h-3 text-[var(--uie-text-muted)] mx-1" />
              {(Object.keys(SHOWCASE_SKINS) as ShowcaseSkinId[]).map((id) => (
                <EngineButton
                  key={id}
                  onClick={() => applySkin(id)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition-colors ${
                    skinId === id
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                      : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-surface)]'
                  }`}
                >
                  {SHOWCASE_SKINS[id].label.split(' ')[1] ?? SHOWCASE_SKINS[id].label}
                </EngineButton>
              ))}
            </div>
            {onBackToMain && (
              <EngineButton
                onClick={onBackToMain}
                aria-label="Return to Apps Hub"
                title="Return to Apps Hub"
                className="px-2.5 py-1.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-xs font-medium text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-subtle)] inline-flex items-center gap-1 shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Hub</span>
              </EngineButton>
            )}
          </div>
        }
      >
        <ShowcasePageHeader
          routeId={activeRoute}
          skinId={skinId}
          onOpenControls={() => setControlsOpen(true)}
        />
        {renderActiveView()}
      </AppShell>

      <CommandPalette commands={commands} open={cmdOpen} onOpenChange={setCmdOpen} />
      <UIControlDrawer
        open={controlsOpen}
        activePageId={activeRoute}
        onClose={() => setControlsOpen(false)}
      />
    </>
  );
};

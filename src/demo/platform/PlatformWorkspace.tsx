import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { readUrlQueryParam, updateUrlQueryParams } from '../../ui-engine/core/engines/table-engine/url-params';
import { useKeybinding } from '../../ui-engine/react/keymap/KeymapProvider';
import { useToast } from '../../ui-engine/react/overlays/ToastCenter';
import { AppShell } from '../../ui-engine/react/shell/AppShell';
import { CommandPalette } from '../../ui-engine/react/shell/CommandPalette';
import { PageRenderer } from '../../ui-engine/react/page/PageRenderer';
import { Button } from '../../ui-engine/react/primitives/Button';
import { UIControlDrawer } from '../../ui-engine/studio/UIControlDrawer';
import { StudioPage } from '../../ui-engine/studio/StudioPage';
import { EngineDevTools } from '../../ui-engine/devtools/EngineDevTools';
import { ApprovalFlow } from '../../ui-engine/plugins/workflows/WorkflowBlocks';
import {
  clinicalIntakePage,
  invoiceBuilderPage,
  onboardingWizardPage,
} from './platform.pages';
import { PLATFORM_NAV_ITEMS } from './platform.nav';
import { DashboardPlayground } from './views/DashboardPlayground';
import { CalendarPlayground } from './views/CalendarPlayground';
import { FlowPlayground } from './views/FlowPlayground';
import { LoadingPlayground } from './views/LoadingPlayground';

const DocumentViewerDrawer = React.lazy(
  () => import('../../ui-engine/plugins/doc-viewer/DocumentViewerDrawer')
);

export const PlatformWorkspace: React.FC<{ onBackToMain?: () => void }> = ({ onBackToMain }) => {
  const [activeNav, setActiveNav] = useState(() => readUrlQueryParam('nav') || 'invoice-builder');
  const [controlOpen, setControlOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const { pushToast } = useToast();

  useEffect(() => {
    updateUrlQueryParams(
      { nav: activeNav === 'invoice-builder' ? null : activeNav },
      { historyMode: 'replace' }
    );
  }, [activeNav]);

  useEffect(() => {
    const onPop = () => setActiveNav(readUrlQueryParam('nav') || 'invoice-builder');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useKeybinding(
    'app:global-save',
    '$mod+s',
    () => {
      pushToast({ tone: 'info', title: 'Workspace state synced (Ctrl+S intercepted cleanly)' });
    },
    { scope: 'global', allowInInputs: true, description: 'Save / Sync active workspace' }
  );

  const commands = useMemo(
    () => [
      ...PLATFORM_NAV_ITEMS.map((n) => ({
        id: `nav:${n.id}`,
        label: `Go to ${n.label}`,
        group: 'Navigation',
        onExecute: () => setActiveNav(n.id),
      })),
      {
        id: 'open-ui-control',
        label: 'Open Global UI Control Panel',
        group: 'Theme & Design',
        onExecute: () => setControlOpen(true),
      },
      {
        id: 'open-doc-viewer',
        label: 'Open Sample Document Viewer',
        group: 'Documents',
        onExecute: () => setViewerOpen(true),
      },
      ...(onBackToMain
        ? [{ id: 'back-main', label: 'Return to Main App Hub', group: 'Workspace', onExecute: onBackToMain }]
        : []),
    ],
    [onBackToMain]
  );

  const renderMainContent = () => {
    if (activeNav === 'onboarding-wizard') {
      return (
        <PageRenderer
          schema={onboardingWizardPage}
          onAction={(act) => pushToast({ tone: 'success', title: `Action executed: ${act}` })}
        />
      );
    }

    if (activeNav === 'invoice-builder') {
      return (
        <PageRenderer
          schema={invoiceBuilderPage}
          onAction={(act) => {
            if (act === 'inspect') {
              setViewerOpen(true);
            } else {
              pushToast({ tone: 'success', title: `Action executed: ${act}` });
            }
          }}
        />
      );
    }

    if (activeNav === 'clinical-intake') {
      return (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button size="sm" variant="soft" onClick={() => setViewerOpen(true)}>
              Open Side-by-Side Document Verify Drawer
            </Button>
          </div>
          <PageRenderer
            schema={clinicalIntakePage}
            onAction={(act) => pushToast({ tone: 'success', title: `Submitted: ${act}` })}
          />
        </div>
      );
    }

    if (activeNav === 'dashboard-plugin') return <DashboardPlayground />;
    if (activeNav === 'calendar-plugin') return <CalendarPlayground />;
    if (activeNav === 'flow-plugin') return <FlowPlayground />;
    if (activeNav === 'loading-plugin') return <LoadingPlayground />;

    return <StudioPage />;
  };

  return (
    <>
      <AppShell
        brandTitle="Enterprise Schema UI Platform"
        navItems={PLATFORM_NAV_ITEMS}
        activeNavId={activeNav}
        onSelectNav={setActiveNav}
        maxWidthOverride={activeNav === 'studio' ? 'full' : undefined}
        onOpenControlDrawer={() => setControlOpen(true)}
        onOpenSearch={() => setPaletteOpen(true)}
        headerExtras={
          onBackToMain ? (
            <Button
              size="xs"
              variant="outline"
              intent="neutral"
              leftIcon={<ArrowLeft className="w-3 h-3" />}
              onClick={onBackToMain}
            >
              Apps
            </Button>
          ) : undefined
        }
      >
        {renderMainContent()}
      </AppShell>

      <CommandPalette commands={commands} open={paletteOpen} onOpenChange={setPaletteOpen} />
      <UIControlDrawer open={controlOpen} activePageId={activeNav} onClose={() => setControlOpen(false)} />
      <EngineDevTools />

      <Suspense fallback={null}>
        <DocumentViewerDrawer
          open={viewerOpen}
          onClose={() => setViewerOpen(false)}
          documents={[
            {
              id: 'doc-1',
              name: 'INV-2026-042-Compliance.json',
              mime: 'application/json',
              sizeBytes: 4280,
              sha256: 'e3b0c44298fc1c149afbf4c8996fb924',
              textContent: JSON.stringify(
                { invoice: 'INV-2026-042', gstVerified: true, amount: 2400, status: 'Pending Approval' },
                null,
                2
              ),
            },
          ]}
          verifySidePanel={
            <ApprovalFlow
              steps={[
                { id: 'kyc-1', role: 'Compliance Officer', approver: 'Adarsh R.', status: 'pending', slaText: 'Verify document' },
              ]}
            />
          }
        />
      </Suspense>
    </>
  );
};

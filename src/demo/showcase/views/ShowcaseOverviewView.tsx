import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  FileSearch,
  LayoutGrid,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { ChartBlock } from '../../../ui-engine/plugins/charts/ChartBlock';
import { DashboardCanvas, type DashboardWidgetItem } from '../../../ui-engine/plugins/dashboard/DashboardCanvas';
import { DocumentViewerDrawer } from '../../../ui-engine/plugins/doc-viewer/DocumentViewerDrawer';
import type { CvdMode } from '../../../ui-engine/core/engines/color-engine/cvd-palettes';
import { globalToastStore, type ToastPosition } from '../../../ui-engine/core/engines/notification-engine/toast-store';
import { useUIControl } from '../../../ui-engine/react/providers/UIControlProvider';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button, EngineButton } from '../../../ui-engine/react/primitives/Button';
import { Alert } from '../../../ui-engine/react/primitives/FeedbackStates';
import { ScrollArea } from '../../../ui-engine/react/primitives/ScrollArea';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { ConfirmDialog } from '../../../ui-engine/react/overlays/ConfirmDialog';
import { useToast } from '../../../ui-engine/react/overlays/ToastCenter';
import { AutoSkeletonBoundary } from '../../../ui-engine/react/loading/AutoSkeletonBoundary';
import { FullScreenLoader } from '../../../ui-engine/react/loading/FullScreenLoader';
import { TopProgressBar } from '../../../ui-engine/react/loading/TopProgressBar';
import {
  SHOWCASE_AREA_CATEGORIES,
  SHOWCASE_AREA_SERIES,
  SHOWCASE_BAR_DATA,
  SHOWCASE_DONUT_SEGMENTS,
  SHOWCASE_KPI_CARDS,
  SHOWCASE_PREVIEW_DOCS,
} from '../showcase.data';

export const ShowcaseOverviewView: React.FC = () => {
  const { resolved, updateRuntimeConfig } = useUIControl();
  const { pushToast, promiseToast, dismissAll } = useToast();
  const [viewMode, setViewMode] = useState<'cockpit' | 'grid-builder'>('cockpit');
  const [toastPos, setToastPos] = useState<ToastPosition>('bottom-right');
  const [skelLoading, setSkelLoading] = useState(false);
  const [docDrawerOpen, setDocDrawerOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [loaderOpen, setLoaderOpen] = useState(false);
  const [loaderPct, setLoaderPct] = useState(18);
  const [logs, setLogs] = useState<string[]>([
    '[09:00:12] BigInt GL batch #204 reconciled cleanly (0.00 drift)',
    '[09:04:45] FK Customer binding locked tax profile for APOLLO-01',
    '[09:11:02] NABH Crash Cart audit scheduled for ICU Wing',
    '[09:18:30] Canvas Quadtree culled 1,420 off-screen nodes at 60 FPS',
  ]);

  useEffect(() => {
    if (!loaderOpen) return;
    const t = setInterval(() => {
      setLoaderPct((p) => {
        if (p >= 100) {
          clearInterval(t);
          setTimeout(() => {
            setLoaderOpen(false);
            pushToast({ tone: 'success', title: 'Fiscal Integrity Sweep Completed' });
          }, 250);
          return 100;
        }
        return Math.min(100, p + 28);
      });
    }, 280);
    return () => clearInterval(t);
  }, [loaderOpen, pushToast]);

  const changeToastPosition = (pos: ToastPosition) => {
    setToastPos(pos);
    globalToastStore.setConfig({ position: pos });
    pushToast({ tone: 'info', title: `Toast dock moved to ${pos}` });
  };

  const triggerSkeletonReload = () => {
    setSkelLoading(true);
    setTimeout(() => setSkelLoading(false), 950);
  };

  const initialWidgets: DashboardWidgetItem[] = [
    {
      id: 'w-rev',
      title: 'Revenue vs OpEx Trajectory',
      colSpan: 8,
      minW: 4,
      render: () => (
        <ChartBlock
          variant="area"
          categories={SHOWCASE_AREA_CATEGORIES}
          series={SHOWCASE_AREA_SERIES}
          highlightIndex={5}
        />
      ),
    },
    {
      id: 'w-mix',
      title: 'Entity Revenue Mix',
      colSpan: 4,
      minW: 3,
      render: () => (
        <ChartBlock
          variant="donut"
          segments={SHOWCASE_DONUT_SEGMENTS}
          donutCenter={{ label: 'Total FY26', value: '$4.82M', delta: '+14.8%' }}
        />
      ),
    },
    {
      id: 'w-bar',
      title: 'Quarterly Settlement Growth ($k)',
      colSpan: 12,
      minW: 4,
      render: () => <ChartBlock variant="bar" data={SHOWCASE_BAR_DATA} />,
    },
  ];

  const catalogWidgets: DashboardWidgetItem[] = [
    {
      id: 'w-sla',
      title: 'APCA & SLA Health Pulse',
      colSpan: 6,
      minW: 4,
      render: () => (
        <div className="text-xs text-[var(--uie-text-secondary)] space-y-1">
          <div className="font-bold text-[var(--uie-text-primary)]">99.94% Ledger Uptime</div>
          <p>Added dynamically from DashboardCanvas Widget Catalog.</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5 relative">
      <TopProgressBar active={skelLoading} />

      {/* Top Mode & Accessibility Strip */}
      <div className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <EngineButton
            aria-pressed={viewMode === 'cockpit'}
            onClick={() => setViewMode('cockpit')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
              viewMode === 'cockpit'
                ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
            }`}
          >
            Executive Telemetry &amp; Alerts
          </EngineButton>
          <EngineButton
            aria-pressed={viewMode === 'grid-builder'}
            onClick={() => setViewMode('grid-builder')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
              viewMode === 'grid-builder'
                ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Interactive DashboardCanvas Grid
          </EngineButton>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[var(--uie-text-muted)] font-semibold">CVD Vision:</span>
          {(['none', 'deuteranopia', 'protanopia', 'tritanopia'] as CvdMode[]).map((cvd) => (
            <EngineButton
              key={cvd}
              onClick={() => updateRuntimeConfig({ theme: { cvdSafeMode: cvd } })}
              className={`px-2 py-1 rounded text-[11px] font-medium border ${
                resolved.theme.cvdSafeMode === cvd
                  ? 'bg-[var(--uie-accent-soft)] border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)] font-semibold'
                  : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)]'
              }`}
            >
              {cvd}
            </EngineButton>
          ))}
        </div>
      </div>

      {viewMode === 'grid-builder' ? (
        <DashboardCanvas initialWidgets={initialWidgets} catalogWidgets={catalogWidgets} />
      ) : (
        <>
          {/* KPI Row with AutoSkeletonBoundary */}
          <AutoSkeletonBoundary loading={skelLoading} fallbackHeightPx={94}>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {SHOWCASE_KPI_CARDS.map((kpi) => (
                <Card key={kpi.label}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--uie-text-muted)]">
                      {kpi.label}
                    </span>
                    <Badge tone={kpi.tone}>{kpi.delta}</Badge>
                  </div>
                  <div className="text-2xl font-bold font-mono text-[var(--uie-text-primary)] mt-2 tabular-nums">
                    {kpi.value}
                  </div>
                </Card>
              ))}
            </div>
          </AutoSkeletonBoundary>

          {/* Multi-Chart Suite */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 flex flex-col min-h-0">
              <ChartBlock
                variant="area"
                title="Consolidated ERP Revenue vs OpEx"
                subtitle="CVD-safe multi-series OKLCH charting (reacts live to CVD toggle above)"
                badge="FY 2026"
                categories={SHOWCASE_AREA_CATEGORIES}
                series={SHOWCASE_AREA_SERIES}
                highlightIndex={5}
                allowTypeSwitch
                allowExportPng
              />
            </div>
            <ChartBlock
              variant="donut"
              title="Division Revenue Mix"
              subtitle="Enterprise cost centers"
              segments={SHOWCASE_DONUT_SEGMENTS}
              donutCenter={{ label: 'Annualized', value: '$4.82M', delta: '+14.8%' }}
              allowTypeSwitch
              allowExportPng
            />
          </div>

          <ChartBlock
            variant="bar"
            title="Quarterly Cashflow Settlement Bars ($k)"
            subtitle="Click bars, switch chart type, or toggle CVD mode to verify perceptual separation"
            data={SHOWCASE_BAR_DATA}
            allowTypeSwitch
            allowExportPng
          />

          {/* Overlays, Document Viewer & Loading FSM Action Strip */}
          <Card>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--uie-text-primary)] flex items-center gap-1.5">
                  <FileSearch className="w-4 h-4 text-[var(--uie-accent-primary)]" />
                  Enterprise Overlays, Document Viewer &amp; Loading FSM Triggers
                </h3>
                <Badge tone="primary">Zero-Leak Portals</Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="xs"
                  intent="primary"
                  leftIcon={<FileSearch className="w-3.5 h-3.5" />}
                  onClick={() => setDocDrawerOpen(true)}
                >
                  Open DocumentViewerDrawer (SHA-256 + Watermark)
                </Button>
                <Button
                  size="xs"
                  variant="soft"
                  intent="danger"
                  leftIcon={<ShieldAlert className="w-3.5 h-3.5" />}
                  onClick={() => setConfirmOpen(true)}
                >
                  Phrase-Guarded ConfirmDialog
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={triggerSkeletonReload}
                >
                  Simulate AutoSkeleton + TopProgressBar
                </Button>
                <Button
                  size="xs"
                  variant="soft"
                  intent="primary"
                  leftIcon={<Loader2 className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setLoaderPct(18);
                    setLoaderOpen(true);
                  }}
                >
                  Launch FullScreenLoader (Glass Progress)
                </Button>
              </div>
            </div>
          </Card>

          {/* Advanced Alert Suite (All 5 Variants + Actions + Collapsible Details) */}
          <Card>
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">
                  Advanced Alert System (Variants, Collapsible Stack Trace, Actions &amp; Persist Dismiss)
                </h3>
                <Badge tone="info">5 Variants × 4 Tones</Badge>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Alert
                  tone="warning"
                  variant="left-accent"
                  title="VAT Reconciliation Cutoff in 2h"
                  message="3 vendor invoices have unverified tax master bindings."
                  details="RuleEngine Trace: invoice_id=VCH-9918 • expected TAX-18 • matched TAX-12 (Δ=$420.00)"
                  actions={[
                    { id: 'auto-sync-tax', label: 'Auto-Sync Tax', intent: 'primary', onClick: () => { pushToast({ tone: 'success', title: 'Synced GSTIN Tax Profile' }); } },
                  ]}
                />
                <Alert
                  tone="danger"
                  variant="solid"
                  title="Circuit Breaker Opened: Payments API"
                  message="3 consecutive timeouts on gateway-eu. Switched to backup clearing rail."
                  dismissible
                />
                <Alert
                  tone="success"
                  variant="outline"
                  title="Zero-Drift Settlement Complete"
                  message="420 treasury journals posted across ap-south-1 & eu-central-1."
                />
                <Alert
                  tone="info"
                  variant="banner"
                  title="System Maintenance Banner"
                  message="Scheduled schema index optimization tonight at 23:00 UTC."
                  dismissible
                  persistDismissKey="showcase_maint_banner"
                />
              </div>
            </div>
          </Card>

          {/* Advanced Toast System + Thin ScrollArea Telemetry */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--uie-text-primary)] flex items-center gap-1.5">
                    <Bell className="w-4 h-4 text-[var(--uie-accent-primary)]" />
                    Advanced Toast Launcher
                  </h3>
                  <Badge tone="primary">{toastPos}</Badge>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['top-right', 'top-center', 'bottom-right', 'bottom-left'] as ToastPosition[]).map((p) => (
                    <EngineButton
                      key={p}
                      onClick={() => changeToastPosition(p)}
                      className={`px-2 py-1 rounded-[var(--uie-radius-sm)] text-[11px] font-mono border ${
                        toastPos === p
                          ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] border-transparent'
                          : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)]'
                      }`}
                    >
                      {p}
                    </EngineButton>
                  ))}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Button
                    size="xs"
                    intent="primary"
                    leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                    onClick={() =>
                      void promiseToast(
                        new Promise<string>((r) => setTimeout(() => r('Batch #902'), 750)),
                        { loading: 'Posting voucher batch...', success: (v) => `${v} settled!`, error: 'Failed' }
                      )
                    }
                  >
                    Async Promise Toast
                  </Button>
                  <Button
                    size="xs"
                    variant="soft"
                    intent="success"
                    onClick={() =>
                      pushToast({
                        tone: 'success',
                        title: 'Payment Recorded',
                        description: '$2,450 applied to INV-1042',
                        undoLabel: 'Rollback',
                        onUndo: () => pushToast({ tone: 'warning', title: 'Payment rolled back' }),
                      })
                    }
                  >
                    Undoable Toast
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() =>
                      pushToast({
                        tone: 'info',
                        title: 'Heartbeat Synced',
                        description: 'Duplicate notifications collapse with ×N counter',
                        dedupeKey: 'showcase-heartbeat',
                      })
                    }
                  >
                    Dedupe Stack Toast
                  </Button>
                  <Button size="xs" variant="ghost" intent="danger" onClick={dismissAll}>
                    Clear All
                  </Button>
                </div>
              </div>
            </Card>

            <Card>
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">
                    ScrollArea (Micro Preset + Stick-to-Bottom Tail)
                  </h3>
                  <Button
                    size="xs"
                    variant="soft"
                    leftIcon={<Plus className="w-3 h-3" />}
                    onClick={() =>
                      setLogs((prev) => [
                        ...prev,
                        `[${new Date().toISOString().slice(11, 19)}] Event #${prev.length + 1} appended cleanly`,
                      ])
                    }
                  >
                    Append Event
                  </Button>
                </div>
                <ScrollArea
                  preset="micro"
                  stickToBottom
                  edgeShadows
                  restoreKey="showcase-telemetry-log"
                  className="h-36 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/50 p-2.5 space-y-1 font-mono text-[11px]"
                >
                  {logs.map((line, i) => (
                    <div key={i} className="text-[var(--uie-text-secondary)]">
                      {line}
                    </div>
                  ))}
                </ScrollArea>
              </div>
            </Card>
          </div>
        </>
      )}

      <DocumentViewerDrawer
        open={docDrawerOpen}
        documents={SHOWCASE_PREVIEW_DOCS}
        watermarkText="VANGUARD ERP • AUDITED"
        verifySidePanel={
          <div className="space-y-2 text-xs">
            <div className="font-bold text-[var(--uie-text-primary)] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-emerald-500" /> Cryptographic Checksum Verified
            </div>
            <p className="text-[var(--uie-text-muted)]">
              Document passed magic-byte inspection and SHA-256 verification. Watermark enforcement active on print.
            </p>
          </div>
        }
        onClose={() => setDocDrawerOpen(false)}
      />

      <ConfirmDialog
        open={confirmOpen}
        title="Hazardous Fiscal Period Reset"
        message="Type the exact confirmation phrase below to reset uncommitted staging balances for FY26-Q4."
        requiredPhrase="RESET LEDGER"
        confirmLabel="Execute Reset"
        onConfirm={() => {
          setConfirmOpen(false);
          pushToast({ tone: 'warning', title: 'Staging ledger reset executed safely' });
        }}
        onCancel={() => setConfirmOpen(false)}
      />

      <FullScreenLoader
        open={loaderOpen}
        scope="container"
        backdropVariant="translucent"
        surface="glass"
        title="Reconciling BigInt Subsidiary Ledgers"
        subtitle="Checking multi-currency FX rounding & APCA token bindings..."
        statusText={`Verifying partition ${Math.min(4, Math.ceil(loaderPct / 25))} of 4`}
        progress={loaderPct}
        onCancel={() => setLoaderOpen(false)}
      />
    </div>
  );
};

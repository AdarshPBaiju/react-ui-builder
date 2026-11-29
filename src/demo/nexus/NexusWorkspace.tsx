import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { defineForm } from '../../ui-engine/core/schemas/builders';
import { readUrlQueryParam, updateUrlQueryParams } from '../../ui-engine/core/engines/table-engine/url-params';
import { useToast } from '../../ui-engine/react/overlays/ToastCenter';
import { AppShell } from '../../ui-engine/react/shell/AppShell';
import { CommandPalette } from '../../ui-engine/react/shell/CommandPalette';
import { FormRenderer } from '../../ui-engine/react/form/FormRenderer';
import { PageRenderer } from '../../ui-engine/react/page/PageRenderer';
import { Card } from '../../ui-engine/react/primitives/SurfacePrimitives';
import { Badge } from '../../ui-engine/react/primitives/BadgeAvatar';
import { Button } from '../../ui-engine/react/primitives/Button';
import { nexusExecutivePage } from './nexus.page';
import { NEXUS_NAV } from './nexus.config';
import { AuditDocumentDrawer } from './components/AuditDocumentDrawer';
import { QuickActionsMenu, type NexusQuickActionId } from './components/QuickActionsMenu';

const NEXUS_SECURITY_ACCOUNT_FORM = defineForm({
  id: 'nexus-account-security-form',
  title: 'Enterprise Tenant Onboarding & SAML / SSO Policy',
  description: 'All-case Apex Cloud provisioning form: masked Org keys, UTC maintenance windows, phone MFA & conditional IdP setup.',
  submitLabel: 'Save & Provision Tenant',
  layout: [
    {
      kind: 'section',
      id: 'nx-sec-org',
      title: 'Tenant Identity & Masked Keys',
      children: [
        { kind: 'field', name: 'orgName', type: 'text', label: 'Organization Name', colSpan: 6, validation: { required: true } },
        {
          kind: 'field',
          name: 'orgApiSecret',
          type: 'text',
          label: 'Production Signing Key (Masked)',
          colSpan: 6,
          masking: { enabled: true, mode: 'fe', strategy: 'token-prefix', allowReveal: true },
        },
        { kind: 'field', name: 'secOpsPhone', type: 'phone', label: 'SecOps On-Call Phone', colSpan: 6, phoneConfig: { defaultCountry: 'US' } },
        { kind: 'field', name: 'cutoverUtc', type: 'datetime', label: 'Key Rotation Window (UTC)', colSpan: 6, temporalConfig: { utcDisplayMode: 'inherit', showPresets: true } },
        {
          kind: 'field',
          name: 'regions',
          type: 'multi-select',
          label: 'Allowed Settlement Regions',
          colSpan: 6,
          options: [
            { label: 'US-East (Virginia)', value: 'us-east-1' },
            { label: 'EU-Central (Frankfurt)', value: 'eu-central-1' },
            { label: 'AP-South (Mumbai)', value: 'ap-south-1' },
          ],
        },
        { kind: 'field', name: 'samlEnabled', type: 'switch', label: 'Enforce SAML 2.0 SSO?', colSpan: 6 },
        {
          kind: 'field',
          name: 'idpMetadataUrl',
          type: 'text',
          label: 'IdP Metadata Endpoint URL',
          colSpan: 12,
          visibleWhen: { field: 'samlEnabled', op: 'eq', value: true },
          requiredWhen: { field: 'samlEnabled', op: 'eq', value: true },
        },
        { kind: 'field', name: 'x509Cert', type: 'file', label: 'X.509 Signing Certificate (.pem / .pdf)', colSpan: 12, fileConfig: { accept: ['.pem', '.crt', '.pdf'], multiple: false } },
      ],
    },
  ],
  initialValues: {
    orgName: 'Stripe Inc.',
    orgApiSecret: 'tok_live_8924apx01',
    regions: ['us-east-1', 'eu-central-1'],
    samlEnabled: true,
    idpMetadataUrl: 'https://sso.stripe-enterprise.example/saml/metadata',
    cutoverUtc: '2026-12-01T02:00:00Z',
  },
});

function findNexusTxByUrl(): Record<string, unknown> | null {
  const txId = readUrlQueryParam('detail');
  if (!txId) return null;
  const txBlock = nexusExecutivePage.blocks.find((b) => b.kind === 'data-table');
  if (!txBlock || txBlock.kind !== 'data-table') return null;
  const rows = (txBlock.table.data ?? []) as Array<Record<string, unknown>>;
  return rows.find((r) => String(r.txId ?? r.id ?? '') === txId) ?? null;
}

function buildDiagnosticsRecord(): Record<string, unknown> {
  const stamp = new Date().toISOString();
  return {
    txId: `DIAG-US-E1-09-${stamp.slice(11, 19).replace(/:/g, '')}`,
    entity: 'Apex Cloud · Cluster US-E1-09',
    txTime: stamp,
    engineRevision: '4.18.2-prod',
    status: 'All Systems Green',
    checks: [
      { id: 'ledger-consistency', label: 'Settlement ledger reconciliation', status: 'passed', latencyMs: 38 },
      { id: 'tenant-index', label: 'Multi-tenant index integrity', status: 'passed', latencyMs: 24 },
      { id: 'saml-metadata', label: 'SAML / IdP metadata freshness', status: 'passed', latencyMs: 51 },
      { id: 'telemetry-stream', label: 'Telemetry stream continuity', status: 'passed', latencyMs: 12 },
      { id: 'encryption-keys', label: 'Signing key rotation window', status: 'passed', latencyMs: 19 },
    ],
    summary: { passed: 5, warnings: 0, failed: 0 },
  };
}

export const NexusWorkspace: React.FC<{ onBackToMain?: () => void }> = ({ onBackToMain }) => {
  const [activeNav, setActiveNav] = useState(() => readUrlQueryParam('nav') || 'overview');
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [auditOpen, setAuditOpen] = useState(false);
  const [auditRow, setAuditRow] = useState<Record<string, unknown> | null>(null);
  const [detailRow, setDetailRow] = useState<Record<string, unknown> | null>(findNexusTxByUrl);
  const { pushToast } = useToast();

  useEffect(() => {
    const detailId = detailRow ? String(detailRow.txId ?? detailRow.id ?? '') : null;
    updateUrlQueryParams(
      {
        nav: activeNav === 'overview' ? null : activeNav,
        detail: detailId || null,
      },
      { historyMode: 'replace' }
    );
  }, [activeNav, detailRow]);

  useEffect(() => {
    const onPop = () => {
      setActiveNav(readUrlQueryParam('nav') || 'overview');
      setDetailRow(findNexusTxByUrl());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const commands = useMemo(
    () => [
      { id: 'nx-ov', label: 'Overview · Operations Dashboard', group: 'Workspace', onExecute: () => { setDetailRow(null); setActiveNav('overview'); } },
      { id: 'nx-tel', label: 'Analytics · Real-time Telemetry', group: 'Analytics', onExecute: () => { setDetailRow(null); setActiveNav('telemetry'); } },
      { id: 'nx-sso', label: 'Security & SSO Provisioning Form', group: 'Security', onExecute: () => { setDetailRow(null); setActiveNav('sso'); } },
      { id: 'nx-aud', label: 'Open Latest Audit Record', group: 'Security', onExecute: () => setAuditOpen(true) },
      ...(onBackToMain
        ? [{ id: 'nx-main', label: 'Return to Main App Hub', group: 'Navigation', onExecute: onBackToMain }]
        : []),
    ],
    [onBackToMain]
  );

  const runQuickAction = (actionId: NexusQuickActionId) => {
    setDetailRow(null);
    if (actionId === 'batch-invoices') {
      setActiveNav('ledger');
      pushToast({
        tone: 'success',
        title: 'Batch invoice run queued',
        description: '128 settlements staged · cycle closes in 3 business days',
      });
      return;
    }
    if (actionId === 'invite-partner') {
      setActiveNav('ent-accounts');
      pushToast({
        tone: 'info',
        title: 'Partner admin provisioning opened',
        description: 'SAML 2.0 SSO and hardware token policy enforced',
      });
      return;
    }
    const record = buildDiagnosticsRecord();
    setAuditRow(record);
    setAuditOpen(true);
    pushToast({
      tone: 'success',
      title: 'System diagnostics completed',
      description: '5 checks passed · 0 warnings · 0 failures',
    });
  };

  const isFormRoute =
    activeNav === 'sso' || activeNav === 'settings' || activeNav === 'ent-accounts' || activeNav === 'customers';

  return (
    <>
      <AppShell
        brandTitle="Apex Cloud"
        brandSubtitle="Enterprise Executive"
        navItems={NEXUS_NAV}
        activeNavId={activeNav}
        onSelectNav={(id) => {
          setActiveNav(id);
          setDetailRow(null);
        }}
        hierarchicalTopNav
        onOpenSearch={() => setPaletteOpen(true)}
        statusPill={{ label: 'Live Systems Normal', tone: 'success' }}
        notificationCount={3}
        userProfile={{ name: 'Devon Vance', role: 'SecOps Principal' }}
        workspaceSwitcher={{ label: 'Prod-US-East-1', sublabel: 'Enterprise Hub' }}
        quotaWidget={{ label: 'Storage Quota', percent: 74.2, usedText: '742 GB used', capText: '1.0 TB cap' }}
        telemetryStatus={{ label: 'Telemetry Active', version: 'v4.18.2', active: true }}
        headerExtras={
          <div className="flex items-center gap-2">
            <QuickActionsMenu onRun={runQuickAction} />
            {onBackToMain && (
              <Button
                size="xs"
                variant="outline"
                intent="neutral"
                leftIcon={<ArrowLeft className="w-3 h-3" />}
                onClick={onBackToMain}
              >
                Apps
              </Button>
            )}
          </div>
        }
      >
        {detailRow ? (
          <div className="space-y-4">
            <Button size="xs" variant="outline" intent="neutral" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={() => setDetailRow(null)}>
              Back to Transactions
            </Button>
            <Card
              title={`Transaction Audit Detail · ${String(detailRow.txId ?? detailRow.id ?? '')}`}
              subtitle={`${String(detailRow.entity ?? 'Entity')} • ${String(detailRow.txTime ?? '')}`}
              headerActions={<Badge tone="primary">{String(detailRow.status ?? 'Verified')}</Badge>}
            >
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                {[
                  { label: 'Organization ID', value: String(detailRow.orgId ?? '—') },
                  { label: 'Plan Tier', value: String(detailRow.plan ?? '—') },
                  { label: 'Payment Rail', value: String(detailRow.method ?? '—') },
                  { label: 'Gross Settlement', value: `$${Number(detailRow.amount ?? 0).toLocaleString()}` },
                  { label: 'Risk Vector', value: String(detailRow.riskVector ?? '0.01 (Safe)') },
                  { label: 'Cryptographic Seal', value: '0x9f4a…d019 · Verified' },
                ].map((item) => (
                  <div key={item.label} className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                    <dt className="text-[10px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)]">{item.label}</dt>
                    <dd className="text-sm font-semibold font-mono text-[var(--uie-text-primary)] mt-1">{item.value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          </div>
        ) : isFormRoute ? (
          <Card>
            <FormRenderer
              schema={NEXUS_SECURITY_ACCOUNT_FORM}
              onSubmit={(payload) => {
                pushToast({
                  tone: 'success',
                  title: `Tenant ${String(payload.orgName ?? 'Config')} SSO & Security updated`,
                });
              }}
            />
          </Card>
        ) : (
          <PageRenderer
            schema={nexusExecutivePage}
            onAction={(actionId, payload) => {
              if (
                actionId === 'batch-invoices' ||
                actionId === 'invite-partner' ||
                actionId === 'run-diagnostics'
              ) {
                runQuickAction(actionId);
                return;
              }
              if (actionId === 'inspect') {
                setAuditRow((payload as Record<string, unknown>) ?? null);
                setAuditOpen(true);
                return;
              }
              if (actionId === 'detail') {
                setDetailRow((payload as Record<string, unknown>) ?? null);
                return;
              }
              const bulkIds = (payload as { selectedIds?: string[] } | undefined)?.selectedIds;
              if (bulkIds) {
                const label = actionId.replace(/-/g, ' ');
                pushToast({
                  tone: actionId === 'delete-selected' ? 'danger' : 'success',
                  title: `${label} · ${bulkIds.length} transaction(s)`,
                });
                return;
              }
              pushToast({ tone: 'success', title: `Apex action triggered: ${actionId}` });
            }}
          />
        )}
      </AppShell>

      <CommandPalette commands={commands} open={paletteOpen} onOpenChange={setPaletteOpen} />
      <AuditDocumentDrawer open={auditOpen} row={auditRow} onClose={() => setAuditOpen(false)} />
    </>
  );
};

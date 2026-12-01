import React, { useCallback, useMemo, useState } from 'react';
import { Activity, ArrowLeft, Building2, KeyRound, Keyboard, X } from 'lucide-react';
import { useKeybinding } from '../../ui-engine/react/keymap/KeymapProvider';
import { useSyncedState } from '../../ui-engine/react/hooks/useControllableUrlState';
import type { StateSyncMode } from '../../ui-engine/core/engines/control-engine/types';
import { SignInPage } from '../../ui-engine/react/auth/SignInPage';
import { useToast } from '../../ui-engine/react/overlays/ToastCenter';
import { AppShell, type ContextSegment } from '../../ui-engine/react/shell/AppShell';
import { CommandPalette } from '../../ui-engine/react/shell/CommandPalette';
import { Badge } from '../../ui-engine/react/primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../../ui-engine/react/primitives/Button';
import { Alert } from '../../ui-engine/react/primitives/FeedbackStates';
import { INITIAL_APPOINTMENTS, INITIAL_INVOICES, INITIAL_PATIENTS } from './data';
import { BUSINESS_UNITS, BRANCHES, MODULE_META, ROLES } from './modules';
import { NAV_TREES, findTrail } from './navigation';
import { buildInvoiceTableSchema, buildPatientTableSchema } from './tables';
import type { AppointmentRecord, InvoiceRecord, PatientRecord, YafeiModuleId } from './types';
import { CreateRecordModal, type CreateRecordKind } from './components/CreateRecordModal';
import { LockScreen } from './components/LockScreen';
import { RecordDrawer } from './components/RecordDrawer';
import { ShortcutsModal } from './components/ShortcutsModal';
import { UserMenuPanel, type ShiftStatus } from './components/UserMenuPanel';
import { WorkspaceHeader } from './components/WorkspaceHeader';
import { YafeiLogoMark } from './components/YafeiLogo';
import { InvoiceDetailView, PatientDetailView } from './views/DetailViews';
import { ModuleContent } from './views/ModuleContent';
import type { InvoiceFilter } from './views/AccountingModuleView';
import type { PatientFilter } from './views/HealthcareModuleView';

type DrawerItem = { kind: 'patient'; id: string } | { kind: 'invoice'; id: string } | null;

function parseDetailFromString(raw: string | null): DrawerItem {
  if (!raw) return null;
  const idx = raw.indexOf(':');
  if (idx === -1) return null;
  const kind = raw.slice(0, idx);
  const id = raw.slice(idx + 1);
  if ((kind === 'patient' || kind === 'invoice') && id) return { kind, id };
  return null;
}

export const YafeiWorkspace: React.FC<{
  moduleId: YafeiModuleId;
  onChangeModule: (moduleId: YafeiModuleId) => void;
  onBackToMain?: () => void;
  stateSync?: StateSyncMode;
}> = ({ moduleId, onChangeModule, onBackToMain, stateSync }) => {
  const { pushToast } = useToast();
  const [activeRouteId, setActiveRouteId] = useSyncedState<string>({
    paramKey: 'route',
    defaultValue: MODULE_META[moduleId].defaultRoute,
    mode: stateSync,
    deserialize: (raw) => (raw && findTrail(NAV_TREES[moduleId], raw) ? raw : null),
  });
  const [businessUnit, setBusinessUnit] = useState('hc-ops');
  const [branch, setBranch] = useState('hc-campus');
  const [roleId, setRoleId] = useState('superadmin');
  const [shiftStatus, setShiftStatus] = useState<ShiftStatus>('none');
  const [privacyMask, setPrivacyMask] = useState(false);
  const [pushDismissed, setPushDismissed] = useState(false);

  const [patients, setPatients] = useState<PatientRecord[]>(INITIAL_PATIENTS);
  const [appointments, setAppointments] = useState<AppointmentRecord[]>(INITIAL_APPOINTMENTS);
  const [patientFilter, setPatientFilter] = useSyncedState<PatientFilter>({
    paramKey: 'pf',
    defaultValue: 'all',
    mode: stateSync,
  });
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(INITIAL_INVOICES);
  const [invoiceFilter, setInvoiceFilter] = useSyncedState<InvoiceFilter>({
    paramKey: 'if',
    defaultValue: 'all',
    mode: stateSync,
  });

  const [drawerItem, setDrawerItem] = useState<DrawerItem>(null);
  const [detailPageItem, setDetailPageItem] = useSyncedState<DrawerItem>({
    paramKey: 'detail',
    defaultValue: null,
    mode: stateSync,
    serialize: (item) => (item ? `${item.kind}:${item.id}` : null),
    deserialize: parseDetailFromString,
  });
  const [bookingSubjectId, setBookingSubjectId] = useState<string | undefined>(undefined);
  const [createModal, setCreateModal] = useState<CreateRecordKind | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [locked, setLocked] = useState(false);
  const [showAuthPortal, setShowAuthPortal] = useSyncedState<boolean>({
    paramKey: 'auth',
    defaultValue: false,
    mode: stateSync,
    serialize: (val) => (val ? 'login' : null),
    deserialize: (raw) => (raw === 'login' ? true : raw ? false : null),
  });
  const [signedInUser, setSignedInUser] = useState<string | null>(null);

  useKeybinding(
    'yafei:shortcuts',
    'Shift+/',
    () => {
      if (locked || showAuthPortal) return;
      setShortcutsOpen(true);
    },
    { scope: 'global', allowInInputs: false, description: 'Show Keyboard Shortcuts' }
  );

  const switchModule = useCallback(
    (next: YafeiModuleId) => {
      onChangeModule(next);
      setActiveRouteId(MODULE_META[next].defaultRoute);
      setDetailPageItem(null);
      pushToast({ tone: 'info', title: `Switched module to ${MODULE_META[next].name}` });
    },
    [onChangeModule, pushToast]
  );

  const activeRole = ROLES.find((r) => r.id === roleId) ?? ROLES[0];
  const modMeta = MODULE_META[moduleId];
  const trail = useMemo(
    () => findTrail(NAV_TREES[moduleId], activeRouteId) ?? ['Dashboard'],
    [moduleId, activeRouteId]
  );

  const contextSegments: ContextSegment[] = useMemo(
    () => [
      {
        id: 'mod',
        label: 'Module',
        valueLabel: modMeta.name,
        selectedId: moduleId,
        icon: <Activity className="w-3.5 h-3.5" />,
        options: (Object.keys(MODULE_META) as YafeiModuleId[]).map((id) => ({
          id,
          label: MODULE_META[id].name,
          description: MODULE_META[id].desc,
        })),
        onSelect: (id) => switchModule(id as YafeiModuleId),
      },
      {
        id: 'bu',
        label: 'Business Unit',
        valueLabel: BUSINESS_UNITS.find((b) => b.id === businessUnit)?.label ?? 'Healthcare Operations',
        selectedId: businessUnit,
        icon: <Building2 className="w-3.5 h-3.5" />,
        options: BUSINESS_UNITS,
        onSelect: (id) => {
          setBusinessUnit(id);
          pushToast({ tone: 'info', title: `Business Unit updated` });
        },
      },
      {
        id: 'br',
        label: 'Branch',
        valueLabel: BRANCHES.find((b) => b.id === branch)?.label ?? 'Healthcare Campus',
        selectedId: branch,
        icon: <Building2 className="w-3.5 h-3.5" />,
        options: BRANCHES,
        onSelect: (id) => {
          setBranch(id);
          pushToast({ tone: 'info', title: `Branch switched` });
        },
      },
    ],
    [modMeta.name, moduleId, businessUnit, branch, switchModule, pushToast]
  );

  const commands = useMemo(
    () => {
      const base = [
        {
          id: 'nav:hr-probation',
          label: 'HRMS → Organization → Employees → Probation',
          group: 'Navigation',
          onExecute: () => {
            onChangeModule('hrms');
            setActiveRouteId('hr-prob-in');
          },
        },
        ...(Object.keys(MODULE_META) as YafeiModuleId[]).map((id) => ({
          id: `mod:${id}`,
          label: `Switch to ${MODULE_META[id].name}`,
          group: 'Module',
          onExecute: () => switchModule(id),
        })),
        ...(onBackToMain
          ? [{ id: 'yf-main', label: 'Return to Main App Hub', group: 'Navigation', onExecute: onBackToMain }]
          : []),
      ];
      if (!paletteOpen) return base;
      return [
        ...base,
        ...patients.map((p) => ({
          id: `pat:${p.id}`,
          label: `${p.name} (${p.ageSex}) • ${p.mrn} • ${p.bed}`,
          group: 'Patient',
          onExecute: () => {
            onChangeModule('healthcare');
            setActiveRouteId('hc-pat-dir');
            setDrawerItem({ kind: 'patient', id: p.id });
          },
        })),
        ...invoices.map((inv) => ({
          id: `inv:${inv.id}`,
          label: `${inv.id} — ${inv.customer} ($${inv.amount.toLocaleString()})`,
          group: 'Invoice',
          onExecute: () => {
            onChangeModule('accounting');
            setActiveRouteId('ac-home');
            setDrawerItem({ kind: 'invoice', id: inv.id });
          },
        })),
      ];
    },
    [paletteOpen, patients, invoices, onChangeModule, switchModule, onBackToMain]
  );

  const filteredPatients = useMemo(
    () => (patientFilter === 'all' ? patients : patients.filter((p) => p.status === patientFilter)),
    [patients, patientFilter]
  );

  const filteredInvoices = useMemo(
    () => (invoiceFilter === 'all' ? invoices : invoices.filter((i) => i.status === invoiceFilter)),
    [invoices, invoiceFilter]
  );

  const patientTableSchema = useMemo(
    () => buildPatientTableSchema(filteredPatients, privacyMask),
    [filteredPatients, privacyMask]
  );

  const invoiceTableSchema = useMemo(() => buildInvoiceTableSchema(filteredInvoices), [filteredInvoices]);

  const handleAddAppointment = useCallback(
    (appt: AppointmentRecord) => setAppointments((prev) => [appt, ...prev]),
    []
  );
  const handleUpdateAppointmentStatus = useCallback(
    (id: string, status: AppointmentRecord['status']) =>
      setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a))),
    []
  );
  const handleDeleteAppointment = useCallback(
    (id: string) => setAppointments((prev) => prev.filter((a) => a.id !== id)),
    []
  );
  const handleOpenPatientDrawer = useCallback((id: string) => setDrawerItem({ kind: 'patient', id }), []);
  const handleOpenPatientDetail = useCallback((id: string) => setDetailPageItem({ kind: 'patient', id }), []);
  const handleOpenInvoiceDrawer = useCallback((id: string) => setDrawerItem({ kind: 'invoice', id }), []);
  const handleOpenInvoiceDetail = useCallback((id: string) => setDetailPageItem({ kind: 'invoice', id }), []);
  const handleFormToast = useCallback((msg: string) => pushToast({ tone: 'success', title: msg }), [pushToast]);
  const handleSelectNav = useCallback((id: string) => {
    setActiveRouteId(id);
    setDetailPageItem(null);
  }, []);

  const activePatient = useMemo(
    () => (drawerItem?.kind === 'patient' ? patients.find((p) => p.id === drawerItem.id) : undefined),
    [drawerItem, patients]
  );
  const activeInvoice = useMemo(
    () => (drawerItem?.kind === 'invoice' ? invoices.find((i) => i.id === drawerItem.id) : undefined),
    [drawerItem, invoices]
  );

  const detailPatient = useMemo(
    () => (detailPageItem?.kind === 'patient' ? patients.find((p) => p.id === detailPageItem.id) : undefined),
    [detailPageItem, patients]
  );
  const detailInvoice = useMemo(
    () => (detailPageItem?.kind === 'invoice' ? invoices.find((i) => i.id === detailPageItem.id) : undefined),
    [detailPageItem, invoices]
  );
  const detailPatientAppointments = useMemo(() => {
    if (!detailPatient) return [];
    const targetName = detailPatient.name.toLowerCase();
    return appointments.filter(
      (a) => a.patientName.toLowerCase() === targetName || a.patientCode === detailPatient.mrn
    );
  }, [detailPatient, appointments]);
  const detailRelatedInvoice = useMemo(() => {
    if (!detailPatient) return undefined;
    const deptKey = detailPatient.dept.split(' ')[0]?.toLowerCase() ?? '';
    return (
      invoices.find((inv) => deptKey && inv.unit.toLowerCase().includes(deptKey)) ??
      invoices.find((inv) => inv.status !== 'paid') ??
      invoices[0]
    );
  }, [detailPatient, invoices]);

  const placeOrderForPatient = useCallback(
    (patientId: string, rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      const target = patients.find((p) => p.id === patientId);
      setPatients((prev) =>
        prev.map((p) =>
          p.id === patientId
            ? { ...p, orders: [{ label: text, state: 'Ordered now', urgent: /stat/i.test(text) }, ...p.orders] }
            : p
        )
      );
      pushToast({
        tone: 'success',
        title: target ? `Placed order "${text}" for ${target.name}` : `Order placed: ${text}`,
      });
    },
    [patients, pushToast]
  );

  const recordPaymentForInvoice = useCallback(
    (invoiceId: string) => {
      const target = invoices.find((i) => i.id === invoiceId);
      if (!target || target.status === 'paid') return;
      const prevStatus = target.status;
      setInvoices((prev) => prev.map((inv) => (inv.id === invoiceId ? { ...inv, status: 'paid' } : inv)));
      pushToast({
        tone: 'success',
        title: `Payment recorded for ${invoiceId}`,
        undoLabel: 'Undo',
        onUndo: () => {
          setInvoices((prev) =>
            prev.map((inv) => (inv.id === invoiceId ? { ...inv, status: prevStatus } : inv))
          );
        },
      });
    },
    [invoices, pushToast]
  );

  const createPatient = (vals: Record<string, unknown>) => {
    const name = String(vals.fullName);
    const status = (vals.status as PatientRecord['status']) ?? 'stable';
    const initials = name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    setPatients((p) => [
      {
        id: `p_${Date.now()}`,
        initials,
        name,
        ageSex: String(vals.ageSex ?? '46M'),
        mrn: `MRN-${Math.floor(100000 + Math.random() * 899999)}`,
        bed: 'Ward 4B • 418-A',
        dept: 'Internal Med',
        status,
        statusLabel: status.charAt(0).toUpperCase() + status.slice(1),
        dx: String(vals.dx),
        hr: status === 'critical' ? 124 : 78,
        bp: '120/78',
        spo2: 98,
        temp: '98.6°F',
        trend: [76, 77, 78, 78, 79, 78],
        doc: 'Dr. Elena Rostova',
        allergies: ['NKDA'],
        meds: ['Normal Saline 0.9% IV'],
        orders: [{ label: 'Baseline Admission Labs', state: 'Ordered' }],
      },
      ...p,
    ]);
    pushToast({ tone: 'success', title: `Admitted ${name} to Ward 4B` });
    setCreateModal(null);
  };

  const createInvoice = (vals: Record<string, unknown>) => {
    const customer = String(vals.customer);
    const amount = Number(vals.amount ?? 0);
    const invoiceId = `INV-2026-${Math.floor(4820 + Math.random() * 900)}`;
    setInvoices((prev) => [
      {
        id: invoiceId,
        customer,
        unit: 'Healthcare Operations',
        date: '2026-11-28',
        due: '2026-12-15',
        amount,
        tax: Number((amount * 0.05).toFixed(2)),
        status: 'pending',
        items: [{ name: 'Clinical Services Billing Bundle', qty: 1, rate: amount }],
      },
      ...prev,
    ]);
    pushToast({ tone: 'success', title: `Created sales invoice ${invoiceId}` });
    setCreateModal(null);
  };

  const displayUserName = signedInUser || activeRole.user;
  const sidebarAppearance = useMemo(
    () => ({ backgroundGradient: modMeta.sidebarGradient, textColor: '#ffffff', navigationStyle: 'flat' as const, fixedControls: true, hideScrollbar: true }),
    [modMeta.sidebarGradient]
  );
  const telemetryStatus = useMemo(
    () => ({ label: 'Live Sync', version: 'v4.18', active: true }),
    []
  );
  const userProfile = useMemo(
    () => ({ name: displayUserName, role: activeRole.title }),
    [displayUserName, activeRole.title]
  );

  if (showAuthPortal) {
    return (
      <SignInPage
        brandTitle="Yafei"
        brandSubtitle="Healthcare & Operations"
        brandLogo={<YafeiLogoMark />}
        roles={ROLES.map((r) => ({ value: r.id, label: r.title, description: r.user }))}
        defaultRoleId={roleId}
        defaultUsername={signedInUser ?? ''}
        onBack={() => setShowAuthPortal(false)}
        backLabel="Return to Session"
        onAuthenticate={(payload) => {
          if (payload.roleId && ROLES.some((r) => r.id === payload.roleId)) {
            setRoleId(payload.roleId);
          }
          setSignedInUser(payload.username);
          setShowAuthPortal(false);
          pushToast({ tone: 'success', title: `Signed in as ${payload.username}` });
        }}
      />
    );
  }

  return (
    <>
      <AppShell
        brandTitle="YAFEI"
        brandSubtitle="AI Technologies Pvt Ltd"
        brandLogo={<YafeiLogoMark />}
        navItems={NAV_TREES[moduleId]}
        activeNavId={activeRouteId}
        onSelectNav={handleSelectNav}
        hierarchicalTopNav
        sidebarSearchable
        resizableSidebar
        sidebarAppearance={sidebarAppearance}
        telemetryStatus={telemetryStatus}
        sidebarFooterExtras={
          <EngineButton
            onClick={() => setShortcutsOpen(true)}
            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--uie-radius-sm)] bg-white/12 hover:bg-white/20 border border-white/15 text-[11px] font-semibold transition-colors"
          >
            <span className="inline-flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5" />
              <span>Shortcuts</span>
            </span>
            <kbd className="px-1.5 py-0.2 rounded bg-white/18 font-mono text-[10px]">?</kbd>
          </EngineButton>
        }
        contextSegments={contextSegments}
        onOpenSearch={() => setPaletteOpen(true)}
        searchPlaceholder="Search..."
        notificationCount={3}
        userProfile={userProfile}
        userMenuContent={
          <UserMenuPanel
            shiftStatus={shiftStatus}
            onShiftStatusChange={setShiftStatus}
            roleId={roleId}
            onRoleChange={setRoleId}
            privacyMask={privacyMask}
            onPrivacyMaskChange={setPrivacyMask}
            onLock={() => setLocked(true)}
            onSignOut={() => setShowAuthPortal(true)}
          />
        }
        headerExtras={
          <div className="flex items-center gap-1">
            {privacyMask && <Badge tone="warning">PHI Masked</Badge>}
            <Button
              size="xs"
              variant="outline"
              intent="neutral"
              aria-label="Sign In"
              leftIcon={<KeyRound className="w-3 h-3" />}
              onClick={() => setShowAuthPortal(true)}
            >
              <span className="hidden xl:inline">Sign In</span>
            </Button>
            {onBackToMain && (
              <Button
                size="xs"
                variant="outline"
                intent="neutral"
                aria-label="Apps"
                leftIcon={<ArrowLeft className="w-3 h-3" />}
                onClick={onBackToMain}
              >
                <span className="hidden xl:inline">Apps</span>
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-5">
          {!pushDismissed && (
            <Alert
              tone="info"
              message="Enable real-time clinical & billing push notifications for instant ward alerts and invoice updates."
              action={
                <div className="flex items-center gap-1.5">
                  <Button
                    size="xs"
                    onClick={() => {
                      setPushDismissed(true);
                      pushToast({ tone: 'success', title: 'Clinical push notifications enabled.' });
                    }}
                  >
                    Allow
                  </Button>
                  <IconButton
                    ariaLabel="Dismiss"
                    size="xs"
                    variant="ghost"
                    intent="neutral"
                    icon={<X className="w-3.5 h-3.5" />}
                    onClick={() => setPushDismissed(true)}
                  />
                </div>
              }
            />
          )}

          <WorkspaceHeader
            moduleId={moduleId}
            moduleName={modMeta.name}
            activeRouteId={activeRouteId}
            trail={trail}
            onCreatePatient={() => setCreateModal('patient')}
            onCreateInvoice={() => setCreateModal('invoice')}
            onBookAppointment={() => {
              onChangeModule('healthcare');
              setDetailPageItem(null);
              setActiveRouteId('hc-book-appointment');
            }}
          />

          {detailPatient ? (
            <PatientDetailView
              patient={detailPatient}
              privacyMask={privacyMask}
              appointments={detailPatientAppointments}
              relatedInvoice={detailRelatedInvoice}
              onPlaceOrder={placeOrderForPatient}
              onScheduleAppointment={() => {
                setBookingSubjectId(detailPatient.id);
                onChangeModule('healthcare');
                setDetailPageItem(null);
                setActiveRouteId('hc-book-appointment');
              }}
              onOpenInvoiceDetail={(invId) => {
                setDetailPageItem({ kind: 'invoice', id: invId });
              }}
              onNotify={(msg) => pushToast({ tone: 'success', title: msg })}
              onBack={() => setDetailPageItem(null)}
            />
          ) : detailInvoice ? (
            <InvoiceDetailView
              invoice={detailInvoice}
              onRecordPayment={recordPaymentForInvoice}
              onBack={() => setDetailPageItem(null)}
            />
          ) : (
            <ModuleContent
              moduleId={moduleId}
              activeRouteId={activeRouteId}
              privacyMask={privacyMask}
              patients={patients}
              appointments={appointments}
              bookingSubjectId={bookingSubjectId}
              onAddAppointment={handleAddAppointment}
              onUpdateAppointmentStatus={handleUpdateAppointmentStatus}
              onDeleteAppointment={handleDeleteAppointment}
              patientFilter={patientFilter}
              onPatientFilterChange={setPatientFilter}
              patientTableSchema={patientTableSchema}
              invoiceFilter={invoiceFilter}
              onInvoiceFilterChange={setInvoiceFilter}
              invoiceTableSchema={invoiceTableSchema}
              onOpenPatient={handleOpenPatientDrawer}
              onOpenPatientDetail={handleOpenPatientDetail}
              onOpenInvoice={handleOpenInvoiceDrawer}
              onOpenInvoiceDetail={handleOpenInvoiceDetail}
              onFormSubmitToast={handleFormToast}
            />
          )}
        </div>
      </AppShell>

      <CommandPalette commands={commands} open={paletteOpen} onOpenChange={setPaletteOpen} />

      <RecordDrawer
        patient={activePatient}
        invoice={activeInvoice}
        privacyMask={privacyMask}
        onPlaceOrder={placeOrderForPatient}
        onRecordPayment={recordPaymentForInvoice}
        onClose={() => setDrawerItem(null)}
      />

      {createModal && (
        <CreateRecordModal
          kind={createModal}
          onClose={() => setCreateModal(null)}
          onPatientSubmit={createPatient}
          onInvoiceSubmit={createInvoice}
        />
      )}

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <LockScreen open={locked} userName={displayUserName} onUnlock={() => setLocked(false)} />
    </>
  );
};

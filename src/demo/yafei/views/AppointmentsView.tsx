import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Calendar as CalendarIcon,
  CheckCircle2,
  List,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  compileQuickFiltersToGroup,
  evaluateFilterGroup,
} from '../../../ui-engine/core/engines/table-engine/table-store';
import { readUrlQueryParam, updateUrlQueryParams } from '../../../ui-engine/core/engines/table-engine/url-params';
import {
  AdvancedScheduleCalendar,
  type ScheduleCalendarEvent,
} from '../../../ui-engine/plugins/calendar/AdvancedScheduleCalendar';
import {
  BookingScheduler,
  type BookingSubmitPayload,
  type SchedulerResourceOption,
  type SchedulerSubjectOption,
} from '../../../ui-engine/plugins/calendar/BookingScheduler';
import { Badge, type BadgeTone } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../../../ui-engine/react/primitives/Button';
import { EngineInput } from '../../../ui-engine/react/primitives/EngineInput';
import { Pagination } from '../../../ui-engine/react/primitives/Pagination';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { DataTableBlock } from '../../../ui-engine/react/table/DataTableBlock';
import { UnifiedFilterModalTrigger } from '../../../ui-engine/react/table/FilterBuilder';
import { buildAppointmentTableSchema } from '../tables';
import type { AppointmentRecord, PatientRecord } from '../types';

type AppointmentViewMode = 'calendar' | 'list' | 'status';

const APPOINTMENT_RESOURCES: SchedulerResourceOption[] = [
  { id: 'doc-nada', name: 'Dr. Nada Rahman', kind: 'Practitioner', dept: 'Gynecology', roleLabel: 'Practitioner' },
  { id: 'doc-rostova', name: 'Dr. Elena Rostova', kind: 'Practitioner', dept: 'Cardiology', roleLabel: 'Senior Attending' },
  { id: 'doc-henderson', name: 'Dr. J. Henderson', kind: 'Practitioner', dept: 'Critical Care', roleLabel: 'ICU Director' },
  { id: 'doc-chen', name: 'Dr. K. Chen', kind: 'Practitioner', dept: 'Pulmonology', roleLabel: 'Consultant' },
  { id: 'doc-jenkins', name: 'Dr. Sarah Jenkins', kind: 'Practitioner', dept: 'General Medicine', roleLabel: 'Attending' },
  { id: 'loc-opd-1', name: 'OPD Suite 4B — Bay 1', kind: 'Location', dept: 'Gynecology', roleLabel: 'Clinical Room' },
  { id: 'loc-cardio', name: 'Cardiac Lab Bay 2', kind: 'Location', dept: 'Cardiology', roleLabel: 'Diagnostic Suite' },
  {
    id: 'svc-consult',
    name: 'Comprehensive Consult (20m)',
    kind: 'Healthcare service',
    dept: 'General Medicine',
    roleLabel: 'Service Slot',
  },
];

const STATUS_FLOW: AppointmentRecord['status'][] = [
  'Scheduled',
  'Checked In',
  'In Consultation',
  'Completed',
  'Cancelled',
];

const STATUS_TONE: Record<AppointmentRecord['status'], BadgeTone> = {
  Scheduled: 'primary',
  'Checked In': 'info',
  'In Consultation': 'warning',
  Completed: 'success',
  Cancelled: 'danger',
};

export const AppointmentsView: React.FC<{
  appointments: AppointmentRecord[];
  patients: PatientRecord[];
  initialBookingMode?: boolean;
  standaloneListOnly?: boolean;
  initialSubjectId?: string;
  onAddAppointment: (appt: AppointmentRecord) => void;
  onUpdateAppointmentStatus: (id: string, status: AppointmentRecord['status']) => void;
  onDeleteAppointment: (id: string) => void;
  onNotify?: (title: string) => void;
}> = ({
  appointments,
  patients,
  initialBookingMode = false,
  standaloneListOnly = false,
  initialSubjectId,
  onAddAppointment,
  onUpdateAppointmentStatus,
  onDeleteAppointment,
  onNotify,
}) => {
  const [viewMode, setViewMode] = useState<AppointmentViewMode>(() => {
    const u = readUrlQueryParam('apptView') as AppointmentViewMode | null;
    return u === 'calendar' || u === 'list' || u === 'status' ? u : 'calendar';
  });
  const [isBooking, setIsBooking] = useState<boolean>(
    () => initialBookingMode || readUrlQueryParam('apptMode') === 'book'
  );
  const [bookingInitialDate, setBookingInitialDate] = useState('2026-11-30');
  const [searchText, setSearchText] = useState('');
  const [quickFilters, setQuickFilters] = useState<Record<string, unknown>>({});
  const [activeStatusTab, setActiveStatusTab] = useState<'all' | AppointmentRecord['status']>('all');
  const [statusPage, setStatusPage] = useState(1);
  const [statusPageSize, setStatusPageSize] = useState(12);
  const [inspectedAppt, setInspectedAppt] = useState<AppointmentRecord | null>(null);
  const [confirmCancelAppt, setConfirmCancelAppt] = useState<AppointmentRecord | null>(null);

  useEffect(() => {
    updateUrlQueryParams(
      {
        apptView: viewMode === 'calendar' ? null : viewMode,
        apptMode: isBooking ? 'book' : null,
      },
      { historyMode: 'replace' }
    );
  }, [viewMode, isBooking]);

  useEffect(() => {
    const onPop = () => {
      const u = readUrlQueryParam('apptView') as AppointmentViewMode | null;
      setViewMode(u === 'calendar' || u === 'list' || u === 'status' ? u : 'calendar');
      setIsBooking(readUrlQueryParam('apptMode') === 'book');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const tableSchema = useMemo(() => buildAppointmentTableSchema(appointments), [appointments]);

  const filteredAppointments = useMemo(() => {
    let working = appointments;
    const q = searchText.trim().toLowerCase();
    if (q) {
      working = working.filter(
        (a) =>
          a.patientName.toLowerCase().includes(q) ||
          a.token.toLowerCase().includes(q) ||
          a.practitioner.toLowerCase().includes(q) ||
          a.dept.toLowerCase().includes(q)
      );
    }
    const qfGroup = compileQuickFiltersToGroup(tableSchema.predefinedFilters, quickFilters);
    return evaluateFilterGroup(working, qfGroup);
  }, [appointments, searchText, tableSchema.predefinedFilters, quickFilters]);

  const kpiStats = useMemo(() => {
    let activeQueue = 0;
    let completed = 0;
    let emergencyOrWalkin = 0;
    for (const a of appointments) {
      if (a.status === 'Checked In' || a.status === 'In Consultation') activeQueue += 1;
      else if (a.status === 'Completed') completed += 1;
      if (a.visitType === 'Emergency' || a.visitType === 'Walk-in') emergencyOrWalkin += 1;
    }
    return {
      total: appointments.length,
      activeQueue,
      completed,
      emergencyOrWalkin,
    };
  }, [appointments]);

  const calendarEvents: ScheduleCalendarEvent[] = useMemo(
    () =>
      isBooking || viewMode !== 'calendar'
        ? []
        : filteredAppointments.map((a) => ({
            id: a.id,
            title: `${a.patientName} • ${a.visitType}`,
            subtitle: `${a.practitioner} (${a.dept})`,
            date: a.date,
            slotLabel: a.slot,
            tone: STATUS_TONE[a.status],
          })),
    [filteredAppointments, viewMode, isBooking]
  );

  const { bookedCountsByDate, bookedSlotCounts } = useMemo(() => {
    if (!isBooking) {
      return {
        bookedCountsByDate: {} as Record<string, number>,
        bookedSlotCounts: {} as Record<string, number>,
      };
    }
    const byDate: Record<string, number> = {};
    const bySlot: Record<string, number> = {};
    for (const a of appointments) {
      if (a.status === 'Cancelled') continue;
      byDate[a.date] = (byDate[a.date] ?? 0) + 1;
      const key = `${a.date}|${a.slot}`;
      bySlot[key] = (bySlot[key] ?? 0) + 1;
    }
    return { bookedCountsByDate: byDate, bookedSlotCounts: bySlot };
  }, [appointments, isBooking]);

  const schedulerSubjects: SchedulerSubjectOption[] = useMemo(() => {
    const first: SchedulerSubjectOption = {
      id: 'mk-00245',
      name: 'manu KR',
      code: 'MK-00245',
      phone: '—',
      ageSex: '—',
    };
    return [
      first,
      ...patients.slice(0, 40).map((p) => ({
        id: p.id,
        name: p.name,
        code: p.mrn,
        ageSex: p.ageSex,
      })),
    ];
  }, [patients]);

  const departments = useMemo(
    () => [
      'Gynecology',
      'Cardiology',
      'Critical Care',
      'Pulmonology',
      'General Medicine',
      'Orthopedics',
      'Pediatrics',
    ],
    []
  );

  const handleCreateFromScheduler = (payload: BookingSubmitPayload) => {
    const nextNum = 1001 + appointments.length;
    const created: AppointmentRecord = {
      id: `appt-${Date.now()}`,
      token: `APT-${nextNum}`,
      patientName: payload.subject.name,
      patientCode: payload.subject.code,
      phone: payload.subject.phone ?? '—',
      gender: 'Female',
      maritalStatus: 'Not set',
      bloodGroup: 'O+',
      visitType: payload.visitType === 'Scheduled' ? 'Consultation' : payload.visitType,
      resourceType: payload.resourceType,
      dept: payload.dept,
      practitioner: payload.resource.name,
      date: payload.date,
      slot: payload.slot.label,
      createdDate: '28-11-2026, 04:00 PM',
      status: 'Scheduled',
      reason: payload.reason || 'Consultation',
      referredBy: payload.referredBy,
    };
    onAddAppointment(created);
    setIsBooking(false);
    setViewMode('list');
    onNotify?.(`Booked ${created.token} for ${created.patientName} on ${created.date} (${created.slot})`);
  };

  const activeFilterEntries = useMemo(
    () =>
      Object.entries(quickFilters).filter(
        ([, v]) => v !== undefined && v !== null && v !== ''
      ),
    [quickFilters]
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: filteredAppointments.length };
    if (viewMode !== 'status') return counts;
    for (const st of STATUS_FLOW) counts[st] = 0;
    for (const a of filteredAppointments) {
      counts[a.status] = (counts[a.status] ?? 0) + 1;
    }
    return counts;
  }, [filteredAppointments, viewMode]);

  const statusRows = useMemo(
    () =>
      viewMode !== 'status'
        ? []
        : activeStatusTab === 'all'
          ? filteredAppointments
          : filteredAppointments.filter((a) => a.status === activeStatusTab),
    [filteredAppointments, activeStatusTab, viewMode]
  );
  const statusPageRows = useMemo(
    () =>
      statusRows.slice(
        (statusPage - 1) * statusPageSize,
        statusPage * statusPageSize
      ),
    [statusRows, statusPage, statusPageSize]
  );

  if (isBooking) {
    return (
      <BookingScheduler
        title="Book Appointment"
        backLabel="Back to Appointments List"
        onBack={() => setIsBooking(false)}
        onCancel={() => setIsBooking(false)}
        onSubmit={handleCreateFromScheduler}
        subjects={schedulerSubjects}
        departments={departments}
        resources={APPOINTMENT_RESOURCES}
        initialDate={bookingInitialDate}
        initialSubjectId={initialSubjectId}
        bookedCountsByDate={bookedCountsByDate}
        bookedSlotCounts={bookedSlotCounts}
      />
    );
  }

  const effectiveView: AppointmentViewMode = standaloneListOnly ? 'list' : viewMode;

  return (
    <div className="space-y-4">
      {/* Unified Header + Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-[var(--uie-text-primary)] tracking-tight">
              Appointments
            </h2>
            <Badge tone="primary">{kpiStats.total} Total Bookings</Badge>
          </div>
          <p className="text-xs text-[var(--uie-text-muted)]">
            {standaloneListOnly
              ? 'Clean high-density directory view with unified filter modal and batch row actions.'
              : 'Manage bookings, view the calendar, and track appointment status from one workspace.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!standaloneListOnly && (
            <div
              role="tablist"
              aria-label="Appointment workspace view"
              className="inline-flex items-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] p-0.5 gap-0.5 text-xs"
            >
              {(
                [
                  { id: 'calendar', label: 'Calendar', icon: <CalendarIcon className="w-3.5 h-3.5" /> },
                  { id: 'list', label: 'List', icon: <List className="w-3.5 h-3.5" /> },
                  { id: 'status', label: 'Status', icon: <Activity className="w-3.5 h-3.5" /> },
                ] as const
              ).map((tab) => {
                const active = viewMode === tab.id;
                return (
                  <EngineButton
                    key={tab.id}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setViewMode(tab.id)}
                    className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-[calc(var(--uie-radius-sm)-2px)] transition-colors ${
                      active
                        ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold shadow-xs'
                        : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)] font-medium'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </EngineButton>
                );
              })}
            </div>
          )}

          {!standaloneListOnly && (
            <Button
              size="sm"
              variant="solid"
              intent="primary"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setIsBooking(true)}
            >
              Book Appointment
            </Button>
          )}
        </div>
      </div>

      {/* Compact 4-KPI Summary Metrics Strip */}
      {!standaloneListOnly && (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        {[
          {
            label: 'Total Scheduled',
            value: kpiStats.total,
            sub: `${Math.ceil(kpiStats.total / 10)} directory pages`,
            onClick: () => setViewMode('list'),
          },
          {
            label: 'Checked In / Waiting',
            value: kpiStats.activeQueue,
            sub: 'Live intake & consult queue',
            onClick: () => {
              setActiveStatusTab('Checked In');
              setViewMode('status');
            },
          },
          {
            label: 'Completed Consults',
            value: kpiStats.completed,
            sub: 'Discharged from OPD',
            onClick: () => {
              setActiveStatusTab('Completed');
              setViewMode('status');
            },
          },
          {
            label: 'Walk-in & Emergency',
            value: kpiStats.emergencyOrWalkin,
            sub: 'Filter fast-track visits',
            onClick: () => {
              setQuickFilters({ visitType: 'Emergency' });
              if (viewMode === 'list') setViewMode('status');
            },
          },
        ].map((kpi) => (
          <EngineButton
            key={kpi.label}
            onClick={kpi.onClick}
            className="text-left p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] transition-colors"
          >
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
              {kpi.label}
            </div>
            <div className="text-xl font-extrabold font-mono tabular-nums text-[var(--uie-text-primary)] mt-0.5">
              {kpi.value}
            </div>
            <div className="text-[11px] text-[var(--uie-text-secondary)] mt-0.5">{kpi.sub}</div>
          </EngineButton>
        ))}
      </div>
      )}

      {/* Secondary Search + Filter Modal Bar for Calendar & Status modes (List mode owns its own integrated toolbar) */}
      {effectiveView !== 'list' && (
        <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]">
          <EngineInput
            size="sm"
            type="search"
            value={searchText}
            clearable
            onClear={() => {
              setSearchText('');
              setStatusPage(1);
            }}
            leadingIcon={<Search className="w-3.5 h-3.5" />}
            onChange={(e) => {
              setSearchText(e.target.value);
              setStatusPage(1);
            }}
            placeholder="Search patient, token #, practitioner…"
            wrapperClassName="flex-1 max-w-sm min-w-[220px]"
            className="text-xs"
          />

          <div className="flex flex-wrap items-center gap-2">
            <UnifiedFilterModalTrigger
              label="Filter"
              definitions={tableSchema.predefinedFilters ?? []}
              values={quickFilters}
              columns={tableSchema.columns}
              rows={appointments}
              onApply={(next) => {
                setQuickFilters(next);
                setStatusPage(1);
              }}
              onReset={() => {
                setQuickFilters({});
                setStatusPage(1);
              }}
            />
            <Button
              size="sm"
              variant="outline"
              intent="neutral"
              aria-label="Refresh appointments"
              onClick={() => onNotify?.('Synced latest appointment slot feed.')}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            />
            <Button
              size="sm"
              variant="outline"
              intent="neutral"
              aria-label="Print schedule"
              onClick={() => onNotify?.('Prepared printable schedule sheet.')}
              leftIcon={<Printer className="w-3.5 h-3.5" />}
            />
          </div>
        </div>
      )}

      {/* Active filter pills in Calendar / Status views */}
      {effectiveView !== 'list' && activeFilterEntries.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[10px] uppercase font-mono tracking-wider text-[var(--uie-text-muted)]">
            Active Filters:
          </span>
          {activeFilterEntries.map(([key, val]) => (
            <span
              key={key}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-default)] font-mono text-[10px] text-[var(--uie-text-primary)]"
            >
              <span className="text-[var(--uie-text-muted)]">{key}:</span> {String(val)}
              <EngineButton
                aria-label={`Remove ${key} filter`}
                onClick={() =>
                  setQuickFilters((prev) => {
                    const next = { ...prev };
                    delete next[key];
                    return next;
                  })
                }
                className="ml-0.5 text-[var(--uie-text-muted)] hover:text-[var(--uie-danger)]"
              >
                <X className="w-3 h-3" />
              </EngineButton>
            </span>
          ))}
        </div>
      )}

      {/* View 1: Custom Advanced Schedule Calendar */}
      {effectiveView === 'calendar' && (
        <AdvancedScheduleCalendar
          events={calendarEvents}
          initialAnchorDate="2026-11-26"
          onSelectEvent={(ev) => {
            const found = appointments.find((a) => a.id === ev.id);
            if (found) setInspectedAppt(found);
          }}
          onSelectDateForBooking={(dateIso) => {
            setBookingInitialDate(dateIso);
            setIsBooking(true);
          }}
        />
      )}

      {/* View 2: Full DataTable List (>12 pages, Unified Filter Modal, Icon Actions) */}
      {effectiveView === 'list' && (
        <Card>
          <DataTableBlock
            schema={tableSchema}
            onRefresh={() => onNotify?.('Appointments ledger refreshed cleanly.')}
            onToolbarAction={(actId) => {
              if (actId === 'add-appointment') {
                setIsBooking(true);
                return;
              }
              onNotify?.(`Triggered Appointments action: ${actId}`);
            }}
            onRowAction={(actId, row) => {
              const appt = row as AppointmentRecord;
              if (actId === 'view') {
                setInspectedAppt(appt);
                return;
              }
              if (actId === 'advance') {
                const idx = STATUS_FLOW.indexOf(appt.status);
                const nextStatus = STATUS_FLOW[(idx + 1) % (STATUS_FLOW.length - 1)];
                onUpdateAppointmentStatus(appt.id, nextStatus);
                onNotify?.(`${appt.token} moved to ${nextStatus}`);
                return;
              }
              if (actId === 'cancel') {
                setConfirmCancelAppt(appt);
              }
            }}
          />
        </Card>
      )}

      {/* View 3: Paginated Appointment Status Queue Matrix */}
      {effectiveView === 'status' && (
        <Card
          title="Appointment Status Queue Tracker"
          subtitle="Track live clinic throughput by stage and advance patient tokens."
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', ...STATUS_FLOW] as const).map((st) => {
                const count = statusCounts[st] ?? 0;
                const active = activeStatusTab === st;
                return (
                  <EngineButton
                    key={st}
                    onClick={() => {
                      setActiveStatusTab(st);
                      setStatusPage(1);
                    }}
                    className={`px-3 py-1 rounded-[var(--uie-radius-pill)] border text-xs transition-colors tabular-nums ${
                      active
                        ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold'
                        : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                    }`}
                  >
                    {st === 'all' ? 'All' : st} ({count})
                  </EngineButton>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {statusPageRows.map((appt) => (
                <div
                  key={appt.id}
                  className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)]/45 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <EngineButton
                      onClick={() => setInspectedAppt(appt)}
                      className="font-mono font-bold text-[var(--uie-accent-primary)] hover:underline"
                    >
                      {appt.token}
                    </EngineButton>
                    <Badge tone={STATUS_TONE[appt.status]}>{appt.status}</Badge>
                  </div>
                  <div>
                    <div className="font-semibold text-[var(--uie-text-primary)]">{appt.patientName}</div>
                    <div className="text-[11px] text-[var(--uie-text-muted)]">
                      {appt.practitioner} · {appt.dept}
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--uie-border-subtle)] text-[11px]">
                    <span className="font-mono tabular-nums text-[var(--uie-text-secondary)]">
                      {appt.date} · {appt.slot}
                    </span>
                    <Button
                      size="xs"
                      variant="soft"
                      intent="primary"
                      leftIcon={<CheckCircle2 className="w-3 h-3" />}
                      onClick={() => {
                        const next =
                          appt.status === 'Scheduled'
                            ? 'Checked In'
                            : appt.status === 'Checked In'
                              ? 'In Consultation'
                              : 'Completed';
                        onUpdateAppointmentStatus(appt.id, next);
                        onNotify?.(`${appt.token} marked ${next}`);
                      }}
                    >
                      Advance
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              page={statusPage}
              pageSize={statusPageSize}
              totalItems={statusRows.length}
              onPageChange={setStatusPage}
              onPageSizeChange={(nextSize) => {
                setStatusPageSize(nextSize);
                setStatusPage(1);
              }}
            />
          </div>
        </Card>
      )}

      {/* Slide-Over Appointment Detail Drawer */}
      {inspectedAppt && (
        <div className="fixed inset-0 z-[95] flex justify-end bg-black/45">
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Appointment detail ${inspectedAppt.token}`}
            className="w-full max-w-md h-full bg-[var(--uie-bg-surface)] border-l border-[var(--uie-border-default)] shadow-[var(--uie-shadow-lg)] flex flex-col"
          >
            <header className="px-4 py-3 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)] flex items-center justify-between">
              <div>
                <div className="font-mono text-[11px] text-[var(--uie-accent-primary)] font-bold">
                  {inspectedAppt.token}
                </div>
                <h3 className="text-sm font-bold text-[var(--uie-text-primary)]">
                  {inspectedAppt.patientName}
                </h3>
              </div>
              <IconButton
                ariaLabel="Close appointment drawer"
                variant="ghost"
                intent="neutral"
                icon={<X className="w-4 h-4" />}
                onClick={() => setInspectedAppt(null)}
              />
            </header>

            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <Badge tone={STATUS_TONE[inspectedAppt.status]}>{inspectedAppt.status}</Badge>
                <span className="font-mono text-[11px] text-[var(--uie-text-muted)]">
                  {inspectedAppt.visitType}
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Patient ID', value: inspectedAppt.patientCode },
                  { label: 'Blood Group', value: inspectedAppt.bloodGroup },
                  { label: 'Department', value: inspectedAppt.dept },
                  { label: 'Practitioner', value: inspectedAppt.practitioner },
                  { label: 'Date', value: inspectedAppt.date },
                  { label: 'Time Slot', value: inspectedAppt.slot },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]"
                  >
                    <dt className="text-[10px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)]">
                      {item.label}
                    </dt>
                    <dd className="font-semibold text-[var(--uie-text-primary)] mt-0.5">{item.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="p-3 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] space-y-1">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)]">
                  Reason / Clinical Notes
                </div>
                <div className="text-[var(--uie-text-primary)]">{inspectedAppt.reason}</div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)]">
                  Update Consultation Stage
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_FLOW.filter((s) => s !== 'Cancelled').map((st) => (
                    <Button
                      key={st}
                      size="xs"
                      variant={inspectedAppt.status === st ? 'solid' : 'outline'}
                      intent={inspectedAppt.status === st ? 'primary' : 'neutral'}
                      onClick={() => {
                        onUpdateAppointmentStatus(inspectedAppt.id, st);
                        setInspectedAppt({ ...inspectedAppt, status: st });
                        onNotify?.(`${inspectedAppt.token} updated to ${st}`);
                      }}
                    >
                      {st}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <footer className="px-4 py-3 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/60 flex items-center justify-between">
              <Button
                size="xs"
                variant="outline"
                intent="danger"
                leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => {
                  setConfirmCancelAppt(inspectedAppt);
                  setInspectedAppt(null);
                }}
              >
                Cancel Booking
              </Button>
              <Button size="xs" variant="soft" onClick={() => setInspectedAppt(null)}>
                Done
              </Button>
            </footer>
          </div>
        </div>
      )}

      {/* Destructive Action Confirmation Dialog */}
      {confirmCancelAppt && (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-black/50 p-4">
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Confirm cancel appointment"
            className="w-full max-w-sm rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-lg)] p-4 space-y-3 text-xs"
          >
            <div className="flex items-start gap-2.5">
              <span className="p-2 rounded-full bg-[var(--uie-danger-soft)] text-[var(--uie-danger)] shrink-0">
                <AlertTriangle className="w-4 h-4" />
              </span>
              <div>
                <h4 className="text-sm font-bold text-[var(--uie-text-primary)]">
                  Cancel {confirmCancelAppt.token}?
                </h4>
                <p className="text-[var(--uie-text-secondary)] mt-1">
                  Remove appointment for <strong>{confirmCancelAppt.patientName}</strong> on{' '}
                  {confirmCancelAppt.date} ({confirmCancelAppt.slot}) and release the slot back to inventory.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--uie-border-subtle)]">
              <Button size="xs" variant="outline" intent="neutral" onClick={() => setConfirmCancelAppt(null)}>
                Keep Booking
              </Button>
              <Button
                size="xs"
                variant="solid"
                intent="danger"
                onClick={() => {
                  onDeleteAppointment(confirmCancelAppt.id);
                  onNotify?.(`Cancelled ${confirmCancelAppt.token}`);
                  setConfirmCancelAppt(null);
                }}
              >
                Confirm Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

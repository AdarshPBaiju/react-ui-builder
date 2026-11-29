import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  MapPin,
  Moon,
  Stethoscope,
  Sun,
  Sunset,
  User,
  UserCheck,
} from 'lucide-react';
import { Badge } from '../../react/primitives/BadgeAvatar';
import { Button, EngineButton } from '../../react/primitives/Button';
import { EngineInput, EngineTextarea } from '../../react/primitives/EngineInput';
import { StyledSelect } from '../../react/primitives/StyledSelect';
import { useI18n } from '../../react/hooks/useI18n';

export type VisitTypeOption = 'Scheduled' | 'Walk-in' | 'Emergency';
export type ResourceKindOption = 'Practitioner' | 'Location' | 'Healthcare service';
export type DayPeriodFilter = 'all' | 'morning' | 'afternoon' | 'evening';

export interface SchedulerSubjectOption {
  id: string;
  name: string;
  code: string;
  phone?: string;
  ageSex?: string;
  gender?: string;
  maritalStatus?: string;
  bloodGroup?: string;
}

export interface SchedulerResourceOption {
  id: string;
  name: string;
  kind: ResourceKindOption;
  dept: string;
  roleLabel?: string;
}

export interface SchedulerSlotSpec {
  id: string;
  label: string;
  period: Exclude<DayPeriodFilter, 'all'>;
  available: number;
}

export interface BookingSubmitPayload {
  visitType: VisitTypeOption;
  resourceType: ResourceKindOption;
  subject: SchedulerSubjectOption;
  dept: string;
  resource: SchedulerResourceOption;
  date: string; // YYYY-MM-DD
  slot: SchedulerSlotSpec;
  reason: string;
  referredBy: string;
}

export interface BookingSchedulerProps {
  title?: string;
  backLabel?: string;
  onBack?: () => void;
  onCancel?: () => void;
  onSubmit: (payload: BookingSubmitPayload) => void;
  subjects: SchedulerSubjectOption[];
  departments: string[];
  resources: SchedulerResourceOption[];
  initialDate?: string; // YYYY-MM-DD
  initialSubjectId?: string;
  reasonPresets?: string[];
  bookedCountsByDate?: Record<string, number>;
  /** Exact count already booked per `${date}|${slotLabel}` so live slot capacities deduct dynamically */
  bookedSlotCounts?: Record<string, number>;
}

const DEFAULT_SLOTS: SchedulerSlotSpec[] = [
  { id: 'm1', label: '9:00 AM - 9:20 AM', period: 'morning', available: 3 },
  { id: 'm2', label: '9:20 AM - 9:40 AM', period: 'morning', available: 3 },
  { id: 'm3', label: '9:40 AM - 10:00 AM', period: 'morning', available: 3 },
  { id: 'm4', label: '10:00 AM - 10:20 AM', period: 'morning', available: 3 },
  { id: 'm5', label: '10:20 AM - 10:40 AM', period: 'morning', available: 3 },
  { id: 'm6', label: '10:40 AM - 11:00 AM', period: 'morning', available: 3 },
  { id: 'm7', label: '11:00 AM - 11:20 AM', period: 'morning', available: 3 },
  { id: 'm8', label: '11:20 AM - 11:40 AM', period: 'morning', available: 3 },
  { id: 'm9', label: '11:40 AM - 12:00 PM', period: 'morning', available: 3 },
  { id: 'a1', label: '2:00 PM - 2:20 PM', period: 'afternoon', available: 3 },
  { id: 'a2', label: '2:20 PM - 2:40 PM', period: 'afternoon', available: 3 },
  { id: 'a3', label: '2:40 PM - 3:00 PM', period: 'afternoon', available: 3 },
  { id: 'a4', label: '3:00 PM - 3:20 PM', period: 'afternoon', available: 3 },
  { id: 'a5', label: '3:20 PM - 3:40 PM', period: 'afternoon', available: 3 },
  { id: 'a6', label: '3:40 PM - 4:00 PM', period: 'afternoon', available: 3 },
  { id: 'e1', label: '4:00 PM - 4:20 PM', period: 'evening', available: 3 },
  { id: 'e2', label: '4:20 PM - 4:40 PM', period: 'evening', available: 3 },
  { id: 'e3', label: '4:40 PM - 5:00 PM', period: 'evening', available: 3 },
];

const VISIT_TYPE_INFO: Record<VisitTypeOption, { desc: string; icon: React.ReactNode }> = {
  Scheduled: {
    desc: 'Normal booking — pick date and slot, then issue a token.',
    icon: <CalendarCheck className="w-3.5 h-3.5" />,
  },
  'Walk-in': {
    desc: 'Same-day front-desk intake — assign immediate next available queue token.',
    icon: <User className="w-3.5 h-3.5" />,
  },
  Emergency: {
    desc: 'Priority triage override — bypasses standard slot limits for STAT care.',
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
  },
};

const WEEKDAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatReadableDate(iso: string): string {
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3) return iso;
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const weekday = WEEKDAY_LABELS[d.getUTCDay()];
  const mon = MONTH_NAMES[d.getUTCMonth()].slice(0, 3).toUpperCase();
  return `${weekday}, ${mon} ${parts[2]}`;
}

/**
 * Schema-driven 3-column Booking & Slot Scheduler engine plugin:
 * Left: Visit/Resource details & Subject selector; Center: Monthly availability calendar;
 * Right: Selected resource & period-grouped time slots with sticky booking action bar.
 */
export const BookingScheduler: React.FC<BookingSchedulerProps> = ({
  title = 'Book Appointment',
  backLabel = 'Back to Appointments List',
  onBack,
  onCancel,
  onSubmit,
  subjects,
  departments,
  resources,
  initialDate = '2026-11-30',
  initialSubjectId,
  reasonPresets = ['Follow-up', 'General Consultation', 'Prescription Refill', 'Lab Results'],
  bookedCountsByDate = {},
  bookedSlotCounts = {},
}) => {
  const { t } = useI18n();
  const [visitType, setVisitType] = useState<VisitTypeOption>('Scheduled');
  const [resourceType, setResourceType] = useState<ResourceKindOption>('Practitioner');
  const [subjectId, setSubjectId] = useState<string>(initialSubjectId ?? subjects[0]?.id ?? '');
  const [dept, setDept] = useState<string>(departments[0] ?? 'Gynecology');

  const filteredResources = useMemo(() => {
    const byKind = resources.filter((r) => r.kind === resourceType);
    const byDept = byKind.filter((r) => !dept || r.dept === dept);
    return byDept.length > 0 ? byDept : byKind.length > 0 ? byKind : resources;
  }, [resources, resourceType, dept]);

  const [resourceId, setResourceId] = useState<string>(filteredResources[0]?.id ?? '');
  const activeResource =
    filteredResources.find((r) => r.id === resourceId) ?? filteredResources[0] ?? resources[0];

  const [reason, setReason] = useState('');
  const [referredBy, setReferredBy] = useState('');
  const [periodFilter, setPeriodFilter] = useState<DayPeriodFilter>('all');

  const initParts = initialDate.split('-').map(Number);
  const [viewYear, setViewYear] = useState(initParts[0] || 2026);
  const [viewMonth, setViewMonth] = useState((initParts[1] || 11) - 1); // 0-indexed
  const [selectedDate, setSelectedDate] = useState(initialDate);
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);

  const activeSubject = subjects.find((s) => s.id === subjectId) ?? subjects[0];

  const calendarCells = useMemo(() => {
    const firstDow = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
    const prevMonthDays = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();

    const cells: Array<{ iso: string; day: number; inMonth: boolean; availableSlots: number }> = [];
    for (let i = firstDow - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const pm = viewMonth === 0 ? 11 : viewMonth - 1;
      const py = viewMonth === 0 ? viewYear - 1 : viewYear;
      cells.push({
        iso: `${py}-${pad2(pm + 1)}-${pad2(d)}`,
        day: d,
        inMonth: false,
        availableSlots: 0,
      });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${viewYear}-${pad2(viewMonth + 1)}-${pad2(d)}`;
      const used = bookedCountsByDate[iso] ?? 0;
      const slots = Math.max(2, 18 - (used % 12));
      cells.push({ iso, day: d, inMonth: true, availableSlots: slots });
    }
    const rem = cells.length % 7;
    if (rem > 0) {
      const needed = 7 - rem;
      const nm = viewMonth === 11 ? 0 : viewMonth + 1;
      const ny = viewMonth === 11 ? viewYear + 1 : viewYear;
      for (let d = 1; d <= needed; d++) {
        cells.push({
          iso: `${ny}-${pad2(nm + 1)}-${pad2(d)}`,
          day: d,
          inMonth: false,
          availableSlots: 0,
        });
      }
    }
    return cells;
  }, [viewYear, viewMonth, bookedCountsByDate]);

  const visibleSlots = useMemo(() => {
    const base =
      periodFilter === 'all'
        ? DEFAULT_SLOTS
        : DEFAULT_SLOTS.filter((s) => s.period === periodFilter);
    return base.map((s) => {
      const taken = bookedSlotCounts[`${selectedDate}|${s.label}`] ?? 0;
      const remaining = Math.max(0, s.available - taken);
      return { ...s, available: remaining };
    });
  }, [periodFilter, bookedSlotCounts, selectedDate]);

  const selectedSlot = visibleSlots.find((s) => s.id === selectedSlotId) ?? null;
  const totalAvailableCapacity = visibleSlots.reduce((acc, s) => acc + s.available, 0);
  const canBook = Boolean(activeSubject && activeResource && selectedDate && selectedSlot && selectedSlot.available > 0);

  const shiftMonth = (delta: -1 | 1) => {
    const next = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth(next.getUTCMonth());
  };

  const quarter = `Q${Math.floor(viewMonth / 3) + 1}`;
  const initials = activeSubject
    ? activeSubject.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'PT';
  const resInitials = activeResource
    ? activeResource.name
        .replace(/^Dr\.\s*/i, '')
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'PR';

  return (
    <div className="rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-sm)] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)]">
        <h2 className="text-base font-bold text-[var(--uie-text-primary)]">{title}</h2>
        {onBack && (
          <Button
            size="sm"
            variant="outline"
            intent="neutral"
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={onBack}
          >
            {backLabel}
          </Button>
        )}
      </div>

      {/* 3-Column Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-[var(--uie-border-subtle)]">
        {/* Column 1: Booking Metadata Form */}
        <div className="lg:col-span-4 p-4 space-y-3.5 text-xs">
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
              {t('scheduler.visitType')}
            </div>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Visit type">
              {(['Scheduled', 'Walk-in', 'Emergency'] as VisitTypeOption[]).map((vt) => {
                const active = visitType === vt;
                return (
                  <EngineButton
                    key={vt}
                    role="radio"
                    aria-checked={active}
                    onClick={() => setVisitType(vt)}
                    className={`h-8 px-2 inline-flex items-center justify-center gap-1.5 rounded-[var(--uie-radius-sm)] border text-[11px] transition-colors ${
                      active
                        ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                        : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                    }`}
                  >
                    {VISIT_TYPE_INFO[vt].icon}
                    <span className="truncate">{vt}</span>
                  </EngineButton>
                );
              })}
            </div>
            <div className="px-2.5 py-1.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)] text-[11px] text-[var(--uie-text-secondary)]">
              {VISIT_TYPE_INFO[visitType].desc}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
              {t('scheduler.resourceType')}
            </div>
            <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Resource type">
              {(['Practitioner', 'Location', 'Healthcare service'] as ResourceKindOption[]).map((rk) => {
                const active = resourceType === rk;
                const rkIcon =
                  rk === 'Practitioner' ? (
                    <User className="w-3.5 h-3.5 shrink-0" />
                  ) : rk === 'Location' ? (
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Stethoscope className="w-3.5 h-3.5 shrink-0" />
                  );
                return (
                  <EngineButton
                    key={rk}
                    role="radio"
                    aria-checked={active}
                    onClick={() => setResourceType(rk)}
                    className={`h-8 px-2 inline-flex items-center justify-center gap-1 rounded-[var(--uie-radius-sm)] border text-[11px] transition-colors ${
                      active
                        ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                        : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                    }`}
                  >
                    {rkIcon}
                    <span className="truncate">{rk === 'Healthcare service' ? 'Service' : rk}</span>
                  </EngineButton>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
                Patient <span className="text-[var(--uie-danger)]">*</span>
              </span>
              <span className="text-[10px] text-[var(--uie-text-muted)]">Switch patient</span>
            </div>
            <StyledSelect
              ariaLabel="Select Patient"
              searchable
              size="sm"
              value={subjectId}
              onChange={(v) => setSubjectId(v)}
              options={subjects.map((s) => ({
                value: s.id,
                label: `${s.name} (${s.code})`,
                description: s.phone ? `Phone: ${s.phone}` : undefined,
              }))}
            />
            {activeSubject && (
              <div className="p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-bold font-mono text-xs flex items-center justify-center shrink-0">
                  {initials}
                </span>
                <div className="min-w-0 leading-tight">
                  <div className="font-semibold text-[var(--uie-text-primary)] truncate">
                    {activeSubject.name}
                  </div>
                  <div className="text-[10px] font-mono text-[var(--uie-text-muted)] truncate mt-0.5">
                    Patient ID: <strong>{activeSubject.code}</strong> · Phone: {activeSubject.phone ?? '—'} ·{' '}
                    {activeSubject.ageSex ?? '—'}
                  </div>
                  <div className="text-[10px] text-[var(--uie-text-muted)] mt-0.5">
                    This patient is ready for booking.
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
                Department
              </label>
              <span className="text-[10px] text-[var(--uie-text-muted)]">Optional</span>
            </div>
            <StyledSelect
              ariaLabel="Department"
              searchable
              size="sm"
              value={dept}
              onChange={(v) => setDept(v)}
              options={departments.map((d) => ({ value: d, label: d }))}
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)] block">
              {resourceType === 'Practitioner' ? 'Practitioner / Provider' : resourceType}{' '}
              <span className="text-[var(--uie-danger)]">*</span>
            </label>
            <StyledSelect
              ariaLabel="Practitioner or resource"
              searchable
              size="sm"
              leadingIcon={<User className="w-3.5 h-3.5" />}
              value={activeResource?.id ?? ''}
              onChange={(v) => setResourceId(v)}
              options={filteredResources.map((r) => ({ value: r.id, label: r.name }))}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
                Reason for Visit
              </label>
              <span className="text-[10px] text-[var(--uie-text-muted)]">Optional</span>
            </div>
            <EngineTextarea
              size="sm"
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Type clinical notes or reason for appointment visit…"
              className="text-xs resize-none min-h-[58px]"
            />
            <div className="flex flex-wrap gap-1.5">
              {reasonPresets.map((preset) => (
                <EngineButton
                  key={preset}
                  onClick={() => setReason((cur) => (cur === preset ? '' : preset))}
                  className={`px-2 py-0.5 rounded-[var(--uie-radius-sm)] border text-[11px] transition-colors ${
                    reason === preset
                      ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                      : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'
                  }`}
                >
                  {preset}
                </EngineButton>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
                Referred By
              </label>
              <span className="text-[10px] text-[var(--uie-text-muted)]">Optional</span>
            </div>
            <EngineInput
              size="sm"
              type="text"
              clearable
              onClear={() => setReferredBy('')}
              value={referredBy}
              onChange={(e) => setReferredBy(e.target.value)}
              placeholder="Clinic or doctor name…"
              className="text-xs"
            />
          </div>

          <div className="pt-1 flex items-center gap-1.5 text-[11px] text-[var(--uie-text-muted)]">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Appointments are booked according to the selected resource schedule.</span>
          </div>
        </div>

        {/* Column 2: Monthly Date Availability Calendar */}
        <div className="lg:col-span-5 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[var(--uie-text-primary)]">
                    {MONTH_NAMES[viewMonth]} {viewYear}
                  </span>
                  <Badge tone="neutral">{quarter}</Badge>
                </div>
                <div className="text-[11px] text-[var(--uie-text-muted)]">
                  Select a date to display available slots
                </div>
              </div>
              <div className="inline-flex items-center gap-1">
                <EngineButton
                  aria-label="Previous month"
                  onClick={() => shiftMonth(-1)}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </EngineButton>
                <EngineButton
                  onClick={() => {
                    const p = initialDate.split('-').map(Number);
                    setViewYear(p[0] || 2026);
                    setViewMonth((p[1] || 11) - 1);
                    setSelectedDate(initialDate);
                  }}
                  className="h-7 px-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-xs font-medium text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]"
                >
                  Today
                </EngineButton>
                <EngineButton
                  aria-label="Next month"
                  onClick={() => shiftMonth(1)}
                  className="h-7 w-7 inline-flex items-center justify-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </EngineButton>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {WEEKDAY_LABELS.map((w) => (
                <div
                  key={w}
                  className="py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]"
                >
                  {w}
                </div>
              ))}
              {calendarCells.map((cell) => {
                const isSelected = selectedDate === cell.iso;
                return (
                  <EngineButton
                    key={cell.iso}
                    aria-label={`Select date ${cell.iso}`}
                    aria-pressed={isSelected}
                    disabled={!cell.inMonth}
                    onClick={() => {
                      setSelectedDate(cell.iso);
                      setSelectedSlotId(null);
                    }}
                    className={`min-h-[54px] p-1.5 rounded-[var(--uie-radius-sm)] flex flex-col items-center justify-center gap-0.5 text-xs transition-colors ${
                      !cell.inMonth
                        ? 'opacity-30 !cursor-default text-[var(--uie-text-muted)]'
                        : isSelected
                          ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-bold shadow-[var(--uie-shadow-sm)]'
                          : 'bg-[var(--uie-bg-surface)] border border-transparent hover:border-[var(--uie-border-default)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-primary)]'
                    }`}
                  >
                    <span>{cell.day}</span>
                    {cell.inMonth && (
                      <span
                        className={`text-[9px] font-mono ${
                          isSelected ? 'text-[var(--uie-on-accent)]/90' : 'text-[var(--uie-success)]'
                        }`}
                      >
                        {cell.availableSlots} slots
                      </span>
                    )}
                  </EngineButton>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--uie-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[10px]">
            <div className="flex items-center gap-3 text-[var(--uie-text-muted)]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[var(--uie-accent-primary)]" /> Selected
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[var(--uie-success)]" /> Slots Available
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[var(--uie-warning)]" /> Booked / leave
              </span>
            </div>

            <div className="inline-flex items-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] p-0.5 gap-0.5">
              {(
                [
                  { id: 'all', label: 'All Day' },
                  { id: 'morning', label: 'Morning' },
                  { id: 'afternoon', label: 'Afternoon' },
                  { id: 'evening', label: 'Evening' },
                ] as const
              ).map((p) => (
                <EngineButton
                  key={p.id}
                  onClick={() => setPeriodFilter(p.id)}
                  className={`px-2 py-0.5 rounded-[calc(var(--uie-radius-sm)-2px)] text-[10px] transition-colors ${
                    periodFilter === p.id
                      ? 'bg-[var(--uie-bg-surface)] font-semibold text-[var(--uie-text-primary)] shadow-xs'
                      : 'text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)]'
                  }`}
                >
                  {p.label}
                </EngineButton>
              ))}
            </div>
          </div>
        </div>

        {/* Column 3: Resource Banner + Period-Grouped Time Slots */}
        <div className="lg:col-span-3 p-4 space-y-3.5 text-xs">
          {activeResource && (
            <div className="p-3 rounded-[var(--uie-radius-sm)] border border-[var(--uie-accent-primary)]/40 bg-[var(--uie-accent-soft)]/50 space-y-1.5">
              <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--uie-accent-primary)]">
                <UserCheck className="w-3 h-3" />
                <span>Selected {activeResource.kind}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-full bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-bold font-mono text-xs flex items-center justify-center shrink-0">
                  {resInitials}
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-[var(--uie-text-primary)] truncate">
                    {activeResource.name}
                  </div>
                  <div className="text-[10px] text-[var(--uie-text-secondary)] truncate">
                    {activeResource.roleLabel ?? activeResource.kind} · {activeResource.dept}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-primary)]">
              Slots for {formatReadableDate(selectedDate)}
            </span>
            <Badge tone="success">{totalAvailableCapacity} Available</Badge>
          </div>

          <div className="uie-scroll-thin max-h-[420px] overflow-y-auto space-y-3 pr-1">
            {(
              [
                { id: 'morning', label: 'Morning Slots', icon: <Sun className="w-3 h-3 text-[var(--uie-warning)]" /> },
                { id: 'afternoon', label: 'Afternoon Slots', icon: <Sunset className="w-3 h-3 text-[var(--uie-accent-primary)]" /> },
                { id: 'evening', label: 'Evening Slots', icon: <Moon className="w-3 h-3 text-[var(--uie-info)]" /> },
              ] as const
            ).map((grp) => {
              const items = visibleSlots.filter((s) => s.period === grp.id);
              if (items.length === 0) return null;
              return (
                <div key={grp.id} className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--uie-text-secondary)]">
                    {grp.icon}
                    <span>{grp.label}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {items.map((slot) => {
                      const active = selectedSlotId === slot.id;
                      const isFull = slot.available <= 0;
                      const lowCap = slot.available === 1;
                      return (
                        <EngineButton
                          key={slot.id}
                          aria-pressed={active}
                          disabled={isFull}
                          onClick={() => setSelectedSlotId(active ? null : slot.id)}
                          className={`px-2 py-1.5 rounded-[var(--uie-radius-sm)] border text-center transition-colors ${
                            isFull
                              ? 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)] opacity-55'
                              : active
                                ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] shadow-sm'
                                : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-primary)]'
                          }`}
                        >
                          <div className="text-[11px] font-semibold tabular-nums flex items-center justify-center gap-1">
                            <Clock className="w-2.5 h-2.5 shrink-0 opacity-75" />
                            <span className="truncate">{slot.label}</span>
                          </div>
                          <div
                            className={`text-[9.5px] font-mono tabular-nums mt-0.5 ${
                              isFull
                                ? 'text-[var(--uie-danger)]'
                                : active
                                  ? 'text-[var(--uie-on-accent)]/90'
                                  : lowCap
                                    ? 'text-[var(--uie-warning)]'
                                    : 'text-[var(--uie-success)]'
                            }`}
                          >
                            {isFull ? 'Full' : `${slot.available} available`}
                          </div>
                        </EngineButton>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom Readiness + Submit Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/70 text-xs">
        <div className="flex items-center gap-2 text-[var(--uie-text-secondary)]">
          <span
            className={`w-2 h-2 rounded-full ${
              canBook ? 'bg-[var(--uie-success)]' : 'bg-[var(--uie-warning)]'
            }`}
          />
          <span>
            {canBook && selectedSlot
              ? `Ready: ${activeSubject.name} • ${activeResource.name} • ${selectedDate} (${selectedSlot.label})`
              : 'Select a patient, resource, date, and slot to continue.'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onCancel && (
            <Button size="sm" variant="outline" intent="neutral" onClick={onCancel}>
              {t('scheduler.cancel')}
            </Button>
          )}
          <Button
            size="sm"
            variant="solid"
            intent="primary"
            disabled={!canBook}
            leftIcon={<Check className="w-3.5 h-3.5" />}
            onClick={() => {
              if (!canBook || !selectedSlot) return;
              onSubmit({
                visitType,
                resourceType,
                subject: activeSubject,
                dept,
                resource: activeResource,
                date: selectedDate,
                slot: selectedSlot,
                reason,
                referredBy,
              });
            }}
          >
            {t('scheduler.book')}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default BookingScheduler;

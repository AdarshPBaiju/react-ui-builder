import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  FileText,
  FlaskConical,
  HeartPulse,
  History,
  Lock,
  Pill,
  Plus,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Tag,
  Ticket,
  UserCheck,
  X,
} from 'lucide-react';
import { readUrlQueryParam, updateUrlQueryParams } from '../../../ui-engine/core/engines/table-engine/url-params';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button, EngineButton } from '../../../ui-engine/react/primitives/Button';
import { EngineCheckbox, EngineInput, EngineTextarea } from '../../../ui-engine/react/primitives/EngineInput';
import type { AppointmentRecord, InvoiceRecord, PatientRecord } from '../types';

type ClinicalTabId =
  | 'overview'
  | 'problems'
  | 'allergies'
  | 'medications'
  | 'observations'
  | 'reports'
  | 'vitals'
  | 'notes'
  | 'timeline'
  | 'encounters'
  | 'appointments'
  | 'files';

type SidebarSectionId = 'clinical' | 'administrative' | 'consents';

const CLINICAL_TABS: Array<{ id: ClinicalTabId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'problems', label: 'Problem List' },
  { id: 'allergies', label: 'Allergies' },
  { id: 'medications', label: 'Medications' },
  { id: 'observations', label: 'Observations' },
  { id: 'reports', label: 'Reports' },
  { id: 'vitals', label: 'Vitals' },
  { id: 'notes', label: 'Notes' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'encounters', label: 'Encounters' },
  { id: 'appointments', label: 'Appointments' },
  { id: 'files', label: 'Files' },
];

const VISIT_STAGES = ['Patient', 'Book', 'Appt. Pay', 'Encounter', 'Vitals', 'Consult'] as const;

export const PatientDetailView: React.FC<{
  patient: PatientRecord;
  privacyMask: boolean;
  appointments?: AppointmentRecord[];
  relatedInvoice?: InvoiceRecord;
  onPlaceOrder: (patientId: string, label: string) => void;
  onScheduleAppointment?: () => void;
  onOpenInvoiceDetail?: (invoiceId: string) => void;
  onNotify?: (msg: string) => void;
  onBack: () => void;
}> = ({
  patient,
  privacyMask,
  appointments = [],
  relatedInvoice,
  onPlaceOrder,
  onScheduleAppointment,
  onOpenInvoiceDetail,
  onNotify,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<ClinicalTabId>(() => {
    const t = readUrlQueryParam('detailTab') as ClinicalTabId | null;
    return CLINICAL_TABS.some((c) => c.id === t) ? (t as ClinicalTabId) : 'overview';
  });
  const [sidebarSection, setSidebarSection] = useState<SidebarSectionId>('clinical');
  const [visitStepIdx, setVisitStepIdx] = useState<number>(5);
  const [orderDraft, setOrderDraft] = useState('');
  const [tags, setTags] = useState<string[]>(() =>
    patient.status === 'critical' ? ['STAT Telemetry', 'High Acuity'] : ['Inpatient Active']
  );
  const [addingTag, setAddingTag] = useState(false);
  const [tagDraft, setTagDraft] = useState('');
  const [tokens, setTokens] = useState<Array<{ code: string; desk: string; time: string }>>([]);
  const [problems, setProblems] = useState<Array<{ title: string; status: string; since: string }>>(() => [
    { title: patient.dx, status: 'Active', since: 'Nov 26, 2026' },
  ]);
  const [problemDraft, setProblemDraft] = useState('');
  const [allergies, setAllergies] = useState<string[]>(() => patient.allergies);
  const [allergyDraft, setAllergyDraft] = useState('');
  const [notes, setNotes] = useState<Array<{ id: string; author: string; time: string; text: string }>>(() => [
    {
      id: 'n1',
      author: patient.doc,
      time: 'Today, 09:40 AM',
      text: `Evaluated on morning rounds (${patient.bed}). Continue monitoring ${patient.dx}.`,
    },
  ]);
  const [noteDraft, setNoteDraft] = useState('');
  const [consents, setConsents] = useState({
    hipaa: true,
    treatment: true,
    telehealth: false,
  });

  useEffect(() => {
    updateUrlQueryParams(
      { detailTab: activeTab === 'overview' ? null : activeTab },
      { historyMode: 'replace' }
    );
  }, [activeTab]);

  const blurCls = privacyMask ? 'blur-[5px] select-none transition-[filter]' : '';
  const hasKnownAllergies = allergies.some((a) => !/^nkda$/i.test(a.trim()));

  const sparkSvg = (() => {
    const nums = patient.trend?.length ? patient.trend : [74, 76, 75, 78, 77];
    const max = Math.max(1, ...nums);
    const min = Math.min(...nums);
    const span = Math.max(1, max - min);
    return nums
      .map((n, i) => {
        const x = nums.length <= 1 ? 0 : (i / (nums.length - 1)) * 120;
        const y = 24 - ((n - min) / span) * 20;
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  })();

  const exportEmrJson = () => {
    if (typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function') {
      const blob = new Blob(
        [JSON.stringify({ patient, problems, allergies, notes, tags }, null, 2)],
        { type: 'application/json' }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${patient.mrn}-emr.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
    onNotify?.(`Exported EMR bundle for ${patient.mrn}`);
  };

  return (
    <div className="space-y-4">
      {/* Unified Compact Visit Progress Stepper & Exit Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-sm)] text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {VISIT_STAGES.map((stage, idx) => {
            const done = idx < visitStepIdx;
            const current = idx === visitStepIdx;
            return (
              <React.Fragment key={stage}>
                <EngineButton
                  onClick={() => setVisitStepIdx(idx)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--uie-radius-pill)] text-[11px] font-semibold transition-colors ${
                    current
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] shadow-xs'
                      : done
                        ? 'bg-[var(--uie-success-soft)] text-[var(--uie-success)]'
                        : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)] hover:text-[var(--uie-text-primary)]'
                  }`}
                >
                  {done && <Check className="w-3 h-3" />}
                  <span>{stage}</span>
                </EngineButton>
                {idx < VISIT_STAGES.length - 1 && (
                  <span className="w-4 h-[1px] bg-[var(--uie-border-default)] hidden sm:inline-block" />
                )}
              </React.Fragment>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="xs"
            variant="solid"
            intent="primary"
            onClick={() => {
              const next = (visitStepIdx + 1) % VISIT_STAGES.length;
              setVisitStepIdx(next);
              onNotify?.(`Visit stage advanced to ${VISIT_STAGES[next]}`);
            }}
          >
            Continue Visit
          </Button>
          <Button
            size="xs"
            variant="outline"
            intent="neutral"
            leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
            onClick={onBack}
          >
            Back to Roster
          </Button>
        </div>
      </div>

      {/* Main 12-Col Patient Workspace + Sticky Context Rail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-9 space-y-4">
          {/* Identity Banner + Queue Tokens Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 p-4 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-sm)] space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-12 h-12 rounded-[var(--uie-radius-md)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-mono font-bold text-base flex items-center justify-center shrink-0">
                    {patient.initials}
                  </span>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className={`text-base font-bold text-[var(--uie-text-primary)] ${blurCls}`}>
                        {patient.name}
                      </h2>
                      <Badge
                        tone={
                          patient.status === 'critical'
                            ? 'danger'
                            : patient.status === 'observation'
                              ? 'warning'
                              : patient.status === 'discharge'
                                ? 'neutral'
                                : 'success'
                        }
                      >
                        {patient.statusLabel}
                      </Badge>
                    </div>
                    <div className={`text-xs text-[var(--uie-text-secondary)] font-mono ${blurCls}`}>
                      {patient.mrn} · {patient.ageSex} · {patient.dept} · {patient.bed}
                    </div>
                  </div>
                </div>
              </div>

              {/* Interactive Clinical Tags */}
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[var(--uie-border-subtle)] text-[11px]">
                {tags.map((tg) => (
                  <span
                    key={tg}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-default)] font-medium text-[var(--uie-text-primary)]"
                  >
                    <Tag className="w-3 h-3 text-[var(--uie-accent-primary)]" />
                    <span>{tg}</span>
                    <EngineButton
                      aria-label={`Remove tag ${tg}`}
                      onClick={() => setTags((prev) => prev.filter((x) => x !== tg))}
                      className="text-[var(--uie-text-muted)] hover:text-[var(--uie-danger)]"
                    >
                      <X className="w-3 h-3" />
                    </EngineButton>
                  </span>
                ))}
                {addingTag ? (
                  <form
                    className="inline-flex items-center gap-1"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const v = tagDraft.trim();
                      if (v && !tags.includes(v)) setTags((prev) => [...prev, v]);
                      setTagDraft('');
                      setAddingTag(false);
                    }}
                  >
                    <EngineInput
                      size="xs"
                      type="text"
                      value={tagDraft}
                      onChange={(e) => setTagDraft(e.target.value)}
                      placeholder="Tag name…"
                      wrapperClassName="!w-28"
                      className="text-[11px]"
                    />
                    <Button size="xs" type="submit">
                      Add
                    </Button>
                  </form>
                ) : (
                  <EngineButton
                    onClick={() => setAddingTag(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-dashed border-[var(--uie-border-default)] text-[var(--uie-text-muted)] hover:text-[var(--uie-accent-primary)] hover:border-[var(--uie-accent-primary)]"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Tag</span>
                  </EngineButton>
                )}
              </div>
            </div>

            {/* Live Queue Tokens Card */}
            <div className="lg:col-span-4 p-4 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-sm)] flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[var(--uie-text-primary)] inline-flex items-center gap-1.5">
                  <span>Tokens</span>
                  <Badge tone="neutral">{tokens.length}</Badge>
                </span>
                <span className="px-2 py-0.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] text-[10px] font-mono text-[var(--uie-text-secondary)]">
                  Today (Nov 28, 2026)
                </span>
              </div>

              {tokens.length === 0 ? (
                <div className="text-center py-1 space-y-1">
                  <Ticket className="w-5 h-5 mx-auto text-[var(--uie-text-muted)]" />
                  <div className="text-xs font-semibold text-[var(--uie-text-primary)]">No active token</div>
                  <div className="text-[10px] text-[var(--uie-text-muted)]">
                    Issue a priority OPD / diagnostic queue token now.
                  </div>
                </div>
              ) : (
                <div className="space-y-1 max-h-20 overflow-y-auto uie-scroll-thin">
                  {tokens.map((tk) => (
                    <div
                      key={tk.code}
                      className="flex items-center justify-between px-2 py-1 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-soft)] text-[11px]"
                    >
                      <span className="font-mono font-bold text-[var(--uie-accent-primary)]">{tk.code}</span>
                      <span className="text-[var(--uie-text-secondary)] truncate">{tk.desk}</span>
                    </div>
                  ))}
                </div>
              )}

              <Button
                size="xs"
                variant="outline"
                intent="primary"
                leftIcon={<Ticket className="w-3.5 h-3.5" />}
                onClick={() => {
                  const code = `TKN-${String(401 + tokens.length)}`;
                  setTokens((prev) => [{ code, desk: `${patient.dept} Desk`, time: 'Now' }, ...prev]);
                  onNotify?.(`Generated queue token ${code}`);
                }}
              >
                Generate Token
              </Button>
            </div>
          </div>

          {/* 4 Quick Launch Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] flex flex-col justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-[var(--uie-radius-sm)] bg-[var(--uie-warning-soft)] text-[var(--uie-warning)] inline-flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4" />
                </span>
                <div>
                  <div className="font-bold text-[var(--uie-text-primary)]">Encounter</div>
                  <div className="text-[10px] text-[var(--uie-text-muted)]">Clinical records &amp; visits</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <Button size="xs" variant="outline" intent="neutral" onClick={() => setActiveTab('notes')}>
                  + Create
                </Button>
                <Button size="xs" variant="ghost" intent="neutral" onClick={() => setActiveTab('encounters')}>
                  View All
                </Button>
              </div>
            </div>

            <EngineButton
              onClick={() => setActiveTab('problems')}
              className="p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] text-left flex items-center gap-3 transition-colors"
            >
              <span className="w-9 h-9 rounded-[var(--uie-radius-sm)] bg-[var(--uie-info-soft)] text-[var(--uie-info)] inline-flex items-center justify-center shrink-0">
                <ClipboardList className="w-4 h-4" />
              </span>
              <div>
                <div className="font-bold text-[var(--uie-text-primary)]">Problem List</div>
                <div className="text-[10px] text-[var(--uie-text-muted)]">
                  {problems.length} active diagnos{problems.length === 1 ? 'is' : 'es'}
                </div>
              </div>
            </EngineButton>

            <EngineButton
              onClick={() => {
                if (onScheduleAppointment) onScheduleAppointment();
                else setActiveTab('appointments');
              }}
              className="p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-accent-primary)]/45 bg-[var(--uie-accent-soft)]/35 hover:border-[var(--uie-accent-primary)] text-left flex items-center gap-3 transition-colors"
            >
              <span className="w-9 h-9 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] inline-flex items-center justify-center shrink-0">
                <Stethoscope className="w-4 h-4" />
              </span>
              <div>
                <div className="font-bold text-[var(--uie-text-primary)]">Schedule Appointment</div>
                <div className="text-[10px] text-[var(--uie-text-secondary)]">Book next visit</div>
              </div>
            </EngineButton>

            <EngineButton
              onClick={() => {
                if (relatedInvoice && onOpenInvoiceDetail) onOpenInvoiceDetail(relatedInvoice.id);
                else setSidebarSection('administrative');
              }}
              className="p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] text-left flex items-center gap-3 transition-colors"
            >
              <span className="w-9 h-9 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] inline-flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </span>
              <div>
                <div className="font-bold text-[var(--uie-text-primary)]">View Accounts</div>
                <div className="text-[10px] text-[var(--uie-text-muted)]">Billing &amp; Ledger</div>
              </div>
            </EngineButton>
          </div>

          {/* Right Context Panel Switcher when Administrative or Consents selected */}
          {sidebarSection === 'administrative' ? (
            <Card
              title="Administrative Profile & Coverage"
              subtitle={`MRN ${patient.mrn} • Registration & Payer Metadata`}
              headerActions={
                <Button size="xs" variant="soft" onClick={() => setSidebarSection('clinical')}>
                  Return to Clinical Home
                </Button>
              }
            >
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                {[
                  { label: 'Full Legal Name', value: patient.name },
                  { label: 'Primary Ward / Bed', value: patient.bed },
                  { label: 'Department Unit', value: patient.dept },
                  { label: 'Attending Physician', value: patient.doc },
                  { label: 'Coverage Pool', value: relatedInvoice?.customer ?? 'Corporate TPA Tier A' },
                  { label: 'Account Status', value: relatedInvoice?.status?.toUpperCase() ?? 'VERIFIED' },
                ].map((f) => (
                  <div
                    key={f.label}
                    className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
                  >
                    <dt className="text-[10px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)]">
                      {f.label}
                    </dt>
                    <dd className={`font-semibold text-[var(--uie-text-primary)] mt-1 ${blurCls}`}>{f.value}</dd>
                  </div>
                ))}
              </dl>
            </Card>
          ) : sidebarSection === 'consents' ? (
            <Card
              title="Patient Consents & Privacy Directives"
              subtitle="Signed clinical authorizations and telehealth permissions."
              headerActions={
                <Button size="xs" variant="soft" onClick={() => setSidebarSection('clinical')}>
                  Return to Clinical Home
                </Button>
              }
            >
              <div className="space-y-2 text-xs">
                {(
                  [
                    { key: 'hipaa', label: 'HIPAA Notice of Privacy Practices (Signed Admission)' },
                    { key: 'treatment', label: 'General Inpatient & Procedural Care Consent' },
                    { key: 'telehealth', label: 'Remote Telehealth Video Consultation Authorization' },
                  ] as const
                ).map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between p-3 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]"
                  >
                    <EngineCheckbox
                      checked={consents[item.key]}
                      onChange={() => setConsents((c) => ({ ...c, [item.key]: !c[item.key] }))}
                      label={<span className="font-medium text-[var(--uie-text-primary)]">{item.label}</span>}
                      className="w-full"
                    />
                  </div>
                ))}
              </div>
            </Card>
          ) : (
            <>
              {/* Horizontally Scrollable Clinical Navigation Tabs */}
              <div className="border-b border-[var(--uie-border-default)] overflow-x-auto uie-scroll-thin">
                <div role="tablist" aria-label="Patient clinical tabs" className="inline-flex items-center gap-1 min-w-max">
                  {CLINICAL_TABS.map((t) => {
                    const active = activeTab === t.id;
                    return (
                      <EngineButton
                        key={t.id}
                        role="tab"
                        aria-selected={active}
                        onClick={() => setActiveTab(t.id)}
                        className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors whitespace-nowrap ${
                          active
                            ? 'border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)] font-semibold'
                            : 'border-transparent text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                        }`}
                      >
                        {t.label}
                      </EngineButton>
                    );
                  })}
                </div>
              </div>

              {/* Tab Content: Overview */}
              {activeTab === 'overview' && (
                <div className="space-y-4">
                  {/* 4 Clinical Metrics Strip */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <EngineButton
                      onClick={() => setActiveTab('allergies')}
                      className="text-left p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-success)]/45 bg-[var(--uie-success-soft)]/25 hover:border-[var(--uie-success)] transition-colors"
                    >
                      <div className="text-base font-extrabold text-[var(--uie-text-primary)]">
                        {hasKnownAllergies ? `${allergies.length} Known` : 'None'}
                      </div>
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--uie-text-muted)] mt-0.5">
                        {hasKnownAllergies ? 'Active Allergies' : 'No Known Allergies'}
                      </div>
                    </EngineButton>

                    <EngineButton
                      onClick={() => setActiveTab('problems')}
                      className="text-left p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-info)]/45 bg-[var(--uie-info-soft)]/25 hover:border-[var(--uie-info)] transition-colors"
                    >
                      <div className="text-base font-extrabold font-mono tabular-nums text-[var(--uie-text-primary)]">
                        {problems.length}
                      </div>
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--uie-text-muted)] mt-0.5">
                        Active Problems
                      </div>
                    </EngineButton>

                    <EngineButton
                      onClick={() => setActiveTab('problems')}
                      className="text-left p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-success)]/45 bg-[var(--uie-success-soft)]/25 hover:border-[var(--uie-success)] transition-colors"
                    >
                      <div className="text-base font-extrabold font-mono tabular-nums text-[var(--uie-text-primary)]">
                        {patient.status === 'critical' ? 2 : 1}
                      </div>
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--uie-text-muted)] mt-0.5">
                        Chronic Conditions
                      </div>
                    </EngineButton>

                    <EngineButton
                      onClick={() => setActiveTab('medications')}
                      className="text-left p-3.5 rounded-[var(--uie-radius-md)] border border-[var(--uie-accent-primary)]/40 bg-[var(--uie-accent-soft)]/25 hover:border-[var(--uie-accent-primary)] transition-colors"
                    >
                      <div className="text-base font-extrabold font-mono tabular-nums text-[var(--uie-text-primary)]">
                        {patient.meds.length}
                      </div>
                      <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--uie-text-muted)] mt-0.5">
                        Active Medications
                      </div>
                    </EngineButton>
                  </div>

                  {/* 2x2 Structured Clinical Cards */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <Card
                      title="Problem List & Diagnoses"
                      subtitle="Longitudinal medical issues"
                      headerActions={
                        <Button size="xs" variant="outline" intent="neutral" onClick={() => setActiveTab('problems')}>
                          View All ({problems.length}) →
                        </Button>
                      }
                    >
                      <div className="space-y-2 text-xs">
                        {problems.map((pr, idx) => (
                          <div
                            key={`${pr.title}-${idx}`}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
                          >
                            <div>
                              <div className="font-semibold text-[var(--uie-text-primary)]">{pr.title}</div>
                              <div className="text-[10px] text-[var(--uie-text-muted)]">Since {pr.since}</div>
                            </div>
                            <Badge tone="primary">{pr.status}</Badge>
                          </div>
                        ))}
                      </div>
                    </Card>

                    <Card
                      title="Allergies & Intolerances"
                      subtitle="Substances & criticality"
                      headerActions={
                        <Button size="xs" variant="outline" intent="neutral" onClick={() => setActiveTab('allergies')}>
                          View All ({allergies.length}) →
                        </Button>
                      }
                    >
                      <div className="space-y-2 text-xs">
                        {allergies.map((al) => (
                          <div
                            key={al}
                            className="flex items-center justify-between gap-2 p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
                          >
                            <span className="font-semibold text-[var(--uie-text-primary)] inline-flex items-center gap-1.5">
                              <AlertCircle className="w-3.5 h-3.5 text-[var(--uie-danger)]" />
                              {al}
                            </span>
                            <Badge tone={hasKnownAllergies ? 'danger' : 'success'}>
                              {hasKnownAllergies ? 'Verified' : 'None'}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </Card>

                    <Card
                      title="Current Medications (MAR) & CPOE"
                      subtitle="Prescriptions & active orders"
                      headerActions={
                        <Button size="xs" variant="outline" intent="neutral" onClick={() => setActiveTab('medications')}>
                          View All ({patient.meds.length}) →
                        </Button>
                      }
                    >
                      <div className="space-y-2.5 text-xs">
                        <div className="flex gap-2">
                          <EngineInput
                            size="sm"
                            type="text"
                            value={orderDraft}
                            clearable
                            onClear={() => setOrderDraft('')}
                            onChange={(e) => setOrderDraft(e.target.value)}
                            placeholder="Enter lab or medication order…"
                            wrapperClassName="flex-1"
                          />
                          <Button
                            size="sm"
                            onClick={() => {
                              const t = orderDraft.trim();
                              if (!t) return;
                              onPlaceOrder(patient.id, t);
                              setOrderDraft('');
                            }}
                          >
                            Place Order
                          </Button>
                        </div>
                        <ul className="space-y-1.5">
                          {patient.meds.slice(0, 3).map((m) => (
                            <li
                              key={m}
                              className="flex items-center justify-between p-2 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
                            >
                              <span className="font-medium inline-flex items-center gap-1.5">
                                <Pill className="w-3 h-3 text-[var(--uie-accent-primary)]" />
                                {m}
                              </span>
                              <Badge tone="success">Active</Badge>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </Card>

                    <Card
                      title="Recent Observations & Vitals"
                      subtitle="Physiological measurements"
                      headerActions={
                        <div className="flex items-center gap-1.5">
                          <Button size="xs" variant="soft" onClick={() => setActiveTab('vitals')}>
                            View All (4) →
                          </Button>
                        </div>
                      }
                    >
                      <div className="space-y-2 text-xs">
                        <div className="p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)] flex items-center justify-between">
                          <span className="text-[var(--uie-text-muted)] font-medium">HR Waveform Trend</span>
                          <svg viewBox="0 0 120 28" className="w-28 h-6 text-[var(--uie-accent-primary)]" fill="none">
                            <path d={sparkSvg} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </div>
                        {[
                          { label: 'Heart Rate', val: `${patient.hr} bpm`, tone: patient.hr > 110 ? 'danger' : 'success' },
                          { label: 'Blood Pressure', val: `${patient.bp} mmHg`, tone: 'info' },
                          { label: 'SpO2 Saturation', val: `${patient.spo2}%`, tone: patient.spo2 < 93 ? 'warning' : 'success' },
                          { label: 'Temperature', val: patient.temp, tone: 'neutral' },
                        ].map((obs) => (
                          <div
                            key={obs.label}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)]"
                          >
                            <span className="font-medium text-[var(--uie-text-primary)]">{obs.label}</span>
                            <Badge tone={obs.tone as 'danger' | 'success' | 'info' | 'warning' | 'neutral'}>
                              {obs.val}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </Card>
                  </div>
                </div>
              )}

              {/* Tab: Problem List */}
              {activeTab === 'problems' && (
                <Card title="Problem List & Active Diagnoses">
                  <div className="space-y-3 text-xs">
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const v = problemDraft.trim();
                        if (!v) return;
                        setProblems((prev) => [{ title: v, status: 'Active', since: 'Nov 28, 2026' }, ...prev]);
                        setProblemDraft('');
                      }}
                    >
                      <EngineInput
                        size="sm"
                        type="text"
                        value={problemDraft}
                        clearable
                        onClear={() => setProblemDraft('')}
                        onChange={(e) => setProblemDraft(e.target.value)}
                        placeholder="Add ICD diagnosis or problem…"
                        wrapperClassName="flex-1"
                      />
                      <Button size="sm" type="submit" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                        Add Problem
                      </Button>
                    </form>
                    <div className="space-y-1.5">
                      {problems.map((pr, idx) => (
                        <div
                          key={`${pr.title}-${idx}`}
                          className="flex items-center justify-between p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
                        >
                          <div>
                            <div className="font-semibold text-[var(--uie-text-primary)]">{pr.title}</div>
                            <div className="text-[10px] text-[var(--uie-text-muted)]">Documented {pr.since}</div>
                          </div>
                          <Badge tone="primary">{pr.status}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              )}

              {/* Tab: Allergies */}
              {activeTab === 'allergies' && (
                <Card title="Allergies & Intolerances">
                  <div className="space-y-3 text-xs">
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const v = allergyDraft.trim();
                        if (!v) return;
                        setAllergies((prev) => [v, ...prev.filter((x) => !/^nkda$/i.test(x.trim()))]);
                        setAllergyDraft('');
                      }}
                    >
                      <EngineInput
                        size="sm"
                        type="text"
                        value={allergyDraft}
                        clearable
                        onClear={() => setAllergyDraft('')}
                        onChange={(e) => setAllergyDraft(e.target.value)}
                        placeholder="Add allergen & reaction (e.g. Penicillin — Rash)…"
                        wrapperClassName="flex-1"
                      />
                      <Button size="sm" type="submit" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                        Record Allergy
                      </Button>
                    </form>
                    <div className="space-y-1.5">
                      {allergies.map((al) => (
                        <div
                          key={al}
                          className="flex items-center justify-between p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]"
                        >
                          <span className="font-semibold">{al}</span>
                          <Badge tone={hasKnownAllergies ? 'danger' : 'success'}>
                            {hasKnownAllergies ? 'Alert Active' : 'No Known'}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              )}

              {/* Tab: Medications */}
              {activeTab === 'medications' && (
                <Card title="Medication Administration Record (MAR) & Orders" headerActions={<ShieldCheck className="w-4 h-4 text-[var(--uie-accent-primary)]" />}>
                  <div className="space-y-3 text-xs">
                    <div className="flex gap-2">
                      <EngineInput
                        size="sm"
                        type="text"
                        value={orderDraft}
                        clearable
                        onClear={() => setOrderDraft('')}
                        onChange={(e) => setOrderDraft(e.target.value)}
                        placeholder="Enter lab or medication order…"
                        wrapperClassName="flex-1"
                      />
                      <Button
                        size="sm"
                        onClick={() => {
                          const t = orderDraft.trim();
                          if (!t) return;
                          onPlaceOrder(patient.id, t);
                          setOrderDraft('');
                        }}
                      >
                        Place Order
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-mono uppercase text-[var(--uie-text-muted)]">Scheduled MAR</div>
                        {patient.meds.map((m) => (
                          <div key={m} className="p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)] font-medium">
                            {m}
                          </div>
                        ))}
                      </div>
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-mono uppercase text-[var(--uie-text-muted)]">CPOE Orders</div>
                        {patient.orders.map((ord, idx) => (
                          <div key={`${ord.label}-${idx}`} className="flex items-center justify-between p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                            <span className="font-medium">{ord.label}</span>
                            <Badge tone={ord.urgent ? 'danger' : 'info'}>{ord.state}</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {/* Tab: Vitals & Observations */}
              {(activeTab === 'vitals' || activeTab === 'observations') && (
                <Card title="Continuous Vitals & Physiological Observations" headerActions={<HeartPulse className="w-4 h-4 text-[var(--uie-danger)]" />}>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                      <div className="text-[10px] font-mono text-[var(--uie-text-muted)] uppercase">Heart Rate</div>
                      <div className="text-xl font-bold font-mono tabular-nums text-[var(--uie-text-primary)] mt-1">{patient.hr} bpm</div>
                    </div>
                    <div className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                      <div className="text-[10px] font-mono text-[var(--uie-text-muted)] uppercase">Blood Pressure</div>
                      <div className="text-xl font-bold font-mono tabular-nums text-[var(--uie-text-primary)] mt-1">{patient.bp}</div>
                    </div>
                    <div className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                      <div className="text-[10px] font-mono text-[var(--uie-text-muted)] uppercase">SpO2</div>
                      <div className="text-xl font-bold font-mono tabular-nums text-[var(--uie-success)] mt-1">{patient.spo2}%</div>
                    </div>
                    <div className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                      <div className="text-[10px] font-mono text-[var(--uie-text-muted)] uppercase">Temperature</div>
                      <div className="text-xl font-bold font-mono tabular-nums text-[var(--uie-text-primary)] mt-1">{patient.temp}</div>
                    </div>
                  </div>
                </Card>
              )}

              {/* Tab: Clinical Notes */}
              {activeTab === 'notes' && (
                <Card title="SOAP Clinical Progress Notes">
                  <div className="space-y-3 text-xs">
                    <form
                      className="space-y-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const v = noteDraft.trim();
                        if (!v) return;
                        setNotes((prev) => [{ id: `n_${Date.now()}`, author: patient.doc, time: 'Just now', text: v }, ...prev]);
                        setNoteDraft('');
                      }}
                    >
                      <EngineTextarea
                        size="sm"
                        rows={3}
                        showCount
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Write Subjective / Objective / Assessment / Plan note…"
                        className="text-xs"
                      />
                      <div className="flex justify-end">
                        <Button size="sm" type="submit" leftIcon={<Plus className="w-3.5 h-3.5" />}>
                          Sign Progress Note
                        </Button>
                      </div>
                    </form>
                    <div className="space-y-2">
                      {notes.map((n) => (
                        <div key={n.id} className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)] space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-semibold">
                            <span className="text-[var(--uie-accent-primary)]">{n.author}</span>
                            <span className="font-mono text-[var(--uie-text-muted)]">{n.time}</span>
                          </div>
                          <p className="text-[var(--uie-text-primary)]">{n.text}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </Card>
              )}

              {/* Tab: Reports / Files / Timeline / Encounters / Appointments */}
              {(activeTab === 'reports' || activeTab === 'files') && (
                <Card title="Diagnostic Reports & Attached EMR Documents" headerActions={<FlaskConical className="w-4 h-4 text-[var(--uie-accent-primary)]" />}>
                  <div className="space-y-2 text-xs">
                    {[
                      { id: 'REP-901', title: 'Comprehensive Metabolic & Electrolyte Panel', date: 'Nov 28, 2026', state: 'Verified' },
                      { id: 'REP-894', title: 'High-Sensitivity Troponin & Arterial Blood Gas', date: 'Nov 27, 2026', state: 'Reviewed' },
                      { id: 'DOC-211', title: 'Signed Inpatient Admission Consent (PDF)', date: 'Nov 26, 2026', state: 'Archived' },
                    ].map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                        <div className="flex items-center gap-2">
                          <FileText className="w-4 h-4 text-[var(--uie-accent-primary)]" />
                          <div>
                            <div className="font-semibold text-[var(--uie-text-primary)]">{doc.title}</div>
                            <div className="text-[10px] font-mono text-[var(--uie-text-muted)]">{doc.id} · {doc.date}</div>
                          </div>
                        </div>
                        <Badge tone="success">{doc.state}</Badge>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {(activeTab === 'timeline' || activeTab === 'encounters') && (
                <Card title="Longitudinal Clinical Timeline & Encounters">
                  <div className="space-y-2 text-xs">
                    {[
                      { when: 'Today, 09:40 AM', what: `${patient.doc} completed consult review on ${patient.bed}` },
                      ...patient.orders.map((o) => ({ when: o.state, what: `Order placed: ${o.label}` })),
                      { when: 'Nov 26, 2026', what: `Admitted to ${patient.dept} (${patient.bed}) under ${patient.dx}` },
                    ].map((ev, i) => (
                      <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                        <Sparkles className="w-3.5 h-3.5 text-[var(--uie-accent-primary)] mt-0.5 shrink-0" />
                        <div>
                          <div className="font-medium text-[var(--uie-text-primary)]">{ev.what}</div>
                          <div className="text-[10px] font-mono text-[var(--uie-text-muted)]">{ev.when}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {activeTab === 'appointments' && (
                <Card
                  title="Patient Appointments"
                  headerActions={
                    onScheduleAppointment && (
                      <Button size="xs" leftIcon={<Calendar className="w-3.5 h-3.5" />} onClick={onScheduleAppointment}>
                        Book Appointment
                      </Button>
                    )
                  }
                >
                  {appointments.length === 0 ? (
                    <div className="text-xs text-[var(--uie-text-muted)] py-4 text-center">
                      No upcoming appointments found for {patient.name}. Click Book Appointment to schedule a slot.
                    </div>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {appointments.map((a) => (
                        <div key={a.id} className="flex items-center justify-between p-2.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                          <div>
                            <div className="font-semibold">{a.token} · {a.practitioner}</div>
                            <div className="text-[10px] font-mono text-[var(--uie-text-muted)]">{a.date} · {a.slot} · {a.dept}</div>
                          </div>
                          <Badge tone="primary">{a.status}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </>
          )}
        </div>

        {/* Right Context Rail */}
        <aside className="xl:col-span-3 space-y-3 text-xs">
          <div className="p-3 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)] flex items-center gap-1.5">
              <History className="w-3 h-3" /> Navigation
            </div>
            {(
              [
                { id: 'clinical', label: 'Clinical Home', icon: <Activity className="w-3.5 h-3.5" /> },
                { id: 'administrative', label: 'Administrative Profile', icon: <UserCheck className="w-3.5 h-3.5" /> },
                { id: 'consents', label: 'Patient Consents', icon: <Lock className="w-3.5 h-3.5" /> },
              ] as const
            ).map((nav) => (
              <EngineButton
                key={nav.id}
                onClick={() => setSidebarSection(nav.id)}
                className={`w-full flex items-center gap-2 px-3 py-2 rounded-[var(--uie-radius-sm)] text-left transition-colors ${
                  sidebarSection === nav.id
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold'
                    : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
                }`}
              >
                {nav.icon}
                <span>{nav.label}</span>
              </EngineButton>
            ))}
            <EngineButton
              onClick={exportEmrJson}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-danger)]/35 text-[var(--uie-danger)] hover:bg-[var(--uie-danger-soft)] font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export EMR Record</span>
            </EngineButton>
          </div>

          <div className="p-3 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
              Merge History
            </div>
            <div className="text-[11px] text-[var(--uie-text-secondary)]">
              No duplicate MPI merges recorded for this patient.
            </div>
          </div>

          <div className="p-3 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-2">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
                Profile Origin
              </div>
              <div className="font-semibold text-[var(--uie-text-primary)] mt-0.5">{patient.doc}</div>
            </div>
            <div className="pt-1.5 border-t border-[var(--uie-border-subtle)]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
                Last Modified
              </div>
              <div className="font-semibold text-[var(--uie-text-primary)] mt-0.5">Today · {patient.dept}</div>
            </div>
          </div>

          <div className="p-3 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)] flex items-center gap-1.5">
              <CreditCard className="w-3 h-3" /> Registration Billing
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--uie-text-secondary)] truncate">{patient.dept} consultation</span>
                <span className="font-mono tabular-nums font-semibold">130.00</span>
              </div>
              <div className="flex justify-between gap-2 pt-1 border-t border-[var(--uie-border-subtle)]">
                <span className="text-[var(--uie-text-muted)] uppercase text-[10px]">Invoice</span>
                <span className="font-mono font-semibold text-[var(--uie-text-primary)]">
                  {relatedInvoice?.id ?? 'INV-2026-4812'}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--uie-text-muted)] uppercase text-[10px]">Status</span>
                <Badge tone={relatedInvoice?.status === 'overdue' ? 'danger' : 'success'}>
                  {relatedInvoice?.status ?? 'balanced'}
                </Badge>
              </div>
            </div>
            <Button
              size="xs"
              variant="soft"
              intent="neutral"
              className="w-full"
              onClick={() => {
                if (relatedInvoice && onOpenInvoiceDetail) onOpenInvoiceDetail(relatedInvoice.id);
              }}
            >
              View Invoice
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
};

export const InvoiceDetailView: React.FC<{
  invoice: InvoiceRecord;
  onRecordPayment: (id: string) => void;
  onBack: () => void;
}> = ({ invoice, onRecordPayment, onBack }) => (
  <div className="space-y-4">
    <div className="flex items-center justify-between">
      <Button size="xs" variant="outline" intent="neutral" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={onBack}>
        Back to Invoices
      </Button>
      {invoice.status !== 'paid' && (
        <Button size="xs" leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />} onClick={() => onRecordPayment(invoice.id)}>
          Mark Paid
        </Button>
      )}
    </div>

    <Card
      title={`Invoice ${invoice.id}`}
      subtitle={`${invoice.customer} • ${invoice.unit} • Due ${invoice.due}`}
      headerActions={<Badge tone={invoice.status === 'paid' ? 'success' : invoice.status === 'overdue' ? 'danger' : 'warning'}>{invoice.status.toUpperCase()}</Badge>}
    >
      <div className="space-y-3 text-xs">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[var(--uie-border-default)] text-left text-[var(--uie-text-muted)]">
              <th className="py-2">Line Item</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Rate</th>
              <th className="py-2 text-right">Line Total</th>
            </tr>
          </thead>
          <tbody>
            {invoice.items.map((it, idx) => (
              <tr key={idx} className="border-b border-[var(--uie-border-subtle)]">
                <td className="py-2 font-medium">{it.name}</td>
                <td className="py-2 text-right font-mono tabular-nums">{it.qty}</td>
                <td className="py-2 text-right font-mono tabular-nums">${it.rate.toLocaleString()}</td>
                <td className="py-2 text-right font-mono tabular-nums font-semibold">${(it.qty * it.rate).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex justify-end gap-6 pt-2 text-xs font-mono tabular-nums">
          <span className="text-[var(--uie-text-muted)]">Tax: ${invoice.tax.toLocaleString()}</span>
          <span className="font-bold text-sm text-[var(--uie-text-primary)]">
            Grand Total: ${invoice.amount.toLocaleString()}
          </span>
        </div>
      </div>
    </Card>
  </div>
);

export const RecordDetailPageView: React.FC<{
  title: string;
  subtitle: string;
  icon?: 'employee' | 'inventory';
  fields: Array<{ label: string; value: string }>;
  onBack: () => void;
}> = ({ title, subtitle, icon = 'employee', fields, onBack }) => (
  <div className="space-y-4">
    <Button size="xs" variant="outline" intent="neutral" leftIcon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={onBack}>
      Back to List
    </Button>
    <Card
      title={title}
      subtitle={subtitle}
      headerActions={
        icon === 'employee' ? (
          <UserCheck className="w-4 h-4 text-[var(--uie-accent-primary)]" />
        ) : (
          <FileText className="w-4 h-4 text-[var(--uie-accent-primary)]" />
        )
      }
    >
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
        {fields.map((f) => (
          <div key={f.label} className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
            <dt className="text-[10px] font-mono uppercase tracking-wider text-[var(--uie-text-muted)]">{f.label}</dt>
            <dd className="text-sm font-semibold text-[var(--uie-text-primary)] mt-1">{f.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  </div>
);

import React, { useMemo, useState } from 'react';
import type { TableSchema } from '../../../ui-engine/core/schemas/table.schema';
import type { ResolvedEnterpriseNav } from '../../../ui-engine/core/engines/nav-engine/types';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button } from '../../../ui-engine/react/primitives/Button';
import { EngineNumberInput } from '../../../ui-engine/react/primitives/EngineInput';
import { DataTableBlock } from '../../../ui-engine/react/table/DataTableBlock';
import { SummaryCards } from '../components/SummaryCards';

type ProbationEmployee = {
  id: string;
  empCode: string;
  name: string;
  dept: string;
  role: string;
  startDate: string;
  endDate: string;
  daysRemaining: number;
  mentor: string;
  stage: 'On Track' | 'Review Due' | 'Extended';
};

const PROBATION_ROWS: ProbationEmployee[] = [
  {
    id: 'pr1',
    empCode: 'EMP-1204',
    name: 'Dr. Kavya Krishnan',
    dept: 'Emergency Medicine',
    role: 'Attending Physician',
    startDate: '2026-09-01',
    endDate: '2026-12-01',
    daysRemaining: 3,
    mentor: 'Dr. Elena Rostova',
    stage: 'Review Due',
  },
  {
    id: 'pr2',
    empCode: 'EMP-1219',
    name: 'Arjun Subramanian, RN',
    dept: 'Ward 4B Nursing',
    role: 'ICU Staff Nurse',
    startDate: '2026-09-15',
    endDate: '2026-12-15',
    daysRemaining: 17,
    mentor: 'Marcus Vance, RN',
    stage: 'On Track',
  },
  {
    id: 'pr3',
    empCode: 'EMP-1228',
    name: 'Meera Deshmukh',
    dept: 'Revenue Cycle & TPA',
    role: 'Senior Claims Analyst',
    startDate: '2026-10-01',
    endDate: '2027-01-01',
    daysRemaining: 34,
    mentor: 'A. Menon',
    stage: 'On Track',
  },
  {
    id: 'pr4',
    empCode: 'EMP-1189',
    name: 'Tariq Al-Mansoor',
    dept: 'Biomedical Systems',
    role: 'Clinical Systems Engineer',
    startDate: '2026-07-20',
    endDate: '2026-12-20',
    daysRemaining: 22,
    mentor: 'Dr. J. Henderson',
    stage: 'Extended',
  },
  ...Array.from({ length: 108 }, (_, idx): ProbationEmployee => {
    const n = idx + 5;
    const stages: ProbationEmployee['stage'][] = ['On Track', 'Review Due', 'Extended'];
    const depts = ['Emergency Medicine', 'Ward 4B Nursing', 'Revenue Cycle & TPA', 'Biomedical Systems', 'Gynecology'];
    return {
      id: `pr${n}`,
      empCode: `EMP-${1300 + n}`,
      name: `Staff Probation Member ${n}`,
      dept: depts[idx % depts.length],
      role: idx % 2 === 0 ? 'Clinical Resident' : 'Allied Health Specialist',
      startDate: '2026-09-10',
      endDate: `2026-12-${String(1 + (idx % 28)).padStart(2, '0')}`,
      daysRemaining: 4 + (idx % 45),
      mentor: 'Dr. Elena Rostova',
      stage: stages[idx % stages.length],
    };
  }),
];

export const EnterpriseOrgView: React.FC<{
  nav: ResolvedEnterpriseNav;
  privacyMask?: boolean;
  fallbackDirectoryTable: TableSchema;
}> = ({ nav, privacyMask = false, fallbackDirectoryTable }) => {
  const [policyDays, setPolicyDays] = useState(90);
  const [autoReminderDays, setAutoReminderDays] = useState(14);
  const [confirmedIds, setConfirmedIds] = useState<string[]>([]);

  const probationTableSchema = useMemo<TableSchema<ProbationEmployee>>(
    () => ({
      id: 'yafei-probation-roster',
      title: 'Employees in Probation Period',
      mode: 'fe',
      filterMode: 'predefined',
      filterBarLayout: 'both',
      enableFilterBuilder: false,
      enableColumnChooser: true,
      enableColumnReorder: true,
      enableHeaderFilters: true,
      enableRowSelection: true,
      enableSavedViews: true,
      persistence: 'fe',
      enableExport: true,
      privacyMasked: privacyMask,
      predefinedFilters: [
        { id: 'prob-stage', field: 'stage', label: 'Stage', type: 'chips' },
        { id: 'prob-dept', field: 'dept', label: 'Department', type: 'select', autoOptionsFromData: true, placeholder: 'Search or select...' },
        {
          id: 'prob-mentor',
          field: 'mentor',
          label: 'Evaluator / Manager',
          type: 'select',
          autoOptionsFromData: true,
          dependsOn: 'prob-dept',
          visibleWhen: (vals) => Boolean(vals['prob-dept']),
          placeholder: 'Select evaluator…',
        },
        { id: 'prob-end', field: 'endDate', label: 'Probation End', type: 'date-range' },
      ],
      toolbarActions: [
        { id: 'merge', label: 'Merge', icon: 'merge', variant: 'outline', intent: 'neutral' },
        { id: 'extra-fields', label: 'Extra Fields', icon: 'columns', variant: 'outline', intent: 'neutral' },
      ],
      columns: [
        { id: 'empCode', header: 'Emp Code', format: 'copyable-code', lockedVisible: true },
        { id: 'name', header: 'Employee & Role', subtextKey: 'role', privacySensitive: true },
        { id: 'dept', header: 'Department' },
        { id: 'mentor', header: 'Evaluator / Manager' },
        { id: 'endDate', header: 'Probation Ends', format: 'date' },
        {
          id: 'stage',
          header: 'Evaluation Stage',
          format: 'badge',
          badgeToneMap: {
            'On Track': 'success',
            'Review Due': 'warning',
            Extended: 'danger',
          },
        },
      ],
      rowActions: [{ id: 'confirm-probation', label: 'Mark Confirmed', actionType: 'custom', intent: 'primary' }],
      data: PROBATION_ROWS,
    }),
    [privacyMask]
  );

  const secId = nav.selection.secondaryId;
  const tabId = nav.selection.tabId;

  // Render tailored views for RapidHR Organization -> Employees -> Probation
  if (nav.selection.primaryId === 'employees' && secId === 'probation') {
    if (tabId === 'probation-policy') {
      return (
        <div className="space-y-4">
          <Card
            title="Probation Governance & Confirmation Policy"
            subtitle="Configure default evaluation duration, automated evaluator reminders, and confirmation approvals."
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] space-y-1.5">
                <div className="font-semibold text-[var(--uie-text-primary)]">Standard Probation Duration</div>
                <EngineNumberInput
                  size="sm"
                  align="left"
                  min={30}
                  max={365}
                  value={policyDays}
                  unit="days"
                  onValueChange={(nextV) => setPolicyDays(Number(nextV) || 90)}
                  wrapperClassName="!w-36"
                />
              </div>
              <div className="p-3 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] space-y-1.5">
                <div className="font-semibold text-[var(--uie-text-primary)]">Feedback Reminder Lead Time</div>
                <EngineNumberInput
                  size="sm"
                  align="left"
                  min={3}
                  max={60}
                  value={autoReminderDays}
                  unit="days before end"
                  onValueChange={(nextV) => setAutoReminderDays(Number(nextV) || 14)}
                  wrapperClassName="!w-52"
                />
              </div>
              <div className="p-3 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] space-y-1">
                <div className="font-semibold text-[var(--uie-text-primary)]">Maximum Extension Cap</div>
                <div className="text-lg font-bold font-mono text-[var(--uie-accent-primary)]">+60 days</div>
                <div className="text-[11px] text-[var(--uie-text-muted)]">Requires CMO + HRVP sign-off</div>
              </div>
            </div>
          </Card>
        </div>
      );
    }

    if (tabId === 'probation-feedback-questions') {
      return (
        <Card
          title="Probation Evaluation Questionnaire"
          subtitle="Structured competencies evaluated by department heads at Day 30 and Day 75."
          headerActions={<Badge tone="primary">5 Active Questions</Badge>}
        >
          <div className="divide-y divide-[var(--uie-border-subtle)] text-xs">
            {[
              { code: 'Q1', prompt: 'Clinical & operational protocol adherence under standard shifts', weight: '25%', type: '1–5 Scale' },
              { code: 'Q2', prompt: 'Handover accuracy and EMR / ERP documentation completeness', weight: '25%', type: '1–5 Scale' },
              { code: 'Q3', prompt: 'Cross-functional collaboration with ward physicians and nursing leads', weight: '20%', type: 'Rating + Notes' },
              { code: 'Q4', prompt: 'Critical incident escalation timeliness & judgment', weight: '20%', type: 'Rubric' },
              { code: 'Q5', prompt: 'Recommendation: Confirm, Extend Probation, or Close', weight: '10%', type: 'Decision Gate' },
            ].map((q) => (
              <div key={q.code} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-[var(--uie-bg-subtle)] border border-[var(--uie-border-subtle)]">
                    {q.code}
                  </span>
                  <span className="font-medium text-[var(--uie-text-primary)]">{q.prompt}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="neutral">{q.type}</Badge>
                  <Badge tone="info">Weight {q.weight}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      );
    }

    return (
      <div className="space-y-4">
        <SummaryCards
          activeId="active"
          onSelect={() => undefined}
          items={[
            { id: 'active', label: 'Active in Probation', value: '8', meta: '4 clinical • 4 corporate' },
            { id: 'due', label: 'Evaluations Due (< 7d)', value: '2', meta: 'Manager sign-off pending' },
            {
              id: 'confirmed',
              label: 'Confirmed This Cycle',
              value: String(14 + confirmedIds.length),
              meta: '94.2% confirmation rate',
            },
            {
              id: 'window',
              label: 'Standard Policy Window',
              value: `${policyDays}d`,
              meta: `Alerts at -${autoReminderDays}d`,
            },
          ]}
        />

        <Card title="Employees in Probation Period">
          <DataTableBlock
            schema={probationTableSchema}
            onRowAction={(_actionId, row) => {
              const rowId = String(row.id ?? '');
              if (rowId && !confirmedIds.includes(rowId)) {
                setConfirmedIds((prev) => [...prev, rowId]);
              }
            }}
          />
        </Card>
      </div>
    );
  }

  // Fallback unified workspace surface for other Level 1/2/3/4 Enterprise HRMS routes
  return (
    <div className="space-y-4">
      <SummaryCards
        activeId="module"
        onSelect={() => undefined}
        items={[
          {
            id: 'module',
            label: 'Active Module',
            value: nav.activePrimary?.label ?? nav.activeDomain?.label ?? 'Workspace',
            meta: nav.activeSecondary?.label ?? 'All Submodules',
          },
          { id: 'staff', label: 'Staff Coverage', value: '284', meta: 'Verified Credentials 98.6%' },
          {
            id: 'route',
            label: 'Synced Route',
            value: nav.activeSecondary?.label ?? 'Overview',
            meta: nav.routePath,
          },
          {
            id: 'tab',
            label: 'Contextual Section',
            value: nav.activeTab?.label ?? 'Standard View',
            meta: '4-Level Unified Engine',
          },
        ]}
      />

      <Card
        title={`${nav.activePrimary?.label ?? 'Enterprise'}${nav.activeSecondary ? ` · ${nav.activeSecondary.label}` : ''}`}
        subtitle={
          nav.activeTab
            ? `Active contextual tab: ${nav.activeTab.label} (${nav.routePath})`
            : `Synchronized route: ${nav.routePath}`
        }
        headerActions={
          <Button size="xs" variant="soft">
            Export View
          </Button>
        }
      >
        <DataTableBlock schema={fallbackDirectoryTable} />
      </Card>
    </div>
  );
};

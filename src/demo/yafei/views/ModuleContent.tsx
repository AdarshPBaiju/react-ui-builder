import React, { memo, useMemo, useState } from 'react';
import type { TableSchema } from '../../../ui-engine/core/schemas/table.schema';
import type { ResolvedEnterpriseNav } from '../../../ui-engine/core/engines/nav-engine/types';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button } from '../../../ui-engine/react/primitives/Button';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { FormRenderer } from '../../../ui-engine/react/form/FormRenderer';
import { DataTableBlock } from '../../../ui-engine/react/table/DataTableBlock';
import { EMPLOYEES_TABLE_SCHEMA, INVENTORY_TABLE_SCHEMA } from '../tables';
import {
  EMPLOYEE_ONBOARDING_FORM,
  FULL_CLINICAL_INTAKE_FORM,
  STOCK_BATCH_FORM,
} from '../forms';
import type { AppointmentRecord, InvoiceRecord, PatientRecord, YafeiModuleId } from '../types';
import { AccountingModuleView, type InvoiceFilter } from './AccountingModuleView';
import { AppointmentsView } from './AppointmentsView';
import { EnterpriseOrgView } from './EnterpriseOrgView';
import { GeneralLedgerView } from './GeneralLedgerView';
import { HealthcareModuleView, type PatientFilter } from './HealthcareModuleView';
import { ClinicalImageObservationsView } from './ClinicalImageObservationsView';
import { RecordDetailPageView } from './DetailViews';

const ModuleContentInner: React.FC<{
  moduleId: YafeiModuleId;
  activeRouteId?: string;
  privacyMask?: boolean;
  patients?: PatientRecord[];
  appointments?: AppointmentRecord[];
  bookingSubjectId?: string;
  onAddAppointment?: (appt: AppointmentRecord) => void;
  onUpdateAppointmentStatus?: (id: string, status: AppointmentRecord['status']) => void;
  onDeleteAppointment?: (id: string) => void;
  patientFilter: PatientFilter;
  onPatientFilterChange: (filter: PatientFilter) => void;
  patientTableSchema: TableSchema<PatientRecord>;
  invoiceFilter: InvoiceFilter;
  onInvoiceFilterChange: (filter: InvoiceFilter) => void;
  invoiceTableSchema: TableSchema<InvoiceRecord>;
  onOpenPatient: (id: string) => void;
  onOpenPatientDetail?: (id: string) => void;
  onOpenInvoice: (id: string) => void;
  onOpenInvoiceDetail?: (id: string) => void;
  onFormSubmitToast?: (title: string) => void;
}> = ({
  moduleId,
  activeRouteId,
  privacyMask,
  patients = [],
  appointments = [],
  bookingSubjectId,
  onAddAppointment,
  onUpdateAppointmentStatus,
  onDeleteAppointment,
  patientFilter,
  onPatientFilterChange,
  patientTableSchema,
  invoiceFilter,
  onInvoiceFilterChange,
  invoiceTableSchema,
  onOpenPatient,
  onOpenPatientDetail,
  onOpenInvoice,
  onOpenInvoiceDetail,
  onFormSubmitToast,
}) => {
  const [selectedEmp, setSelectedEmp] = useState<Record<string, unknown> | null>(null);
  const [selectedStock, setSelectedStock] = useState<Record<string, unknown> | null>(null);
  const [employeesData, setEmployeesData] = useState<Array<Record<string, unknown>>>(
    () => (EMPLOYEES_TABLE_SCHEMA.data ?? []) as Array<Record<string, unknown>>
  );
  const [isAddingEmp, setIsAddingEmp] = useState(false);

  const liveEmployeeSchema = useMemo(
    () => ({
      ...EMPLOYEES_TABLE_SCHEMA,
      privacyMasked: Boolean(privacyMask),
      data: employeesData,
    }),
    [employeesData, privacyMask]
  );

  if (moduleId === 'healthcare') {
    if (
      activeRouteId === 'hc-appointments' ||
      activeRouteId === 'hc-opd-sched' ||
      activeRouteId === 'hc-normal-list' ||
      activeRouteId === 'hc-book-appointment' ||
      activeRouteId === 'hc-slot-mgmt' ||
      activeRouteId === 'hc-walkin' ||
      activeRouteId === 'hc-telehealth'
    ) {
      return (
        <AppointmentsView
          appointments={appointments}
          patients={patients}
          initialBookingMode={activeRouteId === 'hc-book-appointment'}
          standaloneListOnly={activeRouteId === 'hc-normal-list'}
          initialSubjectId={bookingSubjectId}
          onAddAppointment={(appt) => onAddAppointment?.(appt)}
          onUpdateAppointmentStatus={(id, status) => onUpdateAppointmentStatus?.(id, status)}
          onDeleteAppointment={(id) => onDeleteAppointment?.(id)}
          onNotify={onFormSubmitToast}
        />
      );
    }

    if (activeRouteId === 'hc-img-obs') {
      return <ClinicalImageObservationsView patients={patients} onNotify={onFormSubmitToast} />;
    }

    if (activeRouteId === 'hc-pat-reg') {
      return (
        <Card>
          <FormRenderer
            schema={FULL_CLINICAL_INTAKE_FORM}
            onSubmit={(payload) =>
              onFormSubmitToast?.(`Patient ${String(payload.fullName ?? 'Record')} intake saved cleanly.`)
            }
          />
        </Card>
      );
    }

    return (
      <HealthcareModuleView
        filter={patientFilter}
        onFilterChange={onPatientFilterChange}
        tableSchema={patientTableSchema}
        onOpenPatient={onOpenPatient}
        onOpenPatientDetail={onOpenPatientDetail}
      />
    );
  }

  if (moduleId === 'accounting') {
    if (activeRouteId === 'ac-gl') {
      return <GeneralLedgerView onToast={onFormSubmitToast} />;
    }
    return (
      <AccountingModuleView
        filter={invoiceFilter}
        onFilterChange={onInvoiceFilterChange}
        tableSchema={invoiceTableSchema}
        onOpenInvoice={onOpenInvoice}
        onOpenInvoiceDetail={onOpenInvoiceDetail}
      />
    );
  }

  if (moduleId === 'hrms') {
    if (
      activeRouteId === 'hr-probation' ||
      activeRouteId === 'hr-prob-in' ||
      activeRouteId === 'hr-prob-policy' ||
      activeRouteId === 'hr-prob-questions'
    ) {
      const tabId =
        activeRouteId === 'hr-prob-policy'
          ? 'probation-policy'
          : activeRouteId === 'hr-prob-questions'
            ? 'probation-feedback-questions'
            : 'in-probation';
      const syntheticNav: ResolvedEnterpriseNav = {
        domains: [],
        primaryModules: [],
        secondaryItems: [],
        contextualTabs: [],
        breadcrumbs: [],
        selection: {
          domainId: 'organization',
          primaryId: 'employees',
          secondaryId: 'probation',
          tabId,
        },
        routePath: `/organization/employees/probation/${tabId}`,
      };
      return (
        <EnterpriseOrgView
          nav={syntheticNav}
          privacyMask={privacyMask}
          fallbackDirectoryTable={EMPLOYEES_TABLE_SCHEMA}
        />
      );
    }

    if (activeRouteId === 'hr-onb-act' || activeRouteId === 'hr-emp-codes') {
      return (
        <Card>
          <FormRenderer
            schema={EMPLOYEE_ONBOARDING_FORM}
            onSubmit={(payload) =>
              onFormSubmitToast?.(`Provisioned employee ${String(payload.empName ?? 'Staff')} cleanly.`)
            }
          />
        </Card>
      );
    }

    if (isAddingEmp) {
      return (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-[var(--uie-text-primary)] tracking-tight">
                Add Employee
              </h2>
              <p className="text-xs text-[var(--uie-text-muted)]">
                Create a new staff profile directly into the Employee Directory.
              </p>
            </div>
            <Button size="sm" variant="outline" intent="neutral" onClick={() => setIsAddingEmp(false)}>
              Back to Employee Directory
            </Button>
          </div>
          <Card>
            <FormRenderer
              schema={EMPLOYEE_ONBOARDING_FORM}
              onSubmit={(payload) => {
                const nextNum = 1400 + employeesData.length;
                const created = {
                  id: `EMP-${nextNum}`,
                  name: String(payload.empName ?? `New Employee ${nextNum}`),
                  role: String(payload.role ?? 'Clinical Specialist'),
                  dept: String(payload.dept ?? 'General Medicine'),
                  employmentType: 'Full-Time',
                  gender: 'Female',
                  shift: 'Day Shift (08:00–17:00)',
                  location: 'Main Campus — Wing A',
                  leaveBal: '12d',
                  payroll: 'Pending Approval',
                  createdDate: '28-11-2026',
                };
                setEmployeesData((prev) => [created, ...prev]);
                setIsAddingEmp(false);
                onFormSubmitToast?.(`Added ${created.name} (${created.id}) to Employee Directory.`);
              }}
            />
          </Card>
        </div>
      );
    }

    if (selectedEmp) {
      return (
        <RecordDetailPageView
          title={String(selectedEmp.name ?? 'Employee Record')}
          subtitle={`${String(selectedEmp.id ?? '')} • ${String(selectedEmp.dept ?? '')}`}
          icon="employee"
          fields={[
            { label: 'Employee Code', value: String(selectedEmp.id ?? '') },
            { label: 'Role / Designation', value: String(selectedEmp.role ?? 'Staff') },
            { label: 'Department', value: String(selectedEmp.dept ?? '') },
            { label: 'Assigned Shift', value: String(selectedEmp.shift ?? '') },
            { label: 'Campus / Unit', value: String(selectedEmp.location ?? 'Main Campus') },
            { label: 'Leave Balance', value: String(selectedEmp.leaveBal ?? '') },
            { label: 'Payroll Status', value: String(selectedEmp.payroll ?? '') },
            { label: 'Credential Status', value: 'Verified & Active' },
          ]}
          onBack={() => setSelectedEmp(null)}
        />
      );
    }

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-[var(--uie-text-primary)] tracking-tight">
                Employees
              </h2>
              <Badge tone="primary">{employeesData.length} Staff</Badge>
            </div>
            <p className="text-xs text-[var(--uie-text-muted)]">
              Manage staff roster, shift assignments, and payroll status with unified filtering.
            </p>
          </div>
        </div>
        <Card>
          <DataTableBlock
            schema={liveEmployeeSchema}
            onRefresh={() => onFormSubmitToast?.('Employee directory refreshed.')}
            onToolbarAction={(actId) => {
              if (actId === 'add-employee') {
                setIsAddingEmp(true);
                return;
              }
              onFormSubmitToast?.(`Triggered Employee Directory action: ${actId}`);
            }}
            onRowAction={(actId, row) => {
              const rowId = String(row.id ?? '');
              if (actId === 'edit') {
                const nextPayroll = row.payroll === 'Verified' ? 'Pending Approval' : 'Verified';
                setEmployeesData((prev) =>
                  prev.map((item) => (String(item.id) === rowId ? { ...item, payroll: nextPayroll } : item))
                );
                onFormSubmitToast?.(`${String(row.name ?? rowId)} payroll marked ${nextPayroll}`);
                return;
              }
              if (actId === 'delete') {
                setEmployeesData((prev) => prev.filter((item) => String(item.id) !== rowId));
                onFormSubmitToast?.(`Removed ${String(row.name ?? rowId)} from Employee Directory.`);
                return;
              }
              setSelectedEmp(row);
            }}
          />
        </Card>
      </div>
    );
  }

  if (activeRouteId === 'inv-exp-soon' || activeRouteId === 'inv-pyxis') {
    return (
      <div className="space-y-4">
        <Card>
          <FormRenderer
            schema={STOCK_BATCH_FORM}
            onSubmit={(payload) =>
              onFormSubmitToast?.(`Batch ${String(payload.batchCode ?? '')} logged into formulary.`)
            }
          />
        </Card>
        <Card>
          <DataTableBlock
            schema={INVENTORY_TABLE_SCHEMA}
            onRowAction={(_act, row) => setSelectedStock(row)}
          />
        </Card>
      </div>
    );
  }

  if (selectedStock) {
    return (
      <RecordDetailPageView
        title={String(selectedStock.name ?? 'Inventory Item')}
        subtitle={`${String(selectedStock.sku ?? '')} • Batch ${String(selectedStock.batch ?? '')}`}
        icon="inventory"
        fields={[
          { label: 'Batch ID', value: String(selectedStock.batch ?? '') },
          { label: 'Expiry Date', value: String(selectedStock.expiry ?? '') },
          { label: 'Units On Hand', value: String(selectedStock.stock ?? '') },
          { label: 'Stock Health', value: String(selectedStock.statusLabel ?? '') },
          { label: 'Storage Zone', value: 'Cold Chain Pharmacy Vault A' },
        ]}
        onBack={() => setSelectedStock(null)}
      />
    );
  }

  return (
    <Card>
      <DataTableBlock
        schema={INVENTORY_TABLE_SCHEMA}
        onRowAction={(_act, row) => setSelectedStock(row)}
      />
    </Card>
  );
};

export const ModuleContent = memo(ModuleContentInner);

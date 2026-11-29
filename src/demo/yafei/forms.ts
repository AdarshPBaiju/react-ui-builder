import { defineForm } from '../../ui-engine/core/schemas/builders';

export const PATIENT_CREATE_FORM = defineForm({
  id: 'yafei-rapid-patient',
  submitLabel: 'Admit to Ward 4B',
  showUndoRedo: false,
  layout: [
    { kind: 'field', name: 'fullName', type: 'text', label: 'Full Name', colSpan: 12, validation: { required: true } },
    { kind: 'field', name: 'ageSex', type: 'text', label: 'Age / Sex', colSpan: 6, validation: { required: true } },
    {
      kind: 'field',
      name: 'status',
      type: 'select',
      label: 'Acuity',
      colSpan: 6,
      options: [
        { label: 'Stable', value: 'stable' },
        { label: 'Observation', value: 'observation' },
        { label: 'Critical', value: 'critical' },
      ],
    },
    { kind: 'field', name: 'dx', type: 'text', label: 'Primary Complaint / Diagnosis', colSpan: 12, validation: { required: true } },
  ],
  initialValues: { ageSex: '46M', status: 'stable' },
});

export const INVOICE_CREATE_FORM = defineForm({
  id: 'yafei-new-invoice',
  submitLabel: 'Generate Invoice',
  showUndoRedo: false,
  layout: [
    { kind: 'field', name: 'customer', type: 'text', label: 'Customer / TPA', colSpan: 12, validation: { required: true } },
    { kind: 'field', name: 'amount', type: 'currency', label: 'Amount (USD)', colSpan: 12, validation: { required: true, min: 1 } },
  ],
  initialValues: { amount: 8500 },
});

/** Full All-Case Clinical Intake Form (for Healthcare Rapid Registration route) */
export const FULL_CLINICAL_INTAKE_FORM = defineForm({
  id: 'yafei-full-intake',
  title: 'Comprehensive Patient Registration & Clinical Triage',
  description: 'All-case schema form: masked IDs, phone, UTC timestamp, allergies, conditional isolation & triage repeater.',
  submitLabel: 'Complete Admission',
  layout: [
    {
      kind: 'section',
      id: 'sec-patient-id',
      title: 'Patient Demographics & Masked Identity',
      children: [
        { kind: 'field', name: 'fullName', type: 'text', label: 'Full Legal Name', colSpan: 6, validation: { required: true } },
        { kind: 'field', name: 'nationalId', type: 'text', label: 'National / Insurance ID (Masked)', colSpan: 6, masking: { enabled: true, mode: 'fe', strategy: 'first-last', showFirst: 3, showLast: 4, allowReveal: true } },
        { kind: 'field', name: 'phone', type: 'phone', label: 'Emergency Contact Phone', colSpan: 6, phoneConfig: { defaultCountry: 'IN' } },
        { kind: 'field', name: 'admitTimeUtc', type: 'datetime', label: 'Admission Timestamp', colSpan: 6, temporalConfig: { utcDisplayMode: 'inherit', showPresets: true } },
        { kind: 'field', name: 'acuity', type: 'segmented-control', label: 'Acuity Tier', colSpan: 6, options: [{ label: 'Stable', value: 'stable' }, { label: 'Observation', value: 'observation' }, { label: 'Critical', value: 'critical' }] },
        { kind: 'field', name: 'isolationRequired', type: 'switch', label: 'Airborne / Contact Isolation?', colSpan: 6 },
        { kind: 'field', name: 'isolationNotes', type: 'textarea', label: 'Isolation Protocol Notes', colSpan: 12, visibleWhen: { field: 'isolationRequired', op: 'eq', value: true }, requiredWhen: { field: 'isolationRequired', op: 'eq', value: true } },
      ],
    },
    {
      kind: 'section',
      id: 'sec-clinical-meds',
      title: 'Allergies & Attending Assignment',
      children: [
        {
          kind: 'field',
          name: 'allergies',
          type: 'multi-select',
          label: 'Known Drug Allergies',
          colSpan: 6,
          options: [
            { label: 'NKDA', value: 'nkda' },
            { label: 'Penicillin', value: 'penicillin' },
            { label: 'Sulfa', value: 'sulfa' },
            { label: 'Latex', value: 'latex' },
          ],
        },
        { kind: 'field', name: 'painScore', type: 'slider', label: 'Baseline Pain Score (0–10)', colSpan: 6, numberConfig: { min: 0, max: 10, step: 1 } },
        { kind: 'field', name: 'consentDocs', type: 'file', label: 'Signed Consent & ID Scan', colSpan: 12, fileConfig: { accept: ['.pdf', '.png', '.jpg'], multiple: true } },
      ],
    },
  ],
  initialValues: {
    nationalId: 'INS-99421088',
    acuity: 'observation',
    isolationRequired: false,
    allergies: ['nkda'],
    painScore: 3,
    admitTimeUtc: '2026-11-28T09:15:00Z',
  },
});

/** Employee Setup & Credential Onboarding Form (HRMS) */
export const EMPLOYEE_ONBOARDING_FORM = defineForm({
  id: 'yafei-hr-onboarding',
  title: 'Staff Provisioning & Credential Setup',
  submitLabel: 'Provision Employee Record',
  layout: [
    { kind: 'field', name: 'empName', type: 'text', label: 'Full Name', colSpan: 6, validation: { required: true } },
    { kind: 'field', name: 'empEmail', type: 'email', label: 'Work Email', colSpan: 6, validation: { required: true } },
    { kind: 'field', name: 'department', type: 'select', label: 'Department', colSpan: 4, options: [{ label: 'Cardiothoracic', value: 'cardio' }, { label: 'Ward 4B Nursing', value: 'ward4b' }, { label: 'Critical Care ICU', value: 'icu' }, { label: 'Revenue Cycle', value: 'rcm' }] },
    { kind: 'field', name: 'startDate', type: 'date', label: 'Joining Date', colSpan: 4 },
    { kind: 'field', name: 'probationMonths', type: 'number', label: 'Probation Window (Days)', colSpan: 4 },
    { kind: 'field', name: 'ssnMasked', type: 'text', label: 'PAN / Tax ID (Masked)', colSpan: 6, masking: { enabled: true, mode: 'fe', strategy: 'last4', allowReveal: true } },
    { kind: 'field', name: 'shiftStart', type: 'time', label: 'Shift Start Time', colSpan: 6 },
  ],
  initialValues: { department: 'ward4b', probationMonths: 90, ssnMasked: 'ABCDE1234F', shiftStart: '07:00' },
});

/** Pharmacy Batch Intake Form (Inventory) */
export const STOCK_BATCH_FORM = defineForm({
  id: 'yafei-stock-intake',
  title: 'Receive Formulary Batch & Expiry Control',
  submitLabel: 'Log Batch into Formulary',
  layout: [
    { kind: 'field', name: 'itemName', type: 'text', label: 'Medication / SKU Name', colSpan: 6, validation: { required: true } },
    { kind: 'field', name: 'batchCode', type: 'text', label: 'Lot / Batch Number', colSpan: 6, validation: { required: true } },
    { kind: 'field', name: 'expiryDate', type: 'month', label: 'Expiry Month', colSpan: 4 },
    { kind: 'field', name: 'qty', type: 'number', label: 'Units Received', colSpan: 4, validation: { required: true, min: 1 } },
    { kind: 'field', name: 'unitCost', type: 'currency', label: 'Unit Cost (USD)', colSpan: 4 },
  ],
  initialValues: { qty: 120, unitCost: 24.5, expiryDate: '2027-09' },
});

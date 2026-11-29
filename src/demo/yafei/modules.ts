import type { YafeiModuleId } from './types';

export const MODULE_META: Record<
  YafeiModuleId,
  {
    name: string;
    desc: string;
    brandHex: string;
    accentHex: string;
    sidebarGradient: string;
    defaultRoute: string;
  }
> = {
  healthcare: {
    name: 'Healthcare',
    desc: 'Clinical Operations, Wards & OPD',
    brandHex: '#047857',
    accentHex: '#0d9488',
    sidebarGradient: 'linear-gradient(180deg, #045B4D 0%, #023E34 100%)',
    defaultRoute: 'hc-dashboard',
  },
  accounting: {
    name: 'Accounting',
    desc: 'Receivables, Payables, GL & Tax',
    brandHex: '#0284c7',
    accentHex: '#06b6d4',
    sidebarGradient: 'linear-gradient(180deg, #00768C 0%, #004E5C 100%)',
    defaultRoute: 'ac-home',
  },
  hrms: {
    name: 'HRMS & Payroll',
    desc: 'Employees, Leave Ledger & Payroll',
    brandHex: '#6366f1',
    accentHex: '#8b5cf6',
    sidebarGradient: 'linear-gradient(180deg, #312E81 0%, #1E1B4B 100%)',
    defaultRoute: 'hr-dashboard',
  },
  inventory: {
    name: 'Inventory & Pharmacy',
    desc: 'MedStations, Batches & Supply',
    brandHex: '#b45309',
    accentHex: '#d97706',
    sidebarGradient: 'linear-gradient(180deg, #92400E 0%, #581C0C 100%)',
    defaultRoute: 'inv-dashboard',
  },
};

export const BUSINESS_UNITS = [
  { id: 'hc-ops', label: 'Healthcare Operations', description: 'Acute & Inpatient Care' },
  { id: 'diag-img', label: 'Diagnostics & Imaging', description: 'Pathology, LIS & Radiology PACS' },
  { id: 'corp-fin', label: 'Corporate Finance', description: 'Revenue Cycle, Claims & Treasury' },
];

export const BRANCHES = [
  { id: 'hc-campus', label: 'Healthcare Campus', description: 'Primary Tertiary Center • 680 Beds' },
  { id: 'west-pav', label: 'West Pavilion', description: 'Acute Telemetry Ward 4B • 42 Beds' },
  { id: 'metro-amb', label: 'Metro Ambulatory', description: 'Outpatient Surgery & Clinics' },
];

export const ROLES = [
  { id: 'superadmin', user: 'superadmin', title: 'Super Administrator' },
  { id: 'cmo', user: 'dr.rostova', title: 'Chief Medical Officer' },
  { id: 'nurse', user: 'm.vance.rn', title: 'Ward 4B Charge Nurse' },
  { id: 'finance', user: 'a.menon', title: 'Finance Controller' },
];

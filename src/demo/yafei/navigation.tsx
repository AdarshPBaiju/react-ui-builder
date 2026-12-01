import {
  Activity,
  ClipboardList,
  ScanLine,
  UserPlus,
  BadgeCheck,
  Calendar,
  FileText,
  FolderOpen,
  Home,
  Package,
  Receipt,
  Settings,
  Users,
} from 'lucide-react';
import type { NavItem } from '../../ui-engine/react/shell/AppShell';
import type { YafeiModuleId } from './types';

export const NAV_TREES: Record<YafeiModuleId, NavItem[]> = {
  healthcare: [
    { id: 'hc-dashboard', label: 'Dashboard', icon: <Home className="w-4 h-4" /> },
    {
      id: 'hc-patients',
      label: 'Patients',
      icon: <Users className="w-4 h-4" />,
      defaultExpanded: true,
      children: [
        { id: 'hc-pat-dir', label: 'Patient Directory', icon: <ClipboardList className="w-4 h-4" /> },
        { id: 'hc-img-obs', label: 'Image Observations', icon: <ScanLine className="w-4 h-4" />, badge: 'EMR' },
        {
          id: 'hc-inpatient',
          label: 'Inpatient Care',
          icon: <Activity className="w-4 h-4" />,
          defaultExpanded: true,
          children: [
            { id: 'hc-ward-4b', label: 'Ward 4B Census', badge: '42' },
            { id: 'hc-bed-alloc', label: 'Bed Allocation' },
            { id: 'hc-icu-trans', label: 'ICU Transfers', badge: '3' },
          ],
        },
        { id: 'hc-pat-reg', label: 'Rapid Registration', icon: <UserPlus className="w-4 h-4" /> },
        {
          id: 'hc-disc-rec',
          label: 'Discharge & Records',
          icon: <FileText className="w-4 h-4" />,
          children: [
            { id: 'hc-disc-plan', label: 'Discharge Planning', badge: '23' },
            { id: 'hc-mpi', label: 'MPI Archive' },
            { id: 'hc-med-sum', label: 'Medical Summaries' },
          ],
        },
      ],
    },
    {
      id: 'hc-appointments',
      label: 'Appointments',
      icon: <Calendar className="w-4 h-4" />,
      children: [
        { id: 'hc-opd-sched', label: 'OPD Schedule' },
        { id: 'hc-normal-list', label: 'Normal List' },
        { id: 'hc-book-appointment', label: 'Book Appointment' },
        {
          id: 'hc-slot-mgmt',
          label: 'Slot Management',
          children: [
            { id: 'hc-walkin', label: 'Walk-in Tokens' },
            { id: 'hc-telehealth', label: 'Telehealth Slots' },
          ],
        },
      ],
    },
    {
      id: 'hc-billing',
      label: 'Billing',
      icon: <Receipt className="w-4 h-4" />,
      children: [
        { id: 'hc-bill-inv', label: 'Patient Invoices' },
        {
          id: 'hc-ins-claims',
          label: 'Insurance & Claims',
          children: [
            { id: 'hc-claims-pend', label: 'Pending Claims', badge: '14' },
            { id: 'hc-preauth', label: 'Pre-Authorizations' },
          ],
        },
      ],
    },
    { id: 'hc-queue', label: 'Queue', icon: <Activity className="w-4 h-4" />, badge: '14' },
    { id: 'hc-settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ],
  accounting: [
    { id: 'ac-home', label: 'Home', icon: <Home className="w-4 h-4" /> },
    {
      id: 'ac-receivables',
      label: 'Receivables',
      icon: <FileText className="w-4 h-4" />,
      defaultExpanded: true,
      children: [
        { id: 'ac-customers', label: 'Customers' },
        {
          id: 'ac-sales-inv',
          label: 'Sales Invoices',
          defaultExpanded: true,
          children: [
            { id: 'ac-inv-draft', label: 'Draft Invoices' },
            { id: 'ac-inv-overdue', label: 'Overdue Aging', badge: '9' },
            { id: 'ac-inv-recur', label: 'Recurring Billing' },
          ],
        },
        { id: 'ac-ar', label: 'Accounts Receivable' },
      ],
    },
    {
      id: 'ac-payables',
      label: 'Payables',
      icon: <Receipt className="w-4 h-4" />,
      children: [
        { id: 'ac-vendors', label: 'Vendors' },
        { id: 'ac-bill-aprv', label: 'Pending Approval', badge: '5' },
      ],
    },
    { id: 'ac-gl', label: 'General Ledger', icon: <FolderOpen className="w-4 h-4" /> },
  ],
  hrms: [
    { id: 'hr-dashboard', label: 'Dashboard', icon: <Home className="w-4 h-4" /> },
    {
      id: 'hr-organization',
      label: 'Organization',
      icon: <BadgeCheck className="w-4 h-4" />,
      defaultExpanded: true,
      children: [
        { id: 'hr-org-dash', label: 'Dashboard' },
        {
          id: 'hr-employees',
          label: 'Employees',
          defaultExpanded: true,
          children: [
            {
              id: 'hr-emp-dir',
              label: 'Directory',
              badge: '284',
              children: [
                { id: 'hr-emp-dir-all', label: 'All Staff Roster' },
                { id: 'hr-emp-dir-lic', label: 'Clinical Credentials', badge: '6' },
              ],
            },
            { id: 'hr-org-tree', label: 'Organization Tree' },
            { id: 'hr-login-ov', label: 'Employee Login Overview' },
            {
              id: 'hr-probation',
              label: 'Probation',
              badge: '8',
              defaultExpanded: true,
              children: [
                { id: 'hr-prob-in', label: 'In Probation', badge: '8' },
                { id: 'hr-prob-policy', label: 'Probation Policy' },
                { id: 'hr-prob-questions', label: 'Probation Feedback Questions' },
              ],
            },
            { id: 'hr-contingent', label: 'Contingent Staff' },
            { id: 'hr-insurances', label: 'Insurances' },
            { id: 'hr-contracts', label: 'Contracts' },
            { id: 'hr-emp-codes', label: 'Employee Code Setup' },
            { id: 'hr-bulk-ops', label: 'Bulk Operations' },
            { id: 'hr-audit-logs', label: 'Audit Logs' },
          ],
        },
        {
          id: 'hr-org-struct',
          label: 'Organization Structure',
          children: [
            { id: 'hr-depts', label: 'Departments & Units' },
            { id: 'hr-cost-centers', label: 'Cost Centers' },
            { id: 'hr-grades', label: 'Job Grades' },
          ],
        },
        {
          id: 'hr-onboarding',
          label: 'Onboarding',
          badge: '11',
          children: [
            { id: 'hr-onb-act', label: 'Active Cohorts', badge: '11' },
            { id: 'hr-onb-bg', label: 'Background Verification' },
          ],
        },
        { id: 'hr-exit', label: 'Exit' },
        { id: 'hr-helpdesk', label: 'Help Desk', badge: '4' },
        { id: 'hr-docs', label: 'Documents' },
        { id: 'hr-announce', label: 'Announcements' },
        { id: 'hr-assets', label: 'Assets' },
        { id: 'hr-pulse', label: 'Employee Pulse Survey' },
        { id: 'hr-settings', label: 'Settings' },
      ],
    },
    {
      id: 'hr-payroll',
      label: 'Payroll',
      icon: <Receipt className="w-4 h-4" />,
      children: [
        { id: 'hr-pay-run', label: 'Run Payroll' },
        { id: 'hr-pf-esi', label: 'PF & ESI Filings' },
      ],
    },
    { id: 'hr-approvals', label: 'Approvals', icon: <BadgeCheck className="w-4 h-4" />, badge: '6' },
  ],
  inventory: [
    { id: 'inv-dashboard', label: 'Dashboard', icon: <Home className="w-4 h-4" /> },
    {
      id: 'inv-dispense',
      label: 'Pharmacy Dispensing',
      icon: <Package className="w-4 h-4" />,
      defaultExpanded: true,
      children: [
        { id: 'inv-rx-q', label: 'Active Rx Queue', badge: '19' },
        {
          id: 'inv-cabinets',
          label: 'Automated Cabinets',
          children: [
            { id: 'inv-pyxis', label: 'Pyxis MedStations' },
            { id: 'inv-narc', label: 'Narcotics Vault' },
          ],
        },
      ],
    },
    {
      id: 'inv-stock',
      label: 'Stock & Batches',
      icon: <Package className="w-4 h-4" />,
      children: [
        { id: 'inv-catalog', label: 'Item Catalog' },
        { id: 'inv-exp-soon', label: 'Expiring Soon', badge: '5' },
      ],
    },
  ],
};

export function findTrail(items: NavItem[], targetId: string, acc: string[] = []): string[] | null {
  for (const item of items) {
    if (item.id === targetId) return [...acc, item.label];
    if (item.children) {
      const sub = findTrail(item.children, targetId, [...acc, item.label]);
      if (sub) return sub;
    }
  }
  return null;
}

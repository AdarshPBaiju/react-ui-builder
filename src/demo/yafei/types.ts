export type YafeiModuleId = 'healthcare' | 'accounting' | 'hrms' | 'inventory';

export interface PatientRecord extends Record<string, unknown> {
  id: string;
  initials: string;
  name: string;
  ageSex: string;
  mrn: string;
  bed: string;
  dept: string;
  status: 'critical' | 'observation' | 'stable' | 'discharge';
  statusLabel: string;
  dx: string;
  hr: number;
  bp: string;
  spo2: number;
  temp: string;
  trend: number[];
  doc: string;
  allergies: string[];
  meds: string[];
  orders: Array<{ label: string; state: string; urgent?: boolean }>;
}

export interface InvoiceRecord extends Record<string, unknown> {
  id: string;
  customer: string;
  unit: string;
  date: string;
  due: string;
  amount: number;
  tax: number;
  status: 'paid' | 'pending' | 'overdue';
  items: Array<{ name: string; qty: number; rate: number }>;
}

export interface AppointmentRecord extends Record<string, unknown> {
  id: string;
  token: string;
  patientName: string;
  patientCode: string;
  phone: string;
  gender: 'Male' | 'Female' | 'Other';
  maritalStatus: 'Single' | 'Married' | 'Not set';
  bloodGroup: 'O+' | 'A+' | 'B+' | 'AB+' | 'O-' | 'A-';
  visitType: 'Consultation' | 'Follow-up' | 'Walk-in' | 'Emergency';
  resourceType: 'Practitioner' | 'Location' | 'Healthcare service';
  dept: string;
  practitioner: string;
  date: string;
  slot: string;
  createdDate: string;
  status: 'Scheduled' | 'Checked In' | 'In Consultation' | 'Completed' | 'Cancelled';
  reason: string;
  referredBy?: string;
}

export interface LedgerEntryRecord extends Record<string, unknown> {
  id: string;
  voucherNo: string;
  voucherType: 'Journal' | 'Payment' | 'Receipt' | 'TPA Settlement' | 'Adjustment';
  postingDate: string;
  accountCode: string;
  accountName: string;
  contraAccount: string;
  costCenter: string;
  narration: string;
  referenceNo: string;
  debit: number;
  credit: number;
  runningBalance: number;
  balanceType: 'Dr' | 'Cr';
  balanceSideLabel: string;
  status: 'Reconciled' | 'Posted' | 'Pending Audit' | 'Flagged';
  postedBy: string;
}

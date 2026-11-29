import type {
  AppointmentRecord,
  InvoiceRecord,
  LedgerEntryRecord,
  PatientRecord,
} from './types';

const CORE_PATIENTS: PatientRecord[] = [
  {
    id: 'p1',
    initials: 'MB',
    name: 'Marcus Brody',
    ageSex: '54M',
    mrn: 'MRN-771204',
    bed: 'Ward 4B • 408-A',
    dept: 'Critical Care',
    status: 'critical',
    statusLabel: 'Critical',
    dx: 'Acute Sepsis Pathway • STAT',
    hr: 132,
    bp: '84/52',
    spo2: 91,
    temp: '102.4°F',
    trend: [106, 112, 119, 125, 129, 134, 132],
    doc: 'Dr. J. Henderson',
    allergies: ['Sulfa Drugs (Anaphylaxis)'],
    meds: ['Vancomycin 1.5g IV Q12H', 'Cefepime 2g IV Q8H', 'Norepinephrine gtt (MAP ≥ 65)'],
    orders: [
      { label: 'Repeat Serum Lactate (STAT)', state: 'Due 30m', urgent: true },
      { label: 'Blood Cultures x2 Sets', state: 'Incubating' },
    ],
  },
  {
    id: 'p2',
    initials: 'DC',
    name: 'David Chen',
    ageSex: '62M',
    mrn: 'MRN-883419',
    bed: 'Ward 4B • 404-A',
    dept: 'Cardiology',
    status: 'critical',
    statusLabel: 'Critical',
    dx: 'NSTEMI • Heparin Drip Active',
    hr: 116,
    bp: '92/58',
    spo2: 93,
    temp: '98.8°F',
    trend: [96, 102, 108, 111, 115, 119, 116],
    doc: 'Dr. Elena Rostova',
    allergies: ['Iodine Contrast (Mild)'],
    meds: ['Heparin IV ACS Protocol', 'Ticagrelor 90mg PO BID'],
    orders: [
      { label: 'High-Sensitivity Troponin I Trend', state: '1.8 ng/mL', urgent: true },
      { label: 'Cath Lab Prep Checklist', state: 'Scheduled 18:00' },
    ],
  },
  {
    id: 'p3',
    initials: 'RA',
    name: 'Robert Alvarez',
    ageSex: '71M',
    mrn: 'MRN-910284',
    bed: 'Ward 4B • 406-B',
    dept: 'Pulmonology',
    status: 'observation',
    statusLabel: 'Observation',
    dx: 'COPD Exacerbation • BiPAP Wean',
    hr: 94,
    bp: '134/82',
    spo2: 94,
    temp: '99.1°F',
    trend: [102, 99, 97, 96, 95, 93, 94],
    doc: 'Dr. K. Chen',
    allergies: ['Latex (Contact)'],
    meds: ['Albuterol-Ipratropium Neb Q4H', 'Methylprednisolone 40mg IV'],
    orders: [{ label: 'Venous Blood Gas Post-Wean', state: 'Pending' }],
  },
  {
    id: 'p4',
    initials: 'SO',
    name: 'Samuel Okafor',
    ageSex: '59M',
    mrn: 'MRN-703195',
    bed: 'Ward 4B • 409-B',
    dept: 'Cardiology',
    status: 'observation',
    statusLabel: 'Observation',
    dx: 'Decompensated HF • IV Diuresis',
    hr: 86,
    bp: '126/74',
    spo2: 95,
    temp: '98.2°F',
    trend: [92, 90, 88, 87, 86, 85, 86],
    doc: 'Dr. J. Henderson',
    allergies: ['Aspirin (GI Bleed)'],
    meds: ['Furosemide 40mg IV BID', 'Lisinopril 10mg PO Daily'],
    orders: [{ label: 'Evening K+ & Creatinine Check', state: 'Scheduled' }],
  },
  {
    id: 'p5',
    initials: 'EV',
    name: 'Eleanor Vance',
    ageSex: '68F',
    mrn: 'MRN-984210',
    bed: 'Ward 4B • 402-B',
    dept: 'Cardiothoracic',
    status: 'stable',
    statusLabel: 'Stable',
    dx: 'Post-Op CABG • Day 2 Recovery',
    hr: 74,
    bp: '118/76',
    spo2: 98,
    temp: '98.4°F',
    trend: [77, 75, 76, 74, 73, 74, 74],
    doc: 'Dr. Elena Rostova',
    allergies: ['Penicillin (Rash)'],
    meds: ['Metoprolol 25mg PO BID', 'Atorvastatin 40mg QHS'],
    orders: [{ label: 'Portable CXR (PA/Lat)', state: 'Completed' }],
  },
  {
    id: 'p6',
    initials: 'PN',
    name: 'Priya Nair',
    ageSex: '44F',
    mrn: 'MRN-554102',
    bed: 'Ward 4B • 411-B',
    dept: 'General Surgery',
    status: 'stable',
    statusLabel: 'Stable',
    dx: 'Lap. Cholecystectomy • Day 1',
    hr: 76,
    bp: '122/78',
    spo2: 99,
    temp: '98.5°F',
    trend: [81, 79, 78, 77, 76, 75, 76],
    doc: 'Dr. M. Alverez',
    allergies: ['NKDA'],
    meds: ['Acetaminophen 1g PO Q6H', 'Ondansetron 4mg IV PRN'],
    orders: [{ label: 'Advance Diet to Soft Solids', state: 'Active' }],
  },
  {
    id: 'p7',
    initials: 'CL',
    name: 'Claire Lin',
    ageSex: '31F',
    mrn: 'MRN-612093',
    bed: 'Ward 4B • 414-C',
    dept: 'OB/GYN',
    status: 'discharge',
    statusLabel: 'Discharge Ready',
    dx: 'Post-Partum Day 1 • Rooming In',
    hr: 68,
    bp: '112/70',
    spo2: 99,
    temp: '98.1°F',
    trend: [72, 70, 69, 68, 69, 67, 68],
    doc: 'Dr. Sarah Jenkins',
    allergies: ['NKDA'],
    meds: ['Ibuprofen 600mg PO PRN'],
    orders: [{ label: 'Pharmacy Discharge Pack', state: 'Cleared' }],
  },
  {
    id: 'p8',
    initials: 'HB',
    name: 'Hannah Brooks',
    ageSex: '37F',
    mrn: 'MRN-442918',
    bed: 'Ward 4B • 416-A',
    dept: 'Internal Med',
    status: 'discharge',
    statusLabel: 'Discharge Ready',
    dx: 'Acute Pyelonephritis • PO Step-Down',
    hr: 71,
    bp: '110/68',
    spo2: 99,
    temp: '98.2°F',
    trend: [78, 75, 73, 72, 71, 70, 71],
    doc: 'Dr. Elena Rostova',
    allergies: ['NKDA'],
    meds: ['Cefpodoxime 200mg PO BID x7d'],
    orders: [{ label: 'Outpatient Follow-Up (7d)', state: 'Booked' }],
  },
];

const FIRST_NAMES = [
  'Manu',
  'Aarav',
  'Nadia',
  'Liam',
  'Zara',
  'Rohan',
  'Elena',
  'Tariq',
  'Sofia',
  'Vikram',
  'Maya',
  'Noah',
  'Chloe',
  'Arjun',
  'Fatima',
  'Lucas',
];
const LAST_NAMES = [
  'KR',
  'Mehta',
  'Rahman',
  'OConnor',
  'Patel',
  'Sharma',
  'Petrova',
  'Al-Mansoor',
  'Bennet',
  'Kapoor',
  'Nair',
  'Fernandez',
  'Tanaka',
  'Kulkarni',
  'Hassan',
  'Novak',
];
const PAT_DEPTS = ['Cardiology', 'Critical Care', 'Pulmonology', 'Gynecology', 'Internal Med', 'Orthopedics', 'Neurology'];
const PAT_DOCS = ['Dr. Nada Rahman', 'Dr. Elena Rostova', 'Dr. J. Henderson', 'Dr. K. Chen', 'Dr. Sarah Jenkins', 'Dr. M. Alverez'];
const PAT_STATUSES: Array<{ status: PatientRecord['status']; label: string }> = [
  { status: 'stable', label: 'Stable' },
  { status: 'observation', label: 'Observation' },
  { status: 'critical', label: 'Critical' },
  { status: 'discharge', label: 'Discharge Ready' },
];
const PAT_DX = [
  'Post-Op Recovery • Vitals Stable',
  'Hypertensive Urgency Monitoring',
  'Community-Acquired Pneumonia IV',
  'Chest Pain Rule-Out Telemetry',
  'Diabetic Ketoacidosis Step-Down',
  'OB/GYN Antenatal Observation',
  'Lumbar Laminectomy Rehab Day 2',
];

export const INITIAL_PATIENTS: PatientRecord[] = [
  ...CORE_PATIENTS,
  ...Array.from({ length: 112 }, (_, idx): PatientRecord => {
    const num = idx + 9;
    const fn = FIRST_NAMES[idx % FIRST_NAMES.length];
    const ln = LAST_NAMES[(idx * 3) % LAST_NAMES.length];
    const st = PAT_STATUSES[idx % PAT_STATUSES.length];
    const age = 24 + ((idx * 7) % 56);
    const sex = idx % 2 === 0 ? 'F' : 'M';
    return {
      id: `p${num}`,
      initials: `${fn[0]}${ln[0]}`.toUpperCase(),
      name: `${fn} ${ln}`,
      ageSex: `${age}${sex}`,
      mrn: `MRN-${String(410000 + num * 137)}`,
      bed: `Ward ${(idx % 4) + 1}${String.fromCharCode(65 + (idx % 3))} • ${300 + num}`,
      dept: PAT_DEPTS[idx % PAT_DEPTS.length],
      status: st.status,
      statusLabel: st.label,
      dx: PAT_DX[idx % PAT_DX.length],
      hr: 68 + ((idx * 5) % 48),
      bp: `${112 + (idx % 26)}/${68 + (idx % 18)}`,
      spo2: 94 + (idx % 6),
      temp: `${(98.0 + (idx % 9) * 0.2).toFixed(1)}°F`,
      trend: [74, 76, 75, 78, 77, 76, 75],
      doc: PAT_DOCS[idx % PAT_DOCS.length],
      allergies: idx % 4 === 0 ? ['Penicillin (Mild)'] : ['NKDA'],
      meds: ['Lactated Ringer 500mL IV', 'Omeprazole 40mg PO Daily'],
      orders: [{ label: 'CBC & BMP Morning Panel', state: idx % 3 === 0 ? 'Pending' : 'Ordered' }],
    };
  }),
];

const CORE_INVOICES: InvoiceRecord[] = [
  {
    id: 'INV-2026-4812',
    customer: 'Star Health TPA Corporate',
    unit: 'Inpatient Billing',
    date: '2026-11-26',
    due: '2026-12-10',
    amount: 48250,
    tax: 2412.5,
    status: 'pending',
    items: [
      { name: 'CABG Surgical Suite & ICU Package', qty: 1, rate: 38000 },
      { name: 'Cardiology Telemetry & Diagnostics', qty: 1, rate: 10250 },
    ],
  },
  {
    id: 'INV-2026-4809',
    customer: 'MediAssist Insurance Pool',
    unit: 'Emergency & Trauma',
    date: '2026-11-22',
    due: '2026-11-25',
    amount: 19400,
    tax: 970,
    status: 'overdue',
    items: [
      { name: 'Sepsis Resuscitation Bundle & Step-Down', qty: 1, rate: 14200 },
      { name: 'IV Antibiotics & STAT Pathology', qty: 1, rate: 5200 },
    ],
  },
  {
    id: 'INV-2026-4804',
    customer: 'Eleanor Vance (Self-Pay Co-Share)',
    unit: 'Ward 4B Acute',
    date: '2026-11-24',
    due: '2026-12-01',
    amount: 3450,
    tax: 172.5,
    status: 'paid',
    items: [
      { name: 'Private Suite Upgrade (2 Days)', qty: 2, rate: 1200 },
      { name: 'Discharge Pharmacy Co-Pay', qty: 1, rate: 1050 },
    ],
  },
  {
    id: 'INV-2026-4798',
    customer: 'Apex Diagnostics Referral',
    unit: 'Radiology PACS',
    date: '2026-11-20',
    due: '2026-11-24',
    amount: 12800,
    tax: 2304,
    status: 'overdue',
    items: [{ name: 'Cardiac MRI & Contrast Panels', qty: 4, rate: 3200 }],
  },
  {
    id: 'INV-2026-4791',
    customer: 'Northwell Corporate Wellness',
    unit: 'OPD Preventive',
    date: '2026-11-18',
    due: '2026-12-05',
    amount: 26500,
    tax: 1325,
    status: 'paid',
    items: [{ name: 'Executive Health Screening Cohort', qty: 25, rate: 1060 }],
  },
  {
    id: 'INV-2026-4786',
    customer: 'HDFC Ergo Cashless Claims',
    unit: 'General Surgery',
    date: '2026-11-27',
    due: '2026-12-12',
    amount: 16900,
    tax: 845,
    status: 'pending',
    items: [{ name: 'Laparoscopic Cholecystectomy Package', qty: 1, rate: 16900 }],
  },
];

const INV_CUSTOMERS = [
  'Star Health TPA Corporate',
  'MediAssist Insurance Pool',
  'HDFC Ergo Cashless Claims',
  'ICICI Lombard MedCare',
  'Bupa Global Health Desk',
  'Apex Diagnostics Referral',
  'Cigna Healthcare Partners',
  'Aetna International TPA',
];
const INV_UNITS = ['Inpatient Billing', 'Emergency & Trauma', 'OPD Preventive', 'Radiology PACS', 'General Surgery', 'Cardiology Lab'];
const INV_STATUSES: InvoiceRecord['status'][] = ['paid', 'pending', 'overdue'];

export const INITIAL_INVOICES: InvoiceRecord[] = [
  ...CORE_INVOICES,
  ...Array.from({ length: 109 }, (_, idx): InvoiceRecord => {
    const seq = 4780 - idx;
    const amt = 1800 + ((idx * 1350) % 44000);
    const day = String(1 + (idx % 28)).padStart(2, '0');
    const dueDay = String(1 + ((idx + 12) % 28)).padStart(2, '0');
    return {
      id: `INV-2026-${seq}`,
      customer: `${INV_CUSTOMERS[idx % INV_CUSTOMERS.length]}`,
      unit: INV_UNITS[idx % INV_UNITS.length],
      date: `2026-11-${day}`,
      due: `2026-12-${dueDay}`,
      amount: amt,
      tax: Number((amt * 0.05).toFixed(2)),
      status: INV_STATUSES[idx % INV_STATUSES.length],
      items: [{ name: 'Clinical Care & Diagnostic Bundle', qty: 1, rate: amt }],
    };
  }),
];

const APPT_VISIT_TYPES: AppointmentRecord['visitType'][] = ['Consultation', 'Emergency', 'Consultation', 'Follow-up', 'Walk-in'];
const APPT_GENDERS: AppointmentRecord['gender'][] = ['Female', 'Male', 'Female', 'Male', 'Other'];
const APPT_MARITAL: AppointmentRecord['maritalStatus'][] = ['Single', 'Married', 'Not set', 'Married', 'Not set'];
const APPT_BLOOD: AppointmentRecord['bloodGroup'][] = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-'];
const APPT_STATUSES: AppointmentRecord['status'][] = ['Scheduled', 'Checked In', 'In Consultation', 'Completed', 'Cancelled'];
const APPT_DEPTS = ['Gynecology', 'Cardiology', 'Pulmonology', 'General Medicine', 'Orthopedics', 'Pediatrics'];
const APPT_SLOTS = [
  '9:00 AM - 9:20 AM',
  '9:20 AM - 9:40 AM',
  '10:00 AM - 10:20 AM',
  '10:40 AM - 11:00 AM',
  '11:20 AM - 11:40 AM',
  '2:00 PM - 2:20 PM',
  '2:40 PM - 3:00 PM',
  '3:20 PM - 3:40 PM',
  '4:00 PM - 4:20 PM',
  '4:40 PM - 5:00 PM',
];

export const INITIAL_APPOINTMENTS: AppointmentRecord[] = Array.from({ length: 125 }, (_, idx): AppointmentRecord => {
  const num = idx + 1;
  const fn = FIRST_NAMES[idx % FIRST_NAMES.length];
  const ln = LAST_NAMES[(idx * 5) % LAST_NAMES.length];
  const dayNum = 22 + (idx % 9); // Nov 22 .. Nov 30
  const dateStr = `2026-11-${String(dayNum).padStart(2, '0')}`;
  const hr = String(5 + (idx % 12)).padStart(2, '0');
  const min = String((idx * 7) % 60).padStart(2, '0');
  return {
    id: `appt-${num}`,
    token: `APT-${String(1000 + num)}`,
    patientName: idx === 0 ? 'manu KR' : `${fn} ${ln}`,
    patientCode: idx === 0 ? 'MK-00245' : `PT-${String(245 + idx).padStart(5, '0')}`,
    phone: `+1 (555) ${String(200 + (idx % 799)).padStart(3, '0')}-${String(1000 + idx * 17).slice(0, 4)}`,
    gender: APPT_GENDERS[idx % APPT_GENDERS.length],
    maritalStatus: APPT_MARITAL[idx % APPT_MARITAL.length],
    bloodGroup: APPT_BLOOD[idx % APPT_BLOOD.length],
    visitType: APPT_VISIT_TYPES[idx % APPT_VISIT_TYPES.length],
    resourceType: 'Practitioner',
    dept: APPT_DEPTS[idx % APPT_DEPTS.length],
    practitioner: idx % 3 === 0 ? 'Dr. Nada Rahman' : PAT_DOCS[idx % PAT_DOCS.length],
    date: dateStr,
    slot: APPT_SLOTS[idx % APPT_SLOTS.length],
    createdDate: `${dayNum}-11-2026, ${hr}:${min} ${Number(hr) >= 12 ? 'PM' : 'AM'}`,
    status: APPT_STATUSES[idx % APPT_STATUSES.length],
    reason: idx % 2 === 0 ? 'General Consultation' : 'Follow-up & Lab Results Review',
    referredBy: idx % 4 === 0 ? 'City Care Clinic' : '',
  };
});

const GL_ACCOUNTS = [
  { code: '1010-CASH', name: 'Operating Bank - HDFC #4012' },
  { code: '1200-AR', name: 'Patient & TPA Receivables' },
  { code: '1410-INV', name: 'Pharmacy Inventory Control' },
  { code: '1650-CAPEX', name: 'Biomedical Equipment CapEx' },
  { code: '4100-REV', name: 'Clinical & Radiology Revenue' },
  { code: '5200-CONS', name: 'ICU & OT Consumables Expense' },
  { code: '2150-AP', name: 'Medical Vendor Payables' },
  { code: '5400-PAY', name: 'Clinician & Shift Payroll' },
];

const GL_COST_CENTERS = [
  'CC-ICU-01 • Critical Care',
  'CC-RAD-02 • Radiology PACS',
  'CC-PHR-03 • Central Pharmacy',
  'CC-SUR-04 • General Surgery',
  'CC-TPA-05 • Revenue Cycle',
  'CC-ADM-06 • Corporate Finance',
];

const GL_NARRATIONS = [
  'Cashless TPA claim batch settlement posted against IPD bills',
  'Sterile surgical consumables & cath-lab kit procurement',
  'Radiology MRI contrast & PACS maintenance allocation',
  'Outpatient diagnostic pharmacy dispensing summary',
  'Attending physician & specialist shift payroll accrual',
  'Biomedical ventilator calibration & preventive service',
  'Corporate wellness screening cohort milestone billing',
  'Statutory withholding tax & GST input credit adjustment',
];

const GL_VOUCHER_TYPES: LedgerEntryRecord['voucherType'][] = [
  'TPA Settlement',
  'Payment',
  'Receipt',
  'Journal',
  'Adjustment',
];

const GL_STATUSES: LedgerEntryRecord['status'][] = [
  'Reconciled',
  'Reconciled',
  'Posted',
  'Pending Audit',
  'Flagged',
];

export const INITIAL_LEDGER_ENTRIES: LedgerEntryRecord[] = (() => {
  let cumulativeBalance = 148500; // Opening Ledger Balance ($)
  return Array.from({ length: 84 }, (_, idx): LedgerEntryRecord => {
    const seq = 9084 - idx;
    const acct = GL_ACCOUNTS[idx % GL_ACCOUNTS.length];
    const contra = GL_ACCOUNTS[(idx + 3) % GL_ACCOUNTS.length];
    const isDebit = idx % 2 === 0;
    const baseAmt = 1450 + ((idx * 1725) % 28400);
    // Keep odd entries closely balanced against preceding even entries for realistic trial-balance parity
    const debit = isDebit ? baseAmt : 0;
    const credit = isDebit ? 0 : idx % 7 === 0 ? baseAmt + 450 : baseAmt;
    cumulativeBalance += debit - credit;
    const balanceType: 'Dr' | 'Cr' = cumulativeBalance >= 0 ? 'Dr' : 'Cr';
    const absBal = Math.abs(cumulativeBalance);
    const monthDay = 28 - Math.floor(idx / 3);
    const safeDay = String(Math.max(1, monthDay)).padStart(2, '0');
    const vType = GL_VOUCHER_TYPES[idx % GL_VOUCHER_TYPES.length];
    return {
      id: `gl-${seq}`,
      voucherNo: `JV-2026-${seq}`,
      voucherType: vType,
      postingDate: `2026-11-${safeDay}`,
      accountCode: acct.code,
      accountName: acct.name,
      contraAccount: `${contra.name} (${contra.code})`,
      costCenter: GL_COST_CENTERS[idx % GL_COST_CENTERS.length],
      narration: GL_NARRATIONS[idx % GL_NARRATIONS.length],
      referenceNo: `REF-${4100 + idx * 3}`,
      debit,
      credit,
      runningBalance: absBal,
      balanceType,
      balanceSideLabel: `${balanceType} Balance`,
      status: GL_STATUSES[idx % GL_STATUSES.length],
      postedBy: idx % 3 === 0 ? 'M. Deshmukh, CPA' : idx % 3 === 1 ? 'A. Menon' : 'S. Iyer',
    };
  });
})();

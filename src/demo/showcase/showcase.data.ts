import type { TableSchema } from '../../ui-engine/core/schemas/table.schema';
import type { FormSchema } from '../../ui-engine/core/schemas/form.schema';
import type { DetailSchema } from '../../ui-engine/core/schemas/detail.schema';
import type { EntitySchema } from '../../ui-engine/core/schemas/entity.schema';
import type { CanvasSchema } from '../../ui-engine/core/schemas/canvas.schema';
import type { TreeListSchema, TreeNodeItem } from '../../ui-engine/core/schemas/tree-list.schema';
import type { QuestionnaireSchema } from '../../ui-engine/core/schemas/questionnaire.schema';
import type { ChartSeriesSpec, DonutSegmentSpec } from '../../ui-engine/core/schemas/page.schema';
import type { KanbanCardItem } from '../../ui-engine/plugins/collections/KanbanBlock';
import type { CalendarEvent, CalendarResource } from '../../ui-engine/plugins/calendar/CalendarBlock';
import type { ScheduleCalendarEvent } from '../../ui-engine/plugins/calendar/AdvancedScheduleCalendar';
import type {
  SchedulerResourceOption,
  SchedulerSubjectOption,
} from '../../ui-engine/plugins/calendar/BookingScheduler';
import type { PreviewDocumentItem } from '../../ui-engine/plugins/doc-viewer/DocumentViewerDrawer';
import type { ApprovalStep } from '../../ui-engine/plugins/workflows/WorkflowBlocks';
import type { ChartDataPoint } from '../../ui-engine/plugins/charts/ChartBlock';

export type ShowcaseRouteId =
  | 'executive-overview'
  | 'erp-ledger'
  | 'forms-media'
  | 'record-360'
  | 'canvas-suite'
  | 'drive-repository'
  | 'questionnaire-suite'
  | 'plugins-studio'
  | 'security-auth'
  | 'engine-lab'
  | 'universal-components'
  | 'maps-suite';

export interface ShowcaseTransactionRow extends Record<string, unknown> {
  id: string;
  voucherNo: string;
  vendorName: string;
  department: 'Finance' | 'Clinical Ops' | 'Procurement' | 'Logistics';
  category: 'CapEx' | 'OpEx' | 'Pharmacy' | 'Services';
  amount: number;
  debit: number;
  credit: number;
  taxIdMasked: string;
  progressPct: number;
  trend: number[];
  status: 'Posted' | 'Pending Approval' | 'Flagged' | 'Draft';
  postedAt: string;
}

export const SHOWCASE_TRANSACTIONS: ShowcaseTransactionRow[] = Array.from({ length: 36 }, (_, idx) => {
  const num = 1001 + idx;
  const depts: ShowcaseTransactionRow['department'][] = ['Finance', 'Clinical Ops', 'Procurement', 'Logistics'];
  const cats: ShowcaseTransactionRow['category'][] = ['CapEx', 'OpEx', 'Pharmacy', 'Services'];
  const statuses: ShowcaseTransactionRow['status'][] = ['Posted', 'Pending Approval', 'Flagged', 'Draft'];
  const amount = 1250 + (idx % 9) * 840 + (idx % 3) * 125;
  const isDebit = idx % 2 === 0;
  return {
    id: `txn_${num}`,
    voucherNo: `VCH-2026-${num}`,
    vendorName: ['MedLine Surgical', 'Apex Cloud Infrastructure', 'Siemens Diagnostics', 'BlueDart Freight', 'KPMG Advisory', 'ThermoFisher Labs'][idx % 6],
    department: depts[idx % depts.length],
    category: cats[idx % cats.length],
    amount,
    debit: isDebit ? amount : 0,
    credit: isDebit ? 0 : amount,
    taxIdMasked: `27AABCU${String(4100 + idx)}D1Z${idx % 9}`,
    progressPct: Math.min(100, 35 + ((idx * 17) % 66)),
    trend: [24 + (idx % 5) * 4, 38 + (idx % 7) * 3, 30 + (idx % 6) * 5, 52 + (idx % 4) * 6, 46 + (idx % 9) * 3],
    status: statuses[idx % statuses.length],
    postedAt: `2026-11-${String((idx % 28) + 1).padStart(2, '0')}T0${(idx % 8) + 1}:30:00Z`,
  };
});

export const SHOWCASE_KPI_CARDS = [
  { label: 'Consolidated Revenue', value: '$4,820,400', delta: '+14.8%', tone: 'success' as const },
  { label: 'Open CAPA Findings', value: '7 Active', delta: '2 Critical', tone: 'warning' as const },
  { label: 'Reconciled Journals', value: '99.4%', delta: 'BigInt 0 drift', tone: 'primary' as const },
  { label: 'Published Instruments', value: '18 Live', delta: '94% Response', tone: 'info' as const },
];

export const SHOWCASE_AREA_CATEGORIES = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const SHOWCASE_AREA_SERIES: ChartSeriesSpec[] = [
  { id: 'rev', label: 'Recognized Revenue ($k)', values: [610, 685, 742, 790, 864, 920] },
  { id: 'opex', label: 'Operating Spend ($k)', values: [390, 410, 405, 430, 445, 460] },
];

export const SHOWCASE_DONUT_SEGMENTS: DonutSegmentSpec[] = [
  { id: 'hc', label: 'Healthcare ERP', value: 44 },
  { id: 'sc', label: 'Supply Chain', value: 27 },
  { id: 'gl', label: 'Treasury & GL', value: 19 },
  { id: 'hr', label: 'HR & Audits', value: 10 },
];

export const SHOWCASE_LEDGER_TABLE_SCHEMA: TableSchema<ShowcaseTransactionRow> = {
  id: 'showcase-erp-ledger',
  title: 'Enterprise General Ledger & Disbursement Control',
  subtitle: 'Pinned columns, BigInt currency aggregates, column borders, zebra stripes, saved views, filter builder & expandable vouchers',
  mode: 'fe',
  rowKey: 'id',
  data: SHOWCASE_TRANSACTIONS,
  paginationMode: 'numbered',
  pageSize: 10,
  pinFirstColumns: 2,
  pinActionsColumn: true,
  enableColumnBorders: true,
  enableStripedRows: true,
  enableColumnResize: true,
  enableColumnChooser: true,
  enableColumnReorder: true,
  enableTotalsFooter: true,
  enableHeaderFilters: true,
  enableFilterBuilder: true,
  filterMode: 'all',
  filterBarLayout: 'both',
  enableSavedViews: true,
  enableExport: true,
  enableRowSelection: true,
  bulkActionsPlacement: 'floating-bottom',
  enableRowExpansion: true,
  itemNoun: 'vouchers',
  predefinedFilters: [
    {
      id: 'status',
      field: 'status',
      label: 'Status',
      type: 'select',
      options: [
        { label: 'Posted', value: 'Posted' },
        { label: 'Pending Approval', value: 'Pending Approval' },
        { label: 'Flagged', value: 'Flagged' },
        { label: 'Draft', value: 'Draft' },
      ],
    },
    {
      id: 'department',
      field: 'department',
      label: 'Department',
      type: 'select',
      options: [
        { label: 'Finance', value: 'Finance' },
        { label: 'Clinical Ops', value: 'Clinical Ops' },
        { label: 'Procurement', value: 'Procurement' },
        { label: 'Logistics', value: 'Logistics' },
      ],
    },
  ],
  bulkActions: [
    { id: 'approve', label: 'Batch Post Vouchers', intent: 'primary' },
    { id: 'flag', label: 'Flag for Audit', intent: 'danger' },
  ],
  rowDetail: (row) => ({
    title: `Voucher ${row.voucherNo} — Audit Summary`,
    subtitle: `${row.vendorName} • ${row.department}`,
    items: [
      { label: 'Category', value: row.category },
      { label: 'Tax Registration', value: row.taxIdMasked, tone: 'primary' },
      { label: 'Settlement Status', value: row.status, tone: row.status === 'Flagged' ? 'danger' : 'success' },
    ],
  }),
  columns: [
    { id: 'voucherNo', header: 'Voucher #', accessorKey: 'voucherNo', format: 'copyable-code', width: 155, lockedVisible: true },
    { id: 'vendorName', header: 'Counterparty', accessorKey: 'vendorName', width: 185, sortable: true, filterable: true },
    { id: 'department', header: 'Dept', accessorKey: 'department', width: 125, filterable: true },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      format: 'badge',
      width: 150,
      badgeToneMap: { Posted: 'success', 'Pending Approval': 'warning', Flagged: 'danger', Draft: 'neutral' },
    },
    { id: 'debit', header: 'Debit', accessorKey: 'debit', format: 'currency', currencyCode: 'USD', zeroDisplay: '—', align: 'right', aggregate: 'sum', width: 130 },
    { id: 'credit', header: 'Credit', accessorKey: 'credit', format: 'currency', currencyCode: 'USD', zeroDisplay: '—', align: 'right', aggregate: 'sum', width: 130 },
    { id: 'taxIdMasked', header: 'Tax ID (Masked)', accessorKey: 'taxIdMasked', format: 'masked-id', privacySensitive: true, width: 165, masking: { enabled: true, mode: 'fe', strategy: 'last4', allowReveal: true } },
    { id: 'progressPct', header: 'Match %', accessorKey: 'progressPct', format: 'progress-bar', width: 120 },
    { id: 'trend', header: 'Velocity', accessorKey: 'trend', format: 'sparkline', width: 115 },
    { id: 'postedAt', header: 'Posted (UTC)', accessorKey: 'postedAt', format: 'datetime', width: 180 },
  ],
};

export const SHOWCASE_ERP_ORDER_FORM: FormSchema = {
  id: 'showcase-comprehensive-erp-form',
  schemaVersion: '2.4.0',
  autoSaveDraft: true,
  title: 'Purchase Order, FK Auto-Fill, TableForm, Draft Auto-Save & Compliance Capture',
  description: 'Select Customer/Vendor to trigger FK conditional locks, search Async Cost Centers, enter multi-line items in TableForm, capture avatar/signature, or simulate Backend 422 errors.',
  initialValues: {
    customerId: 'cust_apollo',
    gstin: '27AAACA1234F1Z2',
    taxRate: 12,
    costCenterPath: 'cc-clin-icu',
    fiscalMonth: '2026-11',
    fiscalQuarter: '2026-Q4',
    autoPostGl: false,
    billingModel: true,
    reviewWindow: { start: '2026-11-10', end: '2026-11-15' },
    nightShift: { start: '22:00', end: '06:00' },
    notesHtml: '<p>Urgent <strong>Cold-Chain</strong> surgical stock replenishment.</p>',
    tags: ['urgent', 'cold-chain', 'q4-capex'],
    otpCode: '482910',
    accentColor: '#4f46e5',
    brandGradient: 'linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%)',
    lines: [
      { sku: 'MED-INF-01', qty: 4, rate: 250, debit: 1000, credit: 0 },
      { sku: 'GL-AP-CLEARING', qty: 1, rate: 1000, debit: 0, credit: 1000 },
    ],
  },
  layout: [
    {
      kind: 'section',
      id: 'sec-fk',
      title: '1. Foreign-Key Selection Bindings, Async Creatable Select & Cost-Center Tree',
      children: [
        {
          kind: 'field',
          name: 'customerId',
          backendKey: 'customer_id',
          type: 'select',
          label: 'Counterparty Account (FK + Creatable)',
          colSpan: 4,
          creatable: {
            enabled: true,
            trigger: 'on-empty-or-no-match',
            strategy: 'inline-quick',
            labelTemplate: 'Quick-Add Vendor "{{query}}"',
            onQuickCreate: async (q) => ({
              label: `${q} (Newly Onboarded)`,
              value: `cust_${Date.now()}`,
              meta: { gstin: '27NEWV9999K1Z5', defaultTax: 18, creditTerms: 'NET-15' },
            }),
          },
          options: [
            { label: 'Apollo Diagnostics Ltd', value: 'cust_apollo', meta: { gstin: '27AAACA1234F1Z2', defaultTax: 12, creditTerms: 'NET-30' } },
            { label: 'MedTech Supplies Co', value: 'cust_medtech', meta: { gstin: '29AABCM9876E1Z1', defaultTax: 18, creditTerms: 'NET-45' } },
            { label: 'Walk-in Cash Account', value: 'cust_cash', meta: { gstin: '', defaultTax: 5, creditTerms: 'IMMEDIATE' } },
          ],
          selectionBindings: [
            {
              hydrateOnInitialLoad: 'lock-only',
              mappings: [
                { targetField: 'gstin', sourcePath: 'gstin', lockPolicy: 'when-populated', lockReason: 'Synced from Master' },
                { targetField: 'taxRate', sourcePath: 'defaultTax', lockPolicy: 'unlockable-by-role', lockReason: 'Policy Rate' },
                { targetField: 'paymentTerms', sourcePath: 'creditTerms', lockPolicy: 'always', lockReason: 'Contract Locked' },
              ],
            },
          ],
        },
        { kind: 'field', name: 'gstin', backendKey: 'gstin', type: 'text', label: 'Tax / GST Registration', colSpan: 4 },
        { kind: 'field', name: 'taxRate', backendKey: 'tax_rate', type: 'number', label: 'Tax Rate (%)', colSpan: 2 },
        { kind: 'field', name: 'paymentTerms', type: 'text', label: 'Terms', colSpan: 2 },
        {
          kind: 'field',
          name: 'costCenterPath',
          type: 'tree-select',
          label: 'Cost Center Hierarchy (TreeSelect)',
          colSpan: 6,
          selectSource: {
            driver: 'fe',
            treeNodes: [
              {
                id: 'cc-clin',
                label: 'Clinical Directorate',
                value: 'cc-clin',
                children: [
                  { id: 'cc-clin-icu', label: 'ICU Critical Care', value: 'cc-clin-icu', code: 'CC-101' },
                  { id: 'cc-clin-ot', label: 'Surgical Suite OT-2', value: 'cc-clin-ot', code: 'CC-102' },
                ],
              },
              {
                id: 'cc-fin',
                label: 'Finance & Shared Services',
                value: 'cc-fin',
                children: [
                  { id: 'cc-fin-ap', label: 'Payables Desk', value: 'cc-fin-ap', code: 'CC-201' },
                ],
              },
            ],
          },
        },
        { kind: 'field', name: 'fiscalMonth', type: 'month', label: 'Posting Month', colSpan: 3 },
        { kind: 'field', name: 'fiscalQuarter', type: 'quarter', label: 'Fiscal Quarter', colSpan: 3 },
      ],
    },
    {
      kind: 'section',
      id: 'sec-switches',
      title: '2. Enterprise Switches (Safety Confirm + Reveal Subfields + Binary Toggle)',
      children: [
        {
          kind: 'field',
          name: 'autoPostGl',
          type: 'switch',
          label: 'Auto-Post Verified Voucher to General Ledger',
          colSpan: 8,
          switchConfig: {
            variant: 'setting-row',
            intent: 'success',
            onLabel: 'LIVE',
            offLabel: 'MANUAL',
            showTrackLabels: true,
            safetyGuard: {
              mode: 'confirm',
              direction: 'on',
              confirmTitle: 'Confirm Auto-Post to Ledger?',
              confirmMessage: 'Approved entries will post balanced debit/credit vouchers automatically.',
            },
            revealFields: [
              { kind: 'field', name: 'clearingCostCenter', type: 'text', label: 'Target Clearing Cost Center', placeholder: 'e.g. CC-FIN-01' },
            ],
          },
        },
        {
          kind: 'field',
          name: 'billingModel',
          type: 'switch',
          label: 'Pricing Basis',
          colSpan: 4,
          switchConfig: { variant: 'binary-toggle', onLabel: 'Gross', offLabel: 'Net', intent: 'primary' },
        },
      ],
    },
    {
      kind: 'section',
      id: 'sec-temporal-rich',
      title: '3. Advanced Temporal Pickers, RichText & Webcam Avatar',
      children: [
        { kind: 'field', name: 'scheduledAt', type: 'datetime', label: 'Dispatch Slot', colSpan: 4, temporalConfig: { timeUiMode: 'column-drum', allowedTimeUiModes: ['column-drum'], allowTimeModeSwitch: false, enableSmartParse: true } },
        { kind: 'field', name: 'reviewWindow', type: 'date-range', label: 'Inspection Window', colSpan: 4 },
        { kind: 'field', name: 'nightShift', type: 'time-range', label: 'Receiving Shift (Overnight)', colSpan: 4, temporalConfig: { preserveDurationOnStartChange: true, allowOvernightShift: true } },
        { kind: 'field', name: 'notesHtml', type: 'richtext', label: 'Procurement Notes (RichText + XSS Guard)', colSpan: 7, richTextConfig: { outputFormat: 'html', minHeightPx: 140 } },
        { kind: 'field', name: 'officerAvatar', type: 'webcam-avatar', label: 'Authorizing Officer Portrait', colSpan: 5, avatarConfig: { shape: 'circle', targetMaxKb: 80, enableWebcam: true, enableCrop: true } },
      ],
    },
    {
      kind: 'section',
      id: 'sec-tableform',
      title: '4. High-Speed TableForm (BigInt Balance, Drag-Fill, Compute & TSV Paste)',
      children: [
        {
          kind: 'field',
          name: 'lines',
          type: 'table-form',
          label: 'Accounting & Line Allocation Grid',
          colSpan: 12,
          tableFormConfig: {
            editMode: 'always-inline',
            enableColumnBorders: true,
            enableStripedRows: true,
            enableDragFill: true,
            enableQuickScanBar: true,
            balanceRules: [{ leftField: 'debit', rightField: 'credit', allowAutoBalanceLine: true }],
            columns: [
              { name: 'sku', type: 'text', label: 'Account / SKU', required: true, width: 260, minWidth: 190 },
              { name: 'qty', type: 'number', label: 'Qty', defaultValue: 1, aggregate: 'sum', aggregatePrecision: 0, width: 100, minWidth: 82, align: 'right' },
              { name: 'rate', type: 'currency', label: 'Rate', defaultValue: 0, width: 150, minWidth: 120, align: 'right' },
              { name: 'total', type: 'currency', label: 'Line Amt', compute: 'qty * rate', aggregate: 'sum', aggregatePrecision: 2, width: 155, minWidth: 125, align: 'right' },
              { name: 'debit', type: 'currency', label: 'Debit', defaultValue: 0, aggregate: 'sum', aggregatePrecision: 2, width: 165, minWidth: 135, align: 'right' },
              { name: 'credit', type: 'currency', label: 'Credit', defaultValue: 0, aggregate: 'sum', aggregatePrecision: 2, width: 165, minWidth: 135, align: 'right' },
            ],
          },
        },
      ],
    },
    {
      kind: 'section',
      id: 'sec-specialty',
      title: '5. Specialty ERP Inputs (Signature, Annotation, Phone, Color, OTP, Tags, Code)',
      children: [
        { kind: 'field', name: 'contactPhone', type: 'phone', label: 'Vendor Escalation Phone', colSpan: 4 },
        { kind: 'field', name: 'accentColor', type: 'color', label: 'Label Color Token (APCA/OKLCH)', colSpan: 4 },
        { kind: 'field', name: 'otpCode', type: 'otp', label: 'Approval PIN', colSpan: 4, otpConfig: { length: 6 } },
        {
          kind: 'grid', columns: 12, colSpan: 12, align: 'stretch',
          children: [
            {
              kind: 'grid', columns: 12, colSpan: 6,
              children: [
                { kind: 'field', name: 'brandGradient', type: 'color-gradient', label: 'Portal Header Gradient Designer', colSpan: 12 },
                { kind: 'field', name: 'tags', type: 'tags', label: 'Audit Tags', colSpan: 12 },
              ],
            },
            { kind: 'field', name: 'complianceDocs', type: 'file', label: 'Compliance Pack (Magic-Byte + Queue)', colSpan: 6,
              uiOverride: { stretch: true }, fileConfig: { multiple: true, verifyMagicBytes: true, accept: ['.pdf', '.png', '.csv', '.xlsx'] } },
          ],
        },
        { kind: 'field', name: 'formulaExpr', type: 'code', label: 'Pricing Rule Snippet', colSpan: 12 },
        { kind: 'grid', columns: 12, colSpan: 12, align: 'stretch', children: [
          { kind: 'field', name: 'signOff', type: 'signature', label: 'Controller Sign-Off (Calligraphic Ink + SVG)', colSpan: 6, uiOverride: { stretch: true }, signatureConfig: { requireAttestationName: true, showTimestamp: true } },
                  { kind: 'field', name: 'inspectionMap', type: 'image-marker', label: 'Asset Inspection Marker', colSpan: 6, uiOverride: { stretch: true }, imageMarkerConfig: { allowedShapes: ['pin', 'circle', 'box', 'arrow', 'freehand'], toolLabels: { pin: 'Issue', circle: 'Region', box: 'Damage area', arrow: 'Direction', freehand: 'Contour' }, severityOptions: [{ value: 'blocker', label: 'Blocker', color: '#dc2626' }, { value: 'review', label: 'Needs review', color: '#d97706' }, { value: 'note', label: 'Note', color: '#0284c7' }], statusOptions: [{ value: 'open', label: 'Open' }, { value: 'verified', label: 'Verified' }], categories: ['Packaging', 'Seal', 'Temperature'], maxMarkers: 50, maxUploadBytes: 5242880, imageChangePolicy: 'clear', presetImages: [{ id: 'pallet', label: 'Cold-Chain Unit', imageUrl: 'https://placehold.co/480x240/e2e8f0/1e293b?text=Cold-Chain+Inspection+Diagram' }] } },
        ] },
      ],
    },
  ],
};

export const SHOWCASE_ENTITY_SCHEMA: EntitySchema = {
  entityId: 'erp_purchase_order',
  title: 'Purchase Order Record',
  fields: {
    poNumber: { kind: 'field', name: 'poNumber', type: 'text', label: 'PO Number' },
    vendorName: { kind: 'field', name: 'vendorName', type: 'text', label: 'Vendor Name' },
    department: { kind: 'field', name: 'department', type: 'text', label: 'Department' },
    totalAmount: { kind: 'field', name: 'totalAmount', type: 'currency', label: 'Order Value' },
    taxRegistration: { kind: 'field', name: 'taxRegistration', type: 'text', label: 'Vendor Tax ID', masking: { enabled: true, mode: 'fe', strategy: 'last4', allowReveal: true } },
    deliveryDate: { kind: 'field', name: 'deliveryDate', type: 'date', label: 'Expected Delivery' },
  },
  views: {
    edit: {
      id: 'po-entity-edit',
      title: 'Edit Purchase Order (Unified Entity View)',
      layout: [
        { kind: 'field-ref', fieldKey: 'poNumber', colSpan: 4 },
        { kind: 'field-ref', fieldKey: 'vendorName', colSpan: 4 },
        { kind: 'field-ref', fieldKey: 'department', colSpan: 4 },
        { kind: 'field-ref', fieldKey: 'totalAmount', colSpan: 4 },
        { kind: 'field-ref', fieldKey: 'taxRegistration', colSpan: 4 },
        { kind: 'field-ref', fieldKey: 'deliveryDate', colSpan: 4 },
      ],
    },
    quickDrawer: {
      id: 'po-quick-drawer',
      layout: 'single-column',
      hero: { titleField: 'poNumber', subtitleField: 'vendorName', statusField: 'status' },
      mainBlocks: [
        {
          id: 'qd-kv',
          kind: 'key-value-grid',
          columns: 2,
          items: [
            { key: 'department' },
            { key: 'totalAmount', format: 'currency' },
            { key: 'deliveryDate', format: 'date' },
          ],
        },
      ],
    },
    detail: {
      id: 'po-360-detail',
      layout: 'main-plus-right-rail',
      enableInlineFieldEdit: true,
      enableRecordStepping: true,
      hero: {
        titleField: 'vendorName',
        subtitleField: 'department',
        codeField: 'poNumber',
        statusField: 'status',
        slaDueAtField: 'slaDue',
        collapseOnScroll: true,
      },
      pinnedBanners: [
        {
          id: 'credit-guard',
          tone: 'warning',
          message: 'High-value PO above $25,000 requires Finance Controller co-signature before release.',
          visibleWhen: { field: 'totalAmount', op: 'gt', value: 25000 },
        },
      ],
      workflowRibbon: {
        stageField: 'stage',
        stages: [
          { id: 'draft', label: 'Draft' },
          { id: 'procurement', label: 'Procurement Review' },
          { id: 'finance', label: 'Finance Sign-Off' },
          { id: 'released', label: 'Released' },
        ],
      },
      mainBlocks: [
        {
          id: 'kv-core',
          kind: 'key-value-grid',
          title: 'Vendor & Commercial Metadata (Click Pencil to Inline-Edit, Eye to Audit-Reveal)',
          columns: 2,
          items: [
            { key: 'poNumber', copyable: true, inlineEditable: false },
            { key: 'vendorName', inlineEditable: true },
            { key: 'department', inlineEditable: true },
            { key: 'totalAmount', format: 'currency' },
            { key: 'taxRegistration', format: 'masked', auditReveal: true },
            { key: 'deliveryDate', format: 'date', inlineEditable: true },
          ],
        },
        {
          id: 'diff-block',
          kind: 'version-diff',
          title: 'Revision Comparison (v1 Draft → v2 Final)',
          leftRecordKey: 'prevRevision',
          rightRecordKey: 'currentRevision',
        },
      ],
      railBlocks: [
        {
          id: 'activity-rail',
          kind: 'activity-timeline',
          title: 'Audit & Change History',
          eventsKey: 'events',
          allowComments: true,
        },
        {
          id: 'attachments-rail',
          kind: 'attachment-gallery',
          title: 'Supporting Compliance Docs',
          filesKey: 'attachments',
        },
      ],
      printConfig: {
        expandAllTabs: true,
        hideActions: true,
        watermarkTemplate: 'VANGUARD ERP • AUDITED RECORD',
      },
    },
  },
};

export const SHOWCASE_DETAIL_SCHEMA: DetailSchema = SHOWCASE_ENTITY_SCHEMA.views.detail!;

export const SHOWCASE_DETAIL_RECORDS = [
  {
    poNumber: 'PO-2026-8841',
    vendorName: 'Siemens Healthineers AG',
    department: 'Radiology & CathLab',
    status: 'Finance Review',
    stage: 'finance',
    slaDue: '4h 20m remaining',
    totalAmount: 48500,
    taxRegistration: 'DE814928371',
    deliveryDate: '2026-12-08',
    prevRevision: { vendorName: 'Siemens Healthineers', totalAmount: 44000, deliveryDate: '2026-12-01' },
    currentRevision: { vendorName: 'Siemens Healthineers AG', totalAmount: 48500, deliveryDate: '2026-12-08' },
    events: [
      { id: 'e1', category: 'workflow', actor: 'A. Menon (Procurement)', timestamp: 'Yesterday 16:40', message: 'Submitted vendor quote for Finance Controller approval' },
      {
        id: 'e2',
        category: 'change',
        actor: 'S. Iyer',
        timestamp: 'Today 09:12',
        message: 'Updated commercial line value with extended warranty',
        diffs: [{ field: 'totalAmount', before: 44000, after: 48500 }],
      },
    ],
    attachments: [
      { id: 'a1', name: 'ISO_13485_Certificate.pdf', size: '1.4 MB' },
      { id: 'a2', name: 'Signed_SLA_Addendum.pdf', size: '680 KB' },
    ],
  },
  {
    poNumber: 'PO-2026-8842',
    vendorName: 'MedLine Cold-Chain Logistics',
    department: 'Central Pharmacy',
    status: 'Approved',
    stage: 'released',
    slaDue: 'On Track',
    totalAmount: 14200,
    taxRegistration: 'US943820112',
    deliveryDate: '2026-12-03',
    prevRevision: { vendorName: 'MedLine Logistics', totalAmount: 14200, deliveryDate: '2026-12-03' },
    currentRevision: { vendorName: 'MedLine Cold-Chain Logistics', totalAmount: 14200, deliveryDate: '2026-12-03' },
    events: [
      { id: 'e3', category: 'workflow', actor: 'Finance Bot', timestamp: 'Today 11:05', message: 'Auto-approved below threshold & released to vendor portal' },
    ],
    attachments: [{ id: 'a3', name: 'ColdChain_Manifest.pdf', size: '512 KB' }],
  },
];

export const SHOWCASE_WORKFLOW_CANVAS: CanvasSchema = {
  id: 'showcase-po-workflow',
  mode: 'workflow',
  source: {
    kind: 'graph',
    nodes: [
      { id: 'n_req', label: 'PO Requisition', subtitle: 'Department Lead', laneId: 'lane_req', status: 'approved', durationLabel: '12ms', x: 40, y: 60 },
      { id: 'n_proc', label: 'Vendor RFQ Check', subtitle: 'Procurement Desk', laneId: 'lane_proc', status: 'approved', durationLabel: '1h 10m', x: 300, y: 230 },
      { id: 'n_fin', label: 'CFO Threshold Gate', subtitle: '> $25k CapEx Rule', laneId: 'lane_fin', status: 'running', durationLabel: '42m', x: 560, y: 400 },
      { id: 'n_erp', label: 'Post GL Commitment', subtitle: 'Automated Ledger', laneId: 'lane_fin', status: 'pending', x: 820, y: 400 },
    ],
    edges: [
      { id: 'e_1', source: 'n_req', target: 'n_proc', active: true },
      { id: 'e_2', source: 'n_proc', target: 'n_fin', active: true },
      { id: 'e_3', source: 'n_fin', target: 'n_erp' },
    ],
  },
  layout: {
    algorithm: 'manual',
    enableSwimlanes: true,
    swimlanes: [
      { id: 'lane_req', label: 'Requester Unit' },
      { id: 'lane_proc', label: 'Procurement Compliance' },
      { id: 'lane_fin', label: 'Finance & Ledger Automation' },
    ],
  },
  interaction: { allowConnect: true, allowEdgeSpliceInsert: true, allowNodeDrag: true },
  chrome: { backdrop: 'dots', showMinimap: true, showControls: true, allowExports: ['json'] },
  executionSteps: [
    { stepIndex: 0, timestamp: '09:00', activeNodeIds: ['n_req'], activeEdgeIds: ['e_1'], nodeStatuses: { n_req: 'running', n_proc: 'pending', n_fin: 'idle', n_erp: 'idle' } },
    { stepIndex: 1, timestamp: '09:15', activeNodeIds: ['n_proc'], activeEdgeIds: ['e_2'], nodeStatuses: { n_req: 'approved', n_proc: 'approved', n_fin: 'running', n_erp: 'idle' } },
    { stepIndex: 2, timestamp: '10:02', activeNodeIds: ['n_erp'], activeEdgeIds: ['e_3'], nodeStatuses: { n_req: 'approved', n_proc: 'approved', n_fin: 'approved', n_erp: 'approved' } },
  ],
};

export const SHOWCASE_ORG_TREE_CANVAS: CanvasSchema<{ headcount: number }> = {
  id: 'showcase-org-tree',
  mode: 'tree',
  source: {
    kind: 'tree-nested',
    roots: [
      {
        id: 'hq',
        label: 'Vanguard Group HQ',
        subtitle: 'Chief Operations',
        avatarText: 'VG',
        data: { headcount: 2 },
        children: [
          {
            id: 'med',
            label: 'Clinical Directorate',
            subtitle: 'VP Medical Ops',
            avatarText: 'CD',
            data: { headcount: 4 },
            children: [
              { id: 'icu', label: 'Intensive Care (ICU)', avatarText: 'IC', data: { headcount: 28 } },
              { id: 'er', label: 'Emergency Triage', avatarText: 'ER', data: { headcount: 22 } },
              { id: 'rad', label: 'Diagnostic Imaging', avatarText: 'RD', data: { headcount: 14 } },
              { id: 'lab', label: 'Pathology Lab', avatarText: 'LB', data: { headcount: 18 } },
            ],
          },
          {
            id: 'fin',
            label: 'Finance & Treasury',
            subtitle: 'Group CFO',
            avatarText: 'FN',
            data: { headcount: 3 },
            children: [
              { id: 'gl', label: 'General Ledger Desk', avatarText: 'GL', data: { headcount: 9 } },
              { id: 'ap', label: 'Payables & Tax', avatarText: 'AP', data: { headcount: 11 } },
            ],
          },
        ],
      },
    ],
  },
  layout: {
    algorithm: 'tidy-tree',
    orientation: 'top-down',
    compactLeafGridColumns: 2,
    rollupFieldKey: 'headcount',
    rollupLabelPrefix: 'Staff: ',
  },
  interaction: {
    allowReparent: true,
    allowSubtreeCollapse: true,
    enableLineageHighlight: true,
    enableSearchJump: true,
  },
  chrome: { backdrop: 'dots', showBreadcrumbs: true, allowOutlinerFlip: true, allowExports: ['json'] },
};

export const SHOWCASE_DRIVE_SCHEMA: TreeListSchema<{ size?: string; owner?: string; updated?: string }> = {
  id: 'showcase-drive-tree',
  viewMode: 'drive-table',
  allowMultiSelect: true,
  allowDragDrop: true,
  nodeTypes: {
    folder: { expandable: true, icons: { default: 'folder', expanded: 'folder-open' }, allowDropInto: true, allowRename: true },
    lockedFolder: { expandable: true, icons: { default: 'lock', locked: 'lock' }, allowDropInto: false },
    pdf: { expandable: false, icons: { default: 'pdf' } },
    sheet: { expandable: false, icons: { default: 'spreadsheet' } },
  },
  columns: [
    { id: 'owner', label: 'Owner', width: 120, accessor: (n) => n.data?.owner ?? 'System' },
    { id: 'updated', label: 'Modified', width: 115, accessor: (n) => n.data?.updated ?? 'Today' },
    { id: 'size', label: 'Size', width: 90, align: 'right', accessor: (n) => n.data?.size ?? '—' },
  ],
  actions: [
    { id: 'rename', label: 'Rename', placement: 'both', effect: 'rename', appliesTo: ['expandable', 'leaf'], onAction: () => {} },
    { id: 'open', label: 'Inspect', placement: 'menu', appliesTo: ['leaf'], onAction: () => {} },
  ],
  loadChildren: async (node) => {
    await new Promise((r) => setTimeout(r, 220));
    return [
      { id: `${node.id}_lazy_1`, label: 'Q4_Compliance_Report.pdf', nodeType: 'pdf', data: { owner: 'Audit Bot', updated: 'Just now', size: '1.8 MB' } },
      { id: `${node.id}_lazy_2`, label: 'Variance_Matrix.xlsx', nodeType: 'sheet', data: { owner: 'Finance Desk', updated: 'Just now', size: '640 KB' } },
    ];
  },
};

export const SHOWCASE_DRIVE_ROOTS: Array<TreeNodeItem<{ size?: string; owner?: string; updated?: string }>> = [
  {
    id: 'drv_fin',
    label: '01 · Statutory Financial Audits',
    nodeType: 'folder',
    badge: { text: 'FY26', tone: 'primary' },
    data: { owner: 'CFO Office', updated: '2h ago' },
    children: [
      { id: 'drv_tb', label: 'Consolidated_Trial_Balance.xlsx', nodeType: 'sheet', data: { owner: 'A. Rao', updated: 'Today', size: '2.4 MB' } },
      { id: 'drv_tax', label: 'GST_Reconciliation_Summary.pdf', nodeType: 'pdf', data: { owner: 'S. Iyer', updated: 'Yesterday', size: '910 KB' } },
    ],
  },
  {
    id: 'drv_lazy',
    label: '02 · Clinical NABH Archive (Click to Lazy-Load)',
    nodeType: 'folder',
    hasChildren: true,
    badge: { text: 'Remote BE', tone: 'primary' },
    data: { owner: 'Quality Assurance', updated: '3d ago' },
  },
  {
    id: 'drv_sealed',
    label: '03 · Board Compensation Vault (Locked)',
    nodeType: 'lockedFolder',
    locked: true,
    badge: { text: 'Restricted', tone: 'warning' },
    data: { owner: 'Secretariat', updated: 'Locked' },
  },
];

export const SHOWCASE_QUESTIONNAIRE: QuestionnaireSchema = {
  id: 'showcase_nabh_readiness',
  version: 1,
  status: 'draft',
  title: 'NABH Safety & Employee Readiness Instrument',
  description: 'Supports Audit Tri-State (Fail -> CAPA Evidence), Loop & Merge, Carry-Forward, eNPS, Matrix, Ranking, and k-Anonymity Analytics.',
  category: 'quality-audit',
  defaultLayout: 'audit-split',
  allowRespondentLayoutSwitch: true,
  anonymity: { mode: 'confidential', minKAnonymity: 3 },
  scoringConfig: {
    mode: 'percentage',
    showLiveScoreToRespondent: true,
    bands: [
      { id: 'compliant', label: 'Accredited / Pass', minScore: 80, maxScore: 100, tone: 'success' },
      { id: 'observe', label: 'Conditional Observation', minScore: 60, maxScore: 79, tone: 'warning', triggerActionId: 'schedule_followup' },
      { id: 'critical', label: 'Immediate CAPA Required', minScore: 0, maxScore: 59, tone: 'danger', triggerActionId: 'create_capa_ticket' },
    ],
  },
  sections: [
    {
      id: 'sec_scope',
      title: 'Section 1: Ward Scope & Safety Compliance',
      assignedRole: 'auditor',
      questions: [
        {
          id: 'q_wards',
          code: 'SCOPE_01',
          type: 'multi-choice',
          prompt: 'Select wards covered in today\'s inspection:',
          options: [
            { id: 'w_icu', value: 'icu', label: 'ICU Block A' },
            { id: 'w_ot', value: 'ot', label: 'Modular OT' },
            { id: 'w_none', value: 'none', label: 'No Wards Audited', isExclusive: true, pinPosition: 'bottom' },
          ],
        },
        {
          id: 'q_crash_cart',
          code: 'IPC_02',
          type: 'audit-tristate',
          prompt: 'Are emergency defibrillators & crash cart drugs sealed and logged daily?',
          required: true,
          scoring: { enabled: true, maxPoints: 20, dimensions: ['safety', 'compliance'] },
          options: [
            { id: 'pass', value: 'pass', label: 'Pass', weight: 20 },
            {
              id: 'fail',
              value: 'fail',
              label: 'Fail',
              weight: 0,
              requireFollowUp: { comment: true, commentLabel: 'Root cause & CAPA action', evidenceFile: true },
              triggers: { spawnCapa: true },
            },
            { id: 'na', value: 'na', label: 'N/A', weight: 0, excludeFromDenominator: true, pinPosition: 'bottom' },
          ],
        },
        {
          id: 'q_team_enps',
          code: 'CULTURE_NPS',
          type: 'nps',
          prompt: 'How strongly do staff feel empowered to report safety near-misses?',
          scoring: { enabled: true, maxPoints: 10, dimensions: ['culture'] },
        },
      ],
    },
    {
      id: 'sec_loop',
      title: 'Section 2: Ward Verification Loop',
      loopForEachSelected: {
        sourceQuestionId: 'q_wards',
        titleTemplate: 'Ward Check: {{loopItem.label}}',
      },
      questions: [
        {
          id: 'q_ward_ready',
          type: 'likert',
          prompt: 'Rate shift handover clarity in {{loopItem.label}}:',
          likertConfig: { points: 5, leftAnchor: 'Poor', rightAnchor: 'Exemplary' },
          scoring: { enabled: true, maxPoints: 5, dimensions: ['operations'] },
        },
      ],
    },
  ],
};

export const SHOWCASE_QUESTIONNAIRE_SUBMISSIONS = [
  { id: 's1', groupKey: 'ICU Wing', answers: { q_crash_cart: 'pass', q_team_enps: 9 } },
  { id: 's2', groupKey: 'ICU Wing', answers: { q_crash_cart: 'pass', q_team_enps: 10 } },
  { id: 's3', groupKey: 'ICU Wing', answers: { q_crash_cart: 'fail', q_team_enps: 6 } },
  { id: 's4', groupKey: 'Pediatric Desk', answers: { q_crash_cart: 'pass', q_team_enps: 8 } },
];

export const SHOWCASE_KANBAN_COLUMNS = [
  { id: 'backlog', title: 'Audit Intake' },
  { id: 'in_progress', title: 'CAPA Remediation' },
  { id: 'verified', title: 'Verified & Closed' },
];

export const SHOWCASE_KANBAN_ITEMS: KanbanCardItem[] = [
  { id: 'k1', columnId: 'backlog', title: 'Cold-Chain Temp Logger Calibration', subtitle: 'Pharmacy Block B', tag: 'High SLA' },
  { id: 'k2', columnId: 'in_progress', title: 'Vendor ISO Certificate Renewal', subtitle: 'Procurement Compliance', tag: 'Q4 Audit' },
  { id: 'k3', columnId: 'verified', title: 'BigInt Ledger Rounding Sign-off', subtitle: 'Treasury Control', tag: 'Verified' },
];

export const SHOWCASE_CALENDAR_RESOURCES: CalendarResource[] = [
  { id: 'r_auditor', name: 'Lead Auditor Desk' },
  { id: 'r_ot', name: 'Suite OT-2' },
];

export const SHOWCASE_CALENDAR_EVENTS: CalendarEvent[] = [
  { id: 'ev1', title: 'NABH Mock Inspection', date: '2026-11-29', startHour: 10, durationHours: 2, resourceId: 'r_auditor' },
  { id: 'ev2', title: 'Sterile Calibration', date: '2026-11-29', startHour: 14, durationHours: 1, resourceId: 'r_ot' },
];

export const SHOWCASE_BAR_DATA: ChartDataPoint[] = [
  { id: 'q1', label: 'Q1 FY26', value: 1120 },
  { id: 'q2', label: 'Q2 FY26', value: 1380 },
  { id: 'q3', label: 'Q3 FY26', value: 1540 },
  { id: 'q4', label: 'Q4 FY26', value: 1790 },
];

export const SHOWCASE_PREVIEW_DOCS: PreviewDocumentItem[] = [
  {
    id: 'doc-iso',
    name: 'ISO_13485_Compliance_Matrix.json',
    mime: 'application/json',
    sizeBytes: 4280,
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    scanStatus: 'verified',
    textContent: JSON.stringify(
      {
        standard: 'ISO 13485:2016 + NABH 5th Ed',
        auditedUnit: 'ICU Critical Care & Central Sterile Supply',
        controllerSignOff: 'Ananya Deshmukh (CFO Desk)',
        bigIntLedgerDrift: '0.0000',
        coldChainSensorsOnline: 48,
      },
      null,
      2
    ),
  },
  {
    id: 'doc-gl',
    name: 'GL_Settlement_Voucher_8841.txt',
    mime: 'text/plain',
    sizeBytes: 1890,
    sha256: '8f434346648f6b96df89dda901c5176b10a6d83961dd3c1ac88b59b2dc327aa4',
    scanStatus: 'verified',
    textContent:
      'VANGUARD ERP JOURNAL BATCH #8841\nCounterparty: Siemens Healthineers AG\nDebit GL-1420 CapEx Radiology: $48,500.00\nCredit GL-2100 Accounts Payable: $48,500.00\nBalance Assertion: PASS (BigInt 0 drift)',
  },
];

export const SHOWCASE_APPROVAL_STEPS: ApprovalStep[] = [
  { id: 'st-1', role: 'Department Head', approver: 'Dr. R. Subramanian', status: 'approved', slaText: 'Cleared in 18m' },
  { id: 'st-2', role: 'Procurement Compliance', approver: 'A. Menon', status: 'approved', slaText: 'ISO & GSTIN Verified' },
  { id: 'st-3', role: 'Finance Controller', approver: 'S. Iyer', status: 'pending', slaText: 'Due within 4h SLA' },
  { id: 'st-4', role: 'VP Treasury Release', approver: 'Ananya Deshmukh', status: 'pending', slaText: 'Awaiting Gate 3' },
];

export const SHOWCASE_SCHEDULE_CALENDAR_EVENTS: ScheduleCalendarEvent[] = [
  { id: 'sc1', title: 'NABH Audit Readiness', subtitle: 'ICU + Pharmacy', date: '2026-11-29', slotLabel: '09:30 AM', tone: 'primary' },
  { id: 'sc2', title: 'Statutory GST Close', subtitle: 'GL Consolidation', date: '2026-11-30', slotLabel: '02:00 PM', tone: 'success' },
  { id: 'sc3', title: 'Vendor SLA Review', subtitle: 'Siemens CathLab', date: '2026-11-25', slotLabel: '11:00 AM', tone: 'warning' },
];

export const SHOWCASE_BOOKING_SUBJECTS: SchedulerSubjectOption[] = [
  { id: 'subj-1', name: 'Meera Krishnan', code: 'PAT-90412', phone: '+91 98401 22109', ageSex: '42Y / F', gender: 'Female', bloodGroup: 'O+' },
  { id: 'subj-2', name: 'Rohan Malhotra', code: 'PAT-90418', phone: '+91 98200 44112', ageSex: '57Y / M', gender: 'Male', bloodGroup: 'A+' },
];

export const SHOWCASE_BOOKING_DEPARTMENTS = ['Cardiology & CathLab', 'Orthopedics', 'Radiology Imaging'];

export const SHOWCASE_BOOKING_RESOURCES: SchedulerResourceOption[] = [
  { id: 'res-1', name: 'Dr. Kavita Rao (MD)', kind: 'Practitioner', dept: 'Cardiology & CathLab', roleLabel: 'Senior Consultant' },
  { id: 'res-2', name: 'Suite OT-3 (Robotic)', kind: 'Location', dept: 'Orthopedics', roleLabel: 'Modular Operating Room' },
  { id: 'res-3', name: '3T MRI Diagnostic Bay', kind: 'Healthcare service', dept: 'Radiology Imaging', roleLabel: 'High-Tesla Scan' },
];

export function buildBenchmarkCanvasSchema(nodeCount = 500): CanvasSchema {
  const cols = 20;
  const nodes = Array.from({ length: nodeCount }, (_, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      id: `bench_${idx}`,
      label: `Node #${idx + 1}`,
      subtitle: row === 0 ? 'Root Cluster' : `Tier ${row} · Unit ${col}`,
      status: (['approved', 'running', 'pending', 'idle'] as const)[idx % 4],
      x: 40 + col * 240,
      y: 40 + row * 120,
      width: 196,
      height: 76,
    };
  });
  const edges = Array.from({ length: Math.max(0, nodeCount - 1) }, (_, idx) => ({
    id: `be_${idx}`,
    source: `bench_${Math.max(0, Math.floor((idx + 1) / 3) - 1)}`,
    target: `bench_${idx + 1}`,
    active: idx < 40,
  }));
  return {
    id: `showcase-bench-${nodeCount}`,
    mode: 'workflow',
    source: { kind: 'graph', nodes, edges },
    layout: { algorithm: 'manual' },
    interaction: { allowNodeDrag: true },
    chrome: { backdrop: 'dots', showMinimap: true, showControls: true },
  };
}

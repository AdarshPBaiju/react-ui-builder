import { defineForm, definePage } from '../../ui-engine/core/schemas/builders';

export const onboardingWizardPage = definePage({
  id: 'onboarding-wizard',
  title: 'Enterprise SaaS Onboarding & RBAC Wizard',
  subtitle: 'Branching multi-step wizard with PhoneField, TreeSelectField, Permission Matrix, and Split Summary.',
  badge: 'Wizard + Matrix',
  blocks: [
    {
      kind: 'hero',
      id: 'onb-hero',
      eyebrow: 'Workspace Provisioning',
      title: 'Configure Organization, Regions & Access Matrix',
      subtitle: 'All fields, branching steps, and styling respond live to src/ui-host/ui-control.config.ts.',
    },
    {
      kind: 'form',
      id: 'onb-form-block',
      bindPageNamespace: 'onboarding',
      colSpan: 12,
      form: defineForm({
        id: 'onboarding-form',
        initialValues: {
          accountType: 'enterprise',
          orgName: 'Acme Robotics Pvt Ltd',
          adminPhone: '+919876543210',
          departments: ['eng-fe'],
          team: [{ fullName: 'Adarsh Rao', email: 'adarsh@acme.dev', role: 'Admin' }],
        },
        layout: [
          {
            kind: 'wizard',
            id: 'onb-wiz',
            steps: [
              {
                id: 'step-org',
                title: 'Organization Profile',
                description: 'Choose account tier and primary contact details.',
                children: [
                  {
                    kind: 'grid',
                    columns: 12,
                    children: [
                      {
                        kind: 'field',
                        name: 'accountType',
                        type: 'radio-group',
                        presentation: 'card',
                        label: 'Account Tier',
                        colSpan: 12,
                        options: [
                          { label: 'Individual / Startup', value: 'individual', sublabel: 'Fast 2-step setup' },
                          { label: 'Enterprise Multi-Tenant', value: 'enterprise', sublabel: 'Includes RBAC & SSO matrix' },
                        ],
                      },
                      { kind: 'field', name: 'orgName', type: 'text', label: 'Organization Name', colSpan: 6, validation: { required: true } },
                      { kind: 'field', name: 'adminPhone', type: 'phone', label: 'Primary Admin Phone', colSpan: 6, phoneConfig: { defaultCountry: 'IN', allowExtension: true } },
                      {
                        kind: 'field',
                        name: 'departments',
                        type: 'tree-select',
                        label: 'Target Org Units',
                        colSpan: 12,
                        selectSource: {
                          driver: 'fe',
                          treeNodes: [
                            {
                              id: 'eng',
                              label: 'Engineering',
                              value: 'eng',
                              children: [
                                { id: 'eng-fe', label: 'Frontend Platform', value: 'eng-fe' },
                                { id: 'eng-be', label: 'Distributed Systems', value: 'eng-be' },
                              ],
                            },
                            {
                              id: 'fin',
                              label: 'Finance & Ops',
                              value: 'fin',
                              children: [
                                { id: 'fin-ap', label: 'Accounts Payable', value: 'fin-ap' },
                                { id: 'fin-tax', label: 'Tax & Compliance', value: 'fin-tax' },
                              ],
                            },
                          ],
                        },
                      },
                    ],
                  },
                ],
              },
              {
                id: 'step-rbac',
                title: 'Team & RBAC Matrix',
                skipWhen: { field: 'accountType', op: 'eq', value: 'individual' },
                children: [
                  {
                    kind: 'repeater',
                    name: 'team',
                    label: 'Initial Team Members',
                    mode: 'cards',
                    allowReorder: true,
                    allowDuplicate: true,
                    fields: [
                      { kind: 'field', name: 'fullName', type: 'text', label: 'Full Name', colSpan: 4, validation: { required: true } },
                      { kind: 'field', name: 'email', type: 'email', label: 'Work Email', colSpan: 4, validation: { required: true, email: true } },
                      {
                        kind: 'field',
                        name: 'role',
                        type: 'select',
                        label: 'Role',
                        colSpan: 4,
                        options: [
                          { label: 'Admin', value: 'Admin' },
                          { label: 'Finance Approver', value: 'Approver' },
                          { label: 'Viewer', value: 'Viewer' },
                        ],
                      },
                    ],
                  },
                  {
                    kind: 'matrix',
                    name: 'rbacMatrix',
                    label: 'Module Permission Matrix',
                    cellType: 'checkbox',
                    rows: [
                      { id: 'invoices', label: 'Invoices & Billing' },
                      { id: 'users', label: 'User Management' },
                      { id: 'audit', label: 'Audit Logs' },
                    ],
                    columns: [
                      { id: 'read', label: 'Read' },
                      { id: 'write', label: 'Write' },
                      { id: 'approve', label: 'Approve' },
                    ],
                  },
                ],
              },
              {
                id: 'step-brand',
                title: 'Branding & Theme',
                children: [
                  {
                    kind: 'grid',
                    columns: 12,
                    children: [
                      {
                        kind: 'field',
                        name: 'brandColor',
                        type: 'color',
                        label: 'Workspace Brand Color',
                        colSpan: 6,
                        defaultValue: '#4f46e5',
                        colorConfig: { contrastAgainst: '#ffffff', wcagTarget: 'AA' },
                      },
                      { kind: 'field', name: 'goLiveDate', type: 'date', label: 'Go-Live Date (Calendar Popup)', colSpan: 6 },
                      {
                        kind: 'field',
                        name: 'rolloutWindow',
                        type: 'date-range',
                        label: 'Rollout Window + Presets',
                        colSpan: 6,
                        temporalConfig: { showPresets: true },
                      },
                      {
                        kind: 'field',
                        name: 'cutoverUtc',
                        type: 'datetime',
                        label: 'BE UTC Cutover (Toggle Local Conversion in UI Control)',
                        colSpan: 6,
                        defaultValue: '2026-11-28T14:30:00Z',
                        temporalConfig: { utcDisplayMode: 'inherit' },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    },
  ],
});

export const invoiceBuilderPage = definePage({
  id: 'invoice-builder',
  title: 'ERP Order, Invoice & Hybrid Row-Detail Grid',
  subtitle: 'Spreadsheet EditableGridForm (with Drawer/Modal RowEditor + topological compute DAG) paired with Live Invoice Preview & DataTable.',
  badge: 'EditableGrid + RowEditor',
  initialState: {
    invoice: { customerName: 'Vanguard Logistics', invoiceNumber: 'INV-2026-042', currency: 'USD', grandTotal: 2400 },
  },
  blocks: [
    {
      kind: 'kpi-strip',
      id: 'inv-kpis',
      metrics: [
        { id: 'm1', label: 'Invoice Subtotal', bindPath: 'invoice.subtotal', prefix: '$', delta: 'Auto-computed DAG', deltaTone: 'positive' },
        { id: 'm2', label: 'Tax (10%)', bindPath: 'invoice.tax', prefix: '$' },
        { id: 'm3', label: 'Grand Total', bindPath: 'invoice.grandTotal', prefix: '$', delta: 'Live sync', deltaTone: 'positive' },
        { id: 'm4', label: 'Active Lines', value: '2', delta: 'Supports Excel Ctrl+V' },
      ],
    },
    {
      kind: 'form',
      id: 'inv-form-block',
      bindPageNamespace: 'invoice',
      colSpan: 8,
      form: defineForm({
        id: 'invoice-form',
        initialValues: {
          customerName: 'Vanguard Logistics',
          invoiceNumber: 'INV-2026-042',
          currency: 'USD',
          taxRate: 0.1,
          items: [
            { sku: 'SRV-CLOUD', qty: 2, unitPrice: 1000, lineTotal: 2000, warehouse: 'BLR-01', hsnCode: '998314', notes: 'Annual cluster reserve' },
            { sku: 'SUP-ENT', qty: 1, unitPrice: 400, lineTotal: 400, warehouse: 'MUM-02', hsnCode: '998315', notes: '24x7 SLA' },
          ],
        },
        layout: [
          {
            kind: 'grid',
            columns: 12,
            children: [
              { kind: 'field', name: 'customerName', type: 'text', label: 'Customer', colSpan: 5, validation: { required: true } },
              { kind: 'field', name: 'invoiceNumber', type: 'text', label: 'Invoice #', colSpan: 4, validation: { required: true } },
              { kind: 'field', name: 'issueDate', type: 'date', label: 'Issue Date', colSpan: 3 },
              {
                kind: 'field',
                name: 'subtotal',
                type: 'currency',
                label: 'Subtotal',
                colSpan: 4,
                compute: { op: 'sum', args: ['$rows.items.lineTotal'], precision: 2 },
              },
              {
                kind: 'field',
                name: 'tax',
                type: 'currency',
                label: 'Tax',
                colSpan: 4,
                compute: { op: 'multiply', args: ['subtotal', 'taxRate'], precision: 2 },
              },
              {
                kind: 'field',
                name: 'grandTotal',
                type: 'currency',
                label: 'Grand Total',
                colSpan: 4,
                compute: { op: 'sum', args: ['subtotal', 'tax'], precision: 2 },
              },
            ],
          },
          {
            kind: 'repeater',
            name: 'items',
            label: 'Line Items (Click "Edit" for Hybrid Drawer/Modal Row Editor)',
            description: 'Only essential columns render inline; Warehouse, HSN & Notes live in RowDetailOverlay.',
            mode: 'editable-grid',
            allowExcelPaste: true,
            defaultItem: { sku: '', qty: 1, unitPrice: 0, lineTotal: 0 },
            rowEditor: {
              defaultSurface: 'drawer-right',
              allowUserSurfaceSwitch: true,
              commitMode: 'staged-apply',
              enableRowStepping: true,
            },
            summaryColumns: [
              { field: 'qty', aggregate: 'sum', label: 'Qty' },
              { field: 'lineTotal', aggregate: 'sum', label: 'Total' },
            ],
            fields: [
              { kind: 'field', name: 'sku', type: 'text', label: 'Item / SKU', gridPlacement: 'inline-pinned', validation: { required: true } },
              { kind: 'field', name: 'qty', type: 'number', label: 'Qty', gridPlacement: 'inline-pinned', validation: { required: true, min: 1 } },
              { kind: 'field', name: 'unitPrice', type: 'currency', label: 'Unit Price', gridPlacement: 'inline' },
              {
                kind: 'field',
                name: 'lineTotal',
                type: 'currency',
                label: 'Line Total',
                gridPlacement: 'inline-pinned',
                compute: { op: 'multiply', args: ['$row.qty', '$row.unitPrice'], precision: 2 },
              },
              { kind: 'field', name: 'warehouse', type: 'text', label: 'Warehouse', gridPlacement: 'overlay-only' },
              { kind: 'field', name: 'hsnCode', type: 'text', label: 'HSN / SAC Code', gridPlacement: 'overlay-only', validation: { required: true } },
              { kind: 'field', name: 'notes', type: 'textarea', label: 'Line Notes', gridPlacement: 'overlay-only' },
            ],
            itemLayout: [
              {
                kind: 'tabs',
                id: 'row-tabs',
                tabs: [
                  {
                    id: 'rt-core',
                    label: 'Pricing & Core',
                    children: [
                      {
                        kind: 'grid',
                        columns: 12,
                        children: [
                          { kind: 'field', name: 'sku', type: 'text', label: 'Item / SKU', colSpan: 6, validation: { required: true } },
                          { kind: 'field', name: 'qty', type: 'number', label: 'Quantity', colSpan: 3 },
                          { kind: 'field', name: 'unitPrice', type: 'currency', label: 'Unit Price', colSpan: 3 },
                        ],
                      },
                    ],
                  },
                  {
                    id: 'rt-tax',
                    label: 'Tax & Logistics',
                    children: [
                      {
                        kind: 'grid',
                        columns: 12,
                        children: [
                          { kind: 'field', name: 'warehouse', type: 'text', label: 'Warehouse', colSpan: 6 },
                          { kind: 'field', name: 'hsnCode', type: 'text', label: 'HSN / SAC Code', colSpan: 6, validation: { required: true } },
                          { kind: 'field', name: 'notes', type: 'textarea', label: 'Fulfillment Notes', colSpan: 12 },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      }),
    },
    {
      kind: 'live-binding-preview',
      id: 'inv-preview',
      title: 'Printable Invoice Live Preview',
      namespace: 'invoice',
      template: 'invoice',
      colSpan: 4,
    },
    {
      kind: 'data-table',
      id: 'inv-ledger-table',
      colSpan: 12,
      table: {
        id: 'ledger-table',
        title: 'Recent Invoices (Predefined Quick Filters + Advanced Filter Builder + UTC Policy)',
        mode: 'fe',
        filterMode: 'both',
        enableColumnChooser: true,
        enableFilterBuilder: true,
        enableSavedViews: true,
        enableExport: true,
        enableRowSelection: true,
        predefinedFilters: [
          { id: 'qf-status', field: 'status', label: 'Status', type: 'chips' },
          { id: 'qf-region', field: 'region', label: 'Region', type: 'select', autoOptionsFromData: true },
          { id: 'qf-amt', field: 'amount', label: 'Amount ($)', type: 'number-range' },
          {
            id: 'qf-overdue-big',
            field: 'status',
            label: 'Overdue >= $10k',
            type: 'preset',
            presentation: 'dropdown',
            presetConditions: [
              { id: 'p1', field: 'status', op: 'eq', value: 'Overdue' },
              { id: 'p2', field: 'amount', op: 'gte', value: 10000 },
            ],
          },
        ],
        columns: [
          { id: 'invoiceNo', header: 'Invoice #', format: 'copyable-code', lockedVisible: true, priority: 1 },
          { id: 'customer', header: 'Customer', group: 'Account', priority: 1 },
          { id: 'amount', header: 'Amount', format: 'currency', group: 'Financials', priority: 1, filterType: 'number' },
          {
            id: 'status',
            header: 'Status',
            format: 'badge',
            badgeToneMap: { Paid: 'success', Pending: 'warning', Overdue: 'danger' },
            priority: 2,
          },
          { id: 'issuedUtc', header: 'Issued (BE UTC / Opt-In Local)', format: 'datetime', utcDisplayMode: 'inherit', priority: 2 },
          { id: 'region', header: 'Region', group: 'Account', defaultVisible: true, priority: 2 },
          {
            id: 'taxId',
            header: 'Tax Ref (Masked ID)',
            group: 'Financials',
            format: 'masked-id',
            masking: { mode: 'inherit', strategy: 'first-last', showFirst: 4, showLast: 3 },
            defaultVisible: true,
            priority: 2,
          },
        ],
        data: [
          { id: '1', invoiceNo: 'INV-2026-041', customer: 'Vanguard Logistics', amount: 14800, status: 'Paid', issuedUtc: '2026-11-28T09:15:00Z', region: 'APAC', taxId: 'GSTIN-29AAA' },
          { id: '2', invoiceNo: 'INV-2026-042', customer: 'Helios Energy', amount: 8920, status: 'Pending', issuedUtc: '2026-11-27T18:30:00Z', region: 'EMEA', taxId: 'VAT-DE992' },
          { id: '3', invoiceNo: 'INV-2026-043', customer: 'Northstar Bio', amount: 22450, status: 'Overdue', issuedUtc: '2026-11-25T06:00:00Z', region: 'NA', taxId: 'EIN-88-12' },
          { id: '4', invoiceNo: 'INV-2026-044', customer: 'Zenith Aero', amount: 5300, status: 'Paid', issuedUtc: '2026-11-24T12:45:00Z', region: 'APAC', taxId: 'GSTIN-27BBB' },
        ],
        rowActions: [
          { id: 'inspect', label: 'Inspect Doc', actionType: 'open-drawer', intent: 'primary' },
        ],
      },
    },
  ],
});

export const clinicalIntakePage = definePage({
  id: 'clinical-intake',
  title: 'Clinical Intake, KYC Documents & Approvals',
  subtitle: 'AccordionStepper layout, Magic-Byte FileUploadField with structured KYC slots, and DocumentViewerDrawer.',
  badge: 'Files + DocViewer',
  blocks: [
    {
      kind: 'form',
      id: 'clin-form',
      colSpan: 12,
      form: defineForm({
        id: 'clinical-form',
        initialValues: { patientName: 'Meera Nair', allergiesPresent: true },
        layout: [
          {
            kind: 'accordion',
            id: 'clin-acc',
            stepperMode: true,
            allowMultiple: true,
            panels: [
              {
                id: 'p1',
                title: 'Patient Identity & Triage',
                defaultOpen: true,
                children: [
                  {
                    kind: 'grid',
                    columns: 12,
                    children: [
                      { kind: 'field', name: 'patientName', type: 'text', label: 'Patient Name', colSpan: 6, validation: { required: true } },
                      { kind: 'field', name: 'contact', type: 'phone', label: 'Emergency Phone', colSpan: 6, phoneConfig: { defaultCountry: 'IN' } },
                      { kind: 'field', name: 'allergiesPresent', type: 'switch', label: 'Has Known Allergies?', colSpan: 4 },
                      {
                        kind: 'field',
                        name: 'allergyNotes',
                        type: 'textarea',
                        label: 'Allergy Details',
                        colSpan: 8,
                        visibleWhen: { field: 'allergiesPresent', op: 'eq', value: true },
                        requiredWhen: { field: 'allergiesPresent', op: 'eq', value: true },
                      },
                    ],
                  },
                ],
              },
              {
                id: 'p2',
                title: 'Structured KYC & Lab Reports (Magic-Byte Verified)',
                defaultOpen: true,
                children: [
                  {
                    kind: 'field',
                    name: 'kycSlots',
                    type: 'file',
                    label: 'Mandatory Verification Slots',
                    presentation: 'structured-slots',
                    fileConfig: {
                      verifyMagicBytes: true,
                      structuredSlots: [
                        { id: 'gov-id', label: 'Government ID (PDF/PNG)', required: true, accept: ['application/pdf', 'image/*'] },
                        { id: 'lab-rep', label: 'Recent Lab Summary', accept: ['application/pdf', 'image/*'] },
                      ],
                    },
                  },
                  {
                    kind: 'field',
                    name: 'attachments',
                    type: 'file',
                    label: 'Additional Attachments (All Enterprise Formats)',
                    fileConfig: {
                      verifyMagicBytes: true,
                      multiple: true,
                      maxSizeBytes: 10 * 1024 * 1024,
                      accept: ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.csv', '.xlsx', '.docx', '.json', '.txt'],
                    },
                  },
                ],
              },
            ],
          },
        ],
      }),
    },
  ],
});


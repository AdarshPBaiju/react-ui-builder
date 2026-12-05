import { EngineTextarea } from '../react/primitives/EngineInput';
import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Code2,
  Copy,
  Eye,
  FileCode2,
  FolderPlus,
  GripVertical,
  Layers,
  Monitor,
  Plus,
  Save,
  Settings2,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import type { FieldNode, FieldType, FormLayoutNode, FormSchema } from '../core/schemas/form.schema';
import type { TableSchema } from '../core/schemas/table.schema';
import { validateFormSchemaJSON } from '../core/schemas/validators';
import { serializeSchemaWithDiagnostics } from '../core/engines/schema-engine/serializer';
import { deepMerge } from '../core/engines/control-engine/resolver';
import type { BreakpointName, DeepPartial, UIControlConfig } from '../core/engines/control-engine/types';
import { EngineProvider } from '../react/providers/EngineProvider';
import { UIControlProvider, useUIControl } from '../react/providers/UIControlProvider';
import { useKeybinding } from '../react/keymap/KeymapProvider';
import { FormRenderer } from '../react/form/FormRenderer';
import { DataTableBlock } from '../react/table/DataTableBlock';
import { Button, EngineButton, IconButton } from '../react/primitives/Button';
import { StyledSelect } from '../react/primitives/StyledSelect';
import { Card } from '../react/primitives/SurfacePrimitives';
import { Badge } from '../react/primitives/BadgeAvatar';
import { Alert } from '../react/primitives/FeedbackStates';
import { StudioInspector, type StudioInspectorProps } from './StudioInspector';

export type StudioMode = 'form' | 'questionnaire' | 'table';

export type StudioPaletteItem =
  | { kind: 'field'; type: FieldType; label: string; colSpan: number; category: string }
  | { kind: 'section'; label: string; category: string }
  | { kind: 'grid'; label: string; columns: number; category: string }
  | { kind: 'tabs'; label: string; category: string }
  | { kind: 'accordion'; label: string; category: string }
  | { kind: 'wizard'; label: string; category: string }
  | { kind: 'repeater'; label: string; category: string };

export interface StudioPageProps {
  initialSchema?: FormSchema;
  initialTableSchema?: TableSchema;
  initialMode?: StudioMode;
  customPaletteItems?: StudioPaletteItem[];
  uiOverrides?: DeepPartial<UIControlConfig>;
  renderInspectorExtras?: StudioInspectorProps['renderInspectorExtras'];
  onSaveSchema?: (schema: FormSchema) => Promise<void> | void;
  onExportSchema?: (schema: FormSchema, tsCode: string) => void;
}

const STUDIO_PALETTE: StudioPaletteItem[] = [
  { kind: 'section', label: 'Section Group', category: 'Groups' },
  { kind: 'grid', label: '2-Column Grid Group', columns: 12, category: 'Groups' },
  { kind: 'tabs', label: 'Tabs Container', category: 'Groups' },
  { kind: 'accordion', label: 'Accordion Group', category: 'Groups' },
  { kind: 'wizard', label: 'Multi-Step Wizard', category: 'Groups' },
  { kind: 'repeater', label: 'Editable Grid Repeater', category: 'Groups' },
  { kind: 'field', type: 'text', label: 'Text Input', colSpan: 6, category: 'Core' },
  { kind: 'field', type: 'email', label: 'Email Input', colSpan: 6, category: 'Core' },
  { kind: 'field', type: 'password', label: 'Password Input', colSpan: 6, category: 'Core' },
  { kind: 'field', type: 'textarea', label: 'Multiline Notes', colSpan: 12, category: 'Core' },
  { kind: 'field', type: 'currency', label: 'Currency Input', colSpan: 4, category: 'Numeric' },
  { kind: 'field', type: 'number', label: 'Number Input', colSpan: 4, category: 'Numeric' },
  { kind: 'field', type: 'slider', label: 'Range Slider', colSpan: 6, category: 'Numeric' },
  { kind: 'field', type: 'rating', label: 'Star Rating', colSpan: 6, category: 'Numeric' },
  { kind: 'field', type: 'select', label: 'Advanced Select', colSpan: 6, category: 'Choice' },
  { kind: 'field', type: 'multi-select', label: 'Multi-Select Chips', colSpan: 6, category: 'Choice' },
  { kind: 'field', type: 'radio-group', label: 'Radio Question', colSpan: 12, category: 'Choice' },
  { kind: 'field', type: 'segmented-control', label: 'Segmented Control', colSpan: 6, category: 'Choice' },
  { kind: 'field', type: 'tree-select', label: 'Hierarchy Tree Select', colSpan: 6, category: 'Choice' },
  { kind: 'field', type: 'switch', label: 'Toggle Switch', colSpan: 4, category: 'Choice' },
  { kind: 'field', type: 'checkbox', label: 'Styled Checkbox', colSpan: 4, category: 'Choice' },
  { kind: 'field', type: 'phone', label: 'International Phone', colSpan: 6, category: 'Rich' },
  { kind: 'field', type: 'richtext', label: 'Rich Text Editor', colSpan: 12, category: 'Rich' },
  { kind: 'field', type: 'table-form', label: 'Editable TableForm', colSpan: 12, category: 'Rich' },
  { kind: 'field', type: 'webcam-avatar', label: 'Webcam Profile Avatar', colSpan: 6, category: 'Media' },
  { kind: 'field', type: 'date', label: 'Date Picker Popup', colSpan: 6, category: 'Temporal' },
  { kind: 'field', type: 'datetime', label: 'DateTime (UTC Control)', colSpan: 6, category: 'Temporal' },
  { kind: 'field', type: 'date-range', label: 'Date Range + Presets', colSpan: 6, category: 'Temporal' },
  { kind: 'field', type: 'time', label: 'Time Picker Popup', colSpan: 4, category: 'Temporal' },
  { kind: 'field', type: 'month', label: 'Month Picker', colSpan: 4, category: 'Temporal' },
  { kind: 'field', type: 'quarter', label: 'Quarter Picker', colSpan: 4, category: 'Temporal' },
  { kind: 'field', type: 'color', label: 'OKLCH Color Picker', colSpan: 6, category: 'Design' },
  { kind: 'field', type: 'color-gradient', label: 'Gradient Designer', colSpan: 6, category: 'Design' },
  { kind: 'field', type: 'file', label: 'Multi-Format File Upload', colSpan: 12, category: 'Media' },
];

const INITIAL_STUDIO_FORM: FormSchema = {
  id: 'studio-draft-form',
  title: 'Dynamic Studio Form',
  description: 'Drag fields or containers, configure validation, questionnaire logic, UTC rules & FE/BE ID masking.',
  initialValues: {
    customerName: 'Vanguard Logistics',
    contactPhone: '+919876543210',
  },
  layout: [
    { kind: 'field', name: 'customerName', type: 'text', label: 'Customer Name', colSpan: 6, validation: { required: true } },
    { kind: 'field', name: 'contactPhone', type: 'phone', label: 'Contact Phone', colSpan: 6, phoneConfig: { defaultCountry: 'IN' } },
    { kind: 'field', name: 'brandAccent', type: 'color', label: 'Brand Accent', colSpan: 6, colorConfig: { contrastAgainst: '#ffffff', wcagTarget: 'AA' } },
    { kind: 'field', name: 'dueDate', type: 'date', label: 'Target Go-Live', colSpan: 6 },
  ],
};

const QUESTIONNAIRE_AND_MASKING_TEMPLATE: FormSchema = {
  id: 'studio-enterprise-showcase',
  title: 'Enterprise Onboarding, Questionnaire & Masked IDs',
  description: 'Combines conditional branching, UTC-controlled DateTime, Phone, Multi-Format Upload & FE/BE ID Masking.',
  initialValues: {
    hasExistingVendor: 'yes',
    taxId: 'GSTIN-29AAA9921K',
    apiSecretToken: 'tok_live_99a2f81b',
    scheduledUtc: '2026-11-28T14:30:00Z',
  },
  layout: [
    {
      kind: 'section',
      id: 'sec-triage',
      title: 'Section 1 · Questionnaire & Identity',
      subtitle: 'Conditional branching + configurable FE/BE ID masking',
      children: [
        {
          kind: 'field',
          name: 'hasExistingVendor',
          type: 'segmented-control',
          label: 'Do you currently use an ERP system?',
          colSpan: 12,
          options: [
            { label: 'Yes', value: 'yes' },
            { label: 'No', value: 'no' },
          ],
        },
        {
          kind: 'field',
          name: 'currentVendorName',
          type: 'text',
          label: 'Current ERP Vendor Name',
          colSpan: 6,
          visibleWhen: { field: 'hasExistingVendor', op: 'eq', value: 'yes' },
          requiredWhen: { field: 'hasExistingVendor', op: 'eq', value: 'yes' },
        },
        {
          kind: 'field',
          name: 'taxId',
          type: 'text',
          label: 'Tax / Gov Registration ID (FE/BE Masked)',
          colSpan: 6,
          masking: { enabled: true, mode: 'fe', strategy: 'first-last', showFirst: 4, showLast: 4, allowReveal: true },
        },
        {
          kind: 'field',
          name: 'apiSecretToken',
          type: 'text',
          label: 'API Secret Token (Token Prefix Mask)',
          colSpan: 6,
          masking: { enabled: true, mode: 'hybrid', strategy: 'token-prefix', allowReveal: true },
        },
        {
          kind: 'field',
          name: 'scheduledUtc',
          type: 'datetime',
          label: 'Cutover Timestamp (UTC Policy)',
          colSpan: 6,
          temporalConfig: { utcDisplayMode: 'inherit', showPresets: true },
        },
      ],
    },
  ],
};

const SAMPLE_STUDIO_TABLE: TableSchema = {
  id: 'studio-filter-table',
  title: 'Configurable Filter Lab (Normal Predefined + Filter Builder + Masked IDs)',
  mode: 'fe',
  filterMode: 'both',
  enableColumnChooser: true,
  enableSavedViews: true,
  enableExport: true,
  predefinedFilters: [
    { id: 'qf-status', field: 'status', label: 'Status', type: 'chips' },
    { id: 'qf-region', field: 'region', label: 'Region', type: 'select', autoOptionsFromData: true },
    { id: 'qf-amount', field: 'amount', label: 'Amount ($)', type: 'number-range' },
    {
      id: 'qf-priority',
      field: 'amount',
      label: 'High Value >= $10k',
      type: 'preset',
      presetConditions: [{ id: 'p-hv', field: 'amount', op: 'gte', value: 10000 }],
    },
  ],
  columns: [
    { id: 'code', header: 'Order #', format: 'copyable-code', lockedVisible: true },
    { id: 'customer', header: 'Customer' },
    { id: 'taxId', header: 'Tax ID (Masked)', format: 'masked-id', masking: { mode: 'fe', strategy: 'first-last', showFirst: 3, showLast: 3 } },
    { id: 'region', header: 'Region' },
    { id: 'amount', header: 'Amount', format: 'currency', filterType: 'number' },
    { id: 'status', header: 'Status', format: 'badge', badgeToneMap: { Paid: 'success', Pending: 'warning', Overdue: 'danger' } },
    { id: 'updatedUtc', header: 'Updated (UTC/Local)', format: 'datetime', utcDisplayMode: 'inherit' },
  ],
  data: [
    { id: '1', code: 'ORD-1001', customer: 'Vanguard Logistics', taxId: 'GSTIN-29AAA9812', region: 'APAC', amount: 14800, status: 'Paid', updatedUtc: '2026-11-28T09:15:00Z' },
    { id: '2', code: 'ORD-1002', customer: 'Helios Energy', taxId: 'VAT-DE992014', region: 'EMEA', amount: 8920, status: 'Pending', updatedUtc: '2026-11-27T18:45:00Z' },
    { id: '3', code: 'ORD-1003', customer: 'Northstar Bio', taxId: 'EIN-88-129044', region: 'NA', amount: 22450, status: 'Overdue', updatedUtc: '2026-11-26T04:00:00Z' },
  ],
};

type SelectedPath = { topIdx: number; bucketIdx?: number; childIdx?: number };

function buildNodeFromPalette(item: StudioPaletteItem, seq: number): FormLayoutNode {
  if (item.kind === 'section') {
    return {
      kind: 'section',
      id: `section_${seq}`,
      title: `Group Section ${seq}`,
      subtitle: 'Drop or add fields inside this group',
      children: [],
    };
  }
  if (item.kind === 'grid') {
    return {
      kind: 'grid',
      id: `grid_${seq}`,
      columns: item.columns,
      colSpan: 12,
      children: [],
    };
  }
  if (item.kind === 'tabs') {
    return {
      kind: 'tabs',
      id: `tabs_${seq}`,
      tabs: [
        { id: `tab_${seq}_1`, label: 'Tab 1', children: [] },
        { id: `tab_${seq}_2`, label: 'Tab 2', children: [] },
      ],
    };
  }
  if (item.kind === 'accordion') {
    return {
      kind: 'accordion',
      id: `acc_${seq}`,
      allowMultiple: true,
      panels: [
        { id: `panel_${seq}_1`, title: 'Panel 1', defaultOpen: true, children: [] },
      ],
    };
  }
  if (item.kind === 'wizard') {
    return {
      kind: 'wizard',
      id: `wiz_${seq}`,
      steps: [
        { id: `step_${seq}_1`, title: 'Step 1', children: [] },
        { id: `step_${seq}_2`, title: 'Step 2', children: [] },
      ],
    };
  }
  if (item.kind === 'repeater') {
    return {
      kind: 'repeater',
      name: `items_${seq}`,
      label: `Line Items ${seq}`,
      mode: 'editable-grid',
      fields: [
        { kind: 'field', name: 'title', type: 'text', label: 'Title', gridPlacement: 'inline-pinned' },
        { kind: 'field', name: 'amount', type: 'currency', label: 'Amount', gridPlacement: 'inline' },
      ],
    };
  }

  return {
    kind: 'field',
    name: `${item.type.replace(/-/g, '_')}_${seq}`,
    type: item.type,
    label: `${item.label} ${seq}`,
    colSpan: item.colSpan,
    options:
      item.type === 'select' ||
      item.type === 'multi-select' ||
      item.type === 'segmented-control' ||
      item.type === 'radio-group'
        ? [
            { label: 'Option A', value: 'a' },
            { label: 'Option B', value: 'b' },
            { label: 'Option C', value: 'c' },
          ]
        : undefined,
    fileConfig:
      item.type === 'file'
        ? { accept: ['.pdf', '.png', '.jpg', '.webp', '.csv', '.xlsx', '.docx', '.json'], multiple: true }
        : undefined,
    richTextConfig:
      item.type === 'richtext'
        ? { outputFormat: 'html', minHeightPx: 160, allowImages: false }
        : undefined,
    tableFormConfig:
      item.type === 'table-form'
        ? {
            editMode: 'click-to-edit-cell',
            enableColumnBorders: true,
            enableDragFill: true,
            enableBulkSelectAndEdit: true,
            columns: [
              { name: 'item', type: 'text', label: 'Item', required: true },
              { name: 'qty', type: 'number', label: 'Qty', defaultValue: 1, aggregate: 'sum', aggregatePrecision: 0 },
              { name: 'rate', type: 'currency', label: 'Rate', defaultValue: 0 },
              { name: 'total', type: 'currency', label: 'Total', compute: 'qty * rate', aggregate: 'sum', aggregatePrecision: 2 },
            ],
          }
        : undefined,
    avatarConfig:
      item.type === 'webcam-avatar'
        ? { shape: 'circle', sizePx: 256, targetMaxKb: 100, enableWebcam: true, enableCrop: true }
        : undefined,
  };
}

function getContainerChildArray(node: FormLayoutNode, bucketIdx = 0): FormLayoutNode[] | null {
  if (node.kind === 'section' || node.kind === 'grid' || node.kind === 'flex') return node.children;
  if (node.kind === 'tabs') return node.tabs[bucketIdx]?.children ?? null;
  if (node.kind === 'accordion') return node.panels[bucketIdx]?.children ?? null;
  if (node.kind === 'wizard') return node.steps[bucketIdx]?.children ?? null;
  if (node.kind === 'repeater') return node.fields;
  return null;
}

function mapContainerChildArray(
  node: FormLayoutNode,
  bucketIdx: number,
  mapper: (arr: FormLayoutNode[]) => FormLayoutNode[]
): FormLayoutNode {
  if (node.kind === 'section' || node.kind === 'grid' || node.kind === 'flex') {
    return { ...node, children: mapper(node.children) };
  }
  if (node.kind === 'tabs') {
    return {
      ...node,
      tabs: node.tabs.map((t, i) => (i === bucketIdx ? { ...t, children: mapper(t.children) } : t)),
    };
  }
  if (node.kind === 'accordion') {
    return {
      ...node,
      panels: node.panels.map((p, i) => (i === bucketIdx ? { ...p, children: mapper(p.children) } : p)),
    };
  }
  if (node.kind === 'wizard') {
    return {
      ...node,
      steps: node.steps.map((s, i) => (i === bucketIdx ? { ...s, children: mapper(s.children) } : s)),
    };
  }
  if (node.kind === 'repeater') {
    return {
      ...node,
      fields: mapper(node.fields) as FieldNode[],
    };
  }
  return node;
}

function collectAllFieldNames(nodes: FormLayoutNode[], out: Array<{ name: string; label: string }> = []): Array<{ name: string; label: string }> {
  for (const n of nodes) {
    if (n.kind === 'field') out.push({ name: n.name, label: n.label });
    else if (n.kind === 'section' || n.kind === 'grid' || n.kind === 'flex') collectAllFieldNames(n.children, out);
    else if (n.kind === 'tabs') n.tabs.forEach((t) => collectAllFieldNames(t.children, out));
    else if (n.kind === 'accordion') n.panels.forEach((p) => collectAllFieldNames(p.children, out));
    else if (n.kind === 'wizard') n.steps.forEach((s) => collectAllFieldNames(s.children, out));
  }
  return out;
}

function countQuestionnaireMetrics(nodes: FormLayoutNode[]): {
  totalQuestions: number;
  conditionalCount: number;
  requiredCount: number;
} {
  let totalQuestions = 0;
  let conditionalCount = 0;
  let requiredCount = 0;
  const walk = (arr: FormLayoutNode[]) => {
    for (const n of arr) {
      if (n.kind === 'field') {
        totalQuestions += 1;
        if (n.visibleWhen) conditionalCount += 1;
        if (n.validation?.required || n.requiredWhen) requiredCount += 1;
      } else if (n.kind === 'section' || n.kind === 'grid' || n.kind === 'flex') {
        walk(n.children);
      } else if (n.kind === 'tabs') {
        n.tabs.forEach((t) => walk(t.children));
      } else if (n.kind === 'accordion') {
        n.panels.forEach((p) => walk(p.children));
      } else if (n.kind === 'wizard') {
        n.steps.forEach((s) => walk(s.children));
      }
    }
  };
  walk(nodes);
  return { totalQuestions, conditionalCount, requiredCount };
}

export const StudioPage: React.FC<StudioPageProps> = ({
  initialSchema,
  initialTableSchema,
  initialMode = 'form',
  customPaletteItems,
  uiOverrides,
  renderInspectorExtras,
  onSaveSchema,
  onExportSchema,
}) => {
  const { config } = useUIControl();
  const [studioMode, setStudioMode] = useState<StudioMode>(initialMode);
  const [centerTab, setCenterTab] = useState<'canvas' | 'json' | 'ts' | 'runtime'>('canvas');
  const [schema, setSchema] = useState<FormSchema>(initialSchema ?? INITIAL_STUDIO_FORM);
  const [tableFilterMode, setTableFilterMode] = useState<
    'none' | 'both' | 'predefined' | 'builder' | 'all' | 'header'
  >(
    initialTableSchema?.filterMode ?? 'both'
  );
  const [simRole, setSimRole] = useState<'admin' | 'viewer'>('admin');

  const [selectedPath, setSelectedPath] = useState<SelectedPath>({ topIdx: 0 });
  const [viewport, setViewport] = useState<BreakpointName>('desktop');
  const [expandCanvas, setExpandCanvas] = useState(false);
  const [jsonInput, setJsonInput] = useState('');
  const [jsonErrors, setJsonErrors] = useState<string[]>([]);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [dragOutlineIdx, setDragOutlineIdx] = useState<number | null>(null);
  const [runtimeState, setRuntimeState] = useState<Record<string, unknown>>({});
  const [showDevUiOverride, setShowDevUiOverride] = useState(false);
  const [devUiOverrideText, setDevUiOverrideText] = useState('{\n  "tokens": {}\n}');
  const [devUiOverrideError, setDevUiOverrideError] = useState<string | null>(null);
  const [runtimeUiOverride, setRuntimeUiOverride] = useState<DeepPartial<UIControlConfig> | undefined>(undefined);

  const paletteItems = useMemo(
    () => (customPaletteItems?.length ? [...STUDIO_PALETTE, ...customPaletteItems] : STUDIO_PALETTE),
    [customPaletteItems]
  );

  const uiOverridesKey = uiOverrides ? JSON.stringify(uiOverrides) : '';
  const resolvedCanvasConfig = useMemo(() => {
    let merged = config;
    if (uiOverrides) merged = deepMerge(merged, uiOverrides);
    if (runtimeUiOverride) merged = deepMerge(merged, runtimeUiOverride);
    return merged;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config, uiOverridesKey, runtimeUiOverride]);

  const studioAdapters = useMemo(
    () => ({
      permissions: {
        roles: [simRole],
        scopes: simRole === 'admin' ? ['pii:reveal', 'form:write'] : ['form:read'],
        userEmail: `${simRole}@enterprise.dev`,
      },
    }),
    [simRole]
  );

  const serialized = useMemo(() => serializeSchemaWithDiagnostics(schema), [schema]);
  const allFields = useMemo(() => collectAllFieldNames(schema.layout), [schema.layout]);
  const questionStats = useMemo(() => countQuestionnaireMetrics(schema.layout), [schema.layout]);
  const tsCodePreview = useMemo(
    () =>
      `import { defineForm } from '@ui-engine/core/schemas/builders';\n\nexport const ${schema.id.replace(/[^a-zA-Z0-9]/g, '_')} = defineForm(${serialized.json});\n`,
    [schema.id, serialized.json]
  );

  const triggerSave = () => {
    if (centerTab === 'json') {
      try {
        const parsed = JSON.parse(jsonInput);
        const check = validateFormSchemaJSON(parsed);
        if (check.valid) {
          setJsonErrors([]);
          setSchema(parsed);
          void onSaveSchema?.(parsed);
          setSavedBanner('JSON Schema applied cleanly (Ctrl+S)');
          setTimeout(() => setSavedBanner(null), 2200);
          return;
        }
        setJsonErrors(check.issues.map((i) => `${i.path}: ${i.message}`));
        return;
      } catch (err: unknown) {
        setJsonErrors([err instanceof Error ? err.message : 'Invalid JSON']);
        return;
      }
    }
    navigator.clipboard?.writeText?.(serialized.json);
    void onSaveSchema?.(schema);
    setSavedBanner('Studio Schema JSON saved & copied to clipboard (Ctrl+S)');
    setTimeout(() => setSavedBanner(null), 2200);
  };

  // Override browser Ctrl+S / Cmd+S cleanly in Studio
  useKeybinding(
    'studio:save-schema',
    '$mod+s',
    triggerSave,
    { scope: 'page', allowInInputs: true, description: 'Save Studio schema JSON' }
  );

  const countTotalNodes = (nodes: FormLayoutNode[]): number =>
    nodes.reduce((acc, n) => {
      const children = getContainerChildArray(n, 0);
      return acc + 1 + (children ? countTotalNodes(children) : 0);
    }, 0);

  const addPaletteItem = (item: StudioPaletteItem, targetTopIdx?: number, targetBucketIdx = 0) => {
    const seq = countTotalNodes(schema.layout) + 1;
    const node = buildNodeFromPalette(item, seq);
    const targetBucketArr =
      targetTopIdx !== undefined && schema.layout[targetTopIdx]
        ? getContainerChildArray(schema.layout[targetTopIdx], targetBucketIdx)
        : null;

    if (targetTopIdx !== undefined && targetBucketArr !== null) {
      const existingLen = targetBucketArr.length;
      setSchema((prev) => ({
        ...prev,
        layout: prev.layout.map((n, i) =>
          i === targetTopIdx ? mapContainerChildArray(n, targetBucketIdx, (arr) => [...arr, node]) : n
        ),
      }));
      setSelectedPath({ topIdx: targetTopIdx, bucketIdx: targetBucketIdx, childIdx: existingLen });
      return;
    }

    const nextTopIdx = schema.layout.length;
    setSchema((prev) => ({ ...prev, layout: [...prev.layout, node] }));
    setSelectedPath({ topIdx: nextTopIdx });
  };

  const moveTopItem = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= schema.layout.length) return;
    setSchema((prev) => {
      const next = [...prev.layout];
      const [removed] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, removed);
      return { ...prev, layout: next };
    });
    setSelectedPath({ topIdx: toIdx });
  };

  const selectedNode: FormLayoutNode | undefined = useMemo(() => {
    const top = schema.layout[selectedPath.topIdx];
    if (!top) return undefined;
    if (selectedPath.childIdx !== undefined) {
      const arr = getContainerChildArray(top, selectedPath.bucketIdx ?? 0);
      return arr?.[selectedPath.childIdx];
    }
    return top;
  }, [schema.layout, selectedPath]);

  const activeContainerTarget = useMemo(() => {
    const top = schema.layout[selectedPath.topIdx];
    if (!top) return undefined;
    if (getContainerChildArray(top, selectedPath.bucketIdx ?? 0) !== null) {
      return { topIdx: selectedPath.topIdx, bucketIdx: selectedPath.bucketIdx ?? 0 };
    }
    return undefined;
  }, [schema.layout, selectedPath]);

  const updateSelectedNode = (updater: (node: FormLayoutNode) => FormLayoutNode) => {
    setSchema((prev) => ({
      ...prev,
      layout: prev.layout.map((top, ti) => {
        if (ti !== selectedPath.topIdx) return top;
        if (selectedPath.childIdx !== undefined) {
          return mapContainerChildArray(top, selectedPath.bucketIdx ?? 0, (arr) =>
            arr.map((ch, ci) => (ci === selectedPath.childIdx ? updater(ch) : ch))
          );
        }
        return updater(top);
      }),
    }));
  };

  const updateSelectedField = (updater: (field: FieldNode) => FieldNode) => {
    updateSelectedNode((n) => (n.kind === 'field' ? updater(n) : n));
  };

  const handlePaletteDragStart = (e: React.DragEvent, paletteIdx: number) => {
    e.dataTransfer.setData('application/x-uie-palette', String(paletteIdx));
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleDropOnTarget = (e: React.DragEvent, targetTopIdx?: number, insertAtTopIdx?: number) => {
    e.preventDefault();
    e.stopPropagation();
    const pIdxStr = e.dataTransfer.getData('application/x-uie-palette');
    if (pIdxStr !== '') {
      const item = paletteItems[Number(pIdxStr)];
      if (item) addPaletteItem(item, targetTopIdx, activeContainerTarget?.bucketIdx ?? 0);
      return;
    }
    if (dragOutlineIdx !== null && insertAtTopIdx !== undefined) {
      moveTopItem(dragOutlineIdx, insertAtTopIdx);
      setDragOutlineIdx(null);
    }
  };

  const canvasFrameClass =
    viewport === 'mobile'
      ? 'w-full max-w-[360px] rounded-[24px] border-2 border-[var(--uie-border-strong)] p-4 bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-lg)]'
      : viewport === 'tablet'
        ? 'w-full min-w-[540px] max-w-[680px] rounded-[18px] border-2 border-[var(--uie-accent-primary)]/45 p-5 bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-md)]'
        : 'w-full min-w-[780px] max-w-full rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] p-5 bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-sm)]';

  const viewportBadgeLabel =
    viewport === 'mobile'
      ? 'Mobile · 360px · 1-Column Stack'
      : viewport === 'tablet'
        ? 'Tablet · 540px · 2-Column Grid'
        : 'Desktop · Full Width · 12-Column Grid';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold tracking-tight">Visual Page, Form, Questionnaire & Security Studio</h1>
          <p className="text-xs text-[var(--uie-text-secondary)]">
            All-case builder: nested groups/tabs/wizards, validation, conditional logic, UTC rules, FE/BE ID masking & Ctrl+S export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-0.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)]">
            <EngineButton
              type="button"
              onClick={() => setStudioMode('form')}
              className={`px-2.5 h-7 text-xs font-semibold rounded-[4px] cursor-pointer ${
                studioMode === 'form' ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] shadow-sm' : 'text-[var(--uie-text-secondary)]'
              }`}
            >
              Form Builder
            </EngineButton>
            <EngineButton
              type="button"
              onClick={() => setStudioMode('questionnaire')}
              className={`px-2.5 h-7 text-xs font-semibold rounded-[4px] cursor-pointer ${
                studioMode === 'questionnaire' ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] shadow-sm' : 'text-[var(--uie-text-secondary)]'
              }`}
            >
              Questionnaire Builder
            </EngineButton>
            <EngineButton
              type="button"
              onClick={() => setStudioMode('table')}
              className={`px-2.5 h-7 text-xs font-semibold rounded-[4px] cursor-pointer ${
                studioMode === 'table' ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] shadow-sm' : 'text-[var(--uie-text-secondary)]'
              }`}
            >
              Table & Filters Lab
            </EngineButton>
          </div>

          {studioMode !== 'table' && (
            <>
              <Button
                size="xs"
                variant="outline"
                intent="neutral"
                leftIcon={<Layers className="w-3.5 h-3.5" />}
                onClick={() => {
                  setSchema(QUESTIONNAIRE_AND_MASKING_TEMPLATE);
                  setSelectedPath({ topIdx: 0, bucketIdx: 0, childIdx: 0 });
                }}
              >
                Load Full Enterprise Template
              </Button>
              <Button size="xs" variant={viewport === 'mobile' ? 'solid' : 'outline'} intent="neutral" leftIcon={<Smartphone className="w-3.5 h-3.5" />} onClick={() => setViewport('mobile')}>
                Mobile
              </Button>
              <Button size="xs" variant={viewport === 'tablet' ? 'solid' : 'outline'} intent="neutral" leftIcon={<Tablet className="w-3.5 h-3.5" />} onClick={() => setViewport('tablet')}>
                Tablet
              </Button>
              <Button size="xs" variant={viewport === 'desktop' ? 'solid' : 'outline'} intent="neutral" leftIcon={<Monitor className="w-3.5 h-3.5" />} onClick={() => setViewport('desktop')}>
                Desktop
              </Button>
              <Button
                size="xs"
                variant={showDevUiOverride ? 'soft' : 'outline'}
                intent="neutral"
                leftIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                onClick={() => setShowDevUiOverride((v) => !v)}
              >
                Dev UI Override
              </Button>
              <Button size="xs" variant="soft" intent="primary" leftIcon={<Save className="w-3.5 h-3.5" />} onClick={triggerSave}>
                Save Schema
              </Button>
              <Button size="xs" variant={expandCanvas ? 'soft' : 'ghost'} intent="neutral" onClick={() => setExpandCanvas((e) => !e)}>
                {expandCanvas ? 'Show Panels' : 'Expand Canvas'}
              </Button>
              <Button
                size="xs"
                variant={centerTab !== 'canvas' ? 'solid' : 'soft'}
                leftIcon={centerTab !== 'canvas' ? <Eye className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                onClick={() => {
                  setJsonInput(serialized.json);
                  setJsonErrors([]);
                  setCenterTab((t) => (t === 'canvas' ? 'json' : 'canvas'));
                }}
              >
                {centerTab !== 'canvas' ? 'Live Canvas' : 'JSON Schema'}
              </Button>
            </>
          )}
        </div>
      </div>

      {savedBanner && <Alert tone="success" message={savedBanner} />}

      {studioMode === 'questionnaire' && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-[var(--uie-radius-md)] border border-[var(--uie-accent-primary)]/30 bg-[var(--uie-accent-soft)]/50 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="primary">Questionnaire Flow Mode</Badge>
            <span className="font-semibold text-[var(--uie-text-primary)]">
              {questionStats.totalQuestions} Questions
            </span>
            <span className="text-[var(--uie-text-muted)]">·</span>
            <span>{questionStats.conditionalCount} Conditional Rules</span>
            <span className="text-[var(--uie-text-muted)]">·</span>
            <span>{questionStats.requiredCount} Required</span>
          </div>
          <Button
            size="xs"
            variant="soft"
            onClick={() => {
              setSchema(QUESTIONNAIRE_AND_MASKING_TEMPLATE);
              setSelectedPath({ topIdx: 0, bucketIdx: 0, childIdx: 1 });
            }}
          >
            Load Questionnaire Starter
          </Button>
        </div>
      )}

      {studioMode !== 'table' && showDevUiOverride && (
        <Card
          title="Developer UI Control Override (Deep-Merged Into Studio Canvas)"
          subtitle="Overrides UIControlConfig slices (masking, temporal, tokens, features) cleanly at runtime without ejecting."
        >
          <div className="space-y-2 text-xs">
            <EngineTextarea
              aria-label="Developer UI override JSON"
              rows={4}
              value={devUiOverrideText}
              onChange={(e) => setDevUiOverrideText(e.target.value)}
              className="w-full p-2 font-mono text-[11px] rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-canvas)]"
            />
            {devUiOverrideError && <p className="text-[var(--uie-danger)]">{devUiOverrideError}</p>}
            <div className="flex items-center justify-end gap-2">
              <Button
                size="xs"
                variant="ghost"
                intent="neutral"
                onClick={() => {
                  setRuntimeUiOverride(undefined);
                  setDevUiOverrideError(null);
                  setDevUiOverrideText('{\n  "tokens": {}\n}');
                }}
              >
                Reset Override
              </Button>
              <Button
                size="xs"
                onClick={() => {
                  try {
                    const parsed = JSON.parse(devUiOverrideText) as DeepPartial<UIControlConfig>;
                    setRuntimeUiOverride(parsed);
                    setDevUiOverrideError(null);
                    setSavedBanner('Developer UIControlConfig override applied to Studio Canvas');
                    setTimeout(() => setSavedBanner(null), 2000);
                  } catch (err: unknown) {
                    setDevUiOverrideError(err instanceof Error ? err.message : 'Invalid JSON');
                  }
                }}
              >
                Apply UI Override
              </Button>
            </div>
          </div>
        </Card>
      )}

      {studioMode === 'table' ? (
        <Card
          title="Filter Builder + Predefined Quick Filters + Masked IDs Lab"
          headerActions={
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[var(--uie-text-muted)] font-medium">filterMode:</span>
              {(['both', 'predefined', 'builder', 'none'] as const).map((m) => (
                <Button
                  key={m}
                  size="xs"
                  variant={tableFilterMode === m ? 'solid' : 'outline'}
                  intent={tableFilterMode === m ? 'primary' : 'neutral'}
                  onClick={() => setTableFilterMode(m)}
                >
                  {m}
                </Button>
              ))}
            </div>
          }
        >
          <DataTableBlock schema={{ ...(initialTableSchema ?? SAMPLE_STUDIO_TABLE), filterMode: tableFilterMode }} />
        </Card>
      ) : (
        <div
          className={`grid grid-cols-1 gap-4 items-start ${
            expandCanvas ? '' : 'xl:grid-cols-[224px_minmax(0,1fr)_304px] 2xl:grid-cols-[248px_minmax(0,1fr)_336px]'
          }`}
        >
          {/* Left Palette & Nested Container Outline */}
          {!expandCanvas && (
            <div className="min-w-0 space-y-3">
              <Card
                title="Palette (Click or Drag)"
                subtitle={activeContainerTarget ? 'Drops into selected container' : undefined}
              >
                <div className="uie-scroll-thin max-h-64 overflow-y-auto space-y-1.5 pr-1">
                  {paletteItems.map((item, idx) => (
                    <EngineButton
                      key={`${item.kind === 'field' ? item.type : item.kind}-${idx}`}
                      type="button"
                      draggable
                      onDragStart={(e) => handlePaletteDragStart(e, idx)}
                      onClick={() =>
                        addPaletteItem(
                          item,
                          item.kind === 'field' ? activeContainerTarget?.topIdx : undefined,
                          activeContainerTarget?.bucketIdx ?? 0
                        )
                      }
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] hover:border-[var(--uie-accent-primary)] hover:bg-[var(--uie-bg-hover)] text-left transition-colors cursor-grab active:cursor-grabbing"
                    >
                      <span className="flex items-center gap-1.5 truncate font-medium">
                        <GripVertical className="w-3 h-3 text-[var(--uie-text-muted)] shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.kind === 'field' ? (
                        <Plus className="w-3.5 h-3.5 text-[var(--uie-accent-primary)] shrink-0" />
                      ) : (
                        <FolderPlus className="w-3.5 h-3.5 text-[var(--uie-accent-primary)] shrink-0" />
                      )}
                    </EngineButton>
                  ))}
                </div>
              </Card>

              <Card title="Outline & Containers">
                <div className="space-y-1">
                  {schema.layout.map((node, ti) => {
                    const isTopSelected = selectedPath.topIdx === ti && selectedPath.childIdx === undefined;
                    const children = getContainerChildArray(node, 0);
                    return (
                      <div
                        key={ti}
                        draggable
                        onDragStart={() => setDragOutlineIdx(ti)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => handleDropOnTarget(e, children ? ti : undefined, ti)}
                        className="space-y-1"
                      >
                        <div
                          onClick={() => setSelectedPath({ topIdx: ti, bucketIdx: 0 })}
                          className={`flex items-center justify-between px-2 py-1.5 rounded text-xs cursor-pointer ${
                            isTopSelected
                              ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                              : 'hover:bg-[var(--uie-bg-hover)]'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 truncate">
                            <GripVertical className="w-3 h-3 opacity-55 shrink-0" />
                            <span className="truncate">
                              {node.kind === 'field'
                                ? node.label
                                : node.kind === 'section'
                                  ? node.title
                                  : node.kind === 'repeater'
                                    ? node.label
                                    : `${node.kind} Group`}
                            </span>
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <IconButton ariaLabel="Move up" size="xs" variant="ghost" intent="neutral" icon={<ArrowUp className="w-3 h-3" />} onClick={(e) => { e.stopPropagation(); moveTopItem(ti, ti - 1); }} />
                            <IconButton ariaLabel="Move down" size="xs" variant="ghost" intent="neutral" icon={<ArrowDown className="w-3 h-3" />} onClick={(e) => { e.stopPropagation(); moveTopItem(ti, ti + 1); }} />
                            <IconButton ariaLabel="Delete" size="xs" variant="ghost" intent="danger" icon={<Trash2 className="w-3 h-3" />} onClick={(e) => { e.stopPropagation(); setSchema((p) => ({ ...p, layout: p.layout.filter((_, i) => i !== ti) })); }} />
                          </div>
                        </div>

                        {children && (
                          <div className="pl-4 space-y-0.5 border-l-2 border-[var(--uie-border-subtle)] ml-2">
                            {children.map((ch, ci) => {
                              const chSel = selectedPath.topIdx === ti && selectedPath.childIdx === ci;
                              return (
                                <div
                                  key={ci}
                                  onClick={() => setSelectedPath({ topIdx: ti, bucketIdx: 0, childIdx: ci })}
                                  className={`flex items-center justify-between px-2 py-1 rounded text-[11px] cursor-pointer ${
                                    chSel
                                      ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                                      : 'hover:bg-[var(--uie-bg-hover)]'
                                  }`}
                                >
                                  <span className="truncate">{ch.kind === 'field' ? ch.label : ch.kind}</span>
                                  <EngineButton
                                    type="button"
                                    aria-label="Delete nested field"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSchema((p) => ({
                                        ...p,
                                        layout: p.layout.map((item, idx) =>
                                          idx === ti
                                            ? mapContainerChildArray(item, 0, (arr) => arr.filter((_, k) => k !== ci))
                                            : item
                                        ),
                                      }));
                                    }}
                                    className="text-[var(--uie-danger)] hover:opacity-80 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </EngineButton>
                                </div>
                              );
                            })}
                            {children.length === 0 && (
                              <div className="px-2 py-1 text-[10px] italic text-[var(--uie-text-muted)]">
                                Drop field here…
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          )}

          {/* Center Canvas / JSON / TypeScript Codegen / Live State */}
          <div
            className="min-w-0 w-full space-y-2.5"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => handleDropOnTarget(e, activeContainerTarget?.topIdx)}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="inline-flex items-center gap-1 p-0.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] text-[11px]">
                {[
                  { id: 'canvas', label: 'Live Preview', icon: <Eye className="w-3 h-3" /> },
                  { id: 'json', label: 'JSON Schema', icon: <Code2 className="w-3 h-3" /> },
                  { id: 'ts', label: 'TypeScript', icon: <FileCode2 className="w-3 h-3" /> },
                  { id: 'runtime', label: 'Live State', icon: <Shield className="w-3 h-3" /> },
                ].map((tab) => (
                  <EngineButton
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      if (tab.id === 'json') setJsonInput(serialized.json);
                      setCenterTab(tab.id as typeof centerTab);
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] font-semibold cursor-pointer ${
                      centerTab === tab.id
                        ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] shadow-sm'
                        : 'text-[var(--uie-text-secondary)]'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </EngineButton>
                ))}
              </div>

              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-[var(--uie-text-muted)] font-medium">Preview Role:</span>
                <StyledSelect
                  ariaLabel="Simulated permission role"
                  size="xs"
                  value={simRole}
                  onChange={(v) => setSimRole(v as 'admin' | 'viewer')}
                  className="w-52"
                  options={[
                    { value: 'admin', label: 'Admin (Unmasked / Editable)' },
                    { value: 'viewer', label: 'Viewer (Restricted / Masked)' },
                  ]}
                />
                <Badge tone={viewport === 'tablet' ? 'info' : viewport === 'mobile' ? 'warning' : 'primary'}>
                  {viewportBadgeLabel}
                </Badge>
              </div>
            </div>

            {centerTab === 'json' && (
              <Card title="Schema JSON & Diagnostics">
                {serialized.diagnostics.length > 0 && (
                  <Alert
                    tone="warning"
                    className="mb-3"
                    title="Non-serializable TypeScript callbacks detected"
                    message={serialized.diagnostics.map((d) => d.reason).join(' ')}
                  />
                )}
                {jsonErrors.length > 0 && (
                  <Alert tone="danger" className="mb-3" title="Schema Validation Errors" message={jsonErrors.join(' | ')} />
                )}
                <EngineTextarea
                  rows={18}
                  value={jsonInput}
                  onChange={(e) => setJsonInput(e.target.value)}
                  className="w-full p-3 text-xs font-mono rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-canvas)]"
                />
                <div className="flex justify-end gap-2 mt-2">
                  <Button
                    size="sm"
                    onClick={() => {
                      try {
                        const parsed = JSON.parse(jsonInput);
                        const check = validateFormSchemaJSON(parsed);
                        if (!check.valid) {
                          setJsonErrors(check.issues.map((i) => `${i.path}: ${i.message}`));
                          return;
                        }
                        setJsonErrors([]);
                        setSchema(parsed);
                        setCenterTab('canvas');
                      } catch (err: unknown) {
                        setJsonErrors([err instanceof Error ? err.message : 'Invalid JSON']);
                      }
                    }}
                  >
                    Apply JSON to Canvas (Ctrl+S)
                  </Button>
                </div>
              </Card>
            )}

            {centerTab === 'ts' && (
              <Card
                title="Generated TypeScript Schema Code"
                headerActions={
                  <Button
                    size="xs"
                    variant="soft"
                    leftIcon={<Copy className="w-3 h-3" />}
                    onClick={() => {
                      navigator.clipboard?.writeText?.(tsCodePreview);
                      onExportSchema?.(schema, tsCodePreview);
                    }}
                  >
                    Copy TS
                  </Button>
                }
              >
                <pre className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] text-xs font-mono overflow-x-auto max-h-[520px]">
                  {tsCodePreview}
                </pre>
              </Card>
            )}

            {centerTab === 'runtime' && (
              <Card title="Live Form Values & State">
                <pre className="p-3 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] text-xs font-mono overflow-x-auto max-h-[520px]">
                  {JSON.stringify(runtimeState, null, 2)}
                </pre>
              </Card>
            )}

            {centerTab === 'canvas' && (
              <div className="w-full overflow-x-auto uie-scroll-thin pb-1">
                <div className={`mx-auto transition-[max-width] duration-200 ${canvasFrameClass}`}>
                  <EngineProvider adapters={studioAdapters}>
                    <UIControlProvider config={resolvedCanvasConfig} scope="container" forcedBreakpoint={viewport}>
                      <FormRenderer
                        schema={schema}
                        onValuesChange={(vals) => setRuntimeState(vals)}
                      />
                    </UIControlProvider>
                  </EngineProvider>
                </div>
              </div>
            )}
          </div>

          {/* Right Inspector: All Platform Options */}
          {!expandCanvas && (
            <div className="min-w-0">
              <Card
                title="All-Case Inspector"
                headerActions={
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="xs"
                      variant={selectedPath.topIdx === -1 ? 'solid' : 'outline'}
                      intent={selectedPath.topIdx === -1 ? 'primary' : 'neutral'}
                      leftIcon={<Settings2 className="w-3 h-3" />}
                      onClick={() => setSelectedPath({ topIdx: -1 })}
                    >
                      Form Settings
                    </Button>
                    <Badge tone="neutral">{viewport}</Badge>
                  </div>
                }
              >
                <StudioInspector
                  schema={schema}
                  onUpdateSchema={setSchema}
                  selectedNode={selectedNode}
                  activeBucketIdx={selectedPath.bucketIdx ?? 0}
                  onSelectBucket={(bIdx) => setSelectedPath((p) => ({ ...p, bucketIdx: bIdx, childIdx: undefined }))}
                  allFields={allFields}
                  onUpdateNode={updateSelectedNode}
                  onUpdateField={updateSelectedField}
                  renderInspectorExtras={renderInspectorExtras}
                />
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

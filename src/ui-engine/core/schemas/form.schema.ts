import type { ImageMarkerShape, MarkerSeverity, AnnotationStatus, ImageMarkerValue } from '../engines/annotation-engine/image-markers';
import type { z } from 'zod';
import type { TimeUiMode } from '../engines/temporal-engine/time-ux';
import type { ConditionRule, ComputeRule, PermissionRule } from './expression.types';
import type { MaskingConfig } from '../engines/rule-engine/masking-engine';
import type { SelectionBindingSchema } from '../engines/form-engine/selection-binding-engine';

/** Presentation overrides for avatar fields, independent of capture resolution. */
export interface AvatarAppearance {
  layout?: 'inline' | 'stacked' | 'centered';
  surface?: 'bordered' | 'subtle' | 'elevated' | 'dashed' | 'minimal';
  previewSizePx?: number;
  radius?: string;
  padding?: string;
  background?: string;
  borderColor?: string;
  showMetadata?: boolean;
  title?: string;
  description?: string;
  placeholderText?: string;
  webcamLabel?: string;
  uploadLabel?: string;
  buttonVariant?: 'solid' | 'soft' | 'outline' | 'ghost';
  buttonSize?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  previewClassName?: string;
  actionsClassName?: string;
  studioClassName?: string;
}

export type FieldType =
  | 'text'
  | 'email'
  | 'password'
  | 'url'
  | 'tel'
  | 'textarea'
  | 'tags'
  | 'otp'
  | 'number'
  | 'currency'
  | 'slider'
  | 'rating'
  | 'select'
  | 'multi-select'
  | 'combobox'
  | 'tree-select'
  | 'entity-picker'
  | 'radio-group'
  | 'checkbox'
  | 'checkbox-group'
  | 'switch'
  | 'segmented-control'
  | 'phone'
  | 'date'
  | 'time'
  | 'datetime'
  | 'date-range'
  | 'time-range'
  | 'datetime-range'
  | 'month'
  | 'quarter'
  | 'year'
  | 'multi-date'
  | 'color'
  | 'color-gradient'
  | 'file'
  | 'code'
  | 'richtext'
  | 'signature'
  | 'image-marker'
  | 'image-annotation'
  | 'formula'
  | 'rrule'
  | 'table-form'
  | 'webcam-avatar'
  | 'custom';

export type TableFormEditMode =
  | 'click-to-edit-cell'
  | 'always-inline'
  | 'hybrid-inline-overlay'
  | 'row-edit-lock';

export interface TableFormColumnSchema {
  name: string;
  type: FieldType;
  label: string;
  placement?: 'inline-pinned' | 'inline' | 'overlay-only';
  width?: number;
  minWidth?: number;
  resizable?: boolean;
  pinned?: 'left' | 'right' | false;
  align?: 'left' | 'center' | 'right';
  aggregate?: 'sum' | 'avg' | 'min' | 'max' | 'count';
  aggregatePrecision?: number;
  carryForwardOnAdd?: boolean;
  allowDragFill?: boolean;
  allowBulkEdit?: boolean;
  excludeValuesFromSiblingRows?: boolean;
  compute?: string;
  required?: boolean;
  options?: Array<{ label: string; value: string | number; disabled?: boolean }>;
  placeholder?: string;
  defaultValue?: unknown;
  step?: number;
  precision?: number;
  currencyCode?: string;
}

export interface TableFormConfig {
  rowKey?: string;
  editMode?: TableFormEditMode;
  submitPayloadMode?: 'full-array' | 'sparse-delta';
  minRows?: number;
  maxRows?: number;
  allowAddRow?: boolean;
  allowDeleteRow?: boolean;
  allowDuplicateRow?: boolean;
  allowReorderRows?: boolean;
  autoAppendOnLastCell?: boolean;
  enableColumnBorders?: boolean;
  enableStripedRows?: boolean;
  enableColumnResize?: boolean;
  enableRowNumbers?: boolean;
  enableBulkSelectAndEdit?: boolean;
  enableExcelPaste?: boolean;
  enableTemplateDownload?: boolean;
  templateFileName?: string;
  templateExampleRows?: Array<Record<string, unknown>>;
  enableDragFill?: boolean;
  enableQuickScanBar?: boolean;
  enableErrorAndDirtyFilters?: boolean;
  virtualizeAbove?: number;
  maxBodyHeight?: number;
  mobileFallback?: 'cards' | 'horizontal-scroll';
  uniqueBy?: string[][];
  balanceRules?: Array<{
    leftField: string;
    rightField: string;
    precision?: number;
    allowAutoBalanceLine?: boolean;
  }>;
  targetSumRules?: Array<{
    field: string;
    target: number | string;
    precision?: number;
    allowFillRemainder?: boolean;
  }>;
  syncTotalsToParent?: Record<
    string,
    { column: string; aggregate: 'sum' | 'avg' | 'min' | 'max' | 'count' }
  >;
  columns: TableFormColumnSchema[];
}

export type SizeHint = 'xs' | 'sm' | 'md' | 'lg' | 'full';

export type GridFieldPlacement =
  | 'inline-pinned'
  | 'inline'
  | 'optional-inline'
  | 'overlay-only';

export interface SelectOption {
  label: string;
  value: string | number | boolean | null;
  sublabel?: string;
  code?: string;
  group?: string;
  icon?: string;
  keywords?: string[];
  badge?: string;
  archived?: boolean;
  visibleWhen?: ConditionRule;
  disabledWhen?: ConditionRule;
  disabledReason?: string;
  permissions?: PermissionRule;
  meta?: Record<string, unknown>;
}

export interface TreeOptionNode extends SelectOption {
  id: string;
  parentId?: string | null;
  children?: TreeOptionNode[];
  hasChildren?: boolean;
  selectable?: boolean;
}

export interface SelectPageRequest {
  query: string;
  cursor?: string | null;
  page: number;
  pageSize: number;
  deps: Record<string, unknown>;
  parentId?: string | null;
  signal: AbortSignal;
}

export interface SelectPageResult {
  items: SelectOption[];
  nextCursor?: string | null;
  hasMore: boolean;
  total?: number;
}

export type SelectPageLoader = (req: SelectPageRequest) => Promise<SelectPageResult>;
export type TreeChildrenLoader = (parentId: string | null, signal: AbortSignal) => Promise<TreeOptionNode[]>;

export interface CreatableConfig {
  enabled: boolean;
  trigger: 'always' | 'on-no-match' | 'on-empty-list' | 'on-empty-or-no-match';
  minQueryLength?: number;
  permissions?: PermissionRule;
  visibleWhen?: ConditionRule;
  disabledWhen?: ConditionRule;
  disabledReason?: string;
  strategy: 'inline-quick' | 'overlay-drawer' | 'overlay-modal' | 'custom';
  labelTemplate?: string;
  createFormSchemaId?: string;
  prefillField?: string;
  prefillContext?: Record<string, string>;
  onQuickCreate?: (query: string, deps: Record<string, unknown>) => Promise<SelectOption>;
  autoSelectCreated?: boolean;
}

export interface SelectSourceConfig {
  driver: 'fe' | 'be' | 'be-cached' | 'hybrid';
  options?: SelectOption[];
  treeNodes?: TreeOptionNode[];
  loader?: SelectPageLoader;
  loadChildren?: TreeChildrenLoader;
  resolveByIds?: (ids: Array<string | number>) => Promise<SelectOption[]>;
  pageSize?: number;
  debounceMs?: number;
  minSearchLength?: number;
  searchFields?: string[];
  dependsOn?: string[];
  resetOnDependencyChange?: 'always' | 'if-invalid' | 'never';
}

export interface FieldValidationRule {
  required?: boolean;
  requiredMessage?: string;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  patternMessage?: string;
  email?: boolean;
  url?: boolean;
  zod?: z.ZodTypeAny;
  custom?: (value: unknown, values: Record<string, unknown>, row?: Record<string, unknown>) => string | null | undefined;
  asyncValidator?: (
    value: unknown,
    values: Record<string, unknown>,
    signal: AbortSignal
  ) => Promise<{ message: string; severity?: 'error' | 'warning'; code?: string } | null>;
  softWarning?: (value: unknown, values: Record<string, unknown>) => string | null | undefined;
}

export interface FieldUIOverride {
  /** Fill the available height of a containing layout row. */
  stretch?: boolean;
  variant?: 'outlined' | 'filled' | 'underlined' | 'glass' | 'brutal' | 'dotted';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  labelPlacement?: 'top' | 'left-inline' | 'floating' | 'hidden';
  className?: string;
  pickerClassName?: string;
}

export interface FieldNode {
  kind: 'field';
  id?: string;
  name: string;
  /** Optional backend snake_case or nested key mapping for BE hydration */
  backendKey?: string;
  type: FieldType;
  label: string;
  description?: string;
  helpTooltip?: string;
  placeholder?: string;
  defaultValue?: unknown;
  prefix?: string;
  suffix?: string;
  /** Marks PII/secret fields so drafts, URLs, and telemetry redact them automatically */
  sensitive?: boolean;
  /** Advanced FE / BE / Hybrid ID masking & audit-reveal configuration */
  masking?: MaskingConfig;
  /** Grid placement when used inside EditableGridForm or table-mode repeater */
  gridPlacement?: GridFieldPlacement;
  minWidthPx?: number;
  priority?: 1 | 2 | 3;

  // Layout geometry hints (compiled to CSS vars, never dynamic Tailwind classes)
  colSpan?: number;
  rowSpan?: number;
  colStart?: number;
  order?: number;
  sizeHint?: SizeHint;

  // Dynamic logic & RBAC
  visibleWhen?: ConditionRule;
  disabledWhen?: ConditionRule;
  readOnlyWhen?: ConditionRule;
  requiredWhen?: ConditionRule;
  compute?: ComputeRule;
  permissions?: PermissionRule;
  clearOnHide?: boolean;

  // Validation
  validation?: FieldValidationRule;
  clearBeErrorOnDeps?: string[];

  // Type-specific configurations
  options?: SelectOption[];
  selectSource?: SelectSourceConfig;
  /** Selection constraints for a multi-select. The selected values stay in one ordered array field. */
  selectConfig?: {
    minSelections?: number;
    maxSelections?: number;
    /** Optional explicit output shape; default is the ordered array of option values. */
    outputFormat?: 'values' | 'indexed';
  };
  nullPolicy?: {
    allowClear?: boolean;
    emptyValue?: null | undefined | '';
    explicitNullOption?: {
      label: string;
      value: null;
      visibleWhen?: ConditionRule;
      permissions?: PermissionRule;
    };
  };
  creatable?: CreatableConfig;
  presentation?: 'list' | 'grouped' | 'tree' | 'rich-card' | 'mini-table' | 'standard' | 'pill' | 'card' | 'dropzone' | 'compact-inline' | 'avatar-circle' | 'structured-slots';
  excludeValuesFromSiblingRows?: boolean;
  treeCascade?: 'independent' | 'cascade-down' | 'cascade-both' | 'leaf-only';

  // Numeric / Currency
  step?: number;
  currencyCode?: string;
  locale?: string;

  // Phone
  phoneConfig?: {
    defaultCountry?: string;
    preferredCountries?: string[];
    allowedCountries?: string[];
    excludedCountries?: string[];
    outputFormat?: 'e164' | 'object';
    allowExtension?: boolean;
    /** Display mode for country selector trigger: 'both' (flag + code), 'icon' (flag icon only), or 'code' (dial code only) */
    countryDisplayMode?: 'both' | 'icon' | 'code';
  };

  // Temporal
  temporalConfig?: {
    minDate?: string;
    maxDate?: string;
    minField?: string;
    maxField?: string;
    disabledDaysOfWeek?: number[];
    minuteStep?: 1 | 5 | 15 | 30;
    timeFormat?: '12h' | '24h';
    timeZone?: string;
    utcDisplayMode?: 'inherit' | 'preserve-be' | 'auto-local' | 'target-zone';
    outputFormat?: 'iso-utc' | 'iso-local-date' | 'epoch-ms' | 'object' | 'preserve';
    blackoutDates?: Array<{ date: string; reason?: string }>;
    loadAvailability?: (monthStart: string, monthEnd: string, signal: AbortSignal) => Promise<Array<{ date: string; reason?: string }>>;
    allowOvernightShift?: boolean;
    showPresets?: boolean;
    /** Stable picker dimensions in pixels; clamped to the viewport. */
    pickerHeight?: number;
    pickerWidth?: number;
    timeUiMode?: TimeUiMode;
    /** Omit for all modes; a single entry pins the picker to that mode. */
    allowedTimeUiModes?: TimeUiMode[];
    /** Close after both hour and minute choices, or a complete time preset. */
    autoCloseOnComplete?: boolean;
    allowTimeModeSwitch?: boolean;
    quickTimePresets?: string[];
    nudgeMinutes?: number[];
    durationPresetsMinutes?: number[];
    preserveDurationOnStartChange?: boolean;
    enableSmartParse?: boolean;
    showLocalComparisonZone?: boolean;
  };

  // Color
  colorConfig?: {
    format?: 'hex' | 'rgb' | 'hsl' | 'oklch';
    allowAlpha?: boolean;
    swatchesOnly?: boolean;
    swatches?: string[];
    contrastAgainst?: string | { field: string };
    wcagTarget?: 'AA' | 'AAA';
    contrastEnforcement?: 'error' | 'warning';
  };

  // File upload
  fileConfig?: {
    driver?: 'fe-local' | 'be-multipart' | 'be-presigned' | 'be-chunked';
    accept?: string[];
    minSizeBytes?: number;
    maxSizeBytes?: number;
    maxFiles?: number;
    multiple?: boolean;
    verifyMagicBytes?: boolean;
    stripExif?: boolean;
    autoCompress?: boolean;
    maxDimensionPx?: number;
    structuredSlots?: Array<{
      id: string;
      label: string;
      required?: boolean;
      accept?: string[];
      hasExpiryDate?: boolean;
    }>;
  };

  // Digital Signature
  signatureConfig?: {
    modes?: Array<'draw' | 'type' | 'upload'>;
    defaultMode?: 'draw' | 'type' | 'upload';
    penColors?: string[];
    heightPx?: number;
    requireAttestationName?: boolean;
    showTimestamp?: boolean;
    outputFormat?: 'object' | 'dataUrl';
  };

  // Spatial Image Annotation / Marking
  imageMarkerConfig?: {
    toolLabels?: Partial<Record<ImageMarkerShape, string>>;
    severityOptions?: Array<{ value: MarkerSeverity; label: string; color?: string }>;
    statusOptions?: Array<{ value: AnnotationStatus; label: string }>;
    maxMarkers?: number;
    allowDeleteMarkers?: boolean;
    imageChangePolicy?: 'clear' | 'preserve';
    maxUploadBytes?: number;
    dataSource?: {
      loadImages?: (signal: AbortSignal) => Promise<Array<{ id: string; label: string; imageUrl: string }>>;
      uploadImage?: (file: File, signal: AbortSignal) => Promise<{ imageUrl: string; label?: string }>;
      save?: (value: ImageMarkerValue, signal: AbortSignal) => Promise<void>;
    };

    workspaceHeight?: number;
    allowMoveMarkers?: boolean;
    allowResizeMarkers?: boolean;
    allowImageUpload?: boolean;
    defaultImageUrl?: string;
    presetImages?: Array<{ id: string; label: string; imageUrl: string; category?: string }>;
    allowedShapes?: Array<'pin' | 'circle' | 'box' | 'arrow' | 'freehand'>;
    categories?: string[];
    allowEditMarkers?: boolean;
  };

  // OTP / Tags
  otpConfig?: {
    length?: number;
    mask?: boolean;
    alphanumeric?: boolean;
  };
  tagsConfig?: {
    maxTags?: number;
    suggestions?: string[];
    allowDuplicates?: boolean;
  };
  richTextConfig?: {
    outputFormat?: 'html' | 'markdown' | 'plain-text';
    toolbar?: Array<
      | 'bold'
      | 'italic'
      | 'underline'
      | 'heading'
      | 'list'
      | 'quote'
      | 'code'
      | 'link'
      | 'image'
      | 'clear'
    >;
    allowImages?: boolean;
    maxLength?: number;
    minHeightPx?: number;
  };
  switchConfig?: {
    variant?:
      | 'pill'
      | 'slim-track'
      | 'architectural'
      | 'labeled-track'
      | 'binary-toggle'
      | 'tri-state'
      | 'setting-row'
      | 'card-tile';
    size?: 'xs' | 'sm' | 'md' | 'lg';
    intent?: 'primary' | 'success' | 'warning' | 'danger';
    labelPosition?: 'right' | 'left';
    description?: string;
    onLabel?: string;
    offLabel?: string;
    indeterminateLabel?: string;
    showTrackLabels?: boolean;
    allowIndeterminate?: boolean;
    checkedValue?: unknown;
    uncheckedValue?: unknown;
    indeterminateValue?: unknown;
    enableDragScrub?: boolean;
    asyncMode?: 'pessimistic' | 'optimistic';
    onAsyncChange?: (nextValue: unknown) => Promise<void>;
    safetyGuard?: {
      mode: 'none' | 'hold' | 'confirm';
      direction: 'on' | 'off' | 'both';
      holdMs?: number;
      confirmTitle?: string;
      confirmMessage?: string;
    };
    revealFields?: FormLayoutNode[];
    clearHiddenSubFields?: boolean;
    disabledReason?: string;
    detailDisplay?: 'badge' | 'text' | 'icon-text';
  };
  tableFormConfig?: TableFormConfig;
  selectionBindings?: SelectionBindingSchema[];
  avatarConfig?: {
    appearance?: AvatarAppearance;
    shape?: 'circle' | 'square' | 'rounded-square';
    sizePx?: number;
    targetMaxKb?: number;
    aspectRatio?: number;
    enableWebcam?: boolean;
    enableUpload?: boolean;
    enableCrop?: boolean;
    outputFormat?: 'image/webp' | 'image/jpeg' | 'image/png';
  };

  // Custom widget hook
  customType?: string;
  customProps?: Record<string, unknown>;
  uiOverride?: FieldUIOverride;
}

export interface GridLayoutNode {
  align?: 'start' | 'center' | 'end' | 'stretch';
  kind: 'grid';
  id?: string;
  columns?: number;
  responsiveColumns?: { sm?: number; md?: number; lg?: number };
  gap?: string;
  autoFlow?: 'row' | 'dense';
  pack?: 'strict' | 'dense' | 'balance-last-row';
  colSpan?: number;
  visibleWhen?: ConditionRule;
  permissions?: PermissionRule;
  children: FormLayoutNode[];
}

export interface FlexLayoutNode {
  kind: 'flex';
  id?: string;
  direction?: 'row' | 'column';
  wrap?: 'wrap' | 'nowrap';
  justify?: 'flex-start' | 'center' | 'flex-end' | 'space-between';
  align?: 'stretch' | 'flex-start' | 'center' | 'flex-end';
  gap?: string;
  colSpan?: number;
  visibleWhen?: ConditionRule;
  permissions?: PermissionRule;
  children: FormLayoutNode[];
}

/** Optional host overrides; omitted values follow the active theme tokens. */
export interface AccordionAppearance {
  radius?: string;
  headerPadding?: string;
  contentPadding?: string;
  background?: string;
  hoverBackground?: string;
  borderColor?: string;
  headerClassName?: string;
  contentClassName?: string;
  className?: string;
  indicatorPosition?: 'start' | 'end';
}

export interface SectionLayoutNode {
  appearance?: AccordionAppearance;
  kind: 'section';
  id?: string;
  title: string;
  subtitle?: string;
  badge?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  variant?: 'card' | 'bordered' | 'divider' | 'minimal';
  colSpan?: number;
  visibleWhen?: ConditionRule;
  permissions?: PermissionRule;
  children: FormLayoutNode[];
}

export interface TabPanelSchema {
  id: string;
  label: string;
  icon?: string;
  badge?: string;
  visibleWhen?: ConditionRule;
  children: FormLayoutNode[];
}

export interface TabsLayoutNode {
  kind: 'tabs';
  id?: string;
  defaultTabId?: string;
  variant?: 'underline' | 'pills' | 'enclosed' | 'vertical-rail';
  colSpan?: number;
  visibleWhen?: ConditionRule;
  tabs: TabPanelSchema[];
}

export interface AccordionPanelSchema {
  appearance?: AccordionAppearance;
  id: string;
  title: string;
  subtitle?: string;
  defaultOpen?: boolean;
  visibleWhen?: ConditionRule;
  children: FormLayoutNode[];
}

export interface AccordionLayoutNode {
  appearance?: AccordionAppearance;
  kind: 'accordion';
  id?: string;
  allowMultiple?: boolean;
  stepperMode?: boolean;
  colSpan?: number;
  visibleWhen?: ConditionRule;
  panels: AccordionPanelSchema[];
}

export interface WizardStepSchema {
  id: string;
  title: string;
  description?: string;
  icon?: string;
  validateOnNext?: boolean;
  skipWhen?: ConditionRule;
  nextStepResolver?: (values: Record<string, unknown>) => string | null;
  children: FormLayoutNode[];
}

export interface WizardLayoutNode {
  kind: 'wizard';
  id?: string;
  showReviewStep?: boolean;
  colSpan?: number;
  steps: WizardStepSchema[];
}

export interface SplitLayoutNode {
  kind: 'split';
  id?: string;
  ratio?: '70-30' | '65-35' | '50-50';
  stickySecondary?: boolean;
  colSpan?: number;
  primary: FormLayoutNode[];
  secondary: FormLayoutNode[];
}

export interface EditableGridRowConfig {
  defaultSurface?: 'drawer-right' | 'drawer-left' | 'drawer-bottom' | 'modal';
  allowUserSurfaceSwitch?: boolean;
  commitMode?: 'live-sync' | 'staged-apply';
  showInlineFieldsInsideOverlay?: boolean;
  openOnRowCreate?: 'never' | 'always' | 'if-overlay-has-required';
  enableRowStepping?: boolean;
  rowSummaryTemplate?: string;
}

export interface RepeaterLayoutNode {
  kind: 'repeater';
  id?: string;
  name: string;
  label: string;
  description?: string;
  mode?: 'cards' | 'table' | 'inline' | 'editable-grid';
  minItems?: number;
  maxItems?: number;
  allowAdd?: boolean;
  allowRemove?: boolean;
  allowReorder?: boolean;
  allowDuplicate?: boolean;
  allowExcelPaste?: boolean;
  virtualizeThreshold?: number;
  itemTitleTemplate?: string;
  defaultItem?: Record<string, unknown>;
  colSpan?: number;
  visibleWhen?: ConditionRule;
  permissions?: PermissionRule;
  fields: FieldNode[];
  /** Full structured layout rendered inside RowDetailOverlay when rowEditor is enabled */
  itemLayout?: FormLayoutNode[];
  rowEditor?: EditableGridRowConfig;
  summaryColumns?: Array<{ field: string; aggregate: 'sum' | 'avg' | 'count' | 'min' | 'max'; label?: string }>;
  crossRowAssertions?: Array<{
    id: string;
    message: string;
    severity?: 'error' | 'warning';
    validate: (rows: Array<Record<string, unknown>>, rootValues: Record<string, unknown>) => boolean;
  }>;
}

export interface MatrixLayoutNode {
  kind: 'matrix';
  id?: string;
  name: string;
  label: string;
  cellType: 'radio' | 'checkbox' | 'number' | 'select';
  rows: Array<{ id: string; label: string; description?: string }>;
  columns: Array<{ id: string; label: string }>;
  options?: SelectOption[];
  colSpan?: number;
  visibleWhen?: ConditionRule;
}

export interface CalloutLayoutNode {
  kind: 'callout';
  id?: string;
  tone: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  message: string;
  colSpan?: number;
  visibleWhen?: ConditionRule;
}

export interface DividerLayoutNode {
  kind: 'divider';
  id?: string;
  label?: string;
  colSpan?: number;
}

export interface SlotLayoutNode {
  kind: 'slot';
  id: string;
  slotName: string;
  colSpan?: number;
  visibleWhen?: ConditionRule;
}

export type FormLayoutNode =
  | FieldNode
  | GridLayoutNode
  | FlexLayoutNode
  | SectionLayoutNode
  | TabsLayoutNode
  | AccordionLayoutNode
  | WizardLayoutNode
  | SplitLayoutNode
  | RepeaterLayoutNode
  | MatrixLayoutNode
  | CalloutLayoutNode
  | DividerLayoutNode
  | SlotLayoutNode;

export interface CrossFieldRule {
  id: string;
  path: string;
  code: string;
  message: string;
  severity?: 'error' | 'warning';
  deps: string[];
  validate: (values: Record<string, unknown>) => boolean;
}

export interface FormSchema {
  id: string;
  schemaVersion?: string;
  title?: string;
  description?: string;
  displayMode?: 'edit' | 'detail' | 'inline-edit';
  initialValues?: Record<string, unknown>;
  layout: FormLayoutNode[];
  zodSchema?: z.ZodTypeAny;
  crossFieldRules?: CrossFieldRule[];
  preserveHiddenValues?: boolean;
  requireWarningAcknowledge?: boolean;
  submitLabel?: string;
  resetLabel?: string;
  showUndoRedo?: boolean;
  autoSaveDraft?: boolean;
}

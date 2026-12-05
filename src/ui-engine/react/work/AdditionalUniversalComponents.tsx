import React, { useMemo, useState } from 'react';
import { ArrowUpRight, Plus, Search } from 'lucide-react';
import { EngineButton } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { EngineSelect } from '../primitives/EngineSelect';

export interface UniversalWorkspaceItem {
  id: string;
  title: string;
  status?: string;
  owner?: string;
  dueAt?: string;
  summary?: string;
  values?: Record<string, string | number | boolean | null | undefined>;
}

export interface UniversalWorkspaceProps {
  items: UniversalWorkspaceItem[];
  title?: string;
  statusOptions?: Array<{ value: string; label: string }>;
  actions?: Array<{ id: string; label: string }>;
  loading?: boolean;
  error?: string;
  emptyMessage?: string;
  onCreate?: () => void;
  onAction?: (item: UniversalWorkspaceItem, actionId: string) => void;
  onSelect?: (item: UniversalWorkspaceItem) => void;
  className?: string;
}

interface WorkspaceConfig {
  title: string;
  description: string;
  fields: string[];
  statusOptions?: Array<{ value: string; label: string }>;
  actions?: Array<{ id: string; label: string }>;
}

const CONFIGS = {
  ResourceScheduler: { title: 'Resource scheduler', description: 'Allocate people, equipment, and spaces across time.', fields: ['Resource', 'Start', 'End', 'Availability'], actions: [{ id: 'open', label: 'Open allocation' }] },
  ImportMapper: { title: 'Import mapper', description: 'Map source columns, inspect validation, and resolve duplicate rows.', fields: ['Source column', 'Destination field', 'Sample value', 'Validation'], actions: [{ id: 'map', label: 'Edit mapping' }, { id: 'review', label: 'Review rows' }] },
  FileManager: { title: 'File manager', description: 'Browse files and review their access and metadata.', fields: ['File type', 'Owner', 'Updated', 'Access'], actions: [{ id: 'preview', label: 'Preview' }, { id: 'download', label: 'Download' }] },
  PrintLayoutDesigner: { title: 'Print layout designer', description: 'Manage reusable layouts for records and documents.', fields: ['Page size', 'Orientation', 'Updated', 'Owner'], actions: [{ id: 'edit', label: 'Edit layout' }, { id: 'preview', label: 'Preview' }] },
  UsageAndLimitsPanel: { title: 'Usage and limits', description: 'Review configured quotas, current usage, and thresholds.', fields: ['Current use', 'Limit', 'Reset date', 'Trend'], actions: [{ id: 'details', label: 'View details' }] },
  WaitlistManager: { title: 'Waitlist manager', description: 'Track priority, preferences, offers, and availability.', fields: ['Priority', 'Preference', 'Added', 'Offer state'], actions: [{ id: 'offer', label: 'Send offer' }, { id: 'snooze', label: 'Snooze' }] },
  HandoffSummary: { title: 'Handoff summary', description: 'Capture current state, risks, open questions, and the next owner.', fields: ['Current state', 'Open questions', 'Risks', 'Next owner'], actions: [{ id: 'accept', label: 'Accept handoff' }] },
  RecurringScheduleEditor: { title: 'Recurring schedule editor', description: 'Review repeat rules, exceptions, and time zone settings.', fields: ['Frequency', 'Time zone', 'Next run', 'Exceptions'], actions: [{ id: 'edit', label: 'Edit schedule' }] },
  ReminderAndSnoozePicker: { title: 'Reminder and snooze', description: 'Set a reminder time or defer work to a later date.', fields: ['Reminder', 'Condition', 'Owner', 'Updated'], actions: [{ id: 'set-reminder', label: 'Set reminder' }, { id: 'snooze', label: 'Snooze' }] },
  WorkloadBalancer: { title: 'Workload balancer', description: 'Review proposed assignment changes against configured capacity.', fields: ['Current load', 'Proposed load', 'Capacity', 'Priority'], actions: [{ id: 'balance', label: 'Apply proposal' }] },
  ServiceCatalog: { title: 'Service catalog', description: 'Browse configurable requests with required inputs and handling steps.', fields: ['Category', 'Required inputs', 'Expected handling', 'Availability'], actions: [{ id: 'request', label: 'Start request' }] },
  MessageTemplateEditor: { title: 'Message template editor', description: 'Manage reusable messages, variables, locales, and channel previews.', fields: ['Channel', 'Locale', 'Updated', 'Status'], actions: [{ id: 'edit', label: 'Edit template' }, { id: 'preview', label: 'Preview' }] },
  DeliveryReceiptViewer: { title: 'Delivery receipt viewer', description: 'Inspect message outcomes, timestamps, and related failures.', fields: ['Channel', 'Recipient', 'Delivered at', 'Failure'], actions: [{ id: 'details', label: 'View receipt' }] },
  KnowledgeEditor: { title: 'Knowledge editor', description: 'Author help content and inspect review and version state.', fields: ['Section', 'Version', 'Reviewer', 'Updated'], actions: [{ id: 'edit', label: 'Edit article' }, { id: 'history', label: 'Version history' }] },
  FeedbackCollector: { title: 'Feedback collector', description: 'Collect configured ratings, comments, and follow-up preferences.', fields: ['Rating', 'Comment', 'Follow-up', 'Submitted'], actions: [{ id: 'review', label: 'Review feedback' }] },
  ConsentHistory: { title: 'Consent history', description: 'Review preference changes, their source, time, and actor.', fields: ['Category', 'Preference', 'Source', 'Changed by'], actions: [{ id: 'details', label: 'View event' }] },
  PrivacyRequestTracker: { title: 'Privacy request tracker', description: 'Coordinate access, correction, portability, or deletion requests.', fields: ['Request type', 'Received', 'Due date', 'Reviewer'], actions: [{ id: 'open', label: 'Open request' }, { id: 'assign', label: 'Assign' }] },
  RetentionPolicyEditor: { title: 'Retention policy editor', description: 'Review archive and deletion rules by record type and period.', fields: ['Record type', 'Retention period', 'Disposition', 'Updated'], actions: [{ id: 'edit', label: 'Edit policy' }] },
  RedactionViewer: { title: 'Redaction viewer', description: 'Inspect masked values and permission-controlled reveal actions.', fields: ['Field', 'Reason', 'Access rule', 'Last reviewed'], actions: [{ id: 'request-reveal', label: 'Request reveal' }] },
  SessionManager: { title: 'Session manager', description: 'Review active sessions and revoke access when allowed.', fields: ['Device', 'Location', 'Started', 'Last active'], actions: [{ id: 'revoke', label: 'Revoke session' }] },
  FeatureAvailabilityManager: { title: 'Feature availability', description: 'Configure feature access by cohort, environment, or rollout.', fields: ['Cohort', 'Environment', 'Rollout', 'Updated'], actions: [{ id: 'edit', label: 'Edit availability' }] },
  ReleaseNotesPanel: { title: 'Release notes', description: 'Review changes by version, audience, and product area.', fields: ['Version', 'Audience', 'Product area', 'Published'], actions: [{ id: 'open', label: 'Read release' }] },
  StatusBoard: { title: 'Status board', description: 'Review the health and current state of configurable services.', fields: ['Service', 'Health', 'Updated', 'Owner'], actions: [{ id: 'details', label: 'Service details' }] },
  IncidentWorkspace: { title: 'Incident workspace', description: 'Coordinate severity, owners, updates, linked items, and response actions.', fields: ['Severity', 'Lead', 'Started', 'Next update'], actions: [{ id: 'update', label: 'Add update' }, { id: 'resolve', label: 'Resolve' }] },
  RunbookViewer: { title: 'Runbook viewer', description: 'Follow ordered operational steps and review checks and references.', fields: ['Step', 'Check', 'Owner', 'Reference'], actions: [{ id: 'complete-step', label: 'Complete step' }] },
  ChangeRequest: { title: 'Change request', description: 'Review proposed changes, impact, risk, reviewers, and rollout timing.', fields: ['Impact', 'Risk', 'Reviewer', 'Rollout'], actions: [{ id: 'review', label: 'Review request' }, { id: 'approve', label: 'Approve' }] },
  DeploymentTimeline: { title: 'Deployment timeline', description: 'Track releases across environments and inspect rollback references.', fields: ['Version', 'Environment', 'Deployed', 'Rollback'], actions: [{ id: 'details', label: 'Deployment details' }] },
  CredentialRotationTracker: { title: 'Credential rotation tracker', description: 'Track credential metadata, ownership, expiry, and rotation state.', fields: ['Credential', 'Owner', 'Expires', 'Rotation state'], actions: [{ id: 'rotate', label: 'Mark rotated' }] },
  SyncConflictResolver: { title: 'Sync conflict resolver', description: 'Compare local and remote versions and choose a resolution strategy.', fields: ['Record', 'Local version', 'Remote version', 'Detected'], actions: [{ id: 'keep-local', label: 'Keep local' }, { id: 'keep-remote', label: 'Keep remote' }] },
  DocumentPacketBuilder: { title: 'Document packet builder', description: 'Assemble records and files into a downloadable or printable packet.', fields: ['Source', 'Document type', 'Included', 'Updated'], actions: [{ id: 'include', label: 'Toggle inclusion' }, { id: 'preview', label: 'Preview packet' }] },
  ResponseComparison: { title: 'Response comparison', description: 'Compare submissions across people, periods, or schema versions.', fields: ['Respondent', 'Submitted', 'Schema version', 'Changed fields'], actions: [{ id: 'compare', label: 'Compare responses' }] },
  DecisionTableEditor: { title: 'Decision table editor', description: 'Configure condition and outcome rows for reusable business rules.', fields: ['Conditions', 'Outcome', 'Priority', 'Updated'], actions: [{ id: 'edit', label: 'Edit row' }, { id: 'test', label: 'Test rule' }] },
  ExpressionPlayground: { title: 'Expression playground', description: 'Try formulas against sample data and inspect their results.', fields: ['Expression', 'Sample', 'Result', 'Validation'], actions: [{ id: 'evaluate', label: 'Evaluate' }] },
  UsageForecastPanel: { title: 'Usage forecast', description: 'Review trends and projected thresholds for configured limits.', fields: ['Measure', 'Current use', 'Projection', 'Threshold'], actions: [{ id: 'details', label: 'Forecast details' }] },
  AssetRegister: { title: 'Asset register', description: 'Track managed items, identifiers, status, location, and ownership.', fields: ['Identifier', 'Status', 'Location', 'Owner'], actions: [{ id: 'details', label: 'Asset details' }, { id: 'history', label: 'History' }] },
  AssetCheckout: { title: 'Asset checkout', description: 'Assign managed items temporarily and track return and condition.', fields: ['Asset', 'Borrower', 'Expected return', 'Condition'], actions: [{ id: 'check-out', label: 'Check out' }, { id: 'check-in', label: 'Check in' }] },
  InventoryAdjustment: { title: 'Inventory adjustment', description: 'Record quantity changes with a reason and optional review.', fields: ['Item', 'Change', 'Reason', 'Reviewer'], actions: [{ id: 'review', label: 'Submit for review' }] },
  LotAndExpiryTracker: { title: 'Lot and expiry tracker', description: 'Track batches by identifier, date, location, and quantity.', fields: ['Lot', 'Expires', 'Location', 'Quantity'], actions: [{ id: 'details', label: 'Lot details' }] },
  RoutePlanner: { title: 'Route planner', description: 'Arrange stops, assign resources, and record completion.', fields: ['Stop', 'Sequence', 'Resource', 'Completion'], actions: [{ id: 'reorder', label: 'Reorder stop' }, { id: 'complete', label: 'Mark complete' }] },
  GeofenceEventFeed: { title: 'Geofence event feed', description: 'Review configured location boundary events and related records.', fields: ['Boundary', 'Event', 'Occurred', 'Related record'], actions: [{ id: 'open', label: 'Open record' }] },
  LabelDesigner: { title: 'Label designer', description: 'Create reusable printed labels with fields and machine-readable codes.', fields: ['Label size', 'Fields', 'Code type', 'Updated'], actions: [{ id: 'edit', label: 'Edit label' }, { id: 'preview', label: 'Preview' }] },
  CodeScannerField: { title: 'Code scanner', description: 'Capture identifiers from a connected scanner or camera-enabled host field.', fields: ['Code type', 'Last capture', 'Source', 'Validation'], actions: [{ id: 'scan', label: 'Start scan' }] },
  TimeEntryGrid: { title: 'Time entry grid', description: 'Review durations against configurable work items and categories.', fields: ['Work item', 'Date', 'Duration', 'Category'], actions: [{ id: 'edit', label: 'Edit entry' }, { id: 'submit', label: 'Submit time' }] },
  ExpenseClaimForm: { title: 'Expense claim', description: 'Review amounts, supporting evidence, categories, and approval state.', fields: ['Amount', 'Category', 'Evidence', 'Reviewer'], actions: [{ id: 'submit', label: 'Submit claim' }, { id: 'approve', label: 'Approve' }] },
  InvoiceReconciliation: { title: 'Invoice reconciliation', description: 'Match expected and received amounts and review discrepancies.', fields: ['Expected', 'Received', 'Difference', 'Match state'], actions: [{ id: 'match', label: 'Mark matched' }, { id: 'review', label: 'Review difference' }] },
  SubscriptionChangePreview: { title: 'Subscription change preview', description: 'Preview plan, seat, or entitlement changes and their effects.', fields: ['Current plan', 'Proposed plan', 'Seats', 'Effective date'], actions: [{ id: 'preview', label: 'Recalculate preview' }] },
  AgreementMilestoneTracker: { title: 'Agreement milestones', description: 'Track obligations, dates, renewals, and responsible owners.', fields: ['Milestone', 'Due date', 'Owner', 'Renewal'], actions: [{ id: 'complete', label: 'Complete milestone' }] },
  MeetingNotes: { title: 'Meeting notes', description: 'Link attendees, notes, decisions, and follow-up items.', fields: ['Meeting date', 'Attendees', 'Decisions', 'Follow-up'], actions: [{ id: 'open', label: 'Open notes' }] },
  CoveragePlanner: { title: 'Coverage planner', description: 'Coordinate availability, shifts, leave, and on-call assignments.', fields: ['Resource', 'Shift', 'Availability', 'Coverage'], actions: [{ id: 'assign', label: 'Assign coverage' }] },
  InspectionForm: { title: 'Inspection form', description: 'Review checklist outcomes, measurements, evidence, and follow-up.', fields: ['Checklist', 'Measurement', 'Evidence', 'Follow-up'], actions: [{ id: 'inspect', label: 'Continue inspection' }] },
  MaintenanceLog: { title: 'Maintenance log', description: 'Track service history, parts, warranties, and planned maintenance.', fields: ['Asset', 'Service date', 'Parts', 'Next service'], actions: [{ id: 'add-service', label: 'Add service' }] },
  QueueTicketDisplay: { title: 'Queue ticket display', description: 'Show queue position, progress, and configured wait information.', fields: ['Position', 'Progress', 'Estimated wait', 'Updated'], actions: [{ id: 'details', label: 'Ticket details' }] },
  UsageTrendExplorer: { title: 'Usage trend explorer', description: 'Explore configured measures over time with comparisons and drill-through.', fields: ['Measure', 'Period', 'Comparison', 'Updated'], actions: [{ id: 'explore', label: 'Explore trend' }] },
} satisfies Record<string, WorkspaceConfig>;

export type AdditionalWorkspaceName = keyof typeof CONFIGS;

function WorkspacePanel({ kind, items, title, statusOptions, actions, loading, error, emptyMessage, onCreate, onAction, onSelect, className = '' }: UniversalWorkspaceProps & { kind: AdditionalWorkspaceName }) {
  const config = CONFIGS[kind] as WorkspaceConfig;
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const statuses = statusOptions ?? config.statusOptions ?? [];
  const itemActions = actions ?? config.actions ?? [];
  const visibleItems = useMemo(() => items.filter((item) => {
    const text = [item.title, item.status, item.owner, item.summary, ...Object.values(item.values ?? {})].join(' ').toLocaleLowerCase();
    return text.includes(query.trim().toLocaleLowerCase()) && (status === 'all' || item.status === status);
  }), [items, query, status]);
  const id = `universal-workspace-${kind.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).replace(/^-/, '')}`;
  return <section data-uie-universal-actions className={`min-w-0 space-y-4 ${className}`} aria-labelledby={`${id}-title`}>
    <header className="flex flex-wrap items-end justify-between gap-3"><div className="min-w-0"><h2 id={`${id}-title`} className="break-words text-xl font-semibold text-[var(--uie-text-primary)]">{title ?? config.title}</h2><p className="mt-1 max-w-2xl text-sm text-[var(--uie-text-secondary)]">{config.description}</p></div>{onCreate && <EngineButton type="button" onClick={onCreate} className="inline-flex min-h-9 items-center gap-2 rounded bg-[var(--uie-accent-primary)] px-3 text-sm font-medium text-[var(--uie-on-accent)] [&:active]:translate-y-px [&:disabled]:opacity-50"><Plus className="h-4 w-4" />Create</EngineButton>}</header>
    <div className="flex flex-wrap gap-2"><label className="relative min-w-[180px] flex-1"><span className="sr-only">Search {config.title.toLowerCase()}</span><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--uie-text-muted)]" /><EngineInput type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${config.title.toLowerCase()}`} className="pl-9" /></label>{statuses.length > 0 && <EngineSelect aria-label={`${config.title} status`} value={status} onChange={(event) => setStatus(event.target.value)} className="w-44"><option value="all">All statuses</option>{statuses.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</EngineSelect>}</div>
    {error ? <p role="alert" className="rounded border border-[var(--uie-danger)] bg-[var(--uie-danger-soft)] p-3 text-sm text-[var(--uie-danger)]">{error}</p> : loading ? <p role="status" className="rounded border border-[var(--uie-border-subtle)] p-4 text-sm text-[var(--uie-text-secondary)]">Loading {config.title.toLowerCase()}…</p> : !visibleItems.length ? <p role="status" className="rounded border border-dashed border-[var(--uie-border-default)] p-5 text-center text-sm text-[var(--uie-text-secondary)]">{emptyMessage ?? `No ${config.title.toLowerCase()} items match this view.`}</p> : <ul className="divide-y divide-[var(--uie-border-subtle)] rounded border border-[var(--uie-border-subtle)]">{visibleItems.map((item) => <li key={item.id} className="flex min-w-0 flex-wrap items-start gap-3 p-3"><EngineButton type="button" onClick={() => onSelect?.(item)} className="min-w-0 flex-1 rounded text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)] [&:active]:translate-y-px [&:disabled]:opacity-50"><span className="block break-words text-sm font-medium text-[var(--uie-text-primary)]">{item.title}</span>{item.summary && <span className="mt-1 block break-words text-xs text-[var(--uie-text-secondary)]">{item.summary}</span>}<span className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-[var(--uie-text-muted)]">{item.status && <span>{item.status}</span>}{item.owner && <span>{item.owner}</span>}{item.dueAt && <time dateTime={item.dueAt}>{item.dueAt}</time>}{config.fields.map((field) => { const value = item.values?.[field]; return value == null || value === '' ? null : <span key={field}>{field}: {String(value)}</span>; })}</span></EngineButton><div className="flex flex-wrap gap-1">{itemActions.map((action) => <EngineButton key={action.id} type="button" onClick={() => onAction?.(item, action.id)} disabled={!onAction} className="inline-flex min-h-8 items-center gap-1 rounded px-2 text-[11px] text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)] disabled:opacity-50 [&:active]:translate-y-px [&:disabled]:opacity-50">{action.label}<ArrowUpRight className="h-3 w-3" /></EngineButton>)}</div></li>)}</ul>}
  </section>;
}

function createWorkspace(kind: AdditionalWorkspaceName) {
  const Component: React.FC<UniversalWorkspaceProps> = (props) => <WorkspacePanel {...props} kind={kind} />;
  Component.displayName = kind;
  return Component;
}

export function UniversalWorkspacesCatalog({ items, className = '', ...props }: UniversalWorkspaceProps) {
  const kinds = Object.keys(CONFIGS) as AdditionalWorkspaceName[];
  const [kind, setKind] = useState<AdditionalWorkspaceName>(kinds[0]);
  return <div className={`space-y-4 ${className}`}>
    <label className="grid max-w-sm gap-1 text-xs text-[var(--uie-text-secondary)]">Choose a component to preview
      <EngineSelect value={kind} onChange={(event) => setKind(event.target.value as AdditionalWorkspaceName)} aria-label="Component preview">
        {kinds.map((name) => <option key={name} value={name}>{CONFIGS[name].title}</option>)}
      </EngineSelect>
    </label>
    <WorkspacePanel kind={kind} items={items} {...props} />
  </div>;
}

export const ResourceScheduler = createWorkspace('ResourceScheduler');
export const ImportMapper = createWorkspace('ImportMapper');
export const FileManager = createWorkspace('FileManager');
export const PrintLayoutDesigner = createWorkspace('PrintLayoutDesigner');
export const UsageAndLimitsPanel = createWorkspace('UsageAndLimitsPanel');
export const WaitlistManager = createWorkspace('WaitlistManager');
export const HandoffSummary = createWorkspace('HandoffSummary');
export const RecurringScheduleEditor = createWorkspace('RecurringScheduleEditor');
export const ReminderAndSnoozePicker = createWorkspace('ReminderAndSnoozePicker');
export const WorkloadBalancer = createWorkspace('WorkloadBalancer');
export const ServiceCatalog = createWorkspace('ServiceCatalog');
export const MessageTemplateEditor = createWorkspace('MessageTemplateEditor');
export const DeliveryReceiptViewer = createWorkspace('DeliveryReceiptViewer');
export const KnowledgeEditor = createWorkspace('KnowledgeEditor');
export const FeedbackCollector = createWorkspace('FeedbackCollector');
export const ConsentHistory = createWorkspace('ConsentHistory');
export const PrivacyRequestTracker = createWorkspace('PrivacyRequestTracker');
export const RetentionPolicyEditor = createWorkspace('RetentionPolicyEditor');
export const RedactionViewer = createWorkspace('RedactionViewer');
export const SessionManager = createWorkspace('SessionManager');
export const FeatureAvailabilityManager = createWorkspace('FeatureAvailabilityManager');
export const ReleaseNotesPanel = createWorkspace('ReleaseNotesPanel');
export const StatusBoard = createWorkspace('StatusBoard');
export const IncidentWorkspace = createWorkspace('IncidentWorkspace');
export const RunbookViewer = createWorkspace('RunbookViewer');
export const ChangeRequest = createWorkspace('ChangeRequest');
export const DeploymentTimeline = createWorkspace('DeploymentTimeline');
export const CredentialRotationTracker = createWorkspace('CredentialRotationTracker');
export const SyncConflictResolver = createWorkspace('SyncConflictResolver');
export const DocumentPacketBuilder = createWorkspace('DocumentPacketBuilder');
export const ResponseComparison = createWorkspace('ResponseComparison');
export const DecisionTableEditor = createWorkspace('DecisionTableEditor');
export const ExpressionPlayground = createWorkspace('ExpressionPlayground');
export const UsageForecastPanel = createWorkspace('UsageForecastPanel');
export const AssetRegister = createWorkspace('AssetRegister');
export const AssetCheckout = createWorkspace('AssetCheckout');
export const InventoryAdjustment = createWorkspace('InventoryAdjustment');
export const LotAndExpiryTracker = createWorkspace('LotAndExpiryTracker');
export const RoutePlanner = createWorkspace('RoutePlanner');
export const GeofenceEventFeed = createWorkspace('GeofenceEventFeed');
export const LabelDesigner = createWorkspace('LabelDesigner');
export const CodeScannerField = createWorkspace('CodeScannerField');
export const TimeEntryGrid = createWorkspace('TimeEntryGrid');
export const ExpenseClaimForm = createWorkspace('ExpenseClaimForm');
export const InvoiceReconciliation = createWorkspace('InvoiceReconciliation');
export const SubscriptionChangePreview = createWorkspace('SubscriptionChangePreview');
export const AgreementMilestoneTracker = createWorkspace('AgreementMilestoneTracker');
export const MeetingNotes = createWorkspace('MeetingNotes');
export const CoveragePlanner = createWorkspace('CoveragePlanner');
export const InspectionForm = createWorkspace('InspectionForm');
export const MaintenanceLog = createWorkspace('MaintenanceLog');
export const QueueTicketDisplay = createWorkspace('QueueTicketDisplay');
export const UsageTrendExplorer = createWorkspace('UsageTrendExplorer');

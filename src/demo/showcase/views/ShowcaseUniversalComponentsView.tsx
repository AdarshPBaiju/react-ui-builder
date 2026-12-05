import { EngineCheckboxControl } from '../../../ui-engine/react/primitives/EngineInput';
import { EngineButton } from '../../../ui-engine/react/primitives/Button';
import { useState } from 'react';
import { Filter, ListChecks, ScrollText } from 'lucide-react';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { AudienceBuilder, type SavedSegment } from '../../../ui-engine/react/segments/SegmentBuilder';
import { SavedSearchManager, type SavedSearch } from '../../../ui-engine/react/segments/SavedSearchManager';
import { BulkActionBar } from '../../../ui-engine/react/primitives/BulkActionBar';
import { ApprovalQueue, type WorkQueueItem } from '../../../ui-engine/react/work/WorkQueue';
import { EventFeed, type EventRecord } from '../../../ui-engine/react/activity/EventFeed';
import { RecordComparison } from '../../../ui-engine/react/records/RecordComparison';
import { RecordMergeReview } from '../../../ui-engine/react/records/RecordMergeReview';
import { ReportBuilder } from '../../../ui-engine/react/reports/ReportBuilder';
import { DataQualityReview } from '../../../ui-engine/react/data/DataQualityReview';
import { ExportCenter } from '../../../ui-engine/react/data/ExportCenter';
import { QueryBuilder } from '../../../ui-engine/react/data/QueryBuilder';
import { DataLineage } from '../../../ui-engine/react/data/DataLineage';
import { MediaGallery } from '../../../ui-engine/react/data/MediaGallery';
import { DateRangePicker, type DateRangeValue } from '../../../ui-engine/react/primitives/DateRangePicker';
import { ResponsivePreview } from '../../../ui-engine/react/studio/ResponsivePreview';
import { Checklist } from '../../../ui-engine/react/work/Checklist';
import { CapacityPlanner } from '../../../ui-engine/react/work/CapacityPlanner';
import { AssignmentBoard, type AssignmentResource } from '../../../ui-engine/react/work/AssignmentBoard';
import { QueueMonitor } from '../../../ui-engine/react/work/QueueMonitor';
import { TimelineView, type TimelineEvent } from '../../../ui-engine/react/work/TimelineView';
import { DecisionLog, type DecisionRecord } from '../../../ui-engine/react/work/DecisionLog';
import { RiskRegister, type RiskRecord } from '../../../ui-engine/react/work/RiskRegister';
import { IntegrationMonitor, type IntegrationRecord } from '../../../ui-engine/react/activity/IntegrationMonitor';
import { CommentThread, type ThreadComment } from '../../../ui-engine/react/activity/CommentThread';
import { AccessReview, EnvironmentComparison, HelpPanel, RuleTester, SchemaChangePreview, UsageLimitsPanel, WebhookDeliveryLog, type AccessGrant, type SchemaSnapshot, type WebhookDelivery } from '../../../ui-engine/react/activity/PlatformOperations';
import { AccessibilityReview, LocalizationReview, NotificationCenterPanel, type LocalizationEntry, type ProductNotification } from '../../../ui-engine/react/activity/ReviewPanels';
import { OfflineChangeQueue, type ChangeQueueItem } from '../../../ui-engine/react/form/OfflineChangeQueue';
import { EvidenceCollection, type EvidenceRequirement } from '../../../ui-engine/react/work/EvidenceCollection';
import { FormProgressTracker } from '../../../ui-engine/react/work/FormProgressTracker';
import { DependencyGraph } from '../../../ui-engine/react/work/DependencyGraph';
import { GlobalSearch, type GlobalSearchAdapter, type GlobalSearchResult } from '../../../ui-engine/react/shell/GlobalSearch';
import { DataDictionary, RelationshipExplorer, type DictionaryEntity, type RelationshipLink, type RelationshipNode } from '../../../ui-engine/react/data/SchemaExplorer';
import { MapView, type MapLocation } from '../../../ui-engine/react/data/MapView';
import { UniversalWorkspacesCatalog, type UniversalWorkspaceItem } from '../../../ui-engine/react/work/AdditionalUniversalComponents';

interface WorkspaceRecord extends Record<string, unknown> {
  id: string;
  name: string;
  category: string;
  owner: string;
  status: string;
  progress: number;
}

const RECORDS: WorkspaceRecord[] = [
  { id: 'WRK-104', name: 'Workspace refresh', category: 'Project', owner: 'Alex Morgan', status: 'Active', progress: 84 },
  { id: 'WRK-118', name: 'Access review', category: 'Review', owner: 'Jordan Lee', status: 'Waiting', progress: 36 },
  { id: 'WRK-125', name: 'Data import', category: 'Request', owner: 'Sam Rivera', status: 'Complete', progress: 100 },
  { id: 'WRK-132', name: 'Usage report', category: 'Report', owner: 'Taylor Kim', status: 'Active', progress: 62 },
  { id: 'WRK-141', name: 'Process update', category: 'Project', owner: 'Morgan Ellis', status: 'Review', progress: 91 },
  { id: 'WRK-153', name: 'Resource plan', category: 'Planning', owner: '', status: 'Waiting', progress: 23 },
];
const FIELDS = [
  { id: 'category', label: 'Category', type: 'select' as const, options: ['Project', 'Review', 'Request', 'Report', 'Planning'].map((value) => ({ label: value, value })) },
  { id: 'owner', label: 'Owner', type: 'text' as const },
  { id: 'status', label: 'Status', type: 'select' as const, options: ['Active', 'Waiting', 'Complete', 'Review'].map((value) => ({ label: value, value })) },
  { id: 'progress', label: 'Progress', type: 'number' as const },
];
interface AudienceRecord extends Record<string, unknown> { id: string; name: string; organization: string; region: string; lifecycle: string; plan: string; consent: boolean }
const AUDIENCE_RECORDS: AudienceRecord[] = [
  { id: 'C-201', name: 'Avery Chen', organization: 'Northstar Labs', region: 'North', lifecycle: 'Active', plan: 'Standard', consent: true },
  { id: 'C-202', name: 'Riley Patel', organization: 'Fieldwork Co.', region: 'West', lifecycle: 'Prospect', plan: 'Trial', consent: true },
  { id: 'C-203', name: 'Morgan Diaz', organization: 'Northstar Labs', region: 'North', lifecycle: 'Active', plan: 'Plus', consent: true },
  { id: 'C-204', name: 'Jamie Okafor', organization: 'Cedar Works', region: 'East', lifecycle: 'At risk', plan: 'Standard', consent: false },
  { id: 'C-205', name: 'Taylor Singh', organization: 'Cedar Works', region: 'East', lifecycle: 'Active', plan: 'Plus', consent: true },
  { id: 'C-206', name: 'Casey Park', organization: 'Fieldwork Co.', region: 'West', lifecycle: 'Prospect', plan: 'Trial', consent: false },
];
const AUDIENCE_FIELDS = [
  { id: 'organization', label: 'Organization', type: 'text' as const },
  { id: 'region', label: 'Region', type: 'select' as const, options: ['North', 'East', 'West'].map((value) => ({ label: value, value })) },
  { id: 'lifecycle', label: 'Lifecycle', type: 'select' as const, options: ['Active', 'Prospect', 'At risk'].map((value) => ({ label: value, value })) },
  { id: 'plan', label: 'Plan', type: 'select' as const, options: ['Trial', 'Standard', 'Plus'].map((value) => ({ label: value, value })) },
  { id: 'consent', label: 'Contact consent', type: 'boolean' as const, options: [{ label: 'Granted', value: true }, { label: 'Not granted', value: false }] },
];
const INITIAL_QUEUE: WorkQueueItem[] = [
  { id: 'REV-104', title: 'Review workspace access', description: 'Confirm the requested access level and current owner.', category: 'Access', owner: 'Jordan Lee', status: 'open', priority: 'high', dueAt: '2026-12-08T10:00:00Z' },
  { id: 'REV-118', title: 'Approve data import', description: 'Inspect the mapped columns and validation summary.', category: 'Data', owner: 'Sam Rivera', status: 'in-progress', priority: 'normal' },
  { id: 'REV-125', title: 'Confirm resource plan', description: 'Check capacity across the selected date range.', category: 'Planning', owner: 'Alex Morgan', status: 'waiting', priority: 'low' },
];
const INITIAL_EVENTS: EventRecord[] = [
  { id: 'EVT-201', title: 'Workspace fields updated', summary: 'The owner and completion date were changed.', actor: 'Alex Morgan', occurredAt: '2026-12-03T14:12:00Z', kind: 'update', entityLabel: 'Workspace WRK-104', read: false, changes: [{ field: 'Owner', before: 'Jordan Lee', after: 'Alex Morgan' }, { field: 'Completion', before: 'Dec 12', after: 'Dec 16' }] },
  { id: 'EVT-202', title: 'Import request submitted', summary: 'The request is ready for review.', actor: 'Sam Rivera', occurredAt: '2026-12-03T12:45:00Z', kind: 'created', entityLabel: 'Request REV-118', read: false },
  { id: 'EVT-203', title: 'Access review completed', summary: 'The selected permissions were confirmed.', actor: 'Jordan Lee', occurredAt: '2026-12-02T16:30:00Z', kind: 'approval', entityLabel: 'Review REV-092', read: true },
];
const CHECKLIST_ITEMS = [
  { id: 'step-1', label: 'Confirm request details', completed: true, owner: 'Alex Morgan' },
  { id: 'step-2', label: 'Review required access', completed: false, owner: 'Jordan Lee', dueAt: '2026-12-08' },
  { id: 'step-3', label: 'Record the decision', completed: false, details: 'Add the reason and link any supporting evidence.' },
];
const RESOURCE_CAPACITY = [
  { id: 'res-a', label: 'Team A', group: 'Operations', capacity: 40, allocated: 32, unit: 'hours' },
  { id: 'res-b', label: 'Team B', group: 'Analytics', capacity: 36, allocated: 39, unit: 'hours' },
  { id: 'res-c', label: 'Shared resource', group: 'Platform', capacity: 24, allocated: 12, unit: 'hours' },
];
const ASSIGNEES: AssignmentResource[] = [
  { id: 'Jordan Lee', label: 'Jordan Lee', capacity: 4 },
  { id: 'Sam Rivera', label: 'Sam Rivera', capacity: 3 },
  { id: 'Alex Morgan', label: 'Alex Morgan', capacity: 5 },
];
const QUEUE_METRICS_ITEMS = [
  { id: 'Q-01', title: 'Validate new records', status: 'Open', enteredAt: '2026-12-04T06:30:00Z', priority: 'high' as const, owner: 'Jordan Lee' },
  { id: 'Q-02', title: 'Review mapping rules', status: 'In progress', enteredAt: '2026-12-04T08:10:00Z', priority: 'normal' as const, owner: 'Sam Rivera' },
  { id: 'Q-03', title: 'Approve workspace access', status: 'Waiting', enteredAt: '2026-12-03T13:00:00Z', priority: 'urgent' as const },
  { id: 'Q-04', title: 'Publish monthly summary', status: 'Complete', enteredAt: '2026-12-03T09:00:00Z', priority: 'low' as const, owner: 'Alex Morgan' },
];
const INITIAL_DECISIONS: DecisionRecord[] = [
  { id: 'DEC-12', title: 'Use the shared import template', outcome: 'Approved', rationale: 'A single template keeps field mapping consistent across teams and reduces review time.', owner: 'Jordan Lee', decidedAt: '2026-12-03T14:00:00Z', reviewAt: '2027-01-03', linkedRecord: 'Import request REV-118' },
  { id: 'DEC-11', title: 'Move the report review to weekly', outcome: 'Trial for one month', rationale: 'The team can catch stale records earlier while keeping the review workload manageable.', owner: 'Sam Rivera', decidedAt: '2026-12-02T11:30:00Z' },
];
const INITIAL_RISKS: RiskRecord[] = [
  { id: 'RISK-1', title: 'Owner field is missing on older records', likelihood: 4, impact: 3, mitigation: 'Run a quality review and assign an owner before closing the migration.', owner: 'Alex Morgan', status: 'mitigating' },
  { id: 'RISK-2', title: 'Source file format may change', likelihood: 2, impact: 5, mitigation: 'Keep the import mapping configurable and validate a sample before each upload.', owner: 'Jordan Lee', status: 'open' },
];
const INITIAL_EVIDENCE: EvidenceRequirement[] = [
  { id: 'evidence-scope', label: 'Scope document', description: 'Attach the approved scope or a link to it.', required: true, evidence: [{ id: 'ev-01', name: 'Workspace scope', type: 'link', url: 'https://example.invalid/scope', addedAt: '2026-12-03T09:00:00Z' }] },
  { id: 'evidence-review', label: 'Review notes', description: 'Add notes from the latest review.', required: true, evidence: [] },
  { id: 'evidence-support', label: 'Supporting material', description: 'Optional reference files or links.', evidence: [] },
];
const INITIAL_COMMENTS: ThreadComment[] = [
  { id: 'comment-01', author: 'alex', body: 'The import fields are ready for a second review. @Jordan Lee can you confirm the owner mapping?', createdAt: '2026-12-03T13:20:00Z', mentions: ['jordan'] },
  { id: 'comment-02', parentId: 'comment-01', author: 'jordan', body: 'Confirmed. The owner mapping and required field checks look good.', createdAt: '2026-12-03T14:05:00Z' },
];
const INITIAL_OFFLINE_CHANGES: ChangeQueueItem[] = [
  { id: 'change-01', recordLabel: 'WRK-104', fieldLabel: 'Owner', localValue: 'Morgan Ellis', remoteValue: 'Alex Morgan', changedAt: '2026-12-04T08:00:00Z', status: 'conflict' },
  { id: 'change-02', recordLabel: 'WRK-118', fieldLabel: 'Review status', localValue: 'In progress', changedAt: '2026-12-04T07:40:00Z', status: 'pending' },
  { id: 'change-03', recordLabel: 'WRK-125', fieldLabel: 'Completion date', localValue: 'Dec 18', remoteValue: 'Dec 18', changedAt: '2026-12-03T17:10:00Z', status: 'synced' },
];
const FORM_PROGRESS_SECTIONS = [
  { id: 'section-details', title: 'Request details', owner: 'Alex Morgan', fields: [{ id: 'title', label: 'Title', required: true, complete: true }, { id: 'owner', label: 'Owner', required: true, complete: true }, { id: 'summary', label: 'Summary', complete: true }] },
  { id: 'section-review', title: 'Review and approval', owner: 'Jordan Lee', fields: [{ id: 'reviewer', label: 'Reviewer', required: true, complete: true }, { id: 'decision', label: 'Decision', required: true, complete: false }, { id: 'notes', label: 'Review notes', complete: false }] },
  { id: 'section-evidence', title: 'Supporting evidence', fields: [{ id: 'scope', label: 'Scope document', required: true, complete: true }, { id: 'attachments', label: 'Attachments', complete: false }] },
];
const WEBHOOK_DELIVERIES: WebhookDelivery[] = [
  { id: 'wh-101', event: 'record.updated', destination: 'Records connector', status: 'delivered', attempts: 1, createdAt: '2026-12-04T08:10:00Z', responseCode: 202, durationMs: 132, payload: { recordId: 'WRK-104', changedFields: ['owner', 'status'] } },
  { id: 'wh-102', event: 'export.completed', destination: 'Reporting connector', status: 'failed', attempts: 3, createdAt: '2026-12-04T07:40:00Z', responseCode: 503, durationMs: 900, error: 'Remote service is temporarily unavailable.', payload: { exportId: 'EXP-220', rows: 36 } },
  { id: 'wh-103', event: 'review.requested', destination: 'Workflow connector', status: 'pending', attempts: 0, createdAt: '2026-12-04T09:00:00Z', payload: { requestId: 'REV-125' } },
];
const ENVIRONMENTS = [
  { id: 'dev', label: 'Development', values: { 'import.maxRows': 2500, 'review.required': true, 'report.defaultPeriod': '30 days', 'search.enabled': true } },
  { id: 'stage', label: 'Staging', values: { 'import.maxRows': 5000, 'review.required': true, 'report.defaultPeriod': '30 days', 'search.enabled': true } },
  { id: 'prod', label: 'Production', values: { 'import.maxRows': 5000, 'review.required': true, 'report.defaultPeriod': '90 days', 'search.enabled': true } },
];
const SCHEMA_VERSIONS: SchemaSnapshot[] = [
  { id: 'schema-2', label: 'Version 2.0', fields: [{ id: 'name', label: 'Name', type: 'string', required: true, usedBy: ['Create form', 'Record page'] }, { id: 'owner', label: 'Owner', type: 'reference', usedBy: ['Record page', 'Assignment board'] }, { id: 'status', label: 'Status', type: 'enum', usedBy: ['List', 'Report'] }] },
  { id: 'schema-3', label: 'Version 3.0', fields: [{ id: 'name', label: 'Name', type: 'string', required: true, usedBy: ['Create form', 'Record page'] }, { id: 'owner', label: 'Owner', type: 'member-reference', required: true, usedBy: ['Record page', 'Assignment board'] }, { id: 'status', label: 'Status', type: 'enum', usedBy: ['List', 'Report'] }, { id: 'region', label: 'Region', type: 'enum', usedBy: ['Audience builder'] }] },
];
const ACCESS_GRANTS: AccessGrant[] = [
  { id: 'grant-1', principal: 'Jordan Lee', principalType: 'person', resource: 'Workspace records', role: 'editor', grantedAt: '2026-05-01T00:00:00Z', lastUsedAt: '2026-12-03T00:00:00Z', status: '' },
  { id: 'grant-2', principal: 'Data review team', principalType: 'group', resource: 'Import mapper', role: 'reviewer', grantedAt: '2026-07-15T00:00:00Z', lastUsedAt: '2026-11-21T00:00:00Z', status: '' },
  { id: 'grant-3', principal: 'Sam Rivera', principalType: 'person', resource: 'Workspace settings', role: 'administrator', grantedAt: '2026-01-12T00:00:00Z', status: '' },
];
const RULE_TEST_CASES = [
  { id: 'test-active', label: 'Active project with owner', input: { category: 'Project', status: 'Active', owner: 'Alex Morgan' } },
  { id: 'test-missing', label: 'Waiting request without owner', input: { category: 'Request', status: 'Waiting', owner: '' } },
];
const USAGE_LIMITS = [
  { id: 'records', label: 'Stored records', used: 12840, limit: 20000, unit: 'records', period: 'Workspace total', projectedUse: 16500 },
  { id: 'exports', label: 'Monthly exports', used: 42, limit: 50, unit: 'exports', period: 'December', projectedUse: 58 },
  { id: 'seats', label: 'Member seats', used: 18, limit: 30, unit: 'seats', period: 'Current plan' },
];
const LOCALIZATION_ENTRIES: LocalizationEntry[] = [
  { id: 'locale-1', key: 'workspace.title', source: 'Workspace', translations: { es: 'Espacio de trabajo', fr: 'Espace de travail' } },
  { id: 'locale-2', key: 'records.empty', source: 'No records found', translations: { es: 'No se encontraron registros' } },
  { id: 'locale-3', key: 'actions.save', source: 'Save changes', translations: { es: '', fr: 'Enregistrer les modifications' } },
];
const ACCESSIBILITY_FINDINGS = [
  { id: 'a11y-1', rule: 'Form control needs a name', element: 'Import form · status filter', message: 'Give the filter a visible label or an accessible name.', severity: 'error', help: 'Connect a label with the select control.' },
  { id: 'a11y-2', rule: 'Low contrast text', element: 'Overview · helper text', message: 'The helper text may be difficult to read on its background.', severity: 'warning', help: 'Check the theme contrast tokens at the intended text size.' },
  { id: 'a11y-3', rule: 'Motion preference', element: 'Workspace · route transition', message: 'Confirm nonessential movement is reduced when requested.', severity: 'info' },
];
const CONNECTIONS = [
  { id: 'connection-a', name: 'Records API', description: 'Primary data connection', health: 'healthy' as const, lastSyncAt: '2026-12-04T08:15:00Z', latencyMs: 112 },
  { id: 'connection-b', name: 'File service', description: 'Document storage adapter', health: 'delayed' as const, lastSyncAt: '2026-12-04T07:42:00Z', latencyMs: 840, message: 'Recent responses are slower than usual.' },
  { id: 'connection-c', name: 'Event delivery', description: 'Outbound event adapter', health: 'offline' as const, lastSyncAt: '2026-12-03T23:10:00Z', message: 'Connection could not be reached.' },
];
const DICTIONARY: DictionaryEntity[] = [
  { id: 'workspace-record', label: 'Workspace record', description: 'A configurable item tracked by the workspace.', fields: [
    { id: 'id', label: 'Record identifier', type: 'string', description: 'Stable identifier used by links and adapters.', required: true, examples: ['WRK-104'] },
    { id: 'name', label: 'Name', type: 'string', description: 'Short label shown in lists and search.', required: true },
    ...FIELDS.map((field) => ({ id: field.id, label: field.label, type: field.type ?? 'string', description: `Host-defined ${field.label.toLocaleLowerCase()} value.` })),
  ] },
  { id: 'work-item', label: 'Work item', description: 'A task, request, or review assigned to a person or team.', fields: [
    { id: 'title', label: 'Title', type: 'string', required: true }, { id: 'owner', label: 'Owner', type: 'reference' }, { id: 'dueAt', label: 'Due date', type: 'datetime' }, { id: 'status', label: 'Status', type: 'enum' },
  ] },
];
const RELATIONSHIP_NODES: RelationshipNode[] = [
  { id: 'workspace', label: 'Workspace refresh', entity: 'Project', description: 'Main work record' },
  { id: 'review', label: 'Access review', entity: 'Review' },
  { id: 'request', label: 'Data import', entity: 'Request' },
  { id: 'owner-alex', label: 'Alex Morgan', entity: 'Member' },
];
const RELATIONSHIPS: RelationshipLink[] = [
  { id: 'rel-1', from: 'workspace', to: 'review', label: 'has review', direction: 'one-to-many' },
  { id: 'rel-2', from: 'workspace', to: 'request', label: 'related item', direction: 'one-to-many' },
  { id: 'rel-3', from: 'workspace', to: 'owner-alex', label: 'owned by', direction: 'many-to-many' },
];
const LINEAGE_NODES = [
  { id: 'source-records', label: 'Workspace records', kind: 'Source', description: 'Host data adapter' },
  { id: 'normalize-step', label: 'Status normalization', kind: 'Transformation', description: 'Standardizes status values' },
  { id: 'active-report', label: 'Active items report', kind: 'Report', description: 'Monthly operations view' },
  { id: 'executive-dashboard', label: 'Executive dashboard', kind: 'Dashboard', description: 'Published workspace overview' },
];
const LINEAGE_EDGES = [
  { id: 'lineage-1', from: 'source-records', to: 'normalize-step', label: 'reads' },
  { id: 'lineage-2', from: 'normalize-step', to: 'active-report', label: 'transforms' },
  { id: 'lineage-3', from: 'active-report', to: 'executive-dashboard', label: 'feeds' },
];
const DEPENDENCY_NODES = [
  { id: 'dep-source', label: 'Prepare source data', status: 'complete', description: 'Confirm the source file and field names.' },
  { id: 'dep-map', label: 'Map import columns', status: 'in-progress', description: 'Match each source column to a workspace field.' },
  { id: 'dep-review', label: 'Review import sample', status: 'ready', description: 'Validate the first rows before importing.' },
  { id: 'dep-publish', label: 'Publish records', status: 'blocked', description: 'Make accepted records available to the workspace.' },
];
const DEPENDENCY_EDGES = [
  { id: 'dep-edge-1', from: 'dep-source', to: 'dep-map', label: 'provides columns' },
  { id: 'dep-edge-2', from: 'dep-map', to: 'dep-review', label: 'feeds mapping' },
  { id: 'dep-edge-3', from: 'dep-review', to: 'dep-publish', label: 'approves sample' },
];
const MEDIA_ASSETS = [
  { id: 'media-1', title: 'Workspace floor plan', kind: 'Image', description: 'Reference image for the current workspace plan.', tags: ['workspace', 'reference'], width: 1600, height: 900 },
  { id: 'media-2', title: 'Import walkthrough', kind: 'Video', description: 'Short walkthrough of the import review steps.', tags: ['guide', 'onboarding'] },
  { id: 'media-3', title: 'Quality checklist scan', kind: 'Image', description: 'Supporting image attached to the quality review.', tags: ['quality', 'review'], width: 1200, height: 1600 },
];
const LOCATIONS: MapLocation[] = [
  { id: 'location-a', label: 'North workspace', latitude: 36.2, longitude: -101.4, group: 'Workspace' },
  { id: 'location-b', label: 'Central workspace', latitude: 9.8, longitude: 11.5, group: 'Workspace' },
  { id: 'location-c', label: 'South workspace', latitude: -32.4, longitude: 128.2, group: 'Workspace' },
];
const searchWorkspace: GlobalSearchAdapter = async (query, signal) => {
  const needle = query.toLocaleLowerCase();
  const results: GlobalSearchResult[] = [
    ...RECORDS.map((record) => ({ id: record.id, title: record.name, subtitle: `${record.category} · ${record.status}`, group: 'Records', payload: record })),
    ...INITIAL_QUEUE.map((item) => ({ id: item.id, title: item.title, subtitle: item.description, group: 'Work', payload: item })),
    { id: 'action-segments', title: 'Build a segment', subtitle: 'Create a reusable record group', group: 'Actions' },
    { id: 'action-report', title: 'Create a report', subtitle: 'Group and summarize records', group: 'Actions' },
  ];
  await Promise.resolve();
  if (signal.aborted) throw new DOMException('Search was cancelled', 'AbortError');
  return results.filter((result) => `${result.title} ${result.subtitle ?? ''} ${result.group}`.toLocaleLowerCase().includes(needle));
};
const audienceDescription = 'Combine contact attributes into a reusable audience. Preview membership, exclude individual records, and save a dynamic or snapshot audience.';

export const ShowcaseUniversalComponentsView = () => {
  const [queue, setQueue] = useState(INITIAL_QUEUE);
  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [dateRange, setDateRange] = useState<DateRangeValue>({ start: '2026-12-01', end: '2026-12-05' });
  const [decisions, setDecisions] = useState(INITIAL_DECISIONS);
  const [risks, setRisks] = useState(INITIAL_RISKS);
  const [evidence, setEvidence] = useState(INITIAL_EVIDENCE);
  const [comments, setComments] = useState(INITIAL_COMMENTS);
  const [offlineChanges, setOfflineChanges] = useState(INITIAL_OFFLINE_CHANGES);
  const [webhooks, setWebhooks] = useState(WEBHOOK_DELIVERIES);
  const [accessGrants, setAccessGrants] = useState(ACCESS_GRANTS);
  const [localizations, setLocalizations] = useState(LOCALIZATION_ENTRIES);
  const [audiences, setAudiences] = useState<SavedSegment[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearch<{ status: string }>[]>([
    { id: 'search-active', name: 'Active records', description: 'Currently active workspace items', scope: 'Workspace', filters: { status: 'Active' }, isDefault: true },
    { id: 'search-review', name: 'Needs review', description: 'Items waiting for a decision', scope: 'Workspace', filters: { status: 'Review' }, shared: true },
  ]);
  const [selectedRecordIds, setSelectedRecordIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState('');
  const [mergePreview, setMergePreview] = useState<Partial<WorkspaceRecord> | null>(null);
  const [savedReports, setSavedReports] = useState<string[]>([]);
  const [connections, setConnections] = useState<IntegrationRecord[]>(CONNECTIONS);
  const [selectedConnection, setSelectedConnection] = useState<string | null>(null);
  const [selectedSearchResult, setSelectedSearchResult] = useState<GlobalSearchResult | null>(null);
  const [activeSection, setActiveSection] = useState<'explore' | 'work' | 'insight' | 'catalog'>('explore');
  const completeItems = (items: WorkQueueItem[]) => setQueue((current) => current.map((item) => items.some((done) => done.id === item.id) ? { ...item, status: 'complete' } : item));

  return <div data-uie-universal-actions className="space-y-5 pb-8">
    <div className="flex flex-wrap items-end justify-between gap-4"><div className="max-w-3xl"><h2 className="text-lg font-semibold text-[var(--uie-text-primary)]">Reusable components</h2><p className="mt-1 text-sm leading-6 text-[var(--uie-text-secondary)]">Explore configurable building blocks using neutral records. Hosts supply their own fields, language, permissions, and data connections.</p></div><div className="flex flex-wrap gap-2 text-xs text-[var(--uie-text-secondary)]"><span className="inline-flex min-h-9 items-center gap-2 rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-3"><Filter className="h-4 w-4" />Rules and segments</span><span className="inline-flex min-h-9 items-center gap-2 rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-3"><ListChecks className="h-4 w-4" />Work queues</span><span className="inline-flex min-h-9 items-center gap-2 rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] px-3"><ScrollText className="h-4 w-4" />Event history</span></div></div>
    <div role="tablist" aria-label="Component areas" className="flex flex-wrap gap-1 border-b border-[var(--uie-border-subtle)]">
      {([{ id: 'explore', label: 'Find and organize', icon: <Filter className="h-4 w-4" /> }, { id: 'work', label: 'Coordinate work', icon: <ListChecks className="h-4 w-4" /> }, { id: 'insight', label: 'Review and analyze', icon: <ScrollText className="h-4 w-4" /> }, { id: 'catalog', label: 'More components', icon: <ScrollText className="h-4 w-4" /> }] as const).map((tab) => <EngineButton key={tab.id} id={`universal-tab-${tab.id}`} type="button" role="tab" aria-selected={activeSection === tab.id} aria-controls={`universal-panel-${tab.id}`} tabIndex={activeSection === tab.id ? 0 : -1} onClick={() => setActiveSection(tab.id)} className={`inline-flex min-h-11 items-center gap-2 border-b-2 px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--uie-accent-primary)] [&:active]:translate-y-px [&:disabled]:opacity-50 ${activeSection === tab.id ? 'border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)]' : 'border-transparent text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]'}`}>{tab.icon}{tab.label}</EngineButton>)}
    </div>
    <section id={`universal-panel-${activeSection}`} role="tabpanel" aria-labelledby={`universal-tab-${activeSection}`} className="space-y-5 focus-visible:outline-none">
      {activeSection === 'explore' && <>
        <Card className="p-4 sm:p-6"><h2 className="mb-3 text-sm font-medium text-[var(--uie-text-primary)]">Date range picker</h2><DateRangePicker value={dateRange} onChange={setDateRange} /><p className="mt-3 text-xs text-[var(--uie-text-secondary)]" role="status">Selected range: {dateRange.start || '—'} to {dateRange.end || '—'}</p></Card>
        <Card className="p-4 sm:p-6"><h2 className="mb-3 text-sm font-medium text-[var(--uie-text-primary)]">Search across this workspace</h2><GlobalSearch search={searchWorkspace} onSelect={setSelectedSearchResult} recent={selectedSearchResult ? [selectedSearchResult] : []} />{selectedSearchResult && <p role="status" className="mt-3 text-sm text-[var(--uie-text-secondary)]">Selected {selectedSearchResult.group.toLocaleLowerCase()}: {selectedSearchResult.title}</p>}</Card>
        <Card className="p-4 sm:p-6"><AudienceBuilder<AudienceRecord> fields={AUDIENCE_FIELDS} records={AUDIENCE_RECORDS} getRecordId={(record) => record.id} initialSegments={audiences} onSave={(audience) => setAudiences((current) => [audience, ...current])} description={audienceDescription} /></Card>
        <Card className="p-4 sm:p-6"><SavedSearchManager searches={savedSearches} onChange={setSavedSearches} onSelect={(search) => setSelectedSearchResult({ id: search.id, title: search.name, subtitle: `Applied ${search.scope ?? 'workspace'} search`, group: 'Saved searches', payload: search.filters })} /></Card>
        <Card className="p-4 sm:p-6"><DataDictionary entities={DICTIONARY} /></Card>
        <Card className="p-4 sm:p-6"><QueryBuilder<WorkspaceRecord> records={RECORDS} fields={FIELDS} /></Card>
        <Card className="p-4 sm:p-6"><DataLineage nodes={LINEAGE_NODES} edges={LINEAGE_EDGES} /></Card>
        <Card className="p-4 sm:p-6"><RelationshipExplorer nodes={RELATIONSHIP_NODES} links={RELATIONSHIPS} /></Card>
        <Card className="p-4 sm:p-6"><MapView locations={LOCATIONS} title="Location viewer" /></Card>
        <Card className="p-4 sm:p-6"><ResponsivePreview viewports={[{ id: 'mobile', label: 'Mobile · 390 px', width: 390, height: 844, icon: 'mobile' }, { id: 'tablet', label: 'Tablet · 820 px', width: 820, height: 1024, icon: 'tablet' }, { id: 'desktop', label: 'Desktop · 1440 px', width: 1440, height: 900, icon: 'desktop' }]}><div className="space-y-3 p-5"><div className="h-6 w-40 rounded bg-[var(--uie-accent-soft)]" /><p className="text-sm text-[var(--uie-text-secondary)]">This content frame adapts to each configured viewport width.</p><div className="grid gap-2 sm:grid-cols-2"><div className="h-24 rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-canvas)]" /><div className="h-24 rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-canvas)]" /></div></div></ResponsivePreview></Card>
        <Card className="p-4 sm:p-6"><MediaGallery assets={MEDIA_ASSETS} kindOptions={[{ value: 'Image', label: 'Images' }, { value: 'Video', label: 'Videos' }]} /></Card>
      </>}
      {activeSection === 'work' && <>
        <Card className="space-y-4 p-4 sm:p-6"><div><h2 className="text-lg font-semibold text-[var(--uie-text-primary)]">Select records for a bulk action</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Selection stays controlled by the host so each action can enforce its own permissions.</p></div><ul className="grid gap-2 sm:grid-cols-2">{RECORDS.map((record) => <li key={record.id}><label className="flex min-h-11 items-center gap-3 rounded border border-[var(--uie-border-subtle)] px-3 text-sm text-[var(--uie-text-primary)]"><EngineCheckboxControl type="checkbox" checked={selectedRecordIds.includes(record.id)} onChange={(event) => setSelectedRecordIds((current) => event.target.checked ? [...current, record.id] : current.filter((id) => id !== record.id))} className="h-4 w-4 accent-[var(--uie-accent-primary)]" /><span className="font-medium">{record.name}</span><span className="ml-auto text-xs text-[var(--uie-text-secondary)]">{record.status}</span></label></li>)}</ul><BulkActionBar selectedIds={selectedRecordIds} onClear={() => setSelectedRecordIds([])} actions={[{ id: 'review', label: 'Mark reviewed', intent: 'primary', run: (ids) => { setBulkStatus(`${ids.length} records marked as reviewed in this preview.`); return { succeeded: ids }; } }, { id: 'archive', label: 'Archive', intent: 'danger', run: (ids) => ({ succeeded: ids }) }]} />{bulkStatus && <p role="status" className="text-sm text-[var(--uie-text-secondary)]">{bulkStatus}</p>}</Card>
        <Card className="p-4 sm:p-6"><ApprovalQueue items={queue} onResolve={completeItems} onStatusChange={(item) => completeItems([item])} onAssign={(items, owner) => setQueue((current) => current.map((item) => items.some((target) => target.id === item.id) ? { ...item, owner } : item))} onItemOpen={() => undefined} /></Card>
        <Card className="p-4 sm:p-6"><AssignmentBoard items={queue} resources={ASSIGNEES} onAssign={(item, owner) => setQueue((current) => current.map((entry) => entry.id === item.id ? { ...entry, owner: owner ?? undefined } : entry))} /></Card>
        <Card className="p-4 sm:p-6"><QueueMonitor items={QUEUE_METRICS_ITEMS} targetWaitMinutes={240} /></Card>
        <Card className="p-4 sm:p-6"><TimelineView events={events.map((event) => ({ id: event.id, title: event.title, occurredAt: event.occurredAt, actor: event.actor, kind: event.kind, summary: event.summary, metadata: event.changes?.reduce<Record<string, string>>((result, change) => ({ ...result, [change.field]: `${change.before} → ${change.after}` }), {}) })) as TimelineEvent[]} /></Card>
        <Card className="p-4 sm:p-6"><DecisionLog decisions={decisions} outcomeOptions={[{ value: 'Approved', label: 'Approved' }, { value: 'Deferred', label: 'Deferred' }, { value: 'Rejected', label: 'Rejected' }, { value: 'Trial', label: 'Trial period' }]} ownerOptions={ASSIGNEES.map((person) => ({ value: person.id, label: person.label }))} onAdd={(decision) => setDecisions((current) => [decision, ...current])} onReview={(decision) => setDecisions((current) => current.map((item) => item.id === decision.id ? { ...item, reviewAt: undefined } : item))} /></Card>
        <Card className="p-4 sm:p-6"><RiskRegister risks={risks} statusOptions={[{ value: 'open', label: 'Open' }, { value: 'mitigating', label: 'Mitigation underway' }, { value: 'accepted', label: 'Accepted' }, { value: 'closed', label: 'Closed' }]} onChange={setRisks} /></Card>
        <Card className="p-4 sm:p-6"><Checklist items={CHECKLIST_ITEMS} title="Reusable checklist" description="Track repeatable steps with owners, due dates, and progress." /></Card>
        <Card className="p-4 sm:p-6"><DependencyGraph nodes={DEPENDENCY_NODES} edges={DEPENDENCY_EDGES} statusOptions={[{ value: 'blocked', label: 'Blocked' }, { value: 'ready', label: 'Ready' }, { value: 'in-progress', label: 'In progress' }, { value: 'complete', label: 'Complete' }]} onStatusChange={(node, status) => setBulkStatus(`${node.label} is now ${status}.`)} /></Card>
        <Card className="p-4 sm:p-6"><FormProgressTracker sections={FORM_PROGRESS_SECTIONS} onNavigate={(section, field) => setBulkStatus(`Open ${section.title}${field ? ` at ${field.label}` : ''}.`)} />{bulkStatus && <p role="status" className="mt-2 text-xs text-[var(--uie-text-secondary)]">{bulkStatus}</p>}</Card>
        <Card className="p-4 sm:p-6"><EvidenceCollection requirements={evidence} evidenceTypeOptions={[{ value: 'file', label: 'File attachment' }, { value: 'link', label: 'Reference link' }, { value: 'note', label: 'Review note' }]} accept=".pdf,.png,.jpg,.doc,.docx,.csv" onAdd={(requirement, item) => setEvidence((current) => current.map((entry) => entry.id === requirement.id ? { ...entry, evidence: [...entry.evidence, item] } : entry))} onRemove={(requirement, item) => setEvidence((current) => current.map((entry) => entry.id === requirement.id ? { ...entry, evidence: entry.evidence.filter((existing) => existing.id !== item.id) } : entry))} /></Card>
        <Card className="p-4 sm:p-6"><OfflineChangeQueue changes={offlineChanges} onResolve={(change, resolution, customValue) => setOfflineChanges((current) => current.map((entry) => entry.id === change.id ? { ...entry, localValue: resolution === 'remote' ? entry.remoteValue : resolution === 'custom' ? customValue : entry.localValue, status: 'synced' } : entry))} onRetry={(change) => setOfflineChanges((current) => current.map((entry) => entry.id === change.id ? { ...entry, status: 'synced', error: undefined } : entry))} /></Card>
        <Card className="p-4 sm:p-6"><CapacityPlanner resources={RESOURCE_CAPACITY} periodLabel="Weekly allocation" /></Card>
      </>}
      {activeSection === 'insight' && <>
        <Card className="p-4 sm:p-6"><EventFeed variant="audit" events={events} title="Audit history" description="Review recent changes, inspect field differences, and search event history." /></Card>
        <Card className="p-4 sm:p-6"><NotificationCenterPanel notifications={events.map((event): ProductNotification => ({ id: event.id, title: event.title, message: event.summary, category: event.kind ?? 'update', priority: event.read ? 'Normal' : 'Needs attention', createdAt: event.occurredAt, read: event.read }))} categories={[{ value: 'update', label: 'Changes' }, { value: 'created', label: 'New items' }, { value: 'approval', label: 'Decisions' }]} preferences={[{ id: 'work', label: 'Work updates', enabled: true }, { id: 'digest', label: 'Weekly summary', enabled: false }]} onMarkRead={(ids) => setEvents((current) => current.map((event) => ids.includes(event.id) ? { ...event, read: true } : event))} onOpen={(notification) => setSelectedSearchResult({ id: notification.id, title: notification.title, group: 'Notifications' })} /></Card>
        <Card className="p-4 sm:p-6"><CommentThread comments={comments} authors={[{ id: 'alex', label: 'Alex Morgan' }, { id: 'jordan', label: 'Jordan Lee' }, { id: 'sam', label: 'Sam Rivera' }]} mentionOptions={[{ id: 'alex', label: 'Alex Morgan' }, { id: 'jordan', label: 'Jordan Lee' }, { id: 'sam', label: 'Sam Rivera' }]} onAdd={(comment) => setComments((current) => [...current, comment])} onResolve={(comment) => setComments((current) => current.map((entry) => entry.id === comment.id || entry.parentId === comment.id ? { ...entry, resolved: true } : entry))} /></Card>
        <Card className="p-4 sm:p-6"><RecordComparison left={RECORDS[0]} right={RECORDS[4]} leftLabel="Workspace A" rightLabel="Workspace B" fields={FIELDS.map(({ id, label }) => ({ id, label }))} onMerge={(record) => setMergePreview(record)} />{mergePreview && <pre className="mt-4 overflow-x-auto rounded bg-[var(--uie-bg-canvas)] p-3 text-xs text-[var(--uie-text-primary)]">{JSON.stringify(mergePreview, null, 2)}</pre>}</Card>
        <Card className="p-4 sm:p-6"><RecordMergeReview candidates={[{ id: 'candidate-a', left: RECORDS[0], right: RECORDS[4], leftLabel: 'WRK-104', rightLabel: 'WRK-141', confidence: 0.87, reason: 'Similar names and shared category' }]} fields={FIELDS.map(({ id, label }) => ({ id, label }))} onConfirm={(_candidate, record) => setMergePreview(record)} /></Card>
        <Card className="p-4 sm:p-6"><ReportBuilder<WorkspaceRecord> records={RECORDS} fields={FIELDS} onSave={(report) => setSavedReports((current) => [report.name, ...current])} />{savedReports.length > 0 && <p role="status" className="mt-3 text-sm text-[var(--uie-text-secondary)]">Saved reports: {savedReports.join(', ')}</p>}</Card>
        <Card className="p-4 sm:p-6"><ExportCenter<WorkspaceRecord> records={RECORDS} fields={[{ id: 'name', label: 'Name' }, ...FIELDS]} getRecordId={(record) => record.id} selectedIds={selectedRecordIds} /></Card>
        <Card className="p-4 sm:p-6"><RuleTester cases={RULE_TEST_CASES} checks={[{ id: 'project-record', label: 'Category is a project', evaluate: (input) => input.category === 'Project', explanation: 'Only project records continue to this workflow.' }, { id: 'owner-required', label: 'An owner is assigned', evaluate: (input) => Boolean(input.owner), explanation: 'Records without an owner need triage before review.' }, { id: 'active-status', label: 'Status is active', evaluate: (input) => input.status === 'Active', explanation: 'This sample condition checks the current lifecycle state.' }]} /></Card>
        <Card className="p-4 sm:p-6"><SchemaChangePreview versions={SCHEMA_VERSIONS} /></Card>
        <Card className="p-4 sm:p-6"><EnvironmentComparison environments={ENVIRONMENTS} /></Card>
        <Card className="p-4 sm:p-6"><AccessReview grants={accessGrants} principalTypes={[{ value: 'person', label: 'Person' }, { value: 'group', label: 'Group' }]} roles={[{ value: 'editor', label: 'Editor' }, { value: 'reviewer', label: 'Reviewer' }, { value: 'administrator', label: 'Administrator' }]} onDecision={(grant, decision) => setAccessGrants((current) => current.map((item) => item.id === grant.id ? { ...item, status: decision } : item))} /></Card>
        <Card className="p-4 sm:p-6"><WebhookDeliveryLog deliveries={webhooks} statusOptions={[{ value: 'delivered', label: 'Delivered' }, { value: 'failed', label: 'Failed' }, { value: 'pending', label: 'Queued' }]} onReplay={(delivery) => setWebhooks((current) => current.map((item) => item.id === delivery.id ? { ...item, status: 'pending', attempts: item.attempts + 1, createdAt: new Date().toISOString() } : item))} /></Card>
        <Card className="p-4 sm:p-6"><UsageLimitsPanel limits={USAGE_LIMITS.map((limit) => ({ ...limit, onManage: () => setBulkStatus(`Manage ${limit.label} from the host plan settings.`) }))} />{bulkStatus && <p role="status" className="mt-2 text-xs text-[var(--uie-text-secondary)]">{bulkStatus}</p>}</Card>
        <Card className="p-4 sm:p-6"><HelpPanel context="Universal components" articles={[{ id: 'search', title: 'Build a reusable search', summary: 'Save field filters so a team can return to a consistent record view.', tags: ['filters', 'search'] }, { id: 'import', title: 'Prepare an import', summary: 'Map columns, review validation issues, and import only accepted rows.', tags: ['csv', 'data'] }, { id: 'access', title: 'Review workspace access', summary: 'Check each principal and resource grant, then record a keep or revoke decision.', tags: ['permissions', 'security'] }]} /></Card>
        <Card className="p-4 sm:p-6"><LocalizationReview entries={localizations} locales={[{ value: 'en', label: 'English' }, { value: 'es', label: 'Spanish' }, { value: 'fr', label: 'French' }]} sourceLocale="en" onChange={setLocalizations} /></Card>
        <Card className="p-4 sm:p-6"><AccessibilityReview findings={ACCESSIBILITY_FINDINGS} severityOptions={[{ value: 'error', label: 'Needs correction' }, { value: 'warning', label: 'Review' }, { value: 'info', label: 'Information' }]} /></Card>
        <Card className="p-4 sm:p-6"><DataQualityReview<WorkspaceRecord> records={RECORDS} fields={FIELDS} requiredFields={['name', 'owner']} uniqueBy={['name']} /></Card>
        <Card className="p-4 sm:p-6"><IntegrationMonitor integrations={connections} onRetry={(connection) => setConnections((current) => current.map((item) => item.id === connection.id ? { ...item, health: 'healthy', message: 'Connection restored in the local preview.', lastSyncAt: new Date().toISOString() } : item))} onOpen={(connection) => setSelectedConnection(connection.id)} />{selectedConnection && <p role="status" className="mt-3 text-sm text-[var(--uie-text-secondary)]">Showing details for {connections.find((item) => item.id === selectedConnection)?.name}.</p>}</Card>
      </>}
      {activeSection === 'catalog' && <Card className="p-4 sm:p-6"><UniversalWorkspacesCatalog items={([{
        id: 'work-01', title: 'Workspace refresh', status: 'In progress', owner: 'Alex Morgan', dueAt: '2026-12-12', summary: 'Review the current state and next planned action.', values: { Resource: 'Design team', 'Current use': '18 of 24', Category: 'Operations' },
      }, {
        id: 'work-02', title: 'Access review', status: 'Needs review', owner: 'Jordan Lee', dueAt: '2026-12-18', summary: 'Confirm the reviewer and check the linked evidence.', values: { Resource: 'Review team', 'Current use': '12 of 20', Category: 'Governance' },
      }] as UniversalWorkspaceItem[])} statusOptions={[{ value: 'In progress', label: 'In progress' }, { value: 'Needs review', label: 'Needs review' }]} onAction={(item, action) => setBulkStatus(`${action} selected for ${item.title}.`)} onCreate={() => setBulkStatus('Create action is ready for a host adapter.')}/>{bulkStatus && <p role="status" className="mt-3 text-sm text-[var(--uie-text-secondary)]">{bulkStatus}</p>}</Card>}
    </section>
  </div>;
};



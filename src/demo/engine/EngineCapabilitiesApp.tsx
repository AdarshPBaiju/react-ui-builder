import { EngineCheckboxControl } from '../../ui-engine/react/primitives/EngineInput';
import { EngineSelect } from '../../ui-engine/react/primitives/EngineSelect';
import React, { useMemo, useState } from 'react';
import { Activity, Blocks, FileStack, LayoutGrid, SlidersHorizontal, Table2 } from 'lucide-react';
import { AppShell, type NavItem } from '../../ui-engine/react/shell/AppShell';
import { DataTableBlock } from '../../ui-engine/react/table/DataTableBlock';
import { SegmentBuilder } from '../../ui-engine/react/segments/SegmentBuilder';
import { ApprovalQueue, type WorkQueueItem } from '../../ui-engine/react/work/WorkQueue';
import { SideDrawer, type DrawerSide } from '../../ui-engine/react/overlays/SideDrawer';
import { Button } from '../../ui-engine/react/primitives/Button';
import { Badge } from '../../ui-engine/react/primitives/BadgeAvatar';
import { Card } from '../../ui-engine/react/primitives/SurfacePrimitives';
import { UIControlProvider } from '../../ui-engine/react/providers/UIControlProvider';
import { EngineProvider } from '../../ui-engine/react/providers/EngineProvider';
import { KeymapProvider } from '../../ui-engine/react/keymap/KeymapProvider';
import { ToastProvider } from '../../ui-engine/react/overlays/ToastCenter';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import type { TableSchema } from '../../ui-engine/core/schemas/table.schema';

type Employee = { id: string; name: string; team: string; role: string; status: string; location: string };
type WorkRecord = { id: string; name: string; category: string; owner: string; status: string; value: number };
const WORK_RECORDS: WorkRecord[] = [
  { id: 'WK-104', name: 'Workspace refresh', category: 'Project', owner: 'Alex Morgan', status: 'Active', value: 84 },
  { id: 'WK-118', name: 'Access review', category: 'Review', owner: 'Jordan Lee', status: 'Waiting', value: 36 },
  { id: 'WK-125', name: 'Data import', category: 'Request', owner: 'Sam Rivera', status: 'Complete', value: 100 },
  { id: 'WK-132', name: 'Usage report', category: 'Report', owner: 'Taylor Kim', status: 'Active', value: 62 },
  { id: 'WK-141', name: 'Process update', category: 'Project', owner: 'Morgan Ellis', status: 'Review', value: 91 },
  { id: 'WK-153', name: 'Resource plan', category: 'Planning', owner: 'Alex Morgan', status: 'Waiting', value: 23 },
];
const WORK_FIELDS = [
  { id: 'category', label: 'Category', type: 'select' as const, options: [...new Set(WORK_RECORDS.map((record) => record.category))].map((value) => ({ label: value, value })) },
  { id: 'owner', label: 'Owner', type: 'text' as const },
  { id: 'status', label: 'Status', type: 'select' as const, options: [...new Set(WORK_RECORDS.map((record) => record.status))].map((value) => ({ label: value, value })) },
  { id: 'value', label: 'Progress', type: 'number' as const },
];
const INITIAL_WORK_ITEMS: WorkQueueItem[] = [
  { id: 'ITEM-104', title: 'Review workspace access', description: 'Confirm the requested access level and current owner.', category: 'Access', owner: 'Jordan Lee', status: 'open', priority: 'high', dueAt: '2026-12-08T10:00:00Z' },
  { id: 'ITEM-118', title: 'Approve data import', description: 'Inspect the mapped columns and validation summary.', category: 'Data', owner: 'Sam Rivera', status: 'in-progress', priority: 'normal' },
  { id: 'ITEM-125', title: 'Confirm resource plan', description: 'Check capacity across the selected date range.', category: 'Planning', owner: 'Alex Morgan', status: 'waiting', priority: 'low' },
];
const PEOPLE: Employee[] = [
  { id: 'EMP-1042', name: 'Elena Rostova', team: 'Cardiothoracic', role: 'Senior Surgeon', status: 'Active', location: 'Doha' },
  { id: 'EMP-1088', name: 'Marcus Vance', team: 'Ward 4B Nursing', role: 'Charge Nurse', status: 'Active', location: 'Doha' },
  { id: 'EMP-1104', name: 'J. Henderson', team: 'Critical Care', role: 'ICU Director', status: 'Review', location: 'Al Wakrah' },
  { id: 'EMP-1156', name: 'Priya Nair', team: 'Clinical Pharmacy', role: 'Pharmacist Lead', status: 'Active', location: 'Doha' },
  { id: 'EMP-1205', name: 'Clinian 5', team: 'Cardiothoracic', role: 'Attending Surgeon', status: 'On leave', location: 'Lusail' },
  { id: 'EMP-1206', name: 'Clinian 6', team: 'Ward 4B Nursing', role: 'Critical Care RN', status: 'Active', location: 'Doha' },
  { id: 'EMP-1207', name: 'Clinian 7', team: 'Critical Care', role: 'ICU Registrar', status: 'Active', location: 'Doha' },
  { id: 'EMP-1208', name: 'Clinian 8', team: 'Clinical Pharmacy', role: 'Dispensing Lead', status: 'Review', location: 'Al Rayyan' },
  { id: 'EMP-1209', name: 'Clinian 9', team: 'Gynecology OPD', role: 'OB/GYN Consultant', status: 'Active', location: 'Doha' },
  { id: 'EMP-1210', name: 'Clinian 10', team: 'Radiology', role: 'MRI Technologist', status: 'Active', location: 'Lusail' },
];

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutGrid className="h-4 w-4" /> },
  { id: 'tables', label: 'Data tables', icon: <Table2 className="h-4 w-4" />, badge: 'Live' },
  { id: 'forms', label: 'Forms & uploads', icon: <FileStack className="h-4 w-4" /> },
  { id: 'components', label: 'Components', icon: <Blocks className="h-4 w-4" /> },
];

function makeSchema(options: { stripes: boolean; borders: boolean; compact: boolean }): TableSchema<Employee> {
  return {
    id: 'engine-capabilities-employees', mode: 'fe', rowKey: 'id', title: 'Employee directory',
    subtitle: 'A schema driven list with responsive layout, saved preferences and configurable actions.',
    data: PEOPLE, pageSize: 10, paginationMode: 'numbered', stateSync: 'state',
    persistence: 'none', enableColumnChooser: true, enableColumnResize: true, enableColumnReorder: true,
    enableColumnPinning: true, enableColumnBorders: options.borders, enableStripedRows: options.stripes,
    defaultDensity: options.compact ? 'compact' : 'normal', enableDensityToggle: true,
    enableRowSelection: true, enableExport: true, filterMode: 'both', enableFilterBuilder: true,
    responsiveLayout: 'cards', enableSelectAllFiltered: true, itemNoun: 'employees',
    toolbarActions: [{ id: 'add', label: 'Add employee', icon: 'add', intent: 'primary' }, { id: 'refresh', label: 'Refresh', icon: 'refresh' }],
    columns: [
      { id: 'id', header: 'Staff ID', accessorKey: 'id', width: 135, minWidth: 110, format: 'copyable-code', sortable: true, filterable: true },
      { id: 'name', header: 'Full name', accessorKey: 'name', width: 185, minWidth: 150, sortable: true, filterable: true },
      { id: 'team', header: 'Department', accessorKey: 'team', width: 180, sortable: true, filterable: true },
      { id: 'role', header: 'Role', accessorKey: 'role', width: 190, sortable: true, filterable: true },
      { id: 'status', header: 'Status', accessorKey: 'status', width: 115, format: 'badge', sortable: true, filterable: true },
      { id: 'location', header: 'Location', accessorKey: 'location', width: 120, sortable: true, filterable: true },
    ],
    rowActions: [
      { id: 'view', label: 'View', icon: 'view', actionType: 'custom' },
      { id: 'edit', label: 'Edit', icon: 'edit', actionType: 'custom' },
    ],
    rowActionsLayout: 'icons', bulkActions: [{ id: 'archive', label: 'Archive' }, { id: 'export', label: 'Export selected' }],
  };
}

const Toggle: React.FC<{ label: string; checked: boolean; onChange: (value: boolean) => void }> = ({ label, checked, onChange }) => (
  <label className="flex min-h-10 items-center justify-between gap-4 text-sm">
    <span>{label}</span><EngineCheckboxControl aria-label={label} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 accent-[var(--uie-accent-primary)]" />
  </label>
);

const EngineCapabilitiesWorkspace: React.FC<{ onBackToMain?: () => void }> = ({ onBackToMain }) => {
  const [activeNav, setActiveNav] = useState('tables');
  const [panelOpen, setPanelOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerResizable, setDrawerResizable] = useState(true);
  const [stripes, setStripes] = useState(true);
  const [borders, setBorders] = useState(true);
  const [compact, setCompact] = useState(false);
  const [loading, setLoading] = useState(false);
  const [side, setSide] = useState<DrawerSide>('right');
  const [workItems, setWorkItems] = useState(INITIAL_WORK_ITEMS);
  const resolveWork = (items: WorkQueueItem[]) => setWorkItems((current) => current.map((item) => items.some((resolved) => resolved.id === item.id) ? { ...item, status: 'complete' } : item));
  const schema = useMemo(() => makeSchema({ stripes, borders, compact }), [stripes, borders, compact]);

  return <AppShell brandTitle="UI Engine" brandSubtitle="Component playground" navItems={NAV_ITEMS} activeNavId={activeNav}
    onSelectNav={setActiveNav} onOpenControlDrawer={() => setPanelOpen(true)} onOpenSearch={() => setActiveNav('tables')}
    searchPlaceholder="Search components..." statusPill={{ label: 'All systems ready', tone: 'success' }} notificationCount={3}
    userProfile={{ name: 'Developer', role: 'Design system admin' }} workspaceSwitcher={{ label: 'Engine Lab', sublabel: 'Local preview' }}
    sidebarSearchable resizableSidebar hierarchicalTopNav maxWidthOverride="full" telemetryStatus={{ label: 'Live preview', version: '2.4', active: true }}>
    <div className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl space-y-2">
          <div className="flex items-center gap-2"><Badge tone="primary">UI engine playground</Badge><Badge tone="success">Live configuration</Badge></div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Build the interface from capabilities</h1>
          <p className="text-sm leading-relaxed text-[var(--uie-text-secondary)]">A separate app for exploring the default table, navigation shell, responsive behavior and shared drawer. Use the controls to change the component configuration in place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {onBackToMain && <Button variant="outline" onClick={onBackToMain}>Apps hub</Button>}
          <Button variant="outline" leftIcon={<SlidersHorizontal className="h-4 w-4" />} onClick={() => setPanelOpen(true)}>Control panel</Button>
          <Button onClick={() => setDrawerOpen(true)}>Open resizable drawer</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { icon: <Table2 />, label: 'Table engine', value: 'Schema driven', detail: 'Sort · filter · export · selection' },
          { icon: <Blocks />, label: 'Component shell', value: 'Responsive', detail: 'Reusable navbar and navigation tree' },
          { icon: <SlidersHorizontal />, label: 'Developer controls', value: 'Runtime tunable', detail: 'Change settings without rebuilding' },
          { icon: <Activity />, label: 'Loading state', value: loading ? 'Loading preview' : 'Ready', detail: 'Semantic skeleton rows and live status' },
        ].map((item) => <Card key={item.label} className="p-4"><div className="flex items-start justify-between"><span className="text-[var(--uie-accent-primary)]">{item.icon}</span><span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--uie-text-muted)]">Engine</span></div><div className="mt-4 text-xs text-[var(--uie-text-secondary)]">{item.label}</div><div className="mt-1 font-semibold">{item.value}</div><div className="mt-1 text-xs text-[var(--uie-text-muted)]">{item.detail}</div></Card>)}
      </div>

      {activeNav === 'components' ? <div className="space-y-6"><Card className="p-4 sm:p-6"><SegmentBuilder<WorkRecord> fields={WORK_FIELDS} records={WORK_RECORDS} getRecordId={(record) => record.id} /></Card><Card className="p-4 sm:p-6"><ApprovalQueue items={workItems} onResolve={resolveWork} onStatusChange={(item) => resolveWork([item])} onItemOpen={() => setDrawerOpen(true)} /></Card></div> : <Card className="overflow-hidden p-3 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-semibold">Employee directory</h2><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">Interactive data table preview · {PEOPLE.length} sample records</p></div>
          <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" onClick={() => setLoading((value) => !value)}>{loading ? 'Show data' : 'Preview skeleton'}</Button><Button size="sm" variant="outline" onClick={() => setPanelOpen(true)}>Configure table</Button></div>
        </div>
        <DataTableBlock schema={schema} isLoading={loading} stateSync="state" onToolbarAction={(id) => { if (id === 'refresh') setLoading(true); }} onRowAction={() => setDrawerOpen(true)} />
      </Card>}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">Shared drawer behavior</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">Resizable with pointer and keyboard; placement is developer controlled or user adjustable.</p></div><Badge tone="success">Reusable</Badge></div><div className="mt-4 flex flex-wrap gap-2"><Button size="sm" onClick={() => setDrawerOpen(true)}>Try drawer</Button><Button size="sm" variant="outline" onClick={() => setDrawerResizable((value) => !value)}>{drawerResizable ? 'Disable resizing' : 'Enable resizing'}</Button></div></Card>
        <Card className="p-5"><h2 className="font-semibold">Implementation path</h2><p className="mt-1 text-sm text-[var(--uie-text-secondary)]">The controls map to schema and shell props. Copy the configuration into a host page, then override only the features that page needs.</p><code className="mt-4 block overflow-x-auto rounded-lg bg-[var(--uie-bg-subtle)] p-3 text-xs">{'<DataTableBlock schema={tableSchema} isLoading={loading} />'}</code></Card>
      </div>
    </div>

    <SideDrawer open={panelOpen} onClose={() => setPanelOpen(false)} title="Advanced control panel" subtitle="Live developer configuration" side="right" size="md" widthPx={420} resizable>
      <div className="space-y-6">
        <section><h3 className="text-sm font-semibold">Table presentation</h3><div className="mt-2 divide-y divide-[var(--uie-border-subtle)]"><Toggle label="Striped rows" checked={stripes} onChange={setStripes} /><Toggle label="Column borders" checked={borders} onChange={setBorders} /><Toggle label="Compact default density" checked={compact} onChange={setCompact} /><Toggle label="Show skeleton loading" checked={loading} onChange={setLoading} /></div></section>
        <section><h3 className="text-sm font-semibold">Shared drawer</h3><div className="mt-2 divide-y divide-[var(--uie-border-subtle)]"><Toggle label="Allow resizing" checked={drawerResizable} onChange={setDrawerResizable} /><label className="flex min-h-12 items-center justify-between gap-3 text-sm">Default placement<EngineSelect aria-label="Default drawer placement" value={side} onChange={(event) => setSide(event.target.value as DrawerSide)} className="rounded-md border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-2 py-1.5"><option value="right">Right</option><option value="left">Left</option><option value="bottom">Bottom</option></EngineSelect></label></div></section>
        <div className="rounded-lg border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] p-3 text-xs leading-relaxed text-[var(--uie-text-secondary)]">Each setting is passed as a normal component or schema option. Hosts can set defaults, restrict available drawer placements, or disable user resizing per instance.</div>
      </div>
    </SideDrawer>
    <SideDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} title="Employee record" subtitle="Shared configurable drawer" side={side} allowPlacementChange availableSides={['left', 'right', 'bottom']} onSideChange={setSide} size="md" widthPx={520} heightPx={460} resizable={drawerResizable}>
      <div className="space-y-4"><div className="rounded-lg border border-[var(--uie-border-subtle)] p-4"><div className="text-xs text-[var(--uie-text-muted)]">EMPLOYEE</div><div className="mt-1 text-lg font-semibold">Elena Rostova</div><div className="text-sm text-[var(--uie-text-secondary)]">Senior Surgeon · Cardiothoracic</div></div><div className="grid gap-3 sm:grid-cols-2">{[['Status', 'Active'], ['Location', 'Doha'], ['Staff ID', 'EMP-1042'], ['Department', 'Cardiothoracic']].map(([label, value]) => <div key={label} className="rounded-lg border border-[var(--uie-border-subtle)] p-3"><div className="text-xs text-[var(--uie-text-muted)]">{label}</div><div className="mt-1 text-sm font-medium">{value}</div></div>)}</div><p className="text-sm text-[var(--uie-text-secondary)]">Drag the edge handle to resize. Use arrow keys when the resize handle is focused. Placement can be changed from the drawer header.</p></div>
    </SideDrawer>
  </AppShell>;
};

export const EngineCapabilitiesApp: React.FC<{ onBackToMain?: () => void }> = ({ onBackToMain }) => (
  <UIControlProvider config={uiControlConfig} scope="root"><EngineProvider><KeymapProvider scope="window"><ToastProvider><EngineCapabilitiesWorkspace onBackToMain={onBackToMain} /></ToastProvider></KeymapProvider></EngineProvider></UIControlProvider>
);

export default EngineCapabilitiesApp;

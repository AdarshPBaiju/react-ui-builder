import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import type { CanvasSchema } from '../core/schemas/canvas.schema';
import {
  CanvasStore,
  computeCanvasLodTier,
} from '../core/engines/canvas-engine/canvas-store';
import { computeTidyTreeLayout } from '../core/engines/canvas-engine/layouts/tidy-tree-layout';
import {
  validateCanvasConnection,
  validateTreeReparent,
} from '../core/engines/canvas-engine/connection-validator';
import { normalizeCanvasSource } from '../core/engines/canvas-engine/tree-normalizer';
import { CanvasViewport } from '../plugins/canvas';
import type { TreeListSchema, TreeNodeItem } from '../core/schemas/tree-list.schema';
import {
  evaluateTreeNodeActions,
  resolveTreeNodeIcon,
} from '../core/engines/tree-list-engine/icon-action-resolver';
import { TreeListStore } from '../core/engines/tree-list-engine/tree-list-store';
import { TreeListBlock } from '../react/tree-list/TreeListBlock';
import type { FormSchema } from '../core/schemas/form.schema';
import { FormStore } from '../core/engines/form-engine/form-store';
import { FieldRenderer } from '../react/fields/FieldRenderer';
import { ConflictMergeModal } from '../react/form/ConflictMergeModal';
import type { DetailSchema } from '../core/schemas/detail.schema';
import type { EntitySchema } from '../core/schemas/entity.schema';
import { DetailPageRenderer } from '../react/detail/DetailPageRenderer';
import { EntityViewRenderer } from '../react/detail/EntityViewRenderer';

describe('Canvas Engine, Drive TreeList & FK Selection Bindings, and 3-Mode Record Architecture', () => {
  afterEach(() => {
    cleanup();
  });

  // ---------------------------------------------------------------------------
  // 1. UNIFIED CANVAS ENGINE (WORKFLOW + TREE)
  // ---------------------------------------------------------------------------
  it('computes tidy-tree compact leaf-grid packing, cycle/reparent guards, LOD, search jump, splice & outliner flip', () => {
    expect(computeCanvasLodTier(1.0)).toBe('detail');
    expect(computeCanvasLodTier(0.45)).toBe('compact');
    expect(computeCanvasLodTier(0.2)).toBe('overview');

    const treeSchema: CanvasSchema<{ headcount: number }> = {
      id: 'org-chart',
      mode: 'tree',
      source: {
        kind: 'tree-nested',
        roots: [
          {
            id: 'ceo',
            label: 'CEO Office',
            subtitle: 'Executive',
            data: { headcount: 1 },
            children: [
              { id: 'r1', label: 'Report 1', data: { headcount: 2 } },
              { id: 'r2', label: 'Report 2', data: { headcount: 3 } },
              { id: 'r3', label: 'Report 3', data: { headcount: 4 } },
              { id: 'r4', label: 'Report 4', data: { headcount: 5 } },
            ],
          },
        ],
      },
      layout: {
        algorithm: 'tidy-tree',
        orientation: 'top-down',
        compactLeafGridColumns: 2,
        rollupFieldKey: 'headcount',
        rollupLabelPrefix: 'HC ',
      },
      interaction: {
        allowReparent: true,
        allowSubtreeCollapse: true,
        enableLineageHighlight: true,
        enableSearchJump: true,
      },
      chrome: {
        allowOutlinerFlip: true,
      },
    };

    const norm = normalizeCanvasSource(treeSchema);
    expect(norm.nodes.find((n) => n.id === 'ceo')?.rollupBadge).toBe('HC 15');

    const layoutPos = computeTidyTreeLayout(norm.nodes, norm.rootIds, norm.childrenByParent, {
      compactLeafGridColumns: 2,
    });
    // Compact leaf grid packs 4 leaf children into 2 rows x 2 cols -> r1.x === r3.x and r3.y > r1.y
    expect(layoutPos.r1.x).toBe(layoutPos.r3.x);
    expect(layoutPos.r3.y).toBeGreaterThan(layoutPos.r1.y);

    // Cycle & Reparent guards
    expect(
      validateTreeReparent({
        nodeId: 'ceo',
        newParentId: 'r2',
        parentById: norm.parentById,
      }).valid
    ).toBe(false);

    expect(
      validateCanvasConnection({
        sourceId: 'r1',
        targetId: 'ceo',
        nodes: norm.nodes,
        edges: norm.edges,
        allowCycles: false,
      }).valid
    ).toBe(false);

    // Store: collapse ceo, search r4 -> auto-expands ceo & centers
    const store = new CanvasStore(treeSchema);
    store.toggleCollapse('ceo');
    expect(store.getSnapshot().hiddenNodeIds.has('r4')).toBe(true);
    store.searchAndFocus('Report 4');
    expect(store.getSnapshot().hiddenNodeIds.has('r4')).toBe(false);
    expect(store.getSnapshot().lineageTrail.map((t) => t.id)).toEqual(['ceo', 'r4']);

    // React CanvasViewport tree mode: search, breadcrumbs, Outliner flip
    render(
      <UIControlProvider config={uiControlConfig}>
        <CanvasViewport schema={treeSchema} />
      </UIControlProvider>
    );
    expect(screen.getByText('HC 15')).toBeInTheDocument();
    const searchBox = screen.getByLabelText('Search canvas nodes');
    fireEvent.change(searchBox, { target: { value: 'Report 3' } });
    fireEvent.keyDown(searchBox, { key: 'Enter' });
    expect(screen.getByLabelText('Canvas lineage breadcrumbs')).toHaveTextContent('CEO Office');

    fireEvent.click(screen.getByRole('button', { name: /Outliner/i }));
    expect(screen.getByRole('grid')).toBeInTheDocument();

    cleanup();

    // Workflow mode: Edge Quick-Insert (+) & Execution Replay
    const wfSchema: CanvasSchema = {
      id: 'po-approval',
      mode: 'workflow',
      source: {
        kind: 'graph',
        nodes: [
          { id: 'start', label: 'PO Created', x: 40, y: 80, status: 'approved' },
          { id: 'fin', label: 'Finance Review', x: 320, y: 80, status: 'pending' },
        ],
        edges: [{ id: 'e1', source: 'start', target: 'fin', active: true }],
      },
      layout: { algorithm: 'manual' },
      interaction: { allowEdgeSpliceInsert: true },
      executionSteps: [
        { stepIndex: 0, timestamp: '10:00', activeNodeIds: ['fin'], activeEdgeIds: ['e1'], nodeStatuses: { start: 'approved', fin: 'running' } },
      ],
    };

    render(
      <UIControlProvider config={uiControlConfig}>
        <CanvasViewport schema={wfSchema} />
      </UIControlProvider>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Step 1' }));
    expect(screen.getByText('running')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Insert step on edge e1' }));
    expect(screen.getByText('Approval Step')).toBeInTheDocument();
  });

  // ---------------------------------------------------------------------------
  // 2. DRIVE TREELIST & FORM FK SELECTION BINDINGS
  // ---------------------------------------------------------------------------
  it('resolves 4-level icons, node-aware actions, lazy loading, inline rename & FK auto-fill locks', async () => {
    const onDelete = vi.fn();
    const treeSchema: TreeListSchema<{ size?: string }> = {
      id: 'drive-repo',
      viewMode: 'drive-table',
      allowMultiSelect: true,
      allowDragDrop: true,
      nodeTypes: {
        folder: {
          expandable: true,
          icons: { default: 'folder', expanded: 'folder-open', locked: 'lock' },
          allowDropInto: true,
        },
        pdf: {
          expandable: false,
          icons: { default: 'pdf' },
        },
      },
      columns: [{ id: 'size', label: 'Size', width: 90, align: 'right', accessor: (n) => n.data?.size ?? '—' }],
      actions: [
        { id: 'rename', label: 'Rename', placement: 'menu', effect: 'rename', appliesTo: ['expandable'], onAction: vi.fn() },
        { id: 'delete', label: 'Delete', placement: 'menu', tone: 'danger', appliesTo: ['leaf'], onAction: onDelete },
      ],
      loadChildren: async () => [{ id: 'lazy-doc', label: 'Discharge Summary.pdf', nodeType: 'pdf', data: { size: '420 KB' } }],
    };

    const nodes: TreeNodeItem<{ size?: string }>[] = [
      { id: 'f1', label: 'Clinical Docs', nodeType: 'folder', hasChildren: true },
      { id: 'doc1', label: 'Policy Handbook.pdf', nodeType: 'pdf', data: { size: '1.2 MB' } },
    ];

    expect(
      resolveTreeNodeIcon(nodes[0], treeSchema, { expanded: true, loading: false, selected: false }).iconKey
    ).toBe('folder-open');
    expect(evaluateTreeNodeActions(nodes[0], treeSchema).map((a) => a.action.id)).toEqual(['rename']);
    expect(evaluateTreeNodeActions(nodes[1], treeSchema).map((a) => a.action.id)).toEqual(['delete']);

    const tStore = new TreeListStore(treeSchema, nodes);
    await tStore.toggleExpand('f1', true);
    expect(tStore.getSnapshot().visibleRows.map((r) => r.id)).toEqual(['f1', 'lazy-doc', 'doc1']);

    render(
      <UIControlProvider config={uiControlConfig}>
        <TreeListBlock schema={treeSchema} data={nodes} />
      </UIControlProvider>
    );

    expect(screen.getByText('1.2 MB')).toBeInTheDocument();
    // Filter search matches doc1 cleanly
    fireEvent.change(screen.getByLabelText('Filter tree items'), { target: { value: 'Policy' } });
    expect(screen.getByText('Policy Handbook.pdf')).toBeInTheDocument();

    cleanup();

    // FK Selection Bindings + Conditional Read-Only + Historical Edit Snapshot Safety
    const invoiceSchema: FormSchema = {
      id: 'inv-fk',
      initialValues: { customerId: 'c1', gstin: 'HISTORIC-GSTIN', taxRate: 18 },
      layout: [
        {
          kind: 'field',
          name: 'customerId',
          type: 'select',
          label: 'Customer',
          options: [
            { label: 'Acme Corp', value: 'c1', meta: { gstin: '27AAAC1111A1Z5', defaultTax: 12 } },
            { label: 'Unregistered Cash', value: 'c2', meta: { gstin: '', defaultTax: 5 } },
          ],
          selectionBindings: [
            {
              hydrateOnInitialLoad: 'lock-only',
              mappings: [
                { targetField: 'gstin', sourcePath: 'gstin', lockPolicy: 'when-populated', lockReason: 'Synced' },
                { targetField: 'taxRate', sourcePath: 'defaultTax', lockPolicy: 'unlockable-by-role', lockReason: 'Master rate' },
              ],
            },
          ],
        },
        { kind: 'field', name: 'gstin', type: 'text', label: 'GSTIN' },
        { kind: 'field', name: 'taxRate', type: 'number', label: 'Tax Rate' },
      ],
    };

    const formStore = new FormStore(invoiceSchema);
    render(
      <UIControlProvider config={uiControlConfig}>
        <div className="space-y-2">
          {(invoiceSchema.layout as any[]).map((f) => (
            <FieldRenderer key={f.name} field={f} path={f.name} store={formStore} />
          ))}
        </div>
      </UIControlProvider>
    );

    // Initial load preserved HISTORIC-GSTIN while applying 'lock-only' readOnly
    const gstinInput = screen.getByLabelText('GSTIN') as HTMLInputElement;
    expect(gstinInput.value).toBe('HISTORIC-GSTIN');
    expect(gstinInput).toHaveAttribute('readonly');

    // Unlockable taxRate has inline Unlock button
    const taxInput = screen.getByLabelText('Tax Rate') as HTMLInputElement;
    expect(taxInput).toHaveAttribute('readonly');
    fireEvent.click(screen.getByRole('button', { name: 'Unlock Tax Rate' }));
    expect(taxInput).not.toHaveAttribute('readonly');

    // Selecting c2 with blank gstin auto-clears & unlocks gstin because lockPolicy is 'when-populated'
    formStore.applySelectionBindings(
      'customerId',
      'c2',
      (invoiceSchema.layout[0] as any).selectionBindings,
      { gstin: '', defaultTax: 5 },
      false
    );
    expect(formStore.getFieldValue('gstin')).toBe('');
    expect(formStore.getFieldValue('taxRate')).toBe(5);
  });

  // ---------------------------------------------------------------------------
  // 3. 3-MODE RECORD ARCHITECTURE (CONFLICT MERGE, DETAILSCHEMA & ENTITYSCHEMA)
  // ---------------------------------------------------------------------------
  it('supports 409 ConflictMergeModal, DetailPageRenderer inline edit + PHI reveal, and EntityViewRenderer dual projection', () => {
    const onResolve = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <ConflictMergeModal
          open={true}
          localDraft={{ status: 'Approved', amount: 500 }}
          serverRecord={{ status: 'Pending', amount: 450 }}
          onClose={vi.fn()}
          onResolve={onResolve}
        />
      </UIControlProvider>
    );

    // Switch amount choice to Server
    const serverBtns = screen.getAllByRole('button', { name: /Server/i });
    fireEvent.click(serverBtns[1]);
    fireEvent.click(screen.getByRole('button', { name: /Apply Merged Record/i }));
    expect(onResolve).toHaveBeenCalledWith({ status: 'Approved', amount: 450 });

    cleanup();

    const onPatch = vi.fn();
    const onReveal = vi.fn();
    const onComment = vi.fn();
    const detailSchema: DetailSchema = {
      id: 'patient-360',
      layout: 'main-plus-right-rail',
      enableInlineFieldEdit: true,
      enableRecordStepping: true,
      hero: {
        titleField: 'name',
        codeField: 'mrn',
        statusField: 'status',
      },
      workflowRibbon: {
        stageField: 'stage',
        stages: [
          { id: 'triage', label: 'Triage' },
          { id: 'consult', label: 'Consultation' },
          { id: 'discharge', label: 'Discharged' },
        ],
      },
      mainBlocks: [
        {
          id: 'demographics',
          kind: 'key-value-grid',
          title: 'Identity & Billing',
          items: [
            { key: 'department', label: 'Department', inlineEditable: true },
            { key: 'ssn', label: 'National ID', format: 'masked', auditReveal: true },
          ],
        },
        {
          id: 'diff',
          kind: 'version-diff',
          title: 'Revision Diff',
          leftRecordKey: 'prevRev',
          rightRecordKey: 'curRev',
        },
      ],
      railBlocks: [
        {
          id: 'timeline',
          kind: 'activity-timeline',
          eventsKey: 'events',
          allowComments: true,
        },
      ],
    };

    const record = {
      name: 'Riya Sharma',
      mrn: 'MRN-9041',
      status: 'Active',
      stage: 'consult',
      department: 'Cardiology',
      ssn: '123-45-6789',
      prevRev: { ward: '3A', bed: '12' },
      curRev: { ward: 'ICU', bed: '12' },
      events: [
        {
          id: 'ev1',
          category: 'change',
          actor: 'Dr. Nair',
          timestamp: '09:15',
          message: 'Transferred ward',
          diffs: [{ field: 'ward', before: '3A', after: 'ICU' }],
        },
      ],
    };

    render(
      <UIControlProvider config={uiControlConfig}>
        <DetailPageRenderer
          schema={detailSchema}
          record={record}
          onInlinePatch={onPatch}
          onAuditReveal={onReveal}
          onAddComment={onComment}
        />
      </UIControlProvider>
    );

    // Masked PHI reveals cleanly with audit hook
    expect(screen.getByText(/•••••••6789|••••6789/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reveal National ID' }));
    expect(screen.getByText('123-45-6789')).toBeInTheDocument();
    expect(onReveal).toHaveBeenCalledWith('ssn');

    // Inline edit Department
    fireEvent.click(screen.getByRole('button', { name: 'Edit Department' }));
    const inlineInput = screen.getByLabelText('Edit Department');
    fireEvent.change(inlineInput, { target: { value: 'Neurology' } });
    fireEvent.keyDown(inlineInput, { key: 'Enter' });
    expect(onPatch).toHaveBeenCalledWith('department', 'Neurology');

    // Timeline comment post
    const commentBox = screen.getByLabelText('Add activity comment');
    fireEvent.change(commentBox, { target: { value: 'Cleared for discharge' } });
    fireEvent.click(screen.getByRole('button', { name: 'Post' }));
    expect(onComment).toHaveBeenCalledWith('Cleared for discharge');

    cleanup();

    // Unified EntitySchema dual projection (Edit vs Detail)
    const invoiceEntity: EntitySchema = {
      entityId: 'invoice',
      title: 'Sales Invoice',
      fields: {
        invNo: { kind: 'field', name: 'invNo', type: 'text', label: 'Invoice #' },
        amount: { kind: 'field', name: 'amount', type: 'currency', label: 'Amount' },
      },
      views: {
        edit: {
          layout: [
            { kind: 'field-ref', fieldKey: 'invNo', colSpan: 6 },
            { kind: 'field-ref', fieldKey: 'amount', colSpan: 6 },
          ],
        },
        detail: {
          id: 'inv-detail',
          layout: 'single-column',
          hero: { titleField: 'invNo' },
          mainBlocks: [
            { id: 'kv', kind: 'key-value-grid', items: [{ key: 'invNo' }, { key: 'amount' }] },
          ],
        },
      },
    };

    render(
      <UIControlProvider config={uiControlConfig}>
        <EntityViewRenderer
          entity={invoiceEntity}
          mode="edit"
          record={{ invNo: 'INV-101', amount: 2500 }}
        />
      </UIControlProvider>
    );
    expect((screen.getByLabelText(/Invoice #/i) as HTMLInputElement).value).toBe('INV-101');

    cleanup();
    render(
      <UIControlProvider config={uiControlConfig}>
        <EntityViewRenderer
          entity={invoiceEntity}
          mode="detail"
          record={{ invNo: 'INV-101', amount: 2500 }}
        />
      </UIControlProvider>
    );
    expect(screen.getByText('2,500.00')).toBeInTheDocument();
  });
});

import type {
  CanvasEdge,
  CanvasExecutionStep,
  CanvasLodTier,
  CanvasNode,
  CanvasSchema,
  TreeOrientation,
} from '../../schemas/canvas.schema';
import { computeDagLayout } from './layouts/dag-layout';
import { computeTidyTreeLayout } from './layouts/tidy-tree-layout';
import {
  countDescendants,
  normalizeCanvasSource,
  resolveAncestorsLineage,
  type NormalizedCanvasGraph,
} from './tree-normalizer';
import { SpatialQuadIndex } from './spatial-index';
import { validateCanvasConnection, validateTreeReparent } from './connection-validator';

export interface CanvasViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface CanvasStoreSnapshot<TData = Record<string, unknown>> {
  schemaId: string;
  mode: CanvasSchema['mode'];
  orientation: TreeOrientation;
  nodes: Array<CanvasNode<TData>>;
  edges: CanvasEdge[];
  rootIds: string[];
  childrenByParent: Record<string, string[]>;
  parentById: Record<string, string | null>;
  hiddenNodeIds: Set<string>;
  collapsedIds: Set<string>;
  descendantCountById: Record<string, number>;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  lineageIds: Set<string>;
  lineageTrail: Array<{ id: string; label: string }>;
  viewport: CanvasViewportState;
  lodTier: CanvasLodTier;
  executionStepIndex: number;
  canUndo: boolean;
  canRedo: boolean;
  lastError: string | null;
}

export function computeCanvasLodTier(zoom: number): CanvasLodTier {
  if (zoom >= 0.65) return 'detail';
  if (zoom >= 0.3) return 'compact';
  return 'overview';
}

interface CanvasHistoryFrame<TData> {
  nodes: Array<CanvasNode<TData>>;
  edges: CanvasEdge[];
  parentById: Record<string, string | null>;
  childrenByParent: Record<string, string[]>;
}

/**
 * Unified Zero-React Canvas Store supporting Workflows, Trees, GPU Pan/Zoom,
 * LOD scaling, Spatial Quad Index culling, Reparent, Splice-Insert, Replay & Undo/Redo.
 */
export class CanvasStore<TData = Record<string, unknown>> {
  readonly schema: CanvasSchema<TData>;
  readonly spatialIndex = new SpatialQuadIndex();
  private snapshot: CanvasStoreSnapshot<TData>;
  private listeners = new Set<() => void>();
  private undoStack: Array<CanvasHistoryFrame<TData>> = [];
  private redoStack: Array<CanvasHistoryFrame<TData>> = [];

  constructor(schema: CanvasSchema<TData>) {
    this.schema = schema;
    const norm = normalizeCanvasSource(schema);
    const orientation = schema.layout?.orientation ?? 'top-down';
    const initialHidden = new Set<string>();
    const initialCollapsed = new Set<string>();

    const laidOutNodes = this.computeLayoutNodes(norm, orientation, initialCollapsed, initialHidden);
    const descCounts = this.computeDescendantCounts(laidOutNodes, norm.childrenByParent);
    this.spatialIndex.rebuild(laidOutNodes);

    this.snapshot = {
      schemaId: schema.id,
      mode: schema.mode,
      orientation,
      nodes: laidOutNodes,
      edges: norm.edges,
      rootIds: norm.rootIds,
      childrenByParent: norm.childrenByParent,
      parentById: norm.parentById,
      hiddenNodeIds: initialHidden,
      collapsedIds: initialCollapsed,
      descendantCountById: descCounts,
      selectedNodeId: null,
      selectedEdgeId: null,
      lineageIds: new Set(),
      lineageTrail: [],
      viewport: { x: 0, y: 0, zoom: 1 },
      lodTier: 'detail',
      executionStepIndex: -1,
      canUndo: false,
      canRedo: false,
      lastError: null,
    };
  }

  getSnapshot = (): CanvasStoreSnapshot<TData> => this.snapshot;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private emit(next: CanvasStoreSnapshot<TData>): void {
    this.snapshot = next;
    this.listeners.forEach((fn) => fn());
  }

  private pushUndo(): void {
    this.undoStack.push({
      nodes: structuredClone(this.snapshot.nodes),
      edges: structuredClone(this.snapshot.edges),
      parentById: structuredClone(this.snapshot.parentById),
      childrenByParent: structuredClone(this.snapshot.childrenByParent),
    });
    this.redoStack = [];
  }

  private computeDescendantCounts(
    nodes: ReadonlyArray<CanvasNode<TData>>,
    childrenByParent: Record<string, string[]>
  ): Record<string, number> {
    const out: Record<string, number> = {};
    for (const n of nodes) {
      out[n.id] = countDescendants(n.id, childrenByParent);
    }
    return out;
  }

  private computeLayoutNodes(
    norm: Pick<NormalizedCanvasGraph<TData>, 'nodes' | 'edges' | 'rootIds' | 'childrenByParent'>,
    orientation: TreeOrientation,
    collapsedIds: Set<string>,
    hiddenOut: Set<string>
  ): Array<CanvasNode<TData>> {
    const algo = this.schema.layout?.algorithm ?? (this.schema.mode === 'tree' ? 'tidy-tree' : 'dag-layered');
    hiddenOut.clear();

    if (algo === 'manual') {
      return norm.nodes.map((n) => ({ ...n }));
    }

    if (algo === 'tidy-tree' || algo === 'radial-tree') {
      const effectiveOrient: TreeOrientation = algo === 'radial-tree' ? 'radial' : orientation;
      const map = computeTidyTreeLayout(norm.nodes, norm.rootIds, norm.childrenByParent, {
        orientation: effectiveOrient,
        nodeGapPx: this.schema.layout?.nodeGapPx,
        rankGapPx: this.schema.layout?.rankGapPx,
        compactLeafGridColumns: this.schema.layout?.compactLeafGridColumns ?? 2,
        collapsedIds,
      });
      return norm.nodes.map((n) => {
        const pos = map[n.id];
        if (!pos || pos.hidden) hiddenOut.add(n.id);
        return pos ? { ...n, x: pos.x, y: pos.y } : { ...n };
      });
    }

    const dagMap = computeDagLayout(norm.nodes, norm.edges, {
      nodeGapPx: this.schema.layout?.nodeGapPx,
      rankGapPx: this.schema.layout?.rankGapPx,
      swimlanes: this.schema.layout?.swimlanes,
    });
    return norm.nodes.map((n) => {
      const pos = dagMap[n.id];
      return pos ? { ...n, x: pos.x, y: pos.y } : { ...n };
    });
  }

  setViewport(next: Partial<CanvasViewportState>): void {
    const minZoom = this.schema.interaction?.minZoom ?? 0.15;
    const maxZoom = this.schema.interaction?.maxZoom ?? 2.5;
    const zoom = Math.min(maxZoom, Math.max(minZoom, next.zoom ?? this.snapshot.viewport.zoom));
    const viewport = {
      x: next.x ?? this.snapshot.viewport.x,
      y: next.y ?? this.snapshot.viewport.y,
      zoom,
    };
    this.emit({
      ...this.snapshot,
      viewport,
      lodTier: computeCanvasLodTier(zoom),
    });
  }

  selectNode(nodeId: string | null): void {
    const trailIds = this.schema.interaction?.enableLineageHighlight !== false
      ? resolveAncestorsLineage(nodeId, this.snapshot.parentById)
      : [];
    const byId = new Map(this.snapshot.nodes.map((n) => [n.id, n]));
    const lineageTrail = trailIds.map((id) => ({ id, label: byId.get(id)?.label ?? id }));
    this.emit({
      ...this.snapshot,
      selectedNodeId: nodeId,
      selectedEdgeId: null,
      lineageIds: new Set(trailIds),
      lineageTrail,
    });
  }

  selectEdge(edgeId: string | null): void {
    this.emit({
      ...this.snapshot,
      selectedEdgeId: edgeId,
      selectedNodeId: null,
    });
  }

  toggleCollapse(nodeId: string): void {
    const collapsed = new Set(this.snapshot.collapsedIds);
    if (collapsed.has(nodeId)) collapsed.delete(nodeId);
    else collapsed.add(nodeId);

    const hidden = new Set<string>();
    const laidOut = this.computeLayoutNodes(
      {
        nodes: this.snapshot.nodes,
        edges: this.snapshot.edges,
        rootIds: this.snapshot.rootIds,
        childrenByParent: this.snapshot.childrenByParent,
      },
      this.snapshot.orientation,
      collapsed,
      hidden
    );
    this.spatialIndex.rebuild(laidOut);
    this.emit({
      ...this.snapshot,
      nodes: laidOut,
      collapsedIds: collapsed,
      hiddenNodeIds: hidden,
    });
  }

  setOrientation(orientation: TreeOrientation): void {
    const hidden = new Set<string>();
    const laidOut = this.computeLayoutNodes(
      {
        nodes: this.snapshot.nodes,
        edges: this.snapshot.edges,
        rootIds: this.snapshot.rootIds,
        childrenByParent: this.snapshot.childrenByParent,
      },
      orientation,
      this.snapshot.collapsedIds,
      hidden
    );
    this.spatialIndex.rebuild(laidOut);
    this.emit({
      ...this.snapshot,
      orientation,
      nodes: laidOut,
      hiddenNodeIds: hidden,
    });
  }

  moveNode(nodeId: string, rawX: number, rawY: number, snap = true): void {
    const res = snap
      ? this.spatialIndex.snapCoordinates(nodeId, rawX, rawY)
      : { x: rawX, y: rawY, guides: [] };
    const nodes = this.snapshot.nodes.map((n) =>
      n.id === nodeId ? { ...n, x: res.x, y: res.y } : n
    );
    this.spatialIndex.rebuild(nodes);
    this.emit({ ...this.snapshot, nodes });
  }

  updateNodeData(nodeId: string, patch: Partial<CanvasNode<TData>>): void {
    this.pushUndo();
    const nodes = this.snapshot.nodes.map((n) =>
      n.id === nodeId ? { ...n, ...patch } : n
    );
    this.emit({
      ...this.snapshot,
      nodes,
      canUndo: this.undoStack.length > 0,
      canRedo: false,
    });
  }

  addConnection(sourceId: string, targetId: string, label?: string): boolean {
    const check = validateCanvasConnection({
      sourceId,
      targetId,
      nodes: this.snapshot.nodes,
      edges: this.snapshot.edges,
      allowCycles: this.schema.interaction?.allowCycles ?? false,
    });
    if (!check.valid) {
      this.emit({ ...this.snapshot, lastError: check.reason ?? 'Invalid connection' });
      return false;
    }
    this.pushUndo();
    const newEdge: CanvasEdge = {
      id: `edge_${sourceId}_${targetId}_${Date.now().toString(36)}`,
      source: sourceId,
      target: targetId,
      label,
    };
    this.emit({
      ...this.snapshot,
      edges: [...this.snapshot.edges, newEdge],
      lastError: null,
      canUndo: true,
      canRedo: false,
    });
    return true;
  }

  spliceNodeOnEdge(edgeId: string, label = 'Approval Step'): string | null {
    const edge = this.snapshot.edges.find((e) => e.id === edgeId);
    if (!edge) return null;
    const src = this.snapshot.nodes.find((n) => n.id === edge.source);
    const tgt = this.snapshot.nodes.find((n) => n.id === edge.target);
    if (!src || !tgt) return null;

    this.pushUndo();
    const newId = `node_${Date.now().toString(36)}`;
    const midNode: CanvasNode<TData> = {
      id: newId,
      label,
      type: 'approval',
      status: 'pending',
      x: Math.round((src.x + tgt.x) / 2),
      y: Math.round((src.y + tgt.y) / 2),
      width: src.width ?? 204,
      height: src.height ?? 74,
    };
    const nextNodes = [...this.snapshot.nodes, midNode];
    const nextEdges = [
      ...this.snapshot.edges.filter((e) => e.id !== edgeId),
      { id: `${edgeId}_a`, source: edge.source, target: newId, label: edge.label },
      { id: `${edgeId}_b`, source: newId, target: edge.target },
    ];
    this.spatialIndex.rebuild(nextNodes);
    this.emit({
      ...this.snapshot,
      nodes: nextNodes,
      edges: nextEdges,
      selectedNodeId: newId,
      canUndo: true,
      canRedo: false,
    });
    return newId;
  }

  reparentTreeNode(
    nodeId: string,
    newParentId: string | null
  ): { ok: boolean; oldParentId: string | null; reason?: string } {
    const check = validateTreeReparent({
      nodeId,
      newParentId,
      parentById: this.snapshot.parentById,
    });
    if (!check.valid) {
      this.emit({ ...this.snapshot, lastError: check.reason ?? 'Reparent blocked' });
      return { ok: false, oldParentId: this.snapshot.parentById[nodeId] ?? null, reason: check.reason };
    }

    const oldParentId = this.snapshot.parentById[nodeId] ?? null;
    if (oldParentId === newParentId) return { ok: true, oldParentId };

    this.pushUndo();
    const parentById = { ...this.snapshot.parentById, [nodeId]: newParentId };
    const childrenByParent: Record<string, string[]> = {};
    for (const [id, kids] of Object.entries(this.snapshot.childrenByParent)) {
      childrenByParent[id] = kids.filter((k) => k !== nodeId);
    }
    if (newParentId) {
      childrenByParent[newParentId] = [...(childrenByParent[newParentId] ?? []), nodeId];
    }

    const edges = [
      ...this.snapshot.edges.filter((e) => e.target !== nodeId),
      ...(newParentId
        ? [{ id: `edge_${newParentId}_${nodeId}`, source: newParentId, target: nodeId }]
        : []),
    ];

    const rootIds = this.snapshot.nodes.filter((n) => !parentById[n.id]).map((n) => n.id);
    const hidden = new Set<string>();
    const laidOut = this.computeLayoutNodes(
      {
        nodes: this.snapshot.nodes.map((n) =>
          n.id === nodeId ? { ...n, parentId: newParentId } : n
        ),
        edges,
        rootIds,
        childrenByParent,
      },
      this.snapshot.orientation,
      this.snapshot.collapsedIds,
      hidden
    );
    this.spatialIndex.rebuild(laidOut);

    this.emit({
      ...this.snapshot,
      nodes: laidOut,
      edges,
      rootIds,
      childrenByParent,
      parentById,
      hiddenNodeIds: hidden,
      descendantCountById: this.computeDescendantCounts(laidOut, childrenByParent),
      lastError: null,
      canUndo: true,
      canRedo: false,
    });
    return { ok: true, oldParentId };
  }

  /** Searches matching node, auto-expands collapsed ancestors, highlights lineage, and centers viewport */
  searchAndFocus(query: string, viewportW = 800, viewportH = 480): CanvasNode<TData> | null {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const hit = this.snapshot.nodes.find(
      (n) =>
        n.label.toLowerCase().includes(q) ||
        (n.subtitle?.toLowerCase().includes(q) ?? false) ||
        n.id.toLowerCase().includes(q)
    );
    if (!hit) return null;

    const ancestors = resolveAncestorsLineage(hit.id, this.snapshot.parentById);
    const nextCollapsed = new Set(this.snapshot.collapsedIds);
    let expandedAny = false;
    for (const anc of ancestors) {
      if (anc !== hit.id && nextCollapsed.has(anc)) {
        nextCollapsed.delete(anc);
        expandedAny = true;
      }
    }

    let targetNodes = this.snapshot.nodes;
    let hidden = this.snapshot.hiddenNodeIds;
    if (expandedAny) {
      hidden = new Set<string>();
      targetNodes = this.computeLayoutNodes(
        {
          nodes: this.snapshot.nodes,
          edges: this.snapshot.edges,
          rootIds: this.snapshot.rootIds,
          childrenByParent: this.snapshot.childrenByParent,
        },
        this.snapshot.orientation,
        nextCollapsed,
        hidden
      );
      this.spatialIndex.rebuild(targetNodes);
    }

    const updatedHit = targetNodes.find((n) => n.id === hit.id) ?? hit;
    const byId = new Map(targetNodes.map((n) => [n.id, n]));
    const zoom = 1;
    const vpX = Math.round(viewportW / 2 - (updatedHit.x + (updatedHit.width ?? 204) / 2) * zoom);
    const vpY = Math.round(viewportH / 2 - (updatedHit.y + (updatedHit.height ?? 74) / 2) * zoom);

    this.emit({
      ...this.snapshot,
      nodes: targetNodes,
      collapsedIds: nextCollapsed,
      hiddenNodeIds: hidden,
      selectedNodeId: updatedHit.id,
      lineageIds: new Set(ancestors),
      lineageTrail: ancestors.map((id) => ({ id, label: byId.get(id)?.label ?? id })),
      viewport: { x: vpX, y: vpY, zoom },
      lodTier: computeCanvasLodTier(zoom),
    });

    return updatedHit;
  }

  setExecutionStep(stepIndex: number): void {
    const steps: CanvasExecutionStep[] = this.schema.executionSteps ?? [];
    if (stepIndex < 0 || stepIndex >= steps.length) {
      this.emit({ ...this.snapshot, executionStepIndex: -1 });
      return;
    }
    const step = steps[stepIndex];
    const nodes = this.snapshot.nodes.map((n) => ({
      ...n,
      status: step.nodeStatuses[n.id] ?? n.status,
    }));
    const activeSet = new Set(step.activeEdgeIds);
    const edges = this.snapshot.edges.map((e) => ({
      ...e,
      active: activeSet.has(e.id),
    }));
    this.emit({ ...this.snapshot, nodes, edges, executionStepIndex: stepIndex });
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push({
      nodes: structuredClone(this.snapshot.nodes),
      edges: structuredClone(this.snapshot.edges),
      parentById: structuredClone(this.snapshot.parentById),
      childrenByParent: structuredClone(this.snapshot.childrenByParent),
    });
    this.spatialIndex.rebuild(prev.nodes);
    this.emit({
      ...this.snapshot,
      ...prev,
      canUndo: this.undoStack.length > 0,
      canRedo: true,
    });
  }

  redo(): void {
    const nxt = this.redoStack.pop();
    if (!nxt) return;
    this.undoStack.push({
      nodes: structuredClone(this.snapshot.nodes),
      edges: structuredClone(this.snapshot.edges),
      parentById: structuredClone(this.snapshot.parentById),
      childrenByParent: structuredClone(this.snapshot.childrenByParent),
    });
    this.spatialIndex.rebuild(nxt.nodes);
    this.emit({
      ...this.snapshot,
      ...nxt,
      canUndo: true,
      canRedo: this.redoStack.length > 0,
    });
  }
}

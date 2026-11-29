import React, { useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import type { CanvasNode, CanvasSchema } from '../../core/schemas/canvas.schema';
import { CanvasStore } from '../../core/engines/canvas-engine/canvas-store';
import { computeEdgePath } from '../../core/engines/canvas-engine/edge-router';
import { Badge } from '../../react/primitives/BadgeAvatar';
import { EngineButton, IconButton } from '../../react/primitives/Button';
import { CanvasToolbar } from './CanvasToolbar';
import { CanvasMinimap } from './CanvasMinimap';
import { CanvasInspectorDrawer } from './CanvasInspectorDrawer';
import { WorkflowNodeCard } from './WorkflowNodeCard';
import { TreeNodeCard } from './TreeNodeCard';

export interface CanvasViewportProps<TData = Record<string, unknown>> {
  schema: CanvasSchema<TData>;
  heightPx?: number;
  onSelectNode?: (node: CanvasNode<TData> | null) => void;
  onReparent?: (evt: { nodeId: string; oldParentId: string | null; newParentId: string | null }) => void;
}

export function CanvasViewport<TData = Record<string, unknown>>({
  schema,
  heightPx = 540,
  onSelectNode,
  onReparent,
}: CanvasViewportProps<TData>) {
  const store = useMemo(() => new CanvasStore(schema), [schema]);
  const snap = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  const [outlinerMode, setOutlinerMode] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const [exportedJson, setExportedJson] = useState<string | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const visibleNodeIds = useMemo(() => {
    const vpW = 1200 / snap.viewport.zoom;
    const vpH = heightPx / snap.viewport.zoom;
    const worldX = -snap.viewport.x / snap.viewport.zoom;
    const worldY = -snap.viewport.y / snap.viewport.zoom;
    return new Set(
      store.spatialIndex.queryRect({ x: worldX, y: worldY, width: vpW, height: vpH }, 240)
    );
  }, [store.spatialIndex, snap.viewport, heightPx, snap.nodes]);

  const visibleNodes = useMemo(
    () =>
      snap.nodes.filter(
        (n) => !snap.hiddenNodeIds.has(n.id) && visibleNodeIds.has(n.id)
      ),
    [snap.nodes, snap.hiddenNodeIds, visibleNodeIds]
  );

  const nodeById = useMemo(() => new Map(snap.nodes.map((n) => [n.id, n])), [snap.nodes]);
  const visibleEdges = useMemo(
    () =>
      snap.edges.filter(
        (e) =>
          !snap.hiddenNodeIds.has(e.source) &&
          !snap.hiddenNodeIds.has(e.target) &&
          (visibleNodeIds.has(e.source) || visibleNodeIds.has(e.target))
      ),
    [snap.edges, snap.hiddenNodeIds, visibleNodeIds]
  );

  const edgeThreshold = schema.chrome?.canvasEdgeThreshold ?? 400;
  const useCanvas2DEdges = visibleEdges.length >= edgeThreshold;
  const edgeStyle = schema.chrome?.edgeStyle ?? 'bezier';
  const hasLineageHighlight =
    Boolean(schema.interaction?.enableLineageHighlight) && snap.lineageIds.size > 0;

  const selectedNode = snap.selectedNodeId ? nodeById.get(snap.selectedNodeId) ?? null : null;

  const handleFitView = () => {
    store.setViewport({ x: 24, y: 24, zoom: 1 });
  };

  const backdropStyle: React.CSSProperties =
    schema.chrome?.backdrop === 'lines'
      ? {
          backgroundImage:
            'linear-gradient(to right, color-mix(in srgb, var(--uie-border-subtle) 45%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--uie-border-subtle) 45%, transparent) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }
      : schema.chrome?.backdrop === 'none'
        ? {}
        : {
            backgroundImage:
              'radial-gradient(color-mix(in srgb, var(--uie-border-strong) 45%, transparent) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          };

  return (
    <div className="rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-canvas)] overflow-hidden flex flex-col">
      {schema.chrome?.showControls !== false && (
        <CanvasToolbar
          mode={snap.mode}
          zoom={snap.viewport.zoom}
          orientation={snap.orientation}
          outlinerMode={outlinerMode}
          canUndo={snap.canUndo}
          canRedo={snap.canRedo}
          allowOutlinerFlip={schema.chrome?.allowOutlinerFlip !== false}
          enableSearchJump={schema.interaction?.enableSearchJump !== false}
          allowExports={schema.chrome?.allowExports}
          onZoomChange={(z) => store.setViewport({ zoom: z })}
          onFitView={handleFitView}
          onChangeOrientation={(o) => store.setOrientation(o)}
          onToggleOutliner={() => setOutlinerMode((p) => !p)}
          onSearch={(q) => store.searchAndFocus(q, 800, heightPx)}
          onUndo={() => store.undo()}
          onRedo={() => store.redo()}
          onExportJson={() =>
            setExportedJson(JSON.stringify({ nodes: snap.nodes, edges: snap.edges }, null, 2))
          }
        />
      )}

      {/* Breadcrumbs / Lineage Spotlight Bar */}
      {schema.chrome?.showBreadcrumbs !== false && snap.lineageTrail.length > 0 && (
        <div
          aria-label="Canvas lineage breadcrumbs"
          className="px-3 py-1.5 bg-[var(--uie-bg-subtle)]/70 border-b border-[var(--uie-border-subtle)] flex flex-wrap items-center gap-1 text-[11px]"
        >
          {snap.lineageTrail.map((item, idx) => (
            <React.Fragment key={item.id}>
              {idx > 0 && <ChevronRight className="w-3 h-3 text-[var(--uie-text-muted)]" />}
              <EngineButton
                onClick={() => store.selectNode(item.id)}
                className="px-1.5 py-0.5 rounded hover:bg-[var(--uie-accent-soft)] text-[var(--uie-text-primary)] font-semibold"
              >
                {item.label}
              </EngineButton>
            </React.Fragment>
          ))}
        </div>
      )}

      {snap.lastError && (
        <div
          role="alert"
          className="px-3 py-1.5 bg-[var(--uie-danger-soft)] text-[var(--uie-danger)] text-xs font-medium"
        >
          {snap.lastError}
        </div>
      )}

      {/* OUTLINER TREE TABLE ACCESSIBLE FLIP VIEW */}
      {outlinerMode ? (
        <div
          data-uie-scrollbar="thin"
          style={{ height: `${heightPx}px` }}
          className="overflow-auto bg-[var(--uie-bg-surface)] p-3"
        >
          <table role="grid" className="w-full text-xs border-collapse">
            <thead className="bg-[var(--uie-bg-subtle)] border-b border-[var(--uie-border-default)]">
              <tr>
                <th className="p-2 text-left">Node</th>
                <th className="p-2 text-left">Subtitle</th>
                <th className="p-2 text-left">Rollup / Status</th>
                {schema.interaction?.allowReparent && <th className="p-2 text-right">Reparent</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--uie-border-subtle)]">
              {snap.nodes.map((n) => {
                const depth = Math.max(0, store.getSnapshot().lineageIds.size ? 0 : 0);
                return (
                  <tr key={n.id} className="hover:bg-[var(--uie-bg-hover)]/50">
                    <td className="p-2 font-semibold text-[var(--uie-text-primary)]">
                      <span style={{ paddingLeft: `${depth * 14}px` }}>{n.label}</span>
                    </td>
                    <td className="p-2 text-[var(--uie-text-secondary)]">{n.subtitle ?? '—'}</td>
                    <td className="p-2">
                      {n.rollupBadge && <Badge tone="info">{n.rollupBadge}</Badge>}
                      {n.status && n.status !== 'idle' && (
                        <Badge tone="neutral">{n.status}</Badge>
                      )}
                    </td>
                    {schema.interaction?.allowReparent && (
                      <td className="p-2 text-right">
                        <EngineButton
                          onClick={() => {
                            const res = store.reparentTreeNode(n.id, null);
                            if (res.ok) onReparent?.({ nodeId: n.id, oldParentId: res.oldParentId, newParentId: null });
                          }}
                          className="px-2 py-0.5 rounded bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-accent-soft)] text-[10px] font-semibold"
                        >
                          Make Root
                        </EngineButton>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        /* INTERACTIVE GPU CANVAS STAGE */
        <div
          ref={stageRef}
          data-lod-tier={snap.lodTier}
          onWheel={(e) => {
            if (schema.interaction?.allowZoom === false) return;
            const delta = e.deltaY < 0 ? 0.08 : -0.08;
            store.setViewport({ zoom: Number((snap.viewport.zoom + delta).toFixed(2)) });
          }}
          onMouseDown={(e) => {
            if (schema.interaction?.allowPan === false) return;
            if (e.target !== stageRef.current) return;
            panDragRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origX: snap.viewport.x,
              origY: snap.viewport.y,
            };
          }}
          onMouseMove={(e) => {
            if (!panDragRef.current) return;
            const dx = e.clientX - panDragRef.current.startX;
            const dy = e.clientY - panDragRef.current.startY;
            store.setViewport({
              x: panDragRef.current.origX + dx,
              y: panDragRef.current.origY + dy,
            });
          }}
          onMouseUp={() => {
            panDragRef.current = null;
          }}
          style={{ height: `${heightPx}px`, ...backdropStyle }}
          className="relative overflow-hidden select-none"
        >
          {/* GPU Pan/Zoom Layer */}
          <div
            data-testid="canvas-transform-layer"
            style={{
              transform: `translate3d(${snap.viewport.x}px, ${snap.viewport.y}px, 0) scale(${snap.viewport.zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute inset-0 pointer-events-none"
          >
            {/* Optional Swimlanes */}
            {schema.layout?.enableSwimlanes &&
              schema.layout.swimlanes?.map((lane, idx) => (
                <div
                  key={lane.id}
                  style={{ top: `${40 + idx * 170}px`, left: '16px', width: '1400px', height: '150px' }}
                  className="absolute rounded-[var(--uie-radius-md)] border border-dashed border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]/30 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]"
                >
                  {lane.label}
                </div>
              ))}

            {/* Edges SVG Layer (switched out when >= 400 edges) */}
            {!useCanvas2DEdges && (
              <svg
                aria-hidden="true"
                className="overflow-visible absolute top-0 left-0 w-1 h-1 pointer-events-none"
              >
                {visibleEdges.map((edge) => {
                  const s = nodeById.get(edge.source);
                  const t = nodeById.get(edge.target);
                  if (!s || !t) return null;
                  const sx = s.x + (s.width ?? 204) / 2;
                  const sy = s.y + (s.height ?? 74) / 2;
                  const tx = t.x + (t.width ?? 204) / 2;
                  const ty = t.y + (t.height ?? 74) / 2;
                  const geom = computeEdgePath({ x: sx, y: sy }, { x: tx, y: ty }, edgeStyle);
                  const active = Boolean(edge.active) || (hasLineageHighlight && snap.lineageIds.has(edge.source) && snap.lineageIds.has(edge.target));
                  return (
                    <g key={edge.id}>
                      <path
                        d={geom.pathD}
                        fill="none"
                        stroke={active ? 'var(--uie-accent-primary)' : 'var(--uie-border-strong)'}
                        strokeWidth={active ? 2.5 : 1.5}
                        strokeDasharray={edge.active ? '6 4' : undefined}
                      />
                    </g>
                  );
                })}
              </svg>
            )}

            {/* Edge Quick-Insert (+) Buttons in Workflow Mode */}
            {schema.interaction?.allowEdgeSpliceInsert &&
              !schema.readOnly &&
              visibleEdges.map((edge) => {
                const s = nodeById.get(edge.source);
                const t = nodeById.get(edge.target);
                if (!s || !t) return null;
                const geom = computeEdgePath(
                  { x: s.x + (s.width ?? 204) / 2, y: s.y + (s.height ?? 74) / 2 },
                  { x: t.x + (t.width ?? 204) / 2, y: t.y + (t.height ?? 74) / 2 },
                  edgeStyle
                );
                return (
                  <div
                    key={`splice-${edge.id}`}
                    style={{ left: `${geom.midX - 11}px`, top: `${geom.midY - 11}px` }}
                    className="absolute pointer-events-auto z-10"
                  >
                    <IconButton
                      ariaLabel={`Insert step on edge ${edge.id}`}
                      size="xs"
                      variant="outline"
                      intent="primary"
                      icon={<Plus className="w-3 h-3" />}
                      onClick={() => store.spliceNodeOnEdge(edge.id)}
                    />
                  </div>
                );
              })}

            {/* Culled Interactive Node Cards */}
            {visibleNodes.map((node) => {
              const hasKids = (snap.childrenByParent[node.id]?.length ?? 0) > 0;
              const isCollapsed = snap.collapsedIds.has(node.id);
              const selected = snap.selectedNodeId === node.id;
              const inLineage = snap.lineageIds.has(node.id);
              const dimmed = hasLineageHighlight && !inLineage;

              return (
                <div
                  key={node.id}
                  data-node-id={node.id}
                  style={{
                    left: `${node.x}px`,
                    top: `${node.y}px`,
                    width: `${node.width ?? 204}px`,
                    height: `${node.height ?? 74}px`,
                  }}
                  className="absolute pointer-events-auto"
                >
                  {snap.mode === 'tree' ? (
                    <TreeNodeCard
                      node={node}
                      lodTier={snap.lodTier}
                      selected={selected}
                      inLineage={inLineage}
                      dimmed={dimmed}
                      hasChildren={hasKids}
                      isCollapsed={isCollapsed}
                      descendantCount={snap.descendantCountById[node.id] ?? 0}
                      allowCollapse={schema.interaction?.allowSubtreeCollapse !== false}
                      onSelect={() => {
                        store.selectNode(node.id);
                        setInspectorOpen(true);
                        onSelectNode?.(node);
                      }}
                      onToggleCollapse={() => store.toggleCollapse(node.id)}
                    />
                  ) : (
                    <WorkflowNodeCard
                      node={node}
                      lodTier={snap.lodTier}
                      selected={selected}
                      dimmed={dimmed}
                      onSelect={() => {
                        store.selectNode(node.id);
                        setInspectorOpen(true);
                        onSelectNode?.(node);
                      }}
                      onStartConnect={
                        schema.interaction?.allowConnect && !schema.readOnly
                          ? (nid) => setConnectSourceId(nid)
                          : undefined
                      }
                      onFinishConnect={
                        schema.interaction?.allowConnect && !schema.readOnly
                          ? (nid) => {
                              if (connectSourceId) {
                                store.addConnection(connectSourceId, nid);
                                setConnectSourceId(null);
                              }
                            }
                          : undefined
                      }
                    />
                  )}
                </div>
              );
            })}
          </div>

          {schema.chrome?.showMinimap !== false && (
            <CanvasMinimap
              nodes={snap.nodes}
              selectedNodeId={snap.selectedNodeId}
              onJumpToNode={(n) => store.searchAndFocus(n.id, 800, heightPx)}
            />
          )}
        </div>
      )}

      {/* Optional Execution Replay Scrubber */}
      {schema.executionSteps && schema.executionSteps.length > 0 && (
        <div className="px-3 py-2 bg-[var(--uie-bg-surface)] border-t border-[var(--uie-border-subtle)] flex items-center gap-3 text-xs">
          <span className="font-semibold text-[var(--uie-text-secondary)]">Execution Replay:</span>
          {schema.executionSteps.map((st, idx) => (
            <EngineButton
              key={st.stepIndex}
              onClick={() => store.setExecutionStep(idx)}
              className={`px-2 py-0.5 rounded-[var(--uie-radius-sm)] font-mono text-[11px] ${
                snap.executionStepIndex === idx
                  ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-bold'
                  : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
              }`}
            >
              Step {idx + 1}
            </EngineButton>
          ))}
        </div>
      )}

      {exportedJson && (
        <pre className="max-h-32 overflow-auto p-2 text-[10px] font-mono bg-[var(--uie-bg-subtle)] border-t border-[var(--uie-border-subtle)]">
          {exportedJson}
        </pre>
      )}

      <CanvasInspectorDrawer
        open={inspectorOpen}
        node={selectedNode}
        schema={schema}
        onClose={() => setInspectorOpen(false)}
        onUpdateNode={(nid, patch) => store.updateNodeData(nid, patch)}
      />
    </div>
  );
}

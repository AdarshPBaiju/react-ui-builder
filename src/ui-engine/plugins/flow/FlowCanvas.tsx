import React, { useMemo, useRef, useState } from 'react';
import { Maximize2, Play, Plus, Sparkles } from 'lucide-react';
import { useUIControl } from '../../react/providers/UIControlProvider';
import { Badge } from '../../react/primitives/BadgeAvatar';
import { Button } from '../../react/primitives/Button';
import { EngineInput } from '../../react/primitives/EngineInput';
import { Card } from '../../react/primitives/SurfacePrimitives';

export interface FlowNodeItem {
  id: string;
  label: string;
  kind: 'trigger' | 'approval' | 'condition' | 'action';
  x: number;
  y: number;
  status?: 'idle' | 'running' | 'success';
  config?: Record<string, unknown>;
}

export interface FlowEdgeItem {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export function detectFlowCycle(nodes: FlowNodeItem[], edges: FlowEdgeItem[]): boolean {
  const adj = new Map<string, string[]>();
  nodes.forEach((n) => adj.set(n.id, []));
  edges.forEach((e) => adj.get(e.source)?.push(e.target));

  const visiting = new Set<string>();
  const visited = new Set<string>();

  const dfs = (id: string): boolean => {
    if (visiting.has(id)) return true;
    if (visited.has(id)) return false;
    visiting.add(id);
    for (const next of adj.get(id) ?? []) {
      if (dfs(next)) return true;
    }
    visiting.delete(id);
    visited.add(id);
    return false;
  };

  return nodes.some((n) => dfs(n.id));
}

export const FlowCanvas: React.FC<{
  initialNodes: FlowNodeItem[];
  initialEdges: FlowEdgeItem[];
}> = ({ initialNodes, initialEdges }) => {
  const { resolved } = useUIControl();
  const [nodes, setNodes] = useState<FlowNodeItem[]>(initialNodes);
  const [edges, setEdges] = useState<FlowEdgeItem[]>(initialEdges);
  const [selectedId, setSelectedId] = useState<string | null>(initialNodes[0]?.id ?? null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragNodeRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const hasCycle = useMemo(() => detectFlowCycle(nodes, edges), [nodes, edges]);
  const selectedNode = nodes.find((n) => n.id === selectedId) ?? null;

  const autoLayout = () => {
    setNodes((prev) =>
      prev.map((n, idx) => ({
        ...n,
        x: 60 + (idx % 3) * 240,
        y: 60 + Math.floor(idx / 3) * 140,
      }))
    );
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  const simulateRun = () => {
    setNodes((prev) => prev.map((n) => ({ ...n, status: 'success' })));
  };

  const spliceNodeOnEdge = (edge: FlowEdgeItem) => {
    const src = nodes.find((n) => n.id === edge.source);
    const tgt = nodes.find((n) => n.id === edge.target);
    if (!src || !tgt) return;
    const newId = `node_${Date.now()}`;
    const midNode: FlowNodeItem = {
      id: newId,
      label: 'Inserted Step',
      kind: 'action',
      x: Math.round((src.x + tgt.x) / 2),
      y: Math.round((src.y + tgt.y) / 2),
    };
    setNodes((prev) => [...prev, midNode]);
    setEdges((prev) => [
      ...prev.filter((e) => e.id !== edge.id),
      { id: `${edge.id}_a`, source: edge.source, target: newId },
      { id: `${edge.id}_b`, source: newId, target: edge.target },
    ]);
    setSelectedId(newId);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
      <div className="lg:col-span-9 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button size="xs" variant="soft" leftIcon={<Play className="w-3 h-3" />} onClick={simulateRun}>
              Simulate Run
            </Button>
            <Button size="xs" variant="outline" intent="neutral" leftIcon={<Sparkles className="w-3 h-3" />} onClick={autoLayout}>
              Auto-Layout
            </Button>
            <Button
              size="xs"
              variant="outline"
              intent="neutral"
              leftIcon={<Maximize2 className="w-3 h-3" />}
              onClick={() => {
                setPan({ x: 0, y: 0 });
                setZoom(1);
              }}
            >
              Fit View
            </Button>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Badge tone={hasCycle ? 'danger' : 'success'}>{hasCycle ? 'Cycle Detected' : 'Valid DAG'}</Badge>
            <span className="font-mono text-[var(--uie-text-muted)]">{Math.round(zoom * 100)}%</span>
          </div>
        </div>

        <div
          className="relative h-[420px] rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-canvas)] overflow-hidden select-none"
          style={{
            backgroundImage:
              resolved.flow.backgroundPattern === 'dots'
                ? 'radial-gradient(var(--uie-border-default) 1px, transparent 1px)'
                : undefined,
            backgroundSize: `${resolved.flow.gridSizePx}px ${resolved.flow.gridSizePx}px`,
          }}
          onPointerMove={(e) => {
            const drag = dragNodeRef.current;
            if (!drag) return;
            const dx = (e.clientX - drag.startX) / zoom;
            const dy = (e.clientY - drag.startY) / zoom;
            setNodes((prev) =>
              prev.map((n) =>
                n.id === drag.id
                  ? { ...n, x: Math.round((drag.origX + dx) / 8) * 8, y: Math.round((drag.origY + dy) / 8) * 8 }
                  : n
              )
            );
          }}
          onPointerUp={() => {
            dragNodeRef.current = null;
          }}
        >
          <div
            style={{
              transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
              transformOrigin: '0 0',
            }}
            className="absolute inset-0"
          >
            <svg className="absolute inset-0 w-full h-full pointer-events-none" width="1200" height="800">
              {edges.map((edge) => {
                const s = nodes.find((n) => n.id === edge.source);
                const t = nodes.find((n) => n.id === edge.target);
                if (!s || !t) return null;
                const x1 = s.x + 170;
                const y1 = s.y + 32;
                const x2 = t.x;
                const y2 = t.y + 32;
                const cx = (x1 + x2) / 2;
                const d = `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;
                return (
                  <g key={edge.id}>
                    <path d={d} fill="none" stroke="var(--uie-accent-primary)" strokeWidth={2} />
                    {edge.label && (
                      <text x={cx} y={(y1 + y2) / 2 - 6} fontSize="10" textAnchor="middle" fill="var(--uie-text-secondary)">
                        {edge.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>

            {edges.map((edge) => {
              const s = nodes.find((n) => n.id === edge.source);
              const t = nodes.find((n) => n.id === edge.target);
              if (!s || !t) return null;
              return (
                <button
                  key={`splice_${edge.id}`}
                  type="button"
                  title="Splice new node on wire"
                  onClick={() => spliceNodeOnEdge(edge)}
                  style={{ left: (s.x + 170 + t.x) / 2 - 10, top: (s.y + t.y) / 2 + 22 }}
                  className="absolute w-5 h-5 rounded-full bg-[var(--uie-bg-elevated)] border border-[var(--uie-border-default)] flex items-center justify-center text-[10px] hover:bg-[var(--uie-accent-primary)] hover:text-white cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              );
            })}

            {nodes.map((node) => {
              const selected = node.id === selectedId;
              return (
                <div
                  key={node.id}
                  style={{ transform: `translate3d(${node.x}px, ${node.y}px, 0)`, width: 170 }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedId(node.id);
                    dragNodeRef.current = {
                      id: node.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: node.x,
                      origY: node.y,
                    };
                  }}
                  className={`absolute top-0 left-0 p-2.5 rounded-[var(--uie-radius-md)] border bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-sm)] cursor-grab active:cursor-grabbing ${
                    selected ? 'border-[var(--uie-accent-primary)] ring-2 ring-[var(--uie-accent-soft)]' : 'border-[var(--uie-border-default)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[10px] uppercase tracking-wider text-[var(--uie-text-muted)]">
                    <span>{node.kind}</span>
                    {node.status === 'success' && <Badge tone="success">OK</Badge>}
                  </div>
                  <div className="text-xs font-semibold text-[var(--uie-text-primary)] mt-1 truncate">
                    {node.label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="lg:col-span-3">
        <Card title="Node Inspector">
          {selectedNode ? (
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block text-[var(--uie-text-secondary)] mb-1">Node Label</label>
                <EngineInput
                  type="text"
                  value={selectedNode.label}
                  onChange={(e) =>
                    setNodes((prev) =>
                      prev.map((n) => (n.id === selectedNode.id ? { ...n, label: e.target.value } : n))
                    )
                  }
                  size="sm"
                  className="text-xs"
                />
              </div>
              <div className="font-mono text-[11px] text-[var(--uie-text-muted)]">
                Position: ({selectedNode.x}, {selectedNode.y})
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--uie-text-muted)]">Select a node to inspect.</p>
          )}
        </Card>
      </div>
    </div>
  );
};

export default FlowCanvas;

import React, { useMemo, useState } from 'react';
import { Cpu, GitFork, Network } from 'lucide-react';
import { CanvasViewport } from '../../../ui-engine/plugins/canvas';
import type { CanvasEdgeStyle, CanvasNode, TreeOrientation } from '../../../ui-engine/core/schemas/canvas.schema';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { EngineButton } from '../../../ui-engine/react/primitives/Button';
import { Alert } from '../../../ui-engine/react/primitives/FeedbackStates';
import { useToast } from '../../../ui-engine/react/overlays/ToastCenter';
import {
  buildBenchmarkCanvasSchema,
  SHOWCASE_ORG_TREE_CANVAS,
  SHOWCASE_WORKFLOW_CANVAS,
} from '../showcase.data';

export const ShowcaseCanvasView: React.FC = () => {
  const { pushToast } = useToast();
  const [canvasMode, setCanvasMode] = useState<'workflow' | 'tree' | 'benchmark'>('workflow');
  const [edgeStyle, setEdgeStyle] = useState<CanvasEdgeStyle>('bezier');
  const [treeOrient, setTreeOrient] = useState<TreeOrientation>('top-down');
  const [selectedLabel, setSelectedLabel] = useState<string>('None selected');

  const benchmarkSchema = useMemo(() => buildBenchmarkCanvasSchema(500), []);

  const activeSchema = useMemo(() => {
    if (canvasMode === 'workflow') {
      return {
        ...SHOWCASE_WORKFLOW_CANVAS,
        chrome: { ...SHOWCASE_WORKFLOW_CANVAS.chrome, edgeStyle },
      };
    }
    if (canvasMode === 'tree') {
      return {
        ...SHOWCASE_ORG_TREE_CANVAS,
        layout: { ...SHOWCASE_ORG_TREE_CANVAS.layout!, orientation: treeOrient },
        chrome: { ...SHOWCASE_ORG_TREE_CANVAS.chrome, edgeStyle },
      };
    }
    return {
      ...benchmarkSchema,
      chrome: { ...benchmarkSchema.chrome, edgeStyle, canvasEdgeThreshold: 400 },
    };
  }, [canvasMode, edgeStyle, treeOrient, benchmarkSchema]);

  const handleSelect = (node: CanvasNode<any> | null) => {
    setSelectedLabel(node ? `${node.label} (${node.type ?? 'node'})` : 'None selected');
  };

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-2.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <EngineButton
              aria-pressed={canvasMode === 'workflow'}
              onClick={() => setCanvasMode('workflow')}
              className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
                canvasMode === 'workflow'
                  ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-text-inverse)]'
                  : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
              }`}
            >
              <Network className="w-3.5 h-3.5" /> Approval Workflow Graph
            </EngineButton>
            <EngineButton
              aria-pressed={canvasMode === 'tree'}
              onClick={() => setCanvasMode('tree')}
              className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
                canvasMode === 'tree'
                  ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-text-inverse)]'
                  : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" /> Enterprise Org Hierarchy
            </EngineButton>
            <EngineButton
              aria-pressed={canvasMode === 'benchmark'}
              onClick={() => setCanvasMode('benchmark')}
              className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
                canvasMode === 'benchmark'
                  ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-text-inverse)]'
                  : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" /> 500-Node Quadtree Benchmark
            </EngineButton>
          </div>

          <div className="flex items-center gap-2">
            <Badge tone={canvasMode === 'benchmark' ? 'warning' : 'info'}>
              {canvasMode === 'benchmark' ? '500 Nodes · Canvas 2D Hybrid Edges' : 'Quadtree Culled 60 FPS'}
            </Badge>
            <span className="text-[var(--uie-text-muted)]">
              Selected: <strong className="text-[var(--uie-text-primary)]">{selectedLabel}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--uie-border-subtle)]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-[var(--uie-text-muted)]">Edge Routing:</span>
            {(['bezier', 'smooth-step', 'orthogonal', 'straight'] as CanvasEdgeStyle[]).map((style) => (
              <EngineButton
                key={style}
                onClick={() => setEdgeStyle(style)}
                className={`px-2 py-0.5 rounded font-mono ${
                  edgeStyle === style
                    ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-bold'
                    : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                }`}
              >
                {style}
              </EngineButton>
            ))}
          </div>

          {canvasMode === 'tree' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[var(--uie-text-muted)]">Orientation:</span>
              {(['top-down', 'left-right'] as TreeOrientation[]).map((orient) => (
                <EngineButton
                  key={orient}
                  onClick={() => setTreeOrient(orient)}
                  className={`px-2 py-0.5 rounded font-mono ${
                    treeOrient === orient
                      ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-bold'
                      : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)]'
                  }`}
                >
                  {orient}
                </EngineButton>
              ))}
            </div>
          )}
        </div>
      </div>

      <Alert
        tone="info"
        title="Unified Spatial Canvas Engine (Workflow + Tree + 500-Node Stress)"
        message="Drag nodes, pan/zoom, switch between Orthogonal/Bezier edges, inspect node properties in the slide-out inspector, toggle Outliner view, or launch 500-node Quadtree stress test."
      />

      <CanvasViewport
        key={`${canvasMode}-${edgeStyle}-${treeOrient}`}
        schema={activeSchema}
        heightPx={540}
        onSelectNode={handleSelect}
        onReparent={
          canvasMode === 'tree'
            ? ({ nodeId, newParentId }) =>
                pushToast({
                  tone: 'success',
                  title: 'Hierarchy reparented',
                  description: `${nodeId} moved under ${newParentId ?? 'root'}.`,
                })
            : undefined
        }
      />
    </div>
  );
};

import type { FormSchema } from './form.schema';

export type CanvasMode = 'workflow' | 'tree' | 'hybrid';
export type TreeOrientation = 'top-down' | 'left-right' | 'bottom-up' | 'radial';
export type CanvasLodTier = 'detail' | 'compact' | 'overview';
export type CanvasEdgeStyle = 'bezier' | 'smooth-step' | 'orthogonal' | 'straight';
export type CanvasNodeStatus = 'idle' | 'pending' | 'running' | 'approved' | 'rejected' | 'skipped';

export interface CanvasPortSchema {
  id: string;
  side: 'top' | 'right' | 'bottom' | 'left';
  kind: 'in' | 'out';
  label?: string;
  maxConnections?: number;
}

export interface CanvasNode<TData = Record<string, unknown>> {
  id: string;
  type?: string;
  label: string;
  subtitle?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  parentId?: string | null;
  laneId?: string;
  status?: CanvasNodeStatus;
  durationLabel?: string;
  rollupBadge?: string;
  rollupMetric?: number;
  avatarText?: string;
  color?: string;
  ports?: CanvasPortSchema[];
  data?: TData;
}

export interface CanvasEdge {
  id: string;
  source: string;
  target: string;
  sourcePortId?: string;
  targetPortId?: string;
  label?: string;
  active?: boolean;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
}

export interface TreeDataNode<TData = Record<string, unknown>> {
  id: string;
  label: string;
  subtitle?: string;
  status?: CanvasNodeStatus;
  metricValue?: number;
  avatarText?: string;
  color?: string;
  data?: TData;
  children?: Array<TreeDataNode<TData>>;
}

export interface CanvasSwimlane {
  id: string;
  label: string;
  color?: string;
  direction?: 'horizontal' | 'vertical';
}

export interface CanvasExecutionStep {
  stepIndex: number;
  timestamp: string;
  activeNodeIds: string[];
  activeEdgeIds: string[];
  nodeStatuses: Record<string, CanvasNodeStatus>;
  label?: string;
}

export interface CanvasSchema<TNodeData = Record<string, unknown>> {
  id: string;
  mode: CanvasMode;
  readOnly?: boolean;
  source:
    | { kind: 'graph'; nodes: Array<CanvasNode<TNodeData>>; edges: CanvasEdge[] }
    | { kind: 'tree-nested'; roots: Array<TreeDataNode<TNodeData>>; childrenKey?: string }
    | { kind: 'tree-flat'; items: Array<Record<string, unknown>>; idKey: string; parentIdKey: string; labelKey?: string };
  layout?: {
    algorithm: 'dag-layered' | 'tidy-tree' | 'radial-tree' | 'manual';
    orientation?: TreeOrientation;
    nodeGapPx?: number;
    rankGapPx?: number;
    compactLeafGridColumns?: number;
    enableSwimlanes?: boolean;
    swimlanes?: CanvasSwimlane[];
    rollupFieldKey?: string;
    rollupLabelPrefix?: string;
  };
  interaction?: {
    allowPan?: boolean;
    allowZoom?: boolean;
    minZoom?: number;
    maxZoom?: number;
    allowNodeDrag?: boolean;
    allowConnect?: boolean;
    allowCycles?: boolean;
    allowReparent?: boolean;
    allowSubtreeCollapse?: boolean;
    allowEdgeSpliceInsert?: boolean;
    enableLineageHighlight?: boolean;
    enableSearchJump?: boolean;
  };
  chrome?: {
    backdrop?: 'dots' | 'lines' | 'cross' | 'none';
    showMinimap?: boolean;
    showControls?: boolean;
    showBreadcrumbs?: boolean;
    allowOutlinerFlip?: boolean;
    allowExports?: Array<'png' | 'svg' | 'json'>;
    edgeStyle?: CanvasEdgeStyle;
    canvasEdgeThreshold?: number;
  };
  nodeTypes?: Record<
    string,
    {
      component?: string;
      inspectorSchema?: FormSchema;
      ports?: CanvasPortSchema[];
    }
  >;
  executionSteps?: CanvasExecutionStep[];
}

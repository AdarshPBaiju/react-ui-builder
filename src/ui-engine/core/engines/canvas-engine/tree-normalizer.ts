import type {
  CanvasEdge,
  CanvasNode,
  CanvasSchema,
  TreeDataNode,
} from '../../schemas/canvas.schema';

export interface NormalizedCanvasGraph<TData = Record<string, unknown>> {
  nodes: Array<CanvasNode<TData>>;
  edges: CanvasEdge[];
  rootIds: string[];
  childrenByParent: Record<string, string[]>;
  parentById: Record<string, string | null>;
}

const DEFAULT_NODE_W = 204;
const DEFAULT_NODE_H = 74;

/**
 * Normalizes graph, tree-nested, or tree-flat inputs into one canonical nodes/edges + parent/child index.
 */
export function normalizeCanvasSource<TData = Record<string, unknown>>(
  schema: CanvasSchema<TData>
): NormalizedCanvasGraph<TData> {
  const nodes: Array<CanvasNode<TData>> = [];
  const edges: CanvasEdge[] = [];
  const childrenByParent: Record<string, string[]> = {};
  const parentById: Record<string, string | null> = {};

  if (schema.source.kind === 'graph') {
    for (const raw of schema.source.nodes) {
      nodes.push({
        width: DEFAULT_NODE_W,
        height: DEFAULT_NODE_H,
        ...raw,
      });
      parentById[raw.id] = raw.parentId ?? null;
      if (raw.parentId) {
        childrenByParent[raw.parentId] = childrenByParent[raw.parentId] ?? [];
        childrenByParent[raw.parentId].push(raw.id);
      }
    }
    for (const e of schema.source.edges) {
      edges.push({ ...e });
      if (parentById[e.target] === undefined || parentById[e.target] === null) {
        parentById[e.target] = e.source;
        childrenByParent[e.source] = childrenByParent[e.source] ?? [];
        if (!childrenByParent[e.source].includes(e.target)) {
          childrenByParent[e.source].push(e.target);
        }
      }
    }
  } else if (schema.source.kind === 'tree-nested') {
    const childKey = schema.source.childrenKey ?? 'children';
    const walk = (item: TreeDataNode<TData> & Record<string, unknown>, parentId: string | null, depth: number) => {
      nodes.push({
        id: item.id,
        label: item.label,
        subtitle: item.subtitle,
        status: item.status,
        rollupMetric: item.metricValue,
        avatarText: item.avatarText,
        color: item.color,
        parentId,
        x: depth * 260,
        y: nodes.length * 96,
        width: DEFAULT_NODE_W,
        height: DEFAULT_NODE_H,
        data: item.data,
      });
      parentById[item.id] = parentId;
      if (parentId) {
        childrenByParent[parentId] = childrenByParent[parentId] ?? [];
        childrenByParent[parentId].push(item.id);
        edges.push({ id: `edge_${parentId}_${item.id}`, source: parentId, target: item.id });
      }
      const kids = item[childKey] as Array<TreeDataNode<TData> & Record<string, unknown>> | undefined;
      if (Array.isArray(kids)) {
        for (const k of kids) walk(k, item.id, depth + 1);
      }
    };
    for (const r of schema.source.roots) {
      walk(r as TreeDataNode<TData> & Record<string, unknown>, null, 0);
    }
  } else {
    const { items, idKey, parentIdKey, labelKey = 'label' } = schema.source;
    for (const row of items) {
      const id = String(row[idKey]);
      const pRaw = row[parentIdKey];
      const parentId = pRaw === null || pRaw === undefined || pRaw === '' ? null : String(pRaw);
      nodes.push({
        id,
        label: String(row[labelKey] ?? id),
        subtitle: typeof row.subtitle === 'string' ? row.subtitle : undefined,
        parentId,
        x: 0,
        y: nodes.length * 96,
        width: DEFAULT_NODE_W,
        height: DEFAULT_NODE_H,
        data: row as TData,
      });
      parentById[id] = parentId;
      if (parentId) {
        childrenByParent[parentId] = childrenByParent[parentId] ?? [];
        childrenByParent[parentId].push(id);
        edges.push({ id: `edge_${parentId}_${id}`, source: parentId, target: id });
      }
    }
  }

  const rootIds = nodes.filter((n) => !parentById[n.id]).map((n) => n.id);
  const out = { nodes, edges, rootIds, childrenByParent, parentById };

  if (schema.layout?.rollupFieldKey) {
    computeBottomUpRollups(out, schema.layout.rollupFieldKey, schema.layout.rollupLabelPrefix);
  }
  return out;
}

/** Resolves full ancestor trail from root -> active node for lineage spotlight & breadcrumbs. */
export function resolveAncestorsLineage(
  nodeId: string | null,
  parentById: Record<string, string | null>
): string[] {
  if (!nodeId) return [];
  const trail: string[] = [];
  const seen = new Set<string>();
  let cur: string | null | undefined = nodeId;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    trail.unshift(cur);
    cur = parentById[cur];
  }
  return trail;
}

/** Counts total descendants for collapsed (+N) badges without cycles. */
export function countDescendants(
  nodeId: string,
  childrenByParent: Record<string, string[]>
): number {
  let count = 0;
  const seen = new Set<string>([nodeId]);
  const stack = [...(childrenByParent[nodeId] ?? [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    count += 1;
    for (const child of childrenByParent[id] ?? []) stack.push(child);
  }
  return count;
}

/** Bottom-up metric aggregation (e.g. total headcount or rolled-up BOM budget) using exact integer rounding. */
export function computeBottomUpRollups<TData>(
  graph: NormalizedCanvasGraph<TData>,
  metricFieldKey: string,
  labelPrefix = ''
): Record<string, number> {
  const byId = new Map<string, CanvasNode<TData>>();
  for (const n of graph.nodes) byId.set(n.id, n);

  const memo = new Map<string, number>();
  const visiting = new Set<string>();

  const sumSubtree = (id: string): number => {
    if (memo.has(id)) return memo.get(id)!;
    if (visiting.has(id)) return 0;
    visiting.add(id);

    const node = byId.get(id);
    const dataObj = node?.data as Record<string, unknown> | undefined;
    const ownRaw = dataObj?.[metricFieldKey] ?? node?.rollupMetric ?? 0;
    const ownVal = Number.isFinite(Number(ownRaw)) ? Number(ownRaw) : 0;

    let total = ownVal;
    for (const cId of graph.childrenByParent[id] ?? []) {
      total += sumSubtree(cId);
    }
    visiting.delete(id);
    memo.set(id, total);
    if (node) {
      node.rollupMetric = total;
      node.rollupBadge = `${labelPrefix}${total}`;
    }
    return total;
  };

  for (const n of graph.nodes) sumSubtree(n.id);
  const res: Record<string, number> = {};
  memo.forEach((v, k) => {
    res[k] = v;
  });
  return res;
}

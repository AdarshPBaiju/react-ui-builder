import type { CanvasEdge, CanvasNode } from '../../schemas/canvas.schema';

export interface ConnectionValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateCanvasConnection(params: {
  sourceId: string;
  targetId: string;
  sourcePortId?: string;
  targetPortId?: string;
  nodes: ReadonlyArray<CanvasNode<any>>;
  edges: readonly CanvasEdge[];
  allowCycles?: boolean;
}): ConnectionValidationResult {
  const { sourceId, targetId, sourcePortId, targetPortId, nodes, edges, allowCycles = false } = params;

  if (sourceId === targetId) {
    return { valid: false, reason: 'Cannot connect a node to itself.' };
  }

  const srcNode = nodes.find((n) => n.id === sourceId);
  const tgtNode = nodes.find((n) => n.id === targetId);
  if (!srcNode || !tgtNode) {
    return { valid: false, reason: 'Source or target node does not exist.' };
  }

  if (sourcePortId && srcNode.ports) {
    const p = srcNode.ports.find((x) => x.id === sourcePortId);
    if (p && p.kind === 'in') {
      return { valid: false, reason: 'Connection must start from an output port.' };
    }
    if (p?.maxConnections !== undefined) {
      const existing = edges.filter(
        (e) => e.source === sourceId && e.sourcePortId === sourcePortId
      ).length;
      if (existing >= p.maxConnections) {
        return { valid: false, reason: `Port ${p.label ?? p.id} reached max connections.` };
      }
    }
  }

  if (targetPortId && tgtNode.ports) {
    const p = tgtNode.ports.find((x) => x.id === targetPortId);
    if (p && p.kind === 'out') {
      return { valid: false, reason: 'Connection must terminate on an input port.' };
    }
  }

  const duplicate = edges.some(
    (e) =>
      e.source === sourceId &&
      e.target === targetId &&
      e.sourcePortId === sourcePortId &&
      e.targetPortId === targetPortId
  );
  if (duplicate) {
    return { valid: false, reason: 'Connection already exists.' };
  }

  if (!allowCycles) {
    // Check if targetId can already reach sourceId (adding source -> target would create a cycle)
    const adj = new Map<string, string[]>();
    nodes.forEach((n) => adj.set(n.id, []));
    edges.forEach((e) => adj.get(e.source)?.push(e.target));

    const stack = [targetId];
    const visited = new Set<string>();
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (cur === sourceId) {
        return { valid: false, reason: 'Cycle detected: cycles are disabled.' };
      }
      if (visited.has(cur)) continue;
      visited.add(cur);
      for (const nxt of adj.get(cur) ?? []) stack.push(nxt);
    }
  }

  return { valid: true };
}

export function validateTreeReparent(params: {
  nodeId: string;
  newParentId: string | null;
  parentById: Record<string, string | null>;
}): ConnectionValidationResult {
  const { nodeId, newParentId, parentById } = params;
  if (newParentId === nodeId) {
    return { valid: false, reason: 'Cannot reparent a node to itself.' };
  }
  if (!newParentId) return { valid: true };

  // Walk upward from newParentId: if we encounter nodeId, reparenting creates a cycle
  const seen = new Set<string>();
  let cur: string | null | undefined = newParentId;
  while (cur && !seen.has(cur)) {
    if (cur === nodeId) {
      return { valid: false, reason: 'Cannot move a parent node inside its own descendant subtree.' };
    }
    seen.add(cur);
    cur = parentById[cur];
  }
  return { valid: true };
}

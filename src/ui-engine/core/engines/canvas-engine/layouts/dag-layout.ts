import type { CanvasEdge, CanvasNode, CanvasSwimlane } from '../../../schemas/canvas.schema';

export interface DagLayoutOptions {
  nodeGapPx?: number;
  rankGapPx?: number;
  swimlanes?: CanvasSwimlane[];
}

export function computeDagLayout<TData>(
  nodes: ReadonlyArray<CanvasNode<TData>>,
  edges: readonly CanvasEdge[],
  options: DagLayoutOptions = {}
): Record<string, { x: number; y: number }> {
  const nodeGap = options.nodeGapPx ?? 48;
  const rankGap = options.rankGapPx ?? 240;

  const inDegree = new Map<string, number>();
  const adj = new Map<string, string[]>();
  for (const n of nodes) {
    inDegree.set(n.id, 0);
    adj.set(n.id, []);
  }
  for (const e of edges) {
    if (inDegree.has(e.target) && adj.has(e.source)) {
      inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
      adj.get(e.source)!.push(e.target);
    }
  }

  const rank = new Map<string, number>();
  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) {
      queue.push(id);
      rank.set(id, 0);
    }
  }

  const visited = new Set<string>();
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const curRank = rank.get(cur) ?? 0;
    for (const nxt of adj.get(cur) ?? []) {
      rank.set(nxt, Math.max(rank.get(nxt) ?? 0, curRank + 1));
      queue.push(nxt);
    }
  }

  // Place disconnected or cyclic nodes safely
  for (const n of nodes) {
    if (!rank.has(n.id)) rank.set(n.id, 0);
  }

  const laneIdxById = new Map<string, number>();
  options.swimlanes?.forEach((lane, i) => laneIdxById.set(lane.id, i));

  const perRankCounter = new Map<number, number>();
  const coords: Record<string, { x: number; y: number }> = {};

  for (const n of nodes) {
    const r = rank.get(n.id) ?? 0;
    const laneIdx = n.laneId ? laneIdxById.get(n.laneId) : undefined;
    const slot = perRankCounter.get(r) ?? 0;
    perRankCounter.set(r, slot + 1);

    coords[n.id] = {
      x: 48 + r * rankGap,
      y: laneIdx !== undefined ? 64 + laneIdx * 170 + (slot % 2) * 28 : 48 + slot * (74 + nodeGap),
    };
  }

  return coords;
}

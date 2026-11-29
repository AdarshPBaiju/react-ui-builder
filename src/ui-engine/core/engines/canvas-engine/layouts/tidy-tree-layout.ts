import type { CanvasNode, TreeOrientation } from '../../../schemas/canvas.schema';

export interface TidyTreeLayoutOptions {
  orientation?: TreeOrientation;
  nodeGapPx?: number;
  rankGapPx?: number;
  compactLeafGridColumns?: number;
  collapsedIds?: ReadonlySet<string>;
}

/**
 * Pure-TS Tidy Tree Layout:
 * Supports top-down, bottom-up, left-right, and radial orientations,
 * plus Compact Leaf-Grid Packing when direct child leaves exceed threshold.
 */
export function computeTidyTreeLayout<TData>(
  nodes: ReadonlyArray<CanvasNode<TData>>,
  rootIds: readonly string[],
  childrenByParent: Record<string, string[]>,
  options: TidyTreeLayoutOptions = {}
): Record<string, { x: number; y: number; hidden: boolean }> {
  const orientation = options.orientation ?? 'top-down';
  const nodeGap = options.nodeGapPx ?? 36;
  const rankGap = options.rankGapPx ?? 116;
  const leafGridCols = Math.max(1, options.compactLeafGridColumns ?? 2);
  const collapsed = options.collapsedIds ?? new Set<string>();

  const byId = new Map<string, CanvasNode<TData>>();
  for (const n of nodes) byId.set(n.id, n);

  const positions: Record<string, { x: number; y: number; hidden: boolean }> = {};
  for (const n of nodes) {
    positions[n.id] = { x: n.x, y: n.y, hidden: true };
  }

  const visited = new Set<string>();
  const defaultW = 204;
  const defaultH = 74;

  if (orientation === 'radial') {
    const placeRadial = (id: string, depth: number, angleStart: number, angleEnd: number) => {
      if (visited.has(id)) return;
      visited.add(id);
      const midAngle = (angleStart + angleEnd) / 2;
      const radius = depth * (defaultW + 40);
      positions[id] = {
        x: Math.round(480 + Math.cos(midAngle) * radius),
        y: Math.round(320 + Math.sin(midAngle) * radius),
        hidden: false,
      };
      if (collapsed.has(id)) return;
      const kids = (childrenByParent[id] ?? []).filter((cid) => !visited.has(cid));
      if (kids.length === 0) return;
      const slice = (angleEnd - angleStart) / kids.length;
      kids.forEach((cid, i) => placeRadial(cid, depth + 1, angleStart + i * slice, angleStart + (i + 1) * slice));
    };
    const rootSlice = (Math.PI * 2) / Math.max(1, rootIds.length);
    rootIds.forEach((rid, i) => placeRadial(rid, 0, i * rootSlice, (i + 1) * rootSlice));
    return positions;
  }

  // Compute canonical subtree coordinates in (breadthCursor, depth) then map to orientation
  let nextLeafCursor = 40;
  const rawCoords = new Map<string, { breadth: number; depth: number }>();

  const placeSubtree = (id: string, depth: number): number => {
    if (visited.has(id)) return nextLeafCursor;
    visited.add(id);

    const n = byId.get(id);
    const w = n?.width ?? defaultW;
    const h = n?.height ?? defaultH;
    const stride = (orientation === 'left-right' ? h : w) + nodeGap;

    const kids = collapsed.has(id)
      ? []
      : (childrenByParent[id] ?? []).filter((c) => byId.has(c) && !visited.has(c));

    if (kids.length === 0) {
      const b = nextLeafCursor;
      nextLeafCursor += stride;
      rawCoords.set(id, { breadth: b, depth });
      return b;
    }

    // Smart Compact Leaf-Grid Packing when all children are leaves & count >= 4
    const allKidsAreLeaves =
      leafGridCols > 1 &&
      kids.length >= 4 &&
      kids.every((cid) => (childrenByParent[cid]?.length ?? 0) === 0 || collapsed.has(cid));

    if (allKidsAreLeaves) {
      const startBreadth = nextLeafCursor;
      const cols = Math.min(leafGridCols, kids.length);
      kids.forEach((cid, idx) => {
        visited.add(cid);
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        rawCoords.set(cid, {
          breadth: startBreadth + col * stride,
          depth: depth + 1 + row * 0.85,
        });
      });
      nextLeafCursor = startBreadth + cols * stride;
      const center = startBreadth + ((cols - 1) * stride) / 2;
      rawCoords.set(id, { breadth: center, depth });
      return center;
    }

    const childCenters = kids.map((cid) => placeSubtree(cid, depth + 1));
    const minC = Math.min(...childCenters);
    const maxC = Math.max(...childCenters);
    const center = (minC + maxC) / 2;
    rawCoords.set(id, { breadth: center, depth });
    return center;
  };

  for (const rid of rootIds) {
    placeSubtree(rid, 0);
  }

  let maxDepth = 0;
  for (const c of rawCoords.values()) {
    if (c.depth > maxDepth) maxDepth = c.depth;
  }

  const rankStride = (orientation === 'left-right' ? defaultW : defaultH) + rankGap;

  for (const [id, c] of rawCoords.entries()) {
    if (orientation === 'left-right') {
      positions[id] = {
        x: Math.round(40 + c.depth * rankStride),
        y: Math.round(c.breadth),
        hidden: false,
      };
    } else if (orientation === 'bottom-up') {
      positions[id] = {
        x: Math.round(c.breadth),
        y: Math.round(40 + (maxDepth - c.depth) * rankStride),
        hidden: false,
      };
    } else {
      // top-down
      positions[id] = {
        x: Math.round(c.breadth),
        y: Math.round(40 + c.depth * rankStride),
        hidden: false,
      };
    }
  }

  return positions;
}

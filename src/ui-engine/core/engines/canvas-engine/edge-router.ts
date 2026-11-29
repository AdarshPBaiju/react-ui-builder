import type { CanvasEdgeStyle } from '../../schemas/canvas.schema';

export interface EdgePoint {
  x: number;
  y: number;
}

export interface RoutedEdgeGeometry {
  pathD: string;
  midX: number;
  midY: number;
}

export function computeEdgePath(
  src: EdgePoint,
  tgt: EdgePoint,
  style: CanvasEdgeStyle = 'bezier'
): RoutedEdgeGeometry {
  const midX = Math.round((src.x + tgt.x) / 2);
  const midY = Math.round((src.y + tgt.y) / 2);

  if (style === 'straight') {
    return { pathD: `M ${src.x} ${src.y} L ${tgt.x} ${tgt.y}`, midX, midY };
  }

  if (style === 'orthogonal' || style === 'smooth-step') {
    const dx = Math.abs(tgt.x - src.x);
    const dy = Math.abs(tgt.y - src.y);
    if (dy >= dx) {
      return {
        pathD: `M ${src.x} ${src.y} L ${src.x} ${midY} L ${tgt.x} ${midY} L ${tgt.x} ${tgt.y}`,
        midX,
        midY,
      };
    }
    return {
      pathD: `M ${src.x} ${src.y} L ${midX} ${src.y} L ${midX} ${tgt.y} L ${tgt.x} ${tgt.y}`,
      midX,
      midY,
    };
  }

  // Default cubic bezier oriented horizontally or vertically depending on dominant delta
  const dx = Math.abs(tgt.x - src.x);
  const dy = Math.abs(tgt.y - src.y);
  if (dx >= dy) {
    const cOff = Math.max(40, dx * 0.45);
    return {
      pathD: `M ${src.x} ${src.y} C ${src.x + cOff} ${src.y}, ${tgt.x - cOff} ${tgt.y}, ${tgt.x} ${tgt.y}`,
      midX,
      midY,
    };
  }
  const cOff = Math.max(40, dy * 0.45);
  return {
    pathD: `M ${src.x} ${src.y} C ${src.x} ${src.y + cOff}, ${tgt.x} ${tgt.y - cOff}, ${tgt.x} ${tgt.y}`,
    midX,
    midY,
  };
}

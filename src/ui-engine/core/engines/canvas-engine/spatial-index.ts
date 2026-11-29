import type { CanvasNode } from '../../schemas/canvas.schema';

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapGuide {
  axis: 'x' | 'y';
  position: number;
}

export function rectsIntersect(a: BoundingBox, b: BoundingBox): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

/**
 * Spatial index for fast viewport frustum culling, marquee selection, and 8px/sibling snap guides.
 */
export class SpatialQuadIndex {
  private boxes = new Map<string, BoundingBox>();

  rebuild(nodes: ReadonlyArray<CanvasNode<any>>): void {
    this.boxes.clear();
    for (const n of nodes) {
      this.boxes.set(n.id, {
        x: n.x,
        y: n.y,
        width: n.width ?? 204,
        height: n.height ?? 74,
      });
    }
  }

  queryRect(rect: BoundingBox, overscanPx = 200): string[] {
    const expanded: BoundingBox = {
      x: rect.x - overscanPx,
      y: rect.y - overscanPx,
      width: rect.width + overscanPx * 2,
      height: rect.height + overscanPx * 2,
    };
    const hits: string[] = [];
    for (const [id, box] of this.boxes.entries()) {
      if (rectsIntersect(expanded, box)) hits.push(id);
    }
    return hits;
  }

  snapCoordinates(
    draggingId: string,
    rawX: number,
    rawY: number,
    gridPx = 8,
    siblingSnapThreshold = 6
  ): { x: number; y: number; guides: SnapGuide[] } {
    let x = Math.round(rawX / gridPx) * gridPx;
    let y = Math.round(rawY / gridPx) * gridPx;
    const guides: SnapGuide[] = [];

    for (const [id, box] of this.boxes.entries()) {
      if (id === draggingId) continue;
      if (Math.abs(box.x - rawX) <= siblingSnapThreshold) {
        x = box.x;
        guides.push({ axis: 'x', position: box.x });
      }
      if (Math.abs(box.y - rawY) <= siblingSnapThreshold) {
        y = box.y;
        guides.push({ axis: 'y', position: box.y });
      }
    }

    return { x, y, guides };
  }
}

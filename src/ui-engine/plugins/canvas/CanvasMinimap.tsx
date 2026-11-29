import React from 'react';
import type { CanvasNode } from '../../core/schemas/canvas.schema';

export interface CanvasMinimapProps {
  nodes: ReadonlyArray<CanvasNode<any>>;
  selectedNodeId: string | null;
  onJumpToNode: (node: CanvasNode<any>) => void;
}

export const CanvasMinimap: React.FC<CanvasMinimapProps> = ({
  nodes,
  selectedNodeId,
  onJumpToNode,
}) => {
  if (nodes.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + (n.width ?? 204));
    maxY = Math.max(maxY, n.y + (n.height ?? 74));
  }

  const spanX = Math.max(100, maxX - minX);
  const spanY = Math.max(100, maxY - minY);
  const boxW = 148;
  const boxH = 92;

  return (
    <div
      aria-label="Canvas mini-map"
      className="absolute bottom-3 right-3 z-20 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-strong)] bg-[var(--uie-bg-surface)]/92 backdrop-blur-sm shadow-md p-1.5"
    >
      <svg width={boxW} height={boxH} viewBox={`0 0 ${boxW} ${boxH}`}>
        {nodes.map((n) => {
          const rx = ((n.x - minX) / spanX) * (boxW - 14);
          const ry = ((n.y - minY) / spanY) * (boxH - 10);
          const rw = Math.max(6, ((n.width ?? 204) / spanX) * (boxW - 14));
          const rh = Math.max(4, ((n.height ?? 74) / spanY) * (boxH - 10));
          const isSel = n.id === selectedNodeId;
          return (
            <rect
              key={n.id}
              x={rx + 4}
              y={ry + 3}
              width={rw}
              height={rh}
              rx={2}
              onClick={() => onJumpToNode(n)}
              className="cursor-pointer"
              fill={isSel ? 'var(--uie-accent-primary)' : 'var(--uie-border-strong)'}
              opacity={isSel ? 1 : 0.65}
            />
          );
        })}
      </svg>
    </div>
  );
};

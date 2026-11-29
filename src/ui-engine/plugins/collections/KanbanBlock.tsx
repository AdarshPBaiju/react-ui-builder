import React, { useState } from 'react';
import { Badge } from '../../react/primitives/BadgeAvatar';

export interface KanbanCardItem {
  id: string;
  title: string;
  columnId: string;
  subtitle?: string;
  tag?: string;
}

export const KanbanBlock: React.FC<{
  columns: Array<{ id: string; title: string }>;
  items: KanbanCardItem[];
  onMoveCard?: (cardId: string, toColumnId: string) => void;
}> = ({ columns, items: initialItems, onMoveCard }) => {
  const [items, setItems] = useState(initialItems);
  const [dragId, setDragId] = useState<string | null>(null);

  const moveTo = (cardId: string, colId: string) => {
    setItems((prev) => prev.map((c) => (c.id === cardId ? { ...c, columnId: colId } : c)));
    onMoveCard?.(cardId, colId);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
      {columns.map((col) => {
        const colCards = items.filter((i) => i.columnId === col.id);
        return (
          <div
            key={col.id}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragId) {
                moveTo(dragId, col.id);
                setDragId(null);
              }
            }}
            className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] space-y-2 min-h-[220px]"
          >
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--uie-text-primary)]">
              <span>{col.title}</span>
              <Badge tone="neutral">{colCards.length}</Badge>
            </div>
            <div className="space-y-2">
              {colCards.map((card) => (
                <div
                  key={card.id}
                  draggable
                  onDragStart={() => setDragId(card.id)}
                  className="p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-sm)] cursor-grab space-y-1 text-xs"
                >
                  <div className="font-semibold text-[var(--uie-text-primary)]">{card.title}</div>
                  {card.subtitle && <div className="text-[var(--uie-text-secondary)]">{card.subtitle}</div>}
                  {card.tag && <Badge tone="primary">{card.tag}</Badge>}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export default KanbanBlock;

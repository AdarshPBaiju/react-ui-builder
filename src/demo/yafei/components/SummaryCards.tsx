import { EngineButton } from '../../../ui-engine/react/primitives/Button';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';

export interface SummaryCardItem<T extends string> {
  id: T;
  label: string;
  value: string;
  meta: string;
}

export function SummaryCards<T extends string>({
  items,
  activeId,
  onSelect,
}: {
  items: SummaryCardItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
      {items.map((k) => (
        <EngineButton
          key={k.id}
          onClick={() => onSelect(k.id)}
          className={`text-left rounded-[var(--uie-radius-md)] transition-all ${
            activeId === k.id ? 'ring-2 ring-[var(--uie-accent-primary)]' : ''
          }`}
        >
          <Card>
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
              {k.label}
            </div>
            <div className="text-2xl font-extrabold font-mono text-[var(--uie-text-primary)] mt-1">{k.value}</div>
            <div className="text-[11px] text-[var(--uie-text-secondary)] mt-1.5">{k.meta}</div>
          </Card>
        </EngineButton>
      ))}
    </div>
  );
}

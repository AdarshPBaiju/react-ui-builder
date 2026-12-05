import React, { useState } from 'react';
import { Calendar, CalendarCheck, CalendarDays, KanbanSquare, Sparkles } from 'lucide-react';
import { KanbanBlock } from '../../../ui-engine/plugins/collections/KanbanBlock';
import { CalendarBlock } from '../../../ui-engine/plugins/calendar/CalendarBlock';
import { ShowcaseCalendarPreview } from './ShowcaseCalendarPreview';
import { BookingScheduler } from '../../../ui-engine/plugins/calendar/BookingScheduler';
import { StudioPage } from '../../../ui-engine/studio/StudioPage';
import { DataTableBlock } from '../../../ui-engine/react/table/DataTableBlock';
import { EngineButton } from '../../../ui-engine/react/primitives/Button';
import { useToast } from '../../../ui-engine/react/overlays/ToastCenter';
import {
  SHOWCASE_BOOKING_DEPARTMENTS,
  SHOWCASE_BOOKING_RESOURCES,
  SHOWCASE_BOOKING_SUBJECTS,
  SHOWCASE_CALENDAR_EVENTS,
  SHOWCASE_CALENDAR_RESOURCES,
  SHOWCASE_ERP_ORDER_FORM,
  SHOWCASE_KANBAN_COLUMNS,
  SHOWCASE_KANBAN_ITEMS,
  SHOWCASE_LEDGER_TABLE_SCHEMA,
} from '../showcase.data';

export const ShowcasePluginsStudioView: React.FC = () => {
  const { pushToast } = useToast();
  const [panel, setPanel] = useState<'ops' | 'monthly' | 'booking' | 'studio' | 'table-height'>('ops');

  return (
    <div className="space-y-4">
      <div className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <EngineButton
            aria-pressed={panel === 'table-height'}
            onClick={() => setPanel('table-height')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${panel === 'table-height' ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]' : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'}`}
          >Screen-aware table height</EngineButton>
          <EngineButton
            aria-pressed={panel === 'ops'}
            onClick={() => setPanel('ops')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
              panel === 'ops'
                ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
            }`}
          >
            <KanbanSquare className="w-3.5 h-3.5" /> Kanban &amp; Resource Timeline
          </EngineButton>
          <EngineButton
            aria-pressed={panel === 'monthly'}
            onClick={() => setPanel('monthly')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
              panel === 'monthly'
                ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" /> Advanced Monthly Calendar · Full Preview
          </EngineButton>
          <EngineButton
            aria-pressed={panel === 'booking'}
            onClick={() => setPanel('booking')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
              panel === 'booking'
                ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" /> Multi-Resource BookingScheduler
          </EngineButton>
          <EngineButton
            aria-pressed={panel === 'studio'}
            onClick={() => setPanel('studio')}
            className={`px-3 py-1.5 rounded font-semibold inline-flex items-center gap-1.5 ${
              panel === 'studio'
                ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-primary)]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Embedded Schema Studio
          </EngineButton>
        </div>

        <span className="text-[var(--uie-text-muted)]">
          Lazy plugins + visual Schema Studio with form/table preview &amp; TS export
        </span>
      </div>

      {panel === 'ops' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-[var(--uie-text-primary)] flex items-center gap-1.5">
              <KanbanSquare className="w-4 h-4 text-[var(--uie-accent-primary)]" /> CAPA Remediation Pipeline (Kanban)
            </h3>
            <KanbanBlock
              columns={SHOWCASE_KANBAN_COLUMNS}
              items={SHOWCASE_KANBAN_ITEMS}
              onMoveCard={(cardId, toColumnId) =>
                pushToast({
                  tone: 'info',
                  title: 'Card transitioned',
                  description: `${cardId} moved to stage "${toColumnId}".`,
                })
              }
            />
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-[var(--uie-text-primary)] flex items-center gap-1.5">
              <CalendarDays className="w-4 h-4 text-[var(--uie-accent-primary)]" /> Multi-Resource Audit &amp; OT Scheduler
            </h3>
            <CalendarBlock
              events={SHOWCASE_CALENDAR_EVENTS}
              resources={SHOWCASE_CALENDAR_RESOURCES}
              onCreateEvent={(slot) =>
                pushToast({
                  tone: 'success',
                  title: 'Calendar slot scheduled',
                  description: `${slot.date} at ${slot.startHour}:00 (${slot.resourceId}).`,
                })
              }
            />
          </div>
        </div>
      )}

      {panel === 'monthly' && <ShowcaseCalendarPreview />}

      {panel === 'table-height' && <section className="space-y-3" aria-label="Table height preview">
        <div><h3 className="text-sm font-semibold">Configurable table height</h3><p className="text-xs text-[var(--uie-text-secondary)]">Switch between row-fit sizing and the available screen area. The table body scrolls independently and keeps its header visible.</p></div>
        <DataTableBlock schema={SHOWCASE_LEDGER_TABLE_SCHEMA} allowHeightModeSwitch minHeight={280} maxHeight={720} viewportOffset={40} stateSync="state" />
      </section>}

      {panel === 'booking' && (
        <BookingScheduler
          title="Enterprise Clinical & Suite Resource Booking"
          subjects={SHOWCASE_BOOKING_SUBJECTS}
          departments={SHOWCASE_BOOKING_DEPARTMENTS}
          resources={SHOWCASE_BOOKING_RESOURCES}
          initialDate="2026-11-29"
          onSubmit={(payload) =>
            pushToast({
              tone: 'success',
              title: 'Resource Slot Booked',
              description: `${payload.subject.name} • ${payload.resource.name} on ${payload.date} (${payload.slot.label})`,
            })
          }
        />
      )}

      {panel === 'studio' && (
        <StudioPage
          initialSchema={SHOWCASE_ERP_ORDER_FORM}
          initialTableSchema={SHOWCASE_LEDGER_TABLE_SCHEMA as any}
          initialMode="form"
          onSaveSchema={async (saved) => {
            pushToast({
              tone: 'success',
              title: 'Schema saved from embedded Studio',
              description: `${saved.title} (${saved.id}) validated and persisted.`,
            });
          }}
        />
      )}
    </div>
  );
};

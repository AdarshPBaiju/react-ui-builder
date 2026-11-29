import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { generateDataVisPalette } from '../../core/engines/color-engine/cvd-palettes';
import { useUIControl } from '../../react/providers/UIControlProvider';
import { Button, EngineButton, IconButton } from '../../react/primitives/Button';
import { SegmentedControl } from '../../react/primitives/NavigationPrimitives';
import { Badge } from '../../react/primitives/BadgeAvatar';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startHour: number;
  durationHours: number;
  resourceId: string;
}

export interface CalendarResource {
  id: string;
  name: string;
}

export const CalendarBlock: React.FC<{
  events: CalendarEvent[];
  resources: CalendarResource[];
  onCreateEvent?: (slot: { date: string; startHour: number; resourceId: string }) => void;
  onMoveEvent?: (eventId: string, nextDate: string) => void;
}> = ({ events: initialEvents, resources, onCreateEvent, onMoveEvent }) => {
  const { resolved } = useUIControl();
  const [view, setView] = useState<'week' | 'month' | 'resource-timeline' | 'agenda'>(
    resolved.calendar.defaultView === 'day' ? 'week' : resolved.calendar.defaultView
  );
  const [events, setEvents] = useState<CalendarEvent[]>(initialEvents);
  const [visibleResources, setVisibleResources] = useState<Set<string>>(
    new Set(resources.map((r) => r.id))
  );
  const [weekOffset, setWeekOffset] = useState(0);

  const palette = useMemo(
    () => generateDataVisPalette(resources.length, resolved.theme.cvdSafeMode),
    [resources.length, resolved.theme.cvdSafeMode]
  );

  const colorForResource = (resId: string) => {
    const idx = Math.max(0, resources.findIndex((r) => r.id === resId));
    return palette[idx] ?? '#4f46e5';
  };

  const days = useMemo(() => {
    const base = new Date(Date.UTC(2026, 10, 23 + weekOffset * 7));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base.getTime() + i * 86400000);
      return d.toISOString().slice(0, 10);
    });
  }, [weekOffset]);

  const filteredEvents = events.filter((e) => visibleResources.has(e.resourceId));

  const addQuick = (date: string, resourceId: string) => {
    const created: CalendarEvent = {
      id: `ev_${Date.now()}`,
      title: 'Scheduled Consult',
      date,
      startHour: 10,
      durationHours: 1,
      resourceId,
    };
    setEvents((prev) => [...prev, created]);
    onCreateEvent?.({ date, startHour: 10, resourceId });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <IconButton
            ariaLabel="Previous range"
            size="xs"
            variant="outline"
            intent="neutral"
            icon={<ChevronLeft className="w-3.5 h-3.5" />}
            onClick={() => setWeekOffset((w) => w - 1)}
          />
          <Button size="xs" variant="soft" intent="neutral" onClick={() => setWeekOffset(0)}>
            Today
          </Button>
          <IconButton
            ariaLabel="Next range"
            size="xs"
            variant="outline"
            intent="neutral"
            icon={<ChevronRight className="w-3.5 h-3.5" />}
            onClick={() => setWeekOffset((w) => w + 1)}
          />
          <span className="text-xs font-mono text-[var(--uie-text-secondary)]">
            {days[0]} → {days[6]}
          </span>
        </div>

        <SegmentedControl
          value={view}
          onChange={(v) => setView(v as any)}
          options={[
            { label: 'Week', value: 'week' },
            { label: 'Resources', value: 'resource-timeline' },
            { label: 'Month', value: 'month' },
            { label: 'Agenda', value: 'agenda' },
          ]}
        />
      </div>

      {/* Resource Visibility Chooser */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <span className="text-[var(--uie-text-muted)] mr-1">Resources:</span>
        {resources.map((res) => {
          const active = visibleResources.has(res.id);
          const color = colorForResource(res.id);
          return (
            <EngineButton
              key={res.id}
              type="button"
              onClick={() => {
                setVisibleResources((prev) => {
                  const next = new Set(prev);
                  if (next.has(res.id)) next.delete(res.id);
                  else next.add(res.id);
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs cursor-pointer ${
                active
                  ? 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)]'
                  : 'opacity-45 border-transparent bg-[var(--uie-bg-subtle)]'
              }`}
            >
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
              <span>{res.name}</span>
            </EngineButton>
          );
        })}
      </div>

      {view === 'agenda' ? (
        <div className="space-y-1.5">
          {filteredEvents.map((ev) => (
            <div
              key={ev.id}
              className="flex items-center justify-between p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] text-xs"
              style={{ borderLeftWidth: 4, borderLeftColor: colorForResource(ev.resourceId) }}
            >
              <div>
                <div className="font-semibold text-[var(--uie-text-primary)]">{ev.title}</div>
                <div className="text-[var(--uie-text-muted)]">
                  {ev.date} · {ev.startHour}:00 ({ev.durationHours}h)
                </div>
              </div>
              <Badge tone="neutral">{resources.find((r) => r.id === ev.resourceId)?.name}</Badge>
            </div>
          ))}
        </div>
      ) : view === 'resource-timeline' ? (
        <div className="overflow-x-auto border border-[var(--uie-border-default)] rounded-[var(--uie-radius-md)]">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-[var(--uie-bg-subtle)] border-b border-[var(--uie-border-default)]">
                <th className="p-2 text-left">Resource</th>
                {days.map((d) => (
                  <th key={d} className="p-2 text-center font-mono">
                    {d.slice(5)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resources
                .filter((r) => visibleResources.has(r.id))
                .map((res) => (
                  <tr key={res.id} className="border-b border-[var(--uie-border-subtle)]">
                    <td className="p-2 font-medium whitespace-nowrap">{res.name}</td>
                    {days.map((d) => {
                      const dayEvs = filteredEvents.filter((e) => e.resourceId === res.id && e.date === d);
                      return (
                        <td
                          key={d}
                          className="p-1.5 min-w-[110px] align-top hover:bg-[var(--uie-bg-hover)]/40 cursor-pointer"
                          onClick={() => dayEvs.length === 0 && addQuick(d, res.id)}
                        >
                          {dayEvs.map((ev) => (
                            <div
                              key={ev.id}
                              draggable
                              onDragEnd={() => onMoveEvent?.(ev.id, d)}
                              className="p-1.5 mb-1 rounded text-[11px] font-medium text-white"
                              style={{ backgroundColor: colorForResource(res.id) }}
                            >
                              {ev.title} ({ev.startHour}:00)
                            </div>
                          ))}
                        </td>
                      );
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
          {days.map((d) => {
            const dayEvs = filteredEvents.filter((e) => e.date === d);
            return (
              <div
                key={d}
                className="min-h-[120px] p-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-[var(--uie-text-secondary)]">
                  <span>{d.slice(5)}</span>
                  <EngineButton
                    type="button"
                    aria-label={`Add event on ${d}`}
                    onClick={() => addQuick(d, resources[0]?.id ?? 'r1')}
                    className="p-0.5 rounded hover:bg-[var(--uie-bg-hover)] cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                  </EngineButton>
                </div>
                {dayEvs.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-1.5 rounded text-[11px] font-medium border-l-2 bg-[var(--uie-bg-subtle)]"
                    style={{ borderLeftColor: colorForResource(ev.resourceId) }}
                  >
                    {ev.title} · {ev.startHour}h
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default CalendarBlock;

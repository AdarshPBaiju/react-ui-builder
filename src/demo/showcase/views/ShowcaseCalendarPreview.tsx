import React, { useCallback, useMemo, useState } from 'react';
import { CalendarDays, RotateCcw, Trash2 } from 'lucide-react';
import { AdvancedScheduleCalendar, type ScheduleCalendarEvent, type ScheduleCalendarView } from '../../../ui-engine/plugins/calendar/AdvancedScheduleCalendar';
import { Button } from '../../../ui-engine/react/primitives/Button';
import { EngineCheckbox } from '../../../ui-engine/react/primitives/EngineInput';
import { StyledSelect } from '../../../ui-engine/react/primitives/StyledSelect';
import { useToast } from '../../../ui-engine/react/overlays/ToastCenter';

const ANCHOR = '2026-12-05';
const PEOPLE = ['Amanda Parker', 'Anthony Chen', 'Ashley Williams', 'Daniel Reyes', 'Emma Wilson', 'Noah Patel'];
type Scenario = 'normal' | 'busy' | 'empty';
type Range = { start: string; end: string; view: ScheduleCalendarView };
function buildEvents(scenario: Scenario): ScheduleCalendarEvent[] {
  if (scenario === 'empty') return [];
  const count = scenario === 'busy' ? 100 : 4;
  const events: ScheduleCalendarEvent[] = [];
  for (let day = 1; day <= 31; day++) {
    const date = `2026-12-${String(day).padStart(2, '0')}`;
    for (let person = 0; person < count; person++) {
      const off = new Date(`${date}T00:00:00Z`).getUTCDay() === 0;
      const evening = person % 2 === 1;
      events.push({
        id: `shift-${day}-${person}`, date,
        title: `${PEOPLE[person % PEOPLE.length]}${person >= PEOPLE.length ? ` (${person + 1})` : ''}`,
        subtitle: person % 3 ? 'Operations team' : 'Customer support',
        slotLabel: off ? 'Weekly off' : evening ? '16:00–00:00' : '08:00–16:00',
        tone: off ? 'neutral' : evening ? 'info' : 'success',
        category: off ? 'Weekly off' : evening ? 'Evening shift' : 'Morning shift',
      });
    }
  }
  events.push(
    { id: 'rotation', date: '2026-12-07', endDate: '2026-12-12', title: 'Support rotation', subtitle: 'Shared service team, six-day assignment', slotLabel: '09:00–17:00', category: 'Rotation', tone: 'primary' },
    { id: 'holiday', date: '2026-12-25', title: 'Christmas', subtitle: 'Holiday coverage applies', category: 'Holiday', tone: 'warning' },
    { id: 'year-end', date: '2026-12-30', endDate: '2027-01-02', title: 'Year-end coverage', subtitle: 'Assignment across month and year boundaries', category: 'Rotation', tone: 'warning' },
  );
  return events;
}

export const ShowcaseCalendarPreview: React.FC = () => {
  const { pushToast } = useToast();
  const [scenario, setScenario] = useState<Scenario>('normal');
  const [style, setStyle] = useState('people');
  const [customDates, setCustomDates] = useState(true);
  const [limit, setLimit] = useState('3');
  const [readOnly, setReadOnly] = useState(false);
  const [revision, setRevision] = useState(0);
  const [added, setAdded] = useState<ScheduleCalendarEvent[]>([]);
  const [removed, setRemoved] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<ScheduleCalendarEvent | null>(null);
  const [range, setRange] = useState<Range | null>(null);
  const sample = useMemo(() => buildEvents(scenario), [scenario]);
  const events = useMemo(() => [...sample, ...added].filter(event => !removed.has(event.id)), [sample, added, removed]);
  const onRangeChange = useCallback((next: Range) => setRange(next), []);
  const reset = () => { setAdded([]); setRemoved(new Set()); setSelected(null); setRevision(v => v + 1); };
  const addEvent = (date: string) => {
    const event: ScheduleCalendarEvent = { id: `custom-${crypto.randomUUID()}`, date, title: 'New coverage shift', subtitle: 'Added in this preview session', slotLabel: '12:00–20:00', category: 'Coverage', tone: 'primary' };
    setAdded(current => [...current, event]);
    setSelected(event);
    pushToast({ tone: 'success', title: 'Sample shift added', description: `Coverage scheduled for ${date}.` });
  };
  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h3 className="flex items-center gap-2 text-base font-semibold text-[var(--uie-text-primary)]"><CalendarDays className="h-5 w-5 text-[var(--uie-accent-primary)]" />Calendar capability preview</h3><p className="mt-1 max-w-3xl text-sm text-[var(--uie-text-secondary)]">Explore five views, shift categories, multi-day rotations, holidays and busy-date pagination. All data is illustrative; changes stay in this preview.</p></div>
      <Button variant="outline" intent="neutral" leftIcon={<RotateCcw size={14} />} onClick={() => { setScenario('normal'); setStyle('people'); setCustomDates(true); setLimit('3'); setReadOnly(false); reset(); }}>Reset preview</Button>
    </div>
    <div className="flex flex-wrap items-end gap-4 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-4">
      <div className="min-w-44 space-y-1.5"><span id="calendar-dataset-label" className="text-xs font-medium">Sample dataset</span><StyledSelect ariaLabelledBy="calendar-dataset-label" value={scenario} onChange={value => { setScenario(value as Scenario); reset(); }} options={[{ value: 'normal', label: 'Team schedule', description: 'Four shifts per date, rotations and holidays' }, { value: 'busy', label: '100 shifts per date', description: 'Test capped previews and paged details' }, { value: 'empty', label: 'Empty calendar', description: 'Try empty states and add a sample shift' }]} /></div>
      <div className="min-w-40 space-y-1.5"><span id="calendar-style-label" className="text-xs font-medium">Event presentation</span><StyledSelect ariaLabelledBy="calendar-style-label" value={style} onChange={setStyle} options={[{ value: 'people', label: 'Custom people' }, { value: 'default', label: 'Default details' }, { value: 'category', label: 'Custom category' }]} /></div>
      <div className="min-w-36 space-y-1.5"><span id="calendar-limit-label" className="text-xs font-medium">Events per date</span><StyledSelect ariaLabelledBy="calendar-limit-label" value={limit} onChange={setLimit} options={['1', '3', '5'].map(value => ({ value, label: `${value} visible events` }))} /></div>
      <div className="flex flex-wrap items-center gap-4 pb-2"><EngineCheckbox checked={customDates} onChange={setCustomDates} label="Custom date cells" /><EngineCheckbox checked={readOnly} onChange={setReadOnly} label="Read-only preview" /></div>
    </div>
    <div className="flex flex-wrap justify-between gap-2 text-xs text-[var(--uie-text-secondary)]"><span role="status">{events.length.toLocaleString()} sample events loaded</span><span>{range ? `${range.start} to ${range.end} (${range.view})` : 'Loading visible range'}</span></div>
    <AdvancedScheduleCalendar
      key={`${scenario}-${revision}`}
      events={events}
      initialAnchorDate={ANCHOR}
      initialView="month"
      maxEventsPerDay={Number(limit)}
      className="sc-showcase"
      onRangeChange={onRangeChange}
      onSelectEvent={readOnly ? undefined : setSelected}
      onSelectDateForBooking={readOnly ? undefined : addEvent}
      getDateClassName={customDates ? date => date === '2026-12-25' ? 'sc-holiday' : '' : undefined}
      renderDate={customDates ? ({ date, events: dailyEvents }) => <div className="mb-2 flex min-h-4 flex-wrap items-center gap-1 text-[10px] text-[var(--uie-text-secondary)]">{date === '2026-12-25' ? <span className="font-semibold text-[var(--uie-text-primary)]">Christmas coverage</span> : new Date(`${date}T00:00:00Z`).getUTCDay() === 0 ? <span>Weekly rest day</span> : dailyEvents.some(event => event.endDate) ? <span>Rotation in progress</span> : <span>{dailyEvents.length ? 'Team assignments' : 'Available for scheduling'}</span>}</div> : undefined}
      renderEvent={style === 'default' ? undefined : (event, { date, compact }) => <>
        {style === 'people' ? <div className="flex min-w-0 items-center gap-2"><span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--uie-bg-surface)] text-[10px] font-semibold">{event.title.split(' ').slice(0, 2).map(part => part[0]).join('')}</span><strong>{event.title}</strong></div> : <><small>{event.category}</small><strong>{event.title}</strong></>}
        {!compact && <span>{event.slotLabel ?? 'All day'}{event.subtitle ? ` — ${event.subtitle}` : ''}</span>}
        {event.endDate && <small>{date === event.date ? 'Starts today' : date === event.endDate ? 'Ends today' : 'Continues'} through {event.endDate}</small>}
      </>}
    />
    {selected && !readOnly && <section aria-label="Selected calendar event" className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-4"><div><h4 className="text-sm font-semibold">{selected.title}</h4><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">{selected.date}{selected.endDate ? ` to ${selected.endDate}` : ''} / {selected.slotLabel ?? 'All day'} / {selected.category}</p><p className="mt-1 text-xs text-[var(--uie-text-secondary)]">{selected.subtitle}</p></div><Button variant="outline" intent="danger" leftIcon={<Trash2 size={14} />} onClick={() => { setRemoved(current => new Set([...current, selected.id])); setSelected(null); }}>Remove sample event</Button></section>}
    <p className="text-xs text-[var(--uie-text-secondary)]">Use Customize calendar for compact events and Monday-first weeks. Select a date for details, + more for all shifts, or + to add a sample coverage shift. Year overview months open their full calendar.</p>
  </div>;
};

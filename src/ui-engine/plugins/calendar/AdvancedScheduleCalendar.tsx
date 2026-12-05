import React, { memo, useDeferredValue, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Search, SlidersHorizontal, Maximize2, Minimize2, X } from 'lucide-react';
import type { BadgeTone } from '../../react/primitives/BadgeAvatar';
import { useI18n } from '../../react/hooks/useI18n';
import { EngineButton } from '../../react/primitives/Button';
import { EngineInput, EngineCheckbox } from '../../react/primitives/EngineInput';
import { StyledSelect } from '../../react/primitives/StyledSelect';
import './schedule-calendar.css';

export type ScheduleCalendarView = 'day' | 'week' | 'month' | 'year' | 'agenda';
export interface ScheduleCalendarEvent {
  id: string;
  title: string;
  subtitle?: string;
  date: string;
  /** Inclusive end date for shifts that span several days. */
  endDate?: string;
  slotLabel?: string;
  tone?: BadgeTone;
  category?: string;
}
export interface ScheduleDateContext {
  date: string;
  events: readonly ScheduleCalendarEvent[];
  isToday: boolean;
  inMonth: boolean;
  openDetails: () => void;
}
export interface AdvancedScheduleCalendarProps {
  events: ScheduleCalendarEvent[];
  initialAnchorDate?: string;
  initialView?: ScheduleCalendarView;
  weekStartsOn?: 0 | 1;
  maxEventsPerDay?: number;
  className?: string;
  renderEvent?: (event: ScheduleCalendarEvent, context: { date: string; compact: boolean }) => React.ReactNode;
  /** Optional extra content within each date, without replacing accessible date controls. */
  renderDate?: (context: ScheduleDateContext) => React.ReactNode;
  getDateClassName?: (date: string) => string;
  onSelectEvent?: (event: ScheduleCalendarEvent) => void;
  onSelectDateForBooking?: (dateIso: string) => void;
  onRangeChange?: (range: { start: string; end: string; view: ScheduleCalendarView }) => void;
}
const DAY = 86400000;
const EMPTY: ScheduleCalendarEvent[] = [];
const VIEWS: ScheduleCalendarView[] = ['day', 'week', 'month', 'year', 'agenda'];
const iso = (date: Date) => date.toISOString().slice(0, 10);
function parse(value: string): Date {
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || iso(date) !== value) throw new Error(`Invalid calendar date: ${value}`);
  return date;
}
const add = (date: string, days: number) => iso(new Date(parse(date).getTime() + days * DAY));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function slotMinutes(label = '') {
  const match = label.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!match) return Infinity;
  return (match[3] ? Number(match[1]) % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0) : Number(match[1])) * 60 + Number(match[2]);
}

/** Index only the visible range. Long-running events never expand into an unbounded date map. */
export function indexScheduleEvents(events: ScheduleCalendarEvent[], start: string, end: string) {
  const map = new Map<string, ScheduleCalendarEvent[]>();
  for (const event of events) {
    if (event.date > end || (event.endDate ?? event.date) < start) continue;
    const first = event.date < start ? start : event.date;
    const last = (event.endDate ?? event.date) > end ? end : (event.endDate ?? event.date);
    for (let date = first; date <= last; date = add(date, 1)) {
      const list = map.get(date);
      if (list) list.push(event); else map.set(date, [event]);
    }
  }
  for (const list of map.values()) list.sort((a, b) => slotMinutes(a.slotLabel) - slotMinutes(b.slotLabel) || a.title.localeCompare(b.title));
  return map;
}

const EventItem = memo(function EventItem({ event, date, compact, renderEvent, onSelectEvent }: {
  event: ScheduleCalendarEvent; date: string; compact: boolean;
  renderEvent?: AdvancedScheduleCalendarProps['renderEvent']; onSelectEvent?: AdvancedScheduleCalendarProps['onSelectEvent'];
}) {
  const content = renderEvent?.(event, { date, compact }) ?? <><strong>{event.title}</strong>{event.slotLabel && <span>{event.slotLabel}</span>}{!compact && event.subtitle && <span>{event.subtitle}</span>}{event.endDate && event.endDate !== event.date && <small>{event.date === date ? 'Starts today' : event.endDate === date ? 'Ends today' : 'Continues'}</small>}</>;
  return onSelectEvent ? <EngineButton type="button" className={`sc-event sc-tone-${event.tone ?? 'primary'}`} onClick={() => onSelectEvent(event)}>{content}</EngineButton> : <div className={`sc-event sc-tone-${event.tone ?? 'primary'}`}>{content}</div>;
});

export const AdvancedScheduleCalendar: React.FC<AdvancedScheduleCalendarProps> = ({
  events, initialAnchorDate, initialView = 'week', weekStartsOn = 0, maxEventsPerDay = 3,
  className = '', renderEvent, renderDate, getDateClassName, onSelectEvent, onSelectDateForBooking, onRangeChange,
}) => {
  const { intlLocale } = useI18n();
  const calendarRef = useRef<HTMLElement>(null);
  const [fitScreen, setFitScreen] = useState(false);
  useLayoutEffect(() => {
    const root = calendarRef.current;
    if (!root) return;
    let frame = 0;
    const measure = () => {
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const top = root.getBoundingClientRect().top;
      // Offscreen calendars keep a useful initial size; visible calendars use their actual space.
      const visibleTop = Math.max(0, Math.min(top, viewportHeight * 0.35));
      const available = Math.max(240, viewportHeight - visibleTop - 16);
      let host = root.parentElement;
      while (host && !/(auto|scroll)/.test(getComputedStyle(host).overflowY)) host = host.parentElement;
      const fitTop = host ? Math.max(0, host.getBoundingClientRect().top) + 12 : window.innerWidth <= 600 ? 112 : 12;
      root.style.setProperty('--sc-fit-height', `${Math.max(240, Math.round(viewportHeight - fitTop - 16))}px`);
      root.style.setProperty('--sc-available-height', `${Math.round(available)}px`);
    };
    const schedule = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(measure); };
    measure();
    const observer = new ResizeObserver(schedule);
    if (root.parentElement) observer.observe(root.parentElement);
    window.addEventListener('resize', schedule);
    window.addEventListener('scroll', schedule, true);
    window.visualViewport?.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      window.visualViewport?.removeEventListener('resize', schedule);
    };
  }, []);
  const [anchor, setAnchor] = useState(() => initialAnchorDate ?? today());
  const [view, setView] = useState(initialView);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [category, setCategory] = useState('');
  const [compact, setCompact] = useState(false);
  const [settings, setSettings] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [monday, setMonday] = useState(weekStartsOn === 1);
  const pageSize = 30;
  const limit = Math.max(1, Math.floor(maxEventsPerDay) || 3);
  const previewLimit = fitScreen && view === 'month' ? 1 : limit;
  const actualToday = today();
  const format = (date: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(intlLocale, { ...options, timeZone: 'UTC' }).format(parse(date));
  const range = useMemo(() => {
    const d = parse(anchor); const y = d.getUTCFullYear(); const m = d.getUTCMonth();
    if (view === 'year') return { start: `${y}-01-01`, end: `${y}-12-31` };
    if (view === 'day') return { start: anchor, end: anchor };
    if (view === 'week') { const start = add(anchor, -((d.getUTCDay() - (monday ? 1 : 0) + 7) % 7)); return { start, end: add(start, 6) }; }
    const first = iso(new Date(Date.UTC(y, m, 1))); const last = iso(new Date(Date.UTC(y, m + 1, 0)));
    if (view === 'agenda') return { start: first, end: last };
    const start = add(first, -((parse(first).getUTCDay() - (monday ? 1 : 0) + 7) % 7));
    return { start, end: add(last, 6 - ((parse(last).getUTCDay() - (monday ? 1 : 0) + 7) % 7)) };
  }, [anchor, view, monday]);
  React.useEffect(() => { onRangeChange?.({ ...range, view }); }, [range, view, onRangeChange]);
  const categories = useMemo(() => [...new Set(events.flatMap(e => e.category ? [e.category] : []))].sort(), [events]);
  const filtered = useMemo(() => {
    const q = deferredQuery.trim().toLocaleLowerCase();
    return events.filter(e => (!category || e.category === category) && (!q || `${e.title} ${e.subtitle ?? ''} ${e.slotLabel ?? ''} ${e.category ?? ''}`.toLocaleLowerCase().includes(q)));
  }, [events, deferredQuery, category]);
  const indexed = useMemo(() => indexScheduleEvents(filtered, range.start, range.end), [filtered, range]);
  const dates = useMemo(() => Array.from({ length: Math.round((parse(range.end).getTime() - parse(range.start).getTime()) / DAY) + 1 }, (_, i) => add(range.start, i)), [range]);
  const openDate = (date: string) => { setSelected(date); setPage(0); };
  const selectedEvents = selected ? indexed.get(selected) ?? EMPTY : EMPTY;
  const activePage = Math.min(page, Math.max(0, Math.ceil(selectedEvents.length / pageSize) - 1));
  const changeRange = (delta: number) => {
    const d = parse(anchor);
    setSelected(null);
    setAnchor(view === 'day' || view === 'week' ? add(anchor, delta * (view === 'week' ? 7 : 1)) : iso(new Date(Date.UTC(d.getUTCFullYear() + (view === 'year' ? delta : 0), d.getUTCMonth() + (view === 'year' ? 0 : delta), 1))));
  };
  const title = view === 'year' ? anchor.slice(0, 4) : view === 'week' ? `${format(range.start, { month: 'short', day: 'numeric', year: 'numeric' })} – ${format(range.end, { month: 'short', day: 'numeric', year: 'numeric' })}` : format(anchor, { month: 'long', year: 'numeric', ...(view === 'day' ? { day: 'numeric' } : {}) });
  return <section ref={calendarRef} className={`sc-calendar ${fitScreen ? 'sc-fit-screen' : ''} ${compact ? 'sc-compact' : ''} ${className}`} aria-label="Schedule calendar">
    <header className="sc-header"><div className="sc-heading"><CalendarDays size={21} /><h2 aria-live="polite">{title}</h2></div><div className="sc-actions"><EngineButton type="button" aria-label={fitScreen ? 'Restore calendar size' : 'Fit calendar to screen'} aria-pressed={fitScreen} onClick={() => { setFitScreen(!fitScreen); if (!fitScreen) requestAnimationFrame(() => calendarRef.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' })); }}>{fitScreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</EngineButton><EngineButton type="button" aria-label="Previous period" onClick={() => changeRange(-1)}><ChevronLeft size={16} /></EngineButton><EngineButton type="button" onClick={() => { setAnchor(actualToday); setSelected(null); }}>Today</EngineButton><EngineButton type="button" aria-label="Next period" onClick={() => changeRange(1)}><ChevronRight size={16} /></EngineButton><StyledSelect className="sc-view-select" ariaLabel="Calendar view" value={view} onChange={value => { setView(value as ScheduleCalendarView); setSelected(null); }} options={VIEWS.map(v => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }))} /><EngineButton type="button" aria-label="Customize calendar" aria-expanded={settings} onClick={() => setSettings(!settings)}><SlidersHorizontal size={16} /></EngineButton></div></header>
    <div className="sc-toolbar"><EngineInput wrapperClassName="sc-search" leadingIcon={<Search size={16} />} clearable onClear={() => setQuery('')} aria-label="Search calendar" placeholder="Search people, shifts or events…" value={query} onChange={e => setQuery(e.target.value)} />{categories.length > 0 && <StyledSelect className="sc-category-select" ariaLabel="Filter category" value={category} onChange={value => { setCategory(value); setPage(0); }} options={[{ value: '', label: 'All categories' }, ...categories.map(c => ({ value: c, label: c }))]} />}<span className="sc-summary" role="status">{new Set([...indexed.values()].flat().map(e => e.id)).size} events in view</span></div>
    {settings && <div className="sc-settings"><EngineCheckbox checked={compact} onChange={setCompact} label="Compact events" /><EngineCheckbox checked={monday} onChange={checked => { setMonday(checked); setSelected(null); }} label="Start week on Monday" /></div>}
    <div className={`sc-body ${selected ? 'sc-with-details' : ''}`}><div className="sc-main">
      {view === 'year' ? <div className="sc-year">{Array.from({ length: 12 }, (_, m) => {
        const month = `${anchor.slice(0, 4)}-${String(m + 1).padStart(2, '0')}`;
        const count = new Set([...indexed.entries()].filter(([date]) => date.startsWith(month)).flatMap(([, list]) => list.map(e => e.id))).size;
        return <EngineButton type="button" key={month} onClick={() => { setAnchor(`${month}-01`); setView('month'); }}><strong>{format(`${month}-01`, { month: 'long' })}</strong><span>{count} events</span><div className="sc-mini-month" aria-hidden="true">{Array.from({ length: new Date(Date.UTC(Number(anchor.slice(0, 4)), m + 1, 0)).getUTCDate() }, (_, i) => { const date = `${month}-${String(i + 1).padStart(2, '0')}`; return <span key={date} className={indexed.has(date) ? 'sc-busy' : ''}>{i + 1}</span>; })}</div></EngineButton>;
      })}</div> : view === 'agenda' ? <div className="sc-agenda">{dates.filter(d => indexed.has(d)).map(date => <div className="sc-agenda-day" key={date}><EngineButton type="button" onClick={() => openDate(date)}>{format(date, { weekday: 'short', month: 'short', day: 'numeric' })}<small>{indexed.get(date)!.length} events</small></EngineButton><div>{indexed.get(date)!.slice(0, limit).map(event => <EventItem key={event.id} {...{ event, date, compact, renderEvent, onSelectEvent }} />)}{indexed.get(date)!.length > limit && <EngineButton type="button" className="sc-more" onClick={() => openDate(date)}>+{indexed.get(date)!.length - limit} more</EngineButton>}</div></div>)}{indexed.size === 0 && <p className="sc-empty">No events match this month. Try another search or category.</p>}</div> : <div className="sc-scroll" tabIndex={0} role="region" aria-label="Scrollable calendar dates"><div className={`sc-grid sc-view-${view}`} style={{ '--sc-week-rows': Math.ceil(dates.length / 7) } as React.CSSProperties}>
        {view !== 'day' && Array.from({ length: 7 }, (_, i) => <div className="sc-weekday" key={i}>{format(add('2026-11-01', i + (monday ? 1 : 0)), { weekday: 'short' })}</div>)}
        {dates.map(date => {
          const dayEvents = indexed.get(date) ?? EMPTY;
          const inMonth = date.slice(0, 7) === anchor.slice(0, 7);
          return <article key={date} className={`sc-date ${inMonth ? '' : 'sc-outside'} ${date === actualToday ? 'sc-today' : ''} ${date === selected ? 'sc-selected' : ''} ${getDateClassName?.(date) ?? ''}`} aria-label={format(date, { dateStyle: 'full' })}>
            <div className="sc-date-head"><EngineButton type="button" onClick={() => openDate(date)} aria-label={`View events on ${date}`} aria-pressed={selected === date}><time dateTime={date}>{parse(date).getUTCDate()}</time></EngineButton><span>{dayEvents.length > 0 ? `${dayEvents.length} events` : ''}</span>{onSelectDateForBooking && <EngineButton type="button" aria-label={`Book on ${date}`} onClick={() => onSelectDateForBooking(date)}><Plus size={14} /></EngineButton>}</div>
            <div className="sc-date-custom">{renderDate?.({ date, events: dayEvents, isToday: date === actualToday, inMonth, openDetails: () => openDate(date) })}</div>{dayEvents.length > 0 && <EngineButton className="sc-mobile-count" aria-label={`${dayEvents.length} events on ${date}`} onClick={() => openDate(date)}>{dayEvents.length}</EngineButton>}
            <div className="sc-event-list">{dayEvents.slice(0, previewLimit).map(event => <EventItem key={event.id} {...{ event, date, compact, renderEvent, onSelectEvent }} />)}{dayEvents.length > previewLimit && <EngineButton type="button" className="sc-more" onClick={() => openDate(date)}>+{dayEvents.length - previewLimit} more</EngineButton>}{!dayEvents.length && view !== 'month' && <p className="sc-empty">No events scheduled</p>}</div>
          </article>;
        })}
      </div></div>}
    </div>{selected && <aside className="sc-details" aria-label={`Events on ${selected}`}><div className="sc-detail-header"><h3>{format(selected, { weekday: 'long', month: 'short', day: 'numeric' })}</h3><EngineButton type="button" aria-label="Close date details" onClick={() => setSelected(null)}><X size={18} /></EngineButton></div><p>{selectedEvents.length} events scheduled</p>{onSelectDateForBooking && <EngineButton type="button" className="sc-book" onClick={() => onSelectDateForBooking(selected)}><Plus size={15} /> Add event</EngineButton>}<div className="sc-detail-events">{selectedEvents.slice(activePage * pageSize, (activePage + 1) * pageSize).map(event => <EventItem key={event.id} event={event} date={selected} compact={false} {...{ renderEvent, onSelectEvent }} />)}{!selectedEvents.length && <p className="sc-empty">No events for this date.</p>}</div>{selectedEvents.length > pageSize && <div className="sc-pagination"><EngineButton type="button" disabled={activePage === 0} onClick={() => setPage(activePage - 1)}>Previous</EngineButton><span>{activePage + 1} / {Math.ceil(selectedEvents.length / pageSize)}</span><EngineButton type="button" disabled={(activePage + 1) * pageSize >= selectedEvents.length} onClick={() => setPage(activePage + 1)}>Next</EngineButton></div>}</aside>}</div>
  </section>;
};
export default AdvancedScheduleCalendar;





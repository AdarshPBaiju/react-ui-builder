import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, Plus } from 'lucide-react';
import { useI18n } from '../../react/hooks/useI18n';
import { Badge, type BadgeTone } from '../../react/primitives/BadgeAvatar';
import { EngineButton } from '../../react/primitives/Button';

export interface ScheduleCalendarEvent {
  id: string;
  title: string;
  subtitle?: string;
  date: string; // YYYY-MM-DD
  slotLabel?: string;
  tone?: BadgeTone;
}

export interface AdvancedScheduleCalendarProps {
  events: ScheduleCalendarEvent[];
  initialAnchorDate?: string; // YYYY-MM-DD
  onSelectEvent?: (event: ScheduleCalendarEvent) => void;
  onSelectDateForBooking?: (dateIso: string) => void;
}

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function parseSlotStartMinutes(slotLabel?: string): number {
  if (!slotLabel) return 9999;
  const m = slotLabel.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return 9999;
  let hh = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'PM') hh += 12;
  return hh * 60 + Number(m[2]);
}

const TONE_BORDER: Record<BadgeTone, string> = {
  primary: 'border-l-[var(--uie-accent-primary)]',
  success: 'border-l-[var(--uie-success)]',
  warning: 'border-l-[var(--uie-warning)]',
  danger: 'border-l-[var(--uie-danger)]',
  info: 'border-l-[var(--uie-info)]',
  neutral: 'border-l-[var(--uie-border-strong)]',
};

/**
 * Production-grade Schedule Calendar supporting chronological Week columns, Month grid with
 * expandable overflow + booking triggers, and Year heatmap density overview.
 */
export const AdvancedScheduleCalendar: React.FC<AdvancedScheduleCalendarProps> = ({
  events,
  initialAnchorDate = '2026-11-26',
  onSelectEvent,
  onSelectDateForBooking,
}) => {
  const { t } = useI18n();
  const [scale, setScale] = useState<'week' | 'month' | 'year'>('week');
  const [anchorIso, setAnchorIso] = useState(initialAnchorDate);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(() => new Set());

  const anchorDate = useMemo(() => {
    const [y, m, d] = anchorIso.split('-').map(Number);
    return new Date(Date.UTC(y || 2026, (m || 11) - 1, d || 26));
  }, [anchorIso]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, ScheduleCalendarEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date);
      if (list) list.push(ev);
      else map.set(ev.date, [ev]);
    }
    for (const list of map.values()) {
      list.sort((a, b) => parseSlotStartMinutes(a.slotLabel) - parseSlotStartMinutes(b.slotLabel));
    }
    return map;
  }, [events]);

  const weekDays = useMemo(() => {
    const dow = anchorDate.getUTCDay();
    const start = new Date(anchorDate.getTime() - dow * 86400000);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start.getTime() + i * 86400000);
      return {
        iso: toIsoDate(d),
        dayName: WEEKDAYS[d.getUTCDay()],
        shortDate: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`,
      };
    });
  }, [anchorDate]);

  const monthCells = useMemo(() => {
    const y = anchorDate.getUTCFullYear();
    const m = anchorDate.getUTCMonth();
    const firstDow = new Date(Date.UTC(y, m, 1)).getUTCDay();
    const daysInM = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const cells: Array<{ iso: string; day: number; inMonth: boolean }> = [];
    for (let i = 0; i < firstDow; i++) {
      cells.push({ iso: `pad-prev-${i}`, day: 0, inMonth: false });
    }
    for (let d = 1; d <= daysInM; d++) {
      cells.push({ iso: `${y}-${pad2(m + 1)}-${pad2(d)}`, day: d, inMonth: true });
    }
    return cells;
  }, [anchorDate]);

  const shiftRange = (delta: -1 | 1) => {
    if (scale === 'week') {
      setAnchorIso(toIsoDate(new Date(anchorDate.getTime() + delta * 7 * 86400000)));
    } else if (scale === 'month') {
      setAnchorIso(toIsoDate(new Date(Date.UTC(anchorDate.getUTCFullYear(), anchorDate.getUTCMonth() + delta, 1))));
    } else {
      setAnchorIso(toIsoDate(new Date(Date.UTC(anchorDate.getUTCFullYear() + delta, anchorDate.getUTCMonth(), 1))));
    }
  };

  const toggleDayExpand = (iso: string) => {
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(iso)) next.delete(iso);
      else next.add(iso);
      return next;
    });
  };

  const rangeTitle =
    scale === 'year'
      ? `${anchorDate.getUTCFullYear()} Overview`
      : scale === 'month'
        ? `${MONTHS_FULL[anchorDate.getUTCMonth()]} ${anchorDate.getUTCFullYear()}`
        : `${MONTHS_SHORT[Number(weekDays[0].iso.slice(5, 7)) - 1]} ${Number(weekDays[0].iso.slice(8, 10))} – ${MONTHS_SHORT[Number(weekDays[6].iso.slice(5, 7)) - 1]} ${Number(weekDays[6].iso.slice(8, 10))}, ${anchorDate.getUTCFullYear()}`;

  const yearMonthCounts = useMemo(() => {
    const yearPrefix = `${anchorDate.getUTCFullYear()}-`;
    const byMonth = new Map<string, number>();
    for (const ev of events) {
      if (!ev.date.startsWith(yearPrefix)) continue;
      const key = ev.date.slice(0, 7);
      byMonth.set(key, (byMonth.get(key) ?? 0) + 1);
    }
    const arr = MONTHS_FULL.map((mName, idx) => {
      const prefix = `${yearPrefix}${pad2(idx + 1)}`;
      return {
        mName,
        prefix,
        count: byMonth.get(prefix) ?? 0,
      };
    });
    const max = Math.max(1, ...arr.map((x) => x.count));
    return { items: arr, max };
  }, [anchorDate, events]);

  return (
    <div className="rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] shadow-[var(--uie-shadow-sm)] overflow-hidden">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)]">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] inline-flex items-center justify-center">
            <CalendarIcon className="w-4 h-4" />
          </span>
          <span className="text-sm font-bold text-[var(--uie-text-primary)] tabular-nums">{rangeTitle}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1">
            <EngineButton
              aria-label={t('calendar.prevPeriod')}
              onClick={() => shiftRange(-1)}
              className="h-7 w-7 inline-flex items-center justify-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </EngineButton>
            <EngineButton
              onClick={() => setAnchorIso(initialAnchorDate)}
              className="h-7 px-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-xs font-medium text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]"
            >
              {t('calendar.today')}
            </EngineButton>
            <EngineButton
              aria-label={t('calendar.nextPeriod')}
              onClick={() => shiftRange(1)}
              className="h-7 w-7 inline-flex items-center justify-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)]"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </EngineButton>
          </div>

          <div
            role="tablist"
            aria-label="Calendar scale"
            className="inline-flex items-center rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] p-0.5 gap-0.5 text-xs"
          >
            {(['year', 'month', 'week'] as const).map((mode) => (
              <EngineButton
                key={mode}
                role="tab"
                aria-selected={scale === mode}
                onClick={() => setScale(mode)}
                className={`px-2.5 py-1 rounded-[calc(var(--uie-radius-sm)-2px)] capitalize transition-colors ${
                  scale === mode
                    ? 'bg-[var(--uie-bg-surface)] font-semibold text-[var(--uie-accent-primary)] shadow-xs'
                    : 'text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
                }`}
              >
                {t(`calendar.${mode}`)}
              </EngineButton>
            ))}
          </div>
        </div>
      </div>

      {/* Week 7-Column Grid */}
      {scale === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-[var(--uie-border-subtle)] min-h-[430px]">
          {weekDays.map((day) => {
            const dayEvents = eventsByDate.get(day.iso) ?? [];
            const isToday = day.iso === initialAnchorDate;
            const expanded = expandedDays.has(day.iso);
            const shownEvents = expanded ? dayEvents : dayEvents.slice(0, 5);
            const hiddenCount = dayEvents.length - shownEvents.length;

            return (
              <div
                key={day.iso}
                className={`flex flex-col ${isToday ? 'bg-[var(--uie-accent-soft)]/12' : ''}`}
              >
                <div className="px-2.5 py-2 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/75 flex items-center justify-between text-[11px] font-bold">
                  <div className="inline-flex items-center gap-1.5">
                    <span className={isToday ? 'text-[var(--uie-accent-primary)]' : 'text-[var(--uie-text-secondary)]'}>
                      {day.dayName}
                    </span>
                    <span
                      className={`font-mono tabular-nums px-1.5 py-0.2 rounded ${
                        isToday
                          ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
                          : 'text-[var(--uie-text-muted)]'
                      }`}
                    >
                      {day.shortDate}
                    </span>
                  </div>
                  <div className="inline-flex items-center gap-1">
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-mono tabular-nums text-[var(--uie-text-muted)]">
                        {dayEvents.length}
                      </span>
                    )}
                    {onSelectDateForBooking && (
                      <EngineButton
                        aria-label={`Book on ${day.iso}`}
                        title={`Book on ${day.iso}`}
                        onClick={() => onSelectDateForBooking(day.iso)}
                        className="p-0.5 rounded hover:bg-[var(--uie-bg-hover)] text-[var(--uie-accent-primary)]"
                      >
                        <Plus className="w-3 h-3" />
                      </EngineButton>
                    )}
                  </div>
                </div>
                <div className="p-2 space-y-1.5 flex-1">
                  {dayEvents.length === 0 ? (
                    <div className="text-[10px] text-[var(--uie-text-muted)]/60 py-8 text-center">
                      {t('calendar.noBookings')}
                    </div>
                  ) : (
                    <>
                      {shownEvents.map((ev) => (
                        <EngineButton
                          key={ev.id}
                          onClick={() => onSelectEvent?.(ev)}
                          className={`w-full text-left p-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] border-l-[3px] ${
                            TONE_BORDER[ev.tone ?? 'primary']
                          } bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] shadow-[var(--uie-shadow-sm)] space-y-0.5 transition-colors`}
                        >
                          <div className="text-[11px] font-semibold text-[var(--uie-text-primary)] truncate">
                            {ev.title}
                          </div>
                          {ev.subtitle && (
                            <div className="text-[10px] text-[var(--uie-text-secondary)] truncate">
                              {ev.subtitle}
                            </div>
                          )}
                          {ev.slotLabel && (
                            <div className="inline-flex items-center gap-1 text-[9.5px] font-mono tabular-nums text-[var(--uie-text-muted)]">
                              <Clock className="w-2.5 h-2.5" />
                              <span>{ev.slotLabel}</span>
                            </div>
                          )}
                        </EngineButton>
                      ))}
                      {(hiddenCount > 0 || expanded) && dayEvents.length > 5 && (
                        <EngineButton
                          onClick={() => toggleDayExpand(day.iso)}
                          className="w-full py-1 text-[10px] font-mono font-semibold text-center rounded-[var(--uie-radius-sm)] text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)] transition-colors"
                        >
                          {expanded ? 'Show fewer' : `+${hiddenCount} more bookings`}
                        </EngineButton>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Month Matrix */}
      {scale === 'month' && (
        <div className="p-3">
          <div className="grid grid-cols-7 gap-1.5 text-center mb-1.5">
            {WEEKDAYS.map((w) => (
              <div key={w} className="text-[10px] font-bold text-[var(--uie-text-muted)] py-1">
                {w}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell) => {
              if (!cell.inMonth) return <div key={cell.iso} className="min-h-[84px]" />;
              const dayEvents = eventsByDate.get(cell.iso) ?? [];
              const isToday = cell.iso === initialAnchorDate;
              return (
                <div
                  key={cell.iso}
                  className={`min-h-[84px] p-1.5 rounded-[var(--uie-radius-sm)] border flex flex-col gap-1 group ${
                    isToday
                      ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]/20'
                      : 'border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/35'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="tabular-nums">{cell.day}</span>
                    <div className="inline-flex items-center gap-1">
                      {dayEvents.length > 0 && <Badge tone="primary">{dayEvents.length}</Badge>}
                      {onSelectDateForBooking && (
                        <EngineButton
                          aria-label={`Book on ${cell.iso}`}
                          onClick={() => onSelectDateForBooking(cell.iso)}
                          className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-[var(--uie-bg-hover)] text-[var(--uie-accent-primary)] transition-opacity"
                        >
                          <Plus className="w-3 h-3" />
                        </EngineButton>
                      )}
                    </div>
                  </div>
                  {dayEvents.slice(0, 2).map((ev) => (
                    <EngineButton
                      key={ev.id}
                      onClick={() => onSelectEvent?.(ev)}
                      className={`text-left px-1.5 py-0.5 rounded border-l-2 ${
                        TONE_BORDER[ev.tone ?? 'primary']
                      } bg-[var(--uie-bg-surface)] text-[var(--uie-text-primary)] text-[10px] truncate hover:bg-[var(--uie-accent-soft)]`}
                    >
                      {ev.title}
                    </EngineButton>
                  ))}
                  {dayEvents.length > 2 && (
                    <EngineButton
                      onClick={() => {
                        setAnchorIso(cell.iso);
                        setScale('week');
                      }}
                      className="text-left text-[9.5px] font-mono text-[var(--uie-accent-primary)] hover:underline"
                    >
                      +{dayEvents.length - 2} view week
                    </EngineButton>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Year Density Heatmap */}
      {scale === 'year' && (
        <div className="p-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {yearMonthCounts.items.map((item) => {
            const pct = Math.round((item.count / yearMonthCounts.max) * 100);
            return (
              <EngineButton
                key={item.mName}
                onClick={() => {
                  setAnchorIso(`${item.prefix}-01`);
                  setScale('month');
                }}
                className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:border-[var(--uie-accent-primary)] text-left space-y-2 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--uie-text-primary)]">{item.mName}</span>
                  <span className="text-sm font-extrabold font-mono tabular-nums text-[var(--uie-accent-primary)]">
                    {item.count}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--uie-bg-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--uie-accent-primary)]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="text-[10px] text-[var(--uie-text-muted)]">Scheduled bookings</div>
              </EngineButton>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AdvancedScheduleCalendar;

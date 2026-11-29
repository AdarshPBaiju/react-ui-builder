import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Clock, Globe, X } from 'lucide-react';
import {
  buildCalendarMonthGrid,
  buildTemporalOutputValue,
  formatCalendarDate,
  parseCalendarDate,
  resolveTemporalDisplay,
  type CalendarDate,
  type UtcDisplayMode,
} from '../../../core/engines/temporal-engine/calendar-math';
import {
  applyDateSegmentDigit,
  parseSmartDateInput,
  stepDateSegment,
  type DateSegmentKey,
} from '../../../core/engines/temporal-engine/segment-parser';
import { DEFAULT_RANGE_PRESETS } from '../../../core/engines/temporal-engine/range-presets';
import type { FieldComponentProps } from '../../providers/RegistryProvider';
import { Badge } from '../../primitives/BadgeAvatar';
import { EngineButton } from '../../primitives/Button';
import { EngineInput } from '../../primitives/EngineInput';
import { useUIControl } from '../../providers/UIControlProvider';
import { AnchoredPopover, isInsideFloatingPanel } from '../../primitives/AnchoredPopover';

const WEEKDAYS_SUN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS_MON = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const WEEKDAYS_SAT = ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'];
const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

type CalendarDrillView = 'days' | 'months' | 'years' | 'year-groups';

interface CustomCalendarBodyProps {
  viewYear: number;
  viewMonth: number;
  setViewYear: React.Dispatch<React.SetStateAction<number>>;
  setViewMonth: React.Dispatch<React.SetStateAction<number>>;
  todayRef: CalendarDate;
  weekdayLabels: string[];
  calendarCells: ReturnType<typeof buildCalendarMonthGrid>;
  selectedIso?: string;
  rangeStartIso?: string;
  rangeEndIso?: string;
  minDate?: string;
  maxDate?: string;
  disabledDaysOfWeek?: number[];
  blackoutMap?: Map<string, string>;
  onSelectDate: (cell: { date: CalendarDate; iso: string }) => void;
}

const CustomCalendarBody: React.FC<CustomCalendarBodyProps> = ({
  viewYear,
  viewMonth,
  setViewYear,
  setViewMonth,
  todayRef,
  weekdayLabels,
  calendarCells,
  selectedIso,
  rangeStartIso,
  rangeEndIso,
  minDate,
  maxDate,
  disabledDaysOfWeek,
  blackoutMap,
  onSelectDate,
}) => {
  const [drill, setDrill] = useState<CalendarDrillView>('days');
  const decadeBase = Math.floor(viewYear / 10) * 10;
  const yearsWindow = Array.from({ length: 12 }, (_, i) => decadeBase - 1 + i);
  const centuryBase = Math.floor(viewYear / 100) * 100;
  const decadeGroups = Array.from({ length: 12 }, (_, i) => centuryBase - 10 + i * 10);
  const todayIso = formatCalendarDate(todayRef);

  if (drill === 'year-groups') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--uie-border-subtle)]">
          <EngineButton
            aria-label="Previous century range"
            onClick={() => setViewYear((y) => Math.max(1900, y - 100))}
            className="p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
          >
            <ChevronsLeft className="w-4 h-4" />
          </EngineButton>
          <EngineButton
            aria-label="Back to calendar days"
            onClick={() => setDrill('days')}
            className="px-2.5 py-1 rounded-[var(--uie-radius-pill)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-mono text-xs font-bold"
          >
            {centuryBase} – {centuryBase + 99}
          </EngineButton>
          <EngineButton
            aria-label="Next century range"
            onClick={() => setViewYear((y) => Math.min(2200, y + 100))}
            className="p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
          >
            <ChevronsRight className="w-4 h-4" />
          </EngineButton>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {decadeGroups.map((groupStart) => {
            const groupEnd = groupStart + 9;
            const active = viewYear >= groupStart && viewYear <= groupEnd;
            const isCurrentGroup = todayRef.year >= groupStart && todayRef.year <= groupEnd;
            const disabledGroup = groupStart < 1900 || groupStart > 2200;
            return (
              <EngineButton
                key={groupStart}
                disabled={disabledGroup}
                aria-label={`Year group ${groupStart} to ${groupEnd}`}
                aria-pressed={active}
                onClick={() => {
                  setViewYear(groupStart);
                  setDrill('years');
                }}
                className={`py-2 px-1 rounded-[var(--uie-radius-sm)] font-mono text-[11px] font-semibold transition-all disabled:opacity-35 ${
                  active
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] shadow-sm'
                    : isCurrentGroup
                      ? 'border border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)]'
                      : 'bg-[var(--uie-bg-subtle)]/75 text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
                }`}
              >
                {groupStart}–{String(groupEnd).slice(-2)}
              </EngineButton>
            );
          })}
        </div>
      </div>
    );
  }

  if (drill === 'years') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--uie-border-subtle)]">
          <EngineButton
            aria-label="Previous decade"
            onClick={() => setViewYear((y) => Math.max(1900, y - 10))}
            className="p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
          >
            <ChevronsLeft className="w-4 h-4" />
          </EngineButton>
          <EngineButton
            aria-label="Choose year group"
            onClick={() => setDrill('year-groups')}
            className="px-2.5 py-1 rounded-[var(--uie-radius-pill)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-mono text-xs font-bold hover:opacity-90"
          >
            {decadeBase} – {decadeBase + 9} ▾
          </EngineButton>
          <EngineButton
            aria-label="Next decade"
            onClick={() => setViewYear((y) => Math.min(2200, y + 10))}
            className="p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
          >
            <ChevronsRight className="w-4 h-4" />
          </EngineButton>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {yearsWindow.map((yr) => {
            const active = yr === viewYear;
            const isCurrent = yr === todayRef.year;
            return (
              <EngineButton
                key={yr}
                aria-label={`Year ${yr}`}
                aria-pressed={active}
                onClick={() => {
                  setViewYear(yr);
                  setDrill('months');
                }}
                className={`py-2 rounded-[var(--uie-radius-sm)] font-mono text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] shadow-sm'
                    : isCurrent
                      ? 'border border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)]'
                      : 'bg-[var(--uie-bg-subtle)]/75 text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
                }`}
              >
                {yr}
              </EngineButton>
            );
          })}
        </div>
      </div>
    );
  }

  if (drill === 'months') {
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--uie-border-subtle)]">
          <EngineButton
            aria-label="Previous year"
            onClick={() => setViewYear((y) => Math.max(1900, y - 1))}
            className="p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
          >
            <ChevronLeft className="w-4 h-4" />
          </EngineButton>
          <EngineButton
            aria-label="Choose year"
            onClick={() => setDrill('years')}
            className="px-3 py-1 rounded-[var(--uie-radius-pill)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-mono text-xs font-bold hover:opacity-90"
          >
            {viewYear} ▾
          </EngineButton>
          <EngineButton
            aria-label="Next year"
            onClick={() => setViewYear((y) => Math.min(2200, y + 1))}
            className="p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
          >
            <ChevronRight className="w-4 h-4" />
          </EngineButton>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {MONTH_NAMES.map((mName, idx) => {
            const monthNum = idx + 1;
            const active = monthNum === viewMonth;
            const isCurrent = viewYear === todayRef.year && monthNum === todayRef.month;
            return (
              <EngineButton
                key={mName}
                aria-label={`Month ${mName}`}
                aria-pressed={active}
                onClick={() => {
                  setViewMonth(monthNum);
                  setDrill('days');
                }}
                className={`py-2 px-1 rounded-[var(--uie-radius-sm)] text-xs font-semibold transition-all ${
                  active
                    ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] shadow-sm'
                    : isCurrent
                      ? 'border border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)] hover:bg-[var(--uie-accent-soft)]'
                      : 'bg-[var(--uie-bg-subtle)]/75 text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
                }`}
              >
                {mName.slice(0, 3)}
              </EngineButton>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-1.5 pb-2 border-b border-[var(--uie-border-subtle)]">
        <EngineButton
          aria-label="Previous month"
          onClick={() => {
            if (viewMonth === 1) {
              setViewYear((y) => y - 1);
              setViewMonth(12);
            } else setViewMonth((m) => m - 1);
          }}
          className="p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
        >
          <ChevronLeft className="w-4 h-4" />
        </EngineButton>

        <div className="flex items-center gap-1">
          <EngineButton
            aria-label="Choose month"
            onClick={() => setDrill('months')}
            className="px-2.5 py-1 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-accent-soft)] hover:text-[var(--uie-accent-primary)] text-xs font-bold text-[var(--uie-text-primary)] transition-colors"
          >
            {MONTH_NAMES[viewMonth - 1]}
          </EngineButton>
          <EngineButton
            aria-label="Choose year"
            onClick={() => setDrill('years')}
            className="px-2 py-1 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-accent-soft)] hover:text-[var(--uie-accent-primary)] font-mono text-xs font-bold text-[var(--uie-text-primary)] transition-colors"
          >
            {viewYear}
          </EngineButton>
        </div>

        <EngineButton
          aria-label="Next month"
          onClick={() => {
            if (viewMonth === 12) {
              setViewYear((y) => y + 1);
              setViewMonth(1);
            } else setViewMonth((m) => m + 1);
          }}
          className="p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-secondary)]"
        >
          <ChevronRight className="w-4 h-4" />
        </EngineButton>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
        {weekdayLabels.map((w) => (
          <div key={w}>{w}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {calendarCells.map((cell) => {
          const isEdge =
            cell.iso === selectedIso ||
            (rangeStartIso && cell.iso === rangeStartIso) ||
            (rangeEndIso && cell.iso === rangeEndIso);
          const inSpan = Boolean(
            rangeStartIso && rangeEndIso && cell.iso > rangeStartIso && cell.iso < rangeEndIso
          );
          const isToday = cell.iso === todayIso;
          const blackoutReason = blackoutMap?.get(cell.iso);
          const isDowBlocked = Boolean(disabledDaysOfWeek?.includes(cell.dayOfWeek));
          const isOutOfBounds = Boolean(
            (minDate && cell.iso < minDate) || (maxDate && cell.iso > maxDate)
          );
          const cellDisabled = Boolean(blackoutReason || isDowBlocked || isOutOfBounds);

          return (
            <EngineButton
              key={cell.iso}
              disabled={cellDisabled}
              title={blackoutReason}
              onClick={() => onSelectDate({ date: cell.date, iso: cell.iso })}
              className={`uie-calendar-day h-8 rounded-[var(--uie-radius-sm)] text-xs font-mono transition-all disabled:opacity-35 ${
                isEdge
                  ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-bold shadow-sm'
                  : inSpan
                    ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                    : isToday
                      ? 'border border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)] font-semibold hover:bg-[var(--uie-accent-soft)]'
                      : cell.inMonth
                        ? 'text-[var(--uie-text-primary)] hover:bg-[var(--uie-bg-hover)]'
                        : 'text-[var(--uie-text-muted)]/45 hover:bg-[var(--uie-bg-hover)]'
              }`}
            >
              {cell.date.day}
            </EngineButton>
          );
        })}
      </div>
    </div>
  );
};

export const TemporalSegmentInput: React.FC<
  FieldComponentProps & { variantClass: string; inputId: string; onTogglePopover?: () => void; compact?: boolean }
> = React.memo(({ field, value, onChange, onBlur, disabled, readOnly, hasError, describedById, variantClass, inputId, onTogglePopover, compact = false }) => {
  const { resolved } = useUIControl();
  const rootRef = useRef<HTMLDivElement>(null);
  const digitBufRef = useRef('');

  const isRange = field.type === 'date-range' || field.type === 'datetime-range' || field.type === 'time-range';
  const hasTime = field.type === 'datetime' || field.type === 'datetime-range' || field.type === 'time' || field.type === 'time-range';
  const customPickerCls = field.uiOverride?.pickerClassName ?? '';

  const effectiveUtcMode: UtcDisplayMode =
    field.temporalConfig?.utcDisplayMode && field.temporalConfig.utcDisplayMode !== 'inherit'
      ? field.temporalConfig.utcDisplayMode
      : resolved.temporal.utcDisplayMode ?? 'preserve-be';

  const targetZone = field.temporalConfig?.timeZone ?? resolved.temporal.timeZone;

  const todayRef = useMemo<CalendarDate>(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
  }, []);

  const [popoverOpen, setPopoverOpen] = useState(false);
  const [activeSeg, setActiveSeg] = useState<DateSegmentKey>('day');

  const resolvedSingleDisplay = useMemo(
    () =>
      resolveTemporalDisplay(typeof value === 'string' || typeof value === 'number' ? value : '', {
        mode: effectiveUtcMode,
        targetZone,
        locale: resolved.temporal.locale,
        timeFormat: field.temporalConfig?.timeFormat ?? resolved.temporal.timeFormat,
      }),
    [value, effectiveUtcMode, targetZone, resolved.temporal.locale, field.temporalConfig?.timeFormat, resolved.temporal.timeFormat]
  );

  const parsedSingle = useMemo<CalendarDate>(() => {
    const candidate = resolvedSingleDisplay.wallDate || (typeof value === 'string' ? value : '');
    return parseCalendarDate(candidate) ?? todayRef;
  }, [resolvedSingleDisplay.wallDate, value, todayRef]);

  const [viewYear, setViewYear] = useState(parsedSingle.year);
  const [viewMonth, setViewMonth] = useState(parsedSingle.month);
  const [timeDraft, setTimeDraft] = useState(() => resolvedSingleDisplay.wallTime || '09:00');

  useEffect(() => {
    if (resolvedSingleDisplay.wallTime) {
      setTimeDraft(resolvedSingleDisplay.wallTime);
    }
  }, [resolvedSingleDisplay.wallTime]);

  useEffect(() => {
    if (!popoverOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node) && !isInsideFloatingPanel(e.target)) {
        setPopoverOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopoverOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [popoverOpen]);

  const weekStartsOn = resolved.temporal.weekStartsOn ?? 1;
  const weekdayLabels =
    weekStartsOn === 0 ? WEEKDAYS_SUN : weekStartsOn === 6 ? WEEKDAYS_SAT : WEEKDAYS_MON;

  const calendarCells = useMemo(
    () => buildCalendarMonthGrid(viewYear, viewMonth, weekStartsOn),
    [viewYear, viewMonth, weekStartsOn]
  );

  const hasValue = Boolean(
    isRange
      ? value && typeof value === 'object' && ((value as { start?: string; end?: string }).start || (value as { start?: string; end?: string }).end)
      : value !== undefined && value !== null && String(value).length > 0
  );

  const togglePopup = () => {
    if (disabled || readOnly) return;
    setViewYear(parsedSingle.year);
    setViewMonth(parsedSingle.month);
    setPopoverOpen((o) => !o);
    onTogglePopover?.();
  };

  const commitDate = (d: CalendarDate, overrideTime?: string) => {
    const isoDate = formatCalendarDate(d);
    if (hasTime) {
      const nextTime = overrideTime ?? timeDraft ?? '09:00';
      const out = buildTemporalOutputValue(isoDate, nextTime, {
        hasTime: true,
        outputFormat: field.temporalConfig?.outputFormat ?? 'preserve',
        utcDisplayMode: effectiveUtcMode,
      });
      onChange(out);
    } else {
      onChange(isoDate);
    }
  };

  if (field.type === 'month' || field.type === 'quarter' || field.type === 'year') {
    const strVal = typeof value === 'string' ? value : '';
    const opts =
      field.type === 'quarter'
        ? [`${viewYear}-Q1`, `${viewYear}-Q2`, `${viewYear}-Q3`, `${viewYear}-Q4`]
        : field.type === 'year'
          ? Array.from({ length: 12 }, (_, i) => String(viewYear - 4 + i))
          : MONTH_NAMES.map((m, i) => ({
              label: m.slice(0, 3),
              value: `${viewYear}-${String(i + 1).padStart(2, '0')}`,
            }));

    return (
      <div ref={rootRef} className="relative w-full">
        <div className={`${variantClass} uie-input-group items-center`}>
          <input
            id={inputId}
            type="text"
            value={strVal}
            placeholder={field.type === 'quarter' ? 'YYYY-Q1' : field.type === 'year' ? 'YYYY' : 'YYYY-MM'}
            disabled={disabled}
            readOnly={readOnly}
            aria-invalid={hasError || undefined}
            aria-describedby={describedById}
            onChange={(e) => onChange(e.target.value)}
            onBlur={onBlur}
            className="uie-input-el font-mono text-sm"
          />
          <EngineButton
            aria-label={`Open ${field.type} picker`}
            disabled={disabled || readOnly}
            onClick={togglePopup}
            className="uie-input-action"
          >
            <Calendar className="w-4 h-4" />
          </EngineButton>
        </div>

        <AnchoredPopover
          open={popoverOpen}
          anchorRef={rootRef}
          maxHeight={430}
          className={`uie-dropdown-panel uie-calendar-popover p-3.5 space-y-2.5 ${customPickerCls}`}
        >
            <div className="flex items-center justify-between text-xs font-bold pb-2 border-b border-[var(--uie-border-subtle)]">
              <EngineButton
                onClick={() => setViewYear((y) => y - 1)}
                className="p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)]"
              >
                <ChevronLeft className="w-4 h-4" />
              </EngineButton>
              <span className="font-mono">{viewYear}</span>
              <EngineButton
                onClick={() => setViewYear((y) => y + 1)}
                className="p-1.5 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)]"
              >
                <ChevronRight className="w-4 h-4" />
              </EngineButton>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {opts.map((item) => {
                const itemVal = typeof item === 'string' ? item : item.value;
                const itemLabel = typeof item === 'string' ? item : item.label;
                const active = strVal === itemVal;
                return (
                  <EngineButton
                    key={itemVal}
                    onClick={() => {
                      onChange(itemVal, { discrete: true });
                      setPopoverOpen(false);
                      onBlur();
                    }}
                    className={`py-2 px-2 text-xs rounded-[var(--uie-radius-sm)] font-semibold transition-colors ${
                      active
                        ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] shadow-sm'
                        : 'bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-primary)]'
                    }`}
                  >
                    {itemLabel}
                  </EngineButton>
                );
              })}
            </div>
        </AnchoredPopover>
      </div>
    );
  }

  if (field.type === 'time') {
    const displayedTime = resolvedSingleDisplay.wallTime || (typeof value === 'string' ? value : '');
    const step = field.temporalConfig?.minuteStep ?? 15;
    const quickHours = ['08:00', '09:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];

    return (
      <div ref={rootRef} className="relative w-full">
        <div className="flex items-center gap-2 w-full">
          <div className={`${variantClass} uie-input-group flex-1 items-center`}>
            <span className="uie-input-affix">
              <Clock className="w-4 h-4" />
            </span>
            <input
              id={inputId}
              type="text"
              value={displayedTime}
              placeholder="HH:MM (24h)"
              disabled={disabled}
              readOnly={readOnly}
              aria-invalid={hasError || undefined}
              aria-describedby={describedById}
              onChange={(e) => onChange(e.target.value)}
              onBlur={onBlur}
              className="uie-input-el font-mono text-sm"
            />
            <EngineButton
              aria-label="Open time picker"
              disabled={disabled || readOnly}
              onClick={togglePopup}
              className="uie-input-action"
            >
              <Clock className="w-4 h-4" />
            </EngineButton>
          </div>
          {resolved.temporal.showTimeZoneBadge && (
            <span title={resolvedSingleDisplay.isUtcSource ? `Raw BE: ${resolvedSingleDisplay.raw}` : undefined} className="shrink-0">
              <Badge tone={resolvedSingleDisplay.wasConverted ? 'info' : 'neutral'}>
                {resolvedSingleDisplay.wasConverted ? resolvedSingleDisplay.resolvedZone : 'BE Raw'}
              </Badge>
            </span>
          )}
        </div>

        <AnchoredPopover
          open={popoverOpen}
          anchorRef={rootRef}
          maxHeight={430}
          className={`uie-dropdown-panel uie-calendar-popover p-3.5 space-y-2.5 ${customPickerCls}`}
        >
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Select Time (step {step}m)</span>
              <EngineButton
                onClick={() => {
                  const now = new Date();
                  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                  onChange(hhmm, { discrete: true });
                  setPopoverOpen(false);
                  onBlur();
                }}
                className="text-[11px] font-semibold text-[var(--uie-accent-primary)] hover:underline"
              >
                Now
              </EngineButton>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {quickHours.map((slot) => (
                <EngineButton
                  key={slot}
                  onClick={() => {
                    onChange(slot, { discrete: true });
                    setPopoverOpen(false);
                    onBlur();
                  }}
                  className={`py-2 rounded-[var(--uie-radius-sm)] font-mono text-xs transition-colors ${
                    displayedTime === slot
                      ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold'
                      : 'bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-primary)]'
                  }`}
                >
                  {slot}
                </EngineButton>
              ))}
            </div>
        </AnchoredPopover>
      </div>
    );
  }

  if (isRange) {
    const range = (value && typeof value === 'object' ? value : { start: '', end: '' }) as {
      start?: string;
      end?: string;
    };
    const startDisp = resolveTemporalDisplay(range.start, { mode: effectiveUtcMode, targetZone, locale: resolved.temporal.locale });
    const endDisp = resolveTemporalDisplay(range.end, { mode: effectiveUtcMode, targetZone, locale: resolved.temporal.locale });

    const startIso = startDisp.wallDate || (range.start ?? '').slice(0, 10);
    const endIso = endDisp.wallDate || (range.end ?? '').slice(0, 10);

    const handleRangeCellClick = (iso: string) => {
      if (!startIso || (startIso && endIso)) {
        onChange({ start: iso, end: '' }, { discrete: true });
      } else if (iso < startIso) {
        onChange({ start: iso, end: startIso }, { discrete: true });
        setPopoverOpen(false);
        onBlur();
      } else {
        onChange({ start: startIso, end: iso }, { discrete: true });
        setPopoverOpen(false);
        onBlur();
      }
    };

    return (
      <div ref={rootRef} className="relative w-full">
        <div className="flex items-center gap-1.5 w-full min-w-0">
          <div className="flex-1 min-w-0">
            <EngineInput
              id={inputId}
              size="sm"
              type="text"
              aria-label={`${field.label} start`}
              value={startDisp.wallDate ? (startDisp.wallTime ? `${startDisp.wallDate} ${startDisp.wallTime}` : startDisp.wallDate) : range.start ?? ''}
              placeholder="YYYY-MM-DD"
              disabled={disabled}
              readOnly={readOnly}
              error={hasError}
              onChange={(e) => onChange({ ...range, start: e.target.value })}
              onBlur={onBlur}
              className="font-mono text-xs"
            />
          </div>
          <span className="text-xs font-semibold text-[var(--uie-text-muted)] shrink-0">→</span>
          <div className="flex-1 min-w-0">
            <EngineInput
              size="sm"
              type="text"
              aria-label={`${field.label} end`}
              value={endDisp.wallDate ? (endDisp.wallTime ? `${endDisp.wallDate} ${endDisp.wallTime}` : endDisp.wallDate) : range.end ?? ''}
              placeholder="YYYY-MM-DD"
              disabled={disabled}
              readOnly={readOnly}
              error={hasError}
              onChange={(e) => onChange({ ...range, end: e.target.value })}
              onBlur={onBlur}
              className="font-mono text-xs"
            />
          </div>
          <EngineButton
            aria-label="Open date range calendar"
            disabled={disabled || readOnly}
            onClick={togglePopup}
            className={`inline-flex items-center justify-center rounded-[var(--uie-radius-sm)] border transition-colors shrink-0 ${
              compact ? 'h-8 px-2' : 'h-[var(--uie-input-h)] px-3'
            } ${
              popoverOpen
                ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:bg-[var(--uie-bg-hover)] hover:border-[var(--uie-accent-primary)] text-[var(--uie-text-secondary)]'
            }`}
          >
            <Calendar className="w-4 h-4" />
          </EngineButton>
        </div>

        <AnchoredPopover
          open={popoverOpen}
          anchorRef={rootRef}
          maxHeight={460}
          className={`uie-dropdown-panel uie-calendar-popover p-3.5 space-y-3 ${customPickerCls}`}
        >
            <CustomCalendarBody
              viewYear={viewYear}
              viewMonth={viewMonth}
              setViewYear={setViewYear}
              setViewMonth={setViewMonth}
              todayRef={todayRef}
              weekdayLabels={weekdayLabels}
              calendarCells={calendarCells}
              rangeStartIso={startIso}
              rangeEndIso={endIso}
              onSelectDate={({ iso }) => handleRangeCellClick(iso)}
            />

            {field.temporalConfig?.showPresets !== false && (
              <div className="pt-2.5 border-t border-[var(--uie-border-subtle)] flex flex-wrap gap-1.5">
                {DEFAULT_RANGE_PRESETS.slice(0, 5).map((preset) => (
                  <EngineButton
                    key={preset.id}
                    onClick={() => {
                      const next = preset.getRange(todayRef, resolved.temporal.fiscalYearStartMonth);
                      onChange(next, { discrete: true });
                      setPopoverOpen(false);
                      onBlur();
                    }}
                    className="px-2.5 py-1 text-[10px] font-semibold rounded-[var(--uie-radius-pill)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-accent-soft)] hover:border-[var(--uie-accent-primary)] hover:text-[var(--uie-accent-primary)] text-[var(--uie-text-secondary)] transition-colors"
                  >
                    {preset.label}
                  </EngineButton>
                ))}
              </div>
            )}
        </AnchoredPopover>
      </div>
    );
  }

  const handleSegmentKeyDown = (seg: DateSegmentKey, e: React.KeyboardEvent) => {
    if (disabled || readOnly) return;
    if (e.altKey && e.key === 'ArrowDown') {
      e.preventDefault();
      togglePopup();
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const delta = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1);
      commitDate(stepDateSegment(parsedSingle, seg, delta));
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveSeg(seg === 'day' ? 'month' : 'year');
      digitBufRef.current = '';
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveSeg(seg === 'year' ? 'month' : 'day');
      digitBufRef.current = '';
      return;
    }
    if (/^\d$/.test(e.key)) {
      e.preventDefault();
      digitBufRef.current = (digitBufRef.current + e.key).slice(-4);
      const { date, advance } = applyDateSegmentDigit(parsedSingle, seg, digitBufRef.current);
      commitDate(date);
      if (advance) {
        digitBufRef.current = '';
        setActiveSeg(seg === 'day' ? 'month' : 'year');
      }
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      digitBufRef.current = '';
      onChange('');
    }
  };

  const selectedIso = hasValue ? formatCalendarDate(parsedSingle) : '';
  const blackoutMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of field.temporalConfig?.blackoutDates ?? []) {
      map.set(b.date, b.reason ?? 'Unavailable');
    }
    return map;
  }, [field.temporalConfig?.blackoutDates]);

  return (
    <div ref={rootRef} className="relative w-full min-w-0">
      <div
        id={inputId}
        role="group"
        aria-label={field.label}
        aria-readonly={readOnly || undefined}
        className={`${variantClass} flex items-center justify-between gap-2 min-w-0 ${
          popoverOpen ? 'uie-focus-active' : ''
        } ${disabled || readOnly ? 'cursor-not-allowed' : ''}`}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text');
          const smart = parseSmartDateInput(text, todayRef);
          if (smart) {
            e.preventDefault();
            commitDate(smart);
          }
        }}
        onBlur={onBlur}
      >
        <div className="flex items-center gap-0.5 font-mono text-xs sm:text-sm min-w-0 truncate">
          <Calendar className="w-4 h-4 text-[var(--uie-text-muted)] mr-1.5 shrink-0" />
          {(['day', 'month', 'year'] as DateSegmentKey[]).map((seg, idx) => {
            const valStr = !hasValue
              ? seg === 'day'
                ? 'DD'
                : seg === 'month'
                  ? 'MM'
                  : 'YYYY'
              : seg === 'day'
                ? String(parsedSingle.day).padStart(2, '0')
                : seg === 'month'
                  ? String(parsedSingle.month).padStart(2, '0')
                  : String(parsedSingle.year).padStart(4, '0');

            return (
              <React.Fragment key={seg}>
                {idx > 0 && <span className="text-[var(--uie-text-muted)]/60">/</span>}
                <span
                  role="spinbutton"
                  tabIndex={disabled ? -1 : 0}
                  aria-label={seg}
                  onFocus={() => setActiveSeg(seg)}
                  onKeyDown={(e) => handleSegmentKeyDown(seg, e)}
                  className={`px-1.5 py-0.5 rounded-[4px] outline-none cursor-text transition-colors ${
                    activeSeg === seg
                      ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                      : 'hover:bg-[var(--uie-bg-hover)]'
                  } ${!hasValue ? 'text-[var(--uie-text-muted)]' : ''}`}
                >
                  {valStr}
                </span>
              </React.Fragment>
            );
          })}

          {hasTime && hasValue && (
            <span className="ml-1.5 text-[11px] font-mono text-[var(--uie-text-secondary)]">
              {timeDraft}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {resolvedSingleDisplay.isUtcSource && (
            <span
              title={
                resolvedSingleDisplay.wasConverted
                  ? `Converted from UTC (${resolvedSingleDisplay.raw}) -> ${resolvedSingleDisplay.resolvedZone}`
                  : `Showing exact BE value (${resolvedSingleDisplay.raw})`
              }
              className={`hidden md:inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                resolvedSingleDisplay.wasConverted
                  ? 'bg-[var(--uie-info-soft)] text-[var(--uie-info)]'
                  : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-muted)]'
              }`}
            >
              <Globe className="w-2.5 h-2.5" />
              {resolvedSingleDisplay.wasConverted ? 'Local' : 'BE'}
            </span>
          )}

          {hasValue && !disabled && !readOnly && (
            <EngineButton
              aria-label="Clear date"
              onClick={() => onChange('', { discrete: true })}
              className="p-0.5 rounded-full hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-muted)]"
            >
              <X className="w-3 h-3" />
            </EngineButton>
          )}

          {!compact && (
            <EngineButton
              disabled={disabled || readOnly}
              onClick={() => {
                commitDate(todayRef);
                onBlur();
              }}
              className="text-[10px] font-semibold px-2 py-0.5 rounded-[var(--uie-radius-pill)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] hover:border-[var(--uie-accent-primary)] hover:text-[var(--uie-accent-primary)] transition-colors"
            >
              Today
            </EngineButton>
          )}
          <EngineButton
            aria-label="Open calendar popover"
            aria-expanded={popoverOpen}
            disabled={disabled || readOnly}
            onClick={togglePopup}
            className={`p-1 rounded-[var(--uie-radius-sm)] transition-colors ${
              popoverOpen
                ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] hover:text-[var(--uie-accent-primary)]'
            }`}
          >
            <Calendar className="w-4 h-4" />
          </EngineButton>
        </div>
      </div>

      <AnchoredPopover
        open={popoverOpen}
        anchorRef={rootRef}
        maxHeight={460}
        role="dialog"
        aria-label="Date picker calendar"
        className={`uie-dropdown-panel uie-calendar-popover p-3.5 space-y-3 ${customPickerCls}`}
      >
          <CustomCalendarBody
            viewYear={viewYear}
            viewMonth={viewMonth}
            setViewYear={setViewYear}
            setViewMonth={setViewMonth}
            todayRef={todayRef}
            weekdayLabels={weekdayLabels}
            calendarCells={calendarCells}
            selectedIso={selectedIso}
            minDate={field.temporalConfig?.minDate}
            maxDate={field.temporalConfig?.maxDate}
            disabledDaysOfWeek={field.temporalConfig?.disabledDaysOfWeek}
            blackoutMap={blackoutMap}
            onSelectDate={({ date }) => {
              commitDate(date);
              if (!hasTime) setPopoverOpen(false);
              onBlur();
            }}
          />

          {hasTime && (
            <div className="pt-2.5 border-t border-[var(--uie-border-subtle)] space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[var(--uie-text-secondary)]">Time</span>
                <div className="flex items-center gap-1">
                  {['09:00', '12:00', '15:00', '18:00'].map((t) => (
                    <EngineButton
                      key={t}
                      onClick={() => {
                        setTimeDraft(t);
                        commitDate(parsedSingle, t);
                      }}
                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                        timeDraft === t
                          ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-bold'
                          : 'bg-[var(--uie-bg-subtle)] hover:bg-[var(--uie-bg-hover)]'
                      }`}
                    >
                      {t}
                    </EngineButton>
                  ))}
                  <EngineButton
                    onClick={() => setPopoverOpen(false)}
                    className="ml-1 px-2.5 py-1 rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-semibold"
                  >
                    Done
                  </EngineButton>
                </div>
              </div>
            </div>
          )}
        </AnchoredPopover>
    </div>
  );
});
TemporalSegmentInput.displayName = 'TemporalSegmentInput';

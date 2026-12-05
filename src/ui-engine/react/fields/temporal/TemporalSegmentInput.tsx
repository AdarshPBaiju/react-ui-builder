import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Calendar, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Clock, Globe, X } from 'lucide-react';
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
  applyTimeSegmentDigit,
  formatTime24,
  parseSmartDateInput,
  parseSmartTimeInput,
  stepDateSegment,
  stepTimeSegment,
  type DateSegmentKey,
  type TimeSegmentKey,
  type TimeValue,
} from '../../../core/engines/temporal-engine/segment-parser';
import { DEFAULT_RANGE_PRESETS } from '../../../core/engines/temporal-engine/range-presets';
import {
  parseFlexibleTime,
  shiftEndPreservingDuration,
} from '../../../core/engines/temporal-engine/time-ux';
import { checkWallTimeDstStatus } from '../../../core/engines/temporal-engine/dst-guard';
import { TimePickerPanel, formatPickerTime } from './TimePickerPanel';
import { TimeRangeDurationBar } from './TimeRangeDurationBar';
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
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);
  const decadeBase = Math.floor(viewYear / 10) * 10;
  const yearsWindow = Array.from({ length: 12 }, (_, i) => decadeBase - 1 + i);
  const centuryBase = Math.floor(viewYear / 100) * 100;
  const decadeGroups = Array.from({ length: 12 }, (_, i) => centuryBase - 10 + i * 10);
  const todayIso = formatCalendarDate(todayRef);

  if (drill === 'year-groups') {
    return (
      <div className="uie-calendar-body space-y-3">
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
                className={`py-2 px-1 rounded-[var(--uie-radius-sm)] font-mono text-[11px] font-semibold transition-colors transition-shadow duration-150 disabled:opacity-35 ${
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
      <div className="uie-calendar-body space-y-3">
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
                className={`py-2 rounded-[var(--uie-radius-sm)] font-mono text-xs font-semibold transition-colors transition-shadow duration-150 ${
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
      <div className="uie-calendar-body space-y-3">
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
                className={`py-2 px-1 rounded-[var(--uie-radius-sm)] text-xs font-semibold transition-colors transition-shadow duration-150 ${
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

      <div className="uie-calendar-days grid grid-cols-7 gap-y-1">
        {calendarCells.map((cell) => {
          const rangeMin =
            rangeStartIso && rangeEndIso
              ? rangeStartIso <= rangeEndIso
                ? rangeStartIso
                : rangeEndIso
              : rangeStartIso;
          const rangeMax =
            rangeStartIso && rangeEndIso
              ? rangeStartIso <= rangeEndIso
                ? rangeEndIso
                : rangeStartIso
              : rangeStartIso && hoveredIso && hoveredIso >= rangeStartIso
                ? hoveredIso
                : rangeStartIso && hoveredIso && hoveredIso < rangeStartIso
                  ? rangeStartIso
                  : undefined;
          const previewStart =
            rangeStartIso && !rangeEndIso && hoveredIso
              ? hoveredIso < rangeStartIso
                ? hoveredIso
                : rangeStartIso
              : rangeMin;
          const previewEnd =
            rangeStartIso && !rangeEndIso && hoveredIso
              ? hoveredIso >= rangeStartIso
                ? hoveredIso
                : rangeStartIso
              : rangeMax;

          const isSingleEdge = cell.iso === selectedIso;
          const isRangeStart = Boolean(rangeMin && cell.iso === rangeMin);
          const isRangeEnd = Boolean(rangeEndIso && cell.iso === rangeEndIso);
          const inCommittedSpan = Boolean(
            rangeMin && rangeEndIso && cell.iso > rangeMin && cell.iso < rangeEndIso
          );
          const inHoverPreview = Boolean(
            rangeStartIso &&
              !rangeEndIso &&
              previewStart &&
              previewEnd &&
              cell.iso > previewStart &&
              cell.iso < previewEnd
          );
          const isHoverEdge = Boolean(
            rangeStartIso && !rangeEndIso && hoveredIso && cell.iso === hoveredIso
          );
          const isToday = cell.iso === todayIso;
          const blackoutReason = blackoutMap?.get(cell.iso);
          const isDowBlocked = Boolean(disabledDaysOfWeek?.includes(cell.dayOfWeek));
          const isOutOfBounds = Boolean(
            (minDate && cell.iso < minDate) || (maxDate && cell.iso > maxDate)
          );
          const cellDisabled = Boolean(blackoutReason || isDowBlocked || isOutOfBounds);

          const rangeRole = isRangeStart && isRangeEnd
            ? 'single'
            : isRangeStart
              ? 'start'
              : isRangeEnd
                ? 'end'
                : inCommittedSpan
                  ? 'in-range'
                  : inHoverPreview
                    ? 'preview'
                    : isHoverEdge
                      ? 'preview-end'
                      : undefined;

          const dayCls =
            isSingleEdge || isRangeStart || isRangeEnd
              ? `bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)] font-bold shadow-sm ${
                  isRangeStart && !isRangeEnd
                    ? 'rounded-l-[var(--uie-radius-sm)] rounded-r-none'
                    : isRangeEnd && !isRangeStart
                      ? 'rounded-r-[var(--uie-radius-sm)] rounded-l-none'
                      : 'rounded-[var(--uie-radius-sm)]'
                }`
              : inCommittedSpan
                ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold rounded-none'
                : isHoverEdge || inHoverPreview
                  ? 'bg-[var(--uie-accent-soft)]/70 text-[var(--uie-accent-primary)] border border-dashed border-[var(--uie-accent-primary)]/60 rounded-none'
                  : isToday
                    ? 'border border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)] font-semibold rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-accent-soft)]'
                    : cell.inMonth
                      ? 'text-[var(--uie-text-primary)] rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)]'
                      : 'text-[var(--uie-text-muted)]/45 rounded-[var(--uie-radius-sm)] hover:bg-[var(--uie-bg-hover)]';

          return (
            <EngineButton
              key={cell.iso}
              data-date={cell.iso}
              data-range-role={rangeRole}
              disabled={cellDisabled}
              title={blackoutReason}
              onMouseEnter={() => {
                if (rangeStartIso !== undefined) setHoveredIso(cell.iso);
              }}
              onClick={() => onSelectDate({ date: cell.date, iso: cell.iso })}
              className={`uie-calendar-day h-8 text-xs font-mono transition-colors transition-shadow duration-150 disabled:opacity-35 ${dayCls}`}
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
  const effectiveTimeFormat = field.temporalConfig?.timeFormat ?? resolved.temporal.timeFormat ?? '24h';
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
  const [rangeTimeEdge, setRangeTimeEdge] = useState<'start' | 'end'>('start');
  const [dateTimePane, setDateTimePane] = useState<'date' | 'time'>('date');
  const inputSize = compact ? 'sm' : field.uiOverride?.size ?? resolved.forms.inputSize ?? 'md';
  const [activeSeg, setActiveSeg] = useState<DateSegmentKey | TimeSegmentKey>('day');
  const [activeTimeSeg, setActiveTimeSeg] = useState<TimeSegmentKey>('hour');
  const [timeInputError, setTimeInputError] = useState<string | null>(null);
  const [durationLocked, setDurationLocked] = useState<boolean>(() =>
    Boolean(field.temporalConfig?.preserveDurationOnStartChange)
  );
  const hourSpinRef = useRef<HTMLSpanElement | null>(null);
  const minuteSpinRef = useRef<HTMLSpanElement | null>(null);
  const daySpinRef = useRef<HTMLSpanElement | null>(null);
  const monthSpinRef = useRef<HTMLSpanElement | null>(null);
  const yearSpinRef = useRef<HTMLSpanElement | null>(null);

  const focusSegmentEl = (seg: DateSegmentKey | TimeSegmentKey) => {
    const map: Record<DateSegmentKey | TimeSegmentKey, React.RefObject<HTMLSpanElement | null>> = {
      day: daySpinRef,
      month: monthSpinRef,
      year: yearSpinRef,
      hour: hourSpinRef,
      minute: minuteSpinRef,
    };
    const targetEl = map[seg]?.current;
    if (targetEl) {
      targetEl.focus();
    } else {
      requestAnimationFrame(() => map[seg]?.current?.focus());
    }
  };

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
    const rangeValue = isRange && value && typeof value === 'object' ? value as { start?: string; end?: string } : null;
    const rangeDate = rangeValue ? resolveTemporalDisplay(rangeValue.start || rangeValue.end || '', { mode: effectiveUtcMode, targetZone }).wallDate : '';
    const candidate = rangeDate || resolvedSingleDisplay.wallDate || (typeof value === 'string' ? value : '');
    return parseCalendarDate(candidate) ?? todayRef;
  }, [resolvedSingleDisplay.wallDate, value, todayRef, isRange, effectiveUtcMode, targetZone]);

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
    if (!popoverOpen) setDateTimePane('date');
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
        height={field.temporalConfig?.pickerHeight ?? 400}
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
    const parsedTime: TimeValue = parseSmartTimeInput(displayedTime) ?? { hour: 9, minute: 0 };
    const hasTimeVal = Boolean(parseSmartTimeInput(displayedTime) || (typeof value === 'string' && value.trim().length > 0));
    const is12h = effectiveTimeFormat === '12h';
    const isPm = parsedTime.hour >= 12;
    const shownHour = is12h
      ? parsedTime.hour % 12 === 0
        ? 12
        : parsedTime.hour % 12
      : parsedTime.hour;

    const commitTime = (next: TimeValue) => {
      setTimeInputError(null);
      onChange(formatTime24(next));
    };

    const handleTimeSegKeyDown = (seg: TimeSegmentKey, e: React.KeyboardEvent) => {
      if (disabled || readOnly) return;
      if (e.altKey && e.key === 'ArrowDown') {
        e.preventDefault();
        togglePopup();
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const delta = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1);
        commitTime(stepTimeSegment(parsedTime, seg, delta));
        return;
      }
      if (e.key === 'ArrowRight' || e.key === ':') {
        e.preventDefault();
        digitBufRef.current = '';
        setActiveTimeSeg('minute');
        focusSegmentEl('minute');
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        digitBufRef.current = '';
        setActiveTimeSeg('hour');
        focusSegmentEl('hour');
        return;
      }
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        const nextBuf = (digitBufRef.current + e.key).slice(-2);
        const { time: nextTime, advance, invalidReason } = applyTimeSegmentDigit(
          parsedTime,
          seg,
          nextBuf,
          effectiveTimeFormat
        );
        if (invalidReason) {
          if (digitBufRef.current.length > 0) {
            // Two-digit entry violated range (e.g., 29 in hour, 75 in minute): surface validation directly
            digitBufRef.current = '';
            setTimeInputError(invalidReason);
            return;
          }
          digitBufRef.current = e.key;
          const retry = applyTimeSegmentDigit(parsedTime, seg, e.key, effectiveTimeFormat);
          if (retry.invalidReason) {
            digitBufRef.current = '';
            setTimeInputError(retry.invalidReason);
            return;
          }
          setTimeInputError(null);
          commitTime(retry.time);
          if (retry.advance) {
            digitBufRef.current = '';
            if (seg === 'hour') {
              setActiveTimeSeg('minute');
              focusSegmentEl('minute');
            }
          }
          return;
        }
        setTimeInputError(null);
        digitBufRef.current = advance ? '' : nextBuf;
        commitTime(nextTime);
        if (advance && seg === 'hour') {
          setActiveTimeSeg('minute');
          focusSegmentEl('minute');
        }
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        digitBufRef.current = '';
        setTimeInputError(null);
        onChange('');
      }
    };

    return (
      <div ref={rootRef} className="relative w-full">
        <div className="flex items-center gap-2 w-full">
          <div
            id={inputId}
            role="group"
            aria-label={field.label}
            aria-invalid={hasError || Boolean(timeInputError) || undefined}
            aria-describedby={describedById}
            className={`${variantClass} flex-1 flex items-center justify-between gap-2 min-w-0 ${
              popoverOpen ? 'uie-focus-active' : ''
            } ${timeInputError ? 'border-[var(--uie-danger)]' : ''}`}
            onPaste={(e) => {
              const txt = e.clipboardData.getData('text');
              const parsedPaste = parseSmartTimeInput(txt);
              if (parsedPaste) {
                e.preventDefault();
                commitTime(parsedPaste);
              } else if (txt.trim()) {
                e.preventDefault();
                setTimeInputError(`Invalid time "${txt.trim()}" (use HH:MM)`);
              }
            }}
            onBlur={onBlur}
          >
            <div className="flex items-center gap-0.5 font-mono text-xs sm:text-sm min-w-0">
              <Clock className="w-4 h-4 text-[var(--uie-text-muted)] mr-1.5 shrink-0" />
              <span
                ref={hourSpinRef}
                role="spinbutton"
                tabIndex={disabled ? -1 : 0}
                aria-label="hour"
                aria-valuemin={is12h ? 1 : 0}
                aria-valuemax={is12h ? 12 : 23}
                aria-valuenow={shownHour}
                onFocus={() => {
                  setActiveTimeSeg('hour');
                  digitBufRef.current = '';
                }}
                onKeyDown={(e) => handleTimeSegKeyDown('hour', e)}
                className={`px-1.5 py-0.5 rounded-[4px] outline-none cursor-text transition-colors ${
                  activeTimeSeg === 'hour'
                    ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                    : 'hover:bg-[var(--uie-bg-hover)]'
                } ${!hasTimeVal ? 'text-[var(--uie-text-muted)]' : ''}`}
              >
                {hasTimeVal ? String(shownHour).padStart(2, '0') : 'HH'}
              </span>
              <span className="text-[var(--uie-text-muted)]/70 font-bold">:</span>
              <span
                ref={minuteSpinRef}
                role="spinbutton"
                tabIndex={disabled ? -1 : 0}
                aria-label="minute"
                aria-valuemin={0}
                aria-valuemax={59}
                aria-valuenow={parsedTime.minute}
                onFocus={() => {
                  setActiveTimeSeg('minute');
                  digitBufRef.current = '';
                }}
                onKeyDown={(e) => handleTimeSegKeyDown('minute', e)}
                className={`px-1.5 py-0.5 rounded-[4px] outline-none cursor-text transition-colors ${
                  activeTimeSeg === 'minute'
                    ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                    : 'hover:bg-[var(--uie-bg-hover)]'
                } ${!hasTimeVal ? 'text-[var(--uie-text-muted)]' : ''}`}
              >
                {hasTimeVal ? String(parsedTime.minute).padStart(2, '0') : 'MM'}
              </span>
              {is12h && (
                <EngineButton
                  aria-label="Toggle AM or PM"
                  disabled={disabled || readOnly}
                  onClick={() =>
                    commitTime({
                      hour: isPm ? parsedTime.hour % 12 : (parsedTime.hour % 12) + 12,
                      minute: parsedTime.minute,
                    })
                  }
                  className="ml-1.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] hover:text-[var(--uie-accent-primary)]"
                >
                  {isPm ? 'PM' : 'AM'}
                </EngineButton>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {hasTimeVal && !disabled && !readOnly && (
                <EngineButton
                  aria-label="Clear time"
                  onClick={() => {
                    setTimeInputError(null);
                    onChange('', { discrete: true });
                  }}
                  className="p-0.5 rounded-full hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-muted)]"
                >
                  <X className="w-3 h-3" />
                </EngineButton>
              )}
              <EngineButton
                aria-label="Open time picker"
                aria-expanded={popoverOpen}
                disabled={disabled || readOnly}
                onClick={togglePopup}
                className={`p-1 rounded-[var(--uie-radius-sm)] transition-colors ${
                  popoverOpen
                    ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                    : 'text-[var(--uie-text-secondary)] hover:bg-[var(--uie-bg-hover)] hover:text-[var(--uie-accent-primary)]'
                }`}
              >
                <Clock className="w-4 h-4" />
              </EngineButton>
            </div>
          </div>

          {resolved.temporal.showTimeZoneBadge && (
            <span title={resolvedSingleDisplay.isUtcSource ? `Raw BE: ${resolvedSingleDisplay.raw}` : undefined} className="shrink-0">
              <Badge tone={resolvedSingleDisplay.wasConverted ? 'info' : 'neutral'}>
                {resolvedSingleDisplay.wasConverted ? resolvedSingleDisplay.resolvedZone : 'BE Raw'}
              </Badge>
            </span>
          )}
        </div>

        {timeInputError && (
          <div role="alert" className="mt-1 text-[11px] font-medium text-[var(--uie-danger)]">
            {timeInputError}
          </div>
        )}

        <AnchoredPopover
          open={popoverOpen}
        height={field.temporalConfig?.pickerHeight ?? 400}
          anchorRef={rootRef}
          maxHeight={500}
          role="dialog"
          aria-label="Time selector"
          className={`uie-dropdown-panel uie-calendar-popover p-3.5 w-80 ${customPickerCls}`}
        >
          <TimePickerPanel
            value={displayedTime}
            timeFormat={effectiveTimeFormat}
            uiMode={field.temporalConfig?.timeUiMode}
                allowedModes={field.temporalConfig?.allowedTimeUiModes}
                autoCloseOnComplete={field.temporalConfig?.autoCloseOnComplete}
            allowModeSwitch={field.temporalConfig?.allowTimeModeSwitch}
            minuteStep={field.temporalConfig?.minuteStep}
            quickPresets={field.temporalConfig?.quickTimePresets}
            nudgeMinutes={field.temporalConfig?.nudgeMinutes}
            enableSmartParse={field.temporalConfig?.enableSmartParse}
            onChange={(next24) => {
              setTimeInputError(null);
              onChange(next24, { discrete: true });
            }}
            onDone={() => {
              setPopoverOpen(false);
              onBlur();
            }}
          />
        </AnchoredPopover>
      </div>
    );
  }

  if (isRange) {
    const isTimeRange = field.type === 'time-range';
    const range = (value && typeof value === 'object' ? value : { start: '', end: '' }) as {
      start?: string;
      end?: string;
    };
    const startDisp = resolveTemporalDisplay(range.start, { mode: effectiveUtcMode, targetZone, locale: resolved.temporal.locale });
    const endDisp = resolveTemporalDisplay(range.end, { mode: effectiveUtcMode, targetZone, locale: resolved.temporal.locale });

    const startIso = startDisp.wallDate || (range.start ?? '').slice(0, 10);
    const endIso = endDisp.wallDate || (range.end ?? '').slice(0, 10);

    const updateRangeTime = (edge: 'start' | 'end', time: string, discrete = false) => {
      let next = { ...range, [edge]: time };
      if (edge === 'start' && durationLocked) {
        const previousStart = parseFlexibleTime(range.start ?? '');
        const previousEnd = parseFlexibleTime(range.end ?? '');
        const nextStart = parseFlexibleTime(time);
        if (previousStart && previousEnd && nextStart) {
          const { nextEnd } = shiftEndPreservingDuration(
            previousStart, previousEnd, nextStart, field.temporalConfig?.allowOvernightShift ?? true
          );
          next = { ...next, end: formatTime24({ hour: nextEnd.hours, minute: nextEnd.minutes }) };
        }
      }
      onChange(next, { discrete });
    };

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

    const rangeDaysCount =
      startIso && endIso
        ? Math.max(
            1,
            Math.round((Date.parse(`${endIso}T00:00:00Z`) - Date.parse(`${startIso}T00:00:00Z`)) / 86400000) + 1
          )
        : 0;

    return (
      <div ref={rootRef} className="relative w-full">
        <div className="flex items-stretch gap-1.5 w-full min-w-0">
          <div className="flex-1 min-w-0">
            <EngineInput
              id={inputId}
              size={inputSize}
              type="text"
              aria-label={`${field.label} start`}
              value={startDisp.wallDate ? (startDisp.wallTime ? `${startDisp.wallDate} ${startDisp.wallTime}` : startDisp.wallDate) : range.start ?? ''}
              placeholder={field.type === 'time-range' ? 'HH:MM' : 'YYYY-MM-DD'}
              disabled={disabled}
              readOnly={readOnly}
              error={hasError}
              onChange={(e) => isTimeRange
                ? updateRangeTime('start', e.target.value)
                : onChange({ ...range, start: e.target.value })}
              onBlur={onBlur}
              className="font-mono text-xs"
            />
          </div>
          <ArrowRight aria-hidden="true" className="size-3 shrink-0 self-center text-[var(--uie-text-muted)] rtl:rotate-180" />
          <div className="flex-1 min-w-0">
            <EngineInput
              size={inputSize}
              type="text"
              aria-label={`${field.label} end`}
              value={endDisp.wallDate ? (endDisp.wallTime ? `${endDisp.wallDate} ${endDisp.wallTime}` : endDisp.wallDate) : range.end ?? ''}
              placeholder={field.type === 'time-range' ? 'HH:MM' : 'YYYY-MM-DD'}
              disabled={disabled}
              readOnly={readOnly}
              error={hasError}
              onChange={(e) => onChange({ ...range, end: e.target.value })}
              onBlur={onBlur}
              className="font-mono text-xs"
            />
          </div>
          <EngineButton
            aria-label={isTimeRange ? 'Open time range picker' : 'Open date range calendar'}
            aria-expanded={popoverOpen}
            aria-haspopup="dialog"
            disabled={disabled || readOnly}
            onClick={togglePopup}
            className={`uie-specialty-input inline-flex items-center justify-center rounded-[var(--uie-radius-sm)] border transition-colors shrink-0 ${
              'self-stretch px-3'
            } ${
              popoverOpen
                ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                : 'border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] hover:bg-[var(--uie-bg-hover)] hover:border-[var(--uie-accent-primary)] text-[var(--uie-text-secondary)]'
            }`}
          >
            {isTimeRange ? <Clock className="w-4 h-4" /> : <Calendar className="w-4 h-4" />}
          </EngineButton>
        </div>

        {isTimeRange && (
          <TimeRangeDurationBar
            startTime={range.start ?? ''}
            endTime={range.end ?? ''}
            allowOvernight={field.temporalConfig?.allowOvernightShift ?? true}
            durationLocked={durationLocked}
            onToggleDurationLock={() => setDurationLocked((p) => !p)}
            durationPresetsMinutes={field.temporalConfig?.durationPresetsMinutes}
            onApplyDuration={(nextEnd24) =>
              onChange({ ...range, end: nextEnd24 }, { discrete: true })
            }
          />
        )}

        <AnchoredPopover
          open={popoverOpen}
          height={field.temporalConfig?.pickerHeight ?? (isTimeRange ? undefined : 400)}
          anchorRef={rootRef}
          maxHeight={540}
          role="dialog"
          aria-label={isTimeRange ? 'Time range picker' : 'Date range picker calendar'}
          className={`uie-dropdown-panel uie-calendar-popover p-3.5 space-y-3 ${customPickerCls}`}
        >
          {isTimeRange ? (
            <>
              <div role="group" aria-label="Time range endpoint" className="flex gap-1">
                {(['start', 'end'] as const).map((edge) => (
                  <EngineButton
                    key={edge}
                    aria-pressed={rangeTimeEdge === edge}
                    onClick={() => setRangeTimeEdge(edge)}
                    className={`flex-1 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] px-2 py-1.5 text-xs ${rangeTimeEdge === edge ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]' : 'text-[var(--uie-text-secondary)]'}`}
                  >
                    {edge === 'start' ? 'Start time' : 'End time'}
                  </EngineButton>
                ))}
              </div>
              <TimePickerPanel
                key={rangeTimeEdge}
                value={range[rangeTimeEdge] ?? ''}
                timeFormat={effectiveTimeFormat}
                uiMode={field.temporalConfig?.timeUiMode}
                allowedModes={field.temporalConfig?.allowedTimeUiModes}
                allowModeSwitch={field.temporalConfig?.allowTimeModeSwitch}
                minuteStep={field.temporalConfig?.minuteStep}
                quickPresets={field.temporalConfig?.quickTimePresets}
                nudgeMinutes={field.temporalConfig?.nudgeMinutes}
                enableSmartParse={field.temporalConfig?.enableSmartParse}
                onChange={(time) => updateRangeTime(rangeTimeEdge, time, true)}
                onDone={() => {
                  setPopoverOpen(false);
                  onBlur();
                }}
              />
            </>
          ) : <>
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] text-[11px] font-mono">
              <span className="text-[var(--uie-text-primary)] font-semibold truncate">
                {startIso && endIso
                  ? `${startIso} → ${endIso}`
                  : startIso
                    ? `${startIso} → Select end date`
                    : 'Pick start date'}
              </span>
              {rangeDaysCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-bold shrink-0">
                  {rangeDaysCount}d
                </span>
              )}
            </div>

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
          </>}
        </AnchoredPopover>
      </div>
    );
  }

  const parsedDateTimeTime: TimeValue = parseSmartTimeInput(timeDraft) ?? { hour: 9, minute: 0 };

  const handleSegmentKeyDown = (seg: DateSegmentKey | TimeSegmentKey, e: React.KeyboardEvent) => {
    if (disabled || readOnly) return;
    if (e.altKey && e.key === 'ArrowDown') {
      e.preventDefault();
      togglePopup();
      return;
    }

    if (seg === 'hour' || seg === 'minute') {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        setTimeInputError(null);
        const delta = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1);
        const nextT = formatTime24(stepTimeSegment(parsedDateTimeTime, seg, delta));
        setTimeDraft(nextT);
        commitDate(parsedSingle, nextT);
        return;
      }
      if (e.key === 'ArrowRight' && seg === 'hour') {
        e.preventDefault();
        digitBufRef.current = '';
        setActiveSeg('minute');
        focusSegmentEl('minute');
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        digitBufRef.current = '';
        const prevSeg = seg === 'minute' ? 'hour' : 'year';
        setActiveSeg(prevSeg);
        focusSegmentEl(prevSeg);
        return;
      }
      if (/^\d$/.test(e.key)) {
        e.preventDefault();
        const nextBuf = (digitBufRef.current + e.key).slice(-2);
        const { time: nextTime, advance, invalidReason } = applyTimeSegmentDigit(
          parsedDateTimeTime,
          seg,
          nextBuf,
          effectiveTimeFormat
        );
        if (invalidReason) {
          if (digitBufRef.current.length > 0) {
            digitBufRef.current = '';
            setTimeInputError(invalidReason);
            return;
          }
          const retry = applyTimeSegmentDigit(parsedDateTimeTime, seg, e.key, effectiveTimeFormat);
          if (retry.invalidReason) {
            digitBufRef.current = '';
            setTimeInputError(retry.invalidReason);
            return;
          }
          setTimeInputError(null);
          const nextStr = formatTime24(retry.time);
          setTimeDraft(nextStr);
          commitDate(parsedSingle, nextStr);
          digitBufRef.current = retry.advance ? '' : e.key;
          if (retry.advance && seg === 'hour') {
            setActiveSeg('minute');
            focusSegmentEl('minute');
          }
          return;
        }
        setTimeInputError(null);
        digitBufRef.current = advance ? '' : nextBuf;
        const nextStr = formatTime24(nextTime);
        setTimeDraft(nextStr);
        commitDate(parsedSingle, nextStr);
        if (advance && seg === 'hour') {
          setActiveSeg('minute');
          focusSegmentEl('minute');
        }
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        digitBufRef.current = '';
        setTimeInputError(null);
        onChange('');
      }
      return;
    }

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      setTimeInputError(null);
      const delta = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 5 : 1);
      commitDate(stepDateSegment(parsedSingle, seg, delta));
      return;
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const nextSeg: DateSegmentKey | TimeSegmentKey =
        seg === 'day' ? 'month' : seg === 'month' ? 'year' : hasTime ? 'hour' : 'year';
      setActiveSeg(nextSeg);
      focusSegmentEl(nextSeg);
      digitBufRef.current = '';
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevSeg: DateSegmentKey = seg === 'year' ? 'month' : 'day';
      setActiveSeg(prevSeg);
      focusSegmentEl(prevSeg);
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
        const nextSeg: DateSegmentKey | TimeSegmentKey =
          seg === 'day' ? 'month' : seg === 'month' ? 'year' : hasTime ? 'hour' : 'year';
        if (nextSeg !== seg) {
          setActiveSeg(nextSeg);
          focusSegmentEl(nextSeg);
        }
      }
      return;
    }
    if (e.key === 'Backspace') {
      e.preventDefault();
      digitBufRef.current = '';
      setTimeInputError(null);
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

  const dtSegments: Array<{ seg: DateSegmentKey | TimeSegmentKey; ref: React.RefObject<HTMLSpanElement | null> }> = [
    { seg: 'day', ref: daySpinRef },
    { seg: 'month', ref: monthSpinRef },
    { seg: 'year', ref: yearSpinRef },
  ];

  return (
    <div ref={rootRef} className="relative w-full min-w-0">
      <div
        id={inputId}
        role="group"
        aria-label={field.label}
        aria-readonly={readOnly || undefined}
        aria-invalid={hasError || Boolean(timeInputError) || undefined}
        className={`${variantClass} flex items-center justify-between gap-2 min-w-0 ${
          popoverOpen ? 'uie-focus-active' : ''
        } ${timeInputError ? 'border-[var(--uie-danger)]' : ''} ${disabled || readOnly ? 'cursor-not-allowed' : ''}`}
        onPaste={(e) => {
          const text = e.clipboardData.getData('text');
          const smart = parseSmartDateInput(text, todayRef);
          if (smart) {
            e.preventDefault();
            const parsedTimeFromText = hasTime ? parseSmartTimeInput(text.split(/[T\s]/)[1] ?? '') : null;
            const nextT = parsedTimeFromText ? formatTime24(parsedTimeFromText) : undefined;
            if (nextT) setTimeDraft(nextT);
            setTimeInputError(null);
            commitDate(smart, nextT);
          }
        }}
        onBlur={onBlur}
      >
        <div className="flex items-center gap-0.5 font-mono text-xs sm:text-sm min-w-0 truncate">
          <Calendar className="w-4 h-4 text-[var(--uie-text-muted)] mr-1.5 shrink-0" />
          {dtSegments.map(({ seg, ref: segRef }, idx) => {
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
                  ref={segRef}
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

          {hasTime && (
            <span className="inline-flex items-center gap-0.5 ml-1.5 pl-1.5 border-l border-[var(--uie-border-subtle)]">
              <span
                ref={hourSpinRef}
                role="spinbutton"
                tabIndex={disabled ? -1 : 0}
                aria-label="hour"
                aria-valuemin={0}
                aria-valuemax={23}
                aria-valuenow={parsedDateTimeTime.hour}
                onFocus={() => {
                  setActiveSeg('hour');
                  digitBufRef.current = '';
                }}
                onKeyDown={(e) => handleSegmentKeyDown('hour', e)}
                className={`px-1 py-0.5 rounded-[4px] outline-none cursor-text transition-colors ${
                  activeSeg === 'hour'
                    ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                    : 'hover:bg-[var(--uie-bg-hover)]'
                } ${!hasValue ? 'text-[var(--uie-text-muted)]' : ''}`}
              >
                {hasValue ? String(parsedDateTimeTime.hour).padStart(2, '0') : 'HH'}
              </span>
              <span className="text-[var(--uie-text-muted)]/60">:</span>
              <span
                ref={minuteSpinRef}
                role="spinbutton"
                tabIndex={disabled ? -1 : 0}
                aria-label="minute"
                aria-valuemin={0}
                aria-valuemax={59}
                aria-valuenow={parsedDateTimeTime.minute}
                onFocus={() => {
                  setActiveSeg('minute');
                  digitBufRef.current = '';
                }}
                onKeyDown={(e) => handleSegmentKeyDown('minute', e)}
                className={`px-1 py-0.5 rounded-[4px] outline-none cursor-text transition-colors ${
                  activeSeg === 'minute'
                    ? 'bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)] font-semibold'
                    : 'hover:bg-[var(--uie-bg-hover)]'
                } ${!hasValue ? 'text-[var(--uie-text-muted)]' : ''}`}
              >
                {hasValue ? String(parsedDateTimeTime.minute).padStart(2, '0') : 'MM'}
              </span>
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
              onClick={() => {
                setTimeInputError(null);
                onChange('', { discrete: true });
              }}
              className="p-0.5 rounded-full hover:bg-[var(--uie-bg-hover)] text-[var(--uie-text-muted)]"
            >
              <X className="w-3 h-3" />
            </EngineButton>
          )}

          {!compact && (
            <EngineButton
              disabled={disabled || readOnly}
              onClick={() => {
                setTimeInputError(null);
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

      {timeInputError && (
        <div role="alert" className="mt-1 text-[11px] font-medium text-[var(--uie-danger)]">
          {timeInputError}
        </div>
      )}

      <AnchoredPopover
        open={popoverOpen}
        height={field.temporalConfig?.pickerHeight ?? 400}
        anchorRef={rootRef}
        maxHeight={field.temporalConfig?.pickerHeight ?? 400}
        minWidthPx={field.temporalConfig?.pickerWidth ?? 360}
        scroll={false}
        role="dialog"
        aria-label="Date picker calendar"
        className={`uie-dropdown-panel uie-calendar-popover p-3 flex flex-col gap-3 ${customPickerCls}`}
      >
          {hasTime && (
            <div role="tablist" aria-label="Date and time" className="flex gap-1 p-1 rounded-[var(--uie-radius-sm)] bg-[var(--uie-bg-subtle)] sticky top-0 z-10">
              {(['date', 'time'] as const).map((pane) => (
                <EngineButton key={pane} role="tab" aria-selected={dateTimePane === pane}
                  onClick={() => setDateTimePane(pane)}
                  className={`flex-1 py-2 text-xs font-semibold rounded-[var(--uie-radius-sm)] ${dateTimePane === pane ? 'bg-[var(--uie-bg-surface)] text-[var(--uie-accent-primary)] shadow-sm' : 'text-[var(--uie-text-secondary)]'}`}>
                  {pane === 'date' ? 'Date' : `Time (${formatPickerTime(timeDraft, effectiveTimeFormat)})`}
                </EngineButton>
              ))}
            </div>
          )}
          <div className="uie-temporal-panel-body min-h-0 flex-1 overflow-y-auto overscroll-contain uie-scroll-thin">
          {(!hasTime || dateTimePane === 'date') && <CustomCalendarBody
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
              else setDateTimePane('time');
              onBlur();
            }}
          />}

          {hasTime && dateTimePane === 'time' && (
            <div className="uie-time-pane space-y-2">
              <TimePickerPanel
                value={timeDraft}
                timeFormat={effectiveTimeFormat}
                uiMode={field.temporalConfig?.timeUiMode}
                allowedModes={field.temporalConfig?.allowedTimeUiModes}
                autoCloseOnComplete={field.temporalConfig?.autoCloseOnComplete}
                allowModeSwitch={field.temporalConfig?.allowTimeModeSwitch}
                minuteStep={field.temporalConfig?.minuteStep}
                quickPresets={field.temporalConfig?.quickTimePresets}
                nudgeMinutes={field.temporalConfig?.nudgeMinutes}
                enableSmartParse={field.temporalConfig?.enableSmartParse}
                onChange={(next24) => {
                  setTimeInputError(null);
                  setTimeDraft(next24);
                  commitDate(parsedSingle, next24);
                }}
                onDone={() => {
                  setPopoverOpen(false);
                  onBlur();
                }}
              />
              {targetZone && checkWallTimeDstStatus(selectedIso, timeDraft, targetZone).status !== 'valid' && (
                <div className="text-[11px] px-2 py-1 rounded bg-[var(--uie-warning-soft)] text-[var(--uie-warning)] font-medium">
                  {checkWallTimeDstStatus(selectedIso, timeDraft, targetZone).message}
                </div>
              )}
            </div>
          )}
          </div>
        </AnchoredPopover>
    </div>
  );
});
TemporalSegmentInput.displayName = 'TemporalSegmentInput';

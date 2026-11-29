import { computeTimeSpanMinutes, parseCalendarDate, parsePlainTime } from './calendar-math';

export interface TemporalConstraintConfig {
  minDate?: string;
  maxDate?: string;
  disabledDaysOfWeek?: number[];
  blackoutDates?: Array<{ date: string; reason?: string }>;
  allowOvernightShift?: boolean;
}

export function validateDateValue(
  isoDate: string,
  constraints: TemporalConstraintConfig = {}
): string | null {
  const parsed = parseCalendarDate(isoDate);
  if (!parsed) return 'Invalid calendar date.';
  if (constraints.minDate && isoDate < constraints.minDate) {
    return `Date must be on or after ${constraints.minDate}.`;
  }
  if (constraints.maxDate && isoDate > constraints.maxDate) {
    return `Date must be on or before ${constraints.maxDate}.`;
  }
  if (constraints.disabledDaysOfWeek?.length) {
    const dow = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day)).getUTCDay();
    if (constraints.disabledDaysOfWeek.includes(dow)) {
      return 'Selected day of week is unavailable.';
    }
  }
  const blackout = constraints.blackoutDates?.find((b) => b.date === isoDate);
  if (blackout) {
    return blackout.reason ? `Unavailable: ${blackout.reason}` : 'Selected date is unavailable.';
  }
  return null;
}

export function validateDateRangeValue(
  range: { start?: string | null; end?: string | null },
  constraints: TemporalConstraintConfig = {}
): string | null {
  if (!range.start || !range.end) return null;
  if (range.end < range.start) {
    return 'End date must not precede start date.';
  }
  return validateDateValue(range.start, constraints) ?? validateDateValue(range.end, constraints);
}

export function validateTimeRangeValue(
  range: { start?: string | null; end?: string | null },
  allowOvernight = false
): { valid: boolean; crossesMidnight: boolean; minutes: number; error?: string } {
  if (!range.start || !range.end) {
    return { valid: true, crossesMidnight: false, minutes: 0 };
  }
  const s = parsePlainTime(range.start);
  const e = parsePlainTime(range.end);
  if (!s || !e) {
    return { valid: false, crossesMidnight: false, minutes: 0, error: 'Invalid time format.' };
  }
  const span = computeTimeSpanMinutes(s, e, allowOvernight);
  if (span.minutes < 0) {
    return { valid: false, crossesMidnight: false, minutes: 0, error: 'End time must be after start time.' };
  }
  return { valid: true, crossesMidnight: span.crossesMidnight, minutes: span.minutes };
}

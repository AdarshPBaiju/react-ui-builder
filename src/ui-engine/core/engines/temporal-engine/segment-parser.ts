import { addDays, clampDay, formatCalendarDate, parseCalendarDate, type CalendarDate } from './calendar-math';

export type DateSegmentKey = 'day' | 'month' | 'year';

export function stepDateSegment(
  current: CalendarDate,
  segment: DateSegmentKey,
  delta: number
): CalendarDate {
  if (segment === 'year') {
    const year = Math.min(2100, Math.max(1900, current.year + delta));
    return { year, month: current.month, day: clampDay(year, current.month, current.day) };
  }
  if (segment === 'month') {
    let m = current.month + delta;
    let y = current.year;
    while (m > 12) {
      m -= 12;
      y++;
    }
    while (m < 1) {
      m += 12;
      y--;
    }
    return { year: y, month: m, day: clampDay(y, m, current.day) };
  }
  return addDays(current, delta);
}

/**
 * Parses smart paste (ISO, DD/MM/YYYY) and natural shorthand (`today`, `tomorrow`, `+7d`, `eom`).
 */
export function parseSmartDateInput(raw: string, referenceDate: CalendarDate): CalendarDate | null {
  const lower = raw.trim().toLowerCase();
  if (!lower) return null;

  if (lower === 'today') return referenceDate;
  if (lower === 'tomorrow') return addDays(referenceDate, 1);
  if (lower === 'yesterday') return addDays(referenceDate, -1);
  if (lower === 'eom') {
    const dt = new Date(Date.UTC(referenceDate.year, referenceDate.month, 0));
    return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
  }

  const relMatch = lower.match(/^([+-]\d+)d$/);
  if (relMatch) {
    return addDays(referenceDate, Number(relMatch[1]));
  }

  const iso = parseCalendarDate(lower);
  if (iso) return iso;

  const dmy = lower.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    if (month >= 1 && month <= 12) {
      return { year, month, day: clampDay(year, month, day) };
    }
  }

  return null;
}

export function applyDateSegmentDigit(
  current: CalendarDate,
  segment: DateSegmentKey,
  digitBuffer: string
): { date: CalendarDate; advance: boolean } {
  const num = Number(digitBuffer);
  if (!Number.isFinite(num)) return { date: current, advance: false };

  if (segment === 'day') {
    const clamped = clampDay(current.year, current.month, Math.max(1, num));
    const advance = digitBuffer.length >= 2 || num >= 4;
    return { date: { ...current, day: clamped }, advance };
  }

  if (segment === 'month') {
    const month = Math.min(12, Math.max(1, num));
    const advance = digitBuffer.length >= 2 || num >= 2;
    return {
      date: { year: current.year, month, day: clampDay(current.year, month, current.day) },
      advance,
    };
  }

  const year = digitBuffer.length === 4 ? Math.min(2100, Math.max(1900, num)) : current.year;
  return {
    date: { year, month: current.month, day: clampDay(year, current.month, current.day) },
    advance: digitBuffer.length >= 4,
  };
}

export { formatCalendarDate };

import { addDays, clampDay, formatCalendarDate, parseCalendarDate, type CalendarDate } from './calendar-math';

export type DateSegmentKey = 'day' | 'month' | 'year';
export type TimeSegmentKey = 'hour' | 'minute';

export interface TimeValue {
  hour: number;
  minute: number;
}

export function formatTime24(t: TimeValue): string {
  const h = Math.min(23, Math.max(0, Math.round(t.hour)));
  const m = Math.min(59, Math.max(0, Math.round(t.minute)));
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseSmartTimeInput(raw: string): TimeValue | null {
  const clean = raw.trim().toLowerCase();
  if (!clean) return null;

  const compact = clean.match(/^(\d{2})(\d{2})$/);
  if (compact) {
    const h = Number(compact[1]);
    const m = Number(compact[2]);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) return { hour: h, minute: m };
    return null;
  }

  const m = clean.match(/^(\d{1,2})[:.\s](\d{1,2})\s*(am|pm)?$/);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Number(m[2]);
  const meridiem = m[3];
  if (minute < 0 || minute > 59) return null;
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
  } else if (hour < 0 || hour > 23) {
    return null;
  }
  return { hour, minute };
}

export function stepTimeSegment(current: TimeValue, segment: TimeSegmentKey, delta: number): TimeValue {
  if (segment === 'hour') {
    const hour = ((current.hour + delta) % 24 + 24) % 24;
    return { hour, minute: current.minute };
  }
  const totalMins = current.hour * 60 + current.minute + delta;
  const wrapped = ((totalMins % 1440) + 1440) % 1440;
  return { hour: Math.floor(wrapped / 60), minute: wrapped % 60 };
}

/**
 * Applies numeric digit entry to an HH / MM segment with automatic field jumping
 * and out-of-range detection (`invalidReason`).
 */
export function applyTimeSegmentDigit(
  current: TimeValue,
  segment: TimeSegmentKey,
  digitBuffer: string,
  timeFormat: '12h' | '24h' = '24h'
): { time: TimeValue; advance: boolean; invalidReason?: string } {
  const num = Number(digitBuffer);
  if (!Number.isFinite(num)) return { time: current, advance: false };

  if (segment === 'hour') {
    if (timeFormat === '12h') {
      if (num === 0 && digitBuffer.length >= 2) {
        return { time: current, advance: false, invalidReason: 'Hour must be 01–12' };
      }
      if (num > 12) {
        return { time: current, advance: false, invalidReason: 'Hour must be 01–12' };
      }
      const normalized = num === 0 ? 12 : num;
      const isPm = current.hour >= 12;
      const hour24 = isPm ? (normalized === 12 ? 12 : normalized + 12) : normalized === 12 ? 0 : normalized;
      const advance = digitBuffer.length >= 2 || (num >= 2 && num <= 9);
      return { time: { hour: hour24, minute: current.minute }, advance };
    }

    if (num > 23) {
      return { time: current, advance: false, invalidReason: 'Hour must be 00–23' };
    }
    const advance = digitBuffer.length >= 2 || num >= 3;
    return { time: { hour: num, minute: current.minute }, advance };
  }

  if (num > 59) {
    return { time: current, advance: false, invalidReason: 'Minute must be 00–59' };
  }
  const advance = digitBuffer.length >= 2 || num >= 6;
  return { time: { hour: current.hour, minute: num }, advance };
}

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
    const maxDay = month >= 1 && month <= 12 ? clampDay(year, month, 31) : 0;
    if (month >= 1 && month <= 12 && day >= 1 && day <= maxDay) {
      return { year, month, day };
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

/**
 * Pure-TS Temporal UX Helpers: natural shorthand parser, overnight durations,
 * duration-preserving shifts, and day-period slot generators. Zero React/DOM imports.
 */

export interface TimeParts {
  hours: number;
  minutes: number;
  seconds: number;
}

export type DayPeriodBucket = 'morning' | 'afternoon' | 'evening' | 'night';
export type TimeUiMode = 'hybrid-stepper' | 'slot-grid' | 'column-drum' | 'radial-dial';

export interface TimeSlotMeta {
  time: string;
  label?: string;
  status?: 'available' | 'limited' | 'booked' | 'disabled';
  remainingCount?: number;
  recommended?: boolean;
  reason?: string;
}

export interface TimeDurationResult {
  totalMinutes: number;
  hours: number;
  minutes: number;
  isOvernight: boolean;
  label: string;
}

export interface GeneratedTimeSlot {
  time: string;
  totalMinutes: number;
  period: DayPeriodBucket;
  display12h: string;
  display24h: string;
}

const pad2 = (n: number) => String(n).padStart(2, '0');

export function toMinutesOfDay(t: TimeParts): number {
  return t.hours * 60 + t.minutes;
}

export function fromMinutesOfDay(totalMinutes: number): TimeParts {
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  return { hours: Math.floor(normalized / 60), minutes: normalized % 60, seconds: 0 };
}

export function formatTimeParts(t: TimeParts, format: '12h' | '24h', showSeconds = false): string {
  const sec = showSeconds ? `:${pad2(t.seconds)}` : '';
  if (format === '24h') return `${pad2(t.hours)}:${pad2(t.minutes)}${sec}`;
  const meridiem = t.hours >= 12 ? 'PM' : 'AM';
  const h12 = t.hours % 12 === 0 ? 12 : t.hours % 12;
  return `${pad2(h12)}:${pad2(t.minutes)}${sec} ${meridiem}`;
}

export function getDayPeriod(hours: number): DayPeriodBucket {
  if (hours >= 5 && hours < 12) return 'morning';
  if (hours >= 12 && hours < 17) return 'afternoon';
  if (hours >= 17 && hours < 21) return 'evening';
  return 'night';
}

/**
 * Parses human shorthand into exact 24h TimeParts:
 * "now", "noon", "midnight", "bod", "eod", "+45m", "-1h30m", "2p", "9:30a", "1430", "930"
 */
export function parseFlexibleTime(
  rawInput: string,
  refNow: TimeParts = { hours: new Date().getHours(), minutes: new Date().getMinutes(), seconds: 0 }
): TimeParts | null {
  const s = rawInput.trim().toLowerCase();
  if (!s) return null;

  if (s === 'now') return { ...refNow };
  if (s === 'noon') return { hours: 12, minutes: 0, seconds: 0 };
  if (s === 'midnight') return { hours: 0, minutes: 0, seconds: 0 };
  if (s === 'bod') return { hours: 9, minutes: 0, seconds: 0 };
  if (s === 'eod') return { hours: 17, minutes: 0, seconds: 0 };

  const relMatch = s.match(/^([+-])\s*(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/);
  if (relMatch && (relMatch[2] || relMatch[3])) {
    const sign = relMatch[1] === '-' ? -1 : 1;
    const deltaMin = (Number(relMatch[2] ?? 0) * 60 + Number(relMatch[3] ?? 0)) * sign;
    return fromMinutesOfDay(toMinutesOfDay(refNow) + deltaMin);
  }

  const colonMatch = s.match(/^(\d{1,2})[:.](\d{1,2})(?::(\d{1,2}))?\s*(a|am|p|pm)?$/);
  if (colonMatch) {
    let h = Number(colonMatch[1]);
    const m = Number(colonMatch[2]);
    const sec = Number(colonMatch[3] ?? 0);
    const mer = colonMatch[4];
    if (m > 59 || sec > 59) return null;
    if (mer) {
      if (h < 1 || h > 12) return null;
      if (mer.startsWith('p') && h !== 12) h += 12;
      if (mer.startsWith('a') && h === 12) h = 0;
    } else if (h > 23) {
      return null;
    }
    return { hours: h, minutes: m, seconds: sec };
  }

  const compactMatch = s.match(/^(\d{1,4})\s*(a|am|p|pm)?$/);
  if (compactMatch) {
    const digits = compactMatch[1];
    const mer = compactMatch[2];
    let h = 0;
    let m = 0;
    if (digits.length <= 2) {
      h = Number(digits);
    } else if (digits.length === 3) {
      h = Number(digits.slice(0, 1));
      m = Number(digits.slice(1));
    } else {
      h = Number(digits.slice(0, 2));
      m = Number(digits.slice(2));
    }
    if (m > 59) return null;
    if (mer) {
      if (h < 1 || h > 12) return null;
      if (mer.startsWith('p') && h !== 12) h += 12;
      if (mer.startsWith('a') && h === 12) h = 0;
    } else if (h > 23) {
      return null;
    }
    return { hours: h, minutes: m, seconds: 0 };
  }

  return null;
}

/** Computes duration between start and end, cleanly handling overnight shifts (e.g. 22:00 -> 06:00) */
export function computeTimeDuration(
  start: TimeParts,
  end: TimeParts,
  allowOvernight = false
): TimeDurationResult | null {
  const startMin = toMinutesOfDay(start);
  const endMin = toMinutesOfDay(end);
  let diff = endMin - startMin;
  let isOvernight = false;

  if (diff < 0) {
    if (!allowOvernight) return null;
    diff += 1440;
    isOvernight = true;
  }

  const hours = Math.floor(diff / 60);
  const minutes = diff % 60;
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0 || hours === 0) parts.push(`${minutes}m`);
  const suffix = isOvernight ? ' (+1d)' : '';

  return {
    totalMinutes: diff,
    hours,
    minutes,
    isOvernight,
    label: `${parts.join(' ')}${suffix}`,
  };
}

/** Shifts End Time automatically when Start Time moves, preserving original appointment/shift duration */
export function shiftEndPreservingDuration(
  prevStart: TimeParts,
  prevEnd: TimeParts,
  nextStart: TimeParts,
  allowOvernight = false
): { nextEnd: TimeParts; isOvernight: boolean } {
  const prevDur = computeTimeDuration(prevStart, prevEnd, allowOvernight);
  const span = prevDur ? prevDur.totalMinutes : 30;
  const rawEndMin = toMinutesOfDay(nextStart) + span;
  const isOvernight = rawEndMin >= 1440;
  const clampedMin = allowOvernight ? rawEndMin % 1440 : Math.min(1439, rawEndMin);
  return { nextEnd: fromMinutesOfDay(clampedMin), isOvernight: allowOvernight && isOvernight };
}

/** Generates stepped time slots grouped cleanly for Morning / Afternoon / Evening / Night slot grids */
export function generateTimeSlots(
  opts: {
    stepMinutes?: number;
    minMinutes?: number;
    maxMinutes?: number;
  } = {}
): GeneratedTimeSlot[] {
  const step = Math.max(1, opts.stepMinutes ?? 15);
  const min = Math.max(0, opts.minMinutes ?? 0);
  const max = Math.min(1439, opts.maxMinutes ?? 1439);
  const slots: GeneratedTimeSlot[] = [];

  for (let m = min; m <= max; m += step) {
    const parts = fromMinutesOfDay(m);
    slots.push({
      time: `${pad2(parts.hours)}:${pad2(parts.minutes)}`,
      totalMinutes: m,
      period: getDayPeriod(parts.hours),
      display12h: formatTimeParts(parts, '12h'),
      display24h: formatTimeParts(parts, '24h'),
    });
  }
  return slots;
}

export interface CalendarDate {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
}

export interface PlainTime {
  hour: number;   // 0..23
  minute: number; // 0..59
  second: number; // 0..59
}

export type UtcDisplayMode = 'preserve-be' | 'auto-local' | 'target-zone';

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function clampDay(year: number, month: number, day: number): number {
  return Math.min(Math.max(1, day), daysInMonth(year, month));
}

export function formatCalendarDate(d: CalendarDate): string {
  return `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
}

export function parseCalendarDate(isoDate: string): CalendarDate | null {
  const m = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12) return null;
  if (day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export function addDays(d: CalendarDate, delta: number): CalendarDate {
  const dt = new Date(Date.UTC(d.year, d.month - 1, d.day + delta));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
  };
}

export function formatPlainTime(t: PlainTime, includeSeconds = false): string {
  const base = `${String(t.hour).padStart(2, '0')}:${String(t.minute).padStart(2, '0')}`;
  return includeSeconds ? `${base}:${String(t.second).padStart(2, '0')}` : base;
}

export function parsePlainTime(raw: string): PlainTime | null {
  const m = raw.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM))?$/i);
  if (!m) return null;
  let hour = Number(m[1]);
  const minute = Number(m[2]);
  const second = Number(m[3] ?? 0);
  const mer = m[4]?.toUpperCase();
  if (mer === 'PM' && hour < 12) hour += 12;
  if (mer === 'AM' && hour === 12) hour = 0;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) return null;
  return { hour, minute, second };
}

export function computeTimeSpanMinutes(start: PlainTime, end: PlainTime, allowOvernight = false): {
  minutes: number;
  crossesMidnight: boolean;
} {
  const sMin = start.hour * 60 + start.minute;
  const eMin = end.hour * 60 + end.minute;
  if (eMin >= sMin) return { minutes: eMin - sMin, crossesMidnight: false };
  if (allowOvernight) return { minutes: 1440 - sMin + eMin, crossesMidnight: true };
  return { minutes: eMin - sMin, crossesMidnight: false };
}

/**
 * Generates a 6-row x 7-column calendar matrix for rendering visual date/range pickers.
 */
export function buildCalendarMonthGrid(
  year: number,
  month: number,
  weekStartsOn: 0 | 1 | 6 = 1
): Array<{ date: CalendarDate; iso: string; inMonth: boolean; dayOfWeek: number }> {
  const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const leadDays = (firstDow - weekStartsOn + 7) % 7;
  const start = addDays({ year, month, day: 1 }, -leadDays);
  const cells: Array<{ date: CalendarDate; iso: string; inMonth: boolean; dayOfWeek: number }> = [];
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    const dow = new Date(Date.UTC(d.year, d.month - 1, d.day)).getUTCDay();
    cells.push({
      date: d,
      iso: formatCalendarDate(d),
      inMonth: d.year === year && d.month === month,
      dayOfWeek: dow,
    });
  }
  return cells;
}

export function getLocalBrowserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function isUtcOrOffsetTimestamp(raw: string): boolean {
  const trimmed = raw.trim();
  return (
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed) ||
    /^\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:?\d{2})$/i.test(trimmed)
  );
}

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(locale: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}:${JSON.stringify(opts)}`;
  let fmt = dtfCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, opts);
    dtfCache.set(key, fmt);
  }
  return fmt;
}

export interface ResolvedTemporalDisplay {
  formatted: string;
  wallDate: string;
  wallTime: string;
  resolvedZone: string;
  wasConverted: boolean;
  isUtcSource: boolean;
  raw: string;
}

/**
 * Developer-controlled UTC/Timezone resolver:
 * - 'preserve-be' (default unless developer chooses conversion): displays exact BE date/time without shifting.
 * - 'auto-local': converts UTC/offset timestamps into the user's browser local timezone.
 * - 'target-zone': converts UTC/offset timestamps into the explicit `targetZone` configured by developer.
 */
export function resolveTemporalDisplay(
  rawValue: string | number | null | undefined,
  options: {
    mode?: UtcDisplayMode;
    targetZone?: string;
    locale?: string;
    timeFormat?: '12h' | '24h';
    includeSeconds?: boolean;
  } = {}
): ResolvedTemporalDisplay {
  if (rawValue === null || rawValue === undefined || rawValue === '') {
    return {
      formatted: '',
      wallDate: '',
      wallTime: '',
      resolvedZone: 'BE Raw',
      wasConverted: false,
      isUtcSource: false,
      raw: '',
    };
  }

  const raw = typeof rawValue === 'number' ? new Date(rawValue).toISOString() : String(rawValue).trim();
  const mode = options.mode ?? 'preserve-be';
  const locale = options.locale ?? 'en-IN';
  const isUtcSource = typeof rawValue === 'number' || isUtcOrOffsetTimestamp(raw);

  // Extract wall components directly from string first
  const wallMatch = raw.match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::(\d{2}))?)?/);
  const timeOnlyMatch = !wallMatch ? raw.match(/^(\d{2}:\d{2})(?::(\d{2}))?/) : null;

  // Preserve-BE OR non-offset date/time strings -> zero timezone shifting!
  if (mode === 'preserve-be' || !isUtcSource) {
    if (wallMatch) {
      const wallDate = wallMatch[1];
      const wallTime = wallMatch[2]
        ? options.includeSeconds && wallMatch[3]
          ? `${wallMatch[2]}:${wallMatch[3]}`
          : wallMatch[2]
        : '';
      return {
        formatted: wallTime ? `${wallDate} ${wallTime}` : wallDate,
        wallDate,
        wallTime,
        resolvedZone: isUtcSource ? 'UTC (BE Raw)' : 'BE Raw',
        wasConverted: false,
        isUtcSource,
        raw,
      };
    }
    if (timeOnlyMatch) {
      const wallTime = options.includeSeconds && timeOnlyMatch[2]
        ? `${timeOnlyMatch[1]}:${timeOnlyMatch[2]}`
        : timeOnlyMatch[1];
      return {
        formatted: wallTime,
        wallDate: '',
        wallTime,
        resolvedZone: 'BE Raw',
        wasConverted: false,
        isUtcSource,
        raw,
      };
    }
    return {
      formatted: raw,
      wallDate: '',
      wallTime: '',
      resolvedZone: 'BE Raw',
      wasConverted: false,
      isUtcSource,
      raw,
    };
  }

  // Developer explicitly opted in to 'auto-local' or 'target-zone' conversion
  const targetZone =
    mode === 'auto-local' ? getLocalBrowserTimeZone() : options.targetZone || getLocalBrowserTimeZone();

  const dt = new Date(raw);
  if (Number.isNaN(dt.getTime())) {
    return {
      formatted: raw,
      wallDate: '',
      wallTime: '',
      resolvedZone: targetZone,
      wasConverted: false,
      isUtcSource,
      raw,
    };
  }

  const partsFmt = getFormatter('en-CA', {
    timeZone: targetZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const parts = Object.fromEntries(partsFmt.formatToParts(dt).map((p) => [p.type, p.value]));
  const hour24 = parts.hour === '24' ? '00' : parts.hour;
  const wallDate = `${parts.year}-${parts.month}-${parts.day}`;
  const wallTime = options.includeSeconds
    ? `${hour24}:${parts.minute}:${parts.second}`
    : `${hour24}:${parts.minute}`;

  const displayFmt = getFormatter(locale, {
    timeZone: targetZone,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...(options.includeSeconds ? { second: '2-digit' } : {}),
    hour12: options.timeFormat === '12h',
  });

  return {
    formatted: displayFmt.format(dt),
    wallDate,
    wallTime,
    resolvedZone: targetZone,
    wasConverted: true,
    isUtcSource,
    raw,
  };
}

/**
 * Converts wall-clock date/time edits back into the field's configured output representation.
 */
export function buildTemporalOutputValue(
  wallDate: string,
  wallTime: string,
  options: {
    hasTime?: boolean;
    outputFormat?: 'iso-utc' | 'iso-local-date' | 'epoch-ms' | 'object' | 'preserve';
    utcDisplayMode?: UtcDisplayMode;
  } = {}
): string | number {
  const datePart = wallDate.trim();
  const timePart = (wallTime || '00:00').trim();
  if (!datePart) return '';
  if (!options.hasTime) return datePart;

  const hhmm = timePart.length === 5 ? `${timePart}:00` : timePart;
  if (options.outputFormat === 'iso-utc' && options.utcDisplayMode === 'auto-local') {
    const dt = new Date(`${datePart}T${hhmm}`);
    return Number.isNaN(dt.getTime()) ? `${datePart}T${hhmm}` : dt.toISOString();
  }
  if (options.outputFormat === 'iso-utc') {
    return `${datePart}T${hhmm}Z`;
  }
  if (options.outputFormat === 'epoch-ms') {
    return new Date(`${datePart}T${hhmm}`).getTime();
  }
  return `${datePart}T${timePart}`;
}

export function formatTemporalDisplay(iso: string, locale = 'en-IN', timeZone = 'Asia/Kolkata'): string {
  if (!iso) return '';
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(iso);
  const dt = dateOnly ? new Date(`${iso}T00:00:00Z`) : new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const key = `${locale}:${dateOnly ? 'UTC' : timeZone}:${dateOnly ? 'd' : 'dt'}`;
  let fmt = dtfCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, {
      timeZone: dateOnly ? 'UTC' : timeZone,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      ...(dateOnly ? {} : { hour: '2-digit', minute: '2-digit' }),
    });
    dtfCache.set(key, fmt);
  }
  return fmt.format(dt);
}

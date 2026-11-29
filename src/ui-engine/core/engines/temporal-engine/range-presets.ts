import { addDays, formatCalendarDate, type CalendarDate } from './calendar-math';

export interface DateRangePreset {
  id: string;
  label: string;
  getRange: (today: CalendarDate, fiscalStartMonth?: number) => { start: string; end: string };
}

export const DEFAULT_RANGE_PRESETS: DateRangePreset[] = [
  {
    id: 'today',
    label: 'Today',
    getRange: (today) => {
      const s = formatCalendarDate(today);
      return { start: s, end: s };
    },
  },
  {
    id: 'last-7d',
    label: 'Last 7 Days',
    getRange: (today) => ({
      start: formatCalendarDate(addDays(today, -6)),
      end: formatCalendarDate(today),
    }),
  },
  {
    id: 'last-30d',
    label: 'Last 30 Days',
    getRange: (today) => ({
      start: formatCalendarDate(addDays(today, -29)),
      end: formatCalendarDate(today),
    }),
  },
  {
    id: 'this-month',
    label: 'This Month',
    getRange: (today) => {
      const start = { year: today.year, month: today.month, day: 1 };
      const lastDay = new Date(Date.UTC(today.year, today.month, 0)).getUTCDate();
      const end = { year: today.year, month: today.month, day: lastDay };
      return { start: formatCalendarDate(start), end: formatCalendarDate(end) };
    },
  },
  {
    id: 'fiscal-year',
    label: 'Current Fiscal Year',
    getRange: (today, fiscalStartMonth = 4) => {
      const fyStartYear = today.month >= fiscalStartMonth ? today.year : today.year - 1;
      const start = { year: fyStartYear, month: fiscalStartMonth, day: 1 };
      const endMonth = fiscalStartMonth === 1 ? 12 : fiscalStartMonth - 1;
      const endYear = fiscalStartMonth === 1 ? fyStartYear : fyStartYear + 1;
      const lastDay = new Date(Date.UTC(endYear, endMonth, 0)).getUTCDate();
      const end = { year: endYear, month: endMonth, day: lastDay };
      return { start: formatCalendarDate(start), end: formatCalendarDate(end) };
    },
  },
];

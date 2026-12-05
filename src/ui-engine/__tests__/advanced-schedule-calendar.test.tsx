import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AdvancedScheduleCalendar, indexScheduleEvents, type ScheduleCalendarEvent } from '../plugins/calendar/AdvancedScheduleCalendar';

describe('advanced schedule calendar', () => {
  it('clips multi-day shifts to the visible range and sorts 24-hour and AM/PM times', () => {
    const events: ScheduleCalendarEvent[] = [
      { id: 'long', title: 'Rotation', date: '2020-01-01', endDate: '2030-01-01', slotLabel: '16:00' },
      { id: 'early', title: 'Morning', date: '2026-12-05', slotLabel: '8:00 AM' },
      { id: 'outside', title: 'Outside', date: '2026-11-01' },
    ];
    const index = indexScheduleEvents(events, '2026-12-05', '2026-12-06');
    expect(index.size).toBe(2);
    expect(index.get('2026-12-05')?.map(e => e.id)).toEqual(['early', 'long']);
    expect(index.get('2026-12-06')?.map(e => e.id)).toEqual(['long']);
  });
  it('bounds busy-day rendering, opens paged details and keeps event actions', () => {
    const onSelectEvent = vi.fn();
    const events = Array.from({ length: 100 }, (_, i) => ({ id: `${i}`, title: `Person ${String(i).padStart(3, '0')}`, date: '2026-12-05' }));
    render(<AdvancedScheduleCalendar events={events} initialAnchorDate="2026-12-05" initialView="month" onSelectEvent={onSelectEvent} />);
    expect(screen.getAllByText(/^Person/)).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: '+97 more' }));
    const panel = screen.getByRole('complementary');
    expect(within(panel).getAllByText(/^Person/)).toHaveLength(30);
    fireEvent.click(within(panel).getByRole('button', { name: 'Next' }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Person 030' }));
    expect(onSelectEvent).toHaveBeenCalledWith(events[30]);
    fireEvent.change(screen.getByRole('textbox', { name: 'Search calendar' }), { target: { value: 'Person 099' } });
    expect(within(panel).getByRole('button', { name: 'Person 099' })).toBeInTheDocument();
    expect(within(panel).queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
  });
  it('fits the month with bounded previews and restores the configured density', () => {
    const events = Array.from({ length: 100 }, (_, i) => ({ id: `${i}`, title: `Shift ${i}`, date: '2026-12-05' }));
    render(<AdvancedScheduleCalendar events={events} initialAnchorDate="2026-12-05" initialView="month" />);
    fireEvent.click(screen.getByRole('button', { name: 'Fit calendar to screen' }));
    expect(screen.getByRole('region', { name: 'Schedule calendar' })).toHaveClass('sc-fit-screen');
    expect(screen.getByRole('button', { name: '+99 more' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Scrollable calendar dates' })).toHaveAttribute('tabindex', '0');
    fireEvent.click(screen.getByRole('button', { name: '+99 more' }));
    expect(screen.getByRole('complementary')).toHaveAccessibleName('Events on 2026-12-05');
    fireEvent.click(screen.getByRole('button', { name: 'Restore calendar size' }));
    expect(screen.getByRole('button', { name: '+97 more' })).toBeInTheDocument();
  });
  it('supports leap months, real adjacent dates, customization and category search', () => {
    render(<AdvancedScheduleCalendar initialAnchorDate="2028-02-10" initialView="month" events={[{ id: 'a', title: 'Amanda', date: '2028-02-29', category: 'Morning' }]} renderDate={({ date }) => date === '2028-02-29' ? <span>Custom date content</span> : null} />);
    expect(screen.getByRole('button', { name: 'View events on 2028-02-29' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View events on 2028-03-04' })).toBeInTheDocument();
    expect(screen.getByText('Custom date content')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Search calendar' }), { target: { value: 'absent' } });
    expect(screen.queryByText('Amanda')).not.toBeInTheDocument();
  });
});




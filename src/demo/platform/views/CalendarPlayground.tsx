import React, { Suspense, useMemo, useState } from 'react';
import { AutoSkeleton } from '../../../ui-engine/react/loading/AutoSkeleton';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { AdvancedScheduleCalendar, type ScheduleCalendarEvent } from '../../../ui-engine/plugins/calendar/AdvancedScheduleCalendar';
const CalendarBlock = React.lazy(() => import('../../../ui-engine/plugins/calendar/CalendarBlock'));

export const CalendarPlayground: React.FC = () => {
  const [notice, setNotice] = useState('Select a date to inspect every shift. Sample data is shown below.');
  const events = useMemo<ScheduleCalendarEvent[]>(() => {
    const shifts: ScheduleCalendarEvent[] = [];
    for (let day = 1; day <= 31; day++) {
      for (let person = 0; person < 100; person++) {
        shifts.push({ id: `shift-${day}-${person}`, date: `2026-12-${String(day).padStart(2, '0')}`, title: ['Amanda Parker', 'Anthony Chen', 'Ashley Williams'][person % 3] + (person > 2 ? ` ${person + 1}` : ''), subtitle: person % 4 ? 'Operations team' : 'Customer support', slotLabel: person % 2 ? '16:00–00:00' : '08:00–16:00', category: person % 2 ? 'Evening shift' : 'Morning shift', tone: person % 2 ? 'info' : 'success' });
      }
    }
    shifts.push({ id: 'holiday', date: '2026-12-25', title: 'Christmas', category: 'Holiday', tone: 'warning' });
    shifts.push({ id: 'rotation', date: '2026-12-07', endDate: '2026-12-12', title: 'Support rotation', subtitle: 'Multi-day assignment', category: 'Rotation', tone: 'primary' });
    return shifts;
  }, []);
  return <div className="space-y-5"><Card title="Advanced shift calendar"><p className="mb-4 text-sm text-[var(--uie-text-secondary)]" role="status">{notice}</p><AdvancedScheduleCalendar events={events} initialAnchorDate="2026-12-05" initialView="month" onSelectEvent={event => setNotice(`${event.title}: ${event.date}${event.slotLabel ? `, ${event.slotLabel}` : ''}`)} /></Card><Suspense fallback={<AutoSkeleton />}><Card title="Multi-Resource Clinic & Operations Scheduler"><CalendarBlock resources={[{ id: 'dr-1', name: 'Dr. Ananya (Cardiology)' }, { id: 'dr-2', name: 'Dr. Kabir (Ortho)' }, { id: 'room-1', name: 'MRI Suite A' }]} events={[{ id: 'e1', title: 'Consultation', date: '2026-11-24', startHour: 9, durationHours: 1, resourceId: 'dr-1' }, { id: 'e2', title: 'Scan Review', date: '2026-11-25', startHour: 14, durationHours: 2, resourceId: 'room-1' }]} /></Card></Suspense></div>;
};

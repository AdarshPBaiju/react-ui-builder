import React, { Suspense } from 'react';
import { AutoSkeleton } from '../../../ui-engine/react/loading/AutoSkeleton';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';

const CalendarBlock = React.lazy(() => import('../../../ui-engine/plugins/calendar/CalendarBlock'));

export const CalendarPlayground: React.FC = () => (
  <Suspense fallback={<AutoSkeleton />}>
    <Card title="Multi-Resource Clinic & Operations Scheduler">
      <CalendarBlock
        resources={[
          { id: 'dr-1', name: 'Dr. Ananya (Cardiology)' },
          { id: 'dr-2', name: 'Dr. Kabir (Ortho)' },
          { id: 'room-1', name: 'MRI Suite A' },
        ]}
        events={[
          { id: 'e1', title: 'Consultation', date: '2026-11-24', startHour: 9, durationHours: 1, resourceId: 'dr-1' },
          { id: 'e2', title: 'Scan Review', date: '2026-11-25', startHour: 14, durationHours: 2, resourceId: 'room-1' },
        ]}
      />
    </Card>
  </Suspense>
);

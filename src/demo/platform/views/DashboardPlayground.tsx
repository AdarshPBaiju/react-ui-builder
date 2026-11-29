import React, { Suspense, useState } from 'react';
import { AutoSkeleton } from '../../../ui-engine/react/loading/AutoSkeleton';
import { ActivityFeed, ApprovalFlow } from '../../../ui-engine/plugins/workflows/WorkflowBlocks';

const DashboardCanvas = React.lazy(() => import('../../../ui-engine/plugins/dashboard/DashboardCanvas'));
const ChartBlock = React.lazy(() => import('../../../ui-engine/plugins/charts/ChartBlock'));
const KanbanBlock = React.lazy(() => import('../../../ui-engine/plugins/collections/KanbanBlock'));

export const DashboardPlayground: React.FC = () => {
  const [chartFilterId, setChartFilterId] = useState<string | null>(null);

  return (
    <Suspense fallback={<AutoSkeleton />}>
      <div className="space-y-4">
        <DashboardCanvas
          initialWidgets={[
            {
              id: 'w-rev',
              title: 'Revenue by Region (Click Bar to Cross-Filter)',
              colSpan: 6,
              render: () => (
                <ChartBlock
                  selectedId={chartFilterId}
                  onSelectPoint={(pt) => setChartFilterId((prev) => (prev === pt.id ? null : pt.id))}
                  data={[
                    { id: 'apac', label: 'APAC', value: 420 },
                    { id: 'emea', label: 'EMEA', value: 310 },
                    { id: 'na', label: 'NA', value: 540 },
                    { id: 'latam', label: 'LATAM', value: 190 },
                  ]}
                />
              ),
            },
            {
              id: 'w-approvals',
              title: 'Pending Approvals',
              colSpan: 6,
              render: () => (
                <ApprovalFlow
                  steps={[
                    { id: 's1', role: 'Finance Lead', approver: 'Priya S.', status: 'approved', slaText: 'Approved in 2h' },
                    { id: 's2', role: 'VP Operations', approver: 'Rohan M.', status: 'pending', slaText: 'Due in 4h' },
                  ]}
                />
              ),
            },
            {
              id: 'w-kanban',
              title: 'Deal Pipeline (Drag Cards Between Columns)',
              colSpan: 12,
              render: () => (
                <KanbanBlock
                  columns={[
                    { id: 'new', title: 'Qualified' },
                    { id: 'review', title: 'Legal Review' },
                    { id: 'won', title: 'Closed Won' },
                  ]}
                  items={[
                    { id: 'k1', title: 'Acme Robotics Enterprise', columnId: 'new', subtitle: '$48,000 ARR', tag: 'APAC' },
                    { id: 'k2', title: 'Helios Grid Expansion', columnId: 'review', subtitle: '$92,000 ARR', tag: 'EMEA' },
                    { id: 'k3', title: 'Northstar Biotech', columnId: 'won', subtitle: '$31,500 ARR', tag: 'NA' },
                  ]}
                />
              ),
            },
          ]}
          catalogWidgets={[
            {
              id: 'w-activity',
              title: 'Live Activity & Mentions',
              colSpan: 6,
              render: () => (
                <ActivityFeed
                  entries={[
                    { id: 'a1', actor: 'Priya S.', message: 'Approved INV-2026-041 for settlement.', timestamp: '12m ago' },
                  ]}
                />
              ),
            },
          ]}
        />
      </div>
    </Suspense>
  );
};

import React, { Suspense } from 'react';
import { AutoSkeleton } from '../../../ui-engine/react/loading/AutoSkeleton';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';

const FlowCanvas = React.lazy(() => import('../../../ui-engine/plugins/flow/FlowCanvas'));

export const FlowPlayground: React.FC = () => (
  <Suspense fallback={<AutoSkeleton />}>
    <Card title="Visual Approval & ETL Workflow Canvas">
      <FlowCanvas
        initialNodes={[
          { id: 'n1', label: 'Invoice Submitted', kind: 'trigger', x: 40, y: 80 },
          { id: 'n2', label: 'Amount > $10,000?', kind: 'condition', x: 280, y: 80 },
          { id: 'n3', label: 'CFO Approval', kind: 'approval', x: 540, y: 80 },
        ]}
        initialEdges={[
          { id: 'e1', source: 'n1', target: 'n2' },
          { id: 'e2', source: 'n2', target: 'n3', label: 'True' },
        ]}
      />
    </Card>
  </Suspense>
);

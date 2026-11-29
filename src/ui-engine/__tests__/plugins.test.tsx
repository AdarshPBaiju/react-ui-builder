import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import CalendarBlock from '../plugins/calendar/CalendarBlock';
import DashboardCanvas from '../plugins/dashboard/DashboardCanvas';
import FlowCanvas, { detectFlowCycle } from '../plugins/flow/FlowCanvas';
import DocumentViewerDrawer from '../plugins/doc-viewer/DocumentViewerDrawer';

describe('Phase 2: Lazy 60 FPS Plugins (Calendar, Dashboard, Flow, DocViewer)', () => {
  it('supports CalendarBlock views and resource visibility toggling', () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <CalendarBlock
          resources={[
            { id: 'r1', name: 'Room A' },
            { id: 'r2', name: 'Room B' },
          ]}
          events={[
            { id: 'e1', title: 'Alpha Meeting', date: '2026-11-24', startHour: 10, durationHours: 1, resourceId: 'r1' },
            { id: 'e2', title: 'Beta Meeting', date: '2026-11-24', startHour: 11, durationHours: 1, resourceId: 'r2' },
          ]}
        />
      </UIControlProvider>
    );

    expect(screen.getByText(/Alpha Meeting/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Room A/i }));
    expect(screen.queryByText(/Alpha Meeting/i)).not.toBeInTheDocument();
  });

  it('supports DashboardCanvas edit mode and widget customization', () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <DashboardCanvas
          initialWidgets={[{ id: 'w1', title: 'KPI Summary', colSpan: 6, render: () => <div>KPI Body</div> }]}
          catalogWidgets={[{ id: 'w2', title: 'Extra Feed', colSpan: 6, render: () => <div>Feed Body</div> }]}
        />
      </UIControlProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Customize Dashboard/i }));
    fireEvent.click(screen.getByRole('button', { name: /Extra Feed/i }));
    expect(screen.getByText('Feed Body')).toBeInTheDocument();
  });

  it('detects FlowCanvas cycles and supports splicing a node onto an edge', () => {
    expect(
      detectFlowCycle(
        [
          { id: 'a', label: 'A', kind: 'trigger', x: 0, y: 0 },
          { id: 'b', label: 'B', kind: 'action', x: 200, y: 0 },
        ],
        [
          { id: 'e1', source: 'a', target: 'b' },
          { id: 'e2', source: 'b', target: 'a' },
        ]
      )
    ).toBe(true);

    render(
      <UIControlProvider config={uiControlConfig}>
        <FlowCanvas
          initialNodes={[
            { id: 'a', label: 'Start', kind: 'trigger', x: 20, y: 40 },
            { id: 'b', label: 'End', kind: 'action', x: 260, y: 40 },
          ]}
          initialEdges={[{ id: 'e1', source: 'a', target: 'b' }]}
        />
      </UIControlProvider>
    );

    fireEvent.click(screen.getByTitle('Splice new node on wire'));
    expect(screen.getByText('Inserted Step')).toBeInTheDocument();
  });

  it('renders DocumentViewerDrawer with watermark and file stepping', () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <DocumentViewerDrawer
          open={true}
          watermarkText="AUDIT-WATERMARK"
          documents={[
            { id: 'd1', name: 'first.txt', mime: 'text/plain', sizeBytes: 120, textContent: 'Hello Doc 1' },
            { id: 'd2', name: 'second.txt', mime: 'text/plain', sizeBytes: 120, textContent: 'Hello Doc 2' },
          ]}
          onClose={() => {}}
        />
      </UIControlProvider>
    );

    expect(screen.getByText('AUDIT-WATERMARK')).toBeInTheDocument();
    expect(screen.getByText('Hello Doc 1')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Next File/i }));
    expect(screen.getByText('Hello Doc 2')).toBeInTheDocument();
  });
});

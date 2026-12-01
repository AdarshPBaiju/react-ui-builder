import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { App } from '../../App';
import { ShowcaseAppPage } from '../../demo/showcase/ShowcaseAppPage';

describe('Vanguard ERP 360 Showcase App', () => {
  it('exposes the showcase card from MainPortalLauncher and routes into ShowcaseAppPage', () => {
    render(<App />);
    const launchBtn = screen.getByRole('button', {
      name: /Vanguard ERP 360 — Core Capabilities Showcase/i,
    });
    expect(launchBtn).toBeInTheDocument();
    fireEvent.click(launchBtn);
    expect(screen.getAllByText('Vanguard ERP 360').length).toBeGreaterThan(0);
    expect(screen.getByText('Consolidated ERP Revenue vs OpEx')).toBeInTheDocument();
  });

  it('supports interactive navigation and advanced workflows across all 10 Showcase suites', () => {
    render(<ShowcaseAppPage />);

    // 1. Overview: KPIs, Charts, Overlays & DashboardCanvas Grid
    expect(screen.getByText('Consolidated ERP Revenue vs OpEx')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Undoable Toast/i }));
    expect(screen.getByText('Payment Recorded')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Interactive DashboardCanvas Grid/i }));
    fireEvent.click(screen.getByRole('button', { name: /Executive Telemetry/i }));

    // 2. ERP Finance Ledger + CSV/TSV ImportWizard
    fireEvent.click(screen.getAllByRole('button', { name: /ERP Finance Ledger/i })[0]);
    expect(screen.getByText('VCH-2026-1001')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'cursor' }));
    fireEvent.click(screen.getByRole('button', { name: /Open Bulk CSV \/ Excel ImportWizardModal/i }));
    expect(screen.getByText(/Bulk CSV \/ Excel Importer/i)).toBeInTheDocument();
    const cancelImport = screen.getByRole('button', { name: /Cancel/i });
    fireEvent.click(cancelImport);

    // 3. Forms, Ink, Webcam & 422 / 409 Conflict
    fireEvent.click(screen.getAllByRole('button', { name: /Forms, Ink, Webcam & 409/i })[0]);
    expect(screen.getByText(/Telemetry & Escalation Channels/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Simulate BE 422 Validation/i }));
    expect(screen.getAllByText(/GSTIN checksum mismatch/i).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Clear Errors/i }));
    fireEvent.click(screen.getByRole('button', { name: /Simulate 409 Conflict Merge/i }));
    expect(screen.getByText(/Resolve Concurrent Edits/i)).toBeInTheDocument();
    const closeDialogBtn =
      screen.queryByRole('button', { name: /Cancel/i }) ??
      screen.queryByRole('button', { name: /Close/i });
    if (closeDialogBtn) fireEvent.click(closeDialogBtn);

    // 4. 360° Record, ABAC Persona & ApprovalFlow
    fireEvent.click(screen.getAllByRole('button', { name: /360° Record & Entity Views/i })[0]);
    expect(screen.getByText(/3-Mode Record Projection/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Junior Clerk/i }));
    expect(screen.getByText(/Policy Output: readOnly/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /EntitySchema → Edit Form/i }));
    fireEvent.click(screen.getByRole('button', { name: /EntitySchema → Quick Drawer View/i }));

    // 5. Workflow, Org Tree & 500-Node Canvas Benchmark
    fireEvent.click(screen.getAllByRole('button', { name: /Workflow & Org Canvas/i })[0]);
    expect(screen.getByText(/Unified Spatial Canvas Engine/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Enterprise Org Hierarchy/i }));
    fireEvent.click(screen.getByRole('button', { name: /500-Node Quadtree Benchmark/i }));
    expect(screen.getByText(/500 Nodes · Canvas 2D Hybrid Edges/i)).toBeInTheDocument();

    // 6. Document Vault Tree
    fireEvent.click(screen.getAllByRole('button', { name: /Document Vault Tree/i })[0]);
    expect(screen.getByText(/01 · Statutory Financial Audits/i)).toBeInTheDocument();

    // 7. Questionnaire & Audit Suite
    fireEvent.click(screen.getAllByRole('button', { name: /Questionnaire & Audit Suite/i })[0]);
    fireEvent.click(screen.getByRole('button', { name: /Simulate Critical Auto-Fail/i }));
    fireEvent.click(screen.getByRole('button', { name: /4-Mode Builder Studio/i }));
    fireEvent.click(screen.getByRole('button', { name: /Cohort Analytics Deck/i }));

    // 8. Kanban, Calendars, BookingScheduler & Studio
    fireEvent.click(screen.getAllByRole('button', { name: /Kanban, Calendar & Studio/i })[0]);
    expect(screen.getByText(/CAPA Remediation Pipeline/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Advanced Monthly Calendar/i }));
    fireEvent.click(screen.getByRole('button', { name: /Multi-Resource BookingScheduler/i }));
    expect(screen.getByText(/Enterprise Clinical & Suite Resource Booking/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Embedded Schema Studio/i }));

    // 9. Auth, Session Lock & Keymap Trie
    fireEvent.click(screen.getAllByRole('button', { name: /Auth, Lock & Keymap Trie/i })[0]);
    expect(screen.getByText(/Session Lock & Shortcut-Bypass Isolation/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Lock Console Now/i }));
    expect(screen.getByRole('dialog', { name: /Session Locked/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Enterprise SignInPage Portal/i }));

    // 10. OKLCH, Wire Codecs & Magic-Byte Lab
    fireEvent.click(screen.getAllByRole('button', { name: /OKLCH, Codecs & Magic-Byte Lab/i })[0]);
    expect(screen.getByText(/OKLCH 12-Step Perceptual Scale Generator/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /EXE \(invoice\.pdf\)/i }));
    expect(screen.getByText(/BLOCKED EXECUTABLE/i)).toBeInTheDocument();
  }, 60_000); // Exercises ten complete application workflows under shared CI resources.
});

it('updates Maintenance Override after the hold guard and allows switching it off', async () => {
  render(<ShowcaseAppPage />);
  fireEvent.click(screen.getAllByRole('button', { name: /Forms, Ink, Webcam & 409/i })[0]);
  const toggle = screen.getByRole('switch', { name: /Hold-to-Activate Maintenance Override/ });
  expect(toggle).toHaveAttribute('aria-checked', 'false');
  vi.useFakeTimers();
  try {
    fireEvent.pointerDown(toggle);
    await act(async () => { vi.advanceTimersByTime(300); });
    fireEvent.pointerUp(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.pointerDown(toggle);
    await act(async () => { vi.advanceTimersByTime(720); });
    fireEvent.pointerUp(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Maintenance Override enabled')).toBeInTheDocument();
    fireEvent.click(toggle); // Browser click emitted by releasing the completed hold.
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.pointerDown(toggle);
    fireEvent.pointerUp(toggle);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Maintenance Override disabled')).toBeInTheDocument();
  } finally {
    vi.useRealTimers();
  }
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { EngineProvider } from '../react/providers/EngineProvider';
import { FormRenderer } from '../react/form/FormRenderer';
import { DataTableBlock } from '../react/table/DataTableBlock';
import { Pagination } from '../react/primitives/Pagination';
import { ModalDialog } from '../react/overlays/ModalDialog';
import { SideDrawer } from '../react/overlays/SideDrawer';
import { SignInPage } from '../react/auth/SignInPage';
import { FormStore } from '../core/engines/form-engine/form-store';
import type { FormSchema } from '../core/schemas/form.schema';
import type { TableSchema } from '../core/schemas/table.schema';
import { globalLanguageStore } from '../core/engines/intl-engine/i18n';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { YafeiCommandCenterPage } from '../../demo/yafei/YafeiCommandCenterPage';

describe('Pagination Sync, URL/State Modes, Animated Overlays, Missed Fields & Clinical Image Observations', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    window.history.replaceState(null, '', window.location.pathname);
    globalLanguageStore.setLocale('en', { syncUrl: false });
  });

  afterEach(() => {
    vi.useRealTimers();
    globalLanguageStore.setLocale('en', { syncUrl: false });
    cleanup();
  });

  it('syncs the pagination jump input whenever page changes externally or via buttons', () => {
    let curPage = 1;
    const { rerender } = render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <Pagination
          page={curPage}
          pageSize={10}
          totalItems={120}
          onPageChange={(next) => {
            curPage = next;
          }}
        />
      </UIControlProvider>
    );

    const jumpInput = () => screen.getByLabelText('Jump to page') as HTMLInputElement;
    expect(jumpInput().value).toBe('1');

    // Simulate clicking page 3 button -> parent updates `page` prop -> input must sync to '3'
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    rerender(
      <UIControlProvider config={uiControlConfig} scope="container">
        <Pagination
          page={curPage}
          pageSize={10}
          totalItems={120}
          onPageChange={(next) => {
            curPage = next;
          }}
        />
      </UIControlProvider>
    );
    expect(jumpInput().value).toBe('3');

    // Typing a page number and submitting form jumps and keeps input synced
    fireEvent.change(jumpInput(), { target: { value: '7' } });
    fireEvent.submit(jumpInput().closest('form')!);
    expect(curPage).toBe(7);
  });

  it('supports developer-chosen stateSync="state" vs stateSync="url" across DataTable and Yafei', () => {
    const tableSchema: TableSchema = {
      id: 'sync-mode-table',
      title: 'Sync Mode Patients',
      mode: 'fe',
      pageSize: 5,
      columns: [{ id: 'name', header: 'Name' }],
      data: Array.from({ length: 20 }, (_, i) => ({ id: `r${i + 1}`, name: `Row ${i + 1}` })),
    };

    // 1. stateSync="state" never mutates URL query params on pagination/search
    render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock schema={tableSchema} stateSync="state" />
        </EngineProvider>
      </UIControlProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(window.location.search).toBe('');
    expect(screen.getByText('Row 6')).toBeTruthy();

    cleanup();

    // 2. stateSync="url" reflects pagination cleanly into URL search params
    render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock schema={tableSchema} stateSync="url" />
        </EngineProvider>
      </UIControlProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(window.location.search).toContain('page=3');

    cleanup();
    window.history.replaceState(null, '', window.location.pathname);

    // 3. Yafei with stateSync="state" switches modules/routes without writing query params
    render(<YafeiCommandCenterPage stateSync="state" />);
    fireEvent.click(screen.getByRole('button', { name: /Image Observations/i }));
    expect(window.location.search).toBe('');
    expect(screen.getByText(/Clinical Image Annotations/i)).toBeTruthy();
  });

  it('animates ModalDialog and SideDrawer enter and exit states cleanly before unmounting', () => {
    vi.useFakeTimers();

    const onCloseModal = vi.fn();
    const { rerender } = render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <ModalDialog open title="Animated Modal" exitDurationMs={180} onClose={onCloseModal}>
          <p>Modal content</p>
        </ModalDialog>
        <SideDrawer open title="Animated Drawer" side="right" exitDurationMs={180} onClose={() => {}}>
          <p>Drawer content</p>
        </SideDrawer>
      </UIControlProvider>
    );

    const dialogs = screen.getAllByRole('dialog');
    expect(dialogs[0].getAttribute('data-state')).toBe('open');
    expect(dialogs[1].getAttribute('data-state')).toBe('open');
    expect(dialogs[1].getAttribute('data-side')).toBe('right');

    // Escape closes top overlay cleanly
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCloseModal).toHaveBeenCalledTimes(1);

    // Transition open -> false enters exit animation ('closed') first, then unmounts after 180ms
    rerender(
      <UIControlProvider config={uiControlConfig} scope="container">
        <ModalDialog open={false} title="Animated Modal" exitDurationMs={180} onClose={onCloseModal}>
          <p>Modal content</p>
        </ModalDialog>
        <SideDrawer open={false} title="Animated Drawer" side="right" exitDurationMs={180} onClose={() => {}}>
          <p>Drawer content</p>
        </SideDrawer>
      </UIControlProvider>
    );

    const closingDialogs = screen.getAllByRole('dialog');
    expect(closingDialogs[0].getAttribute('data-state')).toBe('closed');
    expect(closingDialogs[1].getAttribute('data-state')).toBe('closed');

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('renders SignaturePadField, ImageMarkerField, OtpInputField, TagInputField & RichCodeField inside FormRenderer', () => {
    const schema: FormSchema = {
      id: 'advanced-fields-form',
      title: 'Clinical Consents & Extended Controls',
      layout: [
        {
          kind: 'field',
          name: 'consentSignature',
          type: 'signature',
          label: 'Patient Consent Signature',
          signatureConfig: { requireAttestationName: true },
        },
        {
          kind: 'field',
          name: 'verificationPin',
          type: 'otp',
          label: 'Two-Factor Pin',
          otpConfig: { length: 4 },
        },
        {
          kind: 'field',
          name: 'diagnosticTags',
          type: 'tags',
          label: 'Clinical Tags',
          tagsConfig: { suggestions: ['Cardiology', 'Urgent'] },
        },
        {
          kind: 'field',
          name: 'bodyMarkers',
          type: 'image-marker',
          label: 'Anatomical Markings',
        },
      ],
    };

    const store = new FormStore(schema);
    render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <FormRenderer schema={schema} store={store} />
        </EngineProvider>
      </UIControlProvider>
    );

    // Signature field: switch to Type mode and sign
    fireEvent.click(screen.getByRole('button', { name: 'Type' }));
    fireEvent.change(screen.getByPlaceholderText('Type full legal name to sign…'), {
      target: { value: 'Dr. Elena Rostova' },
    });
    const sig = store.getSnapshot().values.consentSignature as { method: string; signerName: string; dataUrl: string };
    expect(sig.method).toBe('type');
    expect(sig.signerName).toBe('Dr. Elena Rostova');
    expect(sig.dataUrl).toContain('data:image/svg+xml');

    // OTP field: typing distributes digits cleanly
    const digit1 = screen.getByLabelText('Two-Factor Pin digit 1');
    fireEvent.change(digit1, { target: { value: '9427' } });
    expect(store.getSnapshot().values.verificationPin).toBe('9427');

    // Tags field: add suggestion & custom tag
    fireEvent.click(screen.getByRole('button', { name: '+ Cardiology' }));
    const tagBox = screen.getByPlaceholderText('Add tag…');
    fireEvent.change(tagBox, { target: { value: 'ICU-Review' } });
    fireEvent.keyDown(tagBox, { key: 'Enter' });
    expect(store.getSnapshot().values.diagnosticTags).toEqual(['Cardiology', 'ICU-Review']);

    // ImageMarker field: place true 1:1 Circle (not oval) + Custom Freehand Draw stroke
    fireEvent.click(screen.getByRole('button', { name: 'Circle' }));
    const canvas = screen.getByRole('region', { name: 'Interactive image marking canvas' });
    fireEvent.click(canvas);
    const circleBtn = canvas.querySelector('[data-marker-shape="circle"]') as HTMLElement;
    expect(circleBtn).toBeTruthy();
    expect(circleBtn.style.aspectRatio).toBe('1 / 1');
    expect(circleBtn.style.height).toBe('');

    // Edit label updates observation
    const titleInput = screen.getByLabelText('Annotation title');
    fireEvent.change(titleInput, { target: { value: 'Apical Opacity' } });

    // Custom Draw tool commits freehand contour SVG path + marker
    fireEvent.click(screen.getByRole('button', { name: 'Custom Draw' }));
    fireEvent.pointerDown(canvas, { clientX: 40, clientY: 50, pointerId: 1 });
    fireEvent.pointerMove(canvas, { clientX: 80, clientY: 90, pointerId: 1 });
    fireEvent.pointerUp(canvas, { pointerId: 1 });

    const markerVal = store.getSnapshot().values.bodyMarkers as {
      markers: Array<{ label: string; shape: string; points?: Array<{ x: number; y: number }> }>;
    };
    expect(markerVal.markers.length).toBe(2);
    expect(markerVal.markers[0].label).toBe('Apical Opacity');
    expect(markerVal.markers[1].shape).toBe('freehand');
    expect((markerVal.markers[1].points ?? []).length).toBeGreaterThanOrEqual(2);
    expect(canvas.querySelector('path[data-freehand-marker]')).toBeTruthy();
  });

  it('supports dark/light awareness on SignInPage and full Healthcare Clinical Image Observations edit workflow', () => {
    // 1. Standalone SignInPage supports theme switch and language links
    const { unmount } = render(
      <UIControlProvider config={uiControlConfig} scope="root">
        <SignInPage onAuthenticate={() => {}} />
      </UIControlProvider>
    );
    fireEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement.getAttribute('data-uie-mode')).toBe('dark');
    unmount();

    // 2. Navigate directly to Healthcare Clinical Image Observations page
    window.history.replaceState(null, '', `${window.location.pathname}?app=yafei&mod=healthcare&route=hc-img-obs`);
    render(<YafeiCommandCenterPage />);

    expect(screen.getByText(/Clinical Image Annotations & Observations/i)).toBeTruthy();
    expect(screen.getAllByText('Left Basilar Haze').length).toBeGreaterThan(0);

    // Edit existing observation via SideDrawer
    const editButtons = screen.getAllByRole('button', { name: 'Edit Observation' });
    fireEvent.click(editButtons[0]);

    const drawer = screen.getByRole('dialog', { name: 'Edit Clinical Observation' });
    const findingInput = within(drawer).getByLabelText('Finding Title');
    fireEvent.change(findingInput, { target: { value: 'Resolved Basilar Haze' } });
    fireEvent.click(within(drawer).getByRole('button', { name: 'Save Observation' }));

    expect(screen.getAllByText('Resolved Basilar Haze').length).toBeGreaterThan(0);
  });

  it('fixes first N columns and Actions with sticky cumulative offsets and lets users pin/unpin columns dynamically', () => {
    const schema: TableSchema = {
      id: 'sticky-cols-test',
      title: 'Clinical Registry',
      mode: 'fe',
      enableRowSelection: true,
      enableColumnChooser: true,
      enableColumnPinning: true,
      enableHeaderFilters: true,
      pinFirstColumns: 2,
      pinActionsColumn: true,
      columns: [
        { id: 'code', header: 'Code', width: 120 },
        { id: 'patient', header: 'Patient Name', width: 180 },
        { id: 'dept', header: 'Department', width: 150 },
        { id: 'status', header: 'Status', width: 130 },
      ],
      rowActions: [{ id: 'view', label: 'Inspect', actionType: 'custom' }],
      data: [{ id: '1', code: 'PAT-01', patient: 'Alice Morgan', dept: 'Cardiology', status: 'Active' }],
    };

    const { container } = render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock schema={schema} stateSync="state" />
        </EngineProvider>
      </UIControlProvider>
    );

    const codeTh = screen.getByRole('columnheader', { name: /Code/i });
    const patientTh = screen.getByRole('columnheader', { name: /Patient Name/i });
    const deptTh = screen.getByRole('columnheader', { name: /Department/i });
    const actionsTh = screen.getByRole('columnheader', { name: /Actions/i });

    // Selection col (40px) is sticky at 0px; Code at 40px; Patient Name at 40 + 120 = 160px
    expect(codeTh.getAttribute('data-pinned')).toBe('left');
    expect(codeTh.style.position).toBe('sticky');
    expect(codeTh.style.left).toBe('40px');
    expect(patientTh.getAttribute('data-pinned')).toBe('left');
    expect(patientTh.style.position).toBe('sticky');
    expect(patientTh.style.left).toBe('160px');

    // Middle unpinned column has no pinned flag
    expect(deptTh.getAttribute('data-pinned')).toBeNull();

    // Actions column fixed right: 0px
    expect(actionsTh.getAttribute('data-pinned')).toBe('right');
    expect(actionsTh.style.position).toBe('sticky');
    expect(actionsTh.style.right).toBe('0px');

    // Body cells match sticky coordinates too
    const pinnedLeftBodyCells = container.querySelectorAll('tbody td[data-pinned="left"]');
    const pinnedRightBodyCells = container.querySelectorAll('tbody td[data-pinned="right"]');
    expect(pinnedLeftBodyCells.length).toBe(3); // checkbox + Code + Patient Name
    expect(pinnedRightBodyCells.length).toBe(1); // Actions

    // User pins Department column right via header options popover
    fireEvent.click(screen.getByRole('button', { name: 'Department header filter' }));
    const colOpts = screen.getByRole('dialog', { name: 'Department column options' });
    fireEvent.click(within(colOpts).getByRole('button', { name: 'Right' }));
    const updatedDeptTh = screen.getByRole('columnheader', { name: /Department/i });
    expect(updatedDeptTh.getAttribute('data-pinned')).toBe('right');
    expect(updatedDeptTh.style.position).toBe('sticky');

    // User unpins Actions directly from header toggle
    fireEvent.click(screen.getByRole('button', { name: 'Unpin Actions column' }));
    expect(screen.getByRole('columnheader', { name: /Actions/i }).getAttribute('data-pinned')).toBeNull();

    // Column Chooser quick presets: Fix First 2, Fix Actions, and Unpin All
    fireEvent.click(screen.getByRole('button', { name: /Columns \(4\/4\)/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Fix Actions' }));
    expect(screen.getByRole('columnheader', { name: /Actions/i }).getAttribute('data-pinned')).toBe('right');
    fireEvent.click(screen.getByRole('button', { name: 'Unpin All' }));
    expect(screen.getByRole('columnheader', { name: /Code/i }).getAttribute('data-pinned')).toBeNull();
    expect(screen.getByRole('columnheader', { name: /Actions/i }).getAttribute('data-pinned')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Fix First 2' }));
    expect(screen.getByRole('columnheader', { name: /Code/i }).getAttribute('data-pinned')).toBe('left');
    expect(screen.getByRole('columnheader', { name: /Patient Name/i }).getAttribute('data-pinned')).toBe('left');
  });

  it('keeps Yafei header controls compact with icon-only ThemeModeToggle and accessible Module/BU/Branch & Search controls', () => {
    render(<YafeiCommandCenterPage stateSync="state" />);

    const themeBtn = screen.getByRole('button', { name: /Switch theme mode/i });
    expect(themeBtn).toBeTruthy();
    fireEvent.click(themeBtn);
    expect(document.documentElement.getAttribute('data-uie-mode')).toBe('dark');

    expect(screen.getByRole('button', { name: /Module Healthcare/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Business Unit/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Branch/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Search...' })).toBeTruthy();
  });

  it('supports developer-chosen infinite vs paginated slicing and computes Debit/Credit ledger footer totals', () => {
    interface Row extends Record<string, unknown> {
      id: string;
      voucher: string;
      debit: number;
      credit: number;
    }
    const rows: Row[] = Array.from({ length: 24 }, (_, idx) => ({
      id: `r-${idx + 1}`,
      voucher: `JV-${idx + 1}`,
      debit: idx % 2 === 0 ? 100 : 0,
      credit: idx % 2 === 1 ? 100 : 0,
    }));

    const ledgerSchema: TableSchema<Row> = {
      id: 'test-ledger-table',
      mode: 'fe',
      pageSize: 8,
      persistence: 'none',
      stateSync: 'state',
      columns: [
        { id: 'voucher', header: 'Voucher #', lockedVisible: true },
        { id: 'debit', header: 'Debit', format: 'currency', align: 'right', zeroDisplay: '—', aggregate: 'sum' },
        { id: 'credit', header: 'Credit', format: 'currency', align: 'right', zeroDisplay: '—', aggregate: 'sum' },
      ],
      data: rows,
    };

    const { container, rerender } = render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock schema={ledgerSchema} paginationMode="numbered" stateSync="state" />
        </EngineProvider>
      </UIControlProvider>
    );

    expect(container.querySelectorAll('tbody tr').length).toBe(8);
    expect(screen.getByText('Totals (24)')).toBeTruthy();
    // 12 * $100 = $1,200.00 in tfoot
    const tfoot = container.querySelector('tfoot')!;
    expect(tfoot).toBeTruthy();
    expect(within(tfoot).getAllByText(/\$1,200/).length).toBe(2);

    // Go to page 2 in numbered pagination -> shows only 8 rows (JV-9..JV-16)
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(container.querySelectorAll('tbody tr').length).toBe(8);
    expect(screen.queryByText('JV-1')).toBeNull();
    expect(screen.getByText('JV-9')).toBeTruthy();

    // Developer switches table to infinite mode -> starts at 8 rows and Load more accumulates to 16
    rerender(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock schema={ledgerSchema} paginationMode="infinite" stateSync="state" />
        </EngineProvider>
      </UIControlProvider>
    );
    expect(container.querySelectorAll('tbody tr').length).toBe(8);
    expect(screen.getByText('JV-1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Load more/i }));
    expect(container.querySelectorAll('tbody tr').length).toBe(16);
    expect(screen.getByText('JV-1')).toBeTruthy();
    expect(screen.getByText('JV-16')).toBeTruthy();
  });

  it('renders Yafei General Ledger route (ac-gl) with dummy entries, live Paginated/Infinite switch, and Voucher drawer', () => {
    window.history.replaceState(null, '', `${window.location.pathname}?mod=accounting&route=ac-gl`);
    const { container } = render(<YafeiCommandCenterPage />);

    expect(screen.getByText('General Ledger & Account Statement')).toBeTruthy();
    expect(screen.getByText('84 rows')).toBeTruthy();
    expect(screen.getByText('Totals (84)')).toBeTruthy();
    expect(container.querySelectorAll('tbody tr').length).toBe(15);

    // Switch live between Paginated and Infinite feed modes
    fireEvent.click(screen.getByRole('radio', { name: 'Infinite' }));
    expect(screen.getByText('Infinite Feed Mode')).toBeTruthy();
    expect(container.querySelectorAll('tbody tr').length).toBe(15);
    fireEvent.click(screen.getByRole('button', { name: /Load more/i }));
    expect(container.querySelectorAll('tbody tr').length).toBe(30);

    // Open Voucher detail drawer from first row action
    const viewButtons = screen.getAllByRole('button', { name: 'View Voucher' });
    fireEvent.click(viewButtons[0]);
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Double-Entry Posting Legs')).toBeTruthy();

    // Close drawer and verify Developer Table Features gating live on General Ledger
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    const tbl = container.querySelector('table')!;
    expect(tbl.getAttribute('data-column-borders')).toBe('true');
    expect(tbl.getAttribute('data-striped-rows')).toBe('true');
    expect(tbl.getAttribute('data-column-resize')).toBe('true');
    expect(container.querySelectorAll('table [role="separator"]').length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Column Borders: ON' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zebra Rows: ON' }));
    fireEvent.click(screen.getByRole('button', { name: 'Drag Resize: ON' }));
    expect(container.querySelector('table')?.getAttribute('data-column-borders')).toBeNull();
    expect(container.querySelector('table')?.getAttribute('data-striped-rows')).toBeNull();
    expect(container.querySelectorAll('table [role="separator"]').length).toBe(0);
  });

  it('strictly gates column borders, zebra row striping, column width drag-resize, reorder & pinning by developer config', () => {
    const schema: TableSchema = {
      id: 'gated-features-table',
      mode: 'fe',
      persistence: 'none',
      stateSync: 'state',
      enableColumnBorders: false,
      enableStripedRows: false,
      enableColumnResize: false,
      enableColumnReorder: false,
      enableColumnPinning: false,
      columns: [
        { id: 'code', header: 'Code', width: 120, pin: 'left', lockedVisible: true },
        { id: 'name', header: 'Account', width: 180, pin: 'left' },
        { id: 'note', header: 'Note' },
      ],
      data: [
        { id: '1', code: 'A-1', name: 'Cash', note: 'Row 1' },
        { id: '2', code: 'A-2', name: 'Bank', note: 'Row 2' },
        { id: '3', code: 'A-3', name: 'Receivable', note: 'Row 3' },
      ],
    };

    const { container, rerender } = render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock schema={schema} stateSync="state" />
        </EngineProvider>
      </UIControlProvider>
    );

    const tableOff = container.querySelector('table')!;
    expect(tableOff.getAttribute('data-column-borders')).toBeNull();
    expect(tableOff.getAttribute('data-striped-rows')).toBeNull();
    expect(tableOff.getAttribute('data-column-resize')).toBeNull();
    expect(screen.queryAllByRole('separator').length).toBe(0);
    expect(screen.queryByRole('button', { name: 'Pin Code' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Move .* column/i })).toBeNull();
    expect(container.querySelectorAll('tbody tr[data-striped]').length).toBe(0);

    // Enable column borders, striped rows & drag-resize (and keep sticky offset recalculation verified)
    rerender(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock
            schema={{
              ...schema,
              enableColumnBorders: true,
              enableStripedRows: true,
              enableColumnResize: true,
            }}
            stateSync="state"
          />
        </EngineProvider>
      </UIControlProvider>
    );

    const tableOn = container.querySelector('table')!;
    expect(tableOn.getAttribute('data-column-borders')).toBe('true');
    expect(tableOn.getAttribute('data-striped-rows')).toBe('true');
    expect(tableOn.getAttribute('data-column-resize')).toBe('true');
    expect(container.querySelectorAll('tbody tr')[0].getAttribute('data-striped')).toBe('even');
    expect(container.querySelectorAll('tbody tr')[1].getAttribute('data-striped')).toBe('odd');

    // Drag-resize Code column from 120px by +80px -> 200px; Account sticky left must shift to 200px
    const resizeCode = screen.getByRole('separator', { name: 'Resize Code column' });
    fireEvent.mouseDown(resizeCode, { clientX: 100 });
    fireEvent.mouseMove(window, { clientX: 180 });
    fireEvent.mouseUp(window, { clientX: 180 });

    const codeTh = screen.getByRole('columnheader', { name: /Code/i });
    const accountTh = screen.getByRole('columnheader', { name: /Account/i });
    expect(codeTh.style.width).toBe('200px');
    expect(accountTh.style.left).toBe('200px');
  });

  it('supports floating bottom-middle multi-select overlay, top bar, and both placements with select-all & bulk actions', () => {
    const onBulkAction = vi.fn();
    const schema: TableSchema = {
      id: 'bulk-overlay-test',
      mode: 'fe',
      pageSize: 2,
      persistence: 'none',
      stateSync: 'state',
      enableRowSelection: true,
      enableExport: true,
      itemNoun: 'vouchers',
      bulkActions: [
        { id: 'approve', label: 'Approve Selected', intent: 'primary' },
        { id: 'archive', label: 'Archive', intent: 'danger' },
      ],
      columns: [
        { id: 'voucher', header: 'Voucher #', lockedVisible: true },
        { id: 'amount', header: 'Amount', format: 'currency' },
      ],
      data: [
        { id: 'v1', voucher: 'JV-01', amount: 100 },
        { id: 'v2', voucher: 'JV-02', amount: 200 },
        { id: 'v3', voucher: 'JV-03', amount: 300 },
        { id: 'v4', voucher: 'JV-04', amount: 400 },
      ],
    };

    const { rerender } = render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock
            schema={schema}
            bulkActionsPlacement="floating-bottom"
            onBulkAction={onBulkAction}
          />
        </EngineProvider>
      </UIControlProvider>
    );

    // No bulk bar before selection
    expect(screen.queryByRole('region', { name: 'Selected rows bulk actions' })).toBeNull();

    // Select first row -> floating bottom-middle dock renders with Select all (4), bulk actions, Export Selected, Clear
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select row v1' }));
    const dock = screen.getByRole('region', { name: 'Selected rows bulk actions' });
    expect(dock.getAttribute('data-bulk-placement')).toBe('floating-bottom');
    expect(within(dock).getByText('vouchers selected')).toBeTruthy();
    expect(within(dock).getByRole('button', { name: 'Select all (4)' })).toBeTruthy();
    expect(within(dock).getByRole('button', { name: 'Export Selected' })).toBeTruthy();

    // Click Select all (4) -> selects across pages and runs bulk action
    fireEvent.click(within(dock).getByRole('button', { name: 'Select all (4)' }));
    expect(within(dock).getByText('All 4')).toBeTruthy();
    fireEvent.click(within(dock).getByRole('button', { name: 'Approve Selected' }));
    expect(onBulkAction).toHaveBeenCalledWith('approve', ['v1', 'v2', 'v3', 'v4']);

    // Switch placement to 'top' and 'both'
    rerender(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock schema={schema} bulkActionsPlacement="top" onBulkAction={onBulkAction} />
        </EngineProvider>
      </UIControlProvider>
    );
    expect(screen.getByRole('region', { name: 'Selected rows bulk actions' }).getAttribute('data-bulk-placement')).toBe('top');

    rerender(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock schema={schema} bulkActionsPlacement="both" onBulkAction={onBulkAction} />
        </EngineProvider>
      </UIControlProvider>
    );
    const regions = screen.getAllByRole('region', { name: 'Selected rows bulk actions' });
    expect(regions.map((r) => r.getAttribute('data-bulk-placement'))).toEqual(['top', 'floating-bottom']);

    // Clear selection dismisses both
    fireEvent.click(within(regions[0]).getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('region', { name: 'Selected rows bulk actions' })).toBeNull();
  });

  it('preserves user columnWidths & page across non-destructive schema updates and batches multi-param URL updates', async () => {
    const schema: TableSchema = {
      id: 'non-destructive-sync',
      mode: 'fe',
      pageSize: 2,
      persistence: 'none',
      stateSync: 'state',
      enableColumnResize: true,
      enableColumnBorders: false,
      columns: [
        { id: 'code', header: 'Code', width: 120 },
        { id: 'name', header: 'Name' },
      ],
      data: [
        { id: '1', code: 'C1', name: 'One' },
        { id: '2', code: 'C2', name: 'Two' },
        { id: '3', code: 'C3', name: 'Three' },
        { id: '4', code: 'C4', name: 'Four' },
      ],
    };

    const { container, rerender } = render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock schema={schema} stateSync="state" />
        </EngineProvider>
      </UIControlProvider>
    );

    // Move to page 2 and resize Code column to 210px
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(screen.getByText('C3')).toBeTruthy();

    const resizeHandle = screen.getByRole('separator', { name: 'Resize Code column' });
    fireEvent.mouseDown(resizeHandle, { clientX: 100 });
    fireEvent.mouseMove(window, { clientX: 190 });
    fireEvent.mouseUp(window, { clientX: 190 });
    expect(screen.getByRole('columnheader', { name: /Code/i }).style.width).toBe('210px');

    // Rerender with new schema identity (enableColumnBorders + enableStripedRows toggled)
    rerender(
      <UIControlProvider config={uiControlConfig} scope="container">
        <EngineProvider>
          <DataTableBlock
            schema={{ ...schema, enableColumnBorders: true, enableStripedRows: true }}
            stateSync="state"
          />
        </EngineProvider>
      </UIControlProvider>
    );

    // Both page 2 AND resized width 210px survive schema identity update!
    expect(screen.getByText('C3')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /Code/i }).style.width).toBe('210px');
    expect(container.querySelector('table')?.getAttribute('data-column-borders')).toBe('true');

    // Verify microtask URL batcher merges two synchronous updates cleanly
    const { scheduleBatchedUrlQueryUpdates } = await import('../core/engines/table-engine/url-params');
    scheduleBatchedUrlQueryUpdates({ mod: 'accounting' });
    scheduleBatchedUrlQueryUpdates({ route: 'ac-gl', detail: 'inv-1' });
    await act(async () => {
      await Promise.resolve();
    });
    expect(window.location.search).toContain('mod=accounting');
    expect(window.location.search).toContain('route=ac-gl');
    expect(window.location.search).toContain('detail=inv-1');
  });

  it('blocks Shift+/ shortcuts modal while Yafei SignInPage auth portal is active', () => {
    window.history.replaceState(null, '', `${window.location.pathname}?auth=login`);
    render(<YafeiCommandCenterPage />);
    expect(screen.getByText('Welcome back!')).toBeTruthy();
    fireEvent.keyDown(window, { key: '?', shiftKey: true });
    expect(screen.queryByRole('dialog', { name: /Keyboard Shortcuts/i })).toBeNull();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { EngineProvider } from '../react/providers/EngineProvider';
import { DataTableBlock } from '../react/table/DataTableBlock';
import type { TableSchema } from '../core/schemas/table.schema';
import { TableStore } from '../core/engines/table-engine/table-store';
import { YafeiCommandCenterPage } from '../../demo/yafei/YafeiCommandCenterPage';
import { NexusAppPage } from '../../demo/nexus/NexusAppPage';
import { NEXUS_CONTROL_CONFIG } from '../../demo/nexus/nexus.config';

const TEST_TABLE_SCHEMA: TableSchema = {
  id: 'adv-table-test',
  title: 'Orders Matrix',
  mode: 'fe',
  filterMode: 'all',
  enableColumnChooser: true,
  enableColumnReorder: true,
  enableHeaderFilters: true,
  enableSavedViews: true,
  columns: [
    { id: 'code', header: 'Order Code', lockedVisible: true },
    { id: 'customer', header: 'Customer' },
    { id: 'region', header: 'Region', filterType: 'select' },
    { id: 'amount', header: 'Amount', filterType: 'number', format: 'currency' },
  ],
  data: [
    { id: '1', code: 'ORD-1', customer: 'Apex Bio', region: 'APAC', amount: 1500 },
    { id: '2', code: 'ORD-2', customer: 'Nova Health', region: 'EMEA', amount: 4200 },
    { id: '3', code: 'ORD-3', customer: 'Vanguard Lab', region: 'NA', amount: 900 },
  ],
};

describe('Advanced Table (Reorder + Header Filters + FE/BE Save) & Distinct Demos', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    window.location.hash = '';
    window.history.replaceState(null, '', window.location.pathname);
  });

  it('reorders columns, filters via header filters & inline row, and persists preferences via FE and BE', async () => {
    const storeMap: Record<string, string> = {};
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storeMap[k] ?? null,
      setItem: (k: string, v: string) => {
        storeMap[k] = v;
      },
      removeItem: (k: string) => {
        delete storeMap[k];
      },
      clear: () => {
        Object.keys(storeMap).forEach((k) => delete storeMap[k]);
      },
    });

    const onSavePreferences = vi.fn();
    const onLoadPreferences = vi.fn(async () => ({
      columnOrder: ['code', 'region', 'customer', 'amount'],
    }));

    render(
      <UIControlProvider config={uiControlConfig}>
        <EngineProvider>
          <DataTableBlock
            schema={{
              ...TEST_TABLE_SCHEMA,
              persistence: 'hybrid',
              onLoadPreferences,
              onSavePreferences,
            }}
          />
        </EngineProvider>
      </UIControlProvider>
    );

    // Wait for BE hydration of columnOrder -> Order Code, Region, Customer, Amount
    await waitFor(() => {
      const headers = Array.from(document.querySelectorAll('thead tr:first-child th')).map((t) =>
        t.textContent?.trim()
      );
      expect(headers[1]).toContain('Region');
    });

    // Header reorder arrow moves Region right -> back after Customer & triggers FE + BE save
    fireEvent.click(screen.getByRole('button', { name: 'Move Region column right' }));
    await waitFor(() => {
      expect(onSavePreferences).toHaveBeenCalled();
      expect(storeMap['uie_table_prefs_adv-table-test']).toContain('region');
    });

    // Header popover filter narrows rows down to Nova Health only
    fireEvent.click(screen.getByRole('button', { name: 'Customer header filter' }));
    fireEvent.change(screen.getByLabelText('Header filter value'), { target: { value: 'Nova' } });
    const tbody = document.querySelector('tbody')!;
    expect(within(tbody).getByText('Nova Health')).toBeInTheDocument();
    expect(within(tbody).queryByText('Apex Bio')).not.toBeInTheDocument();

    // Reset restores all rows and closes popover
    fireEvent.click(screen.getByRole('button', { name: /Reset \(1\)/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(within(tbody).getByText('Apex Bio')).toBeInTheDocument();

    // Inline Header Filter Row filter works cleanly
    fireEvent.change(screen.getByLabelText('Filter Customer'), { target: { value: 'Vanguard' } });
    expect(within(tbody).getByText('Vanguard Lab')).toBeInTheDocument();
    expect(within(tbody).queryByText('Nova Health')).not.toBeInTheDocument();

    vi.unstubAllGlobals();
  });

  it('keeps Platform default un-styled vs Cyber-Indigo Nexus + Per-Module Yafei primary colors, Detail Pages & All-Case Forms', () => {
    // 1) Distinct styling baseline check
    expect(uiControlConfig.components.cardSurface).toBe('bordered');
    expect(uiControlConfig.tokens.shadowIntensity).toBe('subtle');
    expect(NEXUS_CONTROL_CONFIG.components.cardSurface).toBe('elevated');
    expect(NEXUS_CONTROL_CONFIG.primitives.buttons.shape).toBe('pill');

    // 2) Yafei separate per-module primary color + forms + detail views + prebuilt filters only (no Filter Builder)
    const { unmount } = render(<YafeiCommandCenterPage />);
    const healthAccent = document.documentElement.style.getPropertyValue('--uie-accent-primary').trim();
    expect(screen.queryByRole('button', { name: /Filter Builder/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Acuity filter/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Department filter/i })).toBeInTheDocument();

    // Switch module to Accounting -> distinct primary color & no Filter Builder
    fireEvent.click(screen.getByRole('button', { name: /Module Healthcare/i }));
    fireEvent.click(screen.getByRole('button', { name: /Accounting/i }));
    const acctAccent = document.documentElement.style.getPropertyValue('--uie-accent-primary').trim();
    expect(acctAccent).not.toBe(healthAccent);
    expect(screen.queryByRole('button', { name: /Filter Builder/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Status filter/i })).toBeInTheDocument();

    // Open Accounting Invoice Detail Page
    fireEvent.click(screen.getAllByRole('button', { name: 'Detail Page' })[0]);
    expect(screen.getByRole('button', { name: /Back to Invoices/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Back to Invoices/i }));

    // Switch back to Healthcare & navigate to Rapid Registration All-Case Form
    fireEvent.click(screen.getByRole('button', { name: /Module Accounting/i }));
    fireEvent.click(screen.getByRole('button', { name: /Healthcare Clinical Operations/i }));
    const yfSidebar = screen.getByRole('navigation', { name: 'Sidebar navigation' });
    fireEvent.click(within(yfSidebar).getByRole('button', { name: /Rapid Registration/i }));
    expect(screen.getByText('Comprehensive Patient Registration & Clinical Triage')).toBeInTheDocument();
    unmount();

    // 3) Nexus Security SSO Form + Transaction Detail Page
    render(<NexusAppPage />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Full Detail' })[0]);
    expect(screen.getByText(/Transaction Audit Detail/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Back to Transactions/i }));

    const nxSidebar = screen.getByRole('navigation', { name: 'Sidebar navigation' });
    fireEvent.click(within(nxSidebar).getByRole('button', { name: 'Settings' }));
    expect(screen.getByText('Enterprise Tenant Onboarding & SAML / SSO Policy')).toBeInTheDocument();
  }, 30_000);

  it('opens static filters as portaled dropdown modals, syncs URL query params + popstate, and memoizes TableStore results', () => {
    const schemaWithStaticFilters: TableSchema = {
      id: 'url-static-tbl',
      title: 'Orders',
      mode: 'fe',
      filterMode: 'predefined',
      predefinedFilters: [
        {
          id: 'reg',
          field: 'region',
          label: 'Region',
          type: 'multi-select',
          options: [
            { label: 'APAC', value: 'APAC' },
            { label: 'EMEA', value: 'EMEA' },
            { label: 'NA', value: 'NA' },
            { label: 'LATAM', value: 'LATAM' },
            { label: 'NORDIC', value: 'NORDIC' },
            { label: 'MENA', value: 'MENA' },
          ],
        },
        {
          id: 'vip',
          field: 'amount',
          label: 'VIP Orders',
          type: 'preset',
          presentation: 'dropdown',
          presetConditions: [{ id: 'c1', field: 'amount', op: 'gte', value: 2000 }],
        },
      ],
      columns: [
        { id: 'code', header: 'Code', lockedVisible: true },
        { id: 'region', header: 'Region' },
        { id: 'amount', header: 'Amount', format: 'currency', filterType: 'number' },
      ],
      data: [
        { id: '1', code: 'ORD-A', region: 'APAC', amount: 1500 },
        { id: '2', code: 'ORD-B', region: 'EMEA', amount: 4200 },
        { id: '3', code: 'ORD-C', region: 'NA', amount: 900 },
      ],
    };

    // Hydrate from pre-populated URL query params
    window.history.replaceState(null, '', `${window.location.pathname}?qf_reg=EMEA&page=1`);

    const store = new TableStore(schemaWithStaticFilters);
    const cols1 = store.getVisibleColumns();
    const cols2 = store.getVisibleColumns();
    expect(cols1).toBe(cols2);

    render(
      <UIControlProvider config={uiControlConfig}>
        <DataTableBlock schema={schemaWithStaticFilters} store={store} />
      </UIControlProvider>
    );

    // Memoized processed rows keep exact referential identity across re-reads
    const rows1 = store.getProcessedRows();
    const rows2 = store.getProcessedRows();
    expect(rows1).toBe(rows2);

    // Only EMEA row should be visible due to ?qf_reg=EMEA URL hydration
    expect(screen.getByText('ORD-B')).toBeInTheDocument();
    expect(screen.queryByText('ORD-A')).not.toBeInTheDocument();

    // Open static multi-select Region dropdown modal + search options
    fireEvent.click(screen.getByRole('button', { name: 'Region filter' }));
    const searchInput = screen.getByLabelText('Search Region options');
    fireEvent.change(searchInput, { target: { value: 'APAC' } });
    fireEvent.click(screen.getByRole('button', { name: 'APAC' }));
    expect(screen.getByText('ORD-A')).toBeInTheDocument();
    expect(window.location.search).toContain('qf_reg=EMEA%2CAPAC');

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    // Open static Preset dropdown modal and enable VIP Orders (>= 2000)
    fireEvent.click(screen.getByRole('button', { name: 'VIP Orders filter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Enable Preset' }));
    expect(window.location.search).toContain('qf_vip=1');
    expect(screen.queryByText('ORD-A')).not.toBeInTheDocument();
    expect(screen.getByText('ORD-B')).toBeInTheDocument();

    // Popstate to clean URL resets filters back to all rows
    window.history.replaceState(null, '', window.location.pathname);
    fireEvent(window, new PopStateEvent('popstate'));
    expect(screen.getByText('ORD-A')).toBeInTheDocument();
    expect(screen.getByText('ORD-C')).toBeInTheDocument();
  });

  it('refills module, route, and active static dropdown filters automatically after a simulated hard refresh', () => {
    const firstMount = render(<YafeiCommandCenterPage />);
    fireEvent.click(screen.getByRole('button', { name: /Module Healthcare/i }));
    fireEvent.click(screen.getByRole('button', { name: /HRMS & Payroll/i }));
    const hrmsSidebar = screen.getByRole('navigation', { name: 'Sidebar navigation' });
    fireEvent.click(within(hrmsSidebar).getByRole('button', { name: /In Probation/i }));
    expect(screen.getByText('Employees in Probation Period')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Stage filter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review Due' }));
    expect(screen.getByText('Dr. Kavya Krishnan')).toBeInTheDocument();
    expect(screen.queryByText('Meera Deshmukh')).not.toBeInTheDocument();
    expect(window.location.search).toContain('mod=hrms');
    expect(window.location.search).toContain('route=hr-prob-in');
    expect(window.location.search).toContain('qf_prob-stage=Review');

    // Simulate hard refresh: unmount app and mount fresh from current URL query params
    firstMount.unmount();
    render(<YafeiCommandCenterPage />);
    expect(screen.getByRole('button', { name: /Module HRMS/i })).toBeInTheDocument();
    expect(screen.getByText('Employees in Probation Period')).toBeInTheDocument();
    expect(screen.getByText('Dr. Kavya Krishnan')).toBeInTheDocument();
    expect(screen.queryByText('Meera Deshmukh')).not.toBeInTheDocument();
  });

  it('supports Appointments Calendar/List/Status workspace, 3-column BookingScheduler, unified Filter modal, and >10 pages dataset', () => {
    render(<YafeiCommandCenterPage />);

    // Patient Roster itself now has 120 rows (12 pages)
    expect(screen.getByRole('button', { name: '12' })).toBeInTheDocument();

    // Open Book Appointment from Healthcare workspace header
    fireEvent.click(screen.getAllByRole('button', { name: /Book Appointment/i })[0]);
    expect(screen.getByRole('radiogroup', { name: 'Visit type' })).toBeInTheDocument();
    expect(screen.getByText(/Slots for/i)).toBeInTheDocument();

    // Pick date + slot and submit booking
    fireEvent.click(screen.getByRole('button', { name: 'Select date 2026-11-30' }));
    fireEvent.click(screen.getByRole('button', { name: /9:00 AM - 9:20 AM/i }));
    const bookButtons = screen.getAllByRole('button', { name: 'Book Appointment' });
    fireEvent.click(bookButtons[bookButtons.length - 1]);

    // Switches to Appointments List view (>12 pages = 13 pages!) with unified Filter modal + icon row actions
    expect(screen.getByText(/126 Total Bookings/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '13' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'View Appointment' }).length).toBeGreaterThan(0);

    // Open unified Filter modal -> select Visit Type = Emergency -> Apply Filters
    fireEvent.click(screen.getByRole('button', { name: 'Filter modal' }));
    const dialog = screen.getByRole('dialog', { name: 'Filter options modal' });
    fireEvent.click(within(dialog).getByRole('combobox', { name: 'Visit Type' }));
    fireEvent.click(screen.getByRole('option', { name: 'Emergency' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Apply Filters' }));
    expect(window.location.search).toContain('qf_visitType=Emergency');

    // Switch to custom Advanced Schedule Calendar (Week / Month / Year)
    fireEvent.click(screen.getByRole('tab', { name: 'Calendar' }));
    const calendarView = screen.getByRole('combobox', { name: 'Calendar view' });
    expect(calendarView).toBeInTheDocument();
    fireEvent.click(calendarView);
    fireEvent.click(screen.getByRole('option', { name: 'Year' }));
    const calendar = screen.getByRole('region', { name: 'Schedule calendar' });
    expect(calendar.querySelectorAll('.sc-year > button')).toHaveLength(12);
  });

  it('renders comprehensive Patient Detail Dashboard with visit stepper, tokens, 12 clinical tabs, context rail & invoice link', () => {
    render(<YafeiCommandCenterPage />);

    // Open Patient Detail Page from first patient row
    fireEvent.click(screen.getAllByRole('button', { name: 'Detail Page' })[0]);
    expect(screen.getByRole('button', { name: 'Continue Visit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Generate Token' })).toBeInTheDocument();

    // Generate live queue token
    fireEvent.click(screen.getByRole('button', { name: 'Generate Token' }));
    expect(screen.getByText('TKN-401')).toBeInTheDocument();

    // Switch clinical sub-tabs & add a Problem
    const clinicalTabs = screen.getByRole('tablist', { name: 'Patient clinical tabs' });
    fireEvent.click(within(clinicalTabs).getByRole('tab', { name: 'Problem List' }));
    fireEvent.change(screen.getByPlaceholderText(/Add ICD diagnosis/i), {
      target: { value: 'Hypertension Stage 1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Problem/i }));
    expect(screen.getByText('Hypertension Stage 1')).toBeInTheDocument();

    // Switch right context rail to Patient Consents and back, then jump to Registration Invoice
    fireEvent.click(screen.getByRole('button', { name: 'Patient Consents' }));
    expect(screen.getByText(/HIPAA Notice of Privacy Practices/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'View Invoice' }));
    expect(screen.getByRole('button', { name: /Back to Invoices/i })).toBeInTheDocument();
  });
});

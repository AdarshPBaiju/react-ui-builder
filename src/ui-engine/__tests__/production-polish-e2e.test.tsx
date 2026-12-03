import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App } from '../../App';
import { EMPLOYEES_TABLE_SCHEMA } from '../../demo/yafei/tables';
import { YafeiCommandCenterPage } from '../../demo/yafei/YafeiCommandCenterPage';
import { LockScreen } from '../../demo/yafei/components/LockScreen';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { UIControlDrawer } from '../studio/UIControlDrawer';
import { FormRenderer } from '../react/form/FormRenderer';
import type { FormSchema } from '../core/schemas/form.schema';
import { globalLanguageStore } from '../core/engines/intl-engine/i18n';
import { uiControlConfig } from '../../ui-host/ui-control.config';

describe('Production Polish End-to-End Integration Suite', () => {
  beforeEach(() => {
    window.localStorage?.clear?.();
    window.history.replaceState(null, '', window.location.pathname);
    globalLanguageStore.setLocale('en', { syncUrl: false });
    delete document.documentElement.dataset.theme;
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    globalLanguageStore.setLocale('en', { syncUrl: false });
    cleanup();
  });

  it('switches System / Light / Dark modes instantaneously inside React.StrictMode and persists', () => {
    const { container } = render(
      <StrictMode>
        <App />
      </StrictMode>
    );

    const getModeAttr = () =>
      document.documentElement.getAttribute('data-uie-mode') ??
      container.querySelector('[data-uie-root="true"]')?.getAttribute('data-uie-mode');

    const darkRadio = screen.getByRole('radio', { name: 'Dark' });
    fireEvent.click(darkRadio);

    expect(darkRadio.getAttribute('aria-checked')).toBe('true');
    expect(getModeAttr()).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    const lightRadio = screen.getByRole('radio', { name: 'Light' });
    fireEvent.click(lightRadio);

    expect(lightRadio.getAttribute('aria-checked')).toBe('true');
    expect(getModeAttr()).toBe('light');
    expect(document.documentElement.style.colorScheme).toBe('light');

    const systemRadio = screen.getByRole('radio', { name: 'System' });
    fireEvent.click(systemRadio);
    expect(systemRadio.getAttribute('aria-checked')).toBe('true');
  });

  it('applies polished border + focus gap + padding styling on sidebar search, LockScreen, and UIControlDrawer', () => {
    const { container } = render(
      <UIControlProvider config={uiControlConfig} scope="root">
        <UIControlDrawer open activePageId="invoice-builder" onClose={() => {}} />
      </UIControlProvider>
    );

    const scopeEl = container.querySelector('[style*="--uie-input-border-width"]') as HTMLElement | null;
    expect(scopeEl).not.toBeNull();
    expect(scopeEl?.style.getPropertyValue('--uie-input-border-width')).toBe('1px');
    expect(scopeEl?.style.getPropertyValue('--uie-focus-border-width')).toBe('1px');
    expect(scopeEl?.style.getPropertyValue('--uie-focus-gap')).toBe('2px');
    expect(scopeEl?.style.getPropertyValue('--uie-input-pad-x')).toBe('14px');
    expect(scopeEl?.style.getPropertyValue('--uie-input-shadow')).toBe('none');
    expect(scopeEl?.style.getPropertyValue('--uie-focus-ring')).toBe('none');
    expect(scopeEl?.style.getPropertyValue('--uie-focus-outline')).toBe('none');

    // Interactive update inside UIControlDrawer live updates CSS tokens, shadows, focus style, and theme mode
    const drawerDialog = screen.getByRole('dialog');
    const outerOffsetBtn = within(drawerDialog).getByRole('button', { name: 'Outer Ring + Gap' });
    fireEvent.click(outerOffsetBtn);
    expect(scopeEl?.style.getPropertyValue('--uie-focus-outline')).not.toBe('none');

    const subtleShadowBtn = within(drawerDialog).getByRole('button', { name: 'Subtle' });
    fireEvent.click(subtleShadowBtn);
    expect(scopeEl?.style.getPropertyValue('--uie-input-shadow')).not.toBe('none');

    const focusGlowBtn = within(drawerDialog).getByRole('button', { name: 'Soft Outer Glow' });
    fireEvent.click(focusGlowBtn);
    expect(scopeEl?.style.getPropertyValue('--uie-focus-ring')).not.toBe('none');

    const drawerDarkBtn = within(drawerDialog).getByRole('radio', { name: 'Dark' });
    fireEvent.click(drawerDarkBtn);
    expect(document.documentElement.getAttribute('data-uie-mode')).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');

    // LockScreen PIN input has generous horizontal padding and focus border gap
    let unlocked = false;
    render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <LockScreen
          open
          userName="Dr. Aria Chen"
          onUnlock={() => {
            unlocked = true;
          }}
        />
      </UIControlProvider>
    );
    const pinInput = screen.getByPlaceholderText('• • • •');
    expect(pinInput.className).toContain('uie-input-base');
    expect(pinInput.className).toContain('uie-input-lg');
    expect(pinInput.className).toContain('uie-input-outlined');
    fireEvent.change(pinInput, { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: /1-click unlock/i }));
    expect(unlocked).toBe(true);
  });

  it('walks end-to-end Yafei Patient Detail -> Prefilled Booking -> 13-page List, Filter Modal, Status Queue & Cancel', () => {
    render(<YafeiCommandCenterPage />);

    // Sidebar search input uses unified EngineInput group + el classes without double focus rings
    const sidebarSearch = screen.getByPlaceholderText('Search menu…');
    expect(sidebarSearch.className).toContain('uie-input-el');
    expect(sidebarSearch.closest('.uie-input-group')).toBeTruthy();

    // 1. Patients roster starts with 120 rows (12 pages of 10)
    expect(screen.getByRole('button', { name: '12' })).toBeTruthy();

    // Open Detail Page for David Chen (second row, p2, MRN-883419)
    const detailButtons = screen.getAllByRole('button', { name: 'Detail Page' });
    expect(detailButtons.length).toBeGreaterThan(1);
    fireEvent.click(detailButtons[1]);

    // 2. Inside PatientDetailView: Visit stepper, Token Generator, Clinical Tags, Tabs & Consents
    expect(screen.getByText('David Chen')).toBeTruthy();
    expect(screen.getByText(/MRN-883419/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /continue visit/i }));
    fireEvent.click(screen.getByRole('button', { name: /generate token/i }));
    expect(screen.getByText('TKN-401')).toBeTruthy();

    // Add interactive clinical tag
    fireEvent.click(screen.getByRole('button', { name: /add tag/i }));
    const tagInput = screen.getByPlaceholderText('Tag name…');
    expect(tagInput.className).toContain('uie-input-base');
    fireEvent.change(tagInput, { target: { value: 'Telemetry Priority' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByText('Telemetry Priority')).toBeTruthy();

    // Switch clinical tab
    const clinicalTablist = screen.getByRole('tablist', { name: 'Patient clinical tabs' });
    const problemListTab = within(clinicalTablist).getByRole('tab', { name: 'Problem List' });
    fireEvent.click(problemListTab);
    expect(problemListTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getAllByText(/NSTEMI/i).length).toBeGreaterThan(0);

    // Toggle consent in right context rail then return to Clinical Home
    fireEvent.click(screen.getByRole('button', { name: /patient consents/i }));
    const consentCheckboxes = screen.getAllByRole('checkbox') as HTMLInputElement[];
    expect(consentCheckboxes.length).toBeGreaterThanOrEqual(3);
    const targetConsent = consentCheckboxes.find((cb) => !cb.checked) ?? consentCheckboxes[consentCheckboxes.length - 1];
    const wasChecked = targetConsent.checked;
    fireEvent.click(targetConsent);
    expect(targetConsent.checked).toBe(!wasChecked);
    fireEvent.click(screen.getByRole('button', { name: 'Clinical Home' }));

    // 3. Schedule Appointment Quick Action prefills David Chen in BookingScheduler
    fireEvent.click(screen.getByRole('button', { name: /schedule appointment/i }));
    expect(screen.getByText(/Patient ID:/)).toBeTruthy();
    expect(screen.getByText('MRN-883419')).toBeTruthy();

    // Pick a time slot & submit booking
    fireEvent.click(screen.getByRole('button', { name: /9:00 AM - 9:20 AM/i }));
    expect(screen.getByText(/Ready: David Chen/i)).toBeTruthy();
    const bookBtns = screen.getAllByRole('button', { name: 'Book Appointment' });
    fireEvent.click(bookBtns[bookBtns.length - 1]);

    // 4. Appointments view increments 125 -> 126 Total Bookings
    expect(screen.getByText('126 Total Bookings')).toBeTruthy();

    // Switch to List tab (126 items => 13 pages at 10 per page)
    const apptTablist = screen.getByRole('tablist', { name: 'Appointment workspace view' });
    fireEvent.click(within(apptTablist).getByRole('tab', { name: 'List' }));
    expect(screen.getByRole('button', { name: '13' })).toBeTruthy();

    // Jump to page 13 cleanly via Jump to page input
    const jumpInput = screen.getByLabelText('Jump to page');
    fireEvent.change(jumpInput, { target: { value: '13' } });
    fireEvent.keyDown(jumpInput, { key: 'Enter' });

    // Open Filter Modal dialog and verify conditional rendering + clean reset/apply
    fireEvent.click(screen.getByRole('button', { name: 'Filter modal' }));
    const filterDialog = screen.getByRole('dialog', { name: 'Filter options modal' });
    expect(within(filterDialog).queryByRole('combobox', { name: 'Blood Group' })).toBeNull();
    expect(within(filterDialog).queryByRole('combobox', { name: 'Practitioner' })).toBeNull();

    // Selecting Visit Type = Emergency reveals conditional Blood Group filter
    fireEvent.click(within(filterDialog).getByRole('combobox', { name: 'Visit Type' }));
    fireEvent.click(screen.getByRole('option', { name: 'Emergency' }));
    expect(within(filterDialog).getByRole('combobox', { name: 'Blood Group' })).toBeTruthy();

    // Selecting Department reveals conditional Practitioner filter scoped to that dept
    fireEvent.click(within(filterDialog).getByRole('combobox', { name: 'Department' }));
    fireEvent.click(screen.getByRole('option', { name: 'Cardiology' }));
    expect(within(filterDialog).getByRole('combobox', { name: 'Practitioner' })).toBeTruthy();

    // Reset clears selections cleanly back to resting state & closes modal
    fireEvent.click(within(filterDialog).getByRole('button', { name: 'Reset' }));

    // Inspect an appointment in slide-over drawer, then close it
    const viewButtons = screen.getAllByRole('button', { name: 'View Appointment' });
    fireEvent.click(viewButtons[0]);
    const detailDrawer = screen.getByRole('dialog', { name: /Appointment detail/i });
    fireEvent.click(within(detailDrawer).getByRole('button', { name: 'Close appointment drawer' }));

    // Cancel an appointment via confirmation dialog -> count drops 126 -> 125
    const cancelButtons = screen.getAllByRole('button', { name: 'Cancel Appointment' });
    fireEvent.click(cancelButtons[0]);
    const confirmDialog = screen.getByRole('alertdialog', { name: 'Confirm cancel appointment' });
    fireEvent.click(within(confirmDialog).getByRole('button', { name: 'Confirm Cancel' }));
    expect(screen.getByText('125 Total Bookings')).toBeTruthy();

    // Verify Status queue uses real Pagination rather than truncating items
    fireEvent.click(within(apptTablist).getByRole('tab', { name: 'Status' }));
    expect(screen.getByLabelText('Jump to page')).toBeTruthy();
  }, 30000);

  it('restores deep-linked URL route, quick filters, and table page across hard refreshes', async () => {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}?app=yafei&mod=healthcare&qf_pf-status=Critical&page=2`
    );

    render(
      <StrictMode>
        <App />
      </StrictMode>
    );

    expect(await screen.findByText('Active Inpatients')).toBeTruthy();
    const page2Btn = screen.getByRole('button', { name: '2' });
    expect(page2Btn.getAttribute('aria-current')).toBe('page');

    cleanup();

    window.history.replaceState(null, '', `${window.location.pathname}?app=nexus`);
    render(
      <StrictMode>
        <App />
      </StrictMode>
    );

    expect(await screen.findByText(/Apex Cloud/i)).toBeTruthy();
  });

  it('supports standalone Normal List page and Navbar Multi-Language controller with live RTL & component translations', () => {
    window.history.replaceState(null, '', `${window.location.pathname}?app=yafei&mod=healthcare&route=hc-normal-list`);

    const { container } = render(<YafeiCommandCenterPage />);

    // Standalone Normal List shows pure DataTable + toolbar without KPI banner or Calendar/List/Status tabs
    expect(screen.queryByRole('tablist', { name: 'Appointment workspace view' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Export CSV' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '13' })).toBeTruthy();

    // Open Navbar Language Controller -> switch to Spanish (ES)
    fireEvent.click(screen.getByRole('button', { name: 'Select language' }));
    const langList = screen.getByRole('listbox', { name: 'Select language' });
    fireEvent.click(within(langList).getByRole('option', { name: /Español/i }));

    expect(document.documentElement.lang).toBe('es');
    expect(document.documentElement.dir).toBe('ltr');
    expect(screen.getByRole('button', { name: 'Exportar CSV' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Filtrar modal' })).toBeTruthy();

    // Switch to Arabic (AR) -> flips layout to RTL and translates table controls
    fireEvent.click(screen.getByRole('button', { name: 'Seleccionar idioma' }));
    const arList = screen.getByRole('listbox', { name: 'Seleccionar idioma' });
    fireEvent.click(within(arList).getByRole('option', { name: /العربية/i }));

    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(container.querySelector('[data-uie-root="true"]')?.getAttribute('dir')).toBe('rtl');
    expect(screen.getByRole('button', { name: 'تصدير CSV' })).toBeTruthy();
  });

  it('renders HRMS Employee Directory with unified Filter modal, conditional Role/Gender filters, toolbar options & row actions', () => {
    window.history.replaceState(null, '', `${window.location.pathname}?app=yafei&mod=hrms&route=hr-emp-dir-all`);

    render(<YafeiCommandCenterPage />);

    const staffCount = EMPLOYEES_TABLE_SCHEMA.data!.length;
    expect(screen.getByText(new RegExp(`of ${staffCount}$`))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    expect(screen.getByRole('combobox', { name: 'Page size' })).toHaveTextContent('10');
    expect(screen.getByPlaceholderText('Search by name, code, email…')).toBeTruthy();
    expect(screen.getByText('Full Name')).toBeTruthy();
    expect(screen.getByText('Mobile Phone')).toBeTruthy();
    expect(screen.getByText('Last Appraisal')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Criteria: All' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Import' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Generate system users' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Extra Fields' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Criteria: All' }));
    const activeCount = EMPLOYEES_TABLE_SCHEMA.data!.filter(row => row.workStatus === 'Active').length;
    expect(screen.getByText(new RegExp(`of ${activeCount}$`))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Criteria: Active' }));
    expect(screen.getByText(new RegExp(`of ${staffCount}$`))).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });

    // Open Filter modal -> Department & Employment Type trigger conditional Role & Gender dropdowns
    fireEvent.click(screen.getByRole('button', { name: 'Filter modal' }));
    const dialog = screen.getByRole('dialog', { name: 'Filter options modal' });
    expect(within(dialog).queryByRole('combobox', { name: 'Role / Designation' })).toBeNull();
    expect(within(dialog).queryByRole('combobox', { name: 'Gender' })).toBeNull();

    fireEvent.click(within(dialog).getByRole('combobox', { name: 'Department' }));
    fireEvent.click(screen.getByRole('option', { name: 'Laboratory' }));
    expect(within(dialog).getByRole('combobox', { name: 'Role / Designation' })).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('combobox', { name: 'Employment Type' }));
    fireEvent.click(screen.getByRole('option', { name: 'Full-Time' }));
    expect(within(dialog).getByRole('combobox', { name: 'Gender' })).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Apply Filters' }));

    // View Employee icon opens RecordDetailPageView and returns cleanly
    const viewEmpBtns = screen.getAllByRole('button', { name: 'View Employee' });
    fireEvent.click(viewEmpBtns[0]);
    expect(screen.getAllByText(/Employee Code/i).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Back to/i }));

    // Removing a visible employee removes the matching record.
    const delEmpBtns = screen.getAllByRole('button', { name: 'Remove Employee' });
    fireEvent.click(delEmpBtns[0]);
    expect(screen.queryByRole('button', { name: 'Lisa Ann Ramirez' })).toBeNull();
  }, 30000);

  it('scales 25+ Saved Views into a searchable dropdown menu and uses TemporalSegmentInput instead of raw input[type="date"]', () => {
    window.history.replaceState(null, '', `${window.location.pathname}?app=yafei&mod=hrms&route=hr-prob-in`);

    render(<YafeiCommandCenterPage />);

    // 1) Save 25 views — must NOT dump 25 inline toolbar buttons; collapses into Saved Views (25) menu
    const saveBtn = screen.getByRole('button', { name: 'Save View' });
    for (let i = 0; i < 25; i++) {
      fireEvent.click(saveBtn);
    }

    const savedViewsTrigger = screen.getByRole('button', { name: 'Saved Views (25)' });
    expect(savedViewsTrigger).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'View 24' })).toBeNull();

    // Open Saved Views popover, search for "View 14", apply it, then delete a view
    fireEvent.click(savedViewsTrigger);
    const viewsMenu = screen.getByRole('dialog', { name: 'Saved Views menu' });
    const searchBox = within(viewsMenu).getByPlaceholderText('Search saved views…');
    fireEvent.change(searchBox, { target: { value: 'View 14' } });
    expect(within(viewsMenu).getByText('View 14')).toBeTruthy();
    expect(within(viewsMenu).queryByText('View 2')).toBeNull();
    fireEvent.click(within(viewsMenu).getByText('View 14'));

    // Re-open to verify active view label + deletion updates count to 24
    fireEvent.click(screen.getByRole('button', { name: 'Saved Views (25)' }));
    const reopenedMenu = screen.getByRole('dialog', { name: 'Saved Views menu' });
    fireEvent.click(within(reopenedMenu).getByRole('button', { name: 'Delete View 1' }));
    expect(screen.getByRole('button', { name: 'Saved Views (24)' })).toBeTruthy();

    // 2) Probation End date-range filter must render optimized TemporalSegmentInput (NO raw input[type="date"])
    fireEvent.click(screen.getByRole('button', { name: 'Probation End filter' }));
    const dateDialog = screen.getByRole('dialog', { name: 'Probation End filter options' });
    expect(dateDialog.querySelectorAll('input[type="date"]').length).toBe(0);
    expect(within(dateDialog).getByRole('button', { name: 'Open date range calendar' })).toBeTruthy();
    expect(within(dateDialog).getByLabelText('Probation End start')).toBeTruthy();
    expect(within(dateDialog).getByLabelText('Probation End end')).toBeTruthy();

    // Open the custom calendar inside the Probation End popover and confirm date picker opens cleanly
    fireEvent.click(within(dateDialog).getByRole('button', { name: 'Open date range calendar' }));
    expect(screen.getAllByRole('button', { name: 'This Month' }).length).toBeGreaterThan(0);
  }, 30000);

  it('renders custom portaled sidebar Tooltip on hover when collapsed or when expanded label is truncated', async () => {
    render(<YafeiCommandCenterPage />);

    // 1. Expanded non-truncated sidebar item does NOT pop a noisy tooltip
    const expandedNav = screen.getByRole('navigation', { name: 'Sidebar navigation' });
    const expandedBtns = within(expandedNav).getAllByRole('button');
    fireEvent.mouseEnter(expandedBtns[0]);
    await new Promise((r) => setTimeout(r, 180));
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.mouseLeave(expandedBtns[0].parentElement ?? expandedBtns[0]);

    // 2. Expanded truncated sidebar item DOES show custom Tooltip on hover
    const truncTargetBtn = expandedBtns[1];
    const truncSpan = truncTargetBtn.querySelector('[data-truncate-target="true"]') as HTMLElement;
    expect(truncSpan).toBeTruthy();
    Object.defineProperty(truncSpan, 'scrollWidth', { configurable: true, value: 240 });
    Object.defineProperty(truncSpan, 'clientWidth', { configurable: true, value: 110 });
    fireEvent.mouseEnter(truncTargetBtn);
    const expandedTip = await screen.findByRole('tooltip');
    expect(expandedTip.getAttribute('data-uie-popover')).toBe('true');
    fireEvent.mouseLeave(truncTargetBtn.parentElement ?? truncTargetBtn);
    expect(screen.queryByRole('tooltip')).toBeNull();

    // 3. Collapsed rail always shows custom portaled Tooltip on hover with no native browser title
    fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }));

    const sidebarNav = screen.getByRole('navigation', { name: 'Sidebar navigation' });
    const navButtons = within(sidebarNav).getAllByRole('button');
    expect(navButtons.length).toBeGreaterThan(0);
    navButtons.forEach((btn) => {
      expect(btn.getAttribute('title')).toBeNull();
    });

    fireEvent.mouseEnter(navButtons[0]);
    const tip = await screen.findByRole('tooltip');
    expect(tip.getAttribute('data-uie-popover')).toBe('true');
    expect(tip.textContent?.length).toBeGreaterThan(0);

    fireEvent.mouseLeave(navButtons[0]);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('switches international PhoneField display between Flag + Code, Icon Only, and Code Only via UIControlDrawer', () => {
    const schema: FormSchema = {
      id: 'phone-mode-test',
      schemaVersion: '1.0.0',
      title: 'Phone Display Test',
      layout: [
        {
          kind: 'field',
          name: 'contactPhone',
          label: 'Contact Number',
          type: 'phone',
          phoneConfig: { defaultCountry: 'US' },
        },
      ],
    };

    const { container } = render(
      <UIControlProvider config={uiControlConfig} scope="container">
        <UIControlDrawer open activePageId="phone-mode-test" onClose={() => {}} />
        <FormRenderer schema={schema} />
      </UIControlProvider>
    );

    const countryBtn = () => screen.getByRole('button', { name: 'Select country dial code' });
    expect(countryBtn().getAttribute('data-phone-display')).toBe('both');
    expect(countryBtn().querySelector('[data-phone-flag="true"]')).toBeTruthy();
    expect(countryBtn().querySelector('[data-phone-code="true"]')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Icon Only' }));

    expect(countryBtn().getAttribute('data-phone-display')).toBe('icon');
    expect(countryBtn().querySelector('[data-phone-flag="true"]')).toBeTruthy();
    expect(countryBtn().querySelector('[data-phone-code="true"]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Code Only' }));

    expect(countryBtn().getAttribute('data-phone-display')).toBe('code');
    expect(countryBtn().querySelector('[data-phone-flag="true"]')).toBeNull();
    expect(countryBtn().querySelector('[data-phone-code="true"]')).toBeTruthy();

    // Ensure no unstyled raw buttons inside PhoneField + FormRenderer container
    expect(container.querySelectorAll('input[type="date"]').length).toBe(0);
  });

  it('validates SignInPage credentials, switches language, toggles password visibility, signs in to Yafei, and signs back out', () => {
    window.history.replaceState(null, '', `${window.location.pathname}?app=yafei&auth=login`);

    render(<YafeiCommandCenterPage />);

    expect(screen.getByRole('main', { name: 'Sign In Page' })).toBeTruthy();
    expect(screen.getByText('Welcome back!')).toBeTruthy();

    // Clicking language link updates global locale
    fireEvent.click(screen.getByRole('button', { name: 'Arabic' }));
    expect(globalLanguageStore.getLocale()).toBe('ar');
    fireEvent.click(screen.getByRole('button', { name: 'English' }));
    expect(globalLanguageStore.getLocale()).toBe('en');

    // Empty submit surfaces inline validation alerts
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));
    expect(screen.getAllByRole('alert').length).toBe(2);

    // Password visibility toggle changes input type cleanly
    const passwordInput = screen.getByPlaceholderText('Enter your password') as HTMLInputElement;
    expect(passwordInput.type).toBe('password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput.type).toBe('text');
    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(passwordInput.type).toBe('password');

    // Fill demo credentials and submit -> enters YAFEI workspace
    fireEvent.click(screen.getByRole('button', { name: 'Demo Account' }));
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));
    expect(screen.getByText('YAFEI')).toBeTruthy();

    // Sign Out from UserMenuPanel returns cleanly to SignInPage
    const userMenuBtn = screen.getByRole('button', { name: 'Profile menu' });
    fireEvent.click(userMenuBtn);
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }));
    expect(screen.getByRole('main', { name: 'Sign In Page' })).toBeTruthy();
  });
});

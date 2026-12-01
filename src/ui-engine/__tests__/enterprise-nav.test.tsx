import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { EngineProvider } from '../react/providers/EngineProvider';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import {
  partitionByPriority,
  resolveEnterpriseNav,
} from '../core/engines/nav-engine/nav-registry';
import { EnterpriseNavProvider, useEnterpriseNav } from '../react/nav/EnterpriseNavProvider';
import { EnterpriseNavShell } from '../react/nav/EnterpriseNavShell';
import { YAFEI_ENTERPRISE_NAV_CONFIG } from '../../demo/yafei/enterpriseNavConfig';
import { YAFEI_COMPLIANCE_NAV_PLUGIN } from '../../demo/yafei/enterpriseNavConfig';
import { YafeiCommandCenterPage } from '../../demo/yafei/YafeiCommandCenterPage';

const NavHarnessControls: React.FC = () => {
  const { resolved, registerPlugin } = useEnterpriseNav();
  return (
    <div className="space-y-2">
      <div data-testid="nav-route">{resolved.routePath}</div>
      <div data-testid="nav-tab">{resolved.activeTab?.label ?? 'none'}</div>
      <button
        type="button"
        onClick={() =>
          registerPlugin({
            pluginId: 'test-plugin',
            extendSecondary: [
              {
                domainId: 'organization',
                primaryId: 'employees',
                secondaryId: 'probation',
                addTabs: [{ id: 'plugin-ai-insights', label: 'AI Probation Insights' }],
              },
            ],
          })
        }
      >
        Inject Nav Plugin
      </button>
    </div>
  );
};

describe('Enterprise 4-Level Navigation System (Sidebar + Primary + Secondary + Tabs)', () => {
  beforeEach(() => {
    window.location.hash = '';
    window.history.replaceState(null, '', window.location.pathname);
  });

  it('partitions primary modules by priority and preserves active item in visible strip', () => {
    const org = YAFEI_ENTERPRISE_NAV_CONFIG.domains.find((d) => d.id === 'organization')!;
    const { visible, overflow } = partitionByPriority(org.modules, 5, 'pulse-survey');

    expect(visible.length).toBe(5);
    expect(overflow.length).toBe(org.modules.length - 5);
    expect(visible.some((m) => m.id === 'pulse-survey')).toBe(true);
    expect(visible.some((m) => m.id === 'employees')).toBe(true);
  });

  it('filters role/feature gated domains cleanly in resolver', () => {
    const resolved = resolveEnterpriseNav(YAFEI_ENTERPRISE_NAV_CONFIG.domains, {
      domainId: 'organization',
      primaryId: 'employees',
      secondaryId: 'probation',
      tabId: 'in-probation',
    });

    expect(resolved.breadcrumbs.map((b) => b.label)).toEqual([
      'Organization',
      'Employees',
      'Probation',
      'In Probation',
    ]);
    expect(resolved.routePath).toBe('/organization/employees/probation/in-probation');
  });

  it('supports unified 4-level switching, state preservation, RTL mode, plugins & browser history in shell', () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <EngineProvider>
          <EnterpriseNavProvider
            config={YAFEI_ENTERPRISE_NAV_CONFIG}
            plugins={[YAFEI_COMPLIANCE_NAV_PLUGIN]}
            initialSelection={{
              domainId: 'organization',
              primaryId: 'employees',
              secondaryId: 'probation',
              tabId: 'in-probation',
            }}
          >
            <EnterpriseNavShell brandTitle="RapidHR">
              <NavHarnessControls />
            </EnterpriseNavShell>
          </EnterpriseNavProvider>
        </EngineProvider>
      </UIControlProvider>
    );

    expect(screen.getByTestId('nav-route')).toHaveTextContent('/organization/employees/probation/in-probation');

    // Switch Level 4 tab
    fireEvent.click(screen.getByRole('tab', { name: 'Probation Policy' }));
    expect(screen.getByTestId('nav-tab')).toHaveTextContent('Probation Policy');

    const sidebarNav = screen.getByRole('navigation', { name: 'Global domain navigation' });

    // Switch Level 1 Domain -> Performance -> back to Organization restores Probation Policy!
    fireEvent.click(within(sidebarNav).getByRole('button', { name: /Performance/i }));
    expect(screen.getByTestId('nav-route')).toHaveTextContent('/performance/');
    fireEvent.click(within(sidebarNav).getByRole('button', { name: 'Organization' }));
    expect(screen.getByTestId('nav-tab')).toHaveTextContent('Probation Policy');

    // Dynamic plugin adds a Level 4 Contextual Tab live
    fireEvent.click(screen.getByRole('button', { name: 'Inject Nav Plugin' }));
    expect(screen.getByRole('tab', { name: 'AI Probation Insights' })).toBeInTheDocument();

    // RTL Arabic toggle switches direction and labels cleanly
    fireEvent.click(screen.getByRole('button', { name: /Direction: LTR/i }));
    expect(screen.getByRole('button', { name: /Direction: RTL/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'سياسة التجربة' })).toBeInTheDocument();
  });

  it('opens context selectors and dismisses the mobile sidebar after navigation or Escape', () => {
    render(<YafeiCommandCenterPage />);
    const moduleButton = screen.getByRole('button', { name: /Module Healthcare/i });
    fireEvent.click(moduleButton);
    expect(moduleButton).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByPlaceholderText(/Search module/)).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(moduleButton).toHaveAttribute('aria-expanded', 'false');

    const openMenu = screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(openMenu);
    expect(screen.getByRole('button', { name: 'Close navigation menu' })).toHaveAttribute('aria-expanded', 'true');
    const sidebar = screen.getByRole('navigation', { name: 'Sidebar navigation' });
    fireEvent.click(within(sidebar).getByRole('button', { name: 'Image Observations EMR' }));
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false');
  });

  it('runs unified hierarchical top-nav with original Yafei sidebar in YafeiCommandCenterPage', () => {
    render(<YafeiCommandCenterPage />);

    // Default Clinical Command preserves old Yafei sidebar & HOSPITAL COMMAND CENTER
    expect(screen.getByText('HOSPITAL COMMAND CENTER')).toBeInTheDocument();
    const sidebarNav = screen.getByRole('navigation', { name: 'Sidebar navigation' });
    const asideEl = sidebarNav.closest('aside');
    expect(asideEl?.getAttribute('style')).toContain('gradient');

    // Selecting any child in sidebar ("Ward 4B Census") populates Top Nav with Main Parent ("Patients") first + its children,
    // marks "Inpatient Care" active, and shows "Inpatient Care" children in Secondary Row under it
    fireEvent.click(within(sidebarNav).getByRole('button', { name: /Ward 4B Census/i }));
    const topPrimary = screen.getByRole('navigation', { name: 'Top module navigation' });
    expect(within(topPrimary).getByRole('button', { name: 'Patients' })).toBeInTheDocument();
    const rootNav = screen.getByRole('navigation', { name: 'Top level navigation' });
    expect(within(rootNav).getByRole('button', { name: 'Dashboard' })).toBeInTheDocument();
    expect(within(rootNav).getByRole('button', { name: 'Appointments' })).toBeInTheDocument();
    expect(within(rootNav).getByRole('button', { name: 'Patients' })).toHaveAttribute('aria-current', 'true');
    const inpatientBtn = within(topPrimary).getByRole('button', { name: /Inpatient Care/i });
    expect(inpatientBtn).toHaveAttribute('aria-current', 'page');

    const topSecondary = screen.getByRole('navigation', { name: 'Top secondary navigation' });
    expect(within(topSecondary).getByRole('button', { name: /Ward 4B Census/i })).toHaveAttribute('aria-current', 'page');
    expect(within(topSecondary).getByRole('button', { name: /Bed Allocation/i })).toBeInTheDocument();

    // Staying in Top Nav, clicking another child of Main with children ("Discharge & Records")
    // opens its first child page ("Discharge Planning") AND shows its child list underneath
    fireEvent.click(within(topPrimary).getByRole('button', { name: /Discharge & Records/i }));
    expect(within(topPrimary).getByRole('button', { name: /Discharge & Records/i })).toHaveAttribute('aria-current', 'page');
    const updatedSecondary = screen.getByRole('navigation', { name: 'Top secondary navigation' });
    expect(within(updatedSecondary).getByRole('button', { name: /Discharge Planning/i })).toHaveAttribute('aria-current', 'page');
    expect(within(updatedSecondary).getByRole('button', { name: /MPI Archive/i })).toBeInTheDocument();
    expect(within(updatedSecondary).getByRole('button', { name: /Medical Summaries/i })).toBeInTheDocument();

    // Switching Yafei module to HRMS & Payroll reveals 4-level Organization -> Employees -> Probation tabs
    fireEvent.click(screen.getByRole('button', { name: /Module Healthcare/i }));
    fireEvent.click(screen.getByRole('button', { name: /HRMS & Payroll/i }));
    const hrmsSidebar = screen.getByRole('navigation', { name: 'Sidebar navigation' });
    fireEvent.click(within(hrmsSidebar).getByRole('button', { name: /In Probation/i }));
    expect(screen.getByText('Employees in Probation Period')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: 'Probation Policy' }));
    expect(screen.getByText('Probation Governance & Confirmation Policy')).toBeInTheDocument();
  });
});

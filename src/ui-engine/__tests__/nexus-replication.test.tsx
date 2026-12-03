import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { EngineProvider } from '../react/providers/EngineProvider';
import { AppShell } from '../react/shell/AppShell';
import { PageRenderer } from '../react/page/PageRenderer';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { nexusExecutivePage } from '../../demo/nexus/nexus.page';
import { NexusAppPage } from '../../demo/nexus/NexusAppPage';
import { YafeiCommandCenterPage } from '../../demo/yafei/YafeiCommandCenterPage';
import { App } from '../../App';

describe('Independent Nexus & Yafei Pages + Engine Upgrades', () => {
  it('renders full Nexus executive dashboard blocks via PageRenderer', () => {
    const onAction = vi.fn();

    render(
      <UIControlProvider config={uiControlConfig}>
        <EngineProvider>
          <PageRenderer schema={nexusExecutivePage} onAction={onAction} />
        </EngineProvider>
      </UIControlProvider>
    );

    expect(screen.getByText('Cluster US-E1-09')).toBeInTheDocument();
    expect(screen.getByText('Operations & Revenue Overview')).toBeInTheDocument();
    expect(screen.getByText('82% of Q3 Target')).toBeInTheDocument();
    expect(screen.getByText('Revenue & Velocity Cadence')).toBeInTheDocument();
    expect(screen.getByText('P95 Latency: 18ms')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Net Margin' }));

    expect(screen.getByText('Traffic & Channel Mix')).toBeInTheDocument();
    expect(screen.getByText('384.2k')).toBeInTheDocument();
    expect(screen.getByText('Recent Enterprise Transactions & Account Audits')).toBeInTheDocument();
    expect(screen.getByText('Stripe Inc.')).toBeInTheDocument();
    expect(screen.getByText('0.89 (High)')).toBeInTheDocument();
    expect(screen.getByText('Security & Audit Log')).toBeInTheDocument();
    expect(screen.getByText('Elena Rostova')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Generate Batch Invoices/i }));
    expect(onAction).toHaveBeenCalledWith('batch-invoices');
  });

  it('supports AppShell 3-level tree search, Expand/Collapse All, collapsed rail flyout & quota footer', () => {
    const onSelectNav = vi.fn();
    const onOpenSearch = vi.fn();

    render(
      <UIControlProvider config={uiControlConfig}>
        <AppShell
          brandTitle="YAFEI"
          activeNavId="hc-ward-4b"
          onSelectNav={onSelectNav}
          onOpenSearch={onOpenSearch}
          sidebarSearchable
          resizableSidebar
          quotaWidget={{ label: 'Storage Quota', percent: 74.2, usedText: '742 GB used', capText: '1.0 TB cap' }}
          navItems={[
            {
              id: 'patients',
              label: 'Patients',
              defaultExpanded: true,
              children: [
                {
                  id: 'inpatient',
                  label: 'Inpatient Care',
                  defaultExpanded: true,
                  children: [
                    { id: 'hc-ward-4b', label: 'Ward 4B Census' },
                    { id: 'hc-icu', label: 'ICU Transfers' },
                  ],
                },
              ],
            },
          ]}
        >
          <div>Main Workspace</div>
        </AppShell>
      </UIControlProvider>
    );

    expect(screen.getByText('Ward 4B Census')).toBeInTheDocument();
    expect(screen.getByText('74.2%')).toBeInTheDocument();
    const sidebarAside = screen.getByRole('navigation', { name: 'Sidebar navigation' }).closest('aside');
    const mainRegion = screen.getByRole('main');
    expect(sidebarAside?.className).toContain('sm:h-full');
    expect(sidebarAside?.className).toContain('transition-[width]');
    expect(mainRegion.className).toContain('sm:overflow-y-auto');

    // Sidebar menu search filters nested level-3 branch cleanly
    fireEvent.change(screen.getByPlaceholderText('Search menu…'), { target: { value: 'ICU' } });
    expect(screen.getByText('ICU Transfers')).toBeInTheDocument();
    expect(screen.queryByText('Ward 4B Census')).not.toBeInTheDocument();

    // Collapsed 68px icon rail preserves access & shows floating flyout when clicked
    fireEvent.click(screen.getByRole('button', { name: 'Toggle sidebar' }));
    const sidebarNav = screen.getByRole('navigation', { name: 'Sidebar navigation' });
    fireEvent.click(within(sidebarNav).getByRole('button', { name: 'Patients' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('mounts NexusAppPage and YafeiCommandCenterPage independently outside UIControlDrawer & switches from Main Hub', async () => {
    const { unmount } = render(<NexusAppPage />);
    expect(screen.getByText('Apex Cloud')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /UI Control/i })).not.toBeInTheDocument();
    unmount();

    const { unmount: unmountYafei } = render(<YafeiCommandCenterPage />);
    expect(screen.getByText('HOSPITAL COMMAND CENTER')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /UI Control/i })).not.toBeInTheDocument();
    expect(screen.getByText('Marcus Brody')).toBeInTheDocument();

    // Open patient drawer & place rapid order
    fireEvent.click(screen.getAllByRole('button', { name: 'View Chart' })[0]);
    expect(screen.getByText(/Active Medications \(MAR\)/i)).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText(/Place rapid order/i), { target: { value: 'STAT Troponin' } });
    fireEvent.click(screen.getByRole('button', { name: 'Order' }));
    expect(screen.getByText('STAT Troponin')).toBeInTheDocument();
    unmountYafei();

    // Main hub routes independently to Yafei
    render(<App initialRoute="main" />);
    fireEvent.click(screen.getByText('Yafei Hospital & ERP Center'));
    expect(await screen.findByText('HOSPITAL COMMAND CENTER')).toBeInTheDocument();
  });

  it('exposes typed render contexts for custom shell, context, and navigation regions', () => {
    const onSelectNav = vi.fn();
    render(
      <UIControlProvider config={uiControlConfig}>
        <AppShell
          brandTitle="Custom Brand"
          activeNavId="home"
          onSelectNav={onSelectNav}
          navItems={[{ id: 'home', label: 'Home' }]}
          userProfile={{ name: 'Avery', role: 'Admin' }}
          contextSegments={[
            { id: 'entity', label: 'Entity', valueLabel: 'North HQ', selectedId: 'north', options: [{ id: 'north', label: 'North HQ' }], onSelect: () => {} },
          ]}
          renderHeader={({ brandTitle, userProfile }) => <header>{brandTitle} / {userProfile?.name}</header>}
          renderSidebar={({ navItems, onSelectNav }) => (
            <nav aria-label="Custom sidebar"><button onClick={() => onSelectNav(navItems[0].id)}>Custom {navItems[0].label}</button></nav>
          )}
          renderContextBar={({ contextSegments }) => <div aria-label="Custom context">{contextSegments?.[0]?.valueLabel}</div>}
          renderNavigation={({ activeNavId }) => <nav aria-label="Custom navigation">Active: {activeNavId}</nav>}
        >
          <div>Custom page</div>
        </AppShell>
      </UIControlProvider>
    );

    expect(screen.getByText('Custom Brand / Avery')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Custom sidebar' })).toBeInTheDocument();
    expect(screen.getByLabelText('Custom context')).toHaveTextContent('North HQ');
    expect(screen.getByRole('navigation', { name: 'Custom navigation' })).toHaveTextContent('Active: home');
    fireEvent.click(screen.getByRole('button', { name: 'Custom Home' }));
    expect(onSelectNav).toHaveBeenCalledWith('home');
  });
});

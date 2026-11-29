import { FolderOpen, LayoutDashboard, ReceiptText, Settings, Users } from 'lucide-react';
import type { UIControlConfig } from '../../ui-engine/core/engines/control-engine/types';
import type { NavItem } from '../../ui-engine/react/shell/AppShell';
import { uiControlConfig } from '../../ui-host/ui-control.config';

export const NEXUS_CONTROL_CONFIG: UIControlConfig = {
  ...uiControlConfig,
  activePreset: 'custom',
  tokens: {
    ...uiControlConfig.tokens,
    radiusScale: 'lg',
    shadowIntensity: 'elevated',
    backdropBlurPx: 14,
  },
  components: {
    ...uiControlConfig.components,
    cardSurface: 'elevated',
    tabsVariant: 'pills',
  },
  primitives: {
    ...uiControlConfig.primitives,
    buttons: {
      ...uiControlConfig.primitives.buttons,
      shape: 'pill',
    },
  },
  shell: {
    ...uiControlConfig.shell,
    layout: 'sidebar-collapsible',
    maxWidth: 'full',
  },
  theme: {
    ...uiControlConfig.theme,
    mode: 'light',
    seeds: { brand: '#4648d4', accent: '#06b6d4', neutralTintStrength: 0.22 },
  },
};

export const NEXUS_NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: <FolderOpen className="w-4 h-4" />,
    defaultExpanded: true,
    children: [
      { id: 'telemetry', label: 'Real-time Telemetry', dotColor: '#006c49' },
      { id: 'velocity', label: 'Revenue & Velocity', dotColor: '#4648d4' },
      { id: 'funnels', label: 'Conversion Funnels', dotColor: '#767586' },
    ],
  },
  {
    id: 'projects',
    label: 'Projects',
    icon: <FolderOpen className="w-4 h-4" />,
    children: [
      { id: 'deployments', label: 'Active Deployments' },
      { id: 'cluster', label: 'Cluster US-E1-09' },
    ],
  },
  {
    id: 'transactions',
    label: 'Transactions & Tables',
    icon: <ReceiptText className="w-4 h-4" />,
    children: [
      { id: 'ledger', label: 'Settlement Ledger' },
      { id: 'audit-logs', label: 'Audit Logs' },
      { id: 'risk-vectors', label: 'Risk Vectors' },
    ],
  },
  {
    id: 'customers',
    label: 'Customers',
    icon: <Users className="w-4 h-4" />,
    children: [{ id: 'ent-accounts', label: 'Enterprise Accounts' }],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: <Settings className="w-4 h-4" />,
    children: [{ id: 'sso', label: 'Security & SSO' }],
  },
];

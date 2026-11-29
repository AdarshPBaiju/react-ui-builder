import {
  Calendar,
  FileCheck2,
  GitBranch,
  LayoutDashboard,
  Loader2,
  Receipt,
  ShieldCheck,
  Wand2,
} from 'lucide-react';
import type { NavItem } from '../../ui-engine/react/shell/AppShell';

export const PLATFORM_NAV_ITEMS: NavItem[] = [
  { id: 'invoice-builder', label: 'ERP Invoice & Grid', badge: 'DAG', icon: <Receipt className="w-3.5 h-3.5" /> },
  { id: 'onboarding-wizard', label: 'SaaS Onboarding', badge: 'RBAC', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  { id: 'clinical-intake', label: 'Clinical & Files', badge: 'KYC', icon: <FileCheck2 className="w-3.5 h-3.5" /> },
  { id: 'dashboard-plugin', label: 'Executive Dashboard', badge: 'DnD', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
  { id: 'calendar-plugin', label: 'Resource Calendar', badge: '60fps', icon: <Calendar className="w-3.5 h-3.5" /> },
  { id: 'flow-plugin', label: 'Workflow Canvas', badge: 'Flow', icon: <GitBranch className="w-3.5 h-3.5" /> },
  { id: 'loading-plugin', label: 'Full-Screen Loaders', badge: 'Lottie', icon: <Loader2 className="w-3.5 h-3.5" /> },
  { id: 'studio', label: 'Visual Studio', badge: 'Builder', icon: <Wand2 className="w-3.5 h-3.5" /> },
];

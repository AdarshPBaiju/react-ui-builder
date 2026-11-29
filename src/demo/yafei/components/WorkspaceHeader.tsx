import React from 'react';
import { CalendarPlus, Plus, UserPlus } from 'lucide-react';
import { Button } from '../../../ui-engine/react/primitives/Button';
import type { YafeiModuleId } from '../types';

function pageTitle(moduleId: YafeiModuleId, activeRouteId: string, trail: string[]): string {
  if (moduleId === 'healthcare') {
    return activeRouteId === 'hc-dashboard' ? 'HOSPITAL COMMAND CENTER' : trail[trail.length - 1];
  }
  if (moduleId === 'accounting') {
    return activeRouteId === 'ac-home' ? 'SALES & RECEIVABLES COMMAND CENTER' : trail[trail.length - 1];
  }
  if (moduleId === 'hrms') {
    return activeRouteId === 'hr-dashboard' ? 'WORKFORCE & PAYROLL COMMAND' : trail[trail.length - 1];
  }
  return activeRouteId === 'inv-dashboard' ? 'PHARMACY & STERILE INVENTORY' : trail[trail.length - 1];
}

export const WorkspaceHeader: React.FC<{
  moduleId: YafeiModuleId;
  moduleName: string;
  activeRouteId: string;
  trail: string[];
  onCreatePatient: () => void;
  onCreateInvoice: () => void;
  onBookAppointment?: () => void;
}> = ({ moduleId, moduleName, activeRouteId, trail, onCreatePatient, onCreateInvoice, onBookAppointment }) => (
  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3 pb-3 border-b border-[var(--uie-border-subtle)]">
    <div>
      <nav aria-label="Breadcrumb" className="text-[11px] font-mono font-semibold text-[var(--uie-text-muted)] mb-1">
        Home › {moduleName} › <span className="text-[var(--uie-accent-primary)]">{trail.join(' › ')}</span>
      </nav>
      <h1 className="text-2xl font-extrabold tracking-tight uppercase text-[var(--uie-text-primary)]">
        {pageTitle(moduleId, activeRouteId, trail)}
      </h1>
    </div>

    <div className="flex flex-wrap items-center gap-2">
      {moduleId === 'healthcare' && (
        <>
          {onBookAppointment && (
            <Button size="sm" variant="outline" intent="neutral" leftIcon={<CalendarPlus className="w-3.5 h-3.5" />} onClick={onBookAppointment}>
              Book Appointment
            </Button>
          )}
          <Button size="sm" leftIcon={<UserPlus className="w-3.5 h-3.5" />} onClick={onCreatePatient}>
            Register Patient
          </Button>
        </>
      )}
      {moduleId === 'accounting' && (
        <Button size="sm" leftIcon={<Plus className="w-3.5 h-3.5" />} onClick={onCreateInvoice}>
          New Sales Invoice
        </Button>
      )}
    </div>
  </div>
);

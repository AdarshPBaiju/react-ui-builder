import React from 'react';
import type { TableSchema } from '../../../ui-engine/core/schemas/table.schema';
import { Card } from '../../../ui-engine/react/primitives/SurfacePrimitives';
import { DataTableBlock } from '../../../ui-engine/react/table/DataTableBlock';
import { SummaryCards, type SummaryCardItem } from '../components/SummaryCards';
import type { PatientRecord } from '../types';

export type PatientFilter = PatientRecord['status'] | 'all';

const SUMMARY_ITEMS: SummaryCardItem<PatientFilter>[] = [
  { id: 'all', label: 'Active Inpatients', value: '412', meta: '+18 today • Ward 4B Active' },
  { id: 'critical', label: 'Bed Occupancy', value: '94.2%', meta: '2 Critical • Filter Critical' },
  { id: 'observation', label: 'OPD Queue Waiting', value: '14', meta: 'Avg Wait 11m • Triage 4 Priority' },
  { id: 'discharge', label: 'Pending Discharges', value: '23', meta: '18 Pharm Cleared' },
];

export const HealthcareModuleView: React.FC<{
  filter: PatientFilter;
  onFilterChange: (filter: PatientFilter) => void;
  tableSchema: TableSchema<PatientRecord>;
  onOpenPatient: (id: string) => void;
  onOpenPatientDetail?: (id: string) => void;
}> = ({ filter, onFilterChange, tableSchema, onOpenPatient, onOpenPatientDetail }) => (
  <>
    <SummaryCards items={SUMMARY_ITEMS} activeId={filter} onSelect={onFilterChange} />
    <Card>
      <DataTableBlock
        schema={tableSchema}
        onRowAction={(actionId, row) => {
          const id = String(row.id);
          if (actionId === 'detail' && onOpenPatientDetail) onOpenPatientDetail(id);
          else onOpenPatient(id);
        }}
      />
    </Card>
  </>
);

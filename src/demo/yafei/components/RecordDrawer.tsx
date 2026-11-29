import React from 'react';
import { SideDrawer } from '../../../ui-engine/react/overlays/SideDrawer';
import type { InvoiceRecord, PatientRecord } from '../types';
import { InvoiceDrawer } from './InvoiceDrawer';
import { PatientChartDrawer } from './PatientChartDrawer';

export const RecordDrawer: React.FC<{
  patient?: PatientRecord;
  invoice?: InvoiceRecord;
  privacyMask: boolean;
  onPlaceOrder: (patientId: string, label: string) => void;
  onRecordPayment: (invoiceId: string) => void;
  onClose: () => void;
}> = ({ patient, invoice, privacyMask, onPlaceOrder, onRecordPayment, onClose }) => {
  const isOpen = Boolean(patient || invoice);
  const drawerLabel = patient ? `${patient.name} Chart` : invoice ? `Invoice ${invoice.id}` : 'Record Details';

  return (
    <SideDrawer
      open={isOpen}
      onClose={onClose}
      side="right"
      size="md"
      zIndex={90}
      ariaLabel={drawerLabel}
      bodyClassName="p-0 flex flex-col"
    >
      {patient && (
        <PatientChartDrawer
          patient={patient}
          privacyMask={privacyMask}
          onPlaceOrder={(label) => onPlaceOrder(patient.id, label)}
          onClose={onClose}
        />
      )}
      {invoice && (
        <InvoiceDrawer invoice={invoice} onClose={onClose} onRecordPayment={() => onRecordPayment(invoice.id)} />
      )}
    </SideDrawer>
  );
};

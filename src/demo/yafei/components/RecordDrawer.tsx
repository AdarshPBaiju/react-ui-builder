import React from 'react';
import { SideDrawer } from '../../../ui-engine/react/overlays/SideDrawer';
import type { InvoiceRecord, PatientRecord } from '../types';
import { InvoiceDrawer } from './InvoiceDrawer';
import { PatientChartDrawer } from './PatientChartDrawer';

export const RecordDrawer: React.FC<{
  patient?: PatientRecord;
  invoice?: InvoiceRecord;
  privacyMask: boolean;
  orderText: string;
  onOrderTextChange: (text: string) => void;
  onPlaceOrder: () => void;
  onRecordPayment: () => void;
  onClose: () => void;
}> = ({ patient, invoice, privacyMask, orderText, onOrderTextChange, onPlaceOrder, onRecordPayment, onClose }) => {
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
          orderText={orderText}
          onOrderTextChange={onOrderTextChange}
          onPlaceOrder={onPlaceOrder}
          onClose={onClose}
        />
      )}
      {invoice && <InvoiceDrawer invoice={invoice} onClose={onClose} onRecordPayment={onRecordPayment} />}
    </SideDrawer>
  );
};

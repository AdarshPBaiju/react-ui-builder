import React from 'react';
import { FormRenderer } from '../../../ui-engine/react/form/FormRenderer';
import { ModalDialog } from '../../../ui-engine/react/overlays/ModalDialog';
import { INVOICE_CREATE_FORM, PATIENT_CREATE_FORM } from '../forms';

export type CreateRecordKind = 'patient' | 'invoice';

export const CreateRecordModal: React.FC<{
  kind: CreateRecordKind;
  onClose: () => void;
  onPatientSubmit: (values: Record<string, unknown>) => void;
  onInvoiceSubmit: (values: Record<string, unknown>) => void;
}> = ({ kind, onClose, onPatientSubmit, onInvoiceSubmit }) => (
  <ModalDialog
    open
    onClose={onClose}
    size="sm"
    zIndex={95}
    title={kind === 'patient' ? 'Rapid Patient Registration' : 'Create Sales Invoice'}
  >
    <FormRenderer
      schema={kind === 'patient' ? PATIENT_CREATE_FORM : INVOICE_CREATE_FORM}
      onSubmit={(vals) => {
        if (kind === 'patient') onPatientSubmit(vals);
        else onInvoiceSubmit(vals);
      }}
    />
  </ModalDialog>
);

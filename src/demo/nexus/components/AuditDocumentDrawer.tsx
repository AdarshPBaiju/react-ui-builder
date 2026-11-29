import React, { Suspense } from 'react';

const DocumentViewerDrawer = React.lazy(
  () => import('../../../ui-engine/plugins/doc-viewer/DocumentViewerDrawer')
);

type AuditRow = Record<string, unknown> | null;

const FALLBACK_AUDIT_PROOF = {
  txId: 'TX-892410-APX',
  entity: 'Stripe Inc.',
  amount: 24500,
  status: 'Completed',
  riskScore: 0.02,
};

export const AuditDocumentDrawer: React.FC<{
  open: boolean;
  row: AuditRow;
  onClose: () => void;
}> = ({ open, row, onClose }) => (
  <Suspense fallback={null}>
    <DocumentViewerDrawer
      open={open}
      onClose={onClose}
      documents={[
        {
          id: 'nx-audit-doc',
          name: `${String(row?.txId ?? 'TX-892410-APX')}-Audit-Proof.json`,
          mime: 'application/json',
          sizeBytes: 3140,
          sha256: '9f86d081884c7d659a2feaa0c55ad015',
          textContent: JSON.stringify(row ?? FALLBACK_AUDIT_PROOF, null, 2),
        },
      ]}
    />
  </Suspense>
);

import React from 'react';
import { X } from 'lucide-react';
import { Button, IconButton } from '../../../ui-engine/react/primitives/Button';
import type { InvoiceRecord } from '../types';

export const InvoiceDrawer: React.FC<{
  invoice: InvoiceRecord;
  onClose: () => void;
  onRecordPayment: () => void;
}> = ({ invoice, onClose, onRecordPayment }) => (
  <>
    <header className="p-4 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] flex items-start justify-between">
      <div>
        <div className="text-xs font-mono font-bold text-[var(--uie-accent-primary)]">{invoice.id}</div>
        <h2 className="text-base font-bold">{invoice.customer}</h2>
        <div className="text-xs text-[var(--uie-text-muted)]">{invoice.unit} • Due {invoice.due}</div>
      </div>
      <IconButton ariaLabel="Close" variant="ghost" intent="neutral" icon={<X className="w-4 h-4" />} onClick={onClose} />
    </header>
    <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
      {invoice.items.map((it) => (
        <div key={it.name} className="p-2.5 rounded border border-[var(--uie-border-subtle)] flex items-center justify-between">
          <div>
            <div className="font-semibold">{it.name}</div>
            <div className="font-mono text-[11px] text-[var(--uie-text-muted)]">
              Qty {it.qty} × ${it.rate.toLocaleString()}
            </div>
          </div>
          <strong className="font-mono">${(it.qty * it.rate).toLocaleString()}</strong>
        </div>
      ))}
      <div className="p-3 rounded bg-[var(--uie-bg-subtle)] space-y-1.5 font-mono">
        <div className="flex justify-between"><span>Subtotal</span><span>${invoice.amount.toLocaleString()}</span></div>
        <div className="flex justify-between"><span>GST / Tax</span><span>${invoice.tax.toLocaleString()}</span></div>
        <div className="flex justify-between pt-2 border-t border-[var(--uie-border-default)] font-bold text-sm">
          <span>Total Due</span><span>${(invoice.amount + invoice.tax).toLocaleString()}</span>
        </div>
      </div>
    </div>
    <footer className="p-3 border-t border-[var(--uie-border-subtle)] flex justify-end gap-2">
      <Button size="sm" variant="outline" intent="neutral" onClick={onClose}>Close</Button>
      {invoice.status !== 'paid' && (
        <Button size="sm" onClick={onRecordPayment}>
          Record Payment
        </Button>
      )}
    </footer>
  </>
);

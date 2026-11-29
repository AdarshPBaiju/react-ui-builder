import React, { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { Badge } from '../../../ui-engine/react/primitives/BadgeAvatar';
import { Button, IconButton } from '../../../ui-engine/react/primitives/Button';
import { EngineInput } from '../../../ui-engine/react/primitives/EngineInput';
import type { PatientRecord } from '../types';

export const PatientChartDrawer: React.FC<{
  patient: PatientRecord;
  privacyMask: boolean;
  onPlaceOrder: (label: string) => void;
  onClose: () => void;
}> = ({ patient, privacyMask, onPlaceOrder, onClose }) => {
  const [orderText, setOrderText] = useState('');

  const handleSubmitOrder = () => {
    const clean = orderText.trim();
    if (!clean) return;
    onPlaceOrder(clean);
    setOrderText('');
  };

  return (
    <>
    <header className="p-4 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)] flex items-start justify-between">
      <div>
        <h2 className={`text-base font-bold ${privacyMask ? 'blur-[5px]' : ''}`}>
          {patient.name}, {patient.ageSex}
        </h2>
        <div className={`text-xs font-mono text-[var(--uie-text-muted)] ${privacyMask ? 'blur-[5px]' : ''}`}>
          {patient.mrn} • {patient.bed}
        </div>
      </div>
      <IconButton ariaLabel="Close" variant="ghost" intent="neutral" icon={<X className="w-4 h-4" />} onClick={onClose} />
    </header>
    <div className="px-4 py-2 bg-[var(--uie-danger-soft)] text-[var(--uie-danger)] text-xs font-semibold flex items-center gap-2">
      <ShieldAlert className="w-4 h-4 shrink-0" />
      Allergies: {patient.allergies.join(', ')}
    </div>
    <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
      <div className="grid grid-cols-4 gap-2 font-mono">
        <div className="p-2.5 rounded bg-[var(--uie-bg-subtle)]"><div className="text-[10px] text-[var(--uie-text-muted)]">HR</div><strong>{patient.hr}</strong></div>
        <div className="p-2.5 rounded bg-[var(--uie-bg-subtle)]"><div className="text-[10px] text-[var(--uie-text-muted)]">BP</div><strong>{patient.bp}</strong></div>
        <div className="p-2.5 rounded bg-[var(--uie-bg-subtle)]"><div className="text-[10px] text-[var(--uie-text-muted)]">SpO2</div><strong>{patient.spo2}%</strong></div>
        <div className="p-2.5 rounded bg-[var(--uie-bg-subtle)]"><div className="text-[10px] text-[var(--uie-text-muted)]">Temp</div><strong>{patient.temp}</strong></div>
      </div>
      <div>
        <div className="text-[10px] font-bold uppercase text-[var(--uie-text-muted)] mb-1.5">Active Medications (MAR)</div>
        <div className="space-y-1.5">
          {patient.meds.map((m) => (
            <div key={m} className="p-2 rounded border border-[var(--uie-border-subtle)] flex items-center justify-between">
              <span>{m}</span>
              <Badge tone="success">Active</Badge>
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="text-[10px] font-bold uppercase text-[var(--uie-text-muted)] mb-1.5">Clinical Orders & Labs</div>
        <div className="space-y-1.5">
          {patient.orders.map((o) => (
            <div key={o.label} className="p-2 rounded border border-[var(--uie-border-subtle)] flex items-center justify-between">
              <span>{o.label}</span>
              <Badge tone={o.urgent ? 'danger' : 'neutral'}>{o.state}</Badge>
            </div>
          ))}
        </div>
      </div>
    </div>
    <footer className="p-3 border-t border-[var(--uie-border-subtle)] flex gap-2">
      <EngineInput
        size="sm"
        type="text"
        clearable
        onClear={() => setOrderText('')}
        value={orderText}
        onChange={(e) => setOrderText(e.target.value)}
        placeholder="Place rapid order (e.g. STAT CBC)…"
        wrapperClassName="flex-1"
        className="text-xs"
      />
      <Button size="sm" onClick={handleSubmitOrder}>
        Order
      </Button>
    </footer>
    </>
  );
};

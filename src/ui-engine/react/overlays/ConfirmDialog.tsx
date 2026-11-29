import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '../primitives/Button';
import { EngineInput } from '../primitives/EngineInput';
import { ModalDialog } from './ModalDialog';

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  requiredPhrase?: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, requiredPhrase, confirmLabel = 'Confirm', onConfirm, onCancel }) => {
  const [typed, setTyped] = useState('');
  const canConfirm = !requiredPhrase || typed.trim() === requiredPhrase;

  const handleClose = () => {
    setTyped('');
    onCancel();
  };

  return (
    <ModalDialog
      open={open}
      onClose={handleClose}
      role="alertdialog"
      size="sm"
      zIndex={100}
      ariaLabel={title}
      icon={<AlertTriangle className="w-4 h-4 text-[var(--uie-danger)]" />}
      title={<span className="text-[var(--uie-danger)]">{title}</span>}
      footer={
        <>
          <Button size="sm" variant="ghost" intent="neutral" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            size="sm"
            intent="danger"
            disabled={!canConfirm}
            onClick={() => {
              setTyped('');
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <p className="text-xs text-[var(--uie-text-secondary)]">{message}</p>

        {requiredPhrase && (
          <div className="space-y-1">
            <label className="block text-xs text-[var(--uie-text-primary)]">
              Type <code className="font-mono font-semibold">{requiredPhrase}</code> to confirm:
            </label>
            <EngineInput
              size="sm"
              type="text"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requiredPhrase}
            />
          </div>
        )}
      </div>
    </ModalDialog>
  );
};

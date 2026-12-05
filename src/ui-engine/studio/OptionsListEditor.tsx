import { EngineTextarea, EngineInput, EngineCheckboxControl } from '../react/primitives/EngineInput';
import { EngineSelect } from '../react/primitives/EngineSelect';
import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ClipboardList, Plus, Trash2 } from 'lucide-react';
import type { FieldNode, SelectOption } from '../core/schemas/form.schema';
import { Button, IconButton } from '../react/primitives/Button';

export interface OptionsListEditorProps {
  field: FieldNode;
  onUpdateField: (updater: (f: FieldNode) => FieldNode) => void;
}

export const OptionsListEditor: React.FC<OptionsListEditorProps> = ({ field, onUpdateField }) => {
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');

  const options = field.selectSource?.options ?? field.options ?? [];

  const commitOptions = (nextOpts: SelectOption[]) => {
    onUpdateField((prev) => ({
      ...prev,
      options: prev.selectSource ? undefined : nextOpts,
      selectSource: prev.selectSource ? { ...prev.selectSource, options: nextOpts } : undefined,
    }));
  };

  const addOption = () => {
    const n = options.length + 1;
    commitOptions([
      ...options,
      { label: `Option ${n}`, value: `opt_${n}`, sublabel: '', badge: '' },
    ]);
  };

  const moveOption = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= options.length) return;
    const next = [...options];
    const [removed] = next.splice(idx, 1);
    next.splice(target, 0, removed);
    commitOptions(next);
  };

  const applyBulkImport = () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setBulkOpen(false);
      return;
    }
    const parsed: SelectOption[] = lines.map((line) => {
      const [rawLabel, rawValue, rawSublabel, rawBadge] = line.split('|').map((s) => s?.trim() ?? '');
      const label = rawLabel || rawValue || 'Option';
      const value = rawValue || label.toLowerCase().replace(/\s+/g, '_');
      return {
        label,
        value,
        sublabel: rawSublabel || undefined,
        badge: rawBadge || undefined,
      };
    });
    commitOptions([...options, ...parsed]);
    setBulkText('');
    setBulkOpen(false);
  };

  return (
    <div className="pt-2.5 border-t border-[var(--uie-border-subtle)] space-y-2.5">
      <div className="flex items-center justify-between gap-1">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
          Advanced Options List ({options.length})
        </span>
        <div className="flex items-center gap-1">
          <Button
            size="xs"
            variant="ghost"
            intent="neutral"
            leftIcon={<ClipboardList className="w-3 h-3" />}
            onClick={() => setBulkOpen((b) => !b)}
          >
            Bulk
          </Button>
          <Button size="xs" variant="soft" leftIcon={<Plus className="w-3 h-3" />} onClick={addOption}>
            Add
          </Button>
        </div>
      </div>

      {bulkOpen && (
        <div className="p-2.5 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-subtle)] space-y-2">
          <div className="text-[10px] text-[var(--uie-text-muted)]">
            Paste 1 option per line: <code>Label | value | sublabel | badge</code>
          </div>
          <EngineTextarea
            rows={4}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={'Enterprise | enterprise | Full SSO + SLA | Popular\nStarter | starter | Quick Launch'}
            className="w-full p-2 text-[11px] font-mono rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]"
          />
          <div className="flex justify-end gap-1.5">
            <Button size="xs" variant="ghost" intent="neutral" onClick={() => setBulkOpen(false)}>
              Cancel
            </Button>
            <Button size="xs" onClick={applyBulkImport}>
              Import Lines
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {options.map((opt, idx) => (
          <div
            key={idx}
            className="p-2 rounded-[var(--uie-radius-sm)] border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-subtle)]/45 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] font-mono font-bold text-[var(--uie-text-muted)]">
                #{idx + 1}
              </span>
              <div className="flex items-center gap-0.5">
                <IconButton
                  ariaLabel="Move option up"
                  size="xs"
                  variant="ghost"
                  intent="neutral"
                  disabled={idx === 0}
                  icon={<ArrowUp className="w-3 h-3" />}
                  onClick={() => moveOption(idx, -1)}
                />
                <IconButton
                  ariaLabel="Move option down"
                  size="xs"
                  variant="ghost"
                  intent="neutral"
                  disabled={idx === options.length - 1}
                  icon={<ArrowDown className="w-3 h-3" />}
                  onClick={() => moveOption(idx, 1)}
                />
                <IconButton
                  ariaLabel="Delete option"
                  size="xs"
                  variant="ghost"
                  intent="danger"
                  icon={<Trash2 className="w-3 h-3" />}
                  onClick={() => commitOptions(options.filter((_, k) => k !== idx))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <EngineInput
                type="text"
                aria-label={`Option ${idx + 1} label`}
                placeholder="Label"
                value={opt.label}
                onChange={(e) =>
                  commitOptions(
                    options.map((o, k) => (k === idx ? { ...o, label: e.target.value } : o))
                  )
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              />
              <EngineInput
                type="text"
                aria-label={`Option ${idx + 1} value`}
                placeholder="Value"
                value={opt.value === null ? '' : String(opt.value)}
                onChange={(e) =>
                  commitOptions(
                    options.map((o, k) => (k === idx ? { ...o, value: e.target.value } : o))
                  )
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-xs font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <EngineInput
                type="text"
                placeholder="Sublabel / hint"
                value={opt.sublabel ?? ''}
                onChange={(e) =>
                  commitOptions(
                    options.map((o, k) =>
                      k === idx ? { ...o, sublabel: e.target.value || undefined } : o
                    )
                  )
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-[11px]"
              />
              <EngineInput
                type="text"
                placeholder="Badge / Group"
                value={opt.badge ?? ''}
                onChange={(e) =>
                  commitOptions(
                    options.map((o, k) =>
                      k === idx ? { ...o, badge: e.target.value || undefined } : o
                    )
                  )
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-[11px]"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] text-[var(--uie-text-secondary)]">
              <EngineInput
                type="text"
                placeholder="Group name"
                value={opt.group ?? ''}
                onChange={(e) =>
                  commitOptions(
                    options.map((o, k) =>
                      k === idx ? { ...o, group: e.target.value || undefined } : o
                    )
                  )
                }
                className="flex-1 h-6 px-1.5 rounded border border-[var(--uie-border-subtle)] bg-[var(--uie-bg-surface)] text-[10px]"
              />
              <label className="inline-flex items-center gap-1 cursor-pointer shrink-0">
                <EngineCheckboxControl
                  type="checkbox"
                  checked={Boolean(opt.archived)}
                  onChange={(e) =>
                    commitOptions(
                      options.map((o, k) => (k === idx ? { ...o, archived: e.target.checked } : o))
                    )
                  }
                  className="accent-[var(--uie-accent-primary)]"
                />
                <span>Archived</span>
              </label>
            </div>
          </div>
        ))}
      </div>

      {/* Select Source Driver, Clearable & Creatable Config */}
      {(field.type === 'select' || field.type === 'multi-select' || field.type === 'combobox') && (
        <div className="space-y-1.5 pt-1 text-[11px]">
          <div className="grid grid-cols-2 gap-1.5">
            <EngineSelect
              aria-label="Select driver"
              value={field.selectSource?.driver ?? 'fe'}
              onChange={(e) =>
                onUpdateField((f) => ({
                  ...f,
                  selectSource: {
                    options: f.selectSource?.options ?? f.options ?? [],
                    ...f.selectSource,
                    driver: e.target.value as 'fe' | 'be' | 'be-cached' | 'hybrid',
                  },
                }))
              }
              className="uie-input-base uie-input-sm uie-input-outlined text-[11px]"
            >
              <option value="fe">FE Local Options</option>
              <option value="be">BE Async Paged</option>
              <option value="hybrid">Hybrid Pinned + BE</option>
            </EngineSelect>

            <label className="inline-flex items-center gap-1.5 px-2 rounded border border-[var(--uie-border-subtle)] cursor-pointer">
              <EngineCheckboxControl
                type="checkbox"
                checked={field.nullPolicy?.allowClear !== false}
                onChange={(e) =>
                  onUpdateField((f) => ({
                    ...f,
                    nullPolicy: { ...f.nullPolicy, allowClear: e.target.checked },
                  }))
                }
                className="accent-[var(--uie-accent-primary)]"
              />
              <span>Clearable</span>
            </label>
          </div>

          <label className="inline-flex items-center gap-1.5 cursor-pointer">
            <EngineCheckboxControl
              type="checkbox"
              checked={Boolean(field.creatable?.enabled)}
              onChange={(e) =>
                onUpdateField((f) => ({
                  ...f,
                  creatable: e.target.checked
                    ? {
                        enabled: true,
                        trigger: 'on-no-match',
                        strategy: 'inline-quick',
                        labelTemplate: '+ Add "{{query}}"',
                      }
                    : undefined,
                }))
              }
              className="accent-[var(--uie-accent-primary)]"
            />
            <span>Enable "+ Create" on no match</span>
          </label>
        </div>
      )}
    </div>
  );
};

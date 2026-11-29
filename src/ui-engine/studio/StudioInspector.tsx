import React, { useEffect, useState } from 'react';
import { Code, Plus, Trash2 } from 'lucide-react';
import type { ComparisonOp, ComputeOp, FieldCondition } from '../core/schemas/expression.types';
import type { FieldNode, FormLayoutNode, FormSchema } from '../core/schemas/form.schema';
import type { InputSize, InputVariant, LabelPlacement } from '../core/engines/control-engine/types';
import type { MaskingExecutionMode, MaskingStrategy } from '../core/engines/rule-engine/masking-engine';
import { COUNTRIES } from '../core/data/countries';
import { Button, EngineButton } from '../react/primitives/Button';
import { OptionsListEditor } from './OptionsListEditor';

const ALL_FILE_FORMATS = ['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.csv', '.xlsx', '.docx', '.json', '.txt', '.zip'];

export interface StudioInspectorProps {
  schema: FormSchema;
  onUpdateSchema: (updater: (prev: FormSchema) => FormSchema) => void;
  selectedNode?: FormLayoutNode;
  activeBucketIdx: number;
  onSelectBucket: (bucketIdx: number) => void;
  allFields: Array<{ name: string; label: string }>;
  onUpdateNode: (updater: (node: FormLayoutNode) => FormLayoutNode) => void;
  onUpdateField: (updater: (field: FieldNode) => FieldNode) => void;
  renderInspectorExtras?: (
    node: FormLayoutNode,
    updateNode: (updater: (n: FormLayoutNode) => FormLayoutNode) => void
  ) => React.ReactNode;
}

export const StudioInspector: React.FC<StudioInspectorProps> = ({
  schema,
  onUpdateSchema,
  selectedNode,
  activeBucketIdx,
  onSelectBucket,
  allFields,
  onUpdateNode,
  onUpdateField,
  renderInspectorExtras,
}) => {
  const [overrideDraft, setOverrideDraft] = useState('{}');
  const [overrideErr, setOverrideErr] = useState<string | null>(null);
  const [formOverrideOpen, setFormOverrideOpen] = useState(false);

  const selectedKey =
    selectedNode?.kind === 'field'
      ? selectedNode.name
      : selectedNode && 'id' in selectedNode
        ? selectedNode.id
        : selectedNode?.kind;

  useEffect(() => {
    setOverrideDraft('{}');
    setOverrideErr(null);
  }, [selectedKey]);

  const applyDeveloperOverridePatch = () => {
    try {
      const parsed = JSON.parse(overrideDraft) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        setOverrideErr('Developer override must be a JSON object.');
        return;
      }
      setOverrideErr(null);
      if (selectedNode) {
        onUpdateNode((n) => ({ ...n, ...parsed }) as FormLayoutNode);
      } else {
        onUpdateSchema((s) => ({ ...s, ...parsed }) as FormSchema);
      }
    } catch (err: unknown) {
      setOverrideErr(err instanceof Error ? err.message : 'Invalid JSON');
    }
  };

  if (!selectedNode) {
    return (
      <div className="space-y-3 text-xs">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
          Form / Questionnaire Settings
        </div>
        <div>
          <label className="block font-semibold mb-1">Form Title</label>
          <input
            type="text"
            value={schema.title ?? ''}
            onChange={(e) => onUpdateSchema((s) => ({ ...s, title: e.target.value }))}
            className="uie-input-base uie-input-sm uie-input-outlined text-xs"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">Description</label>
          <textarea
            rows={2}
            value={schema.description ?? ''}
            onChange={(e) => onUpdateSchema((s) => ({ ...s, description: e.target.value }))}
            className="uie-input-base uie-input-sm uie-input-outlined text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-semibold mb-1">Submit Label</label>
            <input
              type="text"
              value={schema.submitLabel ?? 'Submit'}
              onChange={(e) => onUpdateSchema((s) => ({ ...s, submitLabel: e.target.value }))}
              className="uie-input-base uie-input-sm uie-input-outlined text-xs"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Display Mode</label>
            <select
              value={schema.displayMode ?? 'edit'}
              onChange={(e) =>
                onUpdateSchema((s) => ({
                  ...s,
                  displayMode: e.target.value as 'edit' | 'detail' | 'inline-edit',
                }))
              }
              className="uie-input-base uie-input-sm uie-input-outlined text-xs"
            >
              <option value="edit">Edit</option>
              <option value="detail">Read-Only Detail</option>
              <option value="inline-edit">Inline Edit</option>
            </select>
          </div>
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(schema.autoSaveDraft)}
            onChange={(e) => onUpdateSchema((s) => ({ ...s, autoSaveDraft: e.target.checked }))}
            className="accent-[var(--uie-accent-primary)]"
          />
          <span>Enable Auto-Save Draft Recovery</span>
        </label>
      </div>
    );
  }

  // Containers: section, grid, tabs, accordion, wizard, repeater
  if (selectedNode.kind === 'section' || selectedNode.kind === 'grid') {
    return (
      <div className="space-y-3 text-xs">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
          {selectedNode.kind === 'section' ? 'Section Group' : 'Grid Container'}
        </div>
        {selectedNode.kind === 'section' ? (
          <>
            <div>
              <label className="block font-semibold mb-1">Group Title</label>
              <input
                type="text"
                value={selectedNode.title}
                onChange={(e) =>
                  onUpdateNode((n) => (n.kind === 'section' ? { ...n, title: e.target.value } : n))
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Group Subtitle</label>
              <input
                type="text"
                value={selectedNode.subtitle ?? ''}
                onChange={(e) =>
                  onUpdateNode((n) => (n.kind === 'section' ? { ...n, subtitle: e.target.value } : n))
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              />
            </div>
          </>
        ) : (
          <div>
            <label className="block font-semibold mb-1">Columns (1–12)</label>
            <input
              type="number"
              min={1}
              max={12}
              value={selectedNode.columns ?? 12}
              onChange={(e) =>
                onUpdateNode((n) =>
                  n.kind === 'grid' ? { ...n, columns: Math.max(1, Math.min(12, Number(e.target.value))) } : n
                )
              }
              className="uie-input-base uie-input-sm uie-input-outlined text-xs font-mono"
            />
          </div>
        )}
      </div>
    );
  }

  if (selectedNode.kind === 'tabs' || selectedNode.kind === 'accordion' || selectedNode.kind === 'wizard') {
    const items =
      selectedNode.kind === 'tabs'
        ? selectedNode.tabs
        : selectedNode.kind === 'accordion'
          ? selectedNode.panels
          : selectedNode.steps;
    return (
      <div className="space-y-3 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
            {selectedNode.kind} Items ({items.length})
          </span>
          <Button
            size="xs"
            variant="soft"
            leftIcon={<Plus className="w-3 h-3" />}
            onClick={() =>
              onUpdateNode((n) => {
                const idx = items.length + 1;
                if (n.kind === 'tabs') {
                  return { ...n, tabs: [...n.tabs, { id: `tab_${Date.now()}`, label: `Tab ${idx}`, children: [] }] };
                }
                if (n.kind === 'accordion') {
                  return {
                    ...n,
                    panels: [...n.panels, { id: `panel_${Date.now()}`, title: `Panel ${idx}`, defaultOpen: true, children: [] }],
                  };
                }
                if (n.kind === 'wizard') {
                  return {
                    ...n,
                    steps: [...n.steps, { id: `step_${Date.now()}`, title: `Step ${idx}`, children: [] }],
                  };
                }
                return n;
              })
            }
          >
            Add
          </Button>
        </div>

        <div className="space-y-1.5">
          {items.map((item, idx) => {
            const titleVal = 'label' in item ? item.label : item.title;
            const active = idx === activeBucketIdx;
            return (
              <div
                key={item.id}
                onClick={() => onSelectBucket(idx)}
                className={`p-2 rounded border flex items-center gap-1.5 cursor-pointer ${
                  active ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)]/50' : 'border-[var(--uie-border-subtle)]'
                }`}
              >
                <input
                  type="text"
                  value={titleVal}
                  onChange={(e) => {
                    const txt = e.target.value;
                    onUpdateNode((n) => {
                      if (n.kind === 'tabs') {
                        return { ...n, tabs: n.tabs.map((t, k) => (k === idx ? { ...t, label: txt } : t)) };
                      }
                      if (n.kind === 'accordion') {
                        return { ...n, panels: n.panels.map((p, k) => (k === idx ? { ...p, title: txt } : p)) };
                      }
                      if (n.kind === 'wizard') {
                        return { ...n, steps: n.steps.map((s, k) => (k === idx ? { ...s, title: txt } : s)) };
                      }
                      return n;
                    });
                  }}
                  className="flex-1 h-7 px-2 text-xs rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)]"
                />
                {items.length > 1 && (
                  <EngineButton
                    type="button"
                    aria-label="Remove item"
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateNode((n) => {
                        if (n.kind === 'tabs') return { ...n, tabs: n.tabs.filter((_, k) => k !== idx) };
                        if (n.kind === 'accordion') return { ...n, panels: n.panels.filter((_, k) => k !== idx) };
                        if (n.kind === 'wizard') return { ...n, steps: n.steps.filter((_, k) => k !== idx) };
                        return n;
                      });
                    }}
                    className="p-1 text-[var(--uie-danger)] cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </EngineButton>
                )}
              </div>
            );
          })}
        </div>
        <p className="text-[10px] text-[var(--uie-text-muted)]">
          Click a tab/panel/step above to target where new fields are inserted.
        </p>
      </div>
    );
  }

  if (selectedNode.kind === 'repeater') {
    return (
      <div className="space-y-3 text-xs">
        <div>
          <label className="block font-semibold mb-1">Repeater Title</label>
          <input
            type="text"
            value={selectedNode.label}
            onChange={(e) =>
              onUpdateNode((n) => (n.kind === 'repeater' ? { ...n, label: e.target.value } : n))
            }
            className="uie-input-base uie-input-sm uie-input-outlined text-xs"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block font-semibold mb-1">Mode</label>
            <select
              value={selectedNode.mode ?? 'editable-grid'}
              onChange={(e) =>
                onUpdateNode((n) =>
                  n.kind === 'repeater'
                    ? { ...n, mode: e.target.value as 'editable-grid' | 'cards' | 'table' }
                    : n
                )
              }
              className="uie-input-base uie-input-sm uie-input-outlined text-xs"
            >
              <option value="editable-grid">Editable Grid</option>
              <option value="cards">Cards</option>
              <option value="table">Table</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Row Editor Surface</label>
            <select
              value={selectedNode.rowEditor?.defaultSurface ?? 'drawer-right'}
              onChange={(e) =>
                onUpdateNode((n) =>
                  n.kind === 'repeater'
                    ? {
                        ...n,
                        rowEditor: {
                          ...n.rowEditor,
                          defaultSurface: e.target.value as 'drawer-right' | 'drawer-left' | 'drawer-bottom' | 'modal',
                          allowUserSurfaceSwitch: true,
                        },
                      }
                    : n
                )
              }
              className="uie-input-base uie-input-sm uie-input-outlined text-xs"
            >
              <option value="drawer-right">Drawer Right</option>
              <option value="drawer-left">Drawer Left</option>
              <option value="drawer-bottom">Drawer Bottom</option>
              <option value="modal">Modal</option>
            </select>
          </div>
        </div>
      </div>
    );
  }

  if (selectedNode.kind !== 'field') {
    return <p className="text-xs text-[var(--uie-text-muted)]">Node selected.</p>;
  }

  const isTemporalSelected = [
    'date',
    'time',
    'datetime',
    'date-range',
    'time-range',
    'datetime-range',
  ].includes(selectedNode.type);

  const isChoiceSelected = [
    'select',
    'multi-select',
    'combobox',
    'radio-group',
    'segmented-control',
  ].includes(selectedNode.type);

  const visibleCondition =
    selectedNode.visibleWhen &&
    typeof selectedNode.visibleWhen === 'object' &&
    'field' in selectedNode.visibleWhen
      ? (selectedNode.visibleWhen as FieldCondition)
      : undefined;

  const reqCondition =
    selectedNode.requiredWhen &&
    typeof selectedNode.requiredWhen === 'object' &&
    'field' in selectedNode.requiredWhen
      ? (selectedNode.requiredWhen as FieldCondition)
      : undefined;

  const disabledCondition =
    selectedNode.disabledWhen &&
    typeof selectedNode.disabledWhen === 'object' &&
    'field' in selectedNode.disabledWhen
      ? (selectedNode.disabledWhen as FieldCondition)
      : undefined;

  const declCompute =
    selectedNode.compute && 'op' in selectedNode.compute ? selectedNode.compute : undefined;

  return (
    <div className="uie-scroll-thin max-h-[76vh] overflow-y-auto space-y-3.5 pr-1 text-xs">
      {/* Basics & Layout */}
      <div>
        <label className="block font-semibold mb-1">Label</label>
        <input
          type="text"
          value={selectedNode.label}
          onChange={(e) => onUpdateField((n) => ({ ...n, label: e.target.value }))}
          className="uie-input-base uie-input-sm uie-input-outlined text-xs"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block font-semibold mb-1">Field Name</label>
          <input
            type="text"
            value={selectedNode.name}
            onChange={(e) => onUpdateField((n) => ({ ...n, name: e.target.value }))}
            className="uie-input-base uie-input-sm uie-input-outlined text-xs font-mono"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">Placeholder</label>
          <input
            type="text"
            value={selectedNode.placeholder ?? ''}
            onChange={(e) => onUpdateField((n) => ({ ...n, placeholder: e.target.value || undefined }))}
            className="uie-input-base uie-input-sm uie-input-outlined text-xs"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        <div>
          <label className="block font-semibold mb-1">Col Span</label>
          <input
            type="number"
            min={1}
            max={12}
            value={selectedNode.colSpan ?? 12}
            onChange={(e) => {
              const span = Math.min(12, Math.max(1, Number(e.target.value)));
              onUpdateField((n) => ({ ...n, colSpan: span }));
            }}
            className="uie-input-base uie-input-sm uie-input-outlined text-xs font-mono"
          />
        </div>
        <div>
          <label className="block font-semibold mb-1">Variant</label>
          <select
            value={selectedNode.uiOverride?.variant ?? ''}
            onChange={(e) =>
              onUpdateField((n) => ({
                ...n,
                uiOverride: { ...n.uiOverride, variant: (e.target.value || undefined) as InputVariant | undefined },
              }))
            }
            className="uie-input-base uie-input-sm uie-input-outlined text-xs"
          >
            <option value="">Inherit</option>
            <option value="outlined">Outlined</option>
            <option value="filled">Filled</option>
            <option value="underlined">Underlined</option>
            <option value="glass">Glass</option>
            <option value="brutal">Brutal</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold mb-1">Size</label>
          <select
            value={selectedNode.uiOverride?.size ?? ''}
            onChange={(e) =>
              onUpdateField((n) => ({
                ...n,
                uiOverride: { ...n.uiOverride, size: (e.target.value || undefined) as InputSize | undefined },
              }))
            }
            className="uie-input-base uie-input-sm uie-input-outlined text-xs"
          >
            <option value="">Inherit</option>
            <option value="sm">SM</option>
            <option value="md">MD</option>
            <option value="lg">LG</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block font-semibold mb-1">Label Placement</label>
          <select
            value={selectedNode.uiOverride?.labelPlacement ?? ''}
            onChange={(e) =>
              onUpdateField((n) => ({
                ...n,
                uiOverride: {
                  ...n.uiOverride,
                  labelPlacement: (e.target.value || undefined) as LabelPlacement | undefined,
                },
              }))
            }
            className="uie-input-base uie-input-sm uie-input-outlined text-xs"
          >
            <option value="">Inherit</option>
            <option value="top">Top</option>
            <option value="left-inline">Inline Left</option>
            <option value="hidden">Hidden</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold mb-1">Prefix / Suffix</label>
          <div className="grid grid-cols-2 gap-1">
            <input
              type="text"
              placeholder="Pre"
              value={selectedNode.prefix ?? ''}
              onChange={(e) => onUpdateField((n) => ({ ...n, prefix: e.target.value || undefined }))}
              className="uie-input-base uie-input-sm uie-input-outlined text-xs"
            />
            <input
              type="text"
              placeholder="Suf"
              value={selectedNode.suffix ?? ''}
              onChange={(e) => onUpdateField((n) => ({ ...n, suffix: e.target.value || undefined }))}
              className="uie-input-base uie-input-sm uie-input-outlined text-xs"
            />
          </div>
        </div>
      </div>

      {/* Advanced Choice Options List */}
      {isChoiceSelected && (
        <OptionsListEditor field={selectedNode} onUpdateField={onUpdateField} />
      )}

      {/* Phone Config */}
      {selectedNode.type === 'phone' && (
        <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
            Phone Configuration
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Default phone country"
              value={selectedNode.phoneConfig?.defaultCountry ?? 'IN'}
              onChange={(e) =>
                onUpdateField((n) => ({
                  ...n,
                  phoneConfig: { ...n.phoneConfig, defaultCountry: e.target.value },
                }))
              }
              className="uie-input-base uie-input-sm uie-input-outlined text-xs"
            >
              {COUNTRIES.map((c) => (
                <option key={c.iso2} value={c.iso2}>
                  {c.name} ({c.dialCode})
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 px-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(selectedNode.phoneConfig?.allowExtension)}
                onChange={(e) =>
                  onUpdateField((n) => ({
                    ...n,
                    phoneConfig: { ...n.phoneConfig, allowExtension: e.target.checked },
                  }))
                }
                className="accent-[var(--uie-accent-primary)]"
              />
              <span>Extension</span>
            </label>
          </div>
        </div>
      )}

      {/* Rich Text Config */}
      {selectedNode.type === 'richtext' && (
        <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
            Rich Text Configuration
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Output Format</label>
              <select
                aria-label="Rich text output format"
                value={selectedNode.richTextConfig?.outputFormat ?? 'html'}
                onChange={(e) =>
                  onUpdateField((n) => ({
                    ...n,
                    richTextConfig: {
                      ...n.richTextConfig,
                      outputFormat: e.target.value as 'html' | 'markdown' | 'plain-text',
                    },
                  }))
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              >
                <option value="html">Sanitized HTML</option>
                <option value="markdown">Markdown</option>
                <option value="plain-text">Plain Text</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Min Height (px)</label>
              <input
                type="number"
                min={96}
                max={640}
                aria-label="Rich text minimum height"
                value={selectedNode.richTextConfig?.minHeightPx ?? 160}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  onUpdateField((n) => ({
                    ...n,
                    richTextConfig: {
                      ...n.richTextConfig,
                      minHeightPx: Number.isFinite(num) && num >= 96 ? num : 160,
                    },
                  }));
                }}
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 items-end">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Max Characters</label>
              <input
                type="number"
                min={0}
                placeholder="Unlimited"
                aria-label="Rich text max characters"
                value={selectedNode.richTextConfig?.maxLength ?? ''}
                onChange={(e) => {
                  const raw = e.target.value.trim();
                  const num = raw ? Number(raw) : undefined;
                  onUpdateField((n) => ({
                    ...n,
                    richTextConfig: {
                      ...n.richTextConfig,
                      maxLength: num && num > 0 ? num : undefined,
                    },
                  }));
                }}
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              />
            </div>
            <label className="inline-flex items-center gap-1.5 h-8 px-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(selectedNode.richTextConfig?.allowImages)}
                onChange={(e) =>
                  onUpdateField((n) => ({
                    ...n,
                    richTextConfig: {
                      ...n.richTextConfig,
                      allowImages: e.target.checked,
                    },
                  }))
                }
                className="accent-[var(--uie-accent-primary)]"
              />
              <span>Allow images</span>
            </label>
          </div>
        </div>
      )}

      {/* Webcam Avatar Config */}
      {selectedNode.type === 'webcam-avatar' && (
        <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
            Webcam Avatar Configuration
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold mb-1">Frame Shape</label>
              <select
                aria-label="Avatar frame shape"
                value={selectedNode.avatarConfig?.shape ?? 'circle'}
                onChange={(e) =>
                  onUpdateField((n) => ({
                    ...n,
                    avatarConfig: {
                      ...n.avatarConfig,
                      shape: e.target.value as 'circle' | 'square' | 'rounded-square',
                    },
                  }))
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              >
                <option value="circle">Circle</option>
                <option value="square">Square</option>
                <option value="rounded-square">Rounded Square</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold mb-1">Max Size (KB)</label>
              <input
                type="number"
                min={10}
                max={2048}
                aria-label="Avatar target max KB"
                value={selectedNode.avatarConfig?.targetMaxKb ?? 120}
                onChange={(e) => {
                  const num = Number(e.target.value);
                  onUpdateField((n) => ({
                    ...n,
                    avatarConfig: {
                      ...n.avatarConfig,
                      targetMaxKb: Number.isFinite(num) && num >= 10 ? num : 120,
                    },
                  }));
                }}
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              />
            </div>
          </div>
          <label className="inline-flex items-center gap-1.5 px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedNode.avatarConfig?.enableCrop !== false}
              onChange={(e) =>
                onUpdateField((n) => ({
                  ...n,
                  avatarConfig: { ...n.avatarConfig, enableCrop: e.target.checked },
                }))
              }
              className="accent-[var(--uie-accent-primary)]"
            />
            <span>Enable interactive crop</span>
          </label>
        </div>
      )}

      {/* Currency / Numeric Config */}
      {(selectedNode.type === 'currency' || selectedNode.type === 'number' || selectedNode.type === 'slider') && (
        <div className="pt-2 border-t border-[var(--uie-border-subtle)] grid grid-cols-2 gap-2">
          {selectedNode.type === 'currency' && (
            <input
              type="text"
              placeholder="Currency (USD/INR)"
              value={selectedNode.currencyCode ?? 'USD'}
              onChange={(e) => onUpdateField((n) => ({ ...n, currencyCode: e.target.value }))}
              className="uie-input-base uie-input-sm uie-input-outlined text-xs font-mono"
            />
          )}
          <input
            type="number"
            placeholder="Step"
            value={selectedNode.step ?? ''}
            onChange={(e) =>
              onUpdateField((n) => ({ ...n, step: e.target.value === '' ? undefined : Number(e.target.value) }))
            }
            className="uie-input-base uie-input-sm uie-input-outlined text-xs font-mono"
          />
        </div>
      )}

      {/* File Formats Config */}
      {selectedNode.type === 'file' && (
        <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
            Supported File Formats
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ALL_FILE_FORMATS.map((ext) => {
              const acceptList = selectedNode.fileConfig?.accept ?? ALL_FILE_FORMATS;
              const active = acceptList.includes(ext);
              return (
                <EngineButton
                  key={ext}
                  type="button"
                  onClick={() =>
                    onUpdateField((n) => {
                      const cur = n.fileConfig?.accept ?? ALL_FILE_FORMATS;
                      const next = cur.includes(ext) ? cur.filter((x) => x !== ext) : [...cur, ext];
                      return { ...n, fileConfig: { ...n.fileConfig, accept: next } };
                    })
                  }
                  className={`px-2 py-0.5 rounded font-mono text-[10px] border cursor-pointer ${
                    active
                      ? 'bg-[var(--uie-accent-soft)] border-[var(--uie-accent-primary)] text-[var(--uie-accent-primary)] font-bold'
                      : 'bg-[var(--uie-bg-subtle)] border-[var(--uie-border-subtle)] text-[var(--uie-text-muted)]'
                  }`}
                >
                  {ext}
                </EngineButton>
              );
            })}
          </div>
        </div>
      )}

      {/* Validation Rules */}
      <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
          Validation Rules
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(selectedNode.validation?.required)}
              onChange={(e) =>
                onUpdateField((n) => ({
                  ...n,
                  validation: { ...n.validation, required: e.target.checked },
                }))
              }
              className="accent-[var(--uie-accent-primary)]"
            />
            <span className="font-semibold">Required</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(selectedNode.validation?.email)}
              onChange={(e) =>
                onUpdateField((n) => ({
                  ...n,
                  validation: { ...n.validation, email: e.target.checked },
                }))
              }
              className="accent-[var(--uie-accent-primary)]"
            />
            <span>Email</span>
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(selectedNode.validation?.url)}
              onChange={(e) =>
                onUpdateField((n) => ({
                  ...n,
                  validation: { ...n.validation, url: e.target.checked },
                }))
              }
              className="accent-[var(--uie-accent-primary)]"
            />
            <span>URL</span>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Min / MinLen"
            value={selectedNode.validation?.min ?? selectedNode.validation?.minLength ?? ''}
            onChange={(e) => {
              const v = e.target.value === '' ? undefined : Number(e.target.value);
              const isNum = selectedNode.type === 'number' || selectedNode.type === 'currency' || selectedNode.type === 'slider';
              onUpdateField((n) => ({
                ...n,
                validation: isNum ? { ...n.validation, min: v } : { ...n.validation, minLength: v },
              }));
            }}
            className="uie-input-base uie-input-sm uie-input-outlined text-xs font-mono"
          />
          <input
            type="number"
            placeholder="Max / MaxLen"
            value={selectedNode.validation?.max ?? selectedNode.validation?.maxLength ?? ''}
            onChange={(e) => {
              const v = e.target.value === '' ? undefined : Number(e.target.value);
              const isNum = selectedNode.type === 'number' || selectedNode.type === 'currency' || selectedNode.type === 'slider';
              onUpdateField((n) => ({
                ...n,
                validation: isNum ? { ...n.validation, max: v } : { ...n.validation, maxLength: v },
              }));
            }}
            className="uie-input-base uie-input-sm uie-input-outlined text-xs font-mono"
          />
        </div>
        <input
          type="text"
          placeholder="Regex pattern (e.g. ^[A-Z]+$)"
          value={selectedNode.validation?.pattern ?? ''}
          onChange={(e) =>
            onUpdateField((n) => ({
              ...n,
              validation: { ...n.validation, pattern: e.target.value || undefined },
            }))
          }
          className="uie-input-base uie-input-sm uie-input-outlined text-xs font-mono"
        />
      </div>

      {/* Questionnaire & Dynamic Conditional Logic */}
      <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
          Questionnaire Logic (Conditions)
        </div>
        <select
          aria-label="Condition source field"
          value={visibleCondition?.field ?? ''}
          onChange={(e) => {
            const targetField = e.target.value;
            onUpdateField((n) => ({
              ...n,
              visibleWhen: targetField
                ? { field: targetField, op: visibleCondition?.op ?? 'eq', value: visibleCondition?.value ?? '' }
                : undefined,
            }));
          }}
          className="uie-input-base uie-input-sm uie-input-outlined text-xs"
        >
          <option value="">Always visible (no condition)</option>
          {allFields
            .filter((f) => f.name !== selectedNode.name)
            .map((f) => (
              <option key={f.name} value={f.name}>
                Show when "{f.label}"…
              </option>
            ))}
        </select>

        {visibleCondition && (
          <div className="grid grid-cols-2 gap-1.5">
            <select
              aria-label="Condition operator"
              value={visibleCondition.op}
              onChange={(e) =>
                onUpdateField((n) => ({
                  ...n,
                  visibleWhen: { ...visibleCondition, op: e.target.value as ComparisonOp },
                }))
              }
              className="uie-input-base uie-input-sm uie-input-outlined text-xs"
            >
              <option value="eq">Equals</option>
              <option value="neq">Not Equal</option>
              <option value="contains">Contains</option>
              <option value="notEmpty">Is Non-empty</option>
              <option value="empty">Is Empty</option>
              <option value="gt">Greater than</option>
              <option value="lt">Less than</option>
            </select>
            {visibleCondition.op !== 'notEmpty' && visibleCondition.op !== 'empty' && (
              <input
                type="text"
                placeholder="Match value…"
                value={String(visibleCondition.value ?? '')}
                onChange={(e) =>
                  onUpdateField((n) => ({
                    ...n,
                    visibleWhen: { ...visibleCondition, value: e.target.value },
                  }))
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              />
            )}
          </div>
        )}

        {visibleCondition && (
          <div className="flex flex-wrap gap-3 pt-0.5">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(reqCondition)}
                onChange={(e) =>
                  onUpdateField((n) => ({
                    ...n,
                    requiredWhen: e.target.checked ? visibleCondition : undefined,
                  }))
                }
                className="accent-[var(--uie-accent-primary)]"
              />
              <span>Require when matched</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(disabledCondition)}
                onChange={(e) =>
                  onUpdateField((n) => ({
                    ...n,
                    disabledWhen: e.target.checked ? visibleCondition : undefined,
                  }))
                }
                className="accent-[var(--uie-accent-primary)]"
              />
              <span>Disable when matched</span>
            </label>
          </div>
        )}
      </div>

      {/* Compute Formula Rule */}
      <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-1.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
          Compute Formula (DAG)
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="Compute formula operation"
            value={declCompute?.op ?? ''}
            onChange={(e) => {
              const op = e.target.value as ComputeOp | '';
              onUpdateField((n) => ({
                ...n,
                compute: op ? { op, args: declCompute?.args ?? [] } : undefined,
              }));
            }}
            className="uie-input-base uie-input-sm uie-input-outlined text-xs"
          >
            <option value="">No formula</option>
            <option value="sum">Sum</option>
            <option value="multiply">Multiply</option>
            <option value="subtract">Subtract</option>
            <option value="divide">Divide</option>
            <option value="concat">Concat</option>
          </select>
          {declCompute && (
            <input
              type="text"
              placeholder="field1, field2"
              value={(declCompute.args ?? []).join(', ')}
              onChange={(e) =>
                onUpdateField((n) => ({
                  ...n,
                  compute: {
                    ...declCompute,
                    args: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                  },
                }))
              }
              className="uie-input-base uie-input-sm uie-input-outlined text-xs font-mono"
            />
          )}
        </div>
      </div>

      {/* ID Masking & RBAC Config */}
      <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--uie-text-muted)]">
          ID Masking & RBAC (FE / BE)
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(selectedNode.masking?.enabled)}
            onChange={(e) =>
              onUpdateField((n) => ({
                ...n,
                masking: {
                  mode: 'fe',
                  strategy: 'last4',
                  allowReveal: true,
                  ...n.masking,
                  enabled: e.target.checked,
                },
              }))
            }
            className="accent-[var(--uie-accent-primary)]"
          />
          <span className="font-semibold">Mask Field ID / PII Value</span>
        </label>

        {selectedNode.masking?.enabled && (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-1.5">
              <select
                aria-label="Field masking mode"
                value={selectedNode.masking.mode ?? 'inherit'}
                onChange={(e) =>
                  onUpdateField((n) => ({
                    ...n,
                    masking: { ...n.masking, mode: e.target.value as MaskingExecutionMode | 'inherit' },
                  }))
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              >
                <option value="inherit">Inherit Global</option>
                <option value="fe">FE Masking</option>
                <option value="be">BE Masked</option>
                <option value="hybrid">Hybrid</option>
              </select>
              <select
                aria-label="Field masking strategy"
                value={selectedNode.masking.strategy ?? 'last4'}
                onChange={(e) =>
                  onUpdateField((n) => ({
                    ...n,
                    masking: { ...n.masking, strategy: e.target.value as MaskingStrategy },
                  }))
                }
                className="uie-input-base uie-input-sm uie-input-outlined text-xs"
              >
                <option value="last4">Last 4</option>
                <option value="first-last">First + Last</option>
                <option value="token-prefix">Token Prefix</option>
                <option value="card">Card PAN</option>
                <option value="phone">Phone</option>
                <option value="email">Email</option>
                <option value="full">Full Redact</option>
              </select>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedNode.masking.allowReveal !== false}
                onChange={(e) =>
                  onUpdateField((n) => ({
                    ...n,
                    masking: { ...n.masking, allowReveal: e.target.checked },
                  }))
                }
                className="accent-[var(--uie-accent-primary)]"
              />
              <span>Allow temporary Reveal button</span>
            </label>
          </div>
        )}
      </div>

      {isTemporalSelected && (
        <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-1">
          <label className="block font-semibold">UTC Timezone Behavior</label>
          <select
            value={selectedNode.temporalConfig?.utcDisplayMode ?? 'inherit'}
            onChange={(e) =>
              onUpdateField((n) => ({
                ...n,
                temporalConfig: {
                  ...n.temporalConfig,
                  utcDisplayMode: e.target.value as 'inherit' | 'preserve-be' | 'auto-local' | 'target-zone',
                },
              }))
            }
            className="uie-input-base uie-input-sm uie-input-outlined text-xs"
          >
            <option value="inherit">Inherit Global Config</option>
            <option value="preserve-be">Preserve Exact BE Time</option>
            <option value="auto-local">Auto-Format UTC → Local Zone</option>
            <option value="target-zone">Convert to Configured Zone</option>
          </select>
        </div>
      )}

      {/* Developer Raw JSON Override Support for All Cases */}
      <div className="pt-2 border-t border-[var(--uie-border-subtle)] space-y-2">
        <EngineButton
          type="button"
          onClick={() => setFormOverrideOpen((o) => !o)}
          className="w-full flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[var(--uie-accent-primary)] cursor-pointer"
        >
          <span className="inline-flex items-center gap-1">
            <Code className="w-3.5 h-3.5" />
            Developer Override (JSON Merge)
          </span>
          <span>{formOverrideOpen ? '−' : '+'}</span>
        </EngineButton>

        {formOverrideOpen && (
          <div className="space-y-1.5">
            <textarea
              rows={4}
              aria-label="Developer override JSON patch"
              value={overrideDraft}
              onChange={(e) => setOverrideDraft(e.target.value)}
              placeholder='{"customProps": {"highlight": true}, "uiOverride": {"className": "ring-2"}}'
              className="w-full p-2 text-[11px] font-mono rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-canvas)]"
            />
            {overrideErr && <div className="text-[11px] text-[var(--uie-danger)]">{overrideErr}</div>}
            <Button size="xs" variant="soft" className="w-full" onClick={applyDeveloperOverridePatch}>
              Apply Developer Override Patch
            </Button>
          </div>
        )}
      </div>

      {renderInspectorExtras?.(selectedNode, onUpdateNode)}
    </div>
  );
};

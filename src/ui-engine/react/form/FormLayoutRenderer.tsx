import React from 'react';
import { ArrowDown, ArrowUp, Copy, Plus, Trash2 } from 'lucide-react';
import type {
  AccordionLayoutNode,
  FormLayoutNode,
  RepeaterLayoutNode,
  TabsLayoutNode,
  WizardLayoutNode,
} from '../../core/schemas/form.schema';
import { evaluateCondition } from '../../core/engines/rule-engine/expression';
import { evaluatePermission } from '../../core/engines/rule-engine/permissions';
import { getByPath } from '../../core/engines/form-engine/path-utils';
import type { FormStore } from '../../core/engines/form-engine/form-store';
import { useFormFieldValue, useFormSnapshot, useSubtreeErrorCount } from '../hooks/useFormEngine';
import { useEngine } from '../providers/EngineProvider';
import { useUIControl } from '../providers/UIControlProvider';
import { FieldRenderer } from '../fields/FieldRenderer';
import { Badge } from '../primitives/BadgeAvatar';
import { Button, EngineButton, IconButton } from '../primitives/Button';
import { Alert } from '../primitives/FeedbackStates';
import { Collapsible, Divider } from '../primitives/SurfacePrimitives';
import { EngineErrorBoundary } from './ErrorBoundary';
import { EditableGridForm } from './EditableGridForm';

export interface LayoutNavigationHandles {
  activeTabs: Record<string, string>;
  setActiveTab: (tabsId: string, tabId: string) => void;
  openAccordions: Record<string, string[]>;
  setOpenAccordions: (accId: string, panelIds: string[]) => void;
  onOpenRowEditor?: (repeater: RepeaterLayoutNode, rowId: string) => void;
  slots?: Record<string, React.ReactNode>;
}

const TabsLayoutView: React.FC<{
  node: TabsLayoutNode;
  store: FormStore;
  prefix: string;
  row?: Record<string, unknown>;
  nav: LayoutNavigationHandles;
}> = ({ node, store, prefix, row, nav }) => {
  const tabsId = node.id ?? 'tabs';
  const activeTabId = nav.activeTabs[tabsId] ?? node.defaultTabId ?? node.tabs[0]?.id;
  const activeTab = node.tabs.find((t) => t.id === activeTabId) ?? node.tabs[0];

  return (
    <div className="space-y-3">
      <div role="tablist" className="flex flex-wrap gap-1.5 border-b border-[var(--uie-border-subtle)] pb-2">
        {node.tabs.map((tab) => {
          const active = tab.id === activeTab?.id;
          return (
            <TabButtonWithBadge
              key={tab.id}
              store={store}
              tab={tab}
              active={active}
              onSelect={() => nav.setActiveTab(tabsId, tab.id)}
            />
          );
        })}
      </div>
      {activeTab && (
        <FormLayoutList nodes={activeTab.children} store={store} prefix={prefix} row={row} nav={nav} />
      )}
    </div>
  );
};

function collectNodeFieldNames(nodes: FormLayoutNode[], out: string[] = []): string[] {
  for (const n of nodes) {
    if (n.kind === 'field') out.push(n.name);
    else if ('children' in n && Array.isArray(n.children)) collectNodeFieldNames(n.children, out);
  }
  return out;
}

const TabButtonWithBadge: React.FC<{
  store: FormStore;
  tab: TabsLayoutNode['tabs'][number];
  active: boolean;
  onSelect: () => void;
}> = ({ store, tab, active, onSelect }) => {
  const paths = React.useMemo(() => collectNodeFieldNames(tab.children), [tab.children]);
  const errorCount = useSubtreeErrorCount(store, paths);

  return (
    <EngineButton
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onSelect}
      className={`px-3 py-1.5 text-xs font-medium rounded-[var(--uie-radius-sm)] inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
        active
          ? 'bg-[var(--uie-accent-primary)] text-[var(--uie-on-accent)]'
          : 'bg-[var(--uie-bg-subtle)] text-[var(--uie-text-secondary)] hover:text-[var(--uie-text-primary)]'
      }`}
    >
      <span>{tab.label}</span>
      {errorCount > 0 && <Badge tone="danger">{errorCount}</Badge>}
    </EngineButton>
  );
};

const AccordionLayoutView: React.FC<{
  node: AccordionLayoutNode;
  store: FormStore;
  prefix: string;
  row?: Record<string, unknown>;
  nav: LayoutNavigationHandles;
}> = ({ node, store, prefix, row, nav }) => {
  const accId = node.id ?? 'accordion';
  const defaultOpen = node.panels.filter((p) => p.defaultOpen).map((p) => p.id);
  const openIds = nav.openAccordions[accId] ?? (defaultOpen.length ? defaultOpen : [node.panels[0]?.id]);

  return (
    <div className="space-y-2.5">
      {node.panels.map((panel, idx) => {
        const isOpen = openIds.includes(panel.id);
        return (
          <div
            key={panel.id}
            className="border border-[var(--uie-border-subtle)] rounded-[var(--uie-radius-md)] bg-[var(--uie-bg-surface)]"
          >
            <EngineButton
              type="button"
              aria-expanded={isOpen}
              onClick={() => {
                if (node.allowMultiple) {
                  nav.setOpenAccordions(
                    accId,
                    isOpen ? openIds.filter((i) => i !== panel.id) : [...openIds, panel.id]
                  );
                } else {
                  nav.setOpenAccordions(accId, isOpen ? [] : [panel.id]);
                }
              }}
              className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-semibold text-[var(--uie-text-primary)] cursor-pointer hover:bg-[var(--uie-bg-subtle)]"
            >
              <span>
                {node.stepperMode ? `${idx + 1}. ` : ''}
                {panel.title}
              </span>
              <span className="text-xs text-[var(--uie-text-muted)]">{isOpen ? '−' : '+'}</span>
            </EngineButton>
            {isOpen && (
              <div className="p-4 pt-2 border-t border-[var(--uie-border-subtle)]">
                <FormLayoutList nodes={panel.children} store={store} prefix={prefix} row={row} nav={nav} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

const WizardLayoutView: React.FC<{
  node: WizardLayoutNode;
  store: FormStore;
  prefix: string;
  nav: LayoutNavigationHandles;
}> = ({ node, store, prefix, nav }) => {
  const snap = useFormSnapshot(store);
  const visibleSteps = node.steps.filter(
    (s) => !evaluateCondition(s.skipWhen, { values: snap.values }, false)
  );
  const stepIdx = Math.min(snap.wizardStepIndex, Math.max(0, visibleSteps.length - 1));
  const currentStep = visibleSteps[stepIdx];

  const handleNext = () => {
    if (!currentStep) return;
    if (currentStep.validateOnNext !== false) {
      const ok = store.validate(currentStep.id);
      if (!ok) return;
    }
    if (currentStep.nextStepResolver) {
      const targetId = currentStep.nextStepResolver(store.getSnapshot().values);
      if (targetId) {
        const targetIdx = visibleSteps.findIndex((s) => s.id === targetId);
        if (targetIdx !== -1) {
          store.setWizardStep(targetIdx);
          return;
        }
      }
    }
    store.setWizardStep(Math.min(visibleSteps.length - 1, stepIdx + 1));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[var(--uie-border-subtle)]">
        {visibleSteps.map((step, idx) => {
          const active = idx === stepIdx;
          const completed = idx < stepIdx;
          return (
            <EngineButton
              key={step.id}
              type="button"
              onClick={() => store.setWizardStep(idx)}
              className={`px-3 py-1.5 rounded-[var(--uie-radius-sm)] text-xs font-medium inline-flex items-center gap-2 cursor-pointer border ${
                active
                  ? 'border-[var(--uie-accent-primary)] bg-[var(--uie-accent-soft)] text-[var(--uie-accent-primary)]'
                  : completed
                    ? 'border-[var(--uie-success)] bg-[var(--uie-success-soft)] text-[var(--uie-success)]'
                    : 'border-[var(--uie-border-subtle)] text-[var(--uie-text-secondary)]'
              }`}
            >
              <span className="font-mono">{idx + 1}</span>
              <span>{step.title}</span>
            </EngineButton>
          );
        })}
      </div>

      {currentStep && (
        <div className="space-y-3">
          {currentStep.description && (
            <p className="text-xs text-[var(--uie-text-secondary)]">{currentStep.description}</p>
          )}
          <FormLayoutList nodes={currentStep.children} store={store} prefix={prefix} nav={nav} />
        </div>
      )}

      <div className="flex items-center justify-between pt-3 border-t border-[var(--uie-border-subtle)]">
        <Button
          variant="outline"
          intent="neutral"
          disabled={stepIdx <= 0}
          onClick={() => store.setWizardStep(stepIdx - 1)}
        >
          Previous Step
        </Button>
        {stepIdx < visibleSteps.length - 1 && (
          <Button onClick={handleNext}>Next Step</Button>
        )}
      </div>
    </div>
  );
};

const RepeaterLayoutView: React.FC<{
  node: RepeaterLayoutNode;
  store: FormStore;
  nav: LayoutNavigationHandles;
}> = ({ node, store, nav }) => {
  const { resolved } = useUIControl();
  const rows = (useFormFieldValue<Array<Record<string, unknown>>>(store, node.name) ?? []) as Array<
    Record<string, unknown>
  >;
  const mode = node.mode ?? resolved.forms.repeaterStyle;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-semibold text-[var(--uie-text-primary)]">{node.label}</div>
          {node.description && <div className="text-xs text-[var(--uie-text-secondary)]">{node.description}</div>}
        </div>
        {node.allowAdd !== false && (!node.maxItems || rows.length < node.maxItems) && (
          <Button
            size="sm"
            variant="soft"
            leftIcon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => store.appendRepeaterRow(node.name, node.defaultItem ?? {})}
          >
            Add Row
          </Button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="p-4 text-center text-xs text-[var(--uie-text-muted)] border border-dashed border-[var(--uie-border-default)] rounded-[var(--uie-radius-sm)]">
          No items yet. Click "Add Row" to begin.
        </div>
      ) : (
        <div className="space-y-2.5">
          {rows.map((rowObj, idx) => {
            const rowId = String(rowObj._rowId ?? idx);
            const rowPrefix = `${node.name}.${rowId}`;
            const inlineFields =
              mode === 'table' || mode === 'editable-grid'
                ? node.fields.filter((f) => f.gridPlacement !== 'overlay-only' && f.gridPlacement !== 'optional-inline')
                : node.fields;

            return (
              <div
                key={rowId}
                className="p-3 rounded-[var(--uie-radius-md)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--uie-border-subtle)]">
                  <span className="text-xs font-semibold text-[var(--uie-text-secondary)]">
                    Item #{idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    {nav.onOpenRowEditor && (
                      <Button
                        size="xs"
                        variant="outline"
                        intent="neutral"
                        onClick={() => nav.onOpenRowEditor!(node, rowId)}
                      >
                        Edit Details
                      </Button>
                    )}
                    {node.allowReorder && idx > 0 && (
                      <IconButton
                        ariaLabel="Move row up"
                        size="xs"
                        variant="ghost"
                        intent="neutral"
                        icon={<ArrowUp className="w-3.5 h-3.5" />}
                        onClick={() => store.moveRepeaterRow(node.name, idx, idx - 1)}
                      />
                    )}
                    {node.allowReorder && idx < rows.length - 1 && (
                      <IconButton
                        ariaLabel="Move row down"
                        size="xs"
                        variant="ghost"
                        intent="neutral"
                        icon={<ArrowDown className="w-3.5 h-3.5" />}
                        onClick={() => store.moveRepeaterRow(node.name, idx, idx + 1)}
                      />
                    )}
                    {node.allowDuplicate && (
                      <IconButton
                        ariaLabel="Duplicate row"
                        size="xs"
                        variant="ghost"
                        intent="neutral"
                        icon={<Copy className="w-3.5 h-3.5" />}
                        onClick={() => store.duplicateRepeaterRow(node.name, rowId)}
                      />
                    )}
                    {node.allowRemove !== false && (!node.minItems || rows.length > node.minItems) && (
                      <IconButton
                        ariaLabel="Remove row"
                        size="xs"
                        variant="ghost"
                        intent="danger"
                        icon={<Trash2 className="w-3.5 h-3.5" />}
                        onClick={() => store.removeRepeaterRow(node.name, rowId)}
                      />
                    )}
                  </div>
                </div>

                <div
                  className="uie-grid"
                  style={{ '--uie-grid-cols': 12 } as React.CSSProperties}
                >
                  {inlineFields.map((rf) => (
                    <div
                      key={rf.name}
                      className="uie-grid-item"
                      style={{ '--uie-col-span': rf.colSpan ?? Math.max(3, Math.floor(12 / Math.max(1, inlineFields.length))) } as React.CSSProperties}
                    >
                      <FieldRenderer
                        store={store}
                        field={rf}
                        path={`${rowPrefix}.${rf.name}`}
                        row={rowObj}
                      />
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const FormLayoutList: React.FC<{
  nodes: FormLayoutNode[];
  store: FormStore;
  prefix?: string;
  row?: Record<string, unknown>;
  nav: LayoutNavigationHandles;
}> = ({ nodes, store, prefix = '', row, nav }) => {
  const { adapters } = useEngine();
  const { resolved } = useUIControl();
  const snap = useFormSnapshot(store);

  return (
    <>
      {nodes.map((node, idx) => {
        const key = ('id' in node && node.id) || `${node.kind}_${idx}`;
        const ctx = { values: snap.values, row, permissions: adapters.permissions };

        if ('visibleWhen' in node && node.visibleWhen && !evaluateCondition(node.visibleWhen, ctx, true)) {
          return null;
        }
        if ('permissions' in node && node.permissions && evaluatePermission(node.permissions, adapters.permissions) === 'hidden') {
          return null;
        }

        const itemStyle: React.CSSProperties = {
          '--uie-col-span': ('colSpan' in node && node.colSpan) || 12,
        } as React.CSSProperties;

        let inner: React.ReactNode = null;

        switch (node.kind) {
          case 'field': {
            const fullPath = prefix ? `${prefix}.${node.name}` : node.name;
            inner = (
              <EngineErrorBoundary fallbackTitle={node.label}>
                <FieldRenderer store={store} field={node} path={fullPath} row={row} />
              </EngineErrorBoundary>
            );
            break;
          }
          case 'grid':
            inner = (
              <div
                className="uie-grid"
                style={{
                  '--uie-grid-cols': node.columns ?? resolved.forms.defaultGridColumns,
                  '--uie-grid-gap': node.gap ?? resolved.forms.defaultGap,
                  '--uie-grid-flow': node.autoFlow ?? 'row',
                } as React.CSSProperties}
              >
                <FormLayoutList nodes={node.children} store={store} prefix={prefix} row={row} nav={nav} />
              </div>
            );
            break;
          case 'flex':
            inner = (
              <div
                className="uie-flex"
                style={{
                  '--uie-flex-dir': node.direction ?? 'row',
                  '--uie-flex-wrap': node.wrap ?? 'wrap',
                  '--uie-flex-justify': node.justify ?? 'flex-start',
                  '--uie-flex-align': node.align ?? 'stretch',
                  '--uie-flex-gap': node.gap ?? resolved.forms.defaultGap,
                } as React.CSSProperties}
              >
                <FormLayoutList nodes={node.children} store={store} prefix={prefix} row={row} nav={nav} />
              </div>
            );
            break;
          case 'section':
            inner = (
              <Collapsible
                title={node.title}
                subtitle={node.subtitle}
                defaultOpen={!node.defaultCollapsed}
                badge={node.badge ? <Badge tone="primary">{node.badge}</Badge> : undefined}
              >
                <div className="uie-grid" style={{ '--uie-grid-cols': 12 } as React.CSSProperties}>
                  <FormLayoutList nodes={node.children} store={store} prefix={prefix} row={row} nav={nav} />
                </div>
              </Collapsible>
            );
            break;
          case 'tabs':
            inner = <TabsLayoutView node={node} store={store} prefix={prefix} row={row} nav={nav} />;
            break;
          case 'accordion':
            inner = <AccordionLayoutView node={node} store={store} prefix={prefix} row={row} nav={nav} />;
            break;
          case 'wizard':
            inner = <WizardLayoutView node={node} store={store} prefix={prefix} nav={nav} />;
            break;
          case 'split':
            inner = (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <div className="lg:col-span-8 space-y-3">
                  <FormLayoutList nodes={node.primary} store={store} prefix={prefix} row={row} nav={nav} />
                </div>
                <div className={`lg:col-span-4 space-y-3 ${node.stickySecondary ? 'lg:sticky lg:top-4' : ''}`}>
                  <FormLayoutList nodes={node.secondary} store={store} prefix={prefix} row={row} nav={nav} />
                </div>
              </div>
            );
            break;
          case 'repeater': {
            const effectiveMode = node.mode ?? resolved.forms.repeaterStyle;
            inner =
              effectiveMode === 'editable-grid' ? (
                <EditableGridForm store={store} node={node} />
              ) : (
                <RepeaterLayoutView node={node} store={store} nav={nav} />
              );
            break;
          }
          case 'matrix': {
            const matrixVal = (getByPath(snap.values, node.name) as Record<string, unknown>) ?? {};
            inner = (
              <div className="space-y-2 overflow-x-auto">
                <div className="text-xs font-semibold text-[var(--uie-text-primary)]">{node.label}</div>
                <table className="w-full text-xs border-collapse border border-[var(--uie-border-subtle)]">
                  <thead>
                    <tr className="bg-[var(--uie-bg-subtle)]">
                      <th className="p-2 text-left border-b border-[var(--uie-border-subtle)]">Item</th>
                      {node.columns.map((c) => (
                        <th key={c.id} className="p-2 text-center border-b border-[var(--uie-border-subtle)]">
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {node.rows.map((r) => (
                      <tr key={r.id} className="border-b border-[var(--uie-border-subtle)]">
                        <td className="p-2 font-medium text-[var(--uie-text-primary)]">{r.label}</td>
                        {node.columns.map((c) => {
                          const cellPath = `${node.name}.${r.id}.${c.id}`;
                          const cellVal = Boolean((matrixVal[r.id] as Record<string, unknown>)?.[c.id]);
                          return (
                            <td key={c.id} className="p-2 text-center">
                              <input
                                type="checkbox"
                                checked={cellVal}
                                onChange={(e) => store.setValue(cellPath, e.target.checked, { discrete: true })}
                                className="accent-[var(--uie-accent-primary)]"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
            break;
          }
          case 'callout':
            inner = <Alert tone={node.tone} title={node.title} message={node.message} />;
            break;
          case 'divider':
            inner = <Divider label={node.label} />;
            break;
          case 'slot':
            inner = nav.slots?.[node.slotName] ?? null;
            break;
        }

        return (
          <div key={key} className="uie-grid-item" style={itemStyle}>
            {inner}
          </div>
        );
      })}
    </>
  );
};

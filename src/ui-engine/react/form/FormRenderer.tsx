import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Redo2, RotateCcw, Undo2 } from 'lucide-react';
import type { FormSchema, RepeaterLayoutNode } from '../../core/schemas/form.schema';
import { FormStore } from '../../core/engines/form-engine/form-store';
import { resolveIssueLocation } from '../../core/engines/validation-engine/container-navigator';
import type { FormIssue } from '../../core/engines/validation-engine/issue-store';
import { useAllFormIssues, useFormSnapshot } from '../hooks/useFormEngine';
import { useAutoSaveDraft } from '../hooks/useAutoSaveDraft';
import { FormStoreProvider } from '../hooks/useLegacyFieldBridge';
import { useKeybinding } from '../keymap/KeymapProvider';
import { useEngine } from '../providers/EngineProvider';
import { useUIControl } from '../providers/UIControlProvider';
import { Button } from '../primitives/Button';
import { Alert } from '../primitives/FeedbackStates';
import { FormLayoutList, type LayoutNavigationHandles } from './FormLayoutRenderer';
import { FormErrorSummary } from './errors/FormErrorSummary';

export interface FormRendererProps {
  schema: FormSchema;
  store?: FormStore;
  onSubmit?: (
    payload: Record<string, unknown>,
    meta: { dirtyPayload: Record<string, unknown>; rowIdSnapshot: Record<string, string[]> }
  ) => Promise<void> | void;
  onValuesChange?: (values: Record<string, unknown>) => void;
  onOpenRowEditor?: (repeater: RepeaterLayoutNode, rowId: string) => void;
  slots?: Record<string, React.ReactNode>;
  footerClassName?: string;
  footerStyle?: React.CSSProperties;
}

export const FormRenderer: React.FC<FormRendererProps> = ({
  schema,
  store: externalStore,
  onSubmit,
  onValuesChange,
  onOpenRowEditor,
  slots,
  footerClassName = '',
  footerStyle,
}) => {
  const { adapters } = useEngine();
  const { resolved } = useUIControl();
  const formRootRef = useRef<HTMLFormElement>(null);

  const permKey = JSON.stringify(adapters.permissions ?? null);
  const store = useMemo(
    () => externalStore ?? new FormStore(schema, adapters.permissions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [externalStore, schema, permKey]
  );

  const snap = useFormSnapshot(store);
  const issues = useAllFormIssues(store);
  const draft = useAutoSaveDraft(store, Boolean(schema.autoSaveDraft));

  const [activeTabs, setActiveTabs] = useState<Record<string, string>>({});
  const [openAccordions, setOpenAccordions] = useState<Record<string, string[]>>({});
  const [submittedNotice, setSubmittedNotice] = useState<string | null>(null);

  const onValuesChangeRef = useRef(onValuesChange);
  onValuesChangeRef.current = onValuesChange;
  const lastEmittedRef = useRef<unknown>(undefined);

  useEffect(() => {
    if (lastEmittedRef.current === snap.values) return;
    lastEmittedRef.current = snap.values;
    onValuesChangeRef.current?.(snap.values);
  }, [snap.values]);

  const jumpToIssue = useCallback(
    (issue: FormIssue) => {
      const chain = resolveIssueLocation(schema.layout, issue.path);

      if (chain.wizardStepId) {
        const wizardNode = schema.layout.find((n) => n.kind === 'wizard');
        if (wizardNode && wizardNode.kind === 'wizard') {
          const stepIdx = wizardNode.steps.findIndex((s) => s.id === chain.wizardStepId);
          if (stepIdx !== -1) store.setWizardStep(stepIdx);
        }
      }

      if (chain.tabIds.length > 0) {
        setActiveTabs((prev) => {
          const next = { ...prev };
          chain.tabIds.forEach((t) => {
            next[t.tabsId] = t.tabId;
          });
          return next;
        });
      }

      if (chain.accordionPanels.length > 0) {
        setOpenAccordions((prev) => {
          const next = { ...prev };
          chain.accordionPanels.forEach((p) => {
            const cur = next[p.accordionId] ?? [];
            if (!cur.includes(p.panelId)) {
              next[p.accordionId] = [...cur, p.panelId];
            }
          });
          return next;
        });
      }

      setTimeout(() => {
        const fieldWrapper = formRootRef.current?.querySelector(`[data-field-path="${issue.path}"]`);
        if (fieldWrapper) {
          fieldWrapper.scrollIntoView({ behavior: 'smooth', block: 'center' });
          const focusable = fieldWrapper.querySelector('input, textarea, select, [tabindex]') as HTMLElement | null;
          focusable?.focus();
        }
      }, 40);
    },
    [schema.layout, store]
  );

  const runSubmit = useCallback(async () => {
    setSubmittedNotice(null);
    const res = await store.submit(async (payload, meta) => {
      await onSubmit?.(payload, meta);
    });

    if (res.ok) {
      setSubmittedNotice('Saved successfully.');
      draft.discardDraft();
    } else if (resolved.forms.errors.autoScrollAndFocusFirstError && res.issues.length > 0) {
      const firstErr = res.issues.find((i) => i.severity === 'error');
      if (firstErr) jumpToIssue(firstErr);
    }
  }, [store, onSubmit, draft, resolved.forms.errors.autoScrollAndFocusFirstError, jumpToIssue]);

  const submitRef = useRef(runSubmit);
  submitRef.current = runSubmit;

  useKeybinding(
    `form:submit:${schema.id}`,
    '$mod+s',
    () => {
      void submitRef.current();
    },
    { scope: 'page', allowInInputs: true, description: `Submit ${schema.title ?? schema.id}` }
  );

  const nav: LayoutNavigationHandles = {
    activeTabs,
    setActiveTab: (tabsId, tabId) => setActiveTabs((p) => ({ ...p, [tabsId]: tabId })),
    openAccordions,
    setOpenAccordions: (accId, panelIds) => setOpenAccordions((p) => ({ ...p, [accId]: panelIds })),
    onOpenRowEditor,
    slots,
  };

  const actionPos = resolved.forms.actionBarPosition;

  // A padded scrollport otherwise leaves a gap beneath a sticky footer.
  useEffect(() => {
    const form = formRootRef.current;
    if (!form) return;
    let scrollport: HTMLElement | null = form.parentElement;
    while (scrollport && !/(auto|scroll)/.test(getComputedStyle(scrollport).overflowY)) {
      scrollport = scrollport.parentElement;
    }
    const updateInset = () => {
      const inset = scrollport ? parseFloat(getComputedStyle(scrollport).paddingBottom) || 0 : 0;
      form.style.setProperty('--uie-form-footer-inset', `${inset}px`);
    };
    updateInset();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateInset);
    if (scrollport) observer?.observe(scrollport);
    window.addEventListener('resize', updateInset);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updateInset);
    };
  }, [actionPos]);
  const actionButtons = (
    <div className="uie-form-actions flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-1.5">
        {schema.showUndoRedo !== false && (
          <>
            <Button
              size="sm"
              variant="ghost"
              intent="neutral"
              disabled={!snap.canUndo}
              onClick={() => store.undo()}
              leftIcon={<Undo2 className="w-3.5 h-3.5" />}
            >
              Undo
            </Button>
            <Button
              size="sm"
              variant="ghost"
              intent="neutral"
              disabled={!snap.canRedo}
              onClick={() => store.redo()}
              leftIcon={<Redo2 className="w-3.5 h-3.5" />}
            >
              Redo
            </Button>
          </>
        )}
        <Button
          size="sm"
          variant="ghost"
          intent="neutral"
          onClick={() => store.reset()}
          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
        >
          {schema.resetLabel ?? 'Reset'}
        </Button>
      </div>

      <Button type="submit" loading={snap.isSubmitting} shortcut="$mod+S">
        {schema.submitLabel ?? 'Submit'}
      </Button>
    </div>
  );

  return (
    <FormStoreProvider store={store}>
      <form
        ref={formRootRef}
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void runSubmit();
        }}
        className="space-y-4"
      >
        {(schema.title || schema.description) && (
          <header className="flex flex-wrap items-start justify-between gap-3 pb-2 border-b border-[var(--uie-border-subtle)]">
            <div>
              {schema.title && <h2 className="text-base font-semibold text-[var(--uie-text-primary)]">{schema.title}</h2>}
              {schema.description && <p className="text-xs text-[var(--uie-text-secondary)] mt-0.5">{schema.description}</p>}
            </div>
            {(actionPos === 'top-right' || actionPos === 'both') && actionButtons}
          </header>
        )}

        {draft.pendingDraft && (
          <Alert
            tone="info"
            title="Unsaved draft found"
            message={`Saved at ${new Date(draft.pendingDraft.savedAt).toLocaleTimeString()}`}
            action={
              <div className="flex items-center gap-2">
                <Button size="xs" variant="soft" onClick={draft.restoreDraft}>
                  Restore
                </Button>
                <Button size="xs" variant="ghost" intent="neutral" onClick={draft.discardDraft}>
                  Discard
                </Button>
              </div>
            }
          />
        )}

        {snap.lastComputeResult.cyclesDetected.length > 0 && (
          <Alert
            tone="warning"
            title="Circular compute dependency detected"
            message={`Cycle paths: ${snap.lastComputeResult.cyclesDetected.map((c) => c.join(' -> ')).join('; ')}`}
          />
        )}

        {(resolved.forms.errors.displayMode === 'summary-banner' ||
          resolved.forms.errors.displayMode === 'both') && (
          <FormErrorSummary
            issues={issues}
            onJumpToIssue={jumpToIssue}
            onRetrySubmit={() => void runSubmit()}
          />
        )}

        {submittedNotice && <Alert tone="success" message={submittedNotice} />}

        <div
          className="uie-grid"
          style={{
            '--uie-grid-cols': resolved.forms.defaultGridColumns,
            '--uie-grid-gap': resolved.forms.defaultGap,
          } as React.CSSProperties}
        >
          <FormLayoutList nodes={schema.layout} store={store} nav={nav} />
        </div>

        {actionPos !== 'top-right' && (
          <footer
            aria-label="Form actions"
            data-placement={actionPos}
            className={`uie-form-footer ${footerClassName}`}
            style={footerStyle}
          >
            {actionButtons}
          </footer>
        )}
      </form>
    </FormStoreProvider>
  );
};

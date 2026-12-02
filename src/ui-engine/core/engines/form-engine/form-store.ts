import type { FormLayoutNode, FormSchema, RepeaterLayoutNode } from '../../schemas/form.schema';
import type { PermissionContext } from '../../schemas/expression.types';
import { runComputeGraph, type ComputeNodeDescriptor } from '../rule-engine/compute-graph';
import { IssueStore, type FormIssue } from '../validation-engine/issue-store';
import { hydrateServerErrors, type NormalizedApiErrorInput } from '../validation-engine/server-hydrator';
import { flattenActiveFields, runSyncValidation, validateSingleField } from '../validation-engine/validation-runner';
import {
  createRowId,
  ensureRowIds,
  getByPath,
  moveArrayItem,
  setByPath,
  stripInternalMetadata,
} from './path-utils';
import { getDirtyPaths, getDirtyValues } from './diff-patch';
import {
  resolveSelectionBindings,
  type FieldLockState,
  type SelectionBindingSchema,
} from './selection-binding-engine';
import { evaluatePermission } from '../rule-engine/permissions';

export interface FormStoreSnapshot {
  values: Record<string, unknown>;
  touched: Record<string, boolean>;
  submitCount: number;
  isSubmitting: boolean;
  canUndo: boolean;
  canRedo: boolean;
  warningsAcknowledged: boolean;
  wizardStepIndex: number;
  lastComputeResult: { cyclesDetected: string[][]; executionOrder: string[] };
}

function normalizeRepeaterArrays(nodes: FormLayoutNode[], values: Record<string, unknown>): Record<string, unknown> {
  let next = values;
  for (const node of nodes) {
    if (node.kind === 'repeater') {
      const current = getByPath(next, node.name);
      if (Array.isArray(current)) {
        next = setByPath(next, node.name, ensureRowIds(current as Array<Record<string, unknown>>));
      } else {
        next = setByPath(next, node.name, []);
      }
    } else if ('children' in node && Array.isArray(node.children)) {
      next = normalizeRepeaterArrays(node.children, next);
    }
  }
  return next;
}

function collectComputeNodes(nodes: FormLayoutNode[], values: Record<string, unknown>): ComputeNodeDescriptor[] {
  const descriptors: ComputeNodeDescriptor[] = [];

  const walk = (list: FormLayoutNode[], prefix = '') => {
    for (const node of list) {
      if (node.kind === 'field' && node.compute) {
        descriptors.push({
          targetPath: prefix ? `${prefix}.${node.name}` : node.name,
          rule: node.compute,
          rowPath: prefix || undefined,
        });
      } else if (node.kind === 'grid' || node.kind === 'flex' || node.kind === 'section') {
        walk(node.children, prefix);
      } else if (node.kind === 'split') {
        walk(node.primary, prefix);
        walk(node.secondary, prefix);
      } else if (node.kind === 'tabs') {
        node.tabs.forEach((t) => walk(t.children, prefix));
      } else if (node.kind === 'accordion') {
        node.panels.forEach((p) => walk(p.children, prefix));
      } else if (node.kind === 'wizard') {
        node.steps.forEach((s) => walk(s.children, prefix));
      } else if (node.kind === 'repeater') {
        const rows = getByPath(values, node.name);
        if (Array.isArray(rows)) {
          rows.forEach((_, idx) => {
            const rowPath = `${node.name}.${idx}`;
            for (const rf of node.fields) {
              if (rf.compute) {
                descriptors.push({
                  targetPath: `${rowPath}.${rf.name}`,
                  rule: rf.compute,
                  rowPath,
                });
              }
            }
            if (node.itemLayout) walk(node.itemLayout, rowPath);
          });
        }
      }
    }
  };

  walk(nodes);
  return descriptors;
}

/**
 * External reactive FormStore consumed via useSyncExternalStore path selectors
 * to prevent keystroke re-render storms.
 */
export class FormStore {
  readonly schema: FormSchema;
  readonly issueStore = new IssueStore();

  private snapshot: FormStoreSnapshot;
  private baselineValues: Record<string, unknown>;
  private permissions?: PermissionContext;
  private fieldLocks: Record<string, FieldLockState> = {};
  private undoStack: Array<Record<string, unknown>> = [];
  private redoStack: Array<Record<string, unknown>> = [];
  private historyDebounceTimer: ReturnType<typeof setTimeout> | null = null;
  private asyncValidation = new Map<string, { controller: AbortController; seq: number }>();
  private asyncValidationSeq = 0;

  private globalListeners = new Set<() => void>();
  private pathListeners = new Map<string, Set<() => void>>();

  constructor(schema: FormSchema, permissions?: PermissionContext) {
    this.schema = schema;
    this.permissions = permissions;

    const initialNormalized = normalizeRepeaterArrays(
      schema.layout,
      structuredClone(schema.initialValues ?? {})
    );
    const computeRes = runComputeGraph(
      initialNormalized,
      collectComputeNodes(schema.layout, initialNormalized)
    );

    this.baselineValues = structuredClone(computeRes.values);
    this.snapshot = {
      values: computeRes.values,
      touched: {},
      submitCount: 0,
      isSubmitting: false,
      canUndo: false,
      canRedo: false,
      warningsAcknowledged: false,
      wizardStepIndex: 0,
      lastComputeResult: {
        cyclesDetected: computeRes.cyclesDetected,
        executionOrder: computeRes.executionOrder,
      },
    };

    // Hydrate initial selectionBindings locks synchronously (preserving Edit-Mode historical values)
    const activeAtInit = flattenActiveFields(this.schema.layout, computeRes.values, this.permissions);
    for (const meta of activeAtInit) {
      if (!meta.field.selectionBindings?.length) continue;
      const val = getByPath(computeRes.values, meta.fullPath);
      const matchedOpt = meta.field.options?.find((o) => Object.is(o.value, val));
      const rec = matchedOpt
        ? { ...(matchedOpt as unknown as Record<string, unknown>), ...(matchedOpt.meta ?? {}) }
        : null;
      const patch = resolveSelectionBindings({
        selectedValue: val,
        selectedRecord: rec,
        bindings: meta.field.selectionBindings,
        isInitialLoad: true,
        canUnlockCheck: (perm) => {
          if (!perm || !this.permissions) return true;
          return evaluatePermission(perm, this.permissions) === 'editable';
        },
      });
      const prefix = meta.fullPath.includes('.')
        ? meta.fullPath.slice(0, meta.fullPath.lastIndexOf('.'))
        : '';
      for (const [rawTarget, lockState] of Object.entries(patch.readOnlyMap)) {
        const targetPath =
          prefix && !rawTarget.startsWith('$root.')
            ? `${prefix}.${rawTarget}`
            : rawTarget.replace(/^\$root\./, '');
        this.fieldLocks[targetPath] = lockState;
      }
    }
  }

  getSnapshot = (): FormStoreSnapshot => this.snapshot;

  getFieldValue = (path: string): unknown => {
    const resolved = this.resolveRowIdPath(path);
    return getByPath(this.snapshot.values, resolved);
  };

  isTouched = (path: string): boolean => Boolean(this.snapshot.touched[path]);

  getFieldLock = (path: string): FieldLockState | undefined => this.fieldLocks[path];

  unlockField = (path: string): void => {
    if (!this.fieldLocks[path]) return;
    this.fieldLocks = { ...this.fieldLocks, [path]: { locked: false } };
    this.emitPaths(new Set([path]));
  };

  applySelectionBindings(
    sourcePath: string,
    selectedValue: unknown,
    bindings: readonly SelectionBindingSchema[],
    selectedRecord: Record<string, unknown> | null,
    isInitialLoad = false
  ): void {
    const patch = resolveSelectionBindings({
      selectedValue,
      selectedRecord,
      bindings,
      isInitialLoad,
      canUnlockCheck: (perm) => {
        if (!perm || !this.permissions) return true;
        return evaluatePermission(perm, this.permissions) === 'editable';
      },
    });

    const prefix = sourcePath.includes('.')
      ? sourcePath.slice(0, sourcePath.lastIndexOf('.'))
      : '';
    const resolveTarget = (t: string) =>
      prefix && !t.startsWith('$root.') ? `${prefix}.${t}` : t.replace(/^\$root\./, '');

    let nextValues = this.snapshot.values;
    const mutatedPaths = new Set<string>([sourcePath]);

    for (const [rawTarget, nextVal] of Object.entries(patch.valuesToSet)) {
      const targetPath = this.resolveRowIdPath(resolveTarget(rawTarget));
      nextValues = setByPath(nextValues, targetPath, nextVal);
      mutatedPaths.add(targetPath);
    }

    for (const [rawTarget, lockState] of Object.entries(patch.readOnlyMap)) {
      const targetPath = resolveTarget(rawTarget);
      this.fieldLocks = { ...this.fieldLocks, [targetPath]: lockState };
      mutatedPaths.add(targetPath);
    }

    const computeRes = runComputeGraph(nextValues, collectComputeNodes(this.schema.layout, nextValues));
    nextValues = computeRes.values;
    this.snapshot = {
      ...this.snapshot,
      values: nextValues,
      lastComputeResult: {
        cyclesDetected: computeRes.cyclesDetected,
        executionOrder: computeRes.executionOrder,
      },
    };
    this.emitPaths(mutatedPaths);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.globalListeners.add(listener);
    return () => {
      this.globalListeners.delete(listener);
    };
  };

  subscribePath = (path: string, listener: () => void): (() => void) => {
    let set = this.pathListeners.get(path);
    if (!set) {
      set = new Set();
      this.pathListeners.set(path, set);
    }
    set.add(listener);
    return () => {
      set!.delete(listener);
      if (set!.size === 0) this.pathListeners.delete(path);
    };
  };

  /**
   * Translates _rowId segments (e.g. items.r_123.qty) to current numeric index (items.0.qty).
   */
  private resolveRowIdPath(path: string): string {
    const segs = path.split('.');
    if (segs.length >= 2 && segs[1].startsWith('r_')) {
      const arr = getByPath(this.snapshot.values, segs[0]);
      if (Array.isArray(arr)) {
        const idx = arr.findIndex((r) => r && (r as Record<string, unknown>)._rowId === segs[1]);
        if (idx !== -1) {
          return [segs[0], String(idx), ...segs.slice(2)].join('.');
        }
      }
    }
    return path;
  }

  setValue(path: string, value: unknown, options: { discrete?: boolean; validate?: boolean } = {}) {
    const prevValues = this.snapshot.values;
    const resolvedPath = this.resolveRowIdPath(path);
    let nextValues = setByPath(prevValues, resolvedPath, value);

    const computeRes = runComputeGraph(nextValues, collectComputeNodes(this.schema.layout, nextValues));
    nextValues = computeRes.values;

    this.pushUndoHistory(prevValues, Boolean(options.discrete));

    const dirtyPaths = getDirtyPaths(prevValues, nextValues);
    this.issueStore.clearServerErrorsForEditedPath(path);
    const priorValidation = this.asyncValidation.get(path) ?? this.asyncValidation.get(resolvedPath);
    priorValidation?.controller.abort();
    this.asyncValidation.delete(path);
    this.asyncValidation.delete(resolvedPath);
    this.issueStore.replacePathForSources(path, ['fe-async'], []);
    if (resolvedPath !== path) this.issueStore.replacePathForSources(resolvedPath, ['fe-async'], []);

    this.snapshot = {
      ...this.snapshot,
      values: nextValues,
      canUndo: this.undoStack.length > 0,
      canRedo: false,
      lastComputeResult: {
        cyclesDetected: computeRes.cyclesDetected,
        executionOrder: computeRes.executionOrder,
      },
    };

    const shouldValidate = options.validate || this.snapshot.submitCount > 0 || this.issueStore.getByPath(path).length > 0;
    if (shouldValidate) {
      const active = flattenActiveFields(this.schema.layout, nextValues, this.permissions);
      const meta = active.find((m) => m.fullPath === path || m.fullPath === resolvedPath);
      if (meta) {
        const fieldIssues = validateSingleField(meta, nextValues);
        this.issueStore.replacePathForSources(meta.fullPath, ['fe-sync'], fieldIssues);
        void this.validateAsyncField(meta, nextValues);
      }
    }

    this.emitPaths(new Set([path, resolvedPath, ...dirtyPaths]));
  }

  setTouched(path: string, validateOnBlur = true) {
    if (!this.snapshot.touched[path]) {
      this.snapshot = {
        ...this.snapshot,
        touched: { ...this.snapshot.touched, [path]: true },
      };
    }
    if (validateOnBlur) {
      const resolvedPath = this.resolveRowIdPath(path);
      const active = flattenActiveFields(this.schema.layout, this.snapshot.values, this.permissions);
      const meta = active.find((m) => m.fullPath === path || m.fullPath === resolvedPath);
      if (meta) {
        const fieldIssues = validateSingleField(meta, this.snapshot.values);
        this.issueStore.replacePathForSources(meta.fullPath, ['fe-sync'], fieldIssues);
        void this.validateAsyncField(meta, this.snapshot.values);
      }
    }
    this.emitPaths(new Set([path]));
  }

  appendRepeaterRow(repeaterName: string, rowData: Record<string, unknown> = {}) {
    const prevValues = this.snapshot.values;
    const current = (getByPath(prevValues, repeaterName) as Array<Record<string, unknown>>) ?? [];
    const newRow = { ...structuredClone(rowData), _rowId: createRowId() };
    let nextValues = setByPath(prevValues, repeaterName, [...current, newRow]);
    const computeRes = runComputeGraph(nextValues, collectComputeNodes(this.schema.layout, nextValues));
    nextValues = computeRes.values;

    this.pushUndoHistory(prevValues, true);
    this.snapshot = { ...this.snapshot, values: nextValues, canUndo: true, canRedo: false };
    this.emitPaths(new Set([repeaterName]));
    return newRow._rowId;
  }

  removeRepeaterRow(repeaterName: string, rowId: string) {
    const prevValues = this.snapshot.values;
    const current = (getByPath(prevValues, repeaterName) as Array<Record<string, unknown>>) ?? [];
    const nextRows = current.filter((r) => r._rowId !== rowId);
    const rowPrefix = `${repeaterName}.${rowId}`;
    for (const [path, validation] of this.asyncValidation) {
      if (path === rowPrefix || path.startsWith(`${rowPrefix}.`)) {
        validation.controller.abort();
        this.asyncValidation.delete(path);
        this.issueStore.replacePathForSources(path, ['fe-async'], []);
      }
    }
    let nextValues = setByPath(prevValues, repeaterName, nextRows);
    const computeRes = runComputeGraph(nextValues, collectComputeNodes(this.schema.layout, nextValues));
    nextValues = computeRes.values;

    this.pushUndoHistory(prevValues, true);
    this.snapshot = { ...this.snapshot, values: nextValues, canUndo: true, canRedo: false };
    this.emitPaths(new Set([repeaterName]));
  }

  moveRepeaterRow(repeaterName: string, fromIndex: number, toIndex: number) {
    const prevValues = this.snapshot.values;
    const current = (getByPath(prevValues, repeaterName) as Array<Record<string, unknown>>) ?? [];
    const nextRows = moveArrayItem(current, fromIndex, toIndex);
    const nextValues = setByPath(prevValues, repeaterName, nextRows);

    this.pushUndoHistory(prevValues, true);
    this.snapshot = { ...this.snapshot, values: nextValues, canUndo: true, canRedo: false };
    this.emitPaths(new Set([repeaterName]));
  }

  duplicateRepeaterRow(repeaterName: string, rowId: string) {
    const prevValues = this.snapshot.values;
    const current = (getByPath(prevValues, repeaterName) as Array<Record<string, unknown>>) ?? [];
    const idx = current.findIndex((r) => r._rowId === rowId);
    if (idx === -1) return;
    const clone = { ...structuredClone(current[idx]), _rowId: createRowId() };
    const nextRows = [...current.slice(0, idx + 1), clone, ...current.slice(idx + 1)];
    const nextValues = setByPath(prevValues, repeaterName, nextRows);

    this.pushUndoHistory(prevValues, true);
    this.snapshot = { ...this.snapshot, values: nextValues, canUndo: true, canRedo: false };
    this.emitPaths(new Set([repeaterName]));
  }

  replaceRepeaterRowById(repeaterName: string, rowId: string, updatedRow: Record<string, unknown>) {
    const prevValues = this.snapshot.values;
    const current = (getByPath(prevValues, repeaterName) as Array<Record<string, unknown>>) ?? [];
    const nextRows = current.map((r) => (r._rowId === rowId ? { ...updatedRow, _rowId: rowId } : r));
    let nextValues = setByPath(prevValues, repeaterName, nextRows);
    const computeRes = runComputeGraph(nextValues, collectComputeNodes(this.schema.layout, nextValues));
    nextValues = computeRes.values;

    this.pushUndoHistory(prevValues, true);
    this.snapshot = { ...this.snapshot, values: nextValues, canUndo: true, canRedo: false };
    this.emitPaths(new Set([repeaterName, `${repeaterName}.${rowId}`]));
  }

  private pushUndoHistory(prevValues: Record<string, unknown>, discrete: boolean) {
    this.redoStack = [];
    if (discrete) {
      if (this.historyDebounceTimer) {
        clearTimeout(this.historyDebounceTimer);
        this.historyDebounceTimer = null;
      }
      this.undoStack.push(prevValues);
      if (this.undoStack.length > 50) this.undoStack.shift();
      return;
    }

    if (!this.historyDebounceTimer) {
      this.undoStack.push(prevValues);
      if (this.undoStack.length > 50) this.undoStack.shift();
    } else {
      clearTimeout(this.historyDebounceTimer);
    }
    this.historyDebounceTimer = setTimeout(() => {
      this.historyDebounceTimer = null;
    }, 450);
  }

  undo() {
    if (this.undoStack.length === 0) return;
    const prev = this.undoStack.pop()!;
    this.redoStack.push(this.snapshot.values);
    this.snapshot = {
      ...this.snapshot,
      values: prev,
      canUndo: this.undoStack.length > 0,
      canRedo: true,
    };
    this.emitAll();
  }

  redo() {
    if (this.redoStack.length === 0) return;
    const next = this.redoStack.pop()!;
    this.undoStack.push(this.snapshot.values);
    this.snapshot = {
      ...this.snapshot,
      values: next,
      canUndo: true,
      canRedo: this.redoStack.length > 0,
    };
    this.emitAll();
  }

  setWizardStep(index: number) {
    this.snapshot = { ...this.snapshot, wizardStepIndex: Math.max(0, index) };
    this.emitAll();
  }

  acknowledgeWarnings() {
    this.snapshot = { ...this.snapshot, warningsAcknowledged: true };
    this.emitAll();
  }

  validate(scopeWizardStepId?: string): boolean {
    const { syncIssues, crossIssues } = runSyncValidation(
      this.schema,
      this.snapshot.values,
      this.permissions,
      scopeWizardStepId
    );
    const active = flattenActiveFields(this.schema.layout, this.snapshot.values, this.permissions, scopeWizardStepId);
    const activeAsyncPaths = new Set(active.filter((meta) => meta.field.validation?.asyncValidator).map((meta) => meta.fullPath));
    for (const [path, validation] of this.asyncValidation) {
      if (!activeAsyncPaths.has(path)) {
        validation.controller.abort();
        this.asyncValidation.delete(path);
      }
    }
    this.issueStore.replaceBySources(['fe-sync', 'fe-cross', 'fe-async'], [...syncIssues, ...crossIssues]);
    active.forEach((meta) => { if (meta.field.validation?.asyncValidator) void this.validateAsyncField(meta, this.snapshot.values); });
    return !this.issueStore.hasBlockingErrors();
  }

  private async validateAsyncField(meta: ReturnType<typeof flattenActiveFields>[number], values: Record<string, unknown>): Promise<FormIssue | null> {
    const validator = meta.field.validation?.asyncValidator;
    if (!validator) return null;
    const previous = this.asyncValidation.get(meta.fullPath);
    previous?.controller.abort();
    const controller = new AbortController();
    const seq = ++this.asyncValidationSeq;
    this.asyncValidation.set(meta.fullPath, { controller, seq });
    const value = meta.row ? getByPath(meta.row, meta.field.name) : getByPath(values, meta.fullPath);
    try {
      const result = await validator(value, values, controller.signal);
      if (controller.signal.aborted || this.asyncValidation.get(meta.fullPath)?.seq !== seq) return null;
      const current = this.resolveRowIdPath(meta.fullPath);
      if (!Object.is(getByPath(this.snapshot.values, current), value)) return null;
      const issue: FormIssue | null = result ? {
        id: `fe_async_${meta.fullPath}_${seq}`, path: meta.fullPath, source: 'fe-async',
        severity: result.severity ?? 'error', code: result.code ?? 'ASYNC_VALIDATION', message: result.message,
      } : null;
      this.issueStore.replacePathForSources(meta.fullPath, ['fe-async'], issue ? [issue] : []);
      return issue;
    } catch (error) {
      if (controller.signal.aborted || this.asyncValidation.get(meta.fullPath)?.seq !== seq) return null;
      const issue: FormIssue = { id: `fe_async_${meta.fullPath}_${seq}`, path: meta.fullPath, source: 'fe-async', severity: 'error', code: 'ASYNC_VALIDATION_FAILED', message: error instanceof Error ? error.message : 'Could not validate this value.' };
      this.issueStore.replacePathForSources(meta.fullPath, ['fe-async'], [issue]);
      return issue;
    } finally {
      if (this.asyncValidation.get(meta.fullPath)?.seq === seq) this.asyncValidation.delete(meta.fullPath);
    }
  }

  private async validateAsync(scopeWizardStepId?: string): Promise<FormIssue[]> {
    const values = this.snapshot.values;
    const fields = flattenActiveFields(this.schema.layout, values, this.permissions, scopeWizardStepId)
      .filter((meta) => meta.field.validation?.asyncValidator);
    const results = await Promise.all(fields.map((meta) => this.validateAsyncField(meta, values)));
    return results.filter((issue): issue is FormIssue => Boolean(issue));
  }

  captureRowIdSnapshot(): Record<string, string[]> {
    const snap: Record<string, string[]> = {};
    const walk = (nodes: FormLayoutNode[]) => {
      for (const n of nodes) {
        if (n.kind === 'repeater') {
          const rows = getByPath(this.snapshot.values, n.name);
          if (Array.isArray(rows)) {
            snap[n.name] = rows.map((r) => String((r as Record<string, unknown>)?._rowId ?? ''));
          }
        } else if ('children' in n && Array.isArray(n.children)) {
          walk(n.children);
        }
      }
    };
    walk(this.schema.layout);
    return snap;
  }

  hydrateBackendError(apiError: NormalizedApiErrorInput, rowIdSnapshot?: Record<string, string[]>): FormIssue[] {
    const active = flattenActiveFields(this.schema.layout, this.snapshot.values, this.permissions);
    const mountedPaths = new Set(active.map((a) => a.fullPath));
    const issues = hydrateServerErrors(apiError, {
      fields: active.map((a) => a.field),
      rowIdSnapshot: rowIdSnapshot ?? this.captureRowIdSnapshot(),
      mountedPaths,
      promoteOrphans: true,
    });
    this.issueStore.addBackendIssues(issues);
    return issues;
  }

  getSubmitPayload(dirtyOnly = false): Record<string, unknown> {
    if (dirtyOnly) {
      return getDirtyValues(this.baselineValues, this.snapshot.values);
    }
    return stripInternalMetadata(this.snapshot.values);
  }

  async submit(
    onSubmit: (payload: Record<string, unknown>, meta: { dirtyPayload: Record<string, unknown>; rowIdSnapshot: Record<string, string[]> }) => Promise<void> | void
  ): Promise<{ ok: boolean; issues: FormIssue[] }> {
    this.snapshot = { ...this.snapshot, submitCount: this.snapshot.submitCount + 1 };
    let valid = this.validate();
    while (true) {
      const validatedValues = this.snapshot.values;
      await this.validateAsync();
      // Values may change while remote validators run; validate that newer
      // snapshot too before allowing submission.
      if (validatedValues !== this.snapshot.values) {
        this.validate();
        continue;
      }
      valid = !this.issueStore.hasBlockingErrors();
      break;
    }
    if (!valid) {
      this.emitAll();
      return { ok: false, issues: this.issueStore.getAll() };
    }

    if (this.schema.requireWarningAcknowledge && this.issueStore.hasWarnings() && !this.snapshot.warningsAcknowledged) {
      this.emitAll();
      return { ok: false, issues: this.issueStore.getAll() };
    }

    const rowIdSnapshot = this.captureRowIdSnapshot();
    const payload = this.getSubmitPayload(false);
    const dirtyPayload = this.getSubmitPayload(true);

    this.snapshot = { ...this.snapshot, isSubmitting: true };
    this.emitAll();

    try {
      await onSubmit(payload, { dirtyPayload, rowIdSnapshot });
      this.baselineValues = structuredClone(this.snapshot.values);
      this.snapshot = { ...this.snapshot, isSubmitting: false, warningsAcknowledged: false };
      this.emitAll();
      return { ok: true, issues: [] };
    } catch (err: unknown) {
      this.snapshot = { ...this.snapshot, isSubmitting: false };
      const apiErr = err as NormalizedApiErrorInput;
      if (apiErr && typeof apiErr === 'object' && 'kind' in apiErr) {
        const beIssues = this.hydrateBackendError(apiErr, rowIdSnapshot);
        this.emitAll();
        return { ok: false, issues: beIssues };
      }
      throw err;
    }
  }

  reset() {
    this.issueStore.clearAll();
    this.undoStack = [];
    this.redoStack = [];
    this.snapshot = {
      ...this.snapshot,
      values: structuredClone(this.baselineValues),
      touched: {},
      submitCount: 0,
      canUndo: false,
      canRedo: false,
      warningsAcknowledged: false,
    };
    this.emitAll();
  }

  private emitPaths(paths: Set<string>) {
    for (const listener of this.globalListeners) {
      listener();
    }
    for (const path of paths) {
      const set = this.pathListeners.get(path);
      if (set) {
        for (const listener of set) listener();
      }
      // Also notify repeater-level subscribers when any child row changes
      const rootKey = path.split('.')[0];
      if (rootKey && rootKey !== path) {
        const rootSet = this.pathListeners.get(rootKey);
        if (rootSet) {
          for (const listener of rootSet) listener();
        }
      }
    }
  }

  private emitAll() {
    for (const listener of this.globalListeners) {
      listener();
    }
    for (const set of this.pathListeners.values()) {
      for (const listener of set) listener();
    }
  }
}

export function findRepeaterNode(nodes: FormLayoutNode[], name: string): RepeaterLayoutNode | null {
  for (const n of nodes) {
    if (n.kind === 'repeater' && n.name === name) return n;
    if ('children' in n && Array.isArray(n.children)) {
      const hit = findRepeaterNode(n.children, name);
      if (hit) return hit;
    }
  }
  return null;
}
